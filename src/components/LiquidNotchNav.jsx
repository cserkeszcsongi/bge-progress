import React, { memo, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Home, Calendar, CalendarDays, Menu } from 'lucide-react';

const BAR_HEIGHT = 60;
const BAR_RADIUS = 22;
const PAD_X = 16;
const ORB_SIZE = 40;
const ORB_TOP = -21; // resting orb center at y = -1px, bottom at +19px
const BASE_NOTCH_DEPTH = 25; // 6px liquid gap below resting orb
const BASE_NOTCH_HALF_W = 38;

/**
 * Generates an SVG path for a pill-shaped bar with a smooth, C1-continuous
 * concave "Liquid Notch" carved into the top edge centered at `cx`.
 * Supports dynamic `depth` and `halfW` for elastic liquid morphing during travel.
 */
function buildLiquidNotchPath(width, height, radius, cx, depth = BASE_NOTCH_DEPTH, halfW = BASE_NOTCH_HALF_W) {
  const w = Math.max(width, radius * 2 + 4);
  const h = height;
  const r = Math.min(radius, h / 2, w / 2);

  const clampedDepth = Math.max(12, Math.min(34, depth));
  const clampedHalfW = Math.max(28, Math.min(52, halfW));
  const clampedCx = Math.max(r + 12, Math.min(w - r - 12, cx));
  const leftX = Math.max(r + 1, clampedCx - clampedHalfW);
  const rightX = Math.min(w - r - 1, clampedCx + clampedHalfW);
  const dxL = clampedCx - leftX;
  const dxR = rightX - clampedCx;

  const c1x = leftX + dxL * 0.34;
  const c2x = clampedCx - dxL * 0.62;
  const c3x = clampedCx + dxR * 0.62;
  const c4x = rightX - dxR * 0.34;

  return [
    `M ${r.toFixed(2)} 0`,
    `L ${leftX.toFixed(2)} 0`,
    `C ${c1x.toFixed(2)} 0, ${c2x.toFixed(2)} ${clampedDepth.toFixed(2)}, ${clampedCx.toFixed(2)} ${clampedDepth.toFixed(2)}`,
    `C ${c3x.toFixed(2)} ${clampedDepth.toFixed(2)}, ${c4x.toFixed(2)} 0, ${rightX.toFixed(2)} 0`,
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

function getIndexFromView(activeView) {
  if (activeView === 'menu') return 3;
  if (activeView === 'calendar') return 2;
  if (activeView === 'semester' || activeView === 'subject') return 1;
  return 0;
}

function LiquidNotchNavInner({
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
  const shadowPathRef = useRef(null);
  const glassSurfaceRef = useRef(null);
  const rimPathRef = useRef(null);
  const orbRef = useRef(null);

  const handlersRef = useRef({
    onNavigateHome,
    onNavigateSemester,
    onNavigateCalendar,
    onNavigateMenu
  });
  handlersRef.current = {
    onNavigateHome,
    onNavigateSemester,
    onNavigateCalendar,
    onNavigateMenu
  };

  const derivedIndex = getIndexFromView(activeView);
  const [visualIndex, setVisualIndex] = useState(derivedIndex);
  const [barWidth, setBarWidth] = useState(360);
  const [pulseCount, setPulseCount] = useState(0);

  // Sync visualIndex whenever activeView changes externally (e.g. back button / deep link)
  useEffect(() => {
    setVisualIndex(derivedIndex);
  }, [derivedIndex]);

  const targetCx = getSlotCenterX(barWidth, visualIndex, 4);
  const prevVisualIndexRef = useRef(visualIndex);
  const hasMeasuredRef = useRef(false);
  const barWidthRef = useRef(barWidth);
  barWidthRef.current = barWidth;

  // Coupled spring physics state refs (mutated in rAF with ZERO React re-renders)
  const physRef = useRef({
    cx: targetCx,
    vx: 0,
    bounceY: 0,
    vy: 0
  });

  const lastAppliedPathRef = useRef('');

  // Imperatively apply notch SVG path, clipPath, and orb transform straight to DOM nodes
  const applyGeometryToDom = (width, cx, orbOffsetY, orbScaleX, orbScaleY, orbTiltDeg, notchDepth, notchHalfW) => {
    const roundedCx = Math.round(cx * 2) / 2;
    const roundedDepth = Math.round(notchDepth * 2) / 2;
    const roundedHalfW = Math.round(notchHalfW * 2) / 2;
    const path = buildLiquidNotchPath(width, BAR_HEIGHT, BAR_RADIUS, roundedCx, roundedDepth, roundedHalfW);

    if (path !== lastAppliedPathRef.current) {
      lastAppliedPathRef.current = path;
      if (shadowPathRef.current) {
        shadowPathRef.current.setAttribute('d', path);
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute('d', path);
      }
      if (glassSurfaceRef.current) {
        const clipVal = `path("${path}")`;
        glassSurfaceRef.current.style.clipPath = clipVal;
        glassSurfaceRef.current.style.webkitClipPath = clipVal;
      }
    }
    if (orbRef.current) {
      orbRef.current.style.transform = `translate3d(${(cx - ORB_SIZE / 2).toFixed(1)}px, ${orbOffsetY.toFixed(1)}px, 0) scale(${orbScaleX.toFixed(3)}, ${orbScaleY.toFixed(3)}) rotate(${orbTiltDeg.toFixed(1)}deg)`;
    }
  };

  // Track responsive bar width via ResizeObserver
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const nextW = rect.width;
        barWidthRef.current = nextW;
        setBarWidth((prev) => (Math.abs(prev - nextW) > 0.5 ? nextW : prev));
        const snappedCx = getSlotCenterX(nextW, prevVisualIndexRef.current, 4);
        hasMeasuredRef.current = true;
        physRef.current.cx = snappedCx;
        physRef.current.vx = 0;
        physRef.current.bounceY = 0;
        physRef.current.vy = 0;
        applyGeometryToDom(nextW, snappedCx, 0, 1, 1, 0, BASE_NOTCH_DEPTH, BASE_NOTCH_HALF_W);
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
  }, []);

  // Trigger liquid hop impulse + specular pulse when switching tabs
  useEffect(() => {
    if (prevVisualIndexRef.current !== visualIndex) {
      const tabJumpDist = Math.abs(visualIndex - prevVisualIndexRef.current);
      prevVisualIndexRef.current = visualIndex;
      physRef.current.vy = -(165 + Math.min(tabJumpDist, 3) * 32);
      setPulseCount((c) => c + 1);
    }
  }, [visualIndex]);

  // Coupled underdamped spring loop running purely on DOM refs (0 React re-renders/frame)
  useEffect(() => {
    const widthNow = barWidthRef.current;
    const prefersReducedMotion =
      (typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      (typeof document !== 'undefined' &&
        document.documentElement?.dataset?.reduceAnimations === 'true');

    if (prefersReducedMotion || !hasMeasuredRef.current) {
      physRef.current.cx = targetCx;
      physRef.current.vx = 0;
      physRef.current.bounceY = 0;
      physRef.current.vy = 0;
      applyGeometryToDom(widthNow, targetCx, 0, 1, 1, 0, BASE_NOTCH_DEPTH, BASE_NOTCH_HALF_W);
      return;
    }

    let rafId = null;
    let lastTime = performance.now();

    const stiffnessX = 245;
    const dampingX = 19;
    const stiffnessY = 310;
    const dampingY = 17.5;

    const step = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.036);
      lastTime = now;

      const p = physRef.current;
      const w = barWidthRef.current;

      // Horizontal spring
      const dx = p.cx - targetCx;
      const ax = -stiffnessX * dx - dampingX * p.vx;
      p.vx += ax * dt;
      p.cx += p.vx * dt;

      // Vertical hop & landing bounce spring
      const ay = -stiffnessY * p.bounceY - dampingY * p.vy;
      p.vy += ay * dt;
      p.bounceY += p.vy * dt;

      const speedX = Math.abs(p.vx);
      const normSpeed = Math.min(1, speedX / 780);

      const arcLift = -normSpeed * 6.5;
      const orbOffsetY = Math.max(-13, Math.min(5, p.bounceY * 0.55 + arcLift));

      const landingSquash = Math.max(0, p.bounceY) * 0.018;
      const orbScaleX = 1 + normSpeed * 0.17 + landingSquash;
      const orbScaleY = 1 - normSpeed * 0.11 - landingSquash * 0.75;
      const orbTiltDeg = Math.max(-10, Math.min(10, p.vx * 0.014));

      const notchDepth = BASE_NOTCH_DEPTH + orbOffsetY * 0.45 - normSpeed * 2.2;
      const notchHalfW = BASE_NOTCH_HALF_W + normSpeed * 6.5;

      const isSettled =
        Math.abs(dx) < 0.08 &&
        Math.abs(p.vx) < 0.35 &&
        Math.abs(p.bounceY) < 0.08 &&
        Math.abs(p.vy) < 0.35;

      if (isSettled) {
        p.cx = targetCx;
        p.vx = 0;
        p.bounceY = 0;
        p.vy = 0;
        applyGeometryToDom(w, targetCx, 0, 1, 1, 0, BASE_NOTCH_DEPTH, BASE_NOTCH_HALF_W);
        return;
      }

      applyGeometryToDom(w, p.cx, orbOffsetY, orbScaleX, orbScaleY, orbTiltDeg, notchDepth, notchHalfW);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [targetCx, visualIndex]);

  const items = [
    {
      key: 'home',
      label: 'Főoldal',
      title: 'Főoldal',
      ariaCurrent: activeView === 'home' ? 'page' : undefined,
      Icon: Home,
      onClick: () => handlersRef.current.onNavigateHome?.()
    },
    {
      key: 'semester',
      label: navSemLabel,
      title: semesterTitle,
      ariaCurrent: activeView === 'semester' || activeView === 'subject' ? 'page' : undefined,
      Icon: Calendar,
      onClick: () => handlersRef.current.onNavigateSemester?.()
    },
    {
      key: 'calendar',
      label: 'Naptár',
      title: 'Heti naptár nézet megnyitása',
      ariaCurrent: activeView === 'calendar' ? 'page' : undefined,
      Icon: CalendarDays,
      onClick: () => handlersRef.current.onNavigateCalendar?.()
    },
    {
      key: 'menu',
      label: 'Menü',
      title: 'Menü és beállítások',
      ariaCurrent: activeView === 'menu' ? 'page' : undefined,
      Icon: Menu,
      onClick: () => handlersRef.current.onNavigateMenu?.()
    }
  ];

  const ActiveIcon = items[visualIndex]?.Icon || Home;
  const initialPath = buildLiquidNotchPath(barWidth, BAR_HEIGHT, BAR_RADIUS, physRef.current.cx);
  const initialOrbTransform = `translate3d(${(physRef.current.cx - ORB_SIZE / 2).toFixed(2)}px, 0px, 0)`;

  // Frosted Glass tokens matched directly to the app's top header (.bge-dashboard-header)
  const barFillBg = isOledMode
    ? '#000000'
    : darkMode
    ? 'rgba(15, 23, 42, 0.48)'
    : 'rgba(255, 255, 255, 0.44)';

  const siblingShadowFilter = isOledMode
    ? 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.96))'
    : darkMode
    ? 'drop-shadow(0 12px 28px rgba(2, 6, 23, 0.52))'
    : 'drop-shadow(0 10px 24px rgba(15, 23, 42, 0.14))';

  const strokeStart = isOledMode
    ? 'rgba(255, 255, 255, 0.22)'
    : darkMode
    ? 'rgba(255, 255, 255, 0.28)'
    : 'rgba(255, 255, 255, 0.92)';

  const strokeMid = isOledMode
    ? 'rgba(255, 255, 255, 0.12)'
    : darkMode
    ? 'rgba(251, 191, 36, 0.24)'
    : 'rgba(255, 255, 255, 0.65)';

  const strokeEnd = isOledMode
    ? 'rgba(255, 255, 255, 0.14)'
    : darkMode
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(255, 255, 255, 0.78)';

  const orbStyle = isOledMode
    ? {
        background: 'radial-gradient(circle at 32% 24%, rgba(251, 191, 36, 0.26), rgba(10, 10, 10, 0.95) 70%)',
        border: '1px solid rgba(251, 191, 36, 0.58)',
        boxShadow: '0 8px 22px rgba(0, 0, 0, 0.95), 0 0 18px rgba(251, 191, 36, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.24)'
      }
    : darkMode
    ? {
        background: 'radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.24), rgba(251, 191, 36, 0.18) 44%, rgba(15, 23, 42, 0.54) 100%)',
        border: '1px solid rgba(251, 191, 36, 0.52)',
        boxShadow: '0 10px 24px rgba(2, 6, 23, 0.50), 0 0 22px rgba(251, 191, 36, 0.24), inset 0 1px 1.5px rgba(255, 255, 255, 0.42)',
        backdropFilter: 'blur(26px) saturate(195%)',
        WebkitBackdropFilter: 'blur(26px) saturate(195%)'
      }
    : {
        background: 'radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.86), rgba(254, 243, 199, 0.74) 55%, rgba(253, 230, 138, 0.56) 100%)',
        border: '1px solid rgba(245, 158, 11, 0.54)',
        boxShadow: '0 10px 24px rgba(15, 23, 42, 0.14), 0 0 18px rgba(245, 158, 11, 0.22), inset 0 1px 1.5px rgba(255, 255, 255, 0.96)',
        backdropFilter: 'blur(26px) saturate(195%)',
        WebkitBackdropFilter: 'blur(26px) saturate(195%)'
      };

  return (
    <nav
      data-bottom-nav-root="true"
      aria-label="Alsó navigációs sáv"
      className="fixed bottom-3 left-3 right-3 max-w-[calc(100vw-24px)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-40 pointer-events-none"
    >
      <style>{`
        @keyframes bgeLiquidNotchRipple {
          0% {
            opacity: 0.72;
            transform: scale(0.76);
          }
          100% {
            opacity: 0;
            transform: scale(1.48);
          }
        }
        @keyframes bgeLiquidNotchIconSpring {
          0% {
            opacity: 0.2;
            transform: scale(0.58) rotate(-14deg);
          }
          60% {
            opacity: 1;
            transform: scale(1.16) rotate(4deg);
          }
          100% {
            opacity: 1;
            transform: scale(1) rotate(0deg);
          }
        }
        .bge-liquid-notch-ripple {
          animation: bgeLiquidNotchRipple 480ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .bge-liquid-notch-icon-spring {
          animation: bgeLiquidNotchIconSpring 360ms cubic-bezier(0.34, 1.48, 0.64, 1) both;
        }
      `}</style>

      {/* NOTE: No CSS `filter` on this wrapper so native backdrop-filter Frosted Glass blur remains active. */}
      <div
        ref={barRef}
        className="bge-liquid-notch-nav pointer-events-auto relative w-full select-none"
        style={{ height: `${BAR_HEIGHT}px` }}
      >
        {/* 0. Sibling ambient shadow layer */}
        <svg
          aria-hidden="true"
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-0"
          style={{ filter: siblingShadowFilter }}
        >
          <path
            ref={shadowPathRef}
            d={initialPath}
            fill={isOledMode ? '#000000' : darkMode ? 'rgba(2, 6, 23, 0.22)' : 'rgba(15, 23, 42, 0.06)'}
          />
        </svg>

        {/* 1. True Frosted Glass surface clipped to the concave Liquid Notch */}
        <div
          ref={glassSurfaceRef}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[1]"
          style={{
            clipPath: `path("${initialPath}")`,
            WebkitClipPath: `path("${initialPath}")`,
            backgroundColor: barFillBg,
            backdropFilter: isOledMode ? 'none' : 'blur(26px) saturate(190%)',
            WebkitBackdropFilter: isOledMode ? 'none' : 'blur(26px) saturate(190%)'
          }}
        >
          {!isOledMode && (
            <div
              className="absolute inset-0"
              style={{
                background: darkMode
                  ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 45%, rgba(251, 191, 36, 0.09) 100%)'
                  : 'linear-gradient(135deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.12) 48%, rgba(251, 191, 36, 0.10) 100%)'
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
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-[2]"
        >
          <defs>
            <linearGradient id={`notch-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={strokeStart} />
              <stop offset="50%" stopColor={strokeMid} />
              <stop offset="100%" stopColor={strokeEnd} />
            </linearGradient>
          </defs>
          <path
            ref={rimPathRef}
            d={initialPath}
            fill="none"
            stroke={`url(#notch-rim-${uid})`}
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* 3. Floating Frosted Glass Orb driven imperatively via orbRef */}
        <div
          ref={orbRef}
          aria-hidden="true"
          className="pointer-events-none absolute z-20 flex items-center justify-center rounded-full"
          style={{
            width: `${ORB_SIZE}px`,
            height: `${ORB_SIZE}px`,
            top: `${ORB_TOP}px`,
            left: 0,
            transform: initialOrbTransform,
            transformOrigin: 'center center',
            willChange: 'transform',
            ...orbStyle
          }}
        >
          {pulseCount > 0 && (
            <span
              key={`ripple-${pulseCount}`}
              className={`bge-liquid-notch-ripple pointer-events-none absolute inset-0 rounded-full border ${
                darkMode || isOledMode ? 'border-amber-300/70' : 'border-amber-500/65'
              }`}
            />
          )}
          <ActiveIcon
            key={items[visualIndex]?.key}
            className={`w-[19px] h-[19px] bge-liquid-notch-icon-spring ${
              darkMode || isOledMode
                ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.58)]'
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
            const isActive = idx === visualIndex;
            const ItemIcon = item.Icon;
            return (
              <button
                key={item.key}
                type="button"
                data-no-glass="true"
                data-nav-pill="true"
                onClick={() => {
                  if (idx === visualIndex) {
                    item.onClick();
                    return;
                  }
                  setVisualIndex(idx);
                  requestAnimationFrame(() => {
                    item.onClick();
                  });
                }}
                aria-current={item.ariaCurrent}
                aria-label={item.label}
                title={item.title}
                className={`relative flex flex-col items-center min-w-0 bg-transparent border-0 outline-none cursor-pointer touch-manipulation select-none transition-colors duration-200 ${
                  isActive ? 'justify-end pb-3' : 'justify-center'
                } ${
                  isActive
                    ? darkMode || isOledMode
                      ? 'text-amber-300'
                      : 'text-amber-700'
                    : darkMode || isOledMode
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex items-center justify-center mb-1 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isActive
                      ? 'opacity-0 -translate-y-4 scale-50 pointer-events-none'
                      : 'opacity-100 translate-y-0 scale-100'
                  }`}
                >
                  <ItemIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] leading-none truncate max-w-full px-0.5 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isActive
                      ? 'font-extrabold tracking-tight -translate-y-0.5 scale-[1.04]'
                      : 'font-semibold opacity-90 translate-y-0 scale-100'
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

export const LiquidNotchNav = memo(
  LiquidNotchNavInner,
  (prev, next) =>
    prev.activeView === next.activeView &&
    prev.darkMode === next.darkMode &&
    prev.isOledMode === next.isOledMode &&
    prev.navSemLabel === next.navSemLabel &&
    prev.semesterTitle === next.semesterTitle
);
