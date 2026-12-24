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

  // Explicit inline styles guarantee crisp contrast across Light, Dark, and OLED modes
  const dockStyle = isOledMode
    ? {
        backgroundColor: 'rgba(12, 13, 18, 0.96)',
        border: '1px solid rgba(99, 102, 241, 0.28)',
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.96)'
      }
    : darkMode
    ? {
        backgroundColor: 'rgba(19, 22, 31, 0.96)',
        border: '1px solid rgba(148, 163, 184, 0.20)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)'
      }
    : {
        backgroundColor: 'rgba(255, 255, 255, 0.97)',
        border: '1px solid rgba(203, 213, 225, 0.85)',
        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.12)'
      };

  const activeBtnStyle = isOledMode || darkMode
    ? {
        background: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 100%)',
        color: '#FFFFFF',
        boxShadow: '0 4px 16px rgba(99, 102, 241, 0.45)'
      }
    : {
        background: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)',
        color: '#FFFFFF',
        boxShadow: '0 4px 14px rgba(79, 70, 229, 0.35)'
      };

  const inactiveBtnStyle = {
    backgroundColor: 'transparent',
    color: isOledMode || darkMode ? '#94A3B8' : '#475569'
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
        className="pointer-events-auto relative w-full h-[60px] rounded-2xl p-1.5 backdrop-blur-md select-none"
        style={dockStyle}
      >
        <div className="relative w-full h-full grid grid-cols-4 gap-1.5 items-stretch">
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
                style={isActive ? activeBtnStyle : inactiveBtnStyle}
                className="relative z-10 h-full rounded-xl flex flex-col items-center justify-center gap-0.5 min-w-0 outline-none cursor-pointer touch-manipulation select-none transition-all duration-200 px-1"
              >
                <ItemIcon
                  className="w-[18px] h-[18px] shrink-0"
                  strokeWidth={isActive ? 2.4 : 1.9}
                />
                <span
                  className={`text-[10px] leading-none truncate max-w-full tracking-tight ${
                    isActive ? 'font-extrabold' : 'font-semibold'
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
