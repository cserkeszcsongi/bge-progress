import React, { memo, useEffect, useRef, useState } from 'react';
import { Home, Calendar, CalendarDays, Menu } from 'lucide-react';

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
  hidden = false,
  navSemLabel,
  semesterTitle,
  onNavigateHome,
  onNavigateSemester,
  onNavigateCalendar,
  onNavigateMenu
}) {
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

  // Sync visualIndex whenever activeView changes externally (e.g. back button / deep link)
  useEffect(() => {
    setVisualIndex(derivedIndex);
  }, [derivedIndex]);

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

  // Frosted Glass Island container styling (Light, Dark, OLED)
  const islandStyle = isOledMode
    ? {
        backgroundColor: 'rgba(8, 8, 10, 0.72)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        boxShadow: '0 14px 32px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)'
      }
    : darkMode
    ? {
        backgroundColor: 'rgba(15, 23, 42, 0.64)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        boxShadow: '0 14px 32px rgba(2, 6, 23, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)'
      }
    : {
        backgroundColor: 'rgba(255, 255, 255, 0.74)',
        border: '1px solid rgba(15, 23, 42, 0.08)',
        boxShadow: '0 12px 30px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)'
      };

  // High-contrast Morphing Pill indicator styling
  const pillStyle = darkMode || isOledMode
    ? {
        backgroundColor: '#ffffff',
        boxShadow: '0 4px 16px rgba(255, 255, 255, 0.20), 0 2px 8px rgba(0, 0, 0, 0.45)'
      }
    : {
        backgroundColor: '#0f172a',
        boxShadow: '0 6px 18px rgba(15, 23, 42, 0.28)'
      };

  return (
    <nav
      data-bottom-nav-root="true"
      aria-label="Alsó navigációs sáv"
      aria-hidden={hidden ? 'true' : undefined}
      className={`fixed bottom-3 left-3 right-3 max-w-[calc(100vw-24px)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-md z-40 pointer-events-none ${
        hidden ? 'hidden' : ''
      }`}
    >
      <div
        className="pointer-events-auto relative w-full h-[60px] rounded-full p-[6px] select-none"
        style={islandStyle}
      >
        {/* Inner track: active tab = 40%, 3 inactive tabs = 20% each -> pill shifts by 50% of its own width per step */}
        <div className="relative w-full h-full flex items-center">
          {/* Morphing Pill Indicator (100% GPU translate3d) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-full will-change-transform"
            style={{
              width: '40%',
              transform: `translate3d(${visualIndex * 50}%, 0, 0)`,
              transition: 'transform 340ms cubic-bezier(0.32, 1.18, 0.44, 1)',
              ...pillStyle
            }}
          />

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
                style={{
                  width: isActive ? '40%' : '20%',
                  transition: 'width 340ms cubic-bezier(0.32, 1.18, 0.44, 1), color 220ms ease'
                }}
                className={`relative z-10 h-full rounded-full flex items-center justify-center min-w-0 bg-transparent border-0 outline-none cursor-pointer touch-manipulation select-none overflow-hidden px-1 ${
                  isActive
                    ? darkMode || isOledMode
                      ? 'text-slate-950'
                      : 'text-white'
                    : darkMode || isOledMode
                    ? 'text-slate-400 hover:text-slate-100'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <ItemIcon
                  className={`w-[20px] h-[20px] shrink-0 transition-transform duration-300 ease-out ${
                    isActive ? 'scale-100' : 'scale-[0.96]'
                  }`}
                  strokeWidth={isActive ? 2.4 : 2}
                />
                <span
                  className={`text-xs sm:text-[13px] font-extrabold tracking-tight whitespace-nowrap overflow-hidden transition-[max-width,opacity,margin] duration-300 ease-out ${
                    isActive
                      ? 'max-w-[96px] opacity-100 ml-2'
                      : 'max-w-0 opacity-0 ml-0'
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
    prev.hidden === next.hidden &&
    prev.navSemLabel === next.navSemLabel &&
    prev.semesterTitle === next.semesterTitle
);
