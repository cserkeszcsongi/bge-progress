import React, { memo, useState, useEffect, useMemo } from 'react';
import { BellRing, Clock, Info, Check, ChevronDown } from 'lucide-react';
import { formatCountdownRemaining, useIsolatedNowMs } from '../utils/time';

function getCardToneClasses({ isNotStarted, isExpired, isDurationMode, darkMode, isOledMode }) {
 const borderTone = isNotStarted
  ? isOledMode
   ? 'border-slate-600/60'
   : darkMode
    ? 'border-slate-600/50'
    : 'border-slate-300'
  : isExpired
   ? darkMode
    ? 'border-emerald-400/55'
    : 'border-emerald-400/80'
   : isDurationMode
    ? isOledMode
     ? 'border-emerald-600/80'
     : darkMode
      ? 'border-emerald-600/65'
      : 'border-emerald-600/70'
    : isOledMode
     ? 'border-blue-500/70'
     : darkMode
      ? 'border-blue-500/60'
      : 'border-blue-400/80';

 const surfaceBg = isOledMode
  ? 'bg-black'
  : darkMode
   ? 'bg-slate-900/90'
   : 'bg-white/95';

 const barGradient = isNotStarted
  ? 'bg-slate-400'
  : isExpired
   ? 'bg-emerald-500'
   : isDurationMode
    ? 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-emerald-400'
    : 'bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400';

 return { borderTone, surfaceBg, barGradient };
}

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
 const sortedCountdowns = useMemo(() => {
  if (!Array.isArray(visibleCountdowns) || visibleCountdowns.length === 0) return [];
  return [...visibleCountdowns].sort((a, b) => {
   const aIsDuration = a?.mode === 'duration';
   const bIsDuration = b?.mode === 'duration';
   if (aIsDuration !== bIsDuration) {
    return aIsDuration ? 1 : -1;
   }
   return (Number(a?.targetAtMs) || 0) - (Number(b?.targetAtMs) || 0);
  });
 }, [visibleCountdowns]);

 const hasItems = sortedCountdowns.length > 0;
 const itemCount = sortedCountdowns.length;
 const hasMultiple = itemCount > 1;
 const [isMobileStackExpanded, setIsMobileStackExpanded] = useState(false);

 // Ha 1-re (vagy 0-ra) csökken a visszaszámlálók száma, automatikusan alaphelyzetbe áll
 useEffect(() => {
  if (itemCount <= 1 && isMobileStackExpanded) {
   setIsMobileStackExpanded(false);
  }
 }, [itemCount, isMobileStackExpanded]);

 const nowMs = useIsolatedNowMs(hasItems);
 if (!hasItems) return null;

 const textStrong = darkMode ? 'text-white' : 'text-slate-900';
 const isExpanded = hasMultiple && isMobileStackExpanded;
 const remainingCount = Math.max(0, itemCount - 1);

 const getTimingData = (cfg) => {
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
  const barWidthPct = Math.round(elapsedPct * 100) / 100;
  const formatted = formatCountdownRemaining(remainingMs);
  const tone = getCardToneClasses({ isNotStarted, isExpired, isDurationMode, darkMode, isOledMode });

  return {
   isDurationMode,
   isNotStarted,
   isExpired,
   barWidthPct,
   formatted,
   ...tone
  };
 };

 const renderCountdownCard = (cfg, extraClassName = '') => {
  const cId = cfg.id;
  const {
   isDurationMode,
   isNotStarted,
   isExpired,
   barWidthPct,
   formatted,
   borderTone,
   surfaceBg,
   barGradient
  } = getTimingData(cfg);
  const audienceLabel = cfg.targetAudience === 'gazdinfo' ? 'Gazdinfó' : 'Mindenki';
  const isAckingThis = acknowledgingCountdownId === cId;

  return (
   <div
    key={cId}
    className={`relative rounded-xl sm:rounded-2xl border overflow-hidden transition-colors flex flex-col justify-between min-w-0 ${surfaceBg} ${borderTone} ${extraClassName}`}
   >
    <div className="px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center justify-between gap-2 min-w-0">
     <div className="flex items-center gap-2 min-w-0 flex-1 text-left">
      <div
       className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${
        isNotStarted
         ? darkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-500 text-white'
         : isExpired
          ? 'bg-emerald-500 text-white'
          : isDurationMode
           ? 'bg-emerald-700 text-white'
           : 'bg-blue-600 text-white'
       }`}
      >
       {isExpired ? <BellRing className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
      </div>
      <span className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words leading-tight ${textStrong}`}>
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
        className={`bg-transparent p-0.5 sm:p-1 rounded-full transition cursor-pointer shrink-0 ${
         darkMode
          ? 'text-slate-300 hover:text-amber-300 hover:bg-white/10'
          : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
        }`}
       >
        <Info className="w-3.5 h-3.5" />
       </button>
      )}
      {isAdmin && (
       <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
        {audienceLabel}
       </span>
      )}
     </div>

     <div className="flex items-center gap-1.5 shrink-0">
      <span
       style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
       className={`inline-flex flex-col items-center justify-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold font-mono tabular-nums leading-tight ${
        isNotStarted
         ? isOledMode
          ? 'bg-slate-800 text-slate-200 border border-slate-600'
          : darkMode
           ? 'bg-slate-700/75 text-slate-200 border border-slate-500/50'
           : 'bg-slate-100 text-slate-800 border border-slate-300'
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
         <span className="text-[8px] font-sans font-extrabold uppercase tracking-wider opacity-85 leading-none mb-0.5">
          Folyamatban
         </span>
         <span>{formatted.compactText}</span>
        </>
       ) : (
        <>
         <span>{formatted.compactText}</span>
         <span className="text-[8px] font-sans font-bold tracking-wide opacity-80 leading-none mt-0.5">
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
        className="px-2 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white flex items-center gap-1 shadow-xs transition cursor-pointer"
       >
        <Check className="w-3 h-3" /> OK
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
 };

 const primaryCountdown = sortedCountdowns[0];
 const secondaryCountdowns = sortedCountdowns.slice(1);
 const secondCardTone = secondaryCountdowns[0] ? getTimingData(secondaryCountdowns[0]) : null;
 const thirdCardTone = secondaryCountdowns[1] ? getTimingData(secondaryCountdowns[1]) : null;

 const pillTextClasses = isOledMode || darkMode ? 'text-slate-100' : 'text-slate-900';

 // Inline Frosted Glass + Tactile Layered Depth (ugyanúgy, mint a LiquidNotchNav-ban; Lite-GPU módban a .bge-frosted-pill !important szabálya felülírja)
 const pillGlassStyle = isOledMode
  ? {
     backgroundColor: 'rgba(12, 14, 20, 0.72)',
     backgroundImage: 'linear-gradient(145deg, rgba(36, 40, 54, 0.72) 0%, rgba(10, 12, 16, 0.64) 58%, rgba(18, 22, 34, 0.70) 100%)',
     backdropFilter: 'blur(22px) saturate(180%)',
     WebkitBackdropFilter: 'blur(22px) saturate(180%)',
     border: '1px solid rgba(255, 255, 255, 0.22)',
     boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -1.5px 0 rgba(0, 0, 0, 0.85), 0 3px 10px rgba(0, 0, 0, 0.85), 0 10px 24px rgba(0, 0, 0, 0.94)',
     WebkitAppearance: 'none',
     appearance: 'none'
    }
  : darkMode
   ? {
      backgroundColor: 'rgba(20, 26, 40, 0.68)',
      backgroundImage: 'linear-gradient(145deg, rgba(46, 56, 82, 0.70) 0%, rgba(19, 25, 38, 0.56) 52%, rgba(22, 34, 56, 0.64) 100%)',
      backdropFilter: 'blur(22px) saturate(180%)',
      WebkitBackdropFilter: 'blur(22px) saturate(180%)',
      border: '1px solid rgba(255, 255, 255, 0.22)',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1.5px 0 rgba(0, 0, 0, 0.45), 0 3px 8px rgba(0, 0, 0, 0.42), 0 10px 22px rgba(0, 0, 0, 0.54)',
      WebkitAppearance: 'none',
      appearance: 'none'
     }
   : {
      backgroundColor: 'rgba(255, 255, 255, 0.70)',
      backgroundImage: 'linear-gradient(145deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 253, 248, 0.58) 52%, rgba(240, 247, 255, 0.68) 100%)',
      backdropFilter: 'blur(22px) saturate(180%)',
      WebkitBackdropFilter: 'blur(22px) saturate(180%)',
      border: '1px solid rgba(255, 255, 255, 0.90)',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.98), inset 0 -1.5px 0 rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.12), 0 8px 20px rgba(15, 23, 42, 0.14)',
      WebkitAppearance: 'none',
      appearance: 'none'
     };

 return (
  <section className={extraMarginClass}>
   {/* TELEFONOS NÉZET (< md): Összecsukható pakli-mechanizmus, ha több mint 1 visszaszámláló van */}
   <div className={`md:hidden ${hasMultiple ? (isExpanded ? 'pb-4' : remainingCount >= 2 ? 'pb-5' : 'pb-4') : ''}`}>
    {!hasMultiple ? (
     renderCountdownCard(primaryCountdown)
    ) : (
     <div className="relative">
      {/* Első (legfelső) kártya + mögötte kilátszó pakli-rétegek */}
      <div className="relative">
       {thirdCardTone && (
        <div
         aria-hidden="true"
         className={`pointer-events-none absolute inset-x-5 -bottom-[11px] h-6 rounded-b-xl border-x border-b transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${thirdCardTone.surfaceBg} ${thirdCardTone.borderTone} ${
          isExpanded
           ? 'opacity-0 -translate-y-2 scale-x-95'
           : 'opacity-55 translate-y-0 scale-x-100'
         }`}
        />
       )}
       {secondCardTone && (
        <div
         aria-hidden="true"
         className={`pointer-events-none absolute inset-x-2.5 -bottom-[6px] h-7 rounded-b-xl border-x border-b transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${secondCardTone.surfaceBg} ${secondCardTone.borderTone} ${
          isExpanded
           ? 'opacity-0 -translate-y-1.5 scale-x-95'
           : 'opacity-90 translate-y-0 scale-x-100'
         }`}
        />
       )}

       <div className="relative z-20">
        {renderCountdownCard(
         primaryCountdown,
         !isExpanded
          ? (darkMode ? 'shadow-[0_6px_16px_rgba(0,0,0,0.45)]' : 'shadow-[0_4px_12px_rgba(15,23,42,0.08)]')
          : ''
        )}
       </div>
      </div>

      {/* Lenyló / visszacsukódó további visszaszámlálók */}
      <div
       className="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
       style={{
        gridTemplateRows: isExpanded ? '1fr' : '0fr',
        opacity: isExpanded ? 1 : 0,
        marginTop: isExpanded ? '8px' : '0px'
       }}
       aria-hidden={!isExpanded}
      >
       <div className="overflow-hidden min-h-0">
        <div className="flex flex-col gap-2">
         {secondaryCountdowns.map((cfg) => (
          <div
           key={cfg.id}
           className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
           style={{
            transform: isExpanded ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.96)'
           }}
          >
           {renderCountdownCard(cfg)}
          </div>
         ))}
        </div>
       </div>
      </div>

      {/* Lebegő +N / Kevesebb gomb a jobb alsó sarokban */}
      <button
       type="button"
       data-no-glass="true"
       style={pillGlassStyle}
       onClick={() => setIsMobileStackExpanded((prev) => !prev)}
       aria-expanded={isExpanded}
       aria-label={
        isExpanded
         ? 'Visszaszámlálók összecsukása'
         : `További ${remainingCount} visszaszámláló megjelenítése`
       }
       className={`bge-frosted-pill absolute right-2.5 -bottom-3.5 z-30 inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-extrabold cursor-pointer select-none active:scale-95 ${pillTextClasses}`}
      >
       <ChevronDown
        className={`w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
         isExpanded ? 'rotate-180' : 'rotate-0'
        }`}
       />
       <span>{isExpanded ? 'Kevesebb' : `+${remainingCount}`}</span>
      </button>
     </div>
    )}
   </div>

   {/* TABLET / ASZTALI NÉZET (md+): Változatlan 2 oszlopos rács */}
   <div className="hidden md:grid md:grid-cols-2 gap-2 sm:gap-2.5 items-stretch">
    {sortedCountdowns.map((cfg) => renderCountdownCard(cfg))}
   </div>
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
