import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Home, Calendar, CalendarDays, Menu } from 'lucide-react';

const BAR_HEIGHT = 60;
const BAR_RADIUS = 22;
const PAD_X = 16;
const ORB_SIZE = 40;
const ORB_TOP = -21; // orb center at y = -1px, bottom at +19px
const NOTCH_DEPTH = 25; // 6px liquid gap below orb
const NOTCH_HALF_W = 38;

/**
 * Generates an SVG path for a pill-shaped bar with a smooth, C1-continuous
 * concave "Liquid Notch" carved into the top edge centered at `cx`.
 */
function buildLiquidNotchPath(width, height, radius, cx) {
  const w = Math.max(width, radius * 2 + 4);
  const h = height;
  const r = Math.min(radius, h / 2, w / 2);

  const clampedCx = Math.max(r + 12, Math.min(w - r - 12, cx));
  const leftX = Math.max(r + 1, clampedCx - NOTCH_HALF_W);
  const rightX = Math.min(w - r - 1, clampedCx + NOTCH_HALF_W);
  const dxL = clampedCx - leftX;
  const dxR = rightX - clampedCx;

  const c1x = leftX + dxL * 0.34;
  const c2x = clampedCx - dxL * 0.62;
  const c3x = clampedCx + dxR * 0.62;
  const c4x = rightX - dxR * 0.34;

  return [
    `M ${r.toFixed(2)} 0`,
    `L ${leftX.toFixed(2)} 0`,
    `C ${c1x.toFixed(2)} 0, ${c2x.toFixed(2)} ${NOTCH_DEPTH.toFixed(2)}, ${clampedCx.toFixed(2)} ${NOTCH_DEPTH.toFixed(2)}`,
    `C ${c3x.toFixed(2)} ${NOTCH_DEPTH.toFixed(2)}, ${c4x.toFixed(2)} 0, ${rightX.toFixed(2)} 0`,
    `L ${(w - r).toFixed(2)} 0`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${w.toFixed(2)} ${r.toFixed(2)}`,
    `L ${w.toFixed(2)} ${(h - r).toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(w - r).toFixed(2)} ${h.toFixed(2)}`,
    `L ${r.toFixed(2)} ${h.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 0 ${(h - r).toFixed(2)}`,
    `L 0 ${r.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${r.toFixed(2)} 0`,
    'Z'
  ].join(' ');
}

function getSlotCenterX(width, index, count = 4) {
  const innerW = Math.max(0, width - PAD_X * 2);
  const slotW = innerW / count;
  return PAD_X + (index + 0.5) * slotW;
}

export function LiquidNotchNav({
  activeView,
  darkMode,
  isOledMode,
  navSemLabel,
  semesterTitle,
  onNavigateHome,
  onNavigateSemester,
  onNavigateCalendar,
  onNavigateMenu
}) {
  const uid = useId().replace(/:/g, '');
  const barRef = useRef(null);
  const [barWidth, setBarWidth] = useState(360);

  const activeIndex =
    activeView === 'menu'
      ? 3
      : activeView === 'calendar'
      ? 2
      : activeView === 'semester' || activeView === 'subject'
      ? 1
      : 0;

  const targetCx = getSlotCenterX(barWidth, activeIndex, 4);
  const [animatedCx, setAnimatedCx] = useState(targetCx);
  const currentCxRef = useRef(targetCx);
  const velocityRef = useRef(0);
  const hasMeasuredRef = useRef(false);

  // Track responsive bar width via ResizeObserver
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const nextW = rect.width;
        setBarWidth(nextW);
        if (!hasMeasuredRef.current) {
          hasMeasuredRef.current = true;
          const initialCx = getSlotCenterX(nextW, activeIndex, 4);
          currentCxRef.current = initialCx;
          velocityRef.current = 0;
          setAnimatedCx(initialCx);
        } else {
          const snappedCx = getSlotCenterX(nextW, activeIndex, 4);
          currentCxRef.current = snappedCx;
          velocityRef.current = 0;
          setAnimatedCx(snappedCx);
        }
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [activeIndex]);

  // Critically-damped spring glide for notch + floating Liquid Glass orb
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !hasMeasuredRef.current) {
      currentCxRef.current = targetCx;
      velocityRef.current = 0;
      setAnimatedCx(targetCx);
      return;
    }

    let rafId = null;
    let lastTime = performance.now();
    const stiffness = 300;
    const damping = 28;

    const step = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      const displacement = currentCxRef.current - targetCx;
      const accel = -stiffness * displacement - damping * velocityRef.current;
      velocityRef.current += accel * dt;
      currentCxRef.current += velocityRef.current * dt;

      if (Math.abs(displacement) < 0.15 && Math.abs(velocityRef.current) < 0.5) {
        currentCxRef.current = targetCx;
        velocityRef.current = 0;
        setAnimatedCx(targetCx);
        return;
      }

      setAnimatedCx(currentCxRef.current);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [targetCx]);

  const items = [
    {
      key: 'home',
      label: 'Főoldal',
      title: 'Főoldal',
      ariaCurrent: activeView === 'home' ? 'page' : undefined,
      Icon: Home,
      onClick: onNavigateHome
    },
    {
      key: 'semester',
      label: navSemLabel,
      title: semesterTitle,
      ariaCurrent: activeView === 'semester' || activeView === 'subject' ? 'page' : undefined,
      Icon: Calendar,
      onClick: onNavigateSemester
    },
    {
      key: 'calendar',
      label: 'Naptár',
      title: 'Heti naptár nézet megnyitása',
      ariaCurrent: activeView === 'calendar' ? 'page' : undefined,
      Icon: CalendarDays,
      onClick: onNavigateCalendar
    },
    {
      key: 'menu',
      label: 'Menü',
      title: 'Menü és beállítások',
      ariaCurrent: activeView === 'menu' ? 'page' : undefined,
      Icon: Menu,
      onClick: onNavigateMenu
    }
  ];

  const ActiveIcon = items[activeIndex]?.Icon || Home;
  const notchPath = buildLiquidNotchPath(barWidth, BAR_HEIGHT, BAR_RADIUS, animatedCx);

  // Theme-adaptive Liquid Glass tokens
  const barFillBg = isOledMode
    ? '#000000'
    : darkMode
    ? 'linear-gradient(180deg, rgba(18, 26, 44, 0.70) 0%, rgba(10, 15, 28, 0.78) 100%)'
    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.74) 0%, rgba(241, 245, 249, 0.80) 100%)';

  const barShadow = isOledMode
    ? 'drop-shadow(0 12px 26px rgba(0, 0, 0, 0.96))'
    : darkMode
    ? 'drop-shadow(0 14px 30px rgba(2, 6, 23, 0.65))'
    : 'drop-shadow(0 12px 26px rgba(15, 23, 42, 0.16))';

  const strokeStart = isOledMode
    ? 'rgba(255, 255, 255, 0.24)'
    : darkMode
    ? 'rgba(255, 255, 255, 0.34)'
    : 'rgba(255, 255, 255, 0.96)';

  const strokeMid = isOledMode
    ? 'rgba(255, 255, 255, 0.12)'
    : darkMode
    ? 'rgba(251, 191, 36, 0.22)'
    : 'rgba(148, 163, 184, 0.35)';

  const strokeEnd = isOledMode
    ? 'rgba(255, 255, 255, 0.14)'
    : darkMode
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(255, 255, 255, 0.72)';

  const orbStyle = isOledMode
    ? {
        background: 'radial-gradient(circle at 32% 24%, rgba(251, 191, 36, 0.26), rgba(10, 10, 10, 0.96) 68%)',
        border: '1px solid rgba(251, 191, 36, 0.55)',
        boxShadow: '0 8px 22px rgba(0, 0, 0, 0.95), 0 0 18px rgba(251, 191, 36, 0.22), inset 0 1px 1px rgba(255, 255, 255, 0.22)'
      }
    : darkMode
    ? {
        background: 'radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.22), rgba(251, 191, 36, 0.18) 42%, rgba(15, 23, 42, 0.72) 100%)',
        border: '1px solid rgba(251, 191, 36, 0.48)',
        boxShadow: '0 10px 24px rgba(2, 6, 23, 0.58), 0 0 20px rgba(251, 191, 36, 0.22), inset 0 1px 1.5px rgba(255, 255, 255, 0.38)',
        backdropFilter: 'blur(22px) saturate(195%)',
        WebkitBackdropFilter: 'blur(22px) saturate(195%)'
      }
    : {
        background: 'radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.96), rgba(254, 243, 199, 0.88) 58%, rgba(253, 230, 138, 0.76) 100%)',
        border: '1px solid rgba(245, 158, 11, 0.52)',
        boxShadow: '0 10px 24px rgba(15, 23, 42, 0.16), 0 0 16px rgba(245, 158, 11, 0.20), inset 0 1px 1.5px rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(22px) saturate(195%)',
        WebkitBackdropFilter: 'blur(22px) saturate(195%)'
      };

  return (
    <nav
      data-bottom-nav-root="true"
      aria-label="Alsó navigációs sáv"
      className="fixed bottom-3 left-3 right-3 max-w-[calc(100vw-24px)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-40 pointer-events-none"
    >
      <div
        ref={barRef}
        className="bge-liquid-notch-nav pointer-events-auto relative w-full select-none"
        style={{ height: `${BAR_HEIGHT}px`, filter: barShadow }}
      >
        {/* 1. Clipped Liquid Glass surface */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            clipPath: `path("${notchPath}")`,
            WebkitClipPath: `path("${notchPath}")`,
            background: barFillBg,
            backdropFilter: isOledMode ? 'none' : 'blur(26px) saturate(190%)',
            WebkitBackdropFilter: isOledMode ? 'none' : 'blur(26px) saturate(190%)'
          }}
        >
          {/* Subtle top specular glass refraction sheen */}
          {!isOledMode && (
            <div
              className="absolute inset-0"
              style={{
                background: darkMode
                  ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 45%, rgba(251, 191, 36, 0.08) 100%)'
                  : 'linear-gradient(135deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.12) 48%, rgba(251, 191, 36, 0.10) 100%)'
              }}
            />
          )}
        </div>

        {/* 2. Precision SVG specular rim following the concave Liquid Notch */}
        <svg
          aria-hidden="true"
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        >
          <defs>
            <linearGradient id={`notch-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={strokeStart} />
              <stop offset="50%" stopColor={strokeMid} />
              <stop offset="100%" stopColor={strokeEnd} />
            </linearGradient>
          </defs>
          <path
            d={notchPath}
            fill="none"
            stroke={`url(#notch-rim-${uid})`}
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* 3. Floating Liquid Glass Orb seated in the concave notch */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 flex items-center justify-center rounded-full"
          style={{
            width: `${ORB_SIZE}px`,
            height: `${ORB_SIZE}px`,
            top: `${ORB_TOP}px`,
            left: 0,
            transform: `translate3d(${(animatedCx - ORB_SIZE / 2).toFixed(2)}px, 0, 0)`,
            willChange: 'transform',
            ...orbStyle
          }}
        >
          <ActiveIcon
            key={items[activeIndex]?.key}
            className={`w-[19px] h-[19px] bge-liquid-notch-orb-icon ${
              darkMode || isOledMode
                ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]'
                : 'text-amber-600 drop-shadow-[0_1px_4px_rgba(245,158,11,0.35)]'
            }`}
            strokeWidth={2.35}
          />
        </div>

        {/* 4. Interactive 4-column tab buttons */}
        <div
          className="relative z-10 grid grid-cols-4 h-full items-stretch"
          style={{ paddingLeft: `${PAD_X}px`, paddingRight: `${PAD_X}px` }}
        >
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            const ItemIcon = item.Icon;
            return (
              <button
                key={item.key}
                type="button"
                data-no-glass="true"
                data-nav-pill="true"
                onClick={item.onClick}
                aria-current={item.ariaCurrent}
                aria-label={item.label}
                title={item.title}
                className={`relative flex flex-col items-center justify-end pb-2 pt-1 min-w-0 bg-transparent border-0 outline-none cursor-pointer touch-manipulation select-none transition-colors duration-200 ${
                  isActive
                    ? darkMode || isOledMode
                      ? 'text-amber-300'
                      : 'text-amber-700'
                    : darkMode || isOledMode
                    ? 'text-slate-400 hover:text-slate-100'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex items-center justify-center mb-1 transition-all duration-200 ${
                    isActive
                      ? 'opacity-0 -translate-y-3 scale-75 pointer-events-none'
                      : 'opacity-100 translate-y-0 scale-100'
                  }`}
                >
                  <ItemIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] leading-none truncate max-w-full px-0.5 transition-all duration-200 ${
                    isActive ? 'font-extrabold tracking-tight' : 'font-semibold opacity-90'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
