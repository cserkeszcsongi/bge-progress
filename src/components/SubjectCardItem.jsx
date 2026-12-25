import React, { memo } from 'react';
import { Check, X } from 'lucide-react';
import { JokerIcon } from './Icons';
import { formatHu } from '../utils/formatters';
import { getGradeFromScore, getEffectiveThreshold } from '../utils/grading';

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
 const alairasMin = getEffectiveThreshold(subj.alairasMin);
 const megajanlottMin = st.megajanlottMin;
 const megajanlottMinZH = st.megajanlottMinZH;

 const barElert = st.osszElert;
 const barBaseMax = st.osszMax;
 const barMegajanlottMin = megajanlottMin;

 const barMax = Math.max(barBaseMax, alairasMin, barMegajanlottMin, megajanlottMinZH, 1);
 const fillPct = Math.min(100, Math.max(0, (barElert / barMax) * 100));
 const alairasMarkerPct = Math.min(100, Math.max(0, (alairasMin / barMax) * 100));
 const zhMinMarkerPct = Math.min(100, Math.max(0, (megajanlottMinZH / barMax) * 100));
 const megajanlottMarkerPct = Math.min(100, Math.max(0, (barMegajanlottMin / barMax) * 100));

 let barColorClass = 'bg-amber-400';
 if (st.isFailed) {
  barColorClass = 'bg-rose-500';
 } else if (st.megajanlottTeljesul || st.progressStage === 'offered') {
  barColorClass = 'bg-emerald-500';
 } else if (st.alairasTeljesul) {
  barColorClass = 'bg-sky-500';
 }

 let progressBadgeClass = darkMode
  ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
  : 'bg-amber-100/90 text-amber-800 border border-amber-300/80';
 if (st.progressStage === 'failed') {
  progressBadgeClass = darkMode
   ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
   : 'bg-rose-100 text-rose-800 border border-rose-300';
 } else if (st.progressStage === 'offered') {
  progressBadgeClass = darkMode
   ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
   : 'bg-emerald-100 text-emerald-800 border border-emerald-300';
 } else if (st.progressStage === 'joker_pending') {
  progressBadgeClass = darkMode
   ? 'bg-violet-500/20 text-violet-200 border border-violet-400/45'
   : 'bg-violet-100 text-violet-900 border border-violet-300';
 } else if (st.progressStage === 'exam') {
  progressBadgeClass = darkMode
   ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
   : 'bg-sky-100 text-sky-800 border border-sky-300';
 }

 const cardSurfaceClass = st.isFailed
  ? `${bgCard} bge-tone-failed !border-rose-500/65 hover:!border-rose-400`
  : st.isSubjectCompleted
   ? `${bgCard} bge-tone-completed !border-emerald-500/70 ring-1 ring-emerald-500/20 hover:!border-emerald-400`
   : st.needsAutoExam
    ? `${bgCard} bge-tone-exam !border-amber-500/65 hover:!border-amber-400`
    : st.hasPendingJokerForSubject
     ? `${bgCard} bge-tone-joker !border-violet-500/60 hover:!border-violet-400`
     : `${bgCard} hover:border-amber-400/65`;

 const gradeColors = {
  5: 'bg-emerald-500 text-white shadow-sm',
  4: 'bg-lime-400 text-slate-950 shadow-sm',
  3: 'bg-amber-400 text-slate-950 shadow-sm',
  2: 'bg-orange-500 text-white shadow-sm',
  1: 'bg-rose-600 text-white shadow-sm'
 };

 const gradeOutlineColors = {
  5: darkMode
   ? 'bg-emerald-500/10 border-2 border-emerald-400 text-emerald-300'
   : 'bg-emerald-50/80 border-2 border-emerald-500 text-emerald-700',
  4: darkMode
   ? 'bg-lime-400/10 border-2 border-lime-400 text-lime-300'
   : 'bg-lime-50/80 border-2 border-lime-500 text-lime-700',
  3: darkMode
   ? 'bg-amber-400/10 border-2 border-amber-400 text-amber-300'
   : 'bg-amber-50/80 border-2 border-amber-500 text-amber-700',
  2: darkMode
   ? 'bg-orange-500/10 border-2 border-orange-400 text-orange-300'
   : 'bg-orange-50/80 border-2 border-orange-500 text-orange-700',
  1: darkMode
   ? 'bg-rose-500/10 border-2 border-rose-500 text-rose-300'
   : 'bg-rose-50/80 border-2 border-rose-500 text-rose-700'
 };

 const tentativeGrade = (!st.isFailed && !st.isGradeOnlyCard && !st.projectedGrade && st.megajanlottPontOk)
  ? getGradeFromScore(st.regularOsszElert)
  : null;
 const displayGrade = st.projectedGrade ?? tentativeGrade;
 const hasPendingRequirement = Boolean(
  (!st.isExamCourse && !st.disablePointCalc && !st.allZhsFilled) ||
  st.hasPendingJokerForSubject ||
  (st.needsAutoExam && !st.hasAutoExamScore) ||
  (st.isExamCourse && !st.hasExamScore) ||
  !st.megajanlottTeljesul
 );
 const isGradeBadgeFilled = Boolean(
  !st.isFailed && (
   (st.isSubjectCompleted && !hasPendingRequirement) ||
   (st.hasManualGrade && st.projectedGrade && st.projectedGrade >= 2)
  )
 );

 const ms = st.nextOfferedMilestone;
 const gradeLabelPrefix = (st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy' : 'Megajánlott';
 const showLargeBadge = st.isFailed || st.isGradeOnlyCard || st.progressStage === 'offered' || Boolean(displayGrade);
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
   primaryMilestoneTone = darkMode ? 'text-amber-400 font-semibold' : 'text-amber-700 font-semibold';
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
  ? 'Szabadon választott'
  : isMandatoryElective
   ? 'Kötelezően választott'
   : 'Kötelező';
 const metaParts = [`${subj.credits} kr`, courseTypeLabel];
 if (!st.isExamCourse && !st.isIntensiveCourse && !st.isGradeOnlyCard && st.zhTotalCount > 0) {
  metaParts.push(`${st.zhWrittenCount}/${st.zhTotalCount} ZH`);
 }
 if (st.isIntensiveCourse) {
  metaParts.push('Intenzív heti');
 } else if (st.isExamCourse && !st.isGradeOnlyCard) {
  metaParts.push(`Vizsgakurzus${st.examAttemptCount > 1 ? ` (${st.examAttemptCount}./3)` : ''}`);
 }
 const metaLine = metaParts.join(' • ');

 const extraPtsTotal = +(st.pluszElert + st.egyebElert).toFixed(2);

 const renderGradePill = (compact = false) => {
  if (!showLargeBadge) {
   if (!st.progressLabel) return null;
   return (
    <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full shrink-0 whitespace-nowrap ${progressBadgeClass}`}>
     {st.progressLabel}
    </span>
   );
  }
  return (
   <div
    className={`${compact ? 'min-w-[42px] h-[42px] px-2 rounded-xl' : 'min-w-[48px] h-[48px] px-2.5 rounded-2xl'} flex items-center justify-center shrink-0 select-none ${
     st.isFailed
      ? gradeColors[1]
      : displayGrade
       ? isGradeBadgeFilled
        ? (gradeColors[displayGrade] || 'bg-emerald-500 text-white shadow-sm')
        : (gradeOutlineColors[displayGrade] || gradeOutlineColors[5])
       : darkMode
        ? 'bg-slate-800 text-slate-400 border border-slate-700'
        : 'bg-slate-100 text-slate-500 border border-slate-200'
    }`}
   >
    {st.isFailed ? (
     <X className={`${compact ? 'w-5 h-5' : 'w-6 h-6'} stroke-[3] block`} aria-label="Nem teljesítve" />
    ) : (
     <span className={`${compact ? 'text-xl' : 'text-2xl'} font-black leading-none tracking-tight`}>
      {displayGrade ?? '—'}
     </span>
    )}
   </div>
  );
 };

 // === SIMPLE VIEW ===
 if (simpleView) {
  return (
   <div
    onClick={() => onOpenSubject(subj.id, 'points')}
    className={`bge-card-cv bge-card-cv-simple min-w-0 rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
   >
    <div className="flex items-start justify-between gap-2.5">
     <div className="min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap">
       {st.isSubjectCompleted && (
        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0" title="Teljesítve">
         <Check className="w-2.5 h-2.5 stroke-[3]" />
        </span>
       )}
       <h3 className={`font-bold text-sm sm:text-base leading-snug break-words ${textStrong}`}>{subj.name}</h3>
      </div>
      <p className={`text-[11px] font-medium mt-0.5 whitespace-normal break-words ${textMuted}`}>{metaLine}</p>
     </div>

     {showLargeBadge ? renderGradePill(true) : (
      <div className="text-right shrink-0">
       <span className={`text-base font-extrabold block leading-tight tabular-nums ${textStrong}`}>
        {(st.isExamCourse || st.needsAutoExam) ? (
         (st.isExamCourse ? st.hasExamScore : st.hasAutoExamScore) ? `${formatHu(st.osszElert)}%` : '? %'
        ) : (
         <>
          {formatHu(st.osszElert)} p
          {st.osszMax > 0 && (
           <span className={`text-[11px] font-medium ${textMuted}`}> / {formatHu(st.osszMax)}</span>
          )}
         </>
        )}
       </span>
       {st.progressLabel && (
        <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-bold rounded-full ${progressBadgeClass}`}>
         {st.progressLabel}
        </span>
       )}
      </div>
     )}
    </div>

    {!st.isGradeOnlyCard && (
     <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className={`truncate ${primaryMilestoneTone}`}>{primaryMilestoneText}</span>
      {st.hasPendingJokerForSubject && st.pendingJokerTargetScoreForZhMin !== null && (
       <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${
        darkMode
         ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
         : 'bg-violet-100 text-violet-800 border-violet-300'
       }`}>
        <JokerIcon className="w-2.5 h-2.5 shrink-0" />
        min. {formatHu(st.pendingJokerTargetScoreForZhMin)} p
       </span>
      )}
     </div>
    )}
   </div>
  );
 }

 // === DETAILED VIEW (Editorial Academic Bento Card + Tactile Depth) ===
 return (
  <div
   onClick={() => onOpenSubject(subj.id, 'points')}
   className={`bge-card-cv min-w-0 rounded-2xl border p-4 pt-4.5 flex flex-col justify-between gap-3 cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
  >
   <span aria-hidden="true" className={`absolute top-0 left-0 right-0 h-[3px] ${barColorClass}`} />
   {/* 1. Header: Name + 1-line Meta + Single Status/Grade Pill */}
   <div className="flex items-start justify-between gap-3">
    <div className="min-w-0 flex-1">
     {(st.isSubjectCompleted || (hasJokerInSubject && !st.isGradeOnlyCard)) && (
      <div className="flex items-center gap-1.5 flex-wrap mb-1">
       {st.isSubjectCompleted && (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
         darkMode
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
        }`}>
         <Check className="w-2.5 h-2.5 stroke-[3]" /> Teljesítve
        </span>
       )}
       {hasJokerInSubject && !st.isGradeOnlyCard && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-violet-500/15 text-violet-400 border border-violet-500/30">
         <JokerIcon className="w-2.5 h-2.5" /> Joker ZH
        </span>
       )}
      </div>
     )}
     <h3 className={`font-bold text-base leading-snug break-words ${textStrong}`}>{subj.name}</h3>
     <p className={`text-[11px] font-medium mt-0.5 ${textMuted}`}>{metaLine}</p>
    </div>

    {renderGradePill(false)}
   </div>

   {/* 2. Unified Score Line + Progress Bar */}
   {!st.isGradeOnlyCard && (
    <div className="space-y-2.5">
     {st.needsAutoExam && (
      <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
       darkMode
        ? 'bg-amber-950/40 border-amber-600/70 text-amber-100'
        : 'bg-amber-100/80 border-amber-500/70 text-amber-950'
      }`}>
       <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-700 text-white">
        VIZSGA{st.autoExamAttemptCount > 1 ? ` (${st.autoExamAttemptCount}./3)` : ''}
       </span>
       <span className="font-extrabold tabular-nums">
        {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '? %'}
       </span>
      </div>
     )}

     {/* Single prominent score + subtle inline breakdown */}
     <div className="flex items-baseline justify-between gap-2 flex-wrap">
      <div className="flex items-baseline gap-1.5">
       <span className={`text-xl sm:text-2xl font-black tracking-tight tabular-nums ${textStrong}`}>
        {(st.isExamCourse || st.needsAutoExam)
         ? ((st.isExamCourse ? st.hasExamScore : st.hasAutoExamScore) ? `${formatHu(st.osszElert)}%` : '? %')
         : formatHu(st.regularOsszElert)}
       </span>
       {!(st.isExamCourse || st.needsAutoExam) && (
        <span className={`text-xs font-semibold tabular-nums ${textMuted}`}>
         / {st.regularOsszMax > 0 ? formatHu(st.regularOsszMax) : (st.isIntensiveCourse ? '100' : '—')} p
        </span>
       )}
      </div>

      {!st.isExamCourse && !st.isIntensiveCourse && !st.needsAutoExam && (
       <div className={`flex items-center gap-2 text-[11px] font-semibold tabular-nums ${textMuted}`}>
        <span>ZH: <strong className={textStrong}>{formatHu(st.zhElert)}</strong></span>
        {extraPtsTotal > 0 && (
         <span className="text-emerald-500 font-bold">+{formatHu(extraPtsTotal)}</span>
        )}
       </div>
      )}
     </div>

     {/* Clean Progress Bar */}
     <div className="space-y-1.5">
      <div className={`relative isolate w-full h-2.5 rounded-full overflow-visible ${darkMode ? 'bg-slate-800' : 'bg-slate-200/90'}`}>
       <div className="w-full h-full rounded-full overflow-hidden">
        <div
         className={`h-full transition-all duration-300 rounded-full ${barColorClass}`}
         style={{ width: `${fillPct}%` }}
        />
       </div>

       {!st.isExamCourse && !st.needsAutoExam && alairasMin > 0 && (
        <div
         title={`Aláírás minimum: ${formatHu(alairasMin)} pont`}
         style={{ left: `${alairasMarkerPct}%` }}
         className={`absolute -top-0.5 -bottom-0.5 w-[2.5px] rounded-full z-10 ${darkMode ? 'bg-white/85' : 'bg-slate-900/80'}`}
        />
       )}

       {!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0 && (
        <div
         title={`ZH minimum: ${formatHu(megajanlottMinZH)} pont`}
         style={{ left: `${zhMinMarkerPct}%` }}
         className={`absolute -top-0.5 -bottom-0.5 w-[2.5px] rounded-full z-20 bg-white ring-1 ${
          darkMode ? 'ring-slate-950' : 'ring-slate-500/60'
         } ${megajanlottMinZH === alairasMin ? 'translate-x-[3px]' : ''}`}
        />
       )}

       {barMegajanlottMin > 0 && (
        <div
         title={`${(st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy 2-es' : 'Megajánlott'} minimum: ${formatHu(barMegajanlottMin)} pont`}
         style={{ left: `${megajanlottMarkerPct}%` }}
         className={`absolute -top-1 -bottom-1 w-[3px] rounded-full z-30 bg-emerald-500 ring-1 ${
          darkMode ? 'ring-slate-950' : 'ring-white'
         } ${!st.isExamCourse && !st.needsAutoExam && (barMegajanlottMin === megajanlottMinZH || barMegajanlottMin === alairasMin) ? 'translate-x-[3px]' : ''}`}
        />
       )}
      </div>

      {/* Single primary milestone line */}
      <div className="flex flex-col gap-1 text-[11px]">
       <span className={primaryMilestoneTone}>{primaryMilestoneText}</span>
       {needsMoreZhPointsAfterTotalMet && st.hasPendingJokerForSubject && st.pendingJokerTargetScoreForZhMin !== null && (
        <span className={`inline-flex items-center flex-wrap gap-1.5 ${darkMode ? 'text-violet-300 font-semibold' : 'text-violet-700 font-semibold'}`}>
         <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide rounded-md border shrink-0 ${
          darkMode
           ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
           : 'bg-violet-100 text-violet-800 border-violet-300'
         }`}>
          <JokerIcon className="w-3 h-3 shrink-0" />
          JOKER ZH
         </span>
         <span>
          {st.pendingJokerZhTitle}: min. {formatHu(st.pendingJokerTargetScoreForZhMin)} p
         </span>
        </span>
       )}
      </div>
     </div>
    </div>
   )}

   {/* 3. Minimal Footer: Attendance dot & thresholds only */}
   <div className={`pt-2.5 border-t flex items-center justify-between gap-2 text-[11px] ${darkMode ? 'border-white/8' : 'border-slate-200/70'}`}>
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
      {subj.isIntensive ? 'Intenzív heti • nincs jelenlét' : 'Vizsgakurzus • 2-es: 59,5%'}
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
         : 'bg-amber-400'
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
