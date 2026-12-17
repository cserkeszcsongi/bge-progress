import {
  normalizeTimeHHMM,
  parseTimeHHMMToMinutes,
  formatSessionDateTimeRangeHu
} from './time';

export function escapeIcsText(raw) {
 return String(raw || '')
  .replace(/\\/g, '\\\\')
  .replace(/\r\n|\r|\n/g, '\\n')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,');
}

export function foldIcsLine(line) {
 const str = String(line || '');
 if (str.length <= 73) return str;
 const parts = [];
 let idx = 0;
 while (idx < str.length) {
  const chunkLen = idx === 0 ? 73 : 72;
  parts.push((idx === 0 ? '' : ' ') + str.slice(idx, idx + chunkLen));
  idx += chunkLen;
 }
 return parts.join('\r\n');
}

export function addDaysToIso(isoDate, deltaDays) {
 const [y, m, d] = String(isoDate).split('-').map(Number);
 const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
 return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function formatIsoToIcsDate(isoDate) {
 return String(isoDate || '').replace(/-/g, '');
}

export function buildIcsDateTimeLocal(isoDate, timeHHMM, addMinutes = 0) {
 const [y, m, d] = String(isoDate).split('-').map(Number);
 const [hh, mm] = String(timeHHMM).split(':').map(Number);
 const totalMins = hh * 60 + mm + addMinutes;
 const dayOffset = Math.floor(totalMins / 1440);
 const remMins = ((totalMins % 1440) + 1440) % 1440;
 const endH = Math.floor(remMins / 60);
 const endM = remMins % 60;
 const targetIso = dayOffset !== 0 ? addDaysToIso(isoDate, dayOffset) : isoDate;
 return `${formatIsoToIcsDate(targetIso)}T${String(endH).padStart(2, '0')}${String(endM).padStart(2, '0')}00`;
}

export function buildIcsCalendarContent({ events, calendarName = 'BGE Progress', durationMinutes = 90, reminderMinutes = 30 }) {
 const now = new Date();
 const dtStamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;

 const lines = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//BGE Progress//Kulso Naptar Szinkronizalas//HU',
  'CALSCALE:GREGORIAN',
  'METHOD:PUBLISH',
  `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  'X-WR-TIMEZONE:Europe/Budapest',
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Budapest',
  'X-LIC-LOCATION:Europe/Budapest',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE'
 ];

 (events || []).forEach((ev) => {
  if (!ev || !ev.dateIso) return;
  const uidSafe = String(ev.id || `${ev.dateIso}_${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-zA-Z0-9._-]/g, '_');
  const normTime = ev.time ? normalizeTimeHHMM(ev.time, '') : '';
  const normEndTime = ev.endTime ? normalizeTimeHHMM(ev.endTime, '') : '';
  const summaryRaw = buildCalendarExportTitle(ev);

  const descParts = [
   `Típus: ${ev.typeLabel}`,
   ev.subjectName ? `Tantárgy: ${ev.subjectName}` : '',
   ev.title ? `Megnevezés: ${ev.title}` : '',
   (normTime && normEndTime) ? `Időpont: ${formatSessionDateTimeRangeHu(ev.dateIso, normTime, normEndTime)}` : '',
   ev.scoreText ? `Állapot / Pont: ${ev.scoreText}` : '',
   ev.semesterLabel ? `Félév: ${ev.semesterLabel}` : '',
   'Forrás: BGE Progress (bge-progress.web.app)'
  ].filter(Boolean);

  lines.push('BEGIN:VEVENT');
  lines.push(`UID:bge-progress-${uidSafe}@bge-progress.web.app`);
  lines.push(`DTSTAMP:${dtStamp}`);

  if (normTime) {
   const startStr = buildIcsDateTimeLocal(ev.dateIso, normTime, 0);
   let endStr = buildIcsDateTimeLocal(ev.dateIso, normTime, Math.max(15, Number(durationMinutes) || 90));
   if (normEndTime) {
    const startMins = parseTimeHHMMToMinutes(normTime);
    const endMins = parseTimeHHMMToMinutes(normEndTime);
    if (startMins !== null && endMins !== null) {
     const diffMins = endMins >= startMins ? (endMins - startMins) : ((endMins + 1440) - startMins);
     if (diffMins > 0) {
      endStr = buildIcsDateTimeLocal(ev.dateIso, normTime, diffMins);
     }
    }
   }
   lines.push(`DTSTART;TZID=Europe/Budapest:${startStr}`);
   lines.push(`DTEND;TZID=Europe/Budapest:${endStr}`);
  } else {
   const startDate = formatIsoToIcsDate(ev.dateIso);
   const endDate = formatIsoToIcsDate(addDaysToIso(ev.dateIso, 1));
   lines.push(`DTSTART;VALUE=DATE:${startDate}`);
   lines.push(`DTEND;VALUE=DATE:${endDate}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(summaryRaw)}`);
  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
  lines.push(`CATEGORIES:${escapeIcsText(ev.typeLabel || 'BGE Progress')}`);
  lines.push('STATUS:CONFIRMED');

  const remMins = Number(reminderMinutes) || 0;
  if (remMins > 0) {
   lines.push('BEGIN:VALARM');
   lines.push('ACTION:DISPLAY');
   lines.push(`DESCRIPTION:${escapeIcsText(summaryRaw)}`);
   if (remMins >= 1440 && remMins % 1440 === 0) {
    lines.push(`TRIGGER:-P${Math.round(remMins / 1440)}D`);
   } else {
    lines.push(`TRIGGER:-PT${remMins}M`);
   }
   lines.push('END:VALARM');
  }

  lines.push('END:VEVENT');
 });

 lines.push('END:VCALENDAR');
 return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export function buildGoogleCalendarSingleEventUrl(ev, durationMinutes = 90) {
 if (!ev || !ev.dateIso) return 'https://calendar.google.com/calendar/render';
 const normTime = ev.time ? normalizeTimeHHMM(ev.time, '') : '';
 const normEndTime = ev.endTime ? normalizeTimeHHMM(ev.endTime, '') : '';
 const title = buildCalendarExportTitle(ev);

 let datesParam = '';
 if (normTime) {
  const startStr = buildIcsDateTimeLocal(ev.dateIso, normTime, 0);
  let endStr = buildIcsDateTimeLocal(ev.dateIso, normTime, Math.max(15, Number(durationMinutes) || 90));
  if (normEndTime) {
   const startMins = parseTimeHHMMToMinutes(normTime);
   const endMins = parseTimeHHMMToMinutes(normEndTime);
   if (startMins !== null && endMins !== null) {
    const diffMins = endMins >= startMins ? (endMins - startMins) : ((endMins + 1440) - startMins);
    if (diffMins > 0) {
     endStr = buildIcsDateTimeLocal(ev.dateIso, normTime, diffMins);
    }
   }
  }
  datesParam = `${startStr}/${endStr}`;
 } else {
  const startDate = formatIsoToIcsDate(ev.dateIso);
  const endDate = formatIsoToIcsDate(addDaysToIso(ev.dateIso, 1));
  datesParam = `${startDate}/${endDate}`;
 }

 const descParts = [
  `Típus: ${ev.typeLabel}`,
  ev.subjectName ? `Tantárgy: ${ev.subjectName}` : '',
  ev.title ? `Megnevezés: ${ev.title}` : '',
  ev.scoreText ? `Állapot / Pont: ${ev.scoreText}` : '',
  'Forrás: BGE Progress'
 ].filter(Boolean);

 const params = new URLSearchParams({
  action: 'TEMPLATE',
  text: title,
  dates: datesParam,
  ctz: 'Europe/Budapest',
  details: descParts.join('\n')
 });
 return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildCalendarExportTitle(ev) {
 if (!ev) return '';
 const subjName = String(ev.subjectName || '').trim();
 const rawTitle = String(ev.title || '').trim();
 if (ev.typeKey === 'countdown') {
  return `[${ev.typeLabel}] ${subjName}`;
 }
 if (ev.typeKey === 'lecture') {
  return `E | ${subjName}`;
 }
 if (ev.typeKey === 'practice') {
  return `GY | ${subjName}`;
 }
 if (ev.typeKey === 'exam') {
  return `VIZSGA | ${subjName}`;
 }
 if (ev.typeKey === 'zh') {
  const zhNumMatch = rawTitle.match(/^(\d+)\.\s*zh/i);
  const zhLabel = zhNumMatch ? `${zhNumMatch[1]}. ZH` : (rawTitle || 'ZH');
  return `${zhLabel} | ${subjName}`;
 }
 return rawTitle ? `${rawTitle} | ${subjName}` : subjName;
}
