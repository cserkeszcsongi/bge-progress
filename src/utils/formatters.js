export function toArraySafe(val) {
 if (Array.isArray(val)) return val;
 if (val && typeof val === 'object') return Object.values(val);
 return [];
}

export function formatHu(val, fixedDecimals = null) {
 if (val === null || val === undefined || val === '' || isNaN(Number(val))) return '0';
 const num = Number(val);
 const str = fixedDecimals !== null ? num.toFixed(fixedDecimals) : String(num);
 return str.replace('.', ',');
}

export function formatPct(achieved, max) {
 if (!max || Number(max) <= 0 || achieved === null || achieved === undefined || achieved === '' || isNaN(achieved)) {
 return null;
 }
 return Number(((Number(achieved) / Number(max)) * 100).toFixed(1));
}

export function normalizeTemplateMatchKey(str) {
 return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function hasUserEnteredAssessmentData(a) {
 if (!a) return false;
 const hasAchieved = a.achieved !== null && a.achieved !== undefined && a.achieved !== '' && !isNaN(Number(a.achieved));
 const hasBonus = a.bonusPoints !== null && a.bonusPoints !== undefined && a.bonusPoints !== '' && !isNaN(Number(a.bonusPoints));
 return hasAchieved || hasBonus || Boolean(a.isJokerRewritten);
}
