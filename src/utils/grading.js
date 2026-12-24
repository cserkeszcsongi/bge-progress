import {
  toArraySafe,
  normalizeTemplateMatchKey,
  hasUserEnteredAssessmentData
} from './formatters';

export function getNextZhTitle(assessments = []) {
 const zhList = (assessments || []).filter(a => a.category === 'ZH');
 let maxNum = 0;
 zhList.forEach(zh => {
 const m = String(zh.title || '').trim().match(/^(\d+)\.\s*zh/i);
 if (m) {
 maxNum = Math.max(maxNum, Number(m[1]));
 }
 });
 return `${Math.max(zhList.length, maxNum) + 1}. ZH`;
}

export function createDefaultSessions(count, existing = []) {
 const n = Math.max(0, Number(count) || 0);
 return Array.from({ length: n }, (_, idx) => {
 if (existing[idx]) {
 return { ...existing[idx], index: idx + 1, time: existing[idx].time || '' };
 }
 return {
 id: `att_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 };
 });
}

export function calcMinAttendanceFromPct(totalClasses, pct) {
 const total = Math.max(0, Number(totalClasses) || 0);
 if (total === 0 || pct === '' || pct === null || pct === undefined) return 0;
 const p = Math.min(100, Math.max(0, Number(pct)));
 if (isNaN(p)) return 0;
 return Math.round((total * p) / 100);
}

export function deriveAttendancePct(minCount, totalClasses) {
 const total = Math.max(0, Number(totalClasses) || 0);
 if (total <= 0 || minCount === '' || minCount === null || minCount === undefined) return '';
 const count = Number(minCount);
 if (isNaN(count)) return '';
 return Math.min(100, Math.max(0, Math.round((count / total) * 100)));
}

export function getEffectiveThreshold(rawValue) {
 const num = Number(rawValue);
 if (!isFinite(num) || num <= 0) return 0;
 return Number.isInteger(num) ? Math.max(0, +(num - 0.5).toFixed(2)) : num;
}

export function getGradeFromScore(score) {
 if (score >= 89.5) return 5;
 if (score >= 79.5) return 4;
 if (score >= 69.5) return 3;
 if (score >= 59.5) return 2;
 return 2;
}

export function getNextOfferedGradeMilestone(currentScore, baseOfferedMin = 59.5) {
 const rawMin2 = (baseOfferedMin !== undefined && baseOfferedMin !== null && baseOfferedMin !== '')
  ? Number(baseOfferedMin)
  : 59.5;
 const min2 = getEffectiveThreshold(rawMin2);
 const steps = [
 { grade: 2, threshold: min2 },
 { grade: 3, threshold: Math.max(min2, 69.5) },
 { grade: 4, threshold: Math.max(min2, 79.5) },
 { grade: 5, threshold: Math.max(min2, 89.5) }
 ];

 for (const step of steps) {
 if (currentScore < step.threshold) {
 return {
 targetGrade: step.grade,
 threshold: step.threshold,
 needed: Math.max(0, +(step.threshold - currentScore).toFixed(2)),
 allMaxed: false
 };
 }
 }

 return {
 targetGrade: 5,
 threshold: steps[3].threshold,
 needed: 0,
 allMaxed: true
 };
}

export function evaluateCappedItems(items, cap, getEffectiveScore) {
 const hasCap = cap !== null && cap !== undefined && cap !== '' && Number(cap) > 0;
 const numericCap = hasCap ? Number(cap) : Infinity;
 let runningCounted = 0;
 let rawElert = 0;
 let rawMax = 0;

 const processed = items.map(item => {
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(eff);
 const rawPts = hasScore ? Math.max(0, Number(eff)) : 0;
 const itemMax = (item.max !== null && item.max !== undefined && item.max !== '') ? (Number(item.max) || 0) : 0;

 rawElert += rawPts;
 rawMax += itemMax;

 const remaining = Math.max(0, +(numericCap - runningCounted).toFixed(4));
 let isExceedingCap = false;
 let isPartialCap = false;
 let countedPts = 0;

 if (hasCap && remaining <= 0) {
 isExceedingCap = true;
 countedPts = 0;
 } else if (hasCap && hasScore && rawPts > remaining) {
 isPartialCap = true;
 countedPts = remaining;
 runningCounted = numericCap;
 } else {
 countedPts = rawPts;
 runningCounted = +(runningCounted + rawPts).toFixed(4);
 }

 return {
 item,
 capMeta: hasCap
 ? {
 cap: numericCap,
 isExceedingCap,
 isPartialCap,
 countedPts: +countedPts.toFixed(2)
 }
 : null
 };
 });

 return {
 processed,
 countedElert: +runningCounted.toFixed(2),
 rawElert: +rawElert.toFixed(2),
 effectiveMax: hasCap ? numericCap : +rawMax.toFixed(2)
 };
}

export function sortCollectorItems(items, collectorConfig, getEffectiveScore) {
 const list = [...(items || [])];
 const mode = collectorConfig?.mode || 'custom';

 const getItemScoreForSort = (item) => {
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 if (!hasScore) return null;
 const base = Number(eff);
 const bonus = (item.category === 'ZH' && item.bonusPoints !== null && item.bonusPoints !== undefined && item.bonusPoints !== '' && !isNaN(Number(item.bonusPoints)))
 ? Number(item.bonusPoints)
 : 0;
 return +(base + bonus).toFixed(4);
 };

 if (mode === 'az') {
 list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true }));
 } else if (mode === 'za') {
 list.sort((a, b) => (b.title || '').localeCompare(a.title || '', 'hu', { numeric: true }));
 } else if (mode === 'points_desc') {
 list.sort((a, b) => {
 const sa = getItemScoreForSort(a);
 const sb = getItemScoreForSort(b);
 if (sa === null && sb === null) return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 if (sa === null) return 1;
 if (sb === null) return -1;
 if (sb !== sa) return sb - sa;
 return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 });
 } else if (mode === 'points_asc') {
 list.sort((a, b) => {
 const sa = getItemScoreForSort(a);
 const sb = getItemScoreForSort(b);
 if (sa === null && sb === null) return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 if (sa === null) return 1;
 if (sb === null) return -1;
 if (sa !== sb) return sa - sb;
 return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 });
 } else if (mode === 'custom') {
 const customOrder = Array.isArray(collectorConfig?.customOrder) ? collectorConfig.customOrder : [];
 if (customOrder.length > 0) {
 const idxMap = new Map(customOrder.map((id, idx) => [id, idx]));
 list.sort((a, b) => {
 const ia = idxMap.has(a.id) ? idxMap.get(a.id) : Number.MAX_SAFE_INTEGER;
 const ib = idxMap.has(b.id) ? idxMap.get(b.id) : Number.MAX_SAFE_INTEGER;
 if (ia !== ib) return ia - ib;
 return 0;
 });
 }
 }

 return list;
}

export function mergeSubjectWithTemplate(subj, tpl, tplUpdatedMs) {
 const now = Date.now();
 const rand = () => Math.random().toString(36).slice(2, 6);

 const existingBuckets = toArraySafe(subj.customBuckets);
 const existingAssessments = toArraySafe(subj.assessments);
 const tplBuckets = toArraySafe(tpl.customBuckets);
 const tplAssessments = toArraySafe(tpl.assessments);

 const bucketIdMap = {};
 const matchedExistingBucketIds = new Set();
 const mergedBuckets = [];

 tplBuckets.forEach((tb, idx) => {
 let match = existingBuckets.find(eb => !matchedExistingBucketIds.has(eb.id) && eb.templateBucketId && eb.templateBucketId === tb.id);
 if (!match) {
 const tbKey = normalizeTemplateMatchKey(tb.title);
 match = existingBuckets.find(eb => !matchedExistingBucketIds.has(eb.id) && normalizeTemplateMatchKey(eb.title) === tbKey);
 }
 if (match) {
 matchedExistingBucketIds.add(match.id);
 bucketIdMap[tb.id] = match.id;
 mergedBuckets.push({
 ...match,
 id: match.id,
 templateBucketId: tb.id,
 title: tb.title,
 maxPoints: tb.maxPoints ?? null
 });
 } else {
 const newBId = `bucket_${now}_${idx}_${rand()}`;
 bucketIdMap[tb.id] = newBId;
 mergedBuckets.push({
 id: newBId,
 templateBucketId: tb.id,
 title: tb.title,
 maxPoints: tb.maxPoints ?? null
 });
 }
 });

 existingBuckets.forEach(eb => {
 if (matchedExistingBucketIds.has(eb.id)) return;
 const bucketItems = existingAssessments.filter(a => a.category === 'Egyeb' && a.bucketId === eb.id);
 const hasFilledData = bucketItems.some(hasUserEnteredAssessmentData);
 if (!eb.templateBucketId || hasFilledData) {
 mergedBuckets.push(eb);
 }
 });

 const keptBucketIds = new Set(mergedBuckets.map(b => b.id));

 const matchedExistingAssessmentIds = new Set();
 const mergedAssessments = [];

 tplAssessments.filter(ta => ta && ta.category !== 'Pluszpont').forEach((ta, idx) => {
 const mappedBucketId = ta.category === 'Egyeb'
 ? (ta.bucketId && bucketIdMap[ta.bucketId] ? bucketIdMap[ta.bucketId] : null)
 : undefined;

 let match = existingAssessments.find(
 ea => !matchedExistingAssessmentIds.has(ea.id) && ea.templateItemId && ea.templateItemId === ta.id
 );
 if (!match) {
 const taTitleKey = normalizeTemplateMatchKey(ta.title);
 match = existingAssessments.find(ea => {
 if (matchedExistingAssessmentIds.has(ea.id)) return false;
 if (ea.category !== ta.category) return false;
 if (ta.category === 'Egyeb' && (ea.bucketId || null) !== (mappedBucketId || null)) return false;
 return normalizeTemplateMatchKey(ea.title) === taTitleKey;
 });
 }

 const tplHasMax = ta.max !== undefined && ta.max !== null && ta.max !== '' && !isNaN(Number(ta.max));

 if (match) {
 matchedExistingAssessmentIds.add(match.id);
 const mergedItem = {
 ...match,
 id: match.id,
 templateItemId: ta.id,
 category: ta.category,
 title: ta.title,
 date: (match.date && String(match.date).trim() !== '') ? match.date : '',
 time: (match.time && String(match.time).trim() !== '') ? match.time : '',
 max: tplHasMax ? Number(ta.max) : (match.max ?? null),
 achieved: match.achieved !== undefined ? match.achieved : null
 };
 if (ta.category === 'ZH') {
 mergedItem.bonusPoints = match.bonusPoints !== undefined ? match.bonusPoints : null;
 }
 if (ta.category === 'Egyeb') {
 mergedItem.bucketId = mappedBucketId ?? null;
 }
 mergedAssessments.push(mergedItem);
 } else {
 const newItem = {
 id: `item_${now}_${idx}_${rand()}`,
 templateItemId: ta.id,
 category: ta.category,
 title: ta.title,
 date: '',
 time: '',
 max: tplHasMax ? Number(ta.max) : null,
 achieved: null
 };
 if (ta.category === 'ZH') {
 newItem.bonusPoints = null;
 }
 if (ta.category === 'Egyeb') {
 newItem.bucketId = mappedBucketId ?? null;
 }
 mergedAssessments.push(newItem);
 }
 });

 existingAssessments.forEach(ea => {
 if (matchedExistingAssessmentIds.has(ea.id)) return;
 if (hasUserEnteredAssessmentData(ea) || !ea.templateItemId) {
 const preserved = { ...ea };
 if (preserved.category === 'Egyeb' && preserved.bucketId && !keptBucketIds.has(preserved.bucketId)) {
 preserved.bucketId = null;
 }
 mergedAssessments.push(preserved);
 }
 });

 const isExam = (tpl.courseKind || 'regular') === 'exam';
 const existingSessions = toArraySafe(subj.attendanceSessions);
 let lastFilledPracIdx = -1;
 existingSessions.forEach((s, idx) => {
 if (s && ((s.status !== null && s.status !== undefined) || (s.date && String(s.date).trim() !== ''))) {
 lastFilledPracIdx = idx;
 }
 });
 const tplTotalClasses = isExam ? 0 : Math.max(0, Number(tpl.totalClasses) || 0);
 const finalTotalClasses = isExam ? 0 : Math.max(tplTotalClasses, lastFilledPracIdx + 1);
 const mergedSessions = isExam
 ? []
 : Array.from({ length: finalTotalClasses }, (_, idx) => {
 const ex = existingSessions[idx];
 return {
 id: ex?.id || `att_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: (ex?.date && String(ex.date).trim() !== '') ? ex.date : '',
 time: (ex?.time && String(ex.time).trim() !== '') ? ex.time : '',
 status: ex?.status ?? null
 };
 });

 const existingLecSessions = toArraySafe(subj.lectureAttendanceSessions);
 let lastFilledLecIdx = -1;
 existingLecSessions.forEach((s, idx) => {
 if (s && ((s.status !== null && s.status !== undefined) || (s.date && String(s.date).trim() !== ''))) {
 lastFilledLecIdx = idx;
 }
 });
 const hasLectures = !isExam && (tpl.hasLectures !== false || lastFilledLecIdx >= 0);
 const finalTotalLectures = hasLectures ? Math.max(finalTotalClasses, lastFilledLecIdx + 1) : 0;
 const mergedLectureSessions = hasLectures
 ? Array.from({ length: finalTotalLectures }, (_, idx) => {
 const ex = existingLecSessions[idx];
 return {
 id: ex?.id || `lec_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: (ex?.date && String(ex.date).trim() !== '') ? ex.date : '',
 time: (ex?.time && String(ex.time).trim() !== '') ? ex.time : '',
 status: ex?.status ?? null
 };
 })
 : [];

 return {
 ...subj,
 templateId: tpl.id,
 templateSyncedAtMs: tplUpdatedMs,
 courseKind: tpl.courseKind || 'regular',
 name: tpl.name,
 credits: Number(tpl.credits) || 0,
 alairasMin: isExam ? 0 : (Number(tpl.alairasMin) || 0),
 megajanlottMin: isExam
 ? 59.5
 : (tpl.megajanlottMin !== undefined && tpl.megajanlottMin !== null && tpl.megajanlottMin !== ''
 ? Number(tpl.megajanlottMin)
 : 59.5),
 megajanlottMinZH: isExam ? 0 : (Number(tpl.megajanlottMinZH) || 0),
 totalClasses: finalTotalClasses,
 minAttendanceAlairas: isExam
 ? 0
 : (tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? calcMinAttendanceFromPct(finalTotalClasses, tpl.minAttendanceAlairasPct)
 : (Number(tpl.minAttendanceAlairas) || 0)),
 minAttendanceAlairasPct: isExam
 ? 0
 : (tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? Number(tpl.minAttendanceAlairasPct)
 : (deriveAttendancePct(tpl.minAttendanceAlairas, finalTotalClasses) || 0)),
 minAttendanceMegajanlott: isExam
 ? 0
 : (tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? calcMinAttendanceFromPct(finalTotalClasses, tpl.minAttendanceMegajanlottPct)
 : (Number(tpl.minAttendanceMegajanlott) || 0)),
 minAttendanceMegajanlottPct: isExam
 ? 0
 : (tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? Number(tpl.minAttendanceMegajanlottPct)
 : (deriveAttendancePct(tpl.minAttendanceMegajanlott, finalTotalClasses) || 0)),
 attendanceSessions: mergedSessions,
 hasLectures,
 totalLectures: finalTotalLectures,
 lectureAttendanceSessions: mergedLectureSessions,
 customBuckets: mergedBuckets,
 assessments: mergedAssessments
 };
}
