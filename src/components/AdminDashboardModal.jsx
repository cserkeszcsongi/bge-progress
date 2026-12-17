import React, { useState, useEffect, useMemo } from 'react';
import { collection, collectionGroup, getDocs, onSnapshot } from 'firebase/firestore';
import {
  X, Users, Clock, GraduationCap, Search, ShieldCheck,
  ChevronDown, UserPlus, BarChart3, Smartphone, RefreshCw, Sparkles
} from 'lucide-react';
import { db } from '../firebase';
import { BGE_MAJORS } from '../data/majors';

const ACTIVE_WINDOW_MS = 3 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const MONTH_MS = 30 * DAY_MS;

function formatDurationHu(ms) {
  const totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  if (totalSec === 0) return '0 mp';
  if (totalSec < 60) return `${totalSec} mp`;
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (totalMin < 60) {
    return remSec > 0 ? `${totalMin} perc ${remSec} mp` : `${totalMin} perc`;
  }
  const hours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin > 0 ? `${hours} óra ${remMin} perc` : `${hours} óra`;
}

function formatDateTimeHu(ms) {
  if (!ms || !Number.isFinite(ms)) return 'Ismeretlen';
  return new Date(ms).toLocaleString('hu-HU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatRelativeHu(ms, nowMs) {
  if (!ms || !Number.isFinite(ms)) return 'Ismeretlen';
  const diff = Math.max(0, nowMs - ms);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec} mp-e`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} perce`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} órája`;
  const days = Math.floor(hr / 24);
  return `${days} napja`;
}

export function AdminDashboardModal({
  isOpen,
  isAdmin,
  onClose,
  darkMode,
  bgSubCard,
  textStrong,
  textMuted,
  modalBackdrop,
  modalCard,
  modalHeader,
  modalHeaderSubtext,
  modalCloseBtn
}) {
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('online');
  const [searchQuery, setSearchQuery] = useState('');
  const [newUsersWindow, setNewUsersWindow] = useState('7d');
  const [allUsersSort, setAllUsersSort] = useState('lastSeen');
  const [expandedMajors, setExpandedMajors] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen || !isAdmin) return;
    const tick = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(tick);
  }, [isOpen, isAdmin]);

  useEffect(() => {
    if (!isOpen || !isAdmin) return;
    setLoading(true);
    let cancelled = false;
    const legacyMajorMap = new Map();
    let latestSnapshot = null;

    const majorLabelById = new Map(BGE_MAJORS.map(m => [m.id, m.label]));

    const buildUsers = (snapshot) => {
      if (!snapshot || cancelled) return;
      const list = [];

      snapshot.forEach((docSnap) => {
        const d = docSnap.data() || {};
        const uid = String(d.uid || docSnap.id || '').trim();
        if (!uid) return;

        const lastSeenMs =
          typeof d.lastSeenMs === 'number'
            ? d.lastSeenMs
            : d.lastSeen?.toMillis
              ? d.lastSeen.toMillis()
              : 0;

        const lastOpenMs = typeof d.lastOpenMs === 'number' ? d.lastOpenMs : 0;
        const opensArr = Array.isArray(d.openTimestampsMs)
          ? d.openTimestampsMs.filter(ts => typeof ts === 'number' && ts > 0)
          : [];
        const earliestOpenMs = opensArr.length > 0 ? Math.min(...opensArr) : 0;

        const registeredAtMs =
          typeof d.registeredAtMs === 'number' && d.registeredAtMs > 0
            ? d.registeredAtMs
            : typeof d.firstSeenMs === 'number' && d.firstSeenMs > 0
              ? d.firstSeenMs
              : earliestOpenMs > 0
                ? earliestOpenMs
                : lastSeenMs;

        const isEstimatedRegDate = !(typeof d.registeredAtMs === 'number' && d.registeredAtMs > 0);

        const resolvedMajorId =
          typeof d.majorId === 'string' && majorLabelById.has(d.majorId)
            ? d.majorId
            : legacyMajorMap.get(uid) || '';

        const resolvedMajorLabel =
          (resolvedMajorId && majorLabelById.get(resolvedMajorId)) ||
          (typeof d.majorLabel === 'string' && d.majorLabel.trim()) ||
          'Nincs megadva';

        const email = String(d.email || '').trim();
        const displayName = String(d.displayName || '').trim() || (email ? email.split('@')[0] : 'Névtelen felhasználó');

        const totalUsageMs = typeof d.totalUsageMs === 'number' && d.totalUsageMs > 0 ? d.totalUsageMs : 0;
        const sessionCount = typeof d.sessionCount === 'number' && d.sessionCount > 0
          ? d.sessionCount
          : 0;

        list.push({
          uid,
          displayName,
          email: email || '—',
          majorId: resolvedMajorId || 'unknown',
          majorLabel: resolvedMajorLabel,
          onlineFlag: d.online !== false,
          lastSeenMs,
          lastOpenMs,
          registeredAtMs,
          isEstimatedRegDate,
          totalUsageMs,
          sessionCount,
          opensCount: opensArr.length,
          hasVersionMeta: Boolean(String(d.appVersion || '').trim() || String(d.platform || '').trim()),
          appVersion: String(d.appVersion || '').trim() || 'Régi verzió (v3.20.0 előtt)',
          platform: String(d.platform || '').trim() || 'Régi verzió (v3.20.0 előtt)'
        });
      });

      setUsersList(list);
      setLoading(false);
    };

    (async () => {
      try {
        const settingsSnap = await getDocs(collectionGroup(db, 'settings'));
        settingsSnap.forEach((prefSnap) => {
          if (prefSnap.id !== 'preferences') return;
          const pData = prefSnap.data() || {};
          const parentUid = prefSnap.ref?.parent?.parent?.id;
          if (!parentUid) return;
          if (typeof pData.majorId === 'string' && majorLabelById.has(pData.majorId)) {
            legacyMajorMap.set(parentUid, pData.majorId);
          } else if (pData.isGazdinfo === true) {
            legacyMajorMap.set(parentUid, 'gazdasaginformatikus');
          }
        });
        if (!cancelled && latestSnapshot) buildUsers(latestSnapshot);
      } catch {
        // Fallback: az appUsers mezői alapján dolgozunk
      }
    })();

    const unsub = onSnapshot(
      collection(db, 'appUsers'),
      (snap) => {
        latestSnapshot = snap;
        buildUsers(snap);
      },
      (err) => {
        console.error('Admin Dashboard lekérdezési hiba:', err);
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [isOpen, isAdmin]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (u) => {
    if (!normalizedQuery) return true;
    return (
      u.displayName.toLowerCase().includes(normalizedQuery) ||
      u.email.toLowerCase().includes(normalizedQuery) ||
      u.majorLabel.toLowerCase().includes(normalizedQuery) ||
      u.appVersion.toLowerCase().includes(normalizedQuery)
    );
  };

  const analytics = useMemo(() => {
    const onlineUsers = [];
    const active24hUsers = [];
    const active7dUsers = [];
    let totalUsageSumMs = 0;
    let usersWithUsageCount = 0;
    let totalSessionsSum = 0;
    let newLast7dCount = 0;

    const versionMap = new Map();
    const platformMap = new Map();

    usersList.forEach((u) => {
      const isOnline = u.onlineFlag && u.lastSeenMs > 0 && nowMs - u.lastSeenMs <= ACTIVE_WINDOW_MS;
      const isActive24h = (u.lastSeenMs > 0 && nowMs - u.lastSeenMs <= DAY_MS) ||
        (u.lastOpenMs > 0 && nowMs - u.lastOpenMs <= DAY_MS);
      const isActive7d = (u.lastSeenMs > 0 && nowMs - u.lastSeenMs <= WEEK_MS) ||
        (u.lastOpenMs > 0 && nowMs - u.lastOpenMs <= WEEK_MS);

      if (isOnline) onlineUsers.push(u);
      if (isActive24h) active24hUsers.push(u);
      if (isActive7d) active7dUsers.push(u);
      if (u.registeredAtMs > 0 && nowMs - u.registeredAtMs <= WEEK_MS) newLast7dCount += 1;

      if (u.totalUsageMs > 0) {
        totalUsageSumMs += u.totalUsageMs;
        usersWithUsageCount += 1;
        totalSessionsSum += u.sessionCount > 0 ? u.sessionCount : 1;
      }

      versionMap.set(u.appVersion, (versionMap.get(u.appVersion) || 0) + 1);
      platformMap.set(u.platform, (platformMap.get(u.platform) || 0) + 1);
    });

    onlineUsers.sort((a, b) => b.lastSeenMs - a.lastSeenMs);
    active24hUsers.sort((a, b) => b.lastSeenMs - a.lastSeenMs);

    const avgUsagePerUserMs = usersWithUsageCount > 0 ? totalUsageSumMs / usersWithUsageCount : 0;
    const avgSessionMs = totalSessionsSum > 0 && totalUsageSumMs > 0 ? totalUsageSumMs / totalSessionsSum : 0;

    const majorGroupsMap = new Map();
    usersList.forEach((u) => {
      if (!majorGroupsMap.has(u.majorLabel)) {
        majorGroupsMap.set(u.majorLabel, []);
      }
      majorGroupsMap.get(u.majorLabel).push(u);
    });
    const majorGroups = Array.from(majorGroupsMap.entries())
      .map(([label, members]) => ({
        label,
        members: members.sort((a, b) => a.displayName.localeCompare(b.displayName, 'hu'))
      }))
      .sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label, 'hu'));

    const newUsersSorted = [...usersList].sort((a, b) => (b.registeredAtMs || 0) - (a.registeredAtMs || 0));

    const topUsageUsers = [...usersList]
      .filter(u => u.totalUsageMs > 0)
      .sort((a, b) => b.totalUsageMs - a.totalUsageMs)
      .slice(0, 10);

    const versionBreakdown = Array.from(versionMap.entries()).sort((a, b) => b[1] - a[1]);
    const platformBreakdown = Array.from(platformMap.entries()).sort((a, b) => b[1] - a[1]);

    return {
      onlineUsers,
      active24hUsers,
      active7dCount: active7dUsers.length,
      newLast7dCount,
      totalUsageSumMs,
      usersWithUsageCount,
      totalSessionsSum,
      avgUsagePerUserMs,
      avgSessionMs,
      majorGroups,
      newUsersSorted,
      topUsageUsers,
      versionBreakdown,
      platformBreakdown
    };
  }, [usersList, nowMs]);

  if (!isOpen || !isAdmin) return null;

  const filteredOnline = analytics.onlineUsers.filter(matchesSearch);
  const filteredActive24h = analytics.active24hUsers.filter(matchesSearch);

  const filteredNewUsers = analytics.newUsersSorted.filter((u) => {
    if (!matchesSearch(u)) return false;
    if (newUsersWindow === '24h') return u.registeredAtMs > 0 && nowMs - u.registeredAtMs <= DAY_MS;
    if (newUsersWindow === '7d') return u.registeredAtMs > 0 && nowMs - u.registeredAtMs <= WEEK_MS;
    if (newUsersWindow === '30d') return u.registeredAtMs > 0 && nowMs - u.registeredAtMs <= MONTH_MS;
    return true;
  });

  const filteredAllUsers = [...usersList].filter(matchesSearch).sort((a, b) => {
    if (allUsersSort === 'registered') return (b.registeredAtMs || 0) - (a.registeredAtMs || 0);
    if (allUsersSort === 'usage') return (b.totalUsageMs || 0) - (a.totalUsageMs || 0);
    if (allUsersSort === 'name') return a.displayName.localeCompare(b.displayName, 'hu');
    return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
  });

  const filteredMajorGroups = analytics.majorGroups
    .map(g => ({
      label: g.label,
      totalInMajor: g.members.length,
      members: g.members.filter(matchesSearch)
    }))
    .filter(g => g.members.length > 0);

  const tabs = [
    { id: 'online', label: `Online (${analytics.onlineUsers.length})` },
    { id: 'active24h', label: `24 óra (${analytics.active24hUsers.length})` },
    { id: 'byMajor', label: `Szakok (${analytics.majorGroups.length})` },
    { id: 'newUsers', label: 'Új regisztrálók' },
    { id: 'usage', label: 'Használati idő' },
    { id: 'allUsers', label: `Összes (${usersList.length})` }
  ];

  const renderUserRow = (u, extraBadge = null) => {
    const isOnline = u.onlineFlag && u.lastSeenMs > 0 && nowMs - u.lastSeenMs <= ACTIVE_WINDOW_MS;
    return (
      <div
        key={u.uid}
        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
          darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200/90'
        }`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400/50'}`} />
            <span className={`text-xs sm:text-sm font-bold break-words ${textStrong}`}>{u.displayName}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              darkMode
                ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
                : 'bg-sky-50 text-sky-700 border-sky-200'
            }`}>
              {u.majorLabel}
            </span>
            {extraBadge}
          </div>
          <p className={`text-[11px] sm:text-xs break-all ${textMuted}`}>{u.email}</p>
        </div>

        <div className={`flex flex-wrap sm:flex-col sm:items-end gap-x-3 gap-y-0.5 text-[11px] shrink-0 ${textMuted}`}>
          <span>Aktív: <strong className={textStrong}>{formatRelativeHu(u.lastSeenMs, nowMs)}</strong></span>
          {u.totalUsageMs > 0 && (
            <span>Használat: <strong className={textStrong}>{formatDurationHu(u.totalUsageMs)}</strong></span>
          )}
          <span className="text-[10px] opacity-80">
            {u.hasVersionMeta ? `${u.platform} • ${u.appVersion}` : 'Régi verzió (v3.20.0 előtt)'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      data-top-modal="true"
      onClick={onClose}
      className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full h-[100dvh] md:h-auto md:max-h-[92dvh] md:max-w-4xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
      >
        <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-extrabold text-sm sm:text-base leading-tight">Admin Dashboard</h2>
              <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
                Élő felhasználói analitika • Csak adminisztrátor számára látható
              </p>
            </div>
          </div>
          <button
            data-no-glass="true"
            type="button"
            onClick={onClose}
            className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>Online</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <p className="text-xl font-extrabold text-emerald-500">
                {loading ? '...' : analytics.onlineUsers.length}
              </p>
              <p className={`text-[10px] ${textMuted}`}>utolsó 3 perc</p>
            </div>

            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>24 óra</span>
                <Clock className="w-3.5 h-3.5 text-sky-500" />
              </div>
              <p className={`text-xl font-extrabold ${textStrong}`}>
                {loading ? '...' : analytics.active24hUsers.length}
              </p>
              <p className={`text-[10px] ${textMuted}`}>napi aktív</p>
            </div>

            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>7 nap</span>
                <BarChart3 className="w-3.5 h-3.5 text-violet-500" />
              </div>
              <p className={`text-xl font-extrabold ${textStrong}`}>
                {loading ? '...' : analytics.active7dCount}
              </p>
              <p className={`text-[10px] ${textMuted}`}>heti aktív</p>
            </div>

            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>Összes</span>
                <Users className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <p className={`text-xl font-extrabold ${textStrong}`}>
                {loading ? '...' : usersList.length}
              </p>
              <p className="text-[10px] text-emerald-500 font-semibold">+{analytics.newLast7dCount} (7 nap)</p>
            </div>

            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>Átl. idő/fő</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className={`text-base sm:text-lg font-extrabold leading-tight ${textStrong}`}>
                {loading ? '...' : formatDurationHu(analytics.avgUsagePerUserMs)}
              </p>
              <p className={`text-[10px] ${textMuted}`}>{analytics.usersWithUsageCount} mért fő</p>
            </div>

            <div className={`p-3 rounded-2xl border ${bgSubCard}`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase ${textMuted}`}>Átl. session</span>
                <Smartphone className="w-3.5 h-3.5 text-teal-500" />
              </div>
              <p className={`text-base sm:text-lg font-extrabold leading-tight ${textStrong}`}>
                {loading ? '...' : formatDurationHu(analytics.avgSessionMs)}
              </p>
              <p className={`text-[10px] ${textMuted}`}>{analytics.totalSessionsSum} mért munkamenet</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="relative">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Keresés név, email, szak vagy verzió alapján..."
                className={`w-full pl-9 pr-9 py-2.5 rounded-xl text-xs sm:text-sm border outline-none transition ${
                  darkMode
                    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-amber-400'
                    : 'bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${textMuted}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 border-amber-400'
                        : darkMode
                          ? 'bg-slate-800/70 text-slate-300 border-slate-700 hover:bg-slate-800'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className={`p-8 text-center text-xs sm:text-sm ${textMuted} flex items-center justify-center gap-2`}>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Adatok betöltése...
            </div>
          ) : (
            <>
              {activeTab === 'online' && (
                <div className="space-y-2">
                  {filteredOnline.length === 0 ? (
                    <p className={`text-xs sm:text-sm text-center py-6 ${textMuted}`}>
                      Nincs találat a jelenleg aktív felhasználók között.
                    </p>
                  ) : (
                    filteredOnline.map(u => renderUserRow(u))
                  )}
                </div>
              )}

              {activeTab === 'active24h' && (
                <div className="space-y-2">
                  {filteredActive24h.length === 0 ? (
                    <p className={`text-xs sm:text-sm text-center py-6 ${textMuted}`}>
                      Nincs aktív felhasználó az elmúlt 24 órában.
                    </p>
                  ) : (
                    filteredActive24h.map(u => renderUserRow(
                      u,
                      <span className={`text-[10px] ${textMuted}`}>({formatDateTimeHu(u.lastSeenMs)})</span>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'byMajor' && (
                <div className="space-y-2.5">
                  {filteredMajorGroups.map((group) => {
                    const isExpanded = Boolean(expandedMajors[group.label]) || Boolean(normalizedQuery);
                    const pct = usersList.length > 0 ? Math.round((group.totalInMajor / usersList.length) * 100) : 0;
                    return (
                      <div key={group.label} className={`rounded-2xl border overflow-hidden ${bgSubCard}`}>
                        <button
                          type="button"
                          onClick={() => setExpandedMajors(prev => ({ ...prev, [group.label]: !prev[group.label] }))}
                          className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className={`text-xs sm:text-sm font-extrabold flex items-center gap-2 ${textStrong}`}>
                                <GraduationCap className="w-4 h-4 text-sky-500 shrink-0" />
                                <span className="break-words">{group.label}</span>
                              </span>
                              <span className="text-xs font-extrabold text-amber-500 shrink-0">
                                {group.members.length} fő ({pct}%)
                              </span>
                            </div>
                            <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''} ${textMuted}`} />
                        </button>

                        {isExpanded && (
                          <div className={`px-3.5 pb-3.5 pt-1 border-t space-y-1.5 ${darkMode ? 'border-slate-800' : 'border-slate-200/80'}`}>
                            {group.members.map((u) => {
                              const isOnline = u.onlineFlag && u.lastSeenMs > 0 && nowMs - u.lastSeenMs <= ACTIVE_WINDOW_MS;
                              return (
                                <div
                                  key={u.uid}
                                  className={`px-3 py-2 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs ${
                                    darkMode ? 'bg-slate-900/70' : 'bg-white'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-400' : 'bg-slate-400/40'}`} />
                                    <span className={`font-bold truncate ${textStrong}`}>{u.displayName}</span>
                                  </div>
                                  <span className={`break-all ${textMuted}`}>{u.email}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'newUsers' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { id: '24h', label: 'Elmúlt 24 óra' },
                      { id: '7d', label: 'Elmúlt 7 nap' },
                      { id: '30d', label: 'Elmúlt 30 nap' },
                      { id: 'all', label: 'Összes időrendben' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewUsersWindow(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          newUsersWindow === opt.id
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : darkMode
                              ? 'bg-slate-800 text-slate-300 border-slate-700'
                              : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {filteredNewUsers.length === 0 ? (
                    <p className={`text-xs sm:text-sm text-center py-6 ${textMuted}`}>
                      Nincs új regisztráló ebben az időszakban.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredNewUsers.map(u => renderUserRow(
                        u,
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          darkMode
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                          <UserPlus className="w-3 h-3" />
                          {formatDateTimeHu(u.registeredAtMs)}{u.isEstimatedRegDate ? '*' : ''}
                        </span>
                      ))}
                      <p className={`text-[10px] ${textMuted}`}>
                        * Régebbi fiókoknál, akik a frissítés óta még nem léptek be újra, az első rögzített megnyitás dátuma látszik.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'usage' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className={`p-3.5 rounded-2xl border ${bgSubCard}`}>
                      <p className={`text-[11px] font-bold uppercase ${textMuted}`}>Összes eltöltött idő</p>
                      <p className={`text-lg font-extrabold mt-1 ${textStrong}`}>{formatDurationHu(analytics.totalUsageSumMs)}</p>
                    </div>
                    <div className={`p-3.5 rounded-2xl border ${bgSubCard}`}>
                      <p className={`text-[11px] font-bold uppercase ${textMuted}`}>Átlag / felhasználó</p>
                      <p className="text-lg font-extrabold mt-1 text-amber-500">{formatDurationHu(analytics.avgUsagePerUserMs)}</p>
                    </div>
                    <div className={`p-3.5 rounded-2xl border ${bgSubCard}`}>
                      <p className={`text-[11px] font-bold uppercase ${textMuted}`}>Átlag / munkamenet</p>
                      <p className="text-lg font-extrabold mt-1 text-emerald-500">{formatDurationHu(analytics.avgSessionMs)}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={`p-3.5 rounded-2xl border space-y-2 ${bgSubCard}`}>
                      <h3 className={`text-xs font-extrabold uppercase ${textStrong}`}>Platform megoszlás</h3>
                      {analytics.platformBreakdown.map(([plat, count]) => (
                        <div key={plat} className="flex items-center justify-between text-xs">
                          <span className={textMuted}>{plat}</span>
                          <span className={`font-bold ${textStrong}`}>{count} fő</span>
                        </div>
                      ))}
                    </div>

                    <div className={`p-3.5 rounded-2xl border space-y-2 ${bgSubCard}`}>
                      <h3 className={`text-xs font-extrabold uppercase ${textStrong}`}>App verzió megoszlás</h3>
                      {analytics.versionBreakdown.slice(0, 8).map(([ver, count]) => (
                        <div key={ver} className="flex items-center justify-between text-xs">
                          <span className={textMuted}>{ver}</span>
                          <span className={`font-bold ${textStrong}`}>{count} fő</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className={`text-xs font-extrabold uppercase ${textStrong}`}>Top 10 felhasználó használati idő szerint</h3>
                    {analytics.topUsageUsers.length === 0 ? (
                      <p className={`text-xs ${textMuted}`}>
                        A használati idő mérése ettől a verziótól indul — ahogy a felhasználók belépnek, itt azonnal megjelennek az adatok.
                      </p>
                    ) : (
                      analytics.topUsageUsers.map((u, idx) => renderUserRow(
                        u,
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-500">
                          #{idx + 1} • {formatDurationHu(u.totalUsageMs)}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'allUsers' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[11px] font-bold ${textMuted}`}>Rendezés:</span>
                    {[
                      { id: 'lastSeen', label: 'Utolsó aktivitás' },
                      { id: 'registered', label: 'Regisztráció' },
                      { id: 'usage', label: 'Használati idő' },
                      { id: 'name', label: 'Név (A-Z)' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAllUsersSort(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          allUsersSort === opt.id
                            ? 'bg-amber-400 text-slate-950 border-amber-400'
                            : darkMode
                              ? 'bg-slate-800 text-slate-300 border-slate-700'
                              : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {filteredAllUsers.map(u => renderUserRow(
                      u,
                      <span className={`text-[10px] ${textMuted}`}>Reg: {formatDateTimeHu(u.registeredAtMs)}</span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
