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
 const alairasMarkerPct = Math.min(100, Math.max(0, (alairasMin / barMax) * 100));
 const zhMinMarkerPct = Math.min(100, Math.max(0, (megajanlottMinZH / barMax) * 100));
 const megajanlottMarkerPct = Math.min(100, Math.max(0, (barMegajanlottMin / barMax) * 100));

 let barColorClass = 'bg-yellow-400';
 if (st.isFailed) {
  barColorClass = 'bg-rose-500';
 } else if (st.megajanlottTeljesul || st.progressStage === 'offered') {
  barColorClass = 'bg-emerald-500';
 } else if (st.alairasTeljesul) {
  barColorClass = 'bg-blue-500';
 }

 let progressBadgeClass = darkMode
  ? 'bg-yellow-400/20 text-yellow-300 border border-yellow-400/30'
  : 'bg-yellow-100 text-yellow-800 border border-yellow-300';
 if (st.progressStage === 'failed') {
  progressBadgeClass = darkMode
   ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
   : 'bg-rose-100 text-rose-800 border border-rose-300';
 } else if (st.progressStage === 'offered') {
  progressBadgeClass = darkMode
   ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
   : 'bg-emerald-100 text-emerald-800 border-emerald-300';
 } else if (st.progressStage === 'joker_pending') {
  progressBadgeClass = darkMode
   ? 'bg-violet-500/25 text-violet-200 border border-violet-400/50'
   : 'bg-violet-100 text-violet-900 border border-violet-300';
 } else if (st.progressStage === 'exam') {
  progressBadgeClass = darkMode
   ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
   : 'bg-blue-100 text-blue-800 border-blue-300';
 }

 const cardSurfaceClass = st.isFailed
  ? darkMode
   ? 'bg-rose-950/35 border-rose-500/50 hover:border-rose-400'
   : 'bg-rose-50/90 border-rose-300 hover:border-rose-400'
  : st.isSubjectCompleted
   ? `${bgCard} !border-emerald-500 ring-1 ring-emerald-500/35 hover:!border-emerald-400`
   : bgCard;

 const gradeColors = {
  5: 'bg-emerald-500 text-white shadow-emerald-500/30',
  4: 'bg-lime-400 text-slate-950 shadow-lime-400/30',
  3: 'bg-amber-400 text-slate-950 shadow-amber-400/30',
  2: 'bg-orange-500 text-white shadow-orange-500/30',
  1: 'bg-rose-600 text-white shadow-rose-600/35'
 };

 const gradeOutlineColors = {
  5: darkMode
   ? 'bg-transparent border-x-2 border-b-2 border-emerald-400 text-emerald-400 shadow-none'
   : 'bg-transparent border-x-2 border-b-2 border-emerald-500 text-emerald-600 shadow-none',
  4: darkMode
   ? 'bg-transparent border-x-2 border-b-2 border-lime-400 text-lime-400 shadow-none'
   : 'bg-transparent border-x-2 border-b-2 border-lime-500 text-lime-700 shadow-none',
  3: darkMode
   ? 'bg-transparent border-x-2 border-b-2 border-amber-400 text-amber-400 shadow-none'
   : 'bg-transparent border-x-2 border-b-2 border-amber-500 text-amber-600 shadow-none',
  2: darkMode
   ? 'bg-transparent border-x-2 border-b-2 border-orange-400 text-orange-400 shadow-none'
   : 'bg-transparent border-x-2 border-b-2 border-orange-500 text-orange-600 shadow-none',
  1: darkMode
   ? 'bg-transparent border-x-2 border-b-2 border-rose-500 text-rose-400 shadow-none'
   : 'bg-transparent border-x-2 border-b-2 border-rose-500 text-rose-600 shadow-none'
 };

 const isGradeBadgeFilled = Boolean(
  st.isSubjectCompleted || (!st.isFailed && st.hasManualGrade && st.projectedGrade && st.projectedGrade >= 2)
 );

 const ms = st.nextOfferedMilestone;
 const gradeLabelPrefix = (st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy' : 'Megajánlott';
 const showLargeBadge = st.isFailed || st.isGradeOnlyCard || st.progressStage === 'offered';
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
 let nextGradeText = '';
 if (!st.isFailed && !st.isGradeOnlyCard) {
  const gradeSuffix = { 2: '2-eshez', 3: '3-ashoz', 4: '4-eshez', 5: '5-öshöz' };
  if (needsMoreZhPointsAfterTotalMet) {
   nextGradeText = ms.allMaxed
    ? `${gradeLabelPrefix} 5-ös összpontszám megvan`
    : `${gradeLabelPrefix} ${gradeSuffix[ms.targetGrade]} összpontszámból még ${formatHu(ms.needed)} p kell`;
  } else if (ms.allMaxed && (st.isExamCourse || st.needsAutoExam || st.megajanlottZHOk)) {
   nextGradeText = `${gradeLabelPrefix} 5-ös elérve!`;
  } else if (ms.targetGrade === 2) {
   const effectiveNeeded2 = (!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0)
    ? Math.max(ms.needed, st.megajanlottZHHianyzik)
    : ms.needed;
   nextGradeText = `${gradeLabelPrefix} 2-eshez még ${formatHu(effectiveNeeded2)}${(st.isExamCourse || st.needsAutoExam) ? '%' : ' p'} kell`;
  } else {
   const effectiveNeededHigher = (!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0)
    ? Math.max(ms.needed, st.megajanlottZHHianyzik)
    : ms.needed;
   nextGradeText = `${gradeLabelPrefix} ${gradeSuffix[ms.targetGrade]} még ${formatHu(effectiveNeededHigher)}${(st.isExamCourse || st.needsAutoExam) ? '%' : ' p'} kell`;
  }
 }

 const courseTypeLabel = isElective
  ? 'Szabadon választott'
  : isMandatoryElective
   ? 'Kötelezően választott'
   : 'Kötelező';
 const metaParts = [`${subj.credits} kredit`, courseTypeLabel];
 if (!st.isExamCourse && !st.isIntensiveCourse && !st.isGradeOnlyCard && st.zhTotalCount > 0) {
  metaParts.push(`${st.zhWrittenCount}/${st.zhTotalCount} ZH`);
 }
 if (st.isIntensiveCourse) {
  metaParts.push('Intenzív heti');
 } else if (st.isExamCourse && !st.isGradeOnlyCard) {
  metaParts.push(`Vizsgakurzus${st.examAttemptCount > 1 ? ` (${st.examAttemptCount}./3)` : ''}`);
 }
 const metaLine = metaParts.join(' • ');

 if (simpleView) {
  return (
   <div
    onClick={() => onOpenSubject(subj.id, 'points')}
    className={`bge-card-cv bge-card-cv-simple min-w-0 rounded-2xl border p-3.5 sm:p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
   >
    <div className="flex items-start justify-between gap-2.5">
     <div className="min-w-0">
      {st.isSubjectCompleted && (
       <div className="mb-1">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
         darkMode
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
          : 'bg-emerald-100 text-emerald-800 border-emerald-400'
        }`}>
         <Check className="w-3 h-3 stroke-[2.75]" /> Teljesítve
        </span>
       </div>
      )}
      <h3 className={`font-bold text-base leading-snug break-words ${textStrong}`}>{subj.name}</h3>
      <p className={`text-[11px] font-medium mt-0.5 whitespace-normal break-words ${textMuted}`}>{metaLine}</p>
     </div>

     {showLargeBadge ? (
      <div
       className={`-mt-3.5 sm:-mt-4 -mr-1 px-3.5 sm:px-4 pt-3.5 sm:pt-4 pb-2.5 rounded-b-2xl flex flex-col items-center justify-center shrink-0 select-none ${
        st.isFailed
         ? `${gradeColors[1]} shadow-md`
         : st.projectedGrade
          ? isGradeBadgeFilled
           ? `${gradeColors[st.projectedGrade] || 'bg-emerald-500 text-white'} shadow-md`
           : (gradeOutlineColors[st.projectedGrade] || gradeOutlineColors[5])
          : darkMode
           ? 'bg-slate-800 text-slate-400 border-x border-b border-slate-700 shadow-md'
           : 'bg-slate-200 text-slate-500 shadow-md'
       }`}
      >
       {st.isFailed ? (
        <>
         <span className="text-2xl sm:text-3xl font-black leading-none tracking-tight">X</span>
         <span className="text-[8px] font-extrabold uppercase tracking-wider opacity-95 leading-none mt-1 text-center">
          Nincs teljesítve
         </span>
        </>
       ) : (
        <>
         <span className="text-[8px] font-extrabold uppercase tracking-wider opacity-85 leading-none mb-1">
          {st.isSimulatedGrade ? 'Szim.' : (st.isExamCourse || st.needsAutoExam ? 'Vizsgajegy' : (st.hasManualGrade ? 'Jegy' : 'Megajánlott'))}
         </span>
         <span className="text-2xl sm:text-3xl font-black leading-none tracking-tight">
          {st.projectedGrade ?? '—'}
         </span>
        </>
       )}
      </div>
     ) : (
      <div className="text-right shrink-0">
       <span className={`text-base sm:text-lg font-extrabold block leading-tight ${textStrong}`}>
        {(st.isExamCourse || st.needsAutoExam) ? (
         (st.isExamCourse ? st.hasExamScore : st.hasAutoExamScore) ? `${formatHu(st.osszElert)}%` : '? %'
        ) : (
         <>
          {formatHu(st.osszElert)} p
          {st.osszMax > 0 && (
           <span className={`text-xs font-medium ${textMuted}`}> / {formatHu(st.osszMax)}</span>
          )}
         </>
        )}
       </span>
      </div>
     )}
    </div>

    {!st.isGradeOnlyCard && st.needsAutoExam && (
     <div className={`mt-2.5 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
      darkMode
       ? 'bg-amber-950/45 border-amber-600/75 text-amber-100'
       : 'bg-amber-100/85 border-amber-600/75 text-amber-950'
     }`}>
      <span className="font-extrabold uppercase tracking-wider text-[11px] px-2 py-0.5 rounded bg-amber-700 text-white">
       VIZSGA
      </span>
      <span className="font-bold">
       Elért: {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '—'}
      </span>
     </div>
    )}

    {!st.isGradeOnlyCard && (
     <div className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 ${darkMode ? 'border-slate-800/80' : 'border-slate-100'}`}>
      {st.progressLabel ? (
       <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full whitespace-nowrap ${progressBadgeClass}`}>
        {st.progressLabel}
       </span>
      ) : (
       <span />
      )}
      {!st.isFailed && (
       <span className={`text-[11px] font-medium whitespace-normal break-words ${
        needsMoreZhPointsAfterTotalMet
         ? (darkMode ? 'text-amber-400 font-semibold' : 'text-amber-600 font-semibold')
         : (ms.allMaxed && st.megajanlottTeljesul ? 'text-emerald-500 font-semibold' : textMuted)
       }`}>
        {needsMoreZhPointsAfterTotalMet ? (
         <span className="inline-flex items-center flex-wrap gap-1 justify-end">
          <span>ZH-kból még {formatHu(st.megajanlottZHHianyzik)} p kell</span>
          {st.pendingJokerTargetScoreForZhMin !== null && (
           <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${
            darkMode
             ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
             : 'bg-violet-100 text-violet-800 border-violet-300'
           }`}>
            <JokerIcon className="w-3 h-3 shrink-0" />
            <span>JOKER ZH ({st.pendingJokerZhTitle}: min. {formatHu(st.pendingJokerTargetScoreForZhMin)} p)</span>
           </span>
          )}
         </span>
        ) : nextGradeText}
       </span>
      )}
     </div>
    )}
   </div>
  );
 }

 return (
  <div
   onClick={() => onOpenSubject(subj.id, 'points')}
   className={`bge-card-cv min-w-0 rounded-2xl border p-4 sm:p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
  >
   <div>
    <div className="flex justify-between items-start gap-3 mb-3">
     <div className="min-w-0 pt-0.5">
      {(st.isSubjectCompleted || (hasJokerInSubject && !st.isGradeOnlyCard)) && (
       <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
        {st.isSubjectCompleted && (
         <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
          darkMode
           ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
           : 'bg-emerald-100 text-emerald-800 border-emerald-400'
         }`}>
          <Check className="w-3 h-3 stroke-[2.75]" /> Teljesítve
         </span>
        )}
        {hasJokerInSubject && !st.isGradeOnlyCard && (
         <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-violet-600/20 text-violet-400 border border-violet-500/30">
          <JokerIcon className="w-3 h-3" /> Joker ZH
         </span>
        )}
       </div>
      )}
      <h3 className={`font-bold text-base sm:text-lg leading-snug break-words ${textStrong}`}>{subj.name}</h3>
      <p className={`text-xs font-medium mt-0.5 ${textMuted}`}>{metaLine}</p>
     </div>

     {showLargeBadge ? (
      <div
       className={`-mt-4 sm:-mt-5 -mr-1 px-4 sm:px-5 pt-4 sm:pt-5 pb-3 rounded-b-2xl flex flex-col items-center justify-center shrink-0 select-none ${
        st.isFailed
         ? `${gradeColors[1]} shadow-lg`
         : st.projectedGrade
          ? isGradeBadgeFilled
           ? `${gradeColors[st.projectedGrade] || 'bg-emerald-500 text-white'} shadow-lg`
           : (gradeOutlineColors[st.projectedGrade] || gradeOutlineColors[5])
          : darkMode
           ? 'bg-slate-800 text-slate-400 border-x border-b border-slate-700 shadow-lg'
           : 'bg-slate-200 text-slate-500 shadow-lg'
       }`}
      >
       {st.isFailed ? (
        <>
         <span className="text-3xl sm:text-4xl font-black leading-none tracking-tight">X</span>
         <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-95 leading-none mt-1 text-center">
          Nincs teljesítve
         </span>
        </>
       ) : (
        <>
         <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-85 leading-none mb-1">
          {st.isSimulatedGrade ? 'Szim. jegy' : (st.isExamCourse || st.needsAutoExam ? 'Vizsgajegy' : (st.hasManualGrade ? 'Jegy' : 'Megajánlott'))}
         </span>
         <span className="text-3xl sm:text-4xl font-black leading-none tracking-tight">
          {st.projectedGrade ?? '—'}
         </span>
        </>
       )}
      </div>
     ) : (
      st.progressLabel && (
       <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full shrink-0 whitespace-nowrap ${progressBadgeClass}`}>
        {st.progressLabel}
       </span>
      )
     )}
    </div>

    {!st.isGradeOnlyCard && (
     <>
      {st.needsAutoExam && (
       <div className={`mb-3.5 p-3 rounded-xl border-2 flex items-center justify-between gap-2 ${
        darkMode
         ? 'bg-amber-950/45 border-amber-600/80 text-amber-100'
         : 'bg-amber-100/85 border-amber-600/80 text-amber-950'
       }`}>
        <div className="flex items-center gap-2">
         <span className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase tracking-wider bg-amber-700 text-white">
          VIZSGA{st.autoExamAttemptCount > 1 ? ` (${st.autoExamAttemptCount}./3)` : ''}
         </span>
        </div>
        <div className="text-right">
         <span className="text-xs font-extrabold">
          Elért: {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '? %'}
         </span>
         {!st.isFailed && (
          <span className="block text-[10px] font-semibold opacity-85">
           {nextGradeText}
          </span>
         )}
        </div>
       </div>
      )}

      {(st.isExamCourse || st.isIntensiveCourse) ? (
       <div className="mb-4 flex justify-center">
        <div className={`w-full py-2.5 px-3 rounded-xl border-2 text-center ${
         darkMode ? 'border-slate-200 bg-slate-800' : 'border-slate-900 bg-white'
        }`}>
         <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${
          darkMode ? 'text-slate-300' : 'text-slate-700'
         }`}>
          Összesen
         </p>
         <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${
          darkMode ? 'text-white' : 'text-slate-950'
         }`}>
          {st.isExamCourse ? (
           st.hasExamScore ? `${formatHu(st.osszElert)}%` : '? %'
          ) : (
           <>
            {st.zhWrittenCount > 0 ? formatHu(st.regularOsszElert) : '?'}
            <span className={`text-xs sm:text-sm font-medium ${
             darkMode ? 'text-slate-400' : 'text-slate-600'
            }`}>
             {' '}/ {st.regularOsszMax > 0 ? formatHu(st.regularOsszMax) : '100'} p
            </span>
           </>
          )}
         </p>
        </div>
       </div>
      ) : (
       <div className={`grid grid-cols-3 gap-1.5 sm:gap-2 items-center text-center rounded-xl p-2 mb-4 border transition-opacity ${bgSubCard} ${
        st.needsAutoExam ? 'opacity-40 grayscale' : ''
       }`}>
        <div className="py-1">
         <p className={`text-[10px] sm:text-[11px] ${textMuted}`}>ZH pontok</p>
         <p className={`text-xs sm:text-sm font-bold ${textStrong}`}>
          {formatHu(st.zhElert)}
          {st.zhMax > 0 && <span className={`text-[11px] sm:text-xs font-normal ${textMuted}`}> / {formatHu(st.zhMax)}</span>}
         </p>
        </div>
        <div className="py-1">
         <p className={`text-[10px] sm:text-[11px] ${textMuted}`}>Plusz + Egyéb</p>
         <p className="text-xs sm:text-sm font-bold text-emerald-500">
          +{formatHu(+(st.pluszElert + st.egyebElert).toFixed(2), 2)}
         </p>
        </div>
        <div className={`py-1 px-1 sm:px-1.5 rounded-lg border-2 ${darkMode ? 'border-slate-200 bg-slate-800' : 'border-slate-900 bg-white'}`}>
         <p className={`text-[10px] sm:text-[11px] font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Összesen</p>
         <p className={`text-xs sm:text-sm font-extrabold ${darkMode ? 'text-white' : 'text-slate-950'}`}>
          {formatHu(st.regularOsszElert)}
          {st.regularOsszMax > 0 && <span className={`text-[11px] sm:text-xs font-medium ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}> / {formatHu(st.regularOsszMax)}</span>}
         </p>
        </div>
       </div>
      )}

      <div className="mb-4">
       <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] mb-1.5">
        {st.isExamCourse ? (
         <span className={subj.isIntensive ? "text-teal-500 font-semibold" : "text-violet-400 font-semibold"}>
          {subj.isIntensive ? "Intenzív heti (aláírás nem szükséges)" : "Vizsgakurzus (aláírás nem szükséges)"}
         </span>
        ) : st.needsAutoExam ? (
         <span className="text-amber-500 font-semibold">Vizsgára bocsátva (aláírás megvan)</span>
        ) : (
         <span className={`flex items-center gap-1 ${textMuted}`}>
          <span className={`inline-block w-2 h-2 rounded-full ${darkMode ? 'bg-white' : 'bg-slate-900'}`} />
          Aláírás: <strong className={textStrong}>{formatHu(alairasMin)} p</strong>
         </span>
        )}

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
         {!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0 && (
          <span className={`flex items-center gap-1 ${textMuted}`}>
           <span
            className={`inline-block w-2 h-2 rounded-full bg-white ${
             darkMode ? '' : 'border border-slate-400'
            }`}
           />
           ZH min: <strong className={textStrong}>{formatHu(megajanlottMinZH)} p</strong>
          </span>
         )}
         {barMegajanlottMin > 0 && (
          <span className={`flex items-center gap-1 ${textMuted}`}>
           <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
           {(st.isExamCourse || st.needsAutoExam) ? '2-es határ:' : 'Megajánlott:'}{' '}
           <strong className="text-emerald-500">{formatHu(barMegajanlottMin)}{(st.isExamCourse || st.needsAutoExam) ? '%' : ' p'}</strong>
          </span>
         )}
        </div>
       </div>

       <div className={`relative isolate w-full h-3.5 rounded-full overflow-visible ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
        <div className="w-full h-full rounded-full overflow-hidden">
         <div
          className={`h-full transition-all duration-300 ${barColorClass}`}
          style={{ width: `${fillPct}%` }}
         />
        </div>

        {!st.isExamCourse && !st.needsAutoExam && alairasMin > 0 && (
         <div
          title={`Aláírás minimum: ${formatHu(alairasMin)} pont`}
          style={{ left: `${alairasMarkerPct}%` }}
          className={`absolute -top-1 -bottom-1 w-[3px] rounded-full z-10 ${darkMode ? 'bg-white' : 'bg-slate-900'}`}
         />
        )}

        {!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0 && (
         <div
          title={`ZH összpontszám minimum (megajánlotthoz): ${formatHu(megajanlottMinZH)} pont`}
          style={{ left: `${zhMinMarkerPct}%` }}
          className={`absolute -top-1.5 -bottom-1.5 w-[3.5px] rounded-full z-20 bg-white ring-1 ${
           darkMode ? 'ring-slate-950' : 'ring-slate-900/50'
          } ${megajanlottMinZH === alairasMin ? 'translate-x-[4px]' : ''}`}
         />
        )}

        {barMegajanlottMin > 0 && (
         <div
          title={`${(st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy 2-es' : 'Megajánlott jegy'} minimum: ${formatHu(barMegajanlottMin)} pont`}
          style={{ left: `${megajanlottMarkerPct}%` }}
          className={`absolute -top-1.5 -bottom-1.5 w-[3.5px] rounded-full z-30 bg-emerald-500 ring-1 ${
           darkMode ? 'ring-slate-950' : 'ring-white'
          } ${!st.isExamCourse && !st.needsAutoExam && (barMegajanlottMin === megajanlottMinZH || barMegajanlottMin === alairasMin) ? 'translate-x-[4px]' : ''}`}
         />
        )}
       </div>

       <div className="flex flex-col gap-0.5 text-[11px] mt-1.5">
        {st.isFailed ? (
         <span className="text-rose-500 font-semibold">
          {st.autoFailedByNoSignature
           ? 'Nincs aláírás • Vizsgára nem bocsátható (újrafelvétel 1 év múlva)'
           : 'Nem teljesített tárgy • Nem számít az átlagba'}
         </span>
        ) : (
         <>
          {!st.isExamCourse && !st.needsAutoExam && (
           <span className={st.alairasTeljesul ? 'text-emerald-500 font-semibold' : textMuted}>
            {st.alairasTeljesul
             ? 'Aláírás pontszám megvan'
             : `Aláíráshoz még ${formatHu(st.alairasHianyzik)} p kell`}
           </span>
          )}
          {needsMoreZhPointsAfterTotalMet && (
           <>
            <span className={darkMode ? 'text-amber-400 font-semibold' : 'text-amber-600 font-semibold'}>
             ZH-kból még {formatHu(st.megajanlottZHHianyzik)} p kell a megajánlott jegyhez (min. {formatHu(megajanlottMinZH)} p)
            </span>
            {st.hasPendingJokerForSubject && st.pendingJokerTargetScoreForZhMin !== null && (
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
               Ehhez a(z) {st.pendingJokerZhTitle}-t legalább {formatHu(st.pendingJokerTargetScoreForZhMin)} p-ra kell megírni
              </span>
             </span>
            )}
           </>
          )}
          <span className={!needsMoreZhPointsAfterTotalMet && (ms.allMaxed || ms.targetGrade > 2) ? 'text-emerald-500 font-semibold' : textMuted}>
           {nextGradeText}
          </span>
         </>
        )}
       </div>
      </div>
     </>
    )}
   </div>

   <div className={`pt-3 mt-2 border-t flex items-center justify-between gap-2 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
    <div className="text-xs">
     {st.isGradeOnlyCard ? (
      <span className={`text-xs font-medium ${st.isFailed ? 'text-rose-500 font-semibold' : textMuted}`}>
       {st.isFailed
        ? 'Tárgy nem lett teljesítve • Pontszámítás kikapcsolva'
        : st.disablePointCalc
         ? 'Pontszámítás kikapcsolva'
         : 'Kézzel rögzített jegy'}
      </span>
     ) : st.isExamCourse ? (
      <span className={`px-2.5 py-1 rounded-lg font-medium ${
       darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-700'
      }`}>
       {subj.isIntensive ? 'Intenzív heti (nincs jelenlét)' : 'Vizsgakurzus (nincs jelenlét)'}
      </span>
     ) : st.totalClasses > 0 ? (
      <span className={`px-2.5 py-1 rounded-lg font-medium ${
       !st.attendanceAlairasPossible
        ? 'bg-rose-500/20 text-rose-400 font-bold'
        : st.presentCount >= st.minAttAlairas
         ? 'bg-emerald-500/15 text-emerald-500'
         : darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
      }`}>
       Jelenlét: <strong>{st.presentCount}</strong> / {st.totalClasses} (min. {st.minAttAlairas})
      </span>
     ) : (
      <span className={`text-xs ${textMuted}`}>Nincs gyakorlati jelenlét</span>
     )}
    </div>
    <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition shrink-0 ${
     darkMode ? 'bg-slate-800 text-amber-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-900 hover:bg-amber-400'
    }`}>
     Megnyitás →
    </span>
   </div>
  </div>
 );
});
