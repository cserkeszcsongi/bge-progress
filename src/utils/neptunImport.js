import { getCanonicalSemesterCode } from './semester';

let cachedXlsxLib = null;
export async function getXlsxLib() {
 if (cachedXlsxLib) return cachedXlsxLib;
 cachedXlsxLib = await import(/* @vite-ignore */ 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
 return cachedXlsxLib;
}

export function parseNeptunGradeNumber(rawGradeVal) {
 if (rawGradeVal === null || rawGradeVal === undefined) return null;
 const str = String(rawGradeVal).trim();
 if (!str) return null;

 const parenMatch = str.match(/\((\d)\)/);
 if (parenMatch) {
 const n = parseInt(parenMatch[1], 10);
 if (n >= 1 && n <= 5) return n;
 }

 const standaloneDigit = str.match(/\b([1-5])\b/);
 if (standaloneDigit) {
 const n = parseInt(standaloneDigit[1], 10);
 if (n >= 1 && n <= 5) return n;
 }

 const lower = str.toLowerCase();
 if (lower.includes('jeles') || lower.includes('kiváló') || lower.includes('excellent')) return 5;
 if (lower.includes('jó') || lower.includes('good')) return 4;
 if (lower.includes('közepes') || lower.includes('satisfactory')) return 3;
 if (lower.includes('elégséges') || lower.includes('pass')) return 2;
 if (lower.includes('elégtelen') || lower.includes('nem teljesít') || lower.includes('fail')) return 1;

 return null;
}

export async function parseNeptunExcelWorkbook(arrayBuffer) {
 const XLSX = await getXlsxLib();
 const wb = XLSX.read(arrayBuffer, { type: 'array' });
 const firstSheetName = wb.SheetNames[0];
 if (!firstSheetName) return [];

 const sheet = wb.Sheets[firstSheetName];
 const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
 const parsedItems = [];

 rows.forEach((row) => {
 const entries = Object.entries(row);

 const findColValue = (patterns) => {
 for (const pat of patterns) {
 const found = entries.find(([key]) => pat.test(String(key).trim().toLowerCase()));
 if (found && found[1] !== '' && found[1] !== null && found[1] !== undefined) {
 return found[1];
 }
 }
 return '';
 };

 const rawName = String(
 findColValue([/^tárgynév$/i, /tárgynév/i, /tantárgy/i, /^név$/i, /subject/i])
 ).trim();

 if (!rawName || rawName.toLowerCase() === 'tárgynév') return;

 const rawCredits = findColValue([/^kredit$/i, /kredit/i, /credit/i]);
 const parsedCredits = parseFloat(String(rawCredits).replace(',', '.'));
 const credits = !isNaN(parsedCredits) && parsedCredits >= 0 ? parsedCredits : 0;

 const rawGradeText = findColValue([
 /teljesítés.*érdemjegy/i,
 /érdemjegy/i,
 /jegy/i,
 /eredmény/i,
 /grade/i
 ]);
 const numericGrade = parseNeptunGradeNumber(rawGradeText);

 const rawCourseType = String(
 findColValue([/felvétel\s*típusa/i, /típus/i, /jelleg/i])
 ).toLowerCase();
 const isMandatoryElective =
 (rawCourseType.includes('kötelező') && (rawCourseType.includes('választ') || rawCourseType.includes('vál.'))) ||
 rawCourseType.includes('köt. vál') ||
 rawCourseType.includes('mandatory elective');
 const isElective =
 !isMandatoryElective &&
 (rawCourseType.includes('szabadon') ||
 rawCourseType.includes('választható') ||
 rawCourseType.includes('elective'));

 parsedItems.push({
 name: rawName,
 credits,
 grade: numericGrade !== null ? numericGrade : 1,
 hasParsedGrade: numericGrade !== null,
 rawGradeText: String(rawGradeText || '').trim(),
 courseType: isMandatoryElective ? 'mandatory_elective' : isElective ? 'elective' : 'mandatory'
 });
 });

 return parsedItems;
}

export const HU_MONTH_MAP = {
 január: 1, januar: 1, jan: 1,
 február: 2, februar: 2, feb: 2,
 március: 3, marcius: 3, mar: 3, márc: 3, marc: 3,
 április: 4, aprilis: 4, apr: 4, ápr: 4,
 május: 5, majus: 5, maj: 5, máj: 5,
 június: 6, junius: 6, jun: 6, jún: 6,
 július: 7, julius: 7, jul: 7, júl: 7,
 augusztus: 8, aug: 8,
 szeptember: 9, szep: 9, szept: 9, sep: 9, sept: 9,
 október: 10, oktober: 10, okt: 10, oct: 10,
 november: 11, nov: 11,
 december: 12, dec: 12,
 january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
 july: 7, august: 8, september: 9, october: 10
};

export function normalizeCourseNameForTimetable(str) {
 return String(str || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();
}

export function stripParentheticalsForTimetable(str) {
 return normalizeCourseNameForTimetable(String(str || '').replace(/\([^)]*\)/g, ' '));
}

export function parseNeptunTimetableStart(rawVal) {
 if (rawVal === null || rawVal === undefined || rawVal === '') return null;

 // Excel serial date number fallback
 if (typeof rawVal === 'number' && !isNaN(rawVal) && rawVal > 20000) {
  const utcDays = Math.floor(rawVal - 25569);
  const fracDay = rawVal - Math.floor(rawVal);
  const dt = new Date(utcDays * 86400 * 1000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const totalMinutes = Math.round(fracDay * 24 * 60);
  const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return {
   date: `${y}-${m}-${d}`,
   time: `${hh}:${mm}`,
   sortKey: `${y}-${m}-${d} ${hh}:${mm}`
  };
 }

 const str = String(rawVal).trim();
 if (!str) return null;

 // Pattern 1: "2026. szeptember 1. 8:20" or "2026. szept. 01. 08:20"
 const huMatch = str.match(
  /(\d{4})\.?\s*([a-zA-ZáéíóöőúüűÁÉÍÓÖŐÚÜŰ]+)\.?\s+(\d{1,2})\.?(?:\s+(\d{1,2})[:.](\d{2}))?/i
 );
 if (huMatch) {
  const year = huMatch[1];
  const monthWord = huMatch[2].toLowerCase().replace(/\.$/, '');
  const monthNum = HU_MONTH_MAP[monthWord];
  const dayNum = parseInt(huMatch[3], 10);
  if (monthNum && dayNum >= 1 && dayNum <= 31) {
   const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
   const timeStr = (huMatch[4] !== undefined && huMatch[5] !== undefined)
    ? `${String(parseInt(huMatch[4], 10)).padStart(2, '0')}:${String(parseInt(huMatch[5], 10)).padStart(2, '0')}`
    : '';
   return {
    date: dateStr,
    time: timeStr,
    sortKey: `${dateStr} ${timeStr || '00:00'}`
   };
  }
 }

 // Pattern 2: "2026.09.01. 8:20" or "2026-09-01 08:20" or "2026/09/01 8:20"
 const numMatch = str.match(
  /(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?(?:[T\s]+(\d{1,2})[:.](\d{2}))?/
 );
 if (numMatch) {
  const year = numMatch[1];
  const monthNum = parseInt(numMatch[2], 10);
  const dayNum = parseInt(numMatch[3], 10);
  if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
   const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
   const timeStr = (numMatch[4] !== undefined && numMatch[5] !== undefined)
    ? `${String(parseInt(numMatch[4], 10)).padStart(2, '0')}:${String(parseInt(numMatch[5], 10)).padStart(2, '0')}`
    : '';
   return {
    date: dateStr,
    time: timeStr,
    sortKey: `${dateStr} ${timeStr || '00:00'}`
   };
  }
 }

 return null;
}

export function classifyTimetableCourseType(rawType) {
 const norm = normalizeCourseNameForTimetable(rawType);
 if (!norm) return 'practice';
 if (
  norm.includes('elmelet') ||
  norm.includes('eloadas') ||
  norm.includes('lecture') ||
  norm === 'ea'
 ) {
  return 'lecture';
 }
 if (
  norm.includes('gyakorlat') ||
  norm.includes('labor') ||
  norm.includes('szeminarium') ||
  norm.includes('practice') ||
  norm.includes('gyak')
 ) {
  return 'practice';
 }
 return 'practice';
}

export function getSemesterDateRange(semesterCode) {
 const canonical = getCanonicalSemesterCode(semesterCode);
 const m = canonical.match(/^(20\d{2})\/(20\d{2})\/([12])$/);
 if (!m) return null;
 const startYear = Number(m[1]);
 const endYear = Number(m[2]);
 const term = Number(m[3]);
 if (term === 1) {
  return { minDate: `${startYear}-08-15`, maxDate: `${endYear}-01-31` };
 }
 return { minDate: `${endYear}-01-20`, maxDate: `${endYear}-07-15` };
}

export async function parseNeptunTimetableWorkbook(arrayBuffer, targetSemesterCode = '') {
 const XLSX = await getXlsxLib();
 const wb = XLSX.read(arrayBuffer, { type: 'array' });
 const courseMap = new Map();
 let totalEvents = 0;
 const dateRange = getSemesterDateRange(targetSemesterCode);

 const sheetsToProcess = wb.SheetNames.slice(0, 2);

 sheetsToProcess.forEach((sheetName) => {
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return;
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (!Array.isArray(rows) || rows.length === 0) return;

  let headerRowIdx = -1;
  let colStart = -1;
  let colEnd = -1;
  let colName = -1;
  let colType = -1;
  let colEventKind = -1;

  for (let r = 0; r < Math.min(rows.length, 30); r++) {
   const row = Array.isArray(rows[r]) ? rows[r] : [];
   const normCells = row.map(c => normalizeCourseNameForTimetable(c));
   const foundStart = normCells.findIndex(c =>
    c === 'kezdes' || c === 'kezdes idopontja' || c.includes('kezdes') || c === 'start' || c === 'start date'
   );
   const foundName = normCells.findIndex(c =>
    c === 'nev' || c === 'targy neve' || c === 'targynev' || c.includes('targy nev') || c === 'name' || c === 'subject'
   );
   if (foundStart !== -1 && foundName !== -1) {
    headerRowIdx = r;
    colStart = foundStart;
    const foundEnd = normCells.findIndex(c =>
     c === 'befejezes' || c === 'befejezes idopontja' || c.includes('befejezes') || c === 'vege' || c.includes('vege') || c === 'end' || c === 'end date'
    );
    colEnd = foundEnd !== -1 ? foundEnd : (foundStart === 0 && row.length > 1 ? 1 : -1);
    colName = foundName;
    colType = normCells.findIndex(c =>
     c.includes('kurzus tipus') || c.includes('kurzustipus') || c === 'tipus' || c === 'type'
    );
    colEventKind = normCells.findIndex(c =>
     c.includes('esemeny tipus') || c.includes('esemenytipus') || c.includes('kategoria')
    );
    break;
   }
  }

  if (headerRowIdx === -1) return;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
   const row = Array.isArray(rows[r]) ? rows[r] : [];
   const rawStart = row[colStart];
   const rawEnd = colEnd !== -1 ? row[colEnd] : '';
   const rawName = String(row[colName] || '').trim();
   const rawType = colType !== -1 ? String(row[colType] || '').trim() : '';
   const rawEventKind = colEventKind !== -1 ? normalizeCourseNameForTimetable(row[colEventKind]) : '';

   if (!rawName) continue;

   if (
    rawEventKind.includes('vizsga') ||
    rawEventKind.includes('exam') ||
    rawEventKind.includes('szunet') ||
    rawEventKind.includes('holiday')
   ) {
    continue;
   }

   const parsedStart = parseNeptunTimetableStart(rawStart);
   if (!parsedStart) continue;

   if (dateRange && (parsedStart.date < dateRange.minDate || parsedStart.date > dateRange.maxDate)) {
    continue;
   }

   const parsedEnd = parseNeptunTimetableStart(rawEnd);
   const endTimeStr = parsedEnd?.time || '';

   const cleanedDisplayName = rawName.replace(/\s*\([A-Z0-9_\-\/]{4,}\)\s*$/i, '').trim() || rawName;
   const normName = normalizeCourseNameForTimetable(cleanedDisplayName);
   if (!normName) continue;

   const kind = classifyTimetableCourseType(`${rawType} ${rawEventKind}`);
   if (!courseMap.has(normName)) {
    courseMap.set(normName, {
     name: cleanedDisplayName,
     normalizedName: normName,
     strippedName: stripParentheticalsForTimetable(cleanedDisplayName),
     practice: [],
     lecture: []
    });
   }

   const entry = courseMap.get(normName);
   const list = kind === 'lecture' ? entry.lecture : entry.practice;
   if (!list.some(it => it.date === parsedStart.date && it.time === parsedStart.time && (it.endTime || '') === endTimeStr)) {
    list.push({
     date: parsedStart.date,
     time: parsedStart.time,
     endTime: endTimeStr,
     sortKey: parsedStart.sortKey
    });
    totalEvents += 1;
   }
  }
 });
 const courses = Array.from(courseMap.values()).map(c => ({
  ...c,
  practice: [...c.practice].sort((a, b) => a.sortKey.localeCompare(b.sortKey)),
  lecture: [...c.lecture].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
 }));

 return { courses, totalEvents };
}

export function matchTimetableToSemesterSubjects(parsedTimetable, semSubjects) {
 const courses = parsedTimetable?.courses || [];
 const matched = [];
 const unmatchedSubjects = [];
 const usedCourseKeys = new Set();

 (semSubjects || []).forEach((subj) => {
  if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return;
  const subjNorm = normalizeCourseNameForTimetable(subj.name);
  const subjStripped = stripParentheticalsForTimetable(subj.name);
  if (!subjNorm) return;

  let bestCourse = courses.find(c => !usedCourseKeys.has(c.normalizedName) && c.normalizedName === subjNorm);

  if (!bestCourse && subjStripped) {
   bestCourse = courses.find(c =>
    !usedCourseKeys.has(c.normalizedName) &&
    (c.strippedName === subjStripped || c.normalizedName === subjStripped)
   );
  }

  if (!bestCourse && subjStripped.length >= 5) {
   const subjTokens = subjStripped.split(' ').filter(t => t.length >= 3);
   bestCourse = courses.find(c => {
    if (usedCourseKeys.has(c.normalizedName) || !c.strippedName) return false;
    const cTokens = c.strippedName.split(' ').filter(t => t.length >= 3);
    if (subjTokens.length === 0 || cTokens.length === 0) return false;
    const common = subjTokens.filter(t => cTokens.includes(t));
    const minLen = Math.min(subjTokens.length, cTokens.length);
    return common.length >= minLen && Math.abs(subjTokens.length - cTokens.length) <= 1;
   });
  }

  if (bestCourse) {
   usedCourseKeys.add(bestCourse.normalizedName);
   matched.push({
    subjectId: subj.id,
    subjectName: subj.name,
    excelCourseName: bestCourse.name,
    excelNormalizedName: bestCourse.normalizedName,
    practice: bestCourse.practice,
    lecture: bestCourse.lecture,
    hasLectures: subj.hasLectures !== false
   });
  } else {
   unmatchedSubjects.push({
    subjectId: subj.id,
    subjectName: subj.name,
    hasLectures: subj.hasLectures !== false
   });
  }
 });

 const unmatchedExcelCourses = courses.filter(c => !usedCourseKeys.has(c.normalizedName));
 return { matched, unmatchedSubjects, unmatchedExcelCourses, allExcelCourses: courses };
}
