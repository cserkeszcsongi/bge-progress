import React, { memo } from 'react';
import { BellRing, Clock, Info, Check } from 'lucide-react';
import { formatCountdownRemaining, useIsolatedNowMs } from '../utils/time';

export const CountdownBanner = memo(function CountdownBanner({
 visibleCountdowns,
 darkMode,
 isOledMode,
 isAdmin,
 acknowledgingCountdownId,
 onAcknowledge,
 onOpenNotes,
 extraMarginClass = 'mb-4 sm:mb-5'
}) {
 const hasItems = Array.isArray(visibleCountdowns) && visibleCountdowns.length > 0;
 const nowMs = useIsolatedNowMs(hasItems);
 if (!hasItems) return null;

 const textStrong = darkMode ? 'text-white' : 'text-slate-900';

 return (
  <section className={`${extraMarginClass} grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-stretch`}>
   {visibleCountdowns.map((cfg) => {
    const cId = cfg.id;
    const isDurationMode = cfg.mode === 'duration';
    const targetAtMs = Number(cfg.targetAtMs);
    const startedAtMs = Number(cfg.startedAtMs) || (targetAtMs - 1000);
    const isNotStarted = nowMs < startedAtMs;
    const totalDurationMs = Math.max(1000, targetAtMs - startedAtMs);
    const remainingMs = Math.max(0, targetAtMs - nowMs);
    const isExpired = !isNotStarted && nowMs >= targetAtMs;
    const elapsedPct = isNotStarted
     ? 0
     : isExpired
      ? 100
      : Math.min(100, Math.max(0, ((totalDurationMs - remainingMs) / totalDurationMs) * 100));
    const formatted = formatCountdownRemaining(remainingMs);
    const audienceLabel = cfg.targetAudience === 'gazdinfo' ? 'Gazdinfó' : 'Mindenki';
    const isAckingThis = acknowledgingCountdownId === cId;

    const borderTone = isNotStarted
     ? isOledMode
      ? 'border-slate-500/65 shadow-[0_8px_22px_rgba(148,163,184,0.1)]'
      : darkMode
       ? 'border-slate-500/55 shadow-[0_8px_24px_rgba(15,23,42,0.3)]'
       : 'border-slate-400/80 shadow-[0_6px_20px_rgba(100,116,139,0.1)]'
     : isExpired
      ? darkMode
       ? 'border-emerald-400/60 shadow-[0_8px_24px_rgba(16,185,129,0.18)]'
       : 'border-emerald-400/80 shadow-[0_6px_20px_rgba(16,185,129,0.14)]'
      : isDurationMode
       ? isOledMode
        ? 'border-emerald-600/85 shadow-[0_8px_24px_rgba(6,95,70,0.24)]'
        : darkMode
         ? 'border-emerald-600/75 shadow-[0_8px_24px_rgba(6,95,70,0.2)]'
         : 'border-emerald-700/75 shadow-[0_6px_20px_rgba(4,120,87,0.12)]'
       : isOledMode
        ? 'border-blue-500/75 shadow-[0_8px_24px_rgba(37,99,235,0.2)]'
        : darkMode
         ? 'border-blue-500/65 shadow-[0_8px_24px_rgba(37,99,235,0.18)]'
         : 'border-blue-500/75 shadow-[0_6px_20px_rgba(37,99,235,0.12)]';

    const barGradient = isNotStarted
     ? 'bg-slate-400'
     : isExpired
      ? 'bg-emerald-500'
      : isDurationMode
       ? 'bg-gradient-to-r from-emerald-800 via-emerald-700 to-emerald-500'
       : 'bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400';

    const barWidthPct = Math.round(elapsedPct * 100) / 100;

    return (
     <div
      key={cId}
      className={`relative rounded-2xl border overflow-hidden transition-colors flex flex-col justify-between min-w-0 ${
       isOledMode ? 'bg-black' : darkMode ? 'bg-slate-900/85' : 'bg-white/90'
      } ${borderTone}`}
     >
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0">
       <div className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
        <div
         className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isNotStarted
           ? darkMode ? 'bg-slate-600 text-slate-100' : 'bg-slate-500 text-white'
           : isExpired
            ? 'bg-emerald-500 text-white'
            : isDurationMode
             ? 'bg-emerald-700 text-white'
             : 'bg-blue-600 text-white'
         }`}
        >
         {isExpired ? <BellRing className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
        </div>
        <span className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words leading-snug ${textStrong}`}>
         {cfg.title}
        </span>
        {cfg.notes && String(cfg.notes).trim() !== '' && (
         <button
          type="button"
          data-no-glass="true"
          onClick={() => onOpenNotes({
           title: cfg.title || 'Megjegyzések',
           body: String(cfg.notes).trim()
          })}
          title="Megjegyzések megtekintése"
          aria-label="Megjegyzések megtekintése"
          className={`bg-transparent p-1 rounded-full transition cursor-pointer shrink-0 ${
           darkMode
            ? 'text-slate-300 hover:text-amber-300 hover:bg-white/10'
            : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
          }`}
         >
          <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
         </button>
        )}
        {isAdmin && (
         <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
          {audienceLabel}
         </span>
        )}
       </div>

       <div className="flex items-center gap-2 shrink-0">
        <span
         style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
         className={`inline-flex flex-col items-center justify-center px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold font-mono tabular-nums leading-tight ${
          isNotStarted
           ? isOledMode
            ? 'bg-slate-800 text-slate-200 border border-slate-500/60'
            : darkMode
             ? 'bg-slate-700/75 text-slate-200 border border-slate-500/50'
             : 'bg-slate-200 text-slate-800 border border-slate-300'
           : isExpired
            ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/35'
            : isDurationMode
             ? isOledMode
              ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/70'
              : darkMode
               ? 'bg-emerald-900/75 text-emerald-200 border border-emerald-600/60'
               : 'bg-emerald-800 text-white border border-emerald-900'
             : isOledMode
              ? 'bg-blue-950 text-blue-300 border border-blue-500/65'
              : darkMode
               ? 'bg-blue-600/25 text-blue-300 border border-blue-400/45'
               : 'bg-blue-100 text-blue-800 border border-blue-300'
         }`}
        >
         {isNotStarted ? (
          'Hamarosan'
         ) : isExpired ? (
          isDurationMode ? 'Véget ért!' : 'Lejárt!'
         ) : isDurationMode ? (
          <>
           <span className="text-[8px] sm:text-[9px] font-sans font-extrabold uppercase tracking-wider opacity-85 leading-none mb-0.5">
            Folyamatban
           </span>
           <span>{formatted.compactText}</span>
          </>
         ) : (
          <>
           <span>{formatted.compactText}</span>
           <span className="text-[8px] sm:text-[9px] font-sans font-bold tracking-wide opacity-80 leading-none mt-0.5">
            múlva
           </span>
          </>
         )}
        </span>

        {isExpired && isAdmin && (
         <button
          type="button"
          disabled={isAckingThis}
          onClick={() => onAcknowledge(cId)}
          className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white flex items-center gap-1 shadow-xs transition cursor-pointer"
         >
          <Check className="w-3 h-3" /> Leokézás
         </button>
        )}
       </div>
      </div>

      <div className={`h-1 w-full ${darkMode ? 'bg-slate-800/80' : 'bg-slate-200/80'}`}>
       <div
        className={`h-full ${barGradient}`}
        style={{ width: `${barWidthPct}%` }}
       />
      </div>
     </div>
    );
   })}
  </section>
 );
});

export const CountdownLiveBadge = memo(function CountdownLiveBadge({ cfg, darkMode }) {
 const nowMs = useIsolatedNowMs(true);
 const itemNotStarted = nowMs < Number(cfg.startedAtMs || 0);
 const itemExpired = !itemNotStarted && nowMs >= Number(cfg.targetAtMs);
 return (
  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
   itemNotStarted
    ? darkMode ? 'bg-slate-600 text-slate-100' : 'bg-slate-500 text-white'
    : itemExpired
     ? 'bg-emerald-500 text-white'
     : cfg.mode === 'duration'
      ? 'bg-emerald-700 text-white'
      : 'bg-blue-600 text-white'
  }`}>
   {itemNotStarted ? 'Hamarosan' : itemExpired ? 'Lejárt' : formatCountdownRemaining(Number(cfg.targetAtMs) - nowMs).compactText}
  </span>
 );
});

export const CountdownDuePill = memo(function CountdownDuePill({ targetAtMs, isAllDay, darkMode }) {
 const nowMs = useIsolatedNowMs(!isAllDay && typeof targetAtMs === 'number');
 const isExpired = typeof targetAtMs === 'number' && nowMs >= targetAtMs;
 return (
  <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border shrink-0 self-start sm:self-center ${
   isExpired
    ? darkMode ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
    : darkMode ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' : 'bg-cyan-100 text-cyan-900 border-cyan-300'
  }`}>
   {isAllDay ? 'Egész napos' : isExpired ? 'Elérkezett' : 'Ma esedékes'}
  </span>
 );
});
