import { useState, useEffect } from 'react';

export function normalizeTimeHHMM(rawTime, fallback = '08:00') {
 const str = String(rawTime || '').trim();
 const m = str.match(/^(\d{1,2})[:.](\d{2})$/);
 if (!m) return fallback;
 const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
 const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
 if (isNaN(hh) || isNaN(mm)) return fallback;
 return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function parseTimeHHMMToMinutes(rawTime) {
 const norm = normalizeTimeHHMM(rawTime, '');
 if (!norm) return null;
 const [hStr, mStr] = norm.split(':');
 return Number(hStr) * 60 + Number(mStr);
}

export function formatMinutesToHHMM(totalMins) {
 const clamped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
 const hh = Math.floor(clamped / 60);
 const mm = clamped % 60;
 return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function deriveDefaultSessionEndTime(startTimeRaw, fallbackDurationMins = 90) {
 const startNorm = startTimeRaw ? normalizeTimeHHMM(startTimeRaw, '') : '';
 if (!startNorm) return '';
 const startMins = parseTimeHHMMToMinutes(startNorm);
 if (startMins === null) return '';
 return formatMinutesToHHMM(startMins + Math.max(15, Number(fallbackDurationMins) || 90));
}

export function formatSessionDateTimeRangeHu(dateRaw, startTimeRaw, endTimeRaw = '', fallbackDurationMins = 90) {
 const dateIso = normalizeDateToIso(dateRaw);
 const startNorm = startTimeRaw ? normalizeTimeHHMM(startTimeRaw, '') : '';
 if (!dateIso || !startNorm) return '';
 const dateDot = `${dateIso.replace(/-/g, '.')}.`;
 const explicitEndNorm = endTimeRaw ? normalizeTimeHHMM(endTimeRaw, '') : '';
 const endNorm = explicitEndNorm || deriveDefaultSessionEndTime(startNorm, fallbackDurationMins);
 return endNorm ? `${dateDot} ${startNorm} - ${endNorm}` : `${dateDot} ${startNorm}`;
}

export function getTodayFormattedHu() {
 const now = new Date();
 const y = now.getFullYear();
 const m = String(now.getMonth() + 1).padStart(2, '0');
 const d = String(now.getDate()).padStart(2, '0');
 return `${y}. ${m}. ${d}.`;
}

export function getCurrentTimeHHMM() {
 const now = new Date();
 const hh = String(now.getHours()).padStart(2, '0');
 const mm = String(now.getMinutes()).padStart(2, '0');
 return `${hh}:${mm}`;
}

export function getReleaseTime(rel) {
 if (!rel) return '';
 if (rel.time && String(rel.time).trim()) {
  return String(rel.time).trim();
 }
 if (rel.createdAt) {
  const dt = new Date(rel.createdAt);
  if (!isNaN(dt.getTime())) {
   const hh = String(dt.getHours()).padStart(2, '0');
   const mm = String(dt.getMinutes()).padStart(2, '0');
   return `${hh}:${mm}`;
  }
 }
 return '';
}

export function formatReleaseDateTime(rel) {
 if (!rel) return '';
 const datePart = rel.date || '';
 const timePart = getReleaseTime(rel);
 return timePart ? `${datePart} • ${timePart}` : datePart;
}

export function getTodayIsoLocal() {
 const now = new Date();
 const y = now.getFullYear();
 const m = String(now.getMonth() + 1).padStart(2, '0');
 const d = String(now.getDate()).padStart(2, '0');
 return `${y}-${m}-${d}`;
}

export function getTodayWeekdayHu() {
 const days = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
 return days[new Date().getDay()] || '';
}

export function normalizeDateToIso(rawDate) {
 if (!rawDate) return '';
 const str = String(rawDate).trim();
 if (!str) return '';
 if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
 const m = str.match(/^(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (m) {
  return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
 }
 return '';
}

export function parseKeyboardAttendanceDate(rawInput) {
 const str = String(rawInput || '').trim();
 if (!str) return '';

 const buildValidIso = (yearNum, monthNum, dayNum) => {
  if (yearNum < 2000 || yearNum > 2099) return null;
  if (monthNum < 1 || monthNum > 12) return null;
  if (dayNum < 1 || dayNum > 31) return null;
  const dt = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  if (
   dt.getUTCFullYear() !== yearNum ||
   dt.getUTCMonth() + 1 !== monthNum ||
   dt.getUTCDate() !== dayNum
  ) {
   return null;
  }
  return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
 };

 // Compact 8 digits: 20260901
 const compact8 = str.match(/^(\d{4})(\d{2})(\d{2})$/);
 if (compact8) {
  return buildValidIso(Number(compact8[1]), Number(compact8[2]), Number(compact8[3]));
 }

 // Full date with separators: 2026-09-01, 2026.09.01., 2026. 09. 01., 2026/9/1
 const fullSep = str.match(/^(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (fullSep) {
  return buildValidIso(Number(fullSep[1]), Number(fullSep[2]), Number(fullSep[3]));
 }

 // Short month+day without year: 09.01, 9.1., 09-01, 09/01 -> defaults to current year
 const shortSep = str.match(/^(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (shortSep) {
  return buildValidIso(new Date().getFullYear(), Number(shortSep[1]), Number(shortSep[2]));
 }

 // Compact 4 digits: 0901 -> defaults to current year
 const compact4 = str.match(/^(\d{2})(\d{2})$/);
 if (compact4) {
  return buildValidIso(new Date().getFullYear(), Number(compact4[1]), Number(compact4[2]));
 }

 return null;
}

export function parseKeyboardAttendanceTime(rawInput) {
 const str = String(rawInput || '').trim();
 if (!str) return '';

 const buildValidHHMM = (hh, mm) => {
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
 };

 // Separated: 8:20, 08:20, 8.20, 08-20, 8 20
 const sepMatch = str.match(/^(\d{1,2})[:.\-\s]+(\d{1,2})$/);
 if (sepMatch) {
  return buildValidHHMM(Number(sepMatch[1]), Number(sepMatch[2]));
 }

 // Digits only: "8" -> 08:00, "14" -> 14:00, "820" -> 08:20, "0820" -> 08:20, "1430" -> 14:30
 if (/^\d{1,4}$/.test(str)) {
  if (str.length <= 2) {
   return buildValidHHMM(Number(str), 0);
  }
  if (str.length === 3) {
   return buildValidHHMM(Number(str.slice(0, 1)), Number(str.slice(1)));
  }
  return buildValidHHMM(Number(str.slice(0, 2)), Number(str.slice(2)));
 }

 return null;
}

export function formatCountdownTargetHu(cfg) {
 if (!cfg) return '';
 const dateIso = normalizeDateToIso(cfg.targetDate);
 const isAllDay = Boolean(cfg.isAllDay === true || cfg.targetTime === '');
 const timeStr = isAllDay ? '' : normalizeTimeHHMM(cfg.targetTime, '');
 if (dateIso) {
  return isAllDay
   ? `${dateIso.replace(/-/g, '.')}. (egész napos)`
   : `${dateIso.replace(/-/g, '.')}.${timeStr ? ` ${timeStr}` : ''}`;
 }
 if (typeof cfg.targetAtMs === 'number' && !isNaN(cfg.targetAtMs)) {
  const d = new Date(cfg.targetAtMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}. ${m}. ${day}. ${hh}:${mm}`;
 }
 return '';
}

export function formatCountdownRemaining(remainingMs) {
 const safeMs = Math.max(0, Number(remainingMs) || 0);
 const totalSec = Math.floor(safeMs / 1000);
 const days = Math.floor(totalSec / 86400);
 const hours = Math.floor((totalSec % 86400) / 3600);
 const mins = Math.floor((totalSec % 3600) / 60);
 const secs = totalSec % 60;
 const hh = String(hours).padStart(2, '0');
 const mm = String(mins).padStart(2, '0');
 const ss = String(secs).padStart(2, '0');
 return {
  days,
  hours,
  mins,
  secs,
  fullText: days > 0 ? `${days} nap ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`,
  compactText: days > 0 ? `${days}n ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`
 };
}

export function useIsolatedNowMs(active) {
 const [nowMs, setNowMs] = useState(() => Date.now());
 useEffect(() => {
  if (!active) return;
  let timerId = null;
  let cancelled = false;
  const scheduleNextTick = () => {
   if (cancelled) return;
   const now = Date.now();
   setNowMs(now);
   const delay = Math.max(80, 1000 - (now % 1000) + 20);
   timerId = setTimeout(scheduleNextTick, delay);
  };
  scheduleNextTick();
  const onVis = () => {
   if (document.visibilityState === 'visible') {
    if (timerId) clearTimeout(timerId);
    scheduleNextTick();
   }
  };
  document.addEventListener('visibilitychange', onVis);
  return () => {
   cancelled = true;
   if (timerId) clearTimeout(timerId);
   document.removeEventListener('visibilitychange', onVis);
  };
 }, [active]);
 return nowMs;
}
