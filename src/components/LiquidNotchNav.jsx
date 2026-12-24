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

  // Editorial Academic Bento Dock (Crisp solid surface, hairline border, high-contrast active pill)
  const dockClasses = isOledMode
    ? 'bg-[#0A0A0C]/95 border-[#22242C] shadow-[0_12px_36px_rgba(0,0,0,0.95)]'
    : darkMode
    ? 'bg-[#15171C]/95 border-[#262A34] shadow-[0_12px_32px_rgba(0,0,0,0.55)]'
    : 'bg-white/95 border-[#E6E3DA] shadow-[0_10px_30px_rgba(18,20,23,0.08)]';

  const activePillClasses = isOledMode || darkMode
    ? 'bg-[#F5B731] text-[#0C0D10] shadow-xs'
    : 'bg-[#121417] text-[#F7F6F2] shadow-xs';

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
        className={`pointer-events-auto relative w-full h-[58px] rounded-2xl border p-1.5 backdrop-blur-md select-none ${dockClasses}`}
      >
        <div className="relative w-full h-full grid grid-cols-4 gap-1 items-stretch">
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
                className={`relative z-10 h-full rounded-xl flex flex-col items-center justify-center gap-0.5 min-w-0 outline-none cursor-pointer touch-manipulation select-none transition-all duration-200 px-1 ${
                  isActive
                    ? activePillClasses
                    : darkMode || isOledMode
                    ? 'text-[#8E95A2] hover:text-white hover:bg-white/5'
                    : 'text-[#646A73] hover:text-[#121417] hover:bg-[#F2F0E9]'
                }`}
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
