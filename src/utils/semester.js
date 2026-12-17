export function buildSemesterFromStartInput(yearInput, season) {
 const year = parseInt(yearInput, 10);
 if (isNaN(year) || year < 2000 || year > 2099) {
 return null;
 }
 if (season === 'tavasz') {
 return {
 code: `${year - 1}/${year}/2`,
 description: `${year - 1}/${year}-es tanév • 2. (tavaszi) szemeszter`
 };
 }
 return {
 code: `${year}/${year + 1}/1`,
 description: `${year}/${year + 1}-es tanév • 1. (őszi) szemeszter`
 };
}

export function getCanonicalSemesterCode(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = Number(yearMatch[1]);
 let term = yearMatch[3] ? Number(yearMatch[3]) : null;
 if (!term) {
 if (/tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) term = 2;
 else term = 1;
 }
 return `${startYear}/${startYear + 1}/${term}`;
 }
 return str.replace(/\s*\(\d+\.\s*félév\)\s*/gi, '').trim();
}

export function getSemesterLinearIndex(semName) {
 const canonical = getCanonicalSemesterCode(semName);
 const m = canonical.match(/^(20\d{2})\/20\d{2}\/([12])$/);
 if (!m) return null;
 return Number(m[1]) * 2 + (Number(m[2]) - 1);
}

export function parseExplicitSemesterOrdinal(semName) {
 const m = String(semName || '').match(/\((\d+)\.\s*félév\)/i);
 if (m) return Number(m[1]);
 const m2 = String(semName || '').match(/^(\d+)\.\s*félév$/i);
 if (m2) return Number(m2[1]);
 return null;
}

export function parseAcademicYearInfo(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = yearMatch[1];
 const endShort = yearMatch[2];
 const yearKey = `${startYear}/${endShort}`;
 let term = yearMatch[3] ? Number(yearMatch[3]) : null;
 if (!term) {
 if (/őszi|1\.\s*félév|3\.\s*félév|5\.\s*félév|7\.\s*félév/i.test(str)) term = 1;
 else if (/tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) term = 2;
 }
 return {
 yearKey,
 baseLabel: `${startYear}/${endShort}-es tanév`,
 explicitYearNum: null,
 term
 };
 }
 const semNumMatch = str.match(/(\d+)\.\s*félév/i);
 if (semNumMatch) {
 const semNum = Number(semNumMatch[1]);
 const acadIdx = Math.ceil(semNum / 2);
 return {
 yearKey: `tanev_${acadIdx}`,
 baseLabel: `${acadIdx}. tanév`,
 explicitYearNum: acadIdx,
 term: semNum % 2 === 1 ? 1 : 2
 };
 }
 return {
 yearKey: 'egyeb',
 baseLabel: 'Egyéb félévek',
 explicitYearNum: null,
 term: null
 };
}

export function getCurrentSemesterCode() {
 const now = new Date();
 const y = now.getFullYear();
 const m = now.getMonth() + 1;
 if (m >= 8) return `${y}/${y + 1}/1`;
 if (m === 1) return `${y - 1}/${y}/1`;
 return `${y - 1}/${y}/2`;
}

export function getCurrentSemesterMeta() {
 const code = getCurrentSemesterCode();
 const m = code.match(/^(20\d{2})\/(20\d{2})\/([12])$/);
 const startYear = m ? Number(m[1]) : new Date().getFullYear();
 const endYear = m ? Number(m[2]) : startYear + 1;
 const term = m ? Number(m[3]) : 1;
 return {
 code,
 startYear,
 endYear,
 term,
 seasonLabel: term === 1 ? 'Őszi félév' : 'Tavaszi félév',
 linearIndex: startYear * 2 + (term - 1)
 };
}

export function buildPastSemestersList(currentOrdinal) {
 const ord = Math.max(1, Math.min(12, parseInt(currentOrdinal, 10) || 1));
 if (ord <= 1) return [];
 const currentMeta = getCurrentSemesterMeta();
 const list = [];

 for (let pastOrd = 1; pastOrd < ord; pastOrd++) {
 const stepsBack = ord - pastOrd;
 const lin = currentMeta.linearIndex - stepsBack;
 const startYear = Math.floor(lin / 2);
 const term = (lin % 2) + 1;
 const code = `${startYear}/${startYear + 1}/${term}`;
 list.push({
 ordinal: pastOrd,
 code,
 term,
 seasonLabel: term === 1 ? 'Őszi félév' : 'Tavaszi félév',
 fullLabel: `${code} (${pastOrd}. félév)`
 });
 }

 return list;
}

export function isCurrentSemester(semName) {
 const currentCode = getCurrentSemesterCode();
 if (getCanonicalSemesterCode(semName) === currentCode) return true;
 const currentInfo = parseAcademicYearInfo(currentCode);
 const targetInfo = parseAcademicYearInfo(semName);
 return (
 currentInfo.yearKey !== 'egyeb' &&
 currentInfo.yearKey === targetInfo.yearKey &&
 currentInfo.term !== null &&
 currentInfo.term === targetInfo.term
 );
}

export function extractSemesterEditInputs(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = Number(yearMatch[1]);
 let term = yearMatch[3] ? Number(yearMatch[3]) : 1;
 if (!yearMatch[3] && /tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) {
 term = 2;
 }
 if (term === 2) {
 return { startYear: String(startYear + 1), season: 'tavasz' };
 }
 return { startYear: String(startYear), season: 'osz' };
 }
 return { startYear: String(new Date().getFullYear()), season: 'osz' };
}
