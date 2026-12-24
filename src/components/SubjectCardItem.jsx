import React, { memo } from 'react';
import { Check } from 'lucide-react';
import { JokerIcon } from './Icons';
import { formatHu } from '../utils/formatters';

export const SubjectCardItem = memo(function SubjectCardItem({
 subj,
 st,
 simpleView,
 darkMode,
 bgCard,
 bgSubCard,
 textStrong,
 textMuted,
 onOpenSubject
}) {
 const hasJokerInSubject = (subj.assessments || []).some(a => a.isJokerRewritten);
 const subjCourseType = subj.courseType || 'mandatory';
 const isElective = subjCourseType === 'elective';
 const isMandatoryElective = subjCourseType === 'mandatory_elective';
 const alairasMin = Number(subj.alairasMin) || 0;
 const megajanlottMin = st.megajanlottMin;
 const megajanlottMinZH = st.megajanlottMinZH;

 const barElert = st.osszElert;
 const barBaseMax = st.osszMax;
 const barMegajanlottMin = megajanlottMin;

 const barMax = Math.max(barBaseMax, alairasMin, barMegajanlottMin, megajanlottMinZH, 1);
 const fillPct = Math.min(100, Math.max(0, (barElert / barMax) * 100));

 // Status color theme (Indigo / Emerald / Amber / Rose)
 let statusHex = '#6366F1'; // Indigo default
 let barColorClass = 'bg-indigo-500';
 let statusSoftClass = darkMode
  ? 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35'
  : 'bg-indigo-50 text-indigo-700 border-indigo-200';

 if (st.isFailed) {
  statusHex = '#F43F5E';
  barColorClass = 'bg-rose-500';
  statusSoftClass = darkMode
   ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
   : 'bg-rose-50 text-rose-700 border-rose-200';
 } else if (st.megajanlottTeljesul || st.progressStage === 'offered') {
  statusHex = '#10B981';
  barColorClass = 'bg-emerald-500';
  statusSoftClass = darkMode
   ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
   : 'bg-emerald-50 text-emerald-700 border-emerald-200';
 } else if (st.progressStage === 'joker_pending') {
  statusHex = '#8B5CF6';
  barColorClass = 'bg-violet-500';
  statusSoftClass = darkMode
   ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
   : 'bg-violet-50 text-violet-800 border-violet-200';
 } else if (st.alairasTeljesul) {
  statusHex = '#0EA5E9';
  barColorClass = 'bg-sky-500';
  statusSoftClass = darkMode
   ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
   : 'bg-sky-50 text-sky-700 border-sky-200';
 } else {
  statusHex = '#F59E0B';
  barColorClass = 'bg-amber-500';
  statusSoftClass = darkMode
   ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
   : 'bg-amber-50 text-amber-800 border-amber-200';
 }

 const cardSurfaceClass = st.isFailed
  ? darkMode
   ? 'bg-rose-950/25 border-rose-500/45 hover:border-rose-400'
   : 'bg-rose-50/80 border-rose-300 hover:border-rose-400'
  : st.isSubjectCompleted
   ? `${bgCard} !border-emerald-500/75 hover:!border-emerald-400`
   : `${bgCard} hover:border-indigo-400/70`;

 const ms = st.nextOfferedMilestone;
 const gradeLabelPrefix = (st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy' : 'Megajánlott';
 const needsMoreZhPointsAfterTotalMet = Boolean(
  !st.isFailed &&
  !st.isGradeOnlyCard &&
  !st.isExamCourse &&
  !st.needsAutoExam &&
  st.megajanlottPontOk &&
  megajanlottMinZH > 0 &&
  !st.megajanlottZHOk &&
  st.megajanlottZHHianyzik > 0
 );

 let primaryMilestoneText = '';
 let primaryMilestoneTone = textMuted;
 if (st.isFailed) {
  primaryMilestoneText = st.autoFailedByNoSignature
   ? 'Nincs aláírás • Vizsgára nem bocsátható'
   : 'Nem teljesített tárgy • Nem számít az átlagba';
  primaryMilestoneTone = 'text-rose-500 font-semibold';
 } else if (!st.isGradeOnlyCard) {
  const gradeSuffix = { 2: '2-eshez', 3: '3-ashoz', 4: '4-eshez', 5: '5-öshöz' };
  const unit = (st.isExamCourse || st.needsAutoExam) ? '%' : ' p';
  if (!st.isExamCourse && !st.needsAutoExam && !st.alairasTeljesul && st.alairasHianyzik > 0) {
   primaryMilestoneText = `Aláíráshoz még ${formatHu(st.alairasHianyzik)} p kell`;
   primaryMilestoneTone = darkMode ? 'text-amber-300 font-semibold' : 'text-amber-700 font-semibold';
  } else if (needsMoreZhPointsAfterTotalMet) {
   primaryMilestoneText = `ZH-kból még ${formatHu(st.megajanlottZHHianyzik)} p kell (min. ${formatHu(megajanlottMinZH)} p)`;
   primaryMilestoneTone = darkMode ? 'text-amber-300 font-semibold' : 'text-amber-700 font-semibold';
  } else if (ms.allMaxed && (st.isExamCourse || st.needsAutoExam || st.megajanlottZHOk)) {
   primaryMilestoneText = `${gradeLabelPrefix} 5-ös elérve!`;
   primaryMilestoneTone = 'text-emerald-500 font-semibold';
  } else {
   const effectiveNeeded = (!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0)
    ? Math.max(ms.needed, st.megajanlottZHHianyzik)
    : ms.needed;
   primaryMilestoneText = `${gradeLabelPrefix} ${gradeSuffix[ms.targetGrade]} még ${formatHu(effectiveNeeded)}${unit} kell`;
   primaryMilestoneTone = ms.targetGrade > 2 ? 'text-emerald-500 font-semibold' : textMuted;
  }
 }

 const courseTypeLabel = isElective
  ? 'Szabadon vál.'
  : isMandatoryElective
   ? 'Köt. választott'
   : 'Kötelező';
 const metaParts = [`${subj.credits} kr`, courseTypeLabel];
 if (!st.isExamCourse && !st.isIntensiveCourse && !st.isGradeOnlyCard && st.zhTotalCount > 0) {
  metaParts.push(`${st.zhWrittenCount}/${st.zhTotalCount} ZH`);
 }
 if (st.isIntensiveCourse) {
  metaParts.push('Intenzív');
 } else if (st.isExamCourse && !st.isGradeOnlyCard) {
  metaParts.push(`Vizsga${st.examAttemptCount > 1 ? ` ${st.examAttemptCount}/3` : ''}`);
 }
 const metaLine = metaParts.join(' • ');
 const extraPtsTotal = +(st.pluszElert + st.egyebElert).toFixed(2);

 // Circular SVG Ring for each subject
 const renderRadialMetric = (size = 54) => {
  const strokeW = 4.5;
  const r = (size - strokeW) / 2;
  const circ = 2 * Math.PI * r;
  const pctForRing = st.isFailed
   ? 100
   : st.isGradeOnlyCard
    ? (st.projectedGrade ? (st.projectedGrade / 5) * 100 : 0)
    : fillPct;
  const dashOffset = circ - (Math.min(100, Math.max(0, pctForRing)) / 100) * circ;
  const trackStroke = darkMode ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';

  const showGradeCenter = st.isFailed || st.isGradeOnlyCard || (st.progressStage === 'offered' && st.projectedGrade);
  const centerMain = st.isFailed
   ? 'X'
   : showGradeCenter
    ? String(st.projectedGrade ?? '—')
    : (st.isExamCourse || st.needsAutoExam)
     ? ((st.isExamCourse ? st.hasExamScore : st.hasAutoExamScore) ? `${Math.round(st.osszElert)}%` : '?')
     : formatHu(st.regularOsszElert);

  const centerSub = st.isFailed
   ? 'BUK'
   : showGradeCenter
    ? (st.isSimulatedGrade ? 'SZIM' : (st.isExamCourse || st.needsAutoExam ? 'VIZSG' : 'JEGY'))
    : (st.isExamCourse || st.needsAutoExam ? '' : 'PONT');

  return (
   <div
    className="relative flex items-center justify-center shrink-0 select-none"
    style={{ width: size, height: size }}
   >
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
     <circle
      cx={size / 2}
      cy={size / 2}
      r={r}
      fill="none"
      stroke={trackStroke}
      strokeWidth={strokeW}
     />
     <circle
      cx={size / 2}
      cy={size / 2}
      r={r}
      fill="none"
      stroke={statusHex}
      strokeWidth={strokeW}
      strokeLinecap="round"
      strokeDasharray={circ}
      strokeDashoffset={dashOffset}
      style={{ transition: 'stroke-dashoffset 320ms ease' }}
     />
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
     <span
      className={`font-black tabular-nums tracking-tight ${
       showGradeCenter ? 'text-lg' : centerMain.length > 3 ? 'text-[11px]' : 'text-xs'
      } ${st.isFailed ? 'text-rose-500' : textStrong}`}
     >
      {centerMain}
     </span>
     {centerSub && (
      <span className={`text-[7.5px] font-extrabold uppercase tracking-wider mt-0.5 ${textMuted}`}>
       {centerSub}
      </span>
     )}
    </div>
   </div>
  );
 };

 // === SIMPLE VIEW ===
 if (simpleView) {
  return (
   <div
    onClick={() => onOpenSubject(subj.id, 'points')}
    className={`bge-card-cv bge-card-cv-simple min-w-0 rounded-2xl border p-3.5 flex items-center justify-between gap-3 cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
   >
    <div className="min-w-0 flex-1 space-y-1">
     <div className="flex items-center gap-1.5">
      {st.isSubjectCompleted && (
       <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
        <Check className="w-2.5 h-2.5 stroke-[3]" />
       </span>
      )}
      <h3 className={`font-bold text-sm sm:text-base leading-snug truncate ${textStrong}`}>{subj.name}</h3>
     </div>
     <p className={`text-[11px] font-medium truncate ${textMuted}`}>{metaLine}</p>
     {!st.isGradeOnlyCard && (
      <p className={`text-[11px] truncate ${primaryMilestoneTone}`}>{primaryMilestoneText}</p>
     )}
    </div>
    {renderRadialMetric(48)}
   </div>
  );
 }

 // === DETAILED BENTO STUDIO CARD ===
 return (
  <div
   onClick={() => onOpenSubject(subj.id, 'points')}
   className={`bge-card-cv min-w-0 rounded-2xl border p-4 flex flex-col justify-between gap-3.5 cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
  >
   {/* Top Row: Subject Identity + Circular SVG Metric Ring */}
   <div className="flex items-start justify-between gap-3">
    <div className="min-w-0 flex-1 space-y-1.5">
     <div className="flex items-center gap-1.5 flex-wrap">
      {st.isSubjectCompleted ? (
       <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold rounded-md border ${
        darkMode
         ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
         : 'bg-emerald-50 text-emerald-700 border-emerald-200'
       }`}>
        <Check className="w-2.5 h-2.5 stroke-[3]" /> Teljesítve
       </span>
      ) : st.progressLabel && (
       <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-extrabold rounded-md border ${statusSoftClass}`}>
        {st.progressLabel}
       </span>
      )}
      {hasJokerInSubject && !st.isGradeOnlyCard && (
       <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-violet-500/15 text-violet-400 border border-violet-500/30">
        <JokerIcon className="w-2.5 h-2.5" /> Joker
       </span>
      )}
     </div>

     <h3 className={`font-extrabold text-base leading-snug break-words tracking-tight ${textStrong}`}>
      {subj.name}
     </h3>
     <p className={`text-[11px] font-medium ${textMuted}`}>{metaLine}</p>
    </div>

    {renderRadialMetric(56)}
   </div>

   {/* Middle Zone: Crisp Bento Data Row */}
   {!st.isGradeOnlyCard && (
    <div className={`rounded-xl border px-3 py-2.5 space-y-2 ${bgSubCard}`}>
     {st.needsAutoExam && (
      <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-amber-500/25">
       <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-600 text-white">
        VIZSGA{st.autoExamAttemptCount > 1 ? ` ${st.autoExamAttemptCount}/3` : ''}
       </span>
       <span className={`font-black tabular-nums ${textStrong}`}>
        {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '? %'}
       </span>
      </div>
     )}

     <div className="flex items-center justify-between gap-2 text-xs">
      <div className="flex items-baseline gap-1 tabular-nums">
       <span className={`font-black text-sm ${textStrong}`}>
        {(st.isExamCourse || st.needsAutoExam)
         ? ((st.isExamCourse ? st.hasExamScore : st.hasAutoExamScore) ? `${formatHu(st.osszElert)}%` : '? %')
         : `${formatHu(st.regularOsszElert)} p`}
       </span>
       {!(st.isExamCourse || st.needsAutoExam) && (
        <span className={`text-[11px] font-semibold ${textMuted}`}>
         / {st.regularOsszMax > 0 ? formatHu(st.regularOsszMax) : (st.isIntensiveCourse ? '100' : '—')}
        </span>
       )}
      </div>

      {!st.isExamCourse && !st.isIntensiveCourse && !st.needsAutoExam && (
       <div className={`flex items-center gap-2 text-[11px] font-semibold tabular-nums ${textMuted}`}>
        <span>ZH <strong className={textStrong}>{formatHu(st.zhElert)}</strong></span>
        {extraPtsTotal > 0 && (
         <span className="text-emerald-500 font-bold">+{formatHu(extraPtsTotal)}</span>
        )}
       </div>
      )}
     </div>

     <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/8' : 'bg-slate-200'}`}>
      <div
       className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
       style={{ width: `${fillPct}%` }}
      />
     </div>

     <div className="flex flex-col gap-1 text-[11px]">
      <span className={primaryMilestoneTone}>{primaryMilestoneText}</span>
      {needsMoreZhPointsAfterTotalMet && st.hasPendingJokerForSubject && st.pendingJokerTargetScoreForZhMin !== null && (
       <span className={`inline-flex items-center flex-wrap gap-1.5 ${darkMode ? 'text-violet-300 font-semibold' : 'text-violet-700 font-semibold'}`}>
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-extrabold uppercase rounded border shrink-0 ${
         darkMode
          ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
          : 'bg-violet-100 text-violet-800 border-violet-300'
        }`}>
         <JokerIcon className="w-2.5 h-2.5 shrink-0" />
         JOKER ZH
        </span>
        <span>{st.pendingJokerZhTitle}: min. {formatHu(st.pendingJokerTargetScoreForZhMin)} p</span>
       </span>
      )}
     </div>
    </div>
   )}

   {/* Bottom Row: Attendance + Thresholds */}
   <div className="flex items-center justify-between gap-2 text-[11px]">
    {st.isGradeOnlyCard ? (
     <span className={`font-medium ${st.isFailed ? 'text-rose-500 font-semibold' : textMuted}`}>
      {st.isFailed
       ? 'Tárgy nem lett teljesítve'
       : st.disablePointCalc
        ? 'Pontszámítás kikapcsolva'
        : 'Kézzel rögzített jegy'}
     </span>
    ) : st.isExamCourse ? (
     <span className={textMuted}>
      {subj.isIntensive ? 'Intenzív • nincs jelenlét' : 'Vizsgakurzus • 2-es: 59,5%'}
     </span>
    ) : st.totalClasses > 0 ? (
     <span className={`inline-flex items-center gap-1.5 font-semibold ${
      !st.attendanceAlairasPossible
       ? 'text-rose-500'
       : st.presentCount >= st.minAttAlairas
        ? 'text-emerald-500'
        : textMuted
     }`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${
       !st.attendanceAlairasPossible
        ? 'bg-rose-500'
        : st.presentCount >= st.minAttAlairas
         ? 'bg-emerald-500'
         : 'bg-indigo-400'
      }`} />
      <span>{st.presentCount}/{st.totalClasses} gyak. (min. {st.minAttAlairas})</span>
     </span>
    ) : (
     <span className={textMuted}>Nincs gyakorlati jelenlét</span>
    )}

    {!st.isGradeOnlyCard && !st.isExamCourse && !st.needsAutoExam && (
     <span className={`text-[10px] font-semibold tabular-nums shrink-0 ${textMuted}`}>
      Aláírás {formatHu(alairasMin)} • Megaj. {formatHu(barMegajanlottMin)}
     </span>
    )}
   </div>
  </div>
 );
});
