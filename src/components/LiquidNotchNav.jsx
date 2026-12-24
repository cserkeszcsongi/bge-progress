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

  // Crisp Tactile Depth Dock (zero blur, layered elevation shadows + subtle top highlight)
  const dockStyle = isOledMode
    ? {
        backgroundColor: '#0A0A0C',
        border: '1px solid #24262E',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 14px 34px rgba(0,0,0,0.95), 0 4px 10px rgba(0,0,0,0.8)'
      }
    : darkMode
    ? {
        backgroundColor: '#16181E',
        border: '1px solid #2A2E39',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.09), 0 14px 32px rgba(0,0,0,0.55), 0 4px 10px rgba(0,0,0,0.35)'
      }
    : {
        backgroundColor: '#FFFFFF',
        border: '1px solid #E4E0D5',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,1), 0 14px 32px rgba(18,20,23,0.10), 0 3px 8px rgba(18,20,23,0.06)'
      };

  // Brand Amber active pill with high-contrast deep ink text/icon across Light, Dark, and OLED
  const activeBtnStyle = {
    background: 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)',
    color: '#0F172A',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 4px 12px rgba(245,158,11,0.35), 0 1px 2px rgba(15,23,42,0.18)'
  };

  const inactiveBtnStyle = {
    backgroundColor: 'transparent',
    color: isOledMode || darkMode ? '#94A3B8' : '#575D66'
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
        className="pointer-events-auto relative w-full h-[60px] rounded-2xl p-1.5 select-none"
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
                className="relative z-10 h-full rounded-xl flex flex-col items-center justify-center gap-0.5 min-w-0 outline-none cursor-pointer touch-manipulation select-none transition-all duration-150 px-1"
              >
                <ItemIcon
                  className="w-[18px] h-[18px] shrink-0"
                  strokeWidth={isActive ? 2.45 : 1.9}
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
