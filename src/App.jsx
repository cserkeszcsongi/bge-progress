import React, { useState, useEffect, useMemo, useRef, useCallback, memo, startTransition } from 'react';
import { createPortal } from 'react-dom';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import {
 collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch,
 serverTimestamp, arrayUnion, increment
} from 'firebase/firestore';
import {
 LogOut, Plus, FlaskConical, Check, X, Trash2, Settings,
 Sun, Moon, Calendar, Pencil, FolderPlus, Layers, ArrowLeft,
 AlertTriangle, Copy, UploadCloud, Sparkles, Search, Scale, RotateCcw,
 History, Tag, BookOpen, ChevronLeft, ChevronRight,
 MessageSquare, Mail, ExternalLink, User, GraduationCap,
 Menu, Palette, ChevronDown, SlidersHorizontal, RefreshCw, Lightbulb, CheckCircle2,
 LayoutList, ArrowUpDown, GripVertical, ArrowUp, ArrowDown, Calculator,
 BarChart3, Users, FastForward, FileSpreadsheet, HelpCircle, Upload,
 Download, Smartphone, Share, ShieldCheck, Lock, Database, Bell, BellRing, BellOff, Wrench, Home, Clock, CalendarDays, Info, Eye, ClipboardList
} from 'lucide-react';
import { getMessaging, getToken, onMessage, isSupported as isMessagingSupported } from 'firebase/messaging';
import { auth, googleProvider, db } from './firebase';
import {
  BONUS_POINTS_CAP,
  DEFAULT_RECLASSIFICATION_AVG_THRESHOLD,
  DEFAULT_DEGREE_MANDATORY_CREDITS,
  DEFAULT_DEGREE_MANDATORY_ELECTIVE_CREDITS,
  DEFAULT_DEGREE_ELECTIVE_CREDITS,
  ADMIN_EMAILS,
  ADMIN_COHORT_START_SEMESTER,
  CREATOR_EMAIL,
  INSTAGRAM_URL,
  FACEBOOK_URL,
  REVOLUT_TAG,
  REVOLUT_URL,
  NEXUS_UNI_URL,
  NEXUS_LOGO_DATA_URI,
  TEMPLATES_CACHE_KEY,
  TEMPLATES_CACHE_TTL_MS,
  RELEASES_CACHE_KEY,
  RELEASES_CACHE_TTL_MS,
  NOTICEBOARD_CACHE_KEY,
  NOTICEBOARD_CACHE_TTL_MS,
  USER_SUBJECTS_CACHE_PREFIX,
  USER_SEMESTERS_CACHE_PREFIX,
  USER_PREFS_CACHE_PREFIX,
  USER_DATA_CACHE_TTL_MS,
  STATS_CACHE_KEY,
  STATS_CACHE_TTL_MS,
  SEEN_NOTICES_STORAGE_KEY,
  UPDATE_CHECK_THROTTLE_MS,
  GDPR_POLICY_VERSION,
  NOTIF_PREFS_STORAGE_KEY,
  FIRED_NOTIFS_STORAGE_KEY,
  COUNTDOWN_COLLAPSED_STORAGE_KEY,
  DEFAULT_UNTIMED_REMINDER_TIME,
  DEFAULT_TIMED_LEAD_MINUTES,
  MORNING_EXAM_REMINDER_TIME,
  CALENDAR_SYNC_PREFS_STORAGE_KEY,
  CALENDAR_SYNC_EVENT_TYPES,
  DEFAULT_CALENDAR_SYNC_TYPES,
  FIREBASE_VAPID_KEY
} from './data/constants';
import { BGE_MAJORS, NON_GAZDINFO_CURRICULA, buildTemplatesForMajor } from './data/majors';
import { APP_RELEASES } from './data/releases';
import { TUTORIAL_SLIDES } from './data/tutorialSlides';
import {
  readLocalCache,
  readLocalCacheAny,
  writeLocalCache,
  clearLocalCachesByPrefix
} from './utils/cache';
import {
  toArraySafe,
  formatHu,
  formatPct,
  normalizeTemplateMatchKey,
  hasUserEnteredAssessmentData
} from './utils/formatters';
import {
  normalizeTimeHHMM,
  parseTimeHHMMToMinutes,
  formatMinutesToHHMM,
  deriveDefaultSessionEndTime,
  formatSessionDateTimeRangeHu,
  getTodayFormattedHu,
  getCurrentTimeHHMM,
  getReleaseTime,
  formatReleaseDateTime,
  getTodayIsoLocal,
  getTodayWeekdayHu,
  normalizeDateToIso,
  parseKeyboardAttendanceDate,
  parseKeyboardAttendanceTime,
  formatCountdownTargetHu,
  formatCountdownRemaining,
  useIsolatedNowMs
} from './utils/time';
import {
  escapeIcsText,
  foldIcsLine,
  addDaysToIso,
  formatIsoToIcsDate,
  buildIcsDateTimeLocal,
  buildIcsCalendarContent,
  buildGoogleCalendarSingleEventUrl,
  buildCalendarExportTitle
} from './utils/calendar';
import {
  playNotificationChime,
  detectInAppBrowser,
  detectMobilePlatform,
  checkIsInstalledPwa
} from './utils/platform';
import {
  buildSemesterFromStartInput,
  getCanonicalSemesterCode,
  getSemesterLinearIndex,
  parseExplicitSemesterOrdinal,
  parseAcademicYearInfo,
  getCurrentSemesterCode,
  getCurrentSemesterMeta,
  buildPastSemestersList,
  isCurrentSemester,
  extractSemesterEditInputs
} from './utils/semester';
import {
  getNextZhTitle,
  createDefaultSessions,
  calcMinAttendanceFromPct,
  deriveAttendancePct,
  getGradeFromScore,
  getEffectiveThreshold,
 getNextOfferedGradeMilestone,
  evaluateCappedItems,
  sortCollectorItems,
  mergeSubjectWithTemplate
} from './utils/grading';
import {
  parseNeptunGradeNumber,
  parseNeptunExcelWorkbook,
  normalizeCourseNameForTimetable,
  stripParentheticalsForTimetable,
  parseNeptunTimetableStart,
  classifyTimetableCourseType,
  getSemesterDateRange,
  parseNeptunTimetableWorkbook,
  matchTimetableToSemesterSubjects
} from './utils/neptunImport';
import { InstagramIcon, FacebookIcon, RevolutIcon, JokerIcon } from './components/Icons';
import { TutorialSlidePreview } from './components/TutorialSlidePreview';
import { AttendanceDateInput, AttendanceTimeInput } from './components/AttendanceInputs';
import { DinoRunnerGame } from './components/DinoRunnerGame';
import { MaintenanceRepairIllustration } from './components/MaintenanceRepairIllustration';
import { AnimatedPresence } from './components/AnimatedPresence';
import { WavyLogoSplashScreen } from './components/WavyLogoSplashScreen';
import { CountdownBanner, CountdownLiveBadge, CountdownDuePill } from './components/CountdownBanner';
import { SubjectCardItem } from './components/SubjectCardItem';
import { LiquidNotchNav } from './components/LiquidNotchNav';
import { QuickScoreForm } from './components/QuickScoreForm';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { SurveyModal } from './components/SurveyModal';

const KeepAlivePane = memo(
  function KeepAlivePane({ isActive, slideClass, prewarmKey, render }) {
    const contentRef = useRef(null);
    const lastPrewarmRef = useRef(prewarmKey);
    if (isActive || contentRef.current === null || lastPrewarmRef.current !== prewarmKey) {
      lastPrewarmRef.current = prewarmKey;
      contentRef.current = render();
    }
    return (
      <div
        className={isActive ? slideClass : 'hidden'}
        aria-hidden={!isActive ? 'true' : undefined}
      >
        {contentRef.current}
      </div>
    );
  },
  (prev, next) => {
    if (prev.prewarmKey !== next.prewarmKey) return false;
    if (!prev.isActive && !next.isActive) return true;
    return false;
  }
);

export default function App() {
 const [themeMode, setThemeMode] = useState(() => {
 const saved = localStorage.getItem('bge_theme');
 if (saved === 'oled' || saved === 'dark' || saved === 'light') return saved;
 return 'light';
 });
 const darkMode = themeMode === 'dark' || themeMode === 'oled';
 const isOledMode = themeMode === 'oled';
 const setDarkMode = (val) => {
 setThemeMode((prev) => {
 const nextBool = typeof val === 'function' ? val(prev === 'dark' || prev === 'oled') : Boolean(val);
 return nextBool ? 'dark' : 'light';
 });
 };
 const [monochrome, setMonochrome] = useState(() => localStorage.getItem('bge_palette') === 'monochrome');
 const [simpleView, setSimpleView] = useState(() => localStorage.getItem('bge_card_view') === 'simple');
 const [reduceAnimations, setReduceAnimations] = useState(() => localStorage.getItem('bge_reduce_animations') === 'true');
 const [isNotifPromptVisible, setIsNotifPromptVisible] = useState(false);
 const [isNotifPromptDismissedSession, setIsNotifPromptDismissedSession] = useState(false);

 const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
 const [appUsersStats, setAppUsersStats] = useState({ totalUsers: 0, regularUsers: 0, activeUsers: 0, majorCounts: {}, unknownMajorCount: 0 });
 const [statsLoading, setStatsLoading] = useState(true);
 const [isStatsMajorsExpanded, setIsStatsMajorsExpanded] = useState(false);
 const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);

 const [surveysList, setSurveysList] = useState([]);
 const [surveyModalMode, setSurveyModalMode] = useState(null); // null | 'admin' | 'fill'
 const [surveyDismissedSession, setSurveyDismissedSession] = useState(false);
 const [completedSurveyIds, setCompletedSurveyIds] = useState(() => {
  try {
   const raw = localStorage.getItem('bge_completed_surveys_v1');
   return raw ? JSON.parse(raw) : [];
  } catch {
   return [];
  }
 });

 const [sortMode, setSortMode] = useState(() => localStorage.getItem('bge_subject_sort_mode') || 'custom');
 const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
 const [customOrderMap, setCustomOrderMap] = useState(() => {
 try {
 const raw = localStorage.getItem('bge_subject_custom_order_v1');
 return raw ? JSON.parse(raw) : {};
 } catch {
 return {};
 }
 });
 const [isCustomSortModalOpen, setIsCustomSortModalOpen] = useState(false);
 const [customSortDraftIds, setCustomSortDraftIds] = useState([]);
 const [draggedSubjectIdx, setDraggedSubjectIdx] = useState(null);
 const [dragOverSubjectIdx, setDragOverSubjectIdx] = useState(null);

 const [openItemSortMenuKey, setOpenItemSortMenuKey] = useState(null);
 const [openItemSortMenuAlign, setOpenItemSortMenuAlign] = useState('left');
 const [openItemSortMenuPos, setOpenItemSortMenuPos] = useState(null);
 const [itemCustomSortModal, setItemCustomSortModal] = useState(null);
 const [draggedItemIdx, setDraggedItemIdx] = useState(null);
 const [dragOverItemIdx, setDragOverItemIdx] = useState(null);
 const syncedTemplateKeysRef = useRef(new Set());
 const openTimestampsRef = useRef([]);
 const lastRecordedOpenMsRef = useRef(0);

 const [reclassificationThreshold, setReclassificationThreshold] = useState(() => {
 const saved = parseFloat(localStorage.getItem('bge_reclassification_threshold'));
 return !isNaN(saved) && saved >= 1 && saved <= 5 ? saved : DEFAULT_RECLASSIFICATION_AVG_THRESHOLD;
 });
 const [isThresholdModalOpen, setIsThresholdModalOpen] = useState(false);
 const [infoTooltipModal, setInfoTooltipModal] = useState(null);
 const [thresholdInputText, setThresholdInputText] = useState(() => formatHu(DEFAULT_RECLASSIFICATION_AVG_THRESHOLD, 2));

 const [degreeMandatoryCredits, setDegreeMandatoryCredits] = useState(() => {
 const saved = parseInt(localStorage.getItem('bge_degree_mandatory_credits'), 10);
 return !isNaN(saved) && saved >= 0 ? saved : DEFAULT_DEGREE_MANDATORY_CREDITS;
 });
 const [degreeMandatoryElectiveCredits, setDegreeMandatoryElectiveCredits] = useState(() => {
 const saved = parseInt(localStorage.getItem('bge_degree_mandatory_elective_credits'), 10);
 return !isNaN(saved) && saved >= 0 ? saved : DEFAULT_DEGREE_MANDATORY_ELECTIVE_CREDITS;
 });
 const [degreeElectiveCredits, setDegreeElectiveCredits] = useState(() => {
 const saved = parseInt(localStorage.getItem('bge_degree_elective_credits'), 10);
 return !isNaN(saved) && saved >= 0 ? saved : DEFAULT_DEGREE_ELECTIVE_CREDITS;
 });
 const [isDegreeCreditsModalOpen, setIsDegreeCreditsModalOpen] = useState(false);
 const [mandatoryCreditsInput, setMandatoryCreditsInput] = useState(() => String(DEFAULT_DEGREE_MANDATORY_CREDITS));
 const [mandatoryElectiveCreditsInput, setMandatoryElectiveCreditsInput] = useState(() => String(DEFAULT_DEGREE_MANDATORY_ELECTIVE_CREDITS));
 const [electiveCreditsInput, setElectiveCreditsInput] = useState(() => String(DEFAULT_DEGREE_ELECTIVE_CREDITS));

 const degreeTotalCredits = degreeMandatoryCredits + degreeMandatoryElectiveCredits + degreeElectiveCredits;

 const [user, setUser] = useState(null);
 const [authLoading, setAuthLoading] = useState(true);
 const [splashHidden, setSplashHidden] = useState(false);
 const [userDataLoaded, setUserDataLoaded] = useState(false);
 const [hasServerGazdinfoPref, setHasServerGazdinfoPref] = useState(false);
 const [hasAcceptedGdpr, setHasAcceptedGdpr] = useState(false);
 const [isGdprModalOpen, setIsGdprModalOpen] = useState(false);
 const [gdprCheckboxChecked, setGdprCheckboxChecked] = useState(false);
 const [isSavingGdpr, setIsSavingGdpr] = useState(false);

 const [userMajorId, setUserMajorId] = useState('');
 const [isMajorSelectModalOpen, setIsMajorSelectModalOpen] = useState(false);
 const [majorDraftId, setMajorDraftId] = useState('');
 const [isSavingMajor, setIsSavingMajor] = useState(false);

 const [userNickname, setUserNickname] = useState('');
 const [isEditingNickname, setIsEditingNickname] = useState(false);
 const [nicknameDraft, setNicknameDraft] = useState('');
 const [isSavingNickname, setIsSavingNickname] = useState(false);

 const [notifEnabled, setNotifEnabled] = useState(() => {
 try {
 const raw = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
 if (!raw) return false;
 const parsed = JSON.parse(raw);
 return Boolean(parsed.enabled);
 } catch {
 return false;
 }
 });
 const [untimedReminderTime, setUntimedReminderTime] = useState(() => {
 try {
 const raw = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
 if (!raw) return DEFAULT_UNTIMED_REMINDER_TIME;
 const parsed = JSON.parse(raw);
 return normalizeTimeHHMM(parsed.untimedReminderTime, DEFAULT_UNTIMED_REMINDER_TIME);
 } catch {
 return DEFAULT_UNTIMED_REMINDER_TIME;
 }
 });
 const [timedLeadMinutes, setTimedLeadMinutes] = useState(() => {
 try {
 const raw = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
 if (!raw) return DEFAULT_TIMED_LEAD_MINUTES;
 const parsed = JSON.parse(raw);
 const n = parseInt(parsed.timedLeadMinutes, 10);
 return !isNaN(n) && n >= 0 && n <= 240 ? n : DEFAULT_TIMED_LEAD_MINUTES;
 } catch {
 return DEFAULT_TIMED_LEAD_MINUTES;
 }
 });
 const [notifPermissionState, setNotifPermissionState] = useState(() => {
 if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
 return Notification.permission;
 });
 const [fcmToken, setFcmToken] = useState('');
 const [isRequestingNotifPerm, setIsRequestingNotifPerm] = useState(false);
 const [isNotifSettingsModalOpen, setIsNotifSettingsModalOpen] = useState(false);
 const [morningExamReminderTime, setMorningExamReminderTime] = useState(() => {
 try {
 const raw = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
 if (!raw) return MORNING_EXAM_REMINDER_TIME;
 const parsed = JSON.parse(raw);
 return normalizeTimeHHMM(parsed.morningExamReminderTime, MORNING_EXAM_REMINDER_TIME);
 } catch {
 return MORNING_EXAM_REMINDER_TIME;
 }
 });
 const [untimedTimeDraft, setUntimedTimeDraft] = useState(DEFAULT_UNTIMED_REMINDER_TIME);
 const [leadMinutesDraft, setLeadMinutesDraft] = useState(String(DEFAULT_TIMED_LEAD_MINUTES));
 const [morningExamTimeDraft, setMorningExamTimeDraft] = useState(MORNING_EXAM_REMINDER_TIME);
 const [isSavingNotifPrefs, setIsSavingNotifPrefs] = useState(false);
 const initialNoticeIdsLoadedRef = useRef(false);
 const knownNoticeIdsRef = useRef(new Set());
 const initialActiveSurveyIdsLoadedRef = useRef(false);
 const knownActiveSurveyIdsRef = useRef(new Set());
 const firedNotifTagsRef = useRef(new Set());

 const isAdmin = useMemo(
 () => Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())),
 [user]
 );

 const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
 const [maintenanceLoaded, setMaintenanceLoaded] = useState(false);
 const [isTogglingMaintenance, setIsTogglingMaintenance] = useState(false);

 const [isNexusButtonVisible, setIsNexusButtonVisible] = useState(() => {
  try {
   const saved = localStorage.getItem('bge_nexus_button_visible_v1');
   if (saved === 'false') return false;
  } catch {
   // ignore
  }
  return true;
 });
 const [isTogglingNexusButton, setIsTogglingNexusButton] = useState(false);
 const [wasInMaintenanceScreen, setWasInMaintenanceScreen] = useState(false);
 const [showMaintenanceFinishedRefresh, setShowMaintenanceFinishedRefresh] = useState(false);

 useEffect(() => {
 const maintDocRef = doc(db, 'appConfig', 'maintenance');
 const unsubMaint = onSnapshot(
 maintDocRef,
 (snap) => {
 const enabled = snap.exists() ? Boolean(snap.data()?.enabled) : false;
 setIsMaintenanceMode(enabled);
 setMaintenanceLoaded(true);
 },
 (err) => {
 console.warn('Karbantartás állapot lekérdezési hiba:', err?.code || err?.message);
 setMaintenanceLoaded(true);
 }
 );
 return () => unsubMaint();
 }, []);

 useEffect(() => {
 const nexusDocRef = doc(db, 'appConfig', 'nexusButton');
 const unsubNexus = onSnapshot(
 nexusDocRef,
 (snap) => {
 const visible = snap.exists() ? snap.data()?.enabled !== false : true;
 setIsNexusButtonVisible(visible);
 try {
 localStorage.setItem('bge_nexus_button_visible_v1', visible ? 'true' : 'false');
 } catch {
 // ignore
 }
 },
 (err) => {
 console.warn('NEXUS gomb állapot lekérdezési hiba:', err?.code || err?.message);
 }
 );
 return () => unsubNexus();
 }, []);

 const handleToggleNexusButton = async () => {
 if (!isAdmin || isTogglingNexusButton) return;
 const nextVisible = !isNexusButtonVisible;
 setIsTogglingNexusButton(true);
 try {
 await setDoc(
 doc(db, 'appConfig', 'nexusButton'),
 {
 enabled: nextVisible,
 updatedAt: serverTimestamp(),
 updatedAtMs: Date.now(),
 updatedBy: user?.email || CREATOR_EMAIL
 },
 { merge: true }
 );
 showToast(
 nextVisible
 ? 'NEXUS órarendtervező gomb BEKAPCSOLVA minden felhasználó számára.'
 : 'NEXUS órarendtervező gomb ELREJTVE minden felhasználó elől.'
 );
 } catch (err) {
 alert('Hiba a NEXUS gomb állapotának váltásakor: ' + err.message);
 } finally {
 setIsTogglingNexusButton(false);
 }
 };

 const [adminSemesterConfig, setAdminSemesterConfig] = useState(null);

 useEffect(() => {
 const ADMIN_SEM_CACHE_KEY = 'bge_admin_semester_cfg_v1';
 const cached = readLocalCacheAny(ADMIN_SEM_CACHE_KEY, 12 * 60 * 60 * 1000);
 if (cached && typeof cached === 'object') {
 setAdminSemesterConfig(cached);
 }
 getDoc(doc(db, 'appConfig', 'adminSemester'))
 .then((snap) => {
 if (snap.exists()) {
 const cfg = snap.data() || null;
 setAdminSemesterConfig(cfg);
 if (cfg) writeLocalCache(ADMIN_SEM_CACHE_KEY, cfg);
 }
 })
 .catch(() => {
 // fallback to cohort calculation
 });
 }, []);

 useEffect(() => {
 if (!maintenanceLoaded) return;
 if (isMaintenanceMode && !isAdmin) {
 setWasInMaintenanceScreen(true);
 setShowMaintenanceFinishedRefresh(false);
 } else if (!isMaintenanceMode && wasInMaintenanceScreen) {
 setShowMaintenanceFinishedRefresh(true);
 }
 }, [isMaintenanceMode, maintenanceLoaded, isAdmin, wasInMaintenanceScreen]);

 const handleToggleMaintenanceMode = async () => {
 if (!isAdmin || isTogglingMaintenance) return;
 const nextEnabled = !isMaintenanceMode;
 setIsTogglingMaintenance(true);
 try {
 await setDoc(
 doc(db, 'appConfig', 'maintenance'),
 {
 enabled: nextEnabled,
 updatedAt: serverTimestamp(),
 updatedAtMs: Date.now(),
 updatedBy: user?.email || CREATOR_EMAIL
 },
 { merge: true }
 );
 showToast(
 nextEnabled
 ? 'Maintenance mód BEKAPCSOLVA! Csak te (admin) férsz hozzá az oldalhoz.'
 : 'Maintenance mód KIKAPCSOLVA! A felhasználóknál megjelent a frissítés gomb.'
 );
 } catch (err) {
 alert('Hiba a Maintenance mód váltásakor: ' + err.message);
 } finally {
 setIsTogglingMaintenance(false);
 }
 };


 const MAX_ACTIVE_COUNTDOWNS = 5;
 const [countdownsList, setCountdownsList] = useState([]);
 const [expandedCountdownIds, setExpandedCountdownIds] = useState(() => {
 try {
 const raw = localStorage.getItem('bge_countdown_expanded_v1');
 if (!raw) return {};
 const parsed = JSON.parse(raw);
 return parsed && typeof parsed === 'object' ? parsed : {};
 } catch {
 return {};
 }
 });
 const [isCountdownModalOpen, setIsCountdownModalOpen] = useState(false);
 const [countdownModalView, setCountdownModalView] = useState('list');
 const [editingCountdownId, setEditingCountdownId] = useState(null);
 const [countdownTitleDraft, setCountdownTitleDraft] = useState('');
 const [countdownNotesDraft, setCountdownNotesDraft] = useState('');
 const [countdownDateDraft, setCountdownDateDraft] = useState('');
 const [countdownTimeDraft, setCountdownTimeDraft] = useState('');
 const [countdownStartDateDraft, setCountdownStartDateDraft] = useState('');
 const [countdownStartTimeDraft, setCountdownStartTimeDraft] = useState('');
 const [countdownModeDraft, setCountdownModeDraft] = useState('until');
 const [countdownAudienceDraft, setCountdownAudienceDraft] = useState('all');
 const [countdownNotifyDraft, setCountdownNotifyDraft] = useState({
  before1d: true,
  before1h: true,
  before15m: true,
  atEvent: true
 });
 const [isSavingCountdown, setIsSavingCountdown] = useState(false);
 const [acknowledgingCountdownId, setAcknowledgingCountdownId] = useState(null);

 useEffect(() => {
 const countdownDocRef = doc(db, 'appConfig', 'countdown');
 const unsubCountdown = onSnapshot(
 countdownDocRef,
 (snap) => {
 if (!snap.exists()) {
 setCountdownsList([]);
 return;
 }
 const data = snap.data() || {};
 if (Array.isArray(data.items)) {
 setCountdownsList(data.items.filter(Boolean));
 } else if (data.active === true && !data.acknowledgedByAdmin && typeof data.targetAtMs === 'number') {
 // Backward compatibility with single legacy countdown doc
 setCountdownsList([data]);
 } else {
 setCountdownsList([]);
 }
 },
 (err) => {
 console.warn('Visszaszámlálók lekérdezési hiba:', err?.code || err?.message);
 }
 );
 return () => unsubCountdown();
 }, []);

 const isCountdownItemCollapsed = (cId) => {
 if (!cId) return true;
 return !Boolean(expandedCountdownIds[cId]);
 };

 const toggleCountdownCollapsed = (cId) => {
 if (!cId) return;
 setExpandedCountdownIds(prev => {
 const next = { ...prev, [cId]: !Boolean(prev[cId]) };
 try {
 localStorage.setItem('bge_countdown_expanded_v1', JSON.stringify(next));
 } catch {
 // ignore
 }
 return next;
 });
 };

 const inAppBrowser = useMemo(() => detectInAppBrowser(), []);
 const [linkCopied, setLinkCopied] = useState(false);

 const mobilePlatform = useMemo(() => detectMobilePlatform(), []);
 const [isAppInstalled, setIsAppInstalled] = useState(() => checkIsInstalledPwa());
 const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
 const [isInstallGuideOpen, setIsInstallGuideOpen] = useState(false);
 const [isInstallMiniPopupVisible, setIsInstallMiniPopupVisible] = useState(false);
 const [isInstallMiniDismissedSession, setIsInstallMiniDismissedSession] = useState(false);

 useEffect(() => {
 if (typeof window === 'undefined') return;

 if (checkIsInstalledPwa()) {
 try {
 localStorage.setItem('bge_pwa_installed', 'true');
 } catch {
 // ignore
 }
 setIsAppInstalled(true);
 setIsInstallMiniPopupVisible(false);
 }

 const handleBeforeInstallPrompt = (e) => {
 e.preventDefault();
 setDeferredInstallPrompt(e);
 };

 const handleAppInstalled = () => {
 try {
 localStorage.setItem('bge_pwa_installed', 'true');
 } catch {
 // ignore
 }
 setIsAppInstalled(true);
 setDeferredInstallPrompt(null);
 setIsInstallMiniPopupVisible(false);
 setIsInstallGuideOpen(false);
 showToast('BGE Progress sikeresen telepítve parancsikonként!');
 };

 const standaloneMql = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
 const handleDisplayModeChange = (e) => {
 if (e.matches) {
 try {
 localStorage.setItem('bge_pwa_installed', 'true');
 } catch {
 // ignore
 }
 setIsAppInstalled(true);
 setIsInstallMiniPopupVisible(false);
 }
 };

 window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
 window.addEventListener('appinstalled', handleAppInstalled);
 if (standaloneMql && standaloneMql.addEventListener) {
 standaloneMql.addEventListener('change', handleDisplayModeChange);
 }

 return () => {
 window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
 window.removeEventListener('appinstalled', handleAppInstalled);
 if (standaloneMql && standaloneMql.removeEventListener) {
 standaloneMql.removeEventListener('change', handleDisplayModeChange);
 }
 };
 }, []);

 const canShowMobileInstall = Boolean(mobilePlatform.isMobile && !isAppInstalled);

 useEffect(() => {
 if (!user || !canShowMobileInstall || isInstallMiniDismissedSession) {
 setIsInstallMiniPopupVisible(false);
 return;
 }
 const timer = setTimeout(() => {
 setIsInstallMiniPopupVisible(true);
 }, 1800);
 return () => clearTimeout(timer);
 }, [user, canShowMobileInstall, isInstallMiniDismissedSession]);

 const handleTriggerMobileInstall = async () => {
 setIsInstallMiniPopupVisible(false);
 if (deferredInstallPrompt) {
 try {
 deferredInstallPrompt.prompt();
 const choiceResult = await deferredInstallPrompt.userChoice;
 if (choiceResult?.outcome === 'accepted') {
 try {
 localStorage.setItem('bge_pwa_installed', 'true');
 } catch {
 // ignore
 }
 setIsAppInstalled(true);
 setDeferredInstallPrompt(null);
 showToast('Alkalmazás telepítve a főképernyőre!');
 return;
 }
 } catch {
 // fallback to guide modal
 }
 }
 setIsInstallGuideOpen(true);
 };

 const handleConfirmManualShortcutAdded = () => {
 try {
 localStorage.setItem('bge_pwa_installed', 'true');
 } catch {
 // ignore
 }
 setIsAppInstalled(true);
 setIsInstallGuideOpen(false);
 setIsInstallMiniPopupVisible(false);
 showToast('Parancsikon mentve! A letöltés gomb és az emlékeztető elrejtve.');
 };

 const [activeView, setActiveView] = useState('home');
 const [calendarWeekStartIso, setCalendarWeekStartIso] = useState(() => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
 });
 const [calendarTypeFilter, setCalendarTypeFilter] = useState('all');
 const [mobileCalendarDayIso, setMobileCalendarDayIso] = useState(() => getTodayIsoLocal());
 const calendarSwipeStartXRef = useRef(null);
 const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));

 useEffect(() => {
  if (typeof window === 'undefined') return;
  const goOffline = () => setIsOffline(true);
  const goOnline = () => {
   setIsOffline(false);
   showToast('Újra online vagy — a helyi módosításaid szinkronizálva!');
  };
  window.addEventListener('offline', goOffline);
  window.addEventListener('online', goOnline);
  return () => {
   window.removeEventListener('offline', goOffline);
   window.removeEventListener('online', goOnline);
  };
 }, []);
 const [todayActionTab, setTodayActionTab] = useState('today');
 const [isCalendarSyncModalOpen, setIsCalendarSyncModalOpen] = useState(false);
 const [calendarSyncPlatform, setCalendarSyncPlatform] = useState(() => (mobilePlatform.isIOS ? 'ios' : 'google'));
 const [calendarSyncSelectedTypes, setCalendarSyncSelectedTypes] = useState(() => {
  try {
   const raw = localStorage.getItem(CALENDAR_SYNC_PREFS_STORAGE_KEY);
   if (raw) {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.selectedTypes && typeof parsed.selectedTypes === 'object') {
     return { ...DEFAULT_CALENDAR_SYNC_TYPES, ...parsed.selectedTypes };
    }
   }
  } catch {
   // ignore
  }
  return { ...DEFAULT_CALENDAR_SYNC_TYPES };
 });
 const [calendarSyncScope, setCalendarSyncScope] = useState(() => {
  try {
   const raw = localStorage.getItem(CALENDAR_SYNC_PREFS_STORAGE_KEY);
   if (raw) {
    const parsed = JSON.parse(raw);
    if (parsed?.scope === 'semester' || parsed?.scope === 'upcoming' || parsed?.scope === 'week') {
     return parsed.scope;
    }
   }
  } catch {
   // ignore
  }
  return 'semester';
 });
 const [calendarSyncDurationMins, setCalendarSyncDurationMins] = useState(() => {
  try {
   const raw = localStorage.getItem(CALENDAR_SYNC_PREFS_STORAGE_KEY);
   if (raw) {
    const parsed = JSON.parse(raw);
    const n = parseInt(parsed?.durationMinutes, 10);
    if (!isNaN(n) && n >= 15 && n <= 360) return n;
   }
  } catch {
   // ignore
  }
  return 90;
 });
 const [calendarSyncReminderMins, setCalendarSyncReminderMins] = useState(() => {
  try {
   const raw = localStorage.getItem(CALENDAR_SYNC_PREFS_STORAGE_KEY);
   if (raw) {
    const parsed = JSON.parse(raw);
    const n = parseInt(parsed?.reminderMinutes, 10);
    if (!isNaN(n) && n >= 0 && n <= 10080) return n;
   }
  } catch {
   // ignore
  }
  return 30;
 });
 const [showCalendarSyncPreviewList, setShowCalendarSyncPreviewList] = useState(false);
 const [viewSlideDir, setViewSlideDir] = useState('none'); // 'none' | 'left' | 'right'
 const [subjects, setSubjects] = useState([]);
 const [savedSemesterDocs, setSavedSemesterDocs] = useState([]);
 const [templates, setTemplates] = useState(() => readLocalCache(TEMPLATES_CACHE_KEY, TEMPLATES_CACHE_TTL_MS) || []);
 const [isRefreshingTemplates, setIsRefreshingTemplates] = useState(false);
 const [selectedSemester, setSelectedSemester] = useState(() => getCurrentSemesterCode());

 const [isGazdinfoOnboardingOpen, setIsGazdinfoOnboardingOpen] = useState(false);
 const [isApplyingGazdinfoSetup, setIsApplyingGazdinfoSetup] = useState(false);

 const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);

 const [isTutorialOpen, setIsTutorialOpen] = useState(false);
 const [tutorialStep, setTutorialStep] = useState(0);

 const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
 const [feedbackCategory, setFeedbackCategory] = useState('Új funkció ötlet');
 const [feedbackMessage, setFeedbackMessage] = useState('');
 const [feedbackEmailCopied, setFeedbackEmailCopied] = useState(false);
 const [feedbackMailTriggered, setFeedbackMailTriggered] = useState(false);

 const [firestoreReleases, setFirestoreReleases] = useState(() => readLocalCache(RELEASES_CACHE_KEY, RELEASES_CACHE_TTL_MS) || []);
 const [isChangelogOpen, setIsChangelogOpen] = useState(false);

 const [noticeboardItems, setNoticeboardItems] = useState(() => readLocalCache(NOTICEBOARD_CACHE_KEY, NOTICEBOARD_CACHE_TTL_MS) || []);
 const [adminUsersActivity, setAdminUsersActivity] = useState([]);
 const [isNoticeboardOpen, setIsNoticeboardOpen] = useState(false);
 const [activeNoticePopup, setActiveNoticePopup] = useState(null);
 const [seenNoticeIds, setSeenNoticeIds] = useState(() => {
 try {
 const raw = localStorage.getItem(SEEN_NOTICES_STORAGE_KEY);
 return raw ? JSON.parse(raw) : [];
 } catch {
 return [];
 }
 });
 const [isAddingNotice, setIsAddingNotice] = useState(false);
 const [newNoticeTitle, setNewNoticeTitle] = useState('');
 const [newNoticeBody, setNewNoticeBody] = useState('');
 const [newNoticeAudience, setNewNoticeAudience] = useState('all');
 const [isSavingNotice, setIsSavingNotice] = useState(false);
 const [noticeDraftData, setNoticeDraftData] = useState(() => {
  try {
   const raw = localStorage.getItem('bge_noticeboard_draft_v1');
   if (!raw) return null;
   const parsed = JSON.parse(raw);
   if (parsed && (String(parsed.title || '').trim() || String(parsed.message || '').trim())) {
    return {
     title: String(parsed.title || ''),
     message: String(parsed.message || ''),
     audience: parsed.audience === 'gazdinfo' ? 'gazdinfo' : 'all',
     savedAt: parsed.savedAt || ''
    };
   }
  } catch {
   // ignore
  }
  return null;
 });
 const [isNoticeUnsavedWarningOpen, setIsNoticeUnsavedWarningOpen] = useState(false);
 const [pendingNoticeCloseAction, setPendingNoticeCloseAction] = useState(null);
 const noticeEditorInitialRef = useRef({ title: '', message: '', audience: 'all' });

 const hasUnsavedNoticeChanges = useMemo(() => {
  if (!isNoticeboardOpen || !isAddingNotice) return false;
  const init = noticeEditorInitialRef.current || { title: '', message: '', audience: 'all' };
  return (
   (newNoticeTitle || '') !== (init.title || '') ||
   (newNoticeBody || '') !== (init.message || '') ||
   (newNoticeAudience || 'all') !== (init.audience || 'all')
  );
 }, [isNoticeboardOpen, isAddingNotice, newNoticeTitle, newNoticeBody, newNoticeAudience]);

 const saveNoticeDraftInternal = useCallback((titleVal, bodyVal, audienceVal) => {
  const t = String(titleVal ?? newNoticeTitle);
  const m = String(bodyVal ?? newNoticeBody);
  const aud = (audienceVal ?? newNoticeAudience) === 'gazdinfo' ? 'gazdinfo' : 'all';
  if (!t.trim() && !m.trim()) {
   setNoticeDraftData(null);
   try {
    localStorage.removeItem('bge_noticeboard_draft_v1');
   } catch {
    // ignore
   }
   if (user) {
    setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { noticeDraft: null }, { merge: true }).catch(() => {});
   }
   return false;
  }
  const savedAtStr = getCurrentTimeHHMM();
  const payload = { title: t, message: m, audience: aud, savedAt: savedAtStr };
  setNoticeDraftData(payload);
  noticeEditorInitialRef.current = { title: t, message: m, audience: aud };
  try {
   localStorage.setItem('bge_noticeboard_draft_v1', JSON.stringify(payload));
  } catch {
   // ignore
  }
  if (user) {
   setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { noticeDraft: payload }, { merge: true }).catch(() => {});
  }
  return true;
 }, [newNoticeTitle, newNoticeBody, newNoticeAudience, user]);

 const clearNoticeDraftStorage = useCallback(() => {
  setNoticeDraftData(null);
  try {
   localStorage.removeItem('bge_noticeboard_draft_v1');
  } catch {
   // ignore
  }
  if (user) {
   setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { noticeDraft: null }, { merge: true }).catch(() => {});
  }
 }, [user]);

 const executeNoticeCloseAction = useCallback((action) => {
  setIsNoticeUnsavedWarningOpen(false);
  setPendingNoticeCloseAction(null);
  if (action === 'close_board') {
   setIsNoticeboardOpen(false);
   setIsAddingNotice(false);
  } else if (action === 'cancel_editor') {
   setIsAddingNotice(false);
   setNewNoticeTitle('');
   setNewNoticeBody('');
   setNewNoticeAudience('all');
  } else if (action === 'load_draft') {
   if (noticeDraftData) {
    setNewNoticeTitle(noticeDraftData.title || '');
    setNewNoticeBody(noticeDraftData.message || '');
    setNewNoticeAudience(noticeDraftData.audience === 'gazdinfo' ? 'gazdinfo' : 'all');
    noticeEditorInitialRef.current = {
     title: noticeDraftData.title || '',
     message: noticeDraftData.message || '',
     audience: noticeDraftData.audience === 'gazdinfo' ? 'gazdinfo' : 'all'
    };
    setIsAddingNotice(true);
   }
  }
 }, [noticeDraftData]);

 const requestNoticeCloseOrAction = useCallback((action) => {
  if (hasUnsavedNoticeChanges) {
   setPendingNoticeCloseAction(action);
   setIsNoticeUnsavedWarningOpen(true);
   return;
  }
  executeNoticeCloseAction(action);
 }, [hasUnsavedNoticeChanges, executeNoticeCloseAction]);
 const [isAddingRelease, setIsAddingRelease] = useState(false);
 const [newReleaseVersion, setNewReleaseVersion] = useState('');
 const [newReleaseDate, setNewReleaseDate] = useState(() => getTodayFormattedHu());
 const [newReleaseTime, setNewReleaseTime] = useState(() => getCurrentTimeHHMM());
 const [newReleaseChangesText, setNewReleaseChangesText] = useState('');
 const [isSavingRelease, setIsSavingRelease] = useState(false);

 const [isSim, setIsSim] = useState(false);
 const [simScores, setSimScores] = useState({});
 const [simManualGrades, setSimManualGrades] = useState({});

 const [isAvgCalcOpen, setIsAvgCalcOpen] = useState(false);
 const [isSemesterStatsOpen, setIsSemesterStatsOpen] = useState(false);
 const [isSemesterCompletedModalOpen, setIsSemesterCompletedModalOpen] = useState(false);
 const lastCelebratedSemVisitRef = useRef(null);
 const [avgCalcGrades, setAvgCalcGrades] = useState({});

 const [isCollectorMenuOpen, setIsCollectorMenuOpen] = useState(false);
 const [isCollectorClosing, setIsCollectorClosing] = useState(false);
 const collectorCloseTimerRef = useRef(null);

 const toggleCollectorMenu = () => {
 if (collectorCloseTimerRef.current) {
 clearTimeout(collectorCloseTimerRef.current);
 collectorCloseTimerRef.current = null;
 }
 if (isCollectorMenuOpen) {
 if (reduceAnimations) {
 setIsCollectorMenuOpen(false);
 setIsCollectorClosing(false);
 return;
 }
 setIsCollectorClosing(true);
 collectorCloseTimerRef.current = setTimeout(() => {
 setIsCollectorMenuOpen(false);
 setIsCollectorClosing(false);
 collectorCloseTimerRef.current = null;
 }, 205);
 } else {
 setIsCollectorClosing(false);
 setIsCollectorMenuOpen(true);
 }
 };

 const closeCollectorMenuAnimated = (afterClose = null) => {
 if (!isCollectorMenuOpen && !isCollectorClosing) {
 if (afterClose) afterClose();
 return;
 }
 if (collectorCloseTimerRef.current) {
 clearTimeout(collectorCloseTimerRef.current);
 collectorCloseTimerRef.current = null;
 }
 if (reduceAnimations) {
 setIsCollectorMenuOpen(false);
 setIsCollectorClosing(false);
 if (afterClose) afterClose();
 return;
 }
 setIsCollectorClosing(true);
 collectorCloseTimerRef.current = setTimeout(() => {
 setIsCollectorMenuOpen(false);
 setIsCollectorClosing(false);
 collectorCloseTimerRef.current = null;
 if (afterClose) afterClose();
 }, 205);
 };

 useEffect(() => {
 return () => {
 if (collectorCloseTimerRef.current) {
 clearTimeout(collectorCloseTimerRef.current);
 }
 };
 }, []);
 const [isAttendanceDashboardExpanded, setIsAttendanceDashboardExpanded] = useState(false);

 const [activeSubjectId, setActiveSubjectId] = useState(null);
 const [detailTab, setDetailTab] = useState('points');
 const [attendanceSubTab, setAttendanceSubTab] = useState('practice');
 const [dismissedAutoFillSigs, setDismissedAutoFillSigs] = useState({});
 const detailModalBodyRef = useRef(null);

 useEffect(() => {
 if (detailModalBodyRef.current) {
 detailModalBodyRef.current.scrollTop = 0;
 }
 }, [detailTab, attendanceSubTab, activeSubjectId]);

 useEffect(() => {
 if (!isCollectorMenuOpen) return;
 const handleOutsideCollectorClick = (event) => {
 if (
 event.target &&
 typeof event.target.closest === 'function' &&
 event.target.closest('[data-collector-menu="true"]')
 ) {
 return;
 }
 closeCollectorMenuAnimated();
 };
 document.addEventListener('mousedown', handleOutsideCollectorClick);
 document.addEventListener('touchstart', handleOutsideCollectorClick);
 return () => {
 document.removeEventListener('mousedown', handleOutsideCollectorClick);
 document.removeEventListener('touchstart', handleOutsideCollectorClick);
 };
 }, [isCollectorMenuOpen]);
 const [editingSubject, setEditingSubject] = useState(null);
 const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
 const [selectedSubjectMajorId, setSelectedSubjectMajorId] = useState(null);
 const [subjectModalMode, setSubjectModalMode] = useState('choice');
 const [subjectWizardStep, setSubjectWizardStep] = useState(1);
 const [templateSemesterScope, setTemplateSemesterScope] = useState('current');
 const [templateSearch, setTemplateSearch] = useState('');
 const [addedTemplateIds, setAddedTemplateIds] = useState({});
 const [templateToast, setTemplateToast] = useState('');

 const [isHomePlusMenuOpen, setIsHomePlusMenuOpen] = useState(false);
 const [isHomePlusMenuClosing, setIsHomePlusMenuClosing] = useState(false);
 const homePlusCloseTimerRef = useRef(null);

 const toggleHomePlusMenu = () => {
 if (homePlusCloseTimerRef.current) {
 clearTimeout(homePlusCloseTimerRef.current);
 homePlusCloseTimerRef.current = null;
 }
 if (isHomePlusMenuOpen) {
 if (reduceAnimations) {
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 return;
 }
 setIsHomePlusMenuClosing(true);
 homePlusCloseTimerRef.current = setTimeout(() => {
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 homePlusCloseTimerRef.current = null;
 }, 205);
 } else {
 setIsHomePlusMenuClosing(false);
 setIsHomePlusMenuOpen(true);
 }
 };

 const closeHomePlusMenuAnimated = (afterClose = null) => {
 if (!isHomePlusMenuOpen && !isHomePlusMenuClosing) {
 if (afterClose) afterClose();
 return;
 }
 if (homePlusCloseTimerRef.current) {
 clearTimeout(homePlusCloseTimerRef.current);
 homePlusCloseTimerRef.current = null;
 }
 if (reduceAnimations) {
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 if (afterClose) afterClose();
 return;
 }
 setIsHomePlusMenuClosing(true);
 homePlusCloseTimerRef.current = setTimeout(() => {
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 homePlusCloseTimerRef.current = null;
 if (afterClose) afterClose();
 }, 205);
 };

 useEffect(() => {
 return () => {
 if (homePlusCloseTimerRef.current) {
 clearTimeout(homePlusCloseTimerRef.current);
 }
 };
 }, []);
 const [isPastSemestersWizardOpen, setIsPastSemestersWizardOpen] = useState(false);
 const [isPastSemestersWizardMandatory, setIsPastSemestersWizardMandatory] = useState(false);
 const [isPastSemestersPromptOpen, setIsPastSemestersPromptOpen] = useState(false);
 const [hasCompletedPastSemestersOnboarding, setHasCompletedPastSemestersOnboarding] = useState(false);
 const [isSavingPastSemestersChoice, setIsSavingPastSemestersChoice] = useState(false);
 const [hasAnsweredPastSemestersThisSession, setHasAnsweredPastSemestersThisSession] = useState(false);
 const [wizardCurrentOrdinal, setWizardCurrentOrdinal] = useState(2);
 const [wizardStepIndex, setWizardStepIndex] = useState(0);
 const [wizardEntriesBySem, setWizardEntriesBySem] = useState({});
 const [isSavingPastSemesters, setIsSavingPastSemesters] = useState(false);

 const [excelImportTargetSemCode, setExcelImportTargetSemCode] = useState(null);
 const [excelImportError, setExcelImportError] = useState('');
 const [isParsingExcel, setIsParsingExcel] = useState(false);
 const neptunExcelInputRef = useRef(null);

 const [isTimetableImportModalOpen, setIsTimetableImportModalOpen] = useState(false);
 const [timetableImportStep, setTimetableImportStep] = useState('upload'); // 'upload' | 'review'
 const [timetableImportError, setTimetableImportError] = useState('');
 const [isParsingTimetableExcel, setIsParsingTimetableExcel] = useState(false);
 const [isSavingTimetableImport, setIsSavingTimetableImport] = useState(false);
 const [timetableImportPreview, setTimetableImportPreview] = useState(null);
 const [manualTimetableMap, setManualTimetableMap] = useState({});
 const timetableExcelInputRef = useRef(null);

 const [isSemesterModalOpen, setIsSemesterModalOpen] = useState(false);
 const [newSemesterStartYear, setNewSemesterStartYear] = useState(() => String(new Date().getFullYear()));
 const [newSemesterSeason, setNewSemesterSeason] = useState('osz');
 const [editingSemesterOldName, setEditingSemesterOldName] = useState(null);
 const [editSemesterStartYear, setEditSemesterStartYear] = useState('');
 const [editSemesterSeason, setEditSemesterSeason] = useState('osz');
 const [isUpdatingSemester, setIsUpdatingSemester] = useState(false);
 const [semesterToDelete, setSemesterToDelete] = useState(null);
 const [isDeletingSemester, setIsDeletingSemester] = useState(false);

 const [isJokerModalOpen, setIsJokerModalOpen] = useState(false);
 const [isJokerUnsavedWarningOpen, setIsJokerUnsavedWarningOpen] = useState(false);
 const jokerModalInitialRef = useRef(null);
 const [jokerSubjectId, setJokerSubjectId] = useState('');
 const [jokerAssessmentId, setJokerAssessmentId] = useState('');
 const [jokerDate, setJokerDate] = useState('');
 const [jokerTime, setJokerTime] = useState('');
 const [jokerNewScore, setJokerNewScore] = useState('');
 const [isSavingJoker, setIsSavingJoker] = useState(false);
 const [jokerPendingBySem, setJokerPendingBySem] = useState(() => {
 try {
 const raw = localStorage.getItem('bge_joker_pending_by_sem_v1');
 return raw ? JSON.parse(raw) : {};
 } catch {
 return {};
 }
 });
 const [jokerModalStep, setJokerModalStep] = useState('select'); // 'select' | 'score'

 const [itemModal, setItemModal] = useState(null);
 const [isItemUnsavedWarningOpen, setIsItemUnsavedWarningOpen] = useState(false);
 const itemModalInitialRef = useRef(null);
 const [bucketModal, setBucketModal] = useState(null);
 const [rewriteExamModal, setRewriteExamModal] = useState(null);
 const [isSavingRewriteExam, setIsSavingRewriteExam] = useState(false);

 const APPLIED_UPDATE_KEY_STORAGE = 'bge_applied_update_key_v1';
 const [isNewVersionAvailable, setIsNewVersionAvailable] = useState(false);
 const [availableUpdateVersion, setAvailableUpdateVersion] = useState(null);
 const [updateBannerDismissedAt, setUpdateBannerDismissedAt] = useState(0);
 const [isReloadingApp, setIsReloadingApp] = useState(false);
 const initialScriptSrcsRef = useRef(null);
 const initialKnownVersionRef = useRef(APP_RELEASES[0]?.version || null);
 const pendingUpdateKeyRef = useRef('');
 const lastVersionCheckAtRef = useRef(0);
 const isCheckingVersionRef = useRef(false);

 const compareAppVersions = (vA, vB) => {
 const parseParts = (v) => String(v || '')
 .trim()
 .replace(/^v/i, '')
 .split('.')
 .map(part => {
 const n = parseInt(part, 10);
 return isNaN(n) ? 0 : n;
 });
 const a = parseParts(vA);
 const b = parseParts(vB);
 const len = Math.max(a.length, b.length);
 for (let i = 0; i < len; i++) {
 const diff = (a[i] || 0) - (b[i] || 0);
 if (diff !== 0) return diff;
 }
 return 0;
 };

 const normalizeAppScriptSrc = (rawSrc) => {
 if (!rawSrc || typeof window === 'undefined') return '';
 try {
 const u = new URL(rawSrc, window.location.origin);
 if (u.origin !== window.location.origin) return '';
 return u.pathname;
 } catch {
 return '';
 }
 };

 const handleResetAndExitSimulator = () => {
 setSimScores({});
 setSimManualGrades({});
 setIsSim(false);
 showToast('Szimulátor visszaállítva a valós adatokra és kikapcsolva.');
 };

 useEffect(() => {
 if (typeof window === 'undefined' || typeof document === 'undefined') return;
 try {
 const curUrl = new URL(window.location.href);
 if (curUrl.searchParams.has('_bge_hard_reload')) {
 curUrl.searchParams.delete('_bge_hard_reload');
 window.history.replaceState(window.history.state, '', curUrl.pathname + curUrl.search + curUrl.hash);
 }
 } catch {
 // ignore
 }
 const captureCurrentScripts = () => {
 const srcs = Array.from(document.querySelectorAll('script[src]'))
 .map(s => normalizeAppScriptSrc(s.getAttribute('src')))
 .filter(Boolean);
 if (srcs.length > 0) {
 initialScriptSrcsRef.current = Array.from(new Set(srcs)).sort();
 }
 };
 captureCurrentScripts();
 const t1 = setTimeout(captureCurrentScripts, 1500);
 const t2 = setTimeout(captureCurrentScripts, 4500);
 return () => {
 clearTimeout(t1);
 clearTimeout(t2);
 };
 }, []);

 useEffect(() => {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 document.documentElement.scrollTop = 0;
 document.body.scrollTop = 0;
 }, [activeView, selectedSemester]);

 useEffect(() => {
 if (viewSlideDir === 'none') return;
 const timer = setTimeout(() => {
 setViewSlideDir('none');
 }, 340);
 return () => clearTimeout(timer);
 }, [viewSlideDir, activeView]);

 useEffect(() => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const detectWeakGpu = () => {
   try {
    if (window.matchMedia?.('(prefers-reduced-transparency: reduce)')?.matches) return true;
    const mem = Number(navigator.deviceMemory || 0);
    const cores = Number(navigator.hardwareConcurrency || 0);
    if ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 4)) return true;

    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
     const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
     const weakGpuRegex = /(mali-g5[0-9]|mali-g6[0-8]|mali-g3[0-9]|mali-t|mali-4|powervr|adreno\s*\(tm\)\s*[345]\d\d|adreno\s*\(tm\)\s*6[0123]\d|swiftshader|llvmpipe|software|angle\s*\(.*swiftshader)/i;
     if (weakGpuRegex.test(renderer)) return true;
    }
   } catch {
    return false;
   }
   return false;
  };
  document.documentElement.dataset.bgeLiteGpu = detectWeakGpu() ? 'true' : 'false';
 }, []);

 useEffect(() => {
 localStorage.setItem('bge_theme', themeMode);
 if (typeof document !== 'undefined') {
 document.documentElement.dataset.bgeTheme = themeMode;
 document.body.style.backgroundColor = themeMode === 'oled' ? '#000000' : themeMode === 'dark' ? '#0C0D10' : '#F7F6F2';
 }
 }, [themeMode]);

 useEffect(() => {
 localStorage.setItem('bge_palette', monochrome ? 'monochrome' : 'colorful');
 }, [monochrome]);

 useEffect(() => {
 localStorage.setItem('bge_card_view', simpleView ? 'simple' : 'detailed');
 }, [simpleView]);

 useEffect(() => {
 try {
 localStorage.setItem('bge_reduce_animations', reduceAnimations ? 'true' : 'false');
 } catch {
 // ignore
 }
 if (typeof document !== 'undefined') {
 document.documentElement.dataset.reduceAnimations = reduceAnimations ? 'true' : 'false';
 }
 }, [reduceAnimations]);

 const handleToggleReduceAnimations = (nextVal) => {
 const enabled = Boolean(nextVal);
 setReduceAnimations(enabled);
 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 { reduceAnimations: enabled },
 { merge: true }
 ).catch(() => {});
 }
 };

 useEffect(() => {
 localStorage.setItem('bge_subject_sort_mode', sortMode);
 }, [sortMode]);


 useEffect(() => {
 if (!isHomePlusMenuOpen) return;
 const handleOutsideClick = (event) => {
 if (
 event.target &&
 typeof event.target.closest === 'function' &&
 event.target.closest('[data-home-plus-menu="true"]')
 ) {
 return;
 }
 closeHomePlusMenuAnimated();
 };
 document.addEventListener('mousedown', handleOutsideClick);
 document.addEventListener('touchstart', handleOutsideClick);
 return () => {
 document.removeEventListener('mousedown', handleOutsideClick);
 document.removeEventListener('touchstart', handleOutsideClick);
 };
 }, [isHomePlusMenuOpen]);

 useEffect(() => {
 if (!isSortMenuOpen) return;
 const handleOutsideClick = (event) => {
 if (
 event.target &&
 typeof event.target.closest === 'function' &&
 event.target.closest('[data-sort-menu="true"]')
 ) {
 return;
 }
 setIsSortMenuOpen(false);
 };
 document.addEventListener('mousedown', handleOutsideClick);
 document.addEventListener('touchstart', handleOutsideClick);
 return () => {
 document.removeEventListener('mousedown', handleOutsideClick);
 document.removeEventListener('touchstart', handleOutsideClick);
 };
 }, [isSortMenuOpen]);

 useEffect(() => {
 if (!openItemSortMenuKey) return;
 const handleOutsideItemSortClick = (event) => {
 if (
 event.target &&
 typeof event.target.closest === 'function' &&
 event.target.closest('[data-item-sort-menu="true"]')
 ) {
 return;
 }
 setOpenItemSortMenuKey(null);
 };
 document.addEventListener('mousedown', handleOutsideItemSortClick);
 document.addEventListener('touchstart', handleOutsideItemSortClick);
 return () => {
 document.removeEventListener('mousedown', handleOutsideItemSortClick);
 document.removeEventListener('touchstart', handleOutsideItemSortClick);
 };
 }, [openItemSortMenuKey]);

 useEffect(() => {
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 }, [activeSubjectId, detailTab]);

 useEffect(() => {
 if (!openItemSortMenuKey) return;
 const closeOnViewportChange = () => {
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 };
 const bodyEl = detailModalBodyRef.current;
 if (bodyEl) bodyEl.addEventListener('scroll', closeOnViewportChange, { passive: true });
 window.addEventListener('resize', closeOnViewportChange, { passive: true });
 return () => {
 if (bodyEl) bodyEl.removeEventListener('scroll', closeOnViewportChange);
 window.removeEventListener('resize', closeOnViewportChange);
 };
 }, [openItemSortMenuKey]);

 useEffect(() => {
 const unsub = onAuthStateChanged(auth, (currentUser) => {
 setUser(currentUser);
 setAuthLoading(false);
 });
 return () => unsub();
 }, []);

 useEffect(() => {
 if (!user) return;

 const userPresenceRef = doc(db, 'appUsers', user.uid);
 const HEARTBEAT_INTERVAL_MS = 45 * 1000;
 const MAX_USAGE_DELTA_MS = 60 * 1000;
 const OPEN_DEDUP_MS = 6 * 60 * 60 * 1000;
 const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

 let lastUsageTickMs = Date.now();
 let sessionIncremented = false;

 const parsedCreationMs = user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : NaN;
 const registeredAtMs = Number.isFinite(parsedCreationMs) ? parsedCreationMs : null;
 const currentAppVersion = APP_RELEASES[0]?.version || '';
 const isStandalonePwa =
  typeof window !== 'undefined' && (
   window.matchMedia?.('(display-mode: standalone)')?.matches ||
   window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
   window.matchMedia?.('(display-mode: minimal-ui)')?.matches ||
   window.navigator?.standalone === true
  );
 const isMobileUa =
  typeof navigator !== 'undefined' && (
   /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
 const currentPlatform = isStandalonePwa ? 'PWA' : isMobileUa ? 'Mobil' : 'Asztali';

 const updatePresence = (isOnline = true, isAppOpen = false, includeUsageDelta = false) => {
 const nowMs = Date.now();
 let deltaMs = 0;
 if (includeUsageDelta) {
  const rawDelta = nowMs - lastUsageTickMs;
  if (rawDelta > 1000) {
   deltaMs = Math.min(rawDelta, MAX_USAGE_DELTA_MS);
  }
  lastUsageTickMs = nowMs;
 } else if (isOnline) {
  lastUsageTickMs = nowMs;
 }

 const shouldCountSession = isAppOpen && !sessionIncremented;
 if (shouldCountSession) sessionIncremented = true;

 if (isAppOpen && nowMs - lastRecordedOpenMsRef.current >= OPEN_DEDUP_MS) {
  lastRecordedOpenMsRef.current = nowMs;
  const cutoffMs = nowMs - RETENTION_MS;
  openTimestampsRef.current = [
   ...openTimestampsRef.current.filter(ts => typeof ts === 'number' && ts >= cutoffMs),
   nowMs
  ];
 }
 const cachedMajorId = (() => {
 try {
 return localStorage.getItem(`bge_user_major_${user.uid}`) || '';
 } catch {
 return '';
 }
 })();
 const effectiveMajorId = userMajorId || cachedMajorId;
 const effectiveMajorObj = BGE_MAJORS.find(m => m.id === effectiveMajorId) || null;
 setDoc(
 userPresenceRef,
 {
 uid: user.uid,
 email: user.email || '',
 displayName: user.displayName || '',
 ...(effectiveMajorObj ? { majorId: effectiveMajorObj.id, majorLabel: effectiveMajorObj.label } : {}),
 ...(registeredAtMs ? { registeredAtMs } : {}),
 ...(currentAppVersion ? { appVersion: currentAppVersion } : {}),
 platform: currentPlatform,
 online: isOnline,
 lastSeenMs: nowMs,
 ...(deltaMs > 0 ? { totalUsageMs: increment(deltaMs) } : {}),
 ...(shouldCountSession ? { sessionCount: increment(1) } : {}),
 ...(isAppOpen ? { lastOpenMs: lastRecordedOpenMsRef.current, openTimestampsMs: arrayUnion(lastRecordedOpenMsRef.current) } : {}),
 lastSeen: serverTimestamp()
 },
 { merge: true }
 ).catch((err) => {
 console.warn('Jelenlét írási hiba:', err?.code || err?.message);
 });
 };

 updatePresence(true, true, false);

 const heartbeatTimer = setInterval(() => {
 if (document.visibilityState === 'visible') {
 updatePresence(true, false, true);
 }
 }, HEARTBEAT_INTERVAL_MS);

 const handleVisibility = () => {
 if (document.visibilityState === 'visible') {
 updatePresence(true, true, false);
 } else {
 updatePresence(false, false, true);
 }
 };

 const handleBeforeUnload = () => {
 updatePresence(false, false, true);
 };

 document.addEventListener('visibilitychange', handleVisibility);
 window.addEventListener('beforeunload', handleBeforeUnload);

 return () => {
 clearInterval(heartbeatTimer);
 document.removeEventListener('visibilitychange', handleVisibility);
 window.removeEventListener('beforeunload', handleBeforeUnload);
 updatePresence(false, false, true);
 };
 }, [user, userMajorId]);

 useEffect(() => {
 if (!user || !isStatsModalOpen) return;

 const cachedStats = readLocalCacheAny(STATS_CACHE_KEY, STATS_CACHE_TTL_MS);
 const hasFreshStatsCache = Boolean(
 cachedStats &&
 typeof cachedStats === 'object' &&
 typeof cachedStats.totalUsers === 'number'
 );
 if (hasFreshStatsCache) {
 setAppUsersStats(cachedStats);
 setStatsLoading(false);
 } else {
 setStatsLoading(true);
 }
 const ACTIVE_WINDOW_MS = 3 * 60 * 1000;
 const WEEKLY_REGULAR_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
 let cancelled = false;

 const legacyPrefsMajorMap = new Map();
 let latestAppUsersSnapshot = null;

 const recomputeStats = (snapshot) => {
 if (!snapshot || cancelled) return;
 const now = Date.now();
 const weeklyCutoffMs = now - WEEKLY_REGULAR_WINDOW_MS;
 const uniqueTotalIds = new Set();
 const uniqueRegularIds = new Set();
 const uniqueActiveIds = new Set();
 const userMajorMap = new Map(legacyPrefsMajorMap);
 const docsToBackfill = [];

 snapshot.forEach((docSnap) => {
 const data = docSnap.data() || {};
 const uidKey = String(data.uid || docSnap.id).trim();
 if (!uidKey) return;
 uniqueTotalIds.add(uidKey);

 if (typeof data.majorId === 'string' && BGE_MAJORS.some(m => m.id === data.majorId)) {
 userMajorMap.set(uidKey, data.majorId);
 } else if (legacyPrefsMajorMap.has(uidKey)) {
 const foundMajorId = legacyPrefsMajorMap.get(uidKey);
 const foundMajorObj = BGE_MAJORS.find(m => m.id === foundMajorId);
 if (foundMajorObj) {
 docsToBackfill.push({ uid: uidKey, majorObj: foundMajorObj });
 }
 }

 const lastSeenMs =
 typeof data.lastSeenMs === 'number'
 ? data.lastSeenMs
 : data.lastSeen?.toMillis
 ? data.lastSeen.toMillis()
 : 0;

 const lastOpenMs = typeof data.lastOpenMs === 'number' ? data.lastOpenMs : 0;
 const opensArr = Array.isArray(data.openTimestampsMs) ? data.openTimestampsMs : [];
 const hasWeeklyOpen =
  lastOpenMs >= weeklyCutoffMs ||
  opensArr.some(ts => typeof ts === 'number' && ts >= weeklyCutoffMs) ||
  lastSeenMs >= weeklyCutoffMs;

 if (hasWeeklyOpen) {
 uniqueRegularIds.add(uidKey);
 }

 if (data.online !== false && lastSeenMs > 0 && now - lastSeenMs <= ACTIVE_WINDOW_MS) {
 uniqueActiveIds.add(uidKey);
 }
 });

 uniqueTotalIds.add(user.uid);
 uniqueRegularIds.add(user.uid);
 uniqueActiveIds.add(user.uid);
 if (userMajorId && BGE_MAJORS.some(m => m.id === userMajorId)) {
 userMajorMap.set(user.uid, userMajorId);
 }

 if (isAdmin && docsToBackfill.length > 0) {
 const batch = writeBatch(db);
 docsToBackfill.slice(0, 400).forEach(({ uid, majorObj }) => {
 batch.set(
 doc(db, 'appUsers', uid),
 {
 uid,
 majorId: majorObj.id,
 majorLabel: majorObj.label
 },
 { merge: true }
 );
 });
 batch.commit().catch(() => {});
 }

 const majorCounts = {};
 BGE_MAJORS.forEach(m => {
 majorCounts[m.id] = 0;
 });
 let unknownMajorCount = 0;

 uniqueTotalIds.forEach((uidKey) => {
 const mId = userMajorMap.get(uidKey);
 if (mId && Object.prototype.hasOwnProperty.call(majorCounts, mId)) {
 majorCounts[mId] += 1;
 } else {
 unknownMajorCount += 1;
 }
 });

 const nextStatsPayload = {
 totalUsers: uniqueTotalIds.size,
 regularUsers: uniqueRegularIds.size,
 activeUsers: uniqueActiveIds.size,
 majorCounts,
 unknownMajorCount
 };
 setAppUsersStats(nextStatsPayload);
 writeLocalCache(STATS_CACHE_KEY, nextStatsPayload);
 setStatsLoading(false);
 };

 // Read previously saved majors from users/{uid}/settings/preferences (and root users collection if any)
 (async () => {
 if (hasFreshStatsCache) return;
 try {
 const settingsGroupSnap = await getDocs(collectionGroup(db, 'settings'));
 settingsGroupSnap.forEach((prefSnap) => {
 if (prefSnap.id !== 'preferences') return;
 const pData = prefSnap.data() || {};
 const parentUid = prefSnap.ref?.parent?.parent?.id;
 if (parentUid && typeof pData.majorId === 'string' && BGE_MAJORS.some(m => m.id === pData.majorId)) {
 legacyPrefsMajorMap.set(parentUid, pData.majorId);
 } else if (parentUid && typeof pData.isGazdinfo === 'boolean') {
 if (pData.isGazdinfo === true) {
 legacyPrefsMajorMap.set(parentUid, 'gazdasaginformatikus');
 }
 }
 });
 } catch {
 // Fallback if collectionGroup rule is restricted: check individual appUsers docs
 try {
 if (latestAppUsersSnapshot) {
 const uidList = [];
 latestAppUsersSnapshot.forEach(d => {
 const u = String(d.data()?.uid || d.id).trim();
 if (u) uidList.push(u);
 });
 await Promise.all(
 uidList.map(async (uidKey) => {
 try {
 const prefSnap = await getDocs(collection(db, 'users', uidKey, 'settings'));
 prefSnap.forEach(ps => {
 if (ps.id !== 'preferences') return;
 const pData = ps.data() || {};
 if (typeof pData.majorId === 'string' && BGE_MAJORS.some(m => m.id === pData.majorId)) {
 legacyPrefsMajorMap.set(uidKey, pData.majorId);
 }
 });
 } catch {
 // ignore
 }
 })
 );
 }
 } catch {
 // ignore
 }
 }

 if (!cancelled && latestAppUsersSnapshot) {
 recomputeStats(latestAppUsersSnapshot);
 }
 })();

 const unsubAppUsers = onSnapshot(
 collection(db, 'appUsers'),
 (snapshot) => {
 latestAppUsersSnapshot = snapshot;
 recomputeStats(snapshot);
 },
 (err) => {
 console.error('App statisztika lekérdezési hiba:', err);
 setAppUsersStats(prev => ({
 totalUsers: Math.max(1, prev.totalUsers),
 regularUsers: Math.max(1, prev.regularUsers || 0),
 activeUsers: Math.max(1, prev.activeUsers),
 majorCounts: prev.majorCounts || {},
 unknownMajorCount: prev.unknownMajorCount || 0
 }));
 setStatsLoading(false);
 }
 );

 return () => {
 cancelled = true;
 unsubAppUsers();
 };
 }, [user, isStatsModalOpen, userMajorId, isAdmin]);

 const fetchTemplates = async (forceRefresh = false) => {
 if (!forceRefresh) {
 const cached = readLocalCache(TEMPLATES_CACHE_KEY, TEMPLATES_CACHE_TTL_MS);
 if (cached) {
 setTemplates(cached);
 return cached;
 }
 }
 setIsRefreshingTemplates(true);
 try {
 const snapshot = await getDocs(collection(db, 'subjectTemplates'));
 const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
 list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
 setTemplates(list);
 writeLocalCache(TEMPLATES_CACHE_KEY, list);
 return list;
 } catch (err) {
 console.warn('Sablonok betöltési hiba:', err);
 return null;
 } finally {
 setIsRefreshingTemplates(false);
 }
 };

 const fetchReleases = async (forceRefresh = false) => {
 if (!forceRefresh) {
 const cached = readLocalCache(RELEASES_CACHE_KEY, RELEASES_CACHE_TTL_MS);
 if (cached) {
 setFirestoreReleases(cached);
 return;
 }
 }
 try {
 const snapshot = await getDocs(collection(db, 'appReleases'));
 const list = snapshot.docs.map(d => ({ id: d.id, ...d.data(), isFirestore: true }));
 list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
 setFirestoreReleases(list);
 writeLocalCache(RELEASES_CACHE_KEY, list);
 } catch (err) {
 console.warn('Verziók betöltési hiba:', err);
 }
 };

 useEffect(() => {
 if (!user) {
 setNoticeboardItems([]);
 setActiveNoticePopup(null);
 return;
 }

 const unsubNotices = onSnapshot(
 collection(db, 'appNoticeboard'),
 (snapshot) => {
 const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
 list.sort((a, b) => {
 const msA = typeof a.createdAtMs === 'number' ? a.createdAtMs : Date.parse(a.createdAt || '') || 0;
 const msB = typeof b.createdAtMs === 'number' ? b.createdAtMs : Date.parse(b.createdAt || '') || 0;
 return msB - msA;
 });
 setNoticeboardItems(list);
 writeLocalCache(NOTICEBOARD_CACHE_KEY, list);
  // Trigger local/system push notification when a brand new notice arrives during an active session
  if (!initialNoticeIdsLoadedRef.current) {
   initialNoticeIdsLoadedRef.current = true;
   list.forEach(item => {
    if (item?.id) knownNoticeIdsRef.current.add(item.id);
   });
  } else {
   list.forEach(item => {
    if (!item?.id || knownNoticeIdsRef.current.has(item.id)) return;
    knownNoticeIdsRef.current.add(item.id);
    const audience = item.targetAudience || 'all';
    const userIsGazd = Boolean(
     BGE_MAJORS.find(m => m.id === userMajorId)?.isGazdinfo || userMajorId === 'gazdasaginformatikus'
    );
    const isRelevant = isAdmin || audience !== 'gazdinfo' || userIsGazd;
    const isSelfCreated = item.authorEmail && user?.email && item.authorEmail.toLowerCase() === user.email.toLowerCase();
    if (isRelevant && !isSelfCreated) {
     dispatchSystemNotification({
      tag: `bge_notice_${item.id}`,
      title: `📢 Új faliújság: ${item.title || 'Közérdekű információ'}`,
      body: String(item.message || '').slice(0, 180)
     });
    }
   });
  }
 },
 (err) => {
 console.warn('Faliújság betöltési hiba:', err);
 }
 );

 return () => {
  initialNoticeIdsLoadedRef.current = false;
  knownNoticeIdsRef.current = new Set();
  unsubNotices();
 };
 }, [user, userMajorId, isAdmin]);

 useEffect(() => {
 if (!user || !isAdmin) {
  setAdminUsersActivity([]);
  return;
 }
 const unsubUsers = onSnapshot(
  collection(db, 'appUsers'),
  (snap) => {
   const list = [];
   snap.forEach((docSnap) => {
    const d = docSnap.data() || {};
    const uid = String(d.uid || docSnap.id).trim();
    if (!uid) return;
    const seenMs = typeof d.lastSeenMs === 'number'
     ? d.lastSeenMs
     : d.lastSeen?.toMillis
      ? d.lastSeen.toMillis()
      : 0;
    const openMs = typeof d.lastOpenMs === 'number' ? d.lastOpenMs : 0;
    const activityMs = Math.max(seenMs, openMs);
    const majorId = typeof d.majorId === 'string' ? d.majorId : '';
    const isGazd = majorId === 'gazdasaginformatikus' || BGE_MAJORS.some(m => m.id === majorId && m.isGazdinfo);
    list.push({ uid, activityMs, isGazd });
   });
   setAdminUsersActivity(list);
  },
  () => {}
 );
 return () => unsubUsers();
 }, [user, isAdmin]);

 const dispatchSystemNotification = async ({ tag, title, body, url = '/' }) => {
  if (!notifEnabled) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const cleanTag = String(tag || '').trim();
  const contentSig = `${String(title || '').trim()}__${String(body || '').trim()}`;
  let sigHash = 2166136261;
  for (let i = 0; i < contentSig.length; i++) {
   sigHash ^= contentSig.charCodeAt(i);
   sigHash = Math.imul(sigHash, 16777619);
  }
  const sigHex = (sigHash >>> 0).toString(36);
  const effectiveTag = cleanTag || `bge_notif_${sigHex}`;
  const dedupKey = `${effectiveTag}__${sigHex}`;

  if (firedNotifTagsRef.current.has(dedupKey)) {
   return false;
  }

  let firedMap = {};
  try {
   const firedRaw = localStorage.getItem(FIRED_NOTIFS_STORAGE_KEY);
   firedMap = firedRaw ? (JSON.parse(firedRaw) || {}) : {};
   if (firedMap[dedupKey]) {
    firedNotifTagsRef.current.add(dedupKey);
    return false;
   }
  } catch {
   firedMap = {};
  }

  firedNotifTagsRef.current.add(dedupKey);

  const persistFiredTag = () => {
   try {
    firedMap[dedupKey] = Date.now();
    const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
    Object.keys(firedMap).forEach(k => {
     if (firedMap[k] < cutoff) delete firedMap[k];
    });
    localStorage.setItem(FIRED_NOTIFS_STORAGE_KEY, JSON.stringify(firedMap));
   } catch {
    // ignore storage quota errors
   }
  };

  const options = {
   body,
   icon: '/icon-512.png',
   badge: '/icon-512.png',
   tag: effectiveTag,
   renotify: true,
   data: { url }
  };

  try {
   if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && typeof reg.showNotification === 'function') {
     playNotificationChime();
     await reg.showNotification(title, options);
     persistFiredTag();
     return true;
    }
   }
   playNotificationChime();
   const n = new Notification(title, options);
   n.onclick = () => {
    window.focus();
    n.close();
   };
   persistFiredTag();
   return true;
  } catch (err) {
   console.warn('Értesítés megjelenítési hiba:', err);
   try {
    playNotificationChime();
    const nFallback = new Notification(title, options);
    nFallback.onclick = () => {
     window.focus();
     nFallback.close();
    };
    persistFiredTag();
    return true;
   } catch {
    firedNotifTagsRef.current.delete(dedupKey);
    return false;
   }
  }
 };

 const registerFcmPushTokenForUser = async (uid, overrideSettings = null) => {
  if (!uid || typeof window === 'undefined') return '';
  try {
   const supported = await isMessagingSupported();
   if (!supported) return '';
   if (!('serviceWorker' in navigator)) return '';

   let swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).catch(() => null)
    || await navigator.serviceWorker.getRegistration();
   if (!swReg) return '';

   // Megvárjuk, amíg a Service Worker ténylegesen aktív lesz (különben a getToken elhasalhat friss telepítésnél)
   if (!swReg.active) {
    const readyReg = await Promise.race([
     navigator.serviceWorker.ready,
     new Promise((resolve) => setTimeout(() => resolve(swReg), 4000))
    ]);
    if (readyReg) swReg = readyReg;
   }

   const messaging = getMessaging(auth.app);
   const tokenOptions = { serviceWorkerRegistration: swReg };
   if (FIREBASE_VAPID_KEY) {
    tokenOptions.vapidKey = FIREBASE_VAPID_KEY;
   }
   const token = await getToken(messaging, tokenOptions);
   if (token) {
    setFcmToken(token);
    const effectiveEnabled = overrideSettings?.enabled ?? notifEnabled;
    const effectiveUntimed = overrideSettings?.untimedReminderTime ?? untimedReminderTime;
    const effectiveLead = overrideSettings?.timedLeadMinutes ?? timedLeadMinutes;
    const effectiveMorning = overrideSettings?.morningExamReminderTime ?? morningExamReminderTime;
    const cachedMajorId = (() => {
     try {
      return localStorage.getItem(`bge_user_major_${uid}`) || '';
     } catch {
      return '';
     }
    })();
    const effectiveMajorId = userMajorId || cachedMajorId;
    const effectiveMajorObj = BGE_MAJORS.find(m => m.id === effectiveMajorId) || null;

    await setDoc(
     doc(db, 'users', uid, 'settings', 'preferences'),
     {
      notificationsEnabled: Boolean(effectiveEnabled),
      untimedReminderTime: effectiveUntimed,
      timedLeadMinutes: effectiveLead,
      morningExamReminderTime: effectiveMorning,
      fcmToken: token,
      fcmUpdatedAtMs: Date.now()
     },
     { merge: true }
    );

    await setDoc(
     doc(db, 'fcmTokens', `${uid}_${token.slice(0, 16)}`),
     {
      uid,
      token,
      enabled: Boolean(effectiveEnabled),
      majorId: effectiveMajorObj?.id || effectiveMajorId || '',
      untimedReminderTime: effectiveUntimed,
      timedLeadMinutes: effectiveLead,
      morningExamReminderTime: effectiveMorning,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp()
     },
     { merge: true }
    );
    return token;
   }
  } catch (err) {
   console.warn('FCM token lekérés (ha még nincs VAPID kulcs vagy SW beállítva, helyi push aktív marad):', err?.code || err?.message);
  }
  return '';
 };

 useEffect(() => {
  if (!user || !notifEnabled || notifPermissionState !== 'granted') return;
  let unsubOnMessage = null;

  registerFcmPushTokenForUser(user.uid, {
   enabled: notifEnabled,
   untimedReminderTime,
   timedLeadMinutes
  });

  (async () => {
   try {
    const supported = await isMessagingSupported();
    if (!supported) return;
    const messaging = getMessaging(auth.app);
    unsubOnMessage = onMessage(messaging, (payload) => {
     const title = payload?.notification?.title || payload?.data?.title || 'BGE Progress';
     const body = payload?.notification?.body || payload?.data?.body || '';
     const fallbackHash = `${title}__${body}`.replace(/\s+/g, '_').slice(0, 80);
     const tag = payload?.data?.tag || payload?.messageId || `fcm_${fallbackHash}`;
     dispatchSystemNotification({ tag, title, body });
    });
   } catch {
    // ignore
   }
  })();

  return () => {
   if (typeof unsubOnMessage === 'function') unsubOnMessage();
  };
 }, [user, notifEnabled, notifPermissionState, userMajorId]);

 const mustAcceptGdpr = Boolean(user && userDataLoaded && !hasAcceptedGdpr);
 const mustSelectMajor = Boolean(user && userDataLoaded && hasAcceptedGdpr && !userMajorId);

 const canShowNotifPrompt = Boolean(
 user &&
 userDataLoaded &&
 !mustAcceptGdpr &&
 !mustSelectMajor &&
 !isPastSemestersPromptOpen &&
 !isPastSemestersWizardMandatory &&
 notifPermissionState !== 'unsupported' &&
 !(notifEnabled && notifPermissionState === 'granted') &&
 !isNotifPromptDismissedSession
 );

 useEffect(() => {
 if (!canShowNotifPrompt) {
 setIsNotifPromptVisible(false);
 return;
 }
 const timer = setTimeout(() => {
 setIsNotifPromptVisible(true);
 }, 1400);
 return () => clearTimeout(timer);
 }, [canShowNotifPrompt]);

 const userMajorObj = useMemo(
 () => BGE_MAJORS.find(m => m.id === userMajorId) || null,
 [userMajorId]
 );

 const isUserGazdinfo = Boolean(userMajorObj?.isGazdinfo || userMajorId === 'gazdasaginformatikus');

 const dynamicGreeting = useMemo(() => {
 const hour = new Date().getHours();
 const fallbackName = (user?.displayName || '').trim().split(/\s+/)[0] || '';
 const preferredName = (userNickname || fallbackName).trim();

 let timeGreeting = 'Szia';
 let emoji = '👋';
 if (hour >= 5 && hour < 10) {
 timeGreeting = 'Jó reggelt';
 emoji = '☀️';
 } else if (hour >= 10 && hour < 18) {
 timeGreeting = 'Szia';
 emoji = '👋';
 } else if (hour >= 18 && hour < 22) {
 timeGreeting = 'Szép estét';
 emoji = '🌆';
 } else {
 timeGreeting = 'Jó éjt / Kitartást';
 emoji = '🌙';
 }

 const headline = preferredName ? `${timeGreeting}, ${preferredName}!` : `${timeGreeting}!`;
 const subline = userNickname
 ? 'Örülök, hogy újra itt vagy! Nézzük, hogyan állnak a féléveid.'
 : 'Tipp: Az alsó navigációs sáv Menü → Hallgatói profil pontja alatt saját becenevet is beállíthatsz magadnak!';

 return {
 headline,
 subline,
 emoji,
 hasNickname: Boolean(userNickname)
 };
 }, [userNickname, user?.displayName]);

 const visibleNoticeboardItems = useMemo(() => {
 return (noticeboardItems || []).filter(notice => {
 if (isAdmin) return true;
 const audience = notice.targetAudience || 'all';
 if (audience === 'gazdinfo') {
 return isUserGazdinfo;
 }
 return true;
 });
 }, [noticeboardItems, isAdmin, isUserGazdinfo]);

 useEffect(() => {
 if (!user || !userDataLoaded || mustAcceptGdpr || mustSelectMajor) return;
 if (isPastSemestersPromptOpen || isPastSemestersWizardMandatory || isGazdinfoOnboardingOpen || isWelcomeOpen || isTutorialOpen || isChangelogOpen) return;
 if (!visibleNoticeboardItems || visibleNoticeboardItems.length === 0) return;

 const latestNotice = visibleNoticeboardItems[0];
 if (latestNotice && latestNotice.id && !seenNoticeIds.includes(latestNotice.id)) {
 setActiveNoticePopup(latestNotice);
 }
 }, [
 user,
 userDataLoaded,
 mustAcceptGdpr,
 mustSelectMajor,
 isGazdinfoOnboardingOpen,
 isWelcomeOpen,
 isTutorialOpen,
 isChangelogOpen,
 visibleNoticeboardItems,
 seenNoticeIds
 ]);

 const recordNoticeReadInFirestore = (noticeIds) => {
 if (!user || !user.uid || !Array.isArray(noticeIds) || noticeIds.length === 0) return;
 const uniqueIds = Array.from(new Set(noticeIds.filter(Boolean)));
 setDoc(
  doc(db, 'appUsers', user.uid),
  {
   uid: user.uid,
   readNoticeIds: arrayUnion(...uniqueIds)
  },
  { merge: true }
 ).catch(() => {});
 uniqueIds.forEach((nId) => {
  setNoticeboardItems(prev => prev.map(item => {
   if (item.id !== nId) return item;
   const existing = Array.isArray(item.readByUids) ? item.readByUids : [];
   if (existing.includes(user.uid)) return item;
   return { ...item, readByUids: [...existing, user.uid] };
  }));
  updateDoc(doc(db, 'appNoticeboard', nId), {
   readByUids: arrayUnion(user.uid)
  }).catch(() => {});
 });
 };

 const activeSurvey = useMemo(
  () => (surveysList || []).find(s => s && s.active === true) || null,
  [surveysList]
 );

 useEffect(() => {
  if (!user) {
   setSurveysList([]);
   initialActiveSurveyIdsLoadedRef.current = false;
   knownActiveSurveyIdsRef.current = new Set();
   return;
  }
  const unsubSurveys = onSnapshot(
   collection(db, 'appSurveys'),
   (snap) => {
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    setSurveysList(list);

    if (!initialActiveSurveyIdsLoadedRef.current) {
     initialActiveSurveyIdsLoadedRef.current = true;
     list.forEach(item => {
      if (item?.id && item.active === true) knownActiveSurveyIdsRef.current.add(item.id);
     });
    } else {
     list.forEach(item => {
      if (!item?.id || item.active !== true || knownActiveSurveyIdsRef.current.has(item.id)) return;
      knownActiveSurveyIdsRef.current.add(item.id);
      const titleText = item.title ? `📋 Új kérdőív: ${item.title}` : '📋 Új kérdőív érkezett!';
      const bodyText = String(
       item.description ||
       'Osztályozd a BGE Progress alkalmazást 1–5 skálán és írd meg a véleményed!'
      ).slice(0, 180);
      dispatchSystemNotification({
       tag: `bge_survey_${item.id}`,
       title: titleText,
       body: bodyText
      });
     });
    }
   },
   (err) => {
    console.warn('Kérdőívek betöltési hiba:', err?.code || err?.message);
   }
  );
  return () => {
   initialActiveSurveyIdsLoadedRef.current = false;
   knownActiveSurveyIdsRef.current = new Set();
   unsubSurveys();
  };
 }, [user]);

 useEffect(() => {
  if (!user || !activeSurvey?.id) return;
  if (completedSurveyIds.includes(activeSurvey.id)) return;
  getDoc(doc(db, 'appSurveys', activeSurvey.id, 'responses', user.uid))
   .then((snap) => {
    if (snap.exists()) {
     setCompletedSurveyIds(prev => {
      if (prev.includes(activeSurvey.id)) return prev;
      const next = [...prev, activeSurvey.id];
      try { localStorage.setItem('bge_completed_surveys_v1', JSON.stringify(next)); } catch {}
      return next;
     });
    }
   })
   .catch(() => {});
 }, [user, activeSurvey?.id]);

 useEffect(() => {
  if (!user || !userDataLoaded || mustAcceptGdpr || mustSelectMajor) return;
  if (isPastSemestersPromptOpen || isPastSemestersWizardMandatory || isGazdinfoOnboardingOpen || isWelcomeOpen || isTutorialOpen || isChangelogOpen || activeNoticePopup) return;
  if (!activeSurvey?.id || surveyDismissedSession || surveyModalMode) return;
  if (completedSurveyIds.includes(activeSurvey.id)) return;
  const timer = setTimeout(() => {
   setSurveyModalMode('fill');
  }, 900);
  return () => clearTimeout(timer);
 }, [
  user,
  userDataLoaded,
  mustAcceptGdpr,
  mustSelectMajor,
  isPastSemestersPromptOpen,
  isPastSemestersWizardMandatory,
  isGazdinfoOnboardingOpen,
  isWelcomeOpen,
  isTutorialOpen,
  isChangelogOpen,
  activeNoticePopup,
  activeSurvey?.id,
  surveyDismissedSession,
  surveyModalMode,
  completedSurveyIds
 ]);

 const handleSurveySubmitted = (surveyId) => {
  if (!surveyId) return;
  setCompletedSurveyIds(prev => {
   if (prev.includes(surveyId)) return prev;
   const next = [...prev, surveyId];
   try { localStorage.setItem('bge_completed_surveys_v1', JSON.stringify(next)); } catch {}
   return next;
  });
 };

 const handleMarkNoticeAsRead = (noticeId) => {
 if (noticeId) {
 setSeenNoticeIds(prev => {
 if (prev.includes(noticeId)) return prev;
 const next = [...prev, noticeId];
 try {
 localStorage.setItem(SEEN_NOTICES_STORAGE_KEY, JSON.stringify(next));
 } catch {
 // ignore
 }
 return next;
 });
 recordNoticeReadInFirestore([noticeId]);
 }
 setActiveNoticePopup(null);
 };

 const handleSaveNewNotice = async (e) => {
 e.preventDefault();
 if (!isAdmin || isSavingNotice) return;
 const titleTrimmed = newNoticeTitle.trim();
 const bodyTrimmed = newNoticeBody.trim();
 if (!bodyTrimmed) return;

 setIsSavingNotice(true);
 try {
 const nowMs = Date.now();
 const noticeId = `notice_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
 const audience = newNoticeAudience === 'gazdinfo' ? 'gazdinfo' : 'all';
 const payload = {
 id: noticeId,
 title: titleTrimmed || 'Közérdekű információ',
 message: bodyTrimmed,
 targetAudience: audience,
 date: getTodayFormattedHu(),
 createdAt: new Date(nowMs).toISOString(),
 createdAtMs: nowMs,
 authorEmail: user?.email || CREATOR_EMAIL
 };

 await setDoc(doc(db, 'appNoticeboard', noticeId), payload);

 // Mark as seen for the admin who just published it so they don't get startled by their own popup immediately
 setSeenNoticeIds(prev => {
 const next = prev.includes(noticeId) ? prev : [...prev, noticeId];
 try {
 localStorage.setItem(SEEN_NOTICES_STORAGE_KEY, JSON.stringify(next));
 } catch {
 // ignore
 }
 return next;
 });

 setNewNoticeTitle('');
 setNewNoticeBody('');
 setNewNoticeAudience('all');
 noticeEditorInitialRef.current = { title: '', message: '', audience: 'all' };
 clearNoticeDraftStorage();
 setIsAddingNotice(false);
 showToast(
 audience === 'gazdinfo'
 ? 'Közlemény közzétéve a Gazdaságinformatikus hallgatóknak!'
 : 'Közlemény közzétéve minden felhasználónak!'
 );
 } catch (err) {
 alert('Hiba a közlemény közzétételekor: ' + err.message);
 } finally {
 setIsSavingNotice(false);
 }
 };

 const persistNotificationPrefs = async (nextEnabled, nextUntimedTime, nextLeadMins, nextMorningTime = morningExamReminderTime) => {
  const normTime = normalizeTimeHHMM(nextUntimedTime, DEFAULT_UNTIMED_REMINDER_TIME);
  const normLead = Math.min(240, Math.max(0, parseInt(nextLeadMins, 10) || 0));
  const normMorning = normalizeTimeHHMM(nextMorningTime, MORNING_EXAM_REMINDER_TIME);

  setNotifEnabled(Boolean(nextEnabled));
  setUntimedReminderTime(normTime);
  setTimedLeadMinutes(normLead);
  setMorningExamReminderTime(normMorning);

  try {
   localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify({
    enabled: Boolean(nextEnabled),
    untimedReminderTime: normTime,
    timedLeadMinutes: normLead,
    morningExamReminderTime: normMorning
   }));
  } catch {
   // ignore
  }

  if (user) {
   await setDoc(
    doc(db, 'users', user.uid, 'settings', 'preferences'),
    {
     notificationsEnabled: Boolean(nextEnabled),
     untimedReminderTime: normTime,
     timedLeadMinutes: normLead,
     morningExamReminderTime: normMorning,
     notifPrefsUpdatedAtMs: Date.now()
    },
    { merge: true }
   ).catch(() => {});

   if (fcmToken) {
    await setDoc(
     doc(db, 'fcmTokens', `${user.uid}_${fcmToken.slice(0, 16)}`),
     {
      uid: user.uid,
      token: fcmToken,
      enabled: Boolean(nextEnabled),
      untimedReminderTime: normTime,
      timedLeadMinutes: normLead,
      morningExamReminderTime: normMorning,
      updatedAtMs: Date.now()
     },
     { merge: true }
    ).catch(() => {});
   }
  }
 };

 const handleTogglePushNotifications = async () => {
  if (isRequestingNotifPerm) return;
  if (typeof window === 'undefined' || !('Notification' in window)) {
   showToast('Ez a böngésző nem támogatja a push értesítéseket.');
   return;
  }

  if (notifEnabled) {
   await persistNotificationPrefs(false, untimedReminderTime, timedLeadMinutes);
   showToast('Push értesítések kikapcsolva.');
   return;
  }

  setIsRequestingNotifPerm(true);
  try {
   let perm = Notification.permission;
   if (perm !== 'granted') {
    perm = await Notification.requestPermission();
   }
   setNotifPermissionState(perm);

   if (perm !== 'granted') {
    await persistNotificationPrefs(false, untimedReminderTime, timedLeadMinutes);
    showToast('Az értesítések engedélyezése le lett tiltva a böngészőben.');
    return;
   }

   await persistNotificationPrefs(true, untimedReminderTime, timedLeadMinutes);
   if (user) {
    await registerFcmPushTokenForUser(user.uid, {
     enabled: true,
     untimedReminderTime,
     timedLeadMinutes
    });
   }
   showToast('Push értesítések bekapcsolva!');
  } catch (err) {
   alert('Hiba az értesítések bekapcsolásakor: ' + err.message);
  } finally {
   setIsRequestingNotifPerm(false);
  }
 };

 const handleOpenNotifSettingsModal = () => {
  setUntimedTimeDraft(untimedReminderTime || DEFAULT_UNTIMED_REMINDER_TIME);
  setLeadMinutesDraft(String(timedLeadMinutes ?? DEFAULT_TIMED_LEAD_MINUTES));
  setMorningExamTimeDraft(morningExamReminderTime || MORNING_EXAM_REMINDER_TIME);
  setIsNotifSettingsModalOpen(true);
 };

 const handleSaveNotifSettingsModal = async (e) => {
  if (e && e.preventDefault) e.preventDefault();
  if (isSavingNotifPrefs) return;
  const parsedLead = parseInt(String(leadMinutesDraft).trim(), 10);
  if (isNaN(parsedLead) || parsedLead < 0 || parsedLead > 240) return;
  const normTime = normalizeTimeHHMM(untimedTimeDraft, DEFAULT_UNTIMED_REMINDER_TIME);
  const normMorning = normalizeTimeHHMM(morningExamTimeDraft, MORNING_EXAM_REMINDER_TIME);

  setIsSavingNotifPrefs(true);
  try {
   await persistNotificationPrefs(notifEnabled, normTime, parsedLead, normMorning);
   setIsNotifSettingsModalOpen(false);
   showToast(`Értesítési időzítések mentve (${normTime} • ${parsedLead} p előtte • Reggeli ZH: ${normMorning}).`);
  } finally {
   setIsSavingNotifPrefs(false);
  }
 };

 const handleSendTestPushNotification = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
   showToast('A böngésződ nem támogatja az értesítéseket.');
   return;
  }
  let perm = Notification.permission;
  if (perm !== 'granted') {
   perm = await Notification.requestPermission();
   setNotifPermissionState(perm);
  }
  if (perm !== 'granted') {
   showToast('Előbb engedélyezd az értesítéseket a böngészőben!');
   return;
  }
  if (!notifEnabled) {
   await persistNotificationPrefs(true, untimedReminderTime, timedLeadMinutes);
  }
  const uniqueTag = `bge_test_${Date.now()}`;
  const sent = await dispatchSystemNotification({
   tag: uniqueTag,
   title: '🔔 BGE Progress — Teszt értesítés',
   body: `Minden működik! Időpont nélküli tételek: ${untimedReminderTime} • Órák előtt: ${timedLeadMinutes} perccel.`
  });
  if (sent) {
   showToast('Teszt push értesítés elküldve!');
  } else {
   showToast('Nem sikerült megjeleníteni a rendszerértesítést (ellenőrizd a Ne zavarjanak módot).');
  }
 };

 const handleDeleteNotice = async (notice) => {
 if (!isAdmin || !notice?.id) return;
 if (!confirm(`Biztosan törlöd ezt a faliújság bejegyzést („${notice.title || 'Közérdekű információ'}”)?`)) return;
 try {
 await deleteDoc(doc(db, 'appNoticeboard', notice.id));
 if (activeNoticePopup?.id === notice.id) {
 setActiveNoticePopup(null);
 }
 showToast('Faliújság bejegyzés törölve.');
 } catch (err) {
 alert('Hiba a bejegyzés törlésekor: ' + err.message);
 }
 };

  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;

    const checkForAppUpdate = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastVersionCheckAtRef.current < UPDATE_CHECK_THROTTLE_MS) return;
      if (isCheckingVersionRef.current) return;
      isCheckingVersionRef.current = true;
      lastVersionCheckAtRef.current = now;

      try {
        let hasBundleChange = false;
        let remoteBundleSig = '';

        const res = await fetch(`/?_vcheck=${now}`, { cache: 'no-store' });
        if (res.ok) {
          const html = await res.text();
          const remoteScripts = Array.from(
            new Set(
              Array.from(html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi))
                .map(m => normalizeAppScriptSrc(m[1]))
                .filter(Boolean)
            )
          ).sort();
          const initialScripts = initialScriptSrcsRef.current;
          if (initialScripts && initialScripts.length > 0 && remoteScripts.length > 0) {
            hasBundleChange = remoteScripts.some(src => !initialScripts.includes(src));
            if (hasBundleChange) {
              remoteBundleSig = remoteScripts.join(',');
            }
          }
        }

        let strictlyNewerVersion = null;
        const relSnap = await getDocs(collection(db, 'appReleases'));
        const relList = relSnap.docs.map(d => ({ id: d.id, ...d.data(), isFirestore: true }));
        relList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        if (relList.length > 0) {
          setFirestoreReleases(relList);
          writeLocalCache(RELEASES_CACHE_KEY, relList);
          const newestVer = relList[0]?.version;
          if (
            newestVer &&
            initialKnownVersionRef.current &&
            compareAppVersions(newestVer, initialKnownVersionRef.current) > 0
          ) {
            strictlyNewerVersion = newestVer;
          }
        }

        if (!hasBundleChange && !strictlyNewerVersion) {
          pendingUpdateKeyRef.current = '';
          setAvailableUpdateVersion(null);
          setIsNewVersionAvailable(false);
          try {
            localStorage.removeItem(APPLIED_UPDATE_KEY_STORAGE);
          } catch {
            // ignore
          }
          return;
        }

        const updateKey = `bundle:${remoteBundleSig}|ver:${strictlyNewerVersion || ''}`;
        let alreadyAppliedKey = '';
        try {
          alreadyAppliedKey = localStorage.getItem(APPLIED_UPDATE_KEY_STORAGE) || '';
        } catch {
          alreadyAppliedKey = '';
        }

        if (alreadyAppliedKey && alreadyAppliedKey === updateKey) {
          setIsNewVersionAvailable(false);
          return;
        }

        pendingUpdateKeyRef.current = updateKey;
        setAvailableUpdateVersion(strictlyNewerVersion);
        setIsNewVersionAvailable(true);
      } catch {
        // ignore network errors
      } finally {
        isCheckingVersionRef.current = false;
      }
    };

    const initialTimer = setTimeout(() => checkForAppUpdate(true), 4000);
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForAppUpdate(false);
      }
    }, 60 * 1000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkForAppUpdate(false);
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [user]);

 useEffect(() => {
 if (!user) {
 setSubjects([]);
 setSavedSemesterDocs([]);
 setUserDataLoaded(false);
 setHasServerGazdinfoPref(false);
 setHasAcceptedGdpr(false);
 setGdprCheckboxChecked(false);
 setIsGdprModalOpen(false);
 setUserMajorId('');
 setMajorDraftId('');
 setIsMajorSelectModalOpen(false);
 setHasCompletedPastSemestersOnboarding(false);
 setIsPastSemestersPromptOpen(false);
 setIsPastSemestersWizardMandatory(false);
 setHasAnsweredPastSemestersThisSession(false);
 setUserNickname('');
 setIsEditingNickname(false);
 setNicknameDraft('');
 return;
 }

 const subjCacheKey = `${USER_SUBJECTS_CACHE_PREFIX}${user.uid}`;
 const semCacheKey = `${USER_SEMESTERS_CACHE_PREFIX}${user.uid}`;
 const prefsCacheKey = `${USER_PREFS_CACHE_PREFIX}${user.uid}`;

 const cachedSubjects = readLocalCache(subjCacheKey, USER_DATA_CACHE_TTL_MS);
 const cachedSemesters = readLocalCache(semCacheKey, USER_DATA_CACHE_TTL_MS);
 const cachedPrefs = readLocalCacheAny(prefsCacheKey, USER_DATA_CACHE_TTL_MS);

 let subjReady = false;
 let semReady = false;
 let prefsReady = false;
 const checkAllReady = () => {
 if (subjReady && semReady && prefsReady) {
 setUserDataLoaded(true);
 }
 };

 if (Array.isArray(cachedSubjects)) {
 setSubjects(cachedSubjects);
 subjReady = true;
 }
 if (Array.isArray(cachedSemesters)) {
 setSavedSemesterDocs(cachedSemesters);
 semReady = true;
 }
 if (cachedPrefs && typeof cachedPrefs === 'object') {
 if (typeof cachedPrefs.isGazdinfo === 'boolean') {
 setHasServerGazdinfoPref(true);
 }
 if (typeof cachedPrefs.majorId === 'string' && BGE_MAJORS.some(m => m.id === cachedPrefs.majorId)) {
 setUserMajorId(cachedPrefs.majorId);
 }
 if (typeof cachedPrefs.nickname === 'string') {
 setUserNickname(cachedPrefs.nickname.trim());
 }
 if (cachedPrefs.gdprAcceptedVersion === GDPR_POLICY_VERSION) {
 setHasAcceptedGdpr(true);
 }
 if (cachedPrefs.pastSemestersOnboardingDone === true) {
 setHasCompletedPastSemestersOnboarding(true);
 }
 prefsReady = true;
 }

 if (subjReady && semReady && prefsReady) {
 setUserDataLoaded(true);
 } else {
 setUserDataLoaded(false);
 }

 const unsubSubj = onSnapshot(collection(db, 'users', user.uid, 'subjects'), (snapshot) => {
 const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
 setSubjects(list);
 writeLocalCache(subjCacheKey, list);
 subjReady = true;
 checkAllReady();
 });

 const unsubSem = onSnapshot(collection(db, 'users', user.uid, 'semesters'), (snapshot) => {
 const list = snapshot.docs
 .map(d => ({ id: d.id, name: d.data().name }))
 .filter(item => Boolean(item.name));
 setSavedSemesterDocs(list);
 writeLocalCache(semCacheKey, list);
 semReady = true;
 checkAllReady();
 });

 const unsubPrefs = onSnapshot(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 (snap) => {
 if (snap.exists()) {
 const data = snap.data();
 writeLocalCache(prefsCacheKey, {
 isGazdinfo: data.isGazdinfo,
 majorId: data.majorId,
 nickname: data.nickname,
 gdprAcceptedVersion: data.gdprAcceptedVersion,
 pastSemestersOnboardingDone: Boolean(data.pastSemestersOnboardingDone)
 });
 const val = Number(data.reclassificationThreshold);
 if (!isNaN(val) && val >= 1 && val <= 5) {
 setReclassificationThreshold(val);
 localStorage.setItem('bge_reclassification_threshold', String(val));
 }
 const isGazdinfoUserInPrefs =
 data.majorId === 'gazdasaginformatikus' ||
 data.isGazdinfo === true ||
 (() => {
 try {
 return localStorage.getItem(`bge_user_major_${user.uid}`) === 'gazdasaginformatikus';
 } catch {
 return false;
 }
 })();

 if (isGazdinfoUserInPrefs && data.gazdinfoCreditsResetV3 !== true) {
 setDegreeMandatoryCredits(198);
 setDegreeElectiveCredits(12);
 try {
 localStorage.setItem('bge_degree_mandatory_credits', '198');
 localStorage.setItem('bge_degree_elective_credits', '12');
 } catch {
 // ignore
 }
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 degreeMandatoryCredits: 198,
 degreeElectiveCredits: 12,
 gazdinfoCreditsResetV3: true
 },
 { merge: true }
 ).catch(() => {});
 } else {
 if (data.degreeMandatoryCredits !== undefined && data.degreeMandatoryCredits !== null) {
 const mandVal = parseInt(data.degreeMandatoryCredits, 10);
 if (!isNaN(mandVal) && mandVal >= 0) {
 setDegreeMandatoryCredits(mandVal);
 localStorage.setItem('bge_degree_mandatory_credits', String(mandVal));
 }
 }
 if (data.degreeMandatoryElectiveCredits !== undefined && data.degreeMandatoryElectiveCredits !== null) {
 const mandElecVal = parseInt(data.degreeMandatoryElectiveCredits, 10);
 if (!isNaN(mandElecVal) && mandElecVal >= 0) {
 setDegreeMandatoryElectiveCredits(mandElecVal);
 localStorage.setItem('bge_degree_mandatory_elective_credits', String(mandElecVal));
 }
 }
 if (data.degreeElectiveCredits !== undefined && data.degreeElectiveCredits !== null) {
 const elecVal = parseInt(data.degreeElectiveCredits, 10);
 if (!isNaN(elecVal) && elecVal >= 0) {
 setDegreeElectiveCredits(elecVal);
 localStorage.setItem('bge_degree_elective_credits', String(elecVal));
 }
 }
 }
 if (typeof data.isGazdinfo === 'boolean') {
 setHasServerGazdinfoPref(true);
 localStorage.setItem('bge_gazdinfo_prompt_seen', 'true');
 localStorage.setItem('bge_is_gazdinfo', String(data.isGazdinfo));
 }
 if (data.subjectCustomOrder && typeof data.subjectCustomOrder === 'object') {
 setCustomOrderMap(data.subjectCustomOrder);
 localStorage.setItem('bge_subject_custom_order_v1', JSON.stringify(data.subjectCustomOrder));
 }
 if (typeof data.subjectSortMode === 'string') {
 setSortMode(data.subjectSortMode);
 localStorage.setItem('bge_subject_sort_mode', data.subjectSortMode);
 }
 if (data.noticeDraft && typeof data.noticeDraft === 'object') {
  const nd = data.noticeDraft;
  if (String(nd.title || '').trim() || String(nd.message || '').trim()) {
   const hydrated = {
    title: String(nd.title || ''),
    message: String(nd.message || ''),
    audience: nd.audience === 'gazdinfo' ? 'gazdinfo' : 'all',
    savedAt: String(nd.savedAt || '')
   };
   setNoticeDraftData(hydrated);
   try {
    localStorage.setItem('bge_noticeboard_draft_v1', JSON.stringify(hydrated));
   } catch {
    // ignore
   }
  }
 }
 if (typeof data.reduceAnimations === 'boolean') {
 setReduceAnimations(data.reduceAnimations);
 try {
 localStorage.setItem('bge_reduce_animations', data.reduceAnimations ? 'true' : 'false');
 } catch {
 // ignore
 }
 }
 if (data.calendarSyncPrefs && typeof data.calendarSyncPrefs === 'object') {
  const csp = data.calendarSyncPrefs;
  const mergedTypes = (csp.selectedTypes && typeof csp.selectedTypes === 'object')
   ? { ...DEFAULT_CALENDAR_SYNC_TYPES, ...csp.selectedTypes }
   : { ...DEFAULT_CALENDAR_SYNC_TYPES };
  const nextScope = (csp.scope === 'semester' || csp.scope === 'upcoming' || csp.scope === 'week') ? csp.scope : 'semester';
  const nextDur = (!isNaN(parseInt(csp.durationMinutes, 10)) && parseInt(csp.durationMinutes, 10) >= 15)
   ? parseInt(csp.durationMinutes, 10)
   : 90;
  const nextRem = (!isNaN(parseInt(csp.reminderMinutes, 10)) && parseInt(csp.reminderMinutes, 10) >= 0)
   ? parseInt(csp.reminderMinutes, 10)
   : 30;
  setCalendarSyncSelectedTypes(mergedTypes);
  setCalendarSyncScope(nextScope);
  setCalendarSyncDurationMins(nextDur);
  setCalendarSyncReminderMins(nextRem);
  try {
   localStorage.setItem(CALENDAR_SYNC_PREFS_STORAGE_KEY, JSON.stringify({
    selectedTypes: mergedTypes,
    scope: nextScope,
    durationMinutes: nextDur,
    reminderMinutes: nextRem
   }));
  } catch {
   // ignore
  }
 }
 if (typeof data.notificationsEnabled === 'boolean') {
  const permGranted = typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
  const nextEn = data.notificationsEnabled && permGranted;
  setNotifEnabled(nextEn);
  const nextUntimed = normalizeTimeHHMM(data.untimedReminderTime, DEFAULT_UNTIMED_REMINDER_TIME);
  const nextLead = !isNaN(parseInt(data.timedLeadMinutes, 10))
   ? Math.min(240, Math.max(0, parseInt(data.timedLeadMinutes, 10)))
   : DEFAULT_TIMED_LEAD_MINUTES;
  const nextMorning = normalizeTimeHHMM(data.morningExamReminderTime, MORNING_EXAM_REMINDER_TIME);
  setUntimedReminderTime(nextUntimed);
  setTimedLeadMinutes(nextLead);
  setMorningExamReminderTime(nextMorning);
  try {
   localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify({
    enabled: nextEn,
    untimedReminderTime: nextUntimed,
    timedLeadMinutes: nextLead,
    morningExamReminderTime: nextMorning
   }));
  } catch {
   // ignore
  }
 } else {
  if (typeof data.untimedReminderTime === 'string') {
   setUntimedReminderTime(normalizeTimeHHMM(data.untimedReminderTime, DEFAULT_UNTIMED_REMINDER_TIME));
  }
  if (data.timedLeadMinutes !== undefined && data.timedLeadMinutes !== null) {
   const nLead = parseInt(data.timedLeadMinutes, 10);
   if (!isNaN(nLead) && nLead >= 0 && nLead <= 240) setTimedLeadMinutes(nLead);
  }
  if (typeof data.morningExamReminderTime === 'string') {
   setMorningExamReminderTime(normalizeTimeHHMM(data.morningExamReminderTime, MORNING_EXAM_REMINDER_TIME));
  }
 }
 if (data.jokerPendingBySem && typeof data.jokerPendingBySem === 'object') {
 setJokerPendingBySem(data.jokerPendingBySem);
 try {
 localStorage.setItem('bge_joker_pending_by_sem_v1', JSON.stringify(data.jokerPendingBySem));
 } catch {
 // ignore
 }
 }
 const cachedLocalMajor = (() => {
 try {
 return localStorage.getItem(`bge_user_major_${user.uid}`) || '';
 } catch {
 return '';
 }
 })();
 const resolvedMajorId =
 (typeof data.majorId === 'string' && BGE_MAJORS.some(m => m.id === data.majorId))
 ? data.majorId
 : (BGE_MAJORS.some(m => m.id === cachedLocalMajor) ? cachedLocalMajor : '');

 if (resolvedMajorId) {
 setUserMajorId(resolvedMajorId);
 const foundM = BGE_MAJORS.find(m => m.id === resolvedMajorId);
 if (foundM) {
 // Ensure both preferences and appUsers have the saved major for personalized notices & statistics
 if (data.majorId !== foundM.id || data.majorLabel !== foundM.label) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 majorId: foundM.id,
 majorLabel: foundM.label,
 isGazdinfo: Boolean(foundM.isGazdinfo)
 },
 { merge: true }
 ).catch(() => {});
 }
 setDoc(
 doc(db, 'appUsers', user.uid),
 {
 uid: user.uid,
 email: user.email || '',
 displayName: user.displayName || '',
 majorId: foundM.id,
 majorLabel: foundM.label
 },
 { merge: true }
 ).catch(() => {});
 }
 try {
 localStorage.setItem(`bge_user_major_${user.uid}`, resolvedMajorId);
 } catch {
 // ignore
 }
 } else {
 setUserMajorId('');
 }
 const cachedLocalNickname = (() => {
 try {
 return localStorage.getItem(`bge_user_nickname_${user.uid}`) || '';
 } catch {
 return '';
 }
 })();
 const resolvedNickname =
 typeof data.nickname === 'string'
 ? data.nickname.trim()
 : cachedLocalNickname;
 setUserNickname(resolvedNickname);
 try {
 if (resolvedNickname) {
 localStorage.setItem(`bge_user_nickname_${user.uid}`, resolvedNickname);
 } else {
 localStorage.removeItem(`bge_user_nickname_${user.uid}`);
 }
 } catch {
 // ignore
 }

 if (data.gdprAcceptedVersion === GDPR_POLICY_VERSION) {
 setHasAcceptedGdpr(true);
 try {
 localStorage.setItem(`bge_gdpr_accepted_${user.uid}`, GDPR_POLICY_VERSION);
 } catch {
 // ignore
 }
 } else {
 setHasAcceptedGdpr(false);
 }
 if (data.pastSemestersOnboardingDone === true) {
 setHasCompletedPastSemestersOnboarding(true);
 try {
 localStorage.setItem(`bge_past_sem_onboarding_done_${user.uid}`, 'true');
 } catch {
 // ignore
 }
 } else {
 try {
 setHasCompletedPastSemestersOnboarding(localStorage.getItem(`bge_past_sem_onboarding_done_${user.uid}`) === 'true');
 } catch {
 setHasCompletedPastSemestersOnboarding(false);
 }
 }
 } else {
 let cachedLocalMajor = '';
 try {
 cachedLocalMajor = localStorage.getItem(`bge_user_major_${user.uid}`) || '';
 } catch {
 // ignore
 }
 if (BGE_MAJORS.some(m => m.id === cachedLocalMajor)) {
 const foundM = BGE_MAJORS.find(m => m.id === cachedLocalMajor);
 setUserMajorId(foundM.id);
 if (foundM.isGazdinfo) {
 setDegreeMandatoryCredits(198);
 setDegreeElectiveCredits(12);
 try {
 localStorage.setItem('bge_degree_mandatory_credits', '198');
 localStorage.setItem('bge_degree_elective_credits', '12');
 } catch {
 // ignore
 }
 }
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 majorId: foundM.id,
 majorLabel: foundM.label,
 isGazdinfo: Boolean(foundM.isGazdinfo),
 ...(foundM.isGazdinfo
 ? {
 degreeMandatoryCredits: 198,
 degreeElectiveCredits: 12,
 gazdinfoCreditsResetV3: true
 }
 : {})
 },
 { merge: true }
 ).catch(() => {});
 setDoc(
 doc(db, 'appUsers', user.uid),
 {
 uid: user.uid,
 email: user.email || '',
 displayName: user.displayName || '',
 majorId: foundM.id,
 majorLabel: foundM.label
 },
 { merge: true }
 ).catch(() => {});
 } else {
 setUserMajorId('');
 }
 try {
 setUserNickname(localStorage.getItem(`bge_user_nickname_${user.uid}`) || '');
 } catch {
 setUserNickname('');
 }
 setHasAcceptedGdpr(false);
 }
 prefsReady = true;
 checkAllReady();
 },
 () => {
 try {
 setHasAcceptedGdpr(localStorage.getItem(`bge_gdpr_accepted_${user.uid}`) === GDPR_POLICY_VERSION);
 const cachedMajor = localStorage.getItem(`bge_user_major_${user.uid}`) || '';
 setUserMajorId(BGE_MAJORS.some(m => m.id === cachedMajor) ? cachedMajor : '');
 } catch {
 setHasAcceptedGdpr(false);
 setUserMajorId('');
 setUserNickname('');
 }
 prefsReady = true;
 checkAllReady();
 }
 );

 const unsubTemplates = onSnapshot(
 collection(db, 'subjectTemplates'),
 (snapshot) => {
 const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
 list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
 setTemplates(list);
 writeLocalCache(TEMPLATES_CACHE_KEY, list);
 },
 () => {
 fetchTemplates(false);
 }
 );
 fetchReleases(false);

 return () => {
 unsubSubj();
 unsubSem();
 unsubPrefs();
 unsubTemplates();
 };
 }, [user]);

 useEffect(() => {
 if (!user || !userDataLoaded || !Array.isArray(subjects) || subjects.length === 0 || !Array.isArray(templates) || templates.length === 0) {
 return;
 }

 const templatesById = new Map();
 const templatesByName = new Map();
 templates.forEach(tpl => {
 if (!tpl?.id) return;
 templatesById.set(tpl.id, tpl);
 const nKey = normalizeTemplateMatchKey(tpl.name);
 if (nKey) {
 if (!templatesByName.has(nKey)) templatesByName.set(nKey, []);
 templatesByName.get(nKey).push(tpl);
 }
 });

 const updatesToCommit = [];

 subjects.forEach(subj => {
 if (!subj || !subj.id || subj.disablePointCalc) return;

 let matchedTpl = null;
 if (subj.templateId && templatesById.has(subj.templateId)) {
 matchedTpl = templatesById.get(subj.templateId);
 } else if (!subj.templateId) {
 const candidates = templatesByName.get(normalizeTemplateMatchKey(subj.name)) || [];
 if (candidates.length > 0) {
 const subjCanonical = getCanonicalSemesterCode(subj.semester);
 matchedTpl = candidates.find(t => {
 if (t.id === subj.id) return false;
 const tCanonical = getCanonicalSemesterCode(t.sourceSemester);
 return Boolean(subjCanonical && tCanonical && subjCanonical === tCanonical);
 }) || (candidates.length === 1 && candidates[0].id !== subj.id ? candidates[0] : null);
 }
 }

 if (!matchedTpl || matchedTpl.id === subj.id) return;

 const tplUpdatedMs = typeof matchedTpl.updatedAtMs === 'number'
 ? matchedTpl.updatedAtMs
 : (Date.parse(matchedTpl.updatedAt || '') || 0);
 if (!tplUpdatedMs) return;

 const lastSyncedMs = Number(subj.templateSyncedAtMs) || 0;
 if (lastSyncedMs >= tplUpdatedMs) return;

 const syncKey = `${subj.id}__${matchedTpl.id}__${tplUpdatedMs}`;
 if (syncedTemplateKeysRef.current.has(syncKey)) return;
 syncedTemplateKeysRef.current.add(syncKey);

 const mergedSubject = mergeSubjectWithTemplate(subj, matchedTpl, tplUpdatedMs);
 updatesToCommit.push({ id: subj.id, data: mergedSubject });
 });

 if (updatesToCommit.length === 0) return;

 const batch = writeBatch(db);
 updatesToCommit.forEach(({ id, data }) => {
 batch.set(doc(db, 'users', user.uid, 'subjects', id), data);
 });

 batch.commit()
 .then(() => {
 showToast(
 updatesToCommit.length === 1
 ? '1 tantárgy sablonja automatikusan frissült (a kitöltött adataid megmaradtak).'
 : `${updatesToCommit.length} tantárgy sablonja automatikusan frissült (a kitöltött adataid megmaradtak).`
 );
 })
 .catch((err) => {
 console.warn('Sablon szinkronizálási hiba:', err?.code || err?.message);
 });
 }, [user, userDataLoaded, subjects, templates]);

 const handleOpenThresholdModal = () => {
 setThresholdInputText(formatHu(reclassificationThreshold, 2));
 setIsThresholdModalOpen(true);
 };

 const handleSaveThreshold = async (e) => {
 e.preventDefault();
 const parsed = parseFloat(String(thresholdInputText).replace(',', '.'));
 if (isNaN(parsed) || parsed < 1 || parsed > 5) return;
 const rounded = +parsed.toFixed(2);
 setReclassificationThreshold(rounded);
 localStorage.setItem('bge_reclassification_threshold', String(rounded));
 setIsThresholdModalOpen(false);
 showToast(`Átsorolási súlyozott átlag küszöb mentve: ${formatHu(rounded, 2)}`);
 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 { reclassificationThreshold: rounded },
 { merge: true }
 ).catch(() => {});
 }
 };

 const handleOpenDegreeCreditsModal = () => {
 setMandatoryCreditsInput(String(degreeMandatoryCredits));
 setMandatoryElectiveCreditsInput(String(degreeMandatoryElectiveCredits));
 setElectiveCreditsInput(String(degreeElectiveCredits));
 setIsDegreeCreditsModalOpen(true);
 };

 const handleSaveDegreeCredits = async (e) => {
 e.preventDefault();
 const parsedMand = parseInt(String(mandatoryCreditsInput).trim(), 10);
 const parsedMandElec = parseInt(String(mandatoryElectiveCreditsInput).trim(), 10);
 const parsedElec = parseInt(String(electiveCreditsInput).trim(), 10);
 if (isNaN(parsedMand) || parsedMand < 0 || isNaN(parsedMandElec) || parsedMandElec < 0 || isNaN(parsedElec) || parsedElec < 0) return;
 if (parsedMand + parsedMandElec + parsedElec <= 0) return;

 setDegreeMandatoryCredits(parsedMand);
 setDegreeMandatoryElectiveCredits(parsedMandElec);
 setDegreeElectiveCredits(parsedElec);
 localStorage.setItem('bge_degree_mandatory_credits', String(parsedMand));
 localStorage.setItem('bge_degree_mandatory_elective_credits', String(parsedMandElec));
 localStorage.setItem('bge_degree_elective_credits', String(parsedElec));
 setIsDegreeCreditsModalOpen(false);
 showToast(`Kreditszámok mentve: ${parsedMand} kötelező + ${parsedMandElec} köt. vál. + ${parsedElec} szab. vál. = ${parsedMand + parsedMandElec + parsedElec} teljes kredit`);

 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 degreeMandatoryCredits: parsedMand,
 degreeMandatoryElectiveCredits: parsedMandElec,
 degreeElectiveCredits: parsedElec,
 gazdinfoCreditsResetV3: true
 },
 { merge: true }
 ).catch(() => {});
 }
 };

 const allReleases = useMemo(() => {
 const seenVersions = new Set();
 const merged = [];
 firestoreReleases.forEach(rel => {
 if (rel.version && !seenVersions.has(rel.version)) {
 seenVersions.add(rel.version);
 merged.push(rel);
 }
 });
 APP_RELEASES.forEach(rel => {
 if (rel.version && !seenVersions.has(rel.version)) {
 seenVersions.add(rel.version);
 merged.push({ ...rel, id: rel.version, isFirestore: false });
 }
 });
 return merged;
 }, [firestoreReleases]);

 const latestRelease = allReleases[0] || null;

 const handleAcceptGdpr = async () => {
 if (!user || !gdprCheckboxChecked || isSavingGdpr) return;
 setIsSavingGdpr(true);
 try {
 await setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 gdprAcceptedVersion: GDPR_POLICY_VERSION,
 gdprAcceptedAt: serverTimestamp()
 },
 { merge: true }
 );
 try {
 localStorage.setItem(`bge_gdpr_accepted_${user.uid}`, GDPR_POLICY_VERSION);
 } catch {
 // ignore
 }
 setHasAcceptedGdpr(true);
 setIsGdprModalOpen(false);
 setGdprCheckboxChecked(false);
 if (!userMajorId) {
 setMajorDraftId('');
 }
 showToast('Adatvédelmi tájékoztató elfogadva. Köszönjük!');
 } catch (err) {
 alert('Hiba az adatvédelmi hozzájárulás mentésekor: ' + err.message);
 } finally {
 setIsSavingGdpr(false);
 }
 };

 const handleOpenMajorSelectModal = () => {
 setMajorDraftId(userMajorId || '');
 setIsMajorSelectModalOpen(true);
 };

 const handleSaveUserMajor = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!user || !majorDraftId || isSavingMajor) return;
 const chosenMajor = BGE_MAJORS.find(m => m.id === majorDraftId);
 if (!chosenMajor) return;

 setIsSavingMajor(true);
 try {
 const isGazdinfoVal = Boolean(chosenMajor.isGazdinfo);
 await setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 majorId: chosenMajor.id,
 majorLabel: chosenMajor.label,
 isGazdinfo: isGazdinfoVal,
 majorUpdatedAt: serverTimestamp()
 },
 { merge: true }
 );
 setDoc(
 doc(db, 'appUsers', user.uid),
 {
 uid: user.uid,
 majorId: chosenMajor.id,
 majorLabel: chosenMajor.label
 },
 { merge: true }
 ).catch(() => {});
 try {
 localStorage.setItem(`bge_user_major_${user.uid}`, chosenMajor.id);
 localStorage.setItem('bge_is_gazdinfo', String(isGazdinfoVal));
 } catch {
 // ignore
 }
 setUserMajorId(chosenMajor.id);
 setIsMajorSelectModalOpen(false);
 showToast(`Szak elmentve: ${chosenMajor.label}`);
 } catch (err) {
 alert('Hiba a szak mentésekor: ' + err.message);
 } finally {
 setIsSavingMajor(false);
 }
 };

 const handleSaveUserNickname = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!user || isSavingNickname) return;
 const cleaned = String(nicknameDraft || '').trim().slice(0, 40);
 setIsSavingNickname(true);
 try {
 await setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 nickname: cleaned,
 nicknameUpdatedAt: serverTimestamp()
 },
 { merge: true }
 );
 setDoc(
 doc(db, 'appUsers', user.uid),
 {
 uid: user.uid,
 nickname: cleaned
 },
 { merge: true }
 ).catch(() => {});
 try {
 if (cleaned) {
 localStorage.setItem(`bge_user_nickname_${user.uid}`, cleaned);
 } else {
 localStorage.removeItem(`bge_user_nickname_${user.uid}`);
 }
 } catch {
 // ignore
 }
 setUserNickname(cleaned);
 setIsEditingNickname(false);
 showToast(cleaned ? `Becenév elmentve: ${cleaned}` : 'Becenév törölve.');
 } catch (err) {
 alert('Hiba a becenév mentésekor: ' + err.message);
 } finally {
 setIsSavingNickname(false);
 }
 };

 const handleAnswerPastSemestersPrompt = async (hasPastSemesters) => {
 if (!user || isSavingPastSemestersChoice) return;
 if (hasPastSemesters) {
 setIsPastSemestersPromptOpen(false);
 handleOpenPastSemestersWizard({ mandatory: true });
 return;
 }
 setIsSavingPastSemestersChoice(true);
 try {
 await setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 pastSemestersOnboardingDone: true,
 hasPastSemesters: false,
 pastSemestersOnboardingAt: serverTimestamp()
 },
 { merge: true }
 );
 try {
 localStorage.setItem(`bge_past_sem_onboarding_done_${user.uid}`, 'true');
 } catch {
 // ignore
 }
 setHasCompletedPastSemestersOnboarding(true);
 setHasAnsweredPastSemestersThisSession(true);
 setIsPastSemestersPromptOpen(false);
 setIsPastSemestersWizardMandatory(false);
 } catch (err) {
 alert('Hiba a választás mentésekor: ' + err.message);
 } finally {
 setIsSavingPastSemestersChoice(false);
 }
 };

 useEffect(() => {
 if (!user || !userDataLoaded || activeView !== 'home') return;
 if (mustAcceptGdpr || mustSelectMajor) return;

 const hasExistingData = subjects.length > 0 || savedSemesterDocs.length > 0;
 const hasNoSemestersYet = savedSemesterDocs.length === 0 && subjects.length === 0;
 const pastSemSeenLocal = (() => {
 try {
 return localStorage.getItem(`bge_past_sem_onboarding_done_${user.uid}`) === 'true';
 } catch {
 return false;
 }
 })();

 if (hasNoSemestersYet && !hasAnsweredPastSemestersThisSession) {
 if (!isPastSemestersWizardOpen) {
 setIsPastSemestersPromptOpen(true);
 }
 return;
 }

 if (!hasCompletedPastSemestersOnboarding && !pastSemSeenLocal && hasExistingData) {
 try {
 localStorage.setItem(`bge_past_sem_onboarding_done_${user.uid}`, 'true');
 } catch {
 // ignore
 }
 setHasCompletedPastSemestersOnboarding(true);
 }

 if (isPastSemestersPromptOpen || isPastSemestersWizardOpen || isPastSemestersWizardMandatory) return;

 const alreadySeenLocal = localStorage.getItem('bge_gazdinfo_prompt_seen') === 'true';

 if (!alreadySeenLocal && !hasServerGazdinfoPref) {
 if (hasExistingData || (userMajorObj && !userMajorObj.isGazdinfo)) {
 localStorage.setItem('bge_gazdinfo_prompt_seen', 'true');
 if (userMajorObj && !userMajorObj.isGazdinfo) {
 setHasServerGazdinfoPref(true);
 }
 } else {
 setIsGazdinfoOnboardingOpen(true);
 return;
 }
 }

 if (isGazdinfoOnboardingOpen) return;

 const welcomeSeen = localStorage.getItem('bge_welcome_seen') === 'true';
 if (!welcomeSeen) {
 setIsWelcomeOpen(true);
 return;
 }
 if (isWelcomeOpen) return;

 const tutorialSeen = localStorage.getItem('bge_tutorial_seen') === 'true';
 if (!tutorialSeen) {
 setTutorialStep(0);
 setIsTutorialOpen(true);
 return;
 }
 if (latestRelease?.version && !isTutorialOpen) {
 const seenVersion = localStorage.getItem('bge_last_seen_version');
 if (seenVersion !== latestRelease.version) {
 setIsChangelogOpen(true);
 }
 }
 }, [
 user,
 userDataLoaded,
 activeView,
 mustAcceptGdpr,
 mustSelectMajor,
 userMajorObj,
 subjects.length,
 savedSemesterDocs.length,
 hasCompletedPastSemestersOnboarding,
 hasAnsweredPastSemestersThisSession,
 isPastSemestersPromptOpen,
 isPastSemestersWizardOpen,
 isPastSemestersWizardMandatory,
 hasServerGazdinfoPref,
 isGazdinfoOnboardingOpen,
 isWelcomeOpen,
 isTutorialOpen,
 latestRelease
 ]);

 const handleAnswerGazdinfoOnboarding = async (isGazdinfoAnswer) => {
 if (!user || isApplyingGazdinfoSetup) return;
 setIsApplyingGazdinfoSetup(true);

 try {
 localStorage.setItem('bge_gazdinfo_prompt_seen', 'true');
 localStorage.setItem('bge_is_gazdinfo', String(isGazdinfoAnswer));
 setHasServerGazdinfoPref(true);

 const batch = writeBatch(db);
 batch.set(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 { isGazdinfo: isGazdinfoAnswer },
 { merge: true }
 );

 let addedSubjectsCount = 0;
 const currentSem = getCurrentSemesterCode();

 if (isGazdinfoAnswer) {
 let availableTemplates = templates;
 if (availableTemplates.length === 0) {
 availableTemplates = (await fetchTemplates(true)) || [];
 }

 const semExists =
 savedSemesterDocs.some(d => getCanonicalSemesterCode(d.name) === currentSem) ||
 subjects.some(s => getCanonicalSemesterCode(s.semester) === currentSem);

 const now = Date.now();
 if (!semExists) {
 batch.set(doc(db, 'users', user.uid, 'semesters', `sem_${now}`), { name: currentSem });
 }

 const mandatoryTemplates = availableTemplates.filter(tpl => {
 const tplCanonical = getCanonicalSemesterCode(tpl.sourceSemester);
 const isMandatory = (tpl.courseType || 'mandatory') === 'mandatory';
 return tplCanonical === currentSem && isMandatory;
 });

 mandatoryTemplates.forEach((tpl, idx) => {
 const rand = () => Math.random().toString(36).slice(2, 6);
 const newSubjId = `subj_${now + idx}_${rand()}`;

 const bucketIdMap = {};
 const newBuckets = (tpl.customBuckets || []).map((b, i) => {
 const newBId = `bucket_${now + idx}_${i}_${rand()}`;
 bucketIdMap[b.id] = newBId;
 return {
 id: newBId,
 templateBucketId: b.id,
 title: b.title,
 maxPoints: b.maxPoints ?? null
 };
 });

 const newAssessments = (tpl.assessments || []).map((a, i) => ({
 id: `item_${now + idx}_${i}_${rand()}`,
 templateItemId: a.id,
 category: a.category,
 title: a.title,
 date: '',
 time: '',
 max: a.max !== undefined && a.max !== null && a.max !== ''
 ? Number(a.max)
 : null,
 achieved: null,
 ...(a.category === 'ZH' ? { bonusPoints: null } : {}),
 ...(a.category === 'Egyeb'
 ? { bucketId: a.bucketId && bucketIdMap[a.bucketId] ? bucketIdMap[a.bucketId] : null }
 : {})
 }));

 const totalClasses = Math.max(0, Number(tpl.totalClasses) || 0);
 const newSessions = Array.from({ length: totalClasses }, (_, sIdx) => ({
 id: `att_${sIdx + 1}_${now + idx}_${rand()}`,
 index: sIdx + 1,
 date: '',
 time: '',
 status: null
 }));

 const hasLectures = tpl.hasLectures !== false;
 const totalLectures = hasLectures ? totalClasses : 0;
 const newLectureSessions = hasLectures
 ? Array.from({ length: totalLectures }, (_, lIdx) => ({
 id: `lec_${lIdx + 1}_${now + idx}_${rand()}`,
 index: lIdx + 1,
 date: '',
 time: '',
 status: null
 }))
 : [];

 const tplUpdatedMs = typeof tpl.updatedAtMs === 'number'
 ? tpl.updatedAtMs
 : (Date.parse(tpl.updatedAt || '') || Date.now());
 const payload = {
 id: newSubjId,
 templateId: tpl.id,
 templateSyncedAtMs: tplUpdatedMs,
 semester: currentSem,
 courseKind: tpl.courseKind || 'regular',
 courseType: 'mandatory',
 disablePointCalc: false,
 isFailed: false,
 name: tpl.name,
 credits: Number(tpl.credits) || 0,
 alairasMin: Number(tpl.alairasMin) || 0,
 megajanlottMin: tpl.megajanlottMin !== undefined && tpl.megajanlottMin !== null && tpl.megajanlottMin !== ''
 ? Number(tpl.megajanlottMin)
 : 59.5,
 megajanlottMinZH: Number(tpl.megajanlottMinZH) || 0,
 totalClasses,
 minAttendanceAlairas: tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceAlairasPct)
 : (Number(tpl.minAttendanceAlairas) || 0),
 minAttendanceAlairasPct: tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? Number(tpl.minAttendanceAlairasPct)
 : (deriveAttendancePct(tpl.minAttendanceAlairas, totalClasses) || 0),
 minAttendanceMegajanlott: tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceMegajanlottPct)
 : (Number(tpl.minAttendanceMegajanlott) || 0),
 minAttendanceMegajanlottPct: tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? Number(tpl.minAttendanceMegajanlottPct)
 : (deriveAttendancePct(tpl.minAttendanceMegajanlott, totalClasses) || 0),
 attendanceSessions: newSessions,
 hasLectures,
 totalLectures,
 lectureAttendanceSessions: newLectureSessions,
 manualGrade: '',
 customBuckets: newBuckets,
 assessments: newAssessments
 };

 batch.set(doc(db, 'users', user.uid, 'subjects', newSubjId), payload);
 addedSubjectsCount++;
 });
 }

 await batch.commit();

 if (isGazdinfoAnswer) {
 setSelectedSemester(currentSem);
 if (addedSubjectsCount > 0) {
 showToast(`Aktuális félév (${currentSem}) és ${addedSubjectsCount} kötelező tárgy felvéve!`);
 } else {
 showToast(`Aktuális félév (${currentSem}) létrehozva!`);
 }
 }

 setIsGazdinfoOnboardingOpen(false);
 } catch (err) {
 alert('Hiba a kezdeti beállítás során: ' + err.message);
 } finally {
 setIsApplyingGazdinfoSetup(false);
 }
 };

 const handleCloseWelcome = () => {
 localStorage.setItem('bge_welcome_seen', 'true');
 setIsWelcomeOpen(false);
 if (localStorage.getItem('bge_tutorial_seen') !== 'true') {
 setTutorialStep(0);
 setIsTutorialOpen(true);
 }
 };

 const handleOpenTutorial = () => {
 setTutorialStep(0);
 setIsTutorialOpen(true);
 };

 const handleCloseTutorial = () => {
 localStorage.setItem('bge_tutorial_seen', 'true');
 if (latestRelease?.version && !localStorage.getItem('bge_last_seen_version')) {
 localStorage.setItem('bge_last_seen_version', latestRelease.version);
 }
 setIsTutorialOpen(false);
 };

 const handleCloseChangelog = () => {
 if (latestRelease?.version) {
 localStorage.setItem('bge_last_seen_version', latestRelease.version);
 }
 setIsChangelogOpen(false);
 setIsAddingRelease(false);
 };

 const buildFeedbackMailLinks = () => {
 const subject = `BGE Progress visszajelzés — ${feedbackCategory}`;
 const senderLine = user?.email ? `Feladó: ${user.email}\n` : '';
 const versionLine = latestRelease?.version ? `Verzió: ${latestRelease.version}\n` : '';
 const body = `${senderLine}${versionLine}\nÜzenet:\n${feedbackMessage.trim()}`;
 const encodedSubject = encodeURIComponent(subject);
 const encodedBody = encodeURIComponent(body);
 return {
 mailtoUrl: `mailto:${CREATOR_EMAIL}?subject=${encodedSubject}&body=${encodedBody}`,
 gmailWebUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CREATOR_EMAIL)}&su=${encodedSubject}&body=${encodedBody}`
 };
 };

 const handleSendFeedbackSubmit = (e) => {
 e.preventDefault();
 if (!feedbackMessage.trim()) return;
 const { mailtoUrl } = buildFeedbackMailLinks();
 setFeedbackMailTriggered(true);
 window.location.href = mailtoUrl;
 };

 const handleCopyCreatorEmail = async () => {
 try {
 if (navigator.clipboard && navigator.clipboard.writeText) {
 await navigator.clipboard.writeText(CREATOR_EMAIL);
 } else {
 const ta = document.createElement('textarea');
 ta.value = CREATOR_EMAIL;
 ta.style.position = 'fixed';
 ta.style.opacity = '0';
 document.body.appendChild(ta);
 ta.focus();
 ta.select();
 document.execCommand('copy');
 document.body.removeChild(ta);
 }
 setFeedbackEmailCopied(true);
 setTimeout(() => setFeedbackEmailCopied(false), 2500);
 } catch {
 // ignore
 }
 };

 const handleSaveNewRelease = async (e) => {
 e.preventDefault();
 if (!isAdmin || isSavingRelease) return;
 const versionTrimmed = newReleaseVersion.trim();
 const dateTrimmed = newReleaseDate.trim() || getTodayFormattedHu();
 const timeTrimmed = newReleaseTime.trim() || getCurrentTimeHHMM();
 const changesList = newReleaseChangesText
 .split('\n')
 .map(line => line.replace(/^[-•*]\s*/, '').trim())
 .filter(Boolean);
 if (!versionTrimmed || changesList.length === 0) return;

 setIsSavingRelease(true);
 try {
 const safeId = `rel_${Date.now()}_${versionTrimmed.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
 await setDoc(doc(db, 'appReleases', safeId), {
 version: versionTrimmed,
 date: dateTrimmed,
 time: timeTrimmed,
 changes: changesList,
 createdAt: new Date().toISOString()
 });
 await fetchReleases(true);
 initialKnownVersionRef.current = versionTrimmed;
 localStorage.setItem('bge_last_seen_version', versionTrimmed);
 setNewReleaseVersion('');
 setNewReleaseDate(getTodayFormattedHu());
 setNewReleaseTime(getCurrentTimeHHMM());
 setNewReleaseChangesText('');
 setIsAddingRelease(false);
 showToast(`Új verzió (${versionTrimmed}) rögzítve!`);
 } catch (err) {
 alert('Hiba a verzió mentésekor: ' + err.message);
 } finally {
 setIsSavingRelease(false);
 }
 };

 const handleDeleteRelease = async (rel) => {
 if (!isAdmin || !rel?.isFirestore) return;
 if (!confirm(`Biztosan törlöd a(z) ${rel.version} verzióbejegyzést?`)) return;
 await deleteDoc(doc(db, 'appReleases', rel.id));
 await fetchReleases(true);
 showToast(`${rel.version} verzió törölve.`);
 };

 const semesters = useMemo(() => {
 const raw = [...new Set([
 ...savedSemesterDocs.map(d => d.name),
 ...subjects.map(s => s.semester)
 ])].filter(Boolean);

 return raw.sort((a, b) => {
 const la = getSemesterLinearIndex(a);
 const lb = getSemesterLinearIndex(b);
 if (la !== null && lb !== null && la !== lb) return la - lb;
 return a.localeCompare(b, 'hu');
 });
 }, [savedSemesterDocs, subjects]);

 const semesterOrdinalMap = useMemo(() => {
 const map = {};
 if (semesters.length === 0) return map;

 let baseLinear = null;
 for (const sem of semesters) {
 const explicit = parseExplicitSemesterOrdinal(sem);
 const lin = getSemesterLinearIndex(sem);
 if (explicit !== null && lin !== null) {
 baseLinear = lin - (explicit - 1);
 break;
 }
 }
 if (baseLinear === null) {
 const firstLin = getSemesterLinearIndex(semesters[0]);
 if (firstLin !== null) {
 baseLinear = firstLin;
 }
 }

 semesters.forEach((sem, idx) => {
 const lin = getSemesterLinearIndex(sem);
 if (lin !== null && baseLinear !== null) {
 map[sem] = Math.max(1, lin - baseLinear + 1);
 } else {
 const explicit = parseExplicitSemesterOrdinal(sem);
 map[sem] = explicit !== null ? explicit : idx + 1;
 }
 });
 return map;
 }, [semesters]);

 useEffect(() => {
 if (!isAdmin || !userDataLoaded || semesters.length === 0) return;
 const currentCode = getCurrentSemesterCode();
 const matchingSem = semesters.find(s => getCanonicalSemesterCode(s) === currentCode);
 if (!matchingSem) return;
 const adminOrd = semesterOrdinalMap[matchingSem] ?? parseExplicitSemesterOrdinal(matchingSem);
 if (!adminOrd) return;
 if (
 adminSemesterConfig &&
 getCanonicalSemesterCode(adminSemesterConfig.semesterCode) === currentCode &&
 Number(adminSemesterConfig.semesterOrdinal) === Number(adminOrd)
 ) {
 return;
 }
 setDoc(
 doc(db, 'appConfig', 'adminSemester'),
 {
 semesterCode: currentCode,
 semesterOrdinal: Number(adminOrd),
 updatedAtMs: Date.now()
 },
 { merge: true }
 ).catch(() => {});
 }, [isAdmin, userDataLoaded, semesters, semesterOrdinalMap, adminSemesterConfig]);

 const adminReferenceSemester = useMemo(() => {
 const fallbackCode = getCurrentSemesterCode();
 const startLin = getSemesterLinearIndex(ADMIN_COHORT_START_SEMESTER);
 const currLin = getSemesterLinearIndex(fallbackCode);
 const fallbackOrdinal = (startLin !== null && currLin !== null)
 ? Math.max(1, currLin - startLin + 1)
 : null;
 return {
 semesterCode: getCanonicalSemesterCode(adminSemesterConfig?.semesterCode || fallbackCode),
 semesterOrdinal: (typeof adminSemesterConfig?.semesterOrdinal === 'number' && adminSemesterConfig.semesterOrdinal > 0)
 ? adminSemesterConfig.semesterOrdinal
 : fallbackOrdinal
 };
 }, [adminSemesterConfig]);

 const isSameSemesterAndOrdinalAsAdmin = useMemo(() => {
 const targetSem = editingSubject?.semester || selectedSemester;
 const userSemCode = getCanonicalSemesterCode(targetSem);
 const userSemOrd = semesterOrdinalMap[targetSem] ?? parseExplicitSemesterOrdinal(targetSem);
 if (!userSemCode || !adminReferenceSemester.semesterCode) return false;
 if (!userSemOrd || !adminReferenceSemester.semesterOrdinal) return false;
 return (
 userSemCode === adminReferenceSemester.semesterCode &&
 Number(userSemOrd) === Number(adminReferenceSemester.semesterOrdinal)
 );
 }, [editingSubject, selectedSemester, semesterOrdinalMap, adminReferenceSemester]);

 const shouldShowTemplateWarning = !isSameSemesterAndOrdinalAsAdmin;

 const formatSemesterLabel = (semName) => {
 if (!semName) return '';
 const canonical = getCanonicalSemesterCode(semName);
 const ord = semesterOrdinalMap[semName] ?? parseExplicitSemesterOrdinal(semName);
 if (ord) {
 return `${canonical} (${ord}. félév)`;
 }
 return canonical || semName;
 };

 const getShortSemesterNavLabel = (semName) => {
 if (!semName) return 'Jelenlegi félév';
 const ord = semesterOrdinalMap[semName] ?? parseExplicitSemesterOrdinal(semName);
 if (ord) {
 return `${ord}. félév`;
 }
 return getCanonicalSemesterCode(semName) || semName;
 };

 useEffect(() => {
 if (semesters.length > 0 && !semesters.includes(selectedSemester)) {
 const currentMatch = semesters.find(s => isCurrentSemester(s));
 setSelectedSemester(currentMatch || semesters[0]);
 }
 }, [semesters, selectedSemester]);

 const currentTargetSemester = useMemo(() => {
 const currentMatch = semesters.find(s => isCurrentSemester(s));
 if (currentMatch) return currentMatch;
 if (selectedSemester && semesters.includes(selectedSemester)) return selectedSemester;
 if (semesters.length > 0) return semesters[semesters.length - 1];
 return getCurrentSemesterCode();
 }, [semesters, selectedSemester]);

 const semesterScrollPosRef = useRef(0);
 const subjectEntryAnchorRowIdRef = useRef(null);
 const activeViewRef = useRef(activeView);
 activeViewRef.current = activeView;

 const openSubjectPage = useCallback((subjectId, targetTab = 'points', targetSubTab = null, anchorRowId = null) => {
 if (!subjectId) return;
 if (activeViewRef.current === 'semester') {
 semesterScrollPosRef.current = window.scrollY || document.documentElement.scrollTop || 0;
 }
 subjectEntryAnchorRowIdRef.current = anchorRowId || null;
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 setIsCollectorMenuOpen(false);
 setIsCollectorClosing(false);
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 setDetailTab(targetTab);
 if (targetSubTab) {
 setAttendanceSubTab(targetSubTab);
 }
 startTransition(() => {
 setActiveSubjectId(subjectId);
 setViewSlideDir('left');
 setActiveView('subject');
 });
 }, []);

 useEffect(() => {
 if (activeView !== 'subject' || !activeSubjectId) return;
 const targetAnchorId = subjectEntryAnchorRowIdRef.current;
 if (!targetAnchorId) return;

 const scrollToTargetRow = (useSmooth = false) => {
 const rowEl = document.querySelector(`[data-assessment-row-id="${CSS.escape(String(targetAnchorId))}"]`);
 if (rowEl && typeof rowEl.scrollIntoView === 'function') {
 rowEl.scrollIntoView({ behavior: useSmooth ? 'smooth' : 'auto', block: 'center' });
 return true;
 }
 return false;
 };

 const raf1 = requestAnimationFrame(() => {
 scrollToTargetRow(false);
 const raf2 = requestAnimationFrame(() => {
 scrollToTargetRow(false);
 });
 const t1 = setTimeout(() => {
 scrollToTargetRow(true);
 }, 140);
 const t2 = setTimeout(() => {
 scrollToTargetRow(false);
 subjectEntryAnchorRowIdRef.current = null;
 }, 360);
 return () => {
 cancelAnimationFrame(raf2);
 clearTimeout(t1);
 clearTimeout(t2);
 };
 });

 return () => cancelAnimationFrame(raf1);
 }, [activeView, activeSubjectId, detailTab, attendanceSubTab]);

 const closeSubjectPage = () => {
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 startTransition(() => {
 setActiveSubjectId(null);
 setViewSlideDir('right');
 setActiveView('semester');
 });
 requestAnimationFrame(() => {
 window.scrollTo({ top: semesterScrollPosRef.current || 0, left: 0, behavior: 'auto' });
 });
 };

 const navigateWithSlide = (targetView, targetSem = null, options = {}) => {
 if (!options.preserveNicknameEdit && isEditingNickname) {
 setIsEditingNickname(false);
 }
 if (isHomePlusMenuOpen) {
 closeHomePlusMenuAnimated();
 }
 if (isCollectorMenuOpen) {
 closeCollectorMenuAnimated();
 }
 if (openItemSortMenuKey !== null) {
 setOpenItemSortMenuKey(null);
 }
 if (openItemSortMenuPos !== null) {
 setOpenItemSortMenuPos(null);
 }

 const viewOrder = { home: 0, semester: 1, subject: 2, calendar: 3, menu: 4 };
 const currentIdx = viewOrder[activeView] ?? 0;
 const targetIdx = viewOrder[targetView] ?? 0;
 const slideDirection = targetIdx >= currentIdx ? 'left' : 'right';

 startTransition(() => {
 if (targetView !== 'subject' && activeSubjectId) {
 setActiveSubjectId(null);
 }

 if (targetView === 'home') {
 if (activeView !== 'home') {
 setViewSlideDir(slideDirection);
 setActiveView('home');
 }
 return;
 }

 if (targetView === 'semester') {
 const semToOpen = targetSem || currentTargetSemester;
 if (semToOpen && semToOpen !== selectedSemester) {
 setSelectedSemester(semToOpen);
 }
 if (activeView !== 'semester') {
 setViewSlideDir(slideDirection);
 setActiveView('semester');
 }
 return;
 }

 if (targetView === 'calendar') {
 if (activeView !== 'calendar') {
 setViewSlideDir(slideDirection);
 setActiveView('calendar');
 }
 return;
 }

 if (targetView === 'menu') {
 if (activeView !== 'menu') {
 setViewSlideDir(slideDirection);
 setActiveView('menu');
 }
 }
 });
 };

 const currentSemesterMeta = useMemo(() => getCurrentSemesterMeta(), []);

 const wizardPastSemesters = useMemo(
 () => buildPastSemestersList(wizardCurrentOrdinal),
 [wizardCurrentOrdinal]
 );

 const createEmptyWizardRow = () => ({
 rowId: `wrow_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
 name: '',
 credits: '',
 grade: 5,
 courseType: 'mandatory'
 });

 const handleOpenPastSemestersWizard = (options = {}) => {
 const isMandatory = Boolean(options && options.mandatory);
 setIsHomePlusMenuOpen(false);
 setIsHomePlusMenuClosing(false);
 const currentCode = getCurrentSemesterCode();
 const detectedOrd = semesterOrdinalMap[currentCode];
 const initialOrd = detectedOrd && detectedOrd >= 2 ? Math.min(8, detectedOrd) : 2;
 setWizardCurrentOrdinal(initialOrd);
 setWizardStepIndex(0);
 setWizardEntriesBySem({});
 setExcelImportTargetSemCode(null);
 setExcelImportError('');
 setIsPastSemestersWizardMandatory(isMandatory);
 setIsPastSemestersWizardOpen(true);
 };

 const ensureWizardRowsForSemester = (semCode) => {
 setWizardEntriesBySem(prev => {
 if (Array.isArray(prev[semCode]) && prev[semCode].length > 0) return prev;
 return {
 ...prev,
 [semCode]: [createEmptyWizardRow()]
 };
 });
 };

 const handleWizardStartStepping = () => {
 if (wizardPastSemesters.length === 0) return;
 const firstSem = wizardPastSemesters[0];
 ensureWizardRowsForSemester(firstSem.code);
 setWizardStepIndex(1);
 };

 const handleWizardGoToStep = (nextStepIdx) => {
 if (nextStepIdx >= 1 && nextStepIdx <= wizardPastSemesters.length) {
 const targetSem = wizardPastSemesters[nextStepIdx - 1];
 if (targetSem) {
 ensureWizardRowsForSemester(targetSem.code);
 }
 }
 setWizardStepIndex(nextStepIdx);
 };

 const handleAddWizardSubjectRow = (semCode) => {
 setWizardEntriesBySem(prev => ({
 ...prev,
 [semCode]: [...(prev[semCode] || []), createEmptyWizardRow()]
 }));
 };

 const handleUpdateWizardSubjectRow = (semCode, rowId, field, value) => {
 setWizardEntriesBySem(prev => ({
 ...prev,
 [semCode]: (prev[semCode] || []).map(r =>
 r.rowId === rowId ? { ...r, [field]: value } : r
 )
 }));
 };

 const detectWizardSemSeriesProposal = (semCode) => {
  const rows = wizardEntriesBySem[semCode] || [];
  if (rows.length < 3) return null;

  const filledCreditIndices = [];
  const emptyCreditIndices = [];
  rows.forEach((r, idx) => {
   const credStr = String(r.credits ?? '').trim();
   if (credStr !== '' && !isNaN(Number(credStr)) && Number(credStr) > 0) {
    filledCreditIndices.push(idx);
   } else if (credStr === '') {
    emptyCreditIndices.push(idx);
   }
  });

  if (filledCreditIndices.length < 2 || emptyCreditIndices.length === 0) return null;
  const c1 = Number(rows[filledCreditIndices[filledCreditIndices.length - 2]].credits);
  const c2 = Number(rows[filledCreditIndices[filledCreditIndices.length - 1]].credits);
  if (c1 !== c2) return null;

  return {
   commonCredits: String(c2),
   affectedCount: emptyCreditIndices.length,
   signature: `wiz_${semCode}_${filledCreditIndices.join(',')}_${c2}_${emptyCreditIndices.length}`
  };
 };

 const handleApplyWizardSemAutoFill = (semCode, proposal) => {
  if (!proposal) return;
  setWizardEntriesBySem(prev => ({
   ...prev,
   [semCode]: (prev[semCode] || []).map(r => {
    const credStr = String(r.credits ?? '').trim();
    if (credStr === '') {
     return { ...r, credits: proposal.commonCredits };
    }
    return r;
   })
  }));
  showToast(`Automatikus kitöltés: ${proposal.affectedCount} sor kreditszáma (${proposal.commonCredits} kr.) kitöltve!`);
 };

 const handleRemoveWizardSubjectRow = (semCode, rowId) => {
 setWizardEntriesBySem(prev => {
 const currentRows = prev[semCode] || [];
 const filtered = currentRows.filter(r => r.rowId !== rowId);
 return {
 ...prev,
 [semCode]: filtered.length > 0 ? filtered : [createEmptyWizardRow()]
 };
 });
 };

 const handleOpenExcelImportGuide = (semCode) => {
 setExcelImportError('');
 setExcelImportTargetSemCode(semCode);
 };

 const handleNeptunExcelFileSelected = async (e) => {
 const file = e.target?.files?.[0];
 if (e.target) {
 e.target.value = '';
 }
 if (!file || !excelImportTargetSemCode) return;

 setIsParsingExcel(true);
 setExcelImportError('');

 try {
 const buffer = await file.arrayBuffer();
 const importedItems = await parseNeptunExcelWorkbook(buffer);

 if (!importedItems || importedItems.length === 0) {
 setExcelImportError(
 'Nem találtunk beolvasható tantárgyakat a fájlban. Ellenőrizd, hogy a Neptun Törzslapból exportált „Felvett tárgyak” Excel fájlt választottad-e ki!'
 );
 return;
 }

 const now = Date.now();
 const newRows = importedItems.map((item, idx) => ({
 rowId: `wrow_xlsx_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
 name: item.name,
 credits: item.credits > 0 ? String(item.credits) : '0',
 grade: item.grade,
 courseType: item.courseType
 }));

 setWizardEntriesBySem(prev => {
 const existing = prev[excelImportTargetSemCode] || [];
 const nonEmptyExisting = existing.filter(r => String(r.name || '').trim() !== '');
 return {
 ...prev,
 [excelImportTargetSemCode]: [...nonEmptyExisting, ...newRows]
 };
 });

 const targetLabel =
 wizardPastSemesters.find(s => s.code === excelImportTargetSemCode)?.fullLabel ||
 excelImportTargetSemCode;
 setExcelImportTargetSemCode(null);
 showToast(`${newRows.length} tárgy sikeresen beolvasva a(z) ${targetLabel} félévhez!`);
 } catch (err) {
 console.error('Neptun Excel feldolgozási hiba:', err);
 setExcelImportError(
 'Hiba történt az Excel fájl beolvasása közben. Kérjük, tölts fel érvényes .xlsx vagy .xls fájlt!'
 );
 } finally {
 setIsParsingExcel(false);
 }
 };

 const handleSavePastSemestersWizard = async () => {
 if (!user || isSavingPastSemesters || wizardPastSemesters.length === 0) return;
 const filledSubjectsCountCheck = wizardPastSemesters.reduce((acc, s) => {
 const rows = wizardEntriesBySem[s.code] || [];
 return acc + rows.filter(r => String(r.name || '').trim() !== '').length;
 }, 0);
 if (isPastSemestersWizardMandatory && filledSubjectsCountCheck === 0) {
 showToast('A továbblépéshez vegyél fel vagy importálj Neptun Excelből legalább 1 korábbi tantárgyat!');
 return;
 }
 setIsSavingPastSemesters(true);

 try {
 const batch = writeBatch(db);
 const now = Date.now();
 let createdSemestersCount = 0;
 let createdSubjectsCount = 0;

 wizardPastSemesters.forEach((pastSem, sIdx) => {
 const alreadyExists =
 savedSemesterDocs.some(d => getCanonicalSemesterCode(d.name) === pastSem.code) ||
 subjects.some(s => getCanonicalSemesterCode(s.semester) === pastSem.code);

 if (!alreadyExists) {
 const semDocId = `sem_${now}_${sIdx}_${Math.random().toString(36).slice(2, 6)}`;
 batch.set(doc(db, 'users', user.uid, 'semesters', semDocId), {
 name: pastSem.code
 });
 createdSemestersCount++;
 }

 const rows = wizardEntriesBySem[pastSem.code] || [];
 rows.forEach((row, rIdx) => {
 const trimmedName = String(row.name || '').trim();
 if (!trimmedName) return;

 const credNum = Math.max(0, Number(row.credits) || 0);
 const gradeNum = Math.min(5, Math.max(1, parseInt(row.grade, 10) || 5));
 const isFailedGrade = gradeNum === 1;
 const subjId = `subj_${now}_${sIdx}_${rIdx}_${Math.random().toString(36).slice(2, 6)}`;

 const payload = {
 id: subjId,
 semester: pastSem.code,
 courseKind: 'regular',
 courseType: row.courseType === 'mandatory_elective' ? 'mandatory_elective' : row.courseType === 'elective' ? 'elective' : 'mandatory',
 disablePointCalc: true,
 isFailed: isFailedGrade,
 name: trimmedName,
 credits: credNum,
 alairasMin: 0,
 megajanlottMin: 59.5,
 megajanlottMinZH: 0,
 totalClasses: 0,
 minAttendanceAlairas: 0,
 minAttendanceAlairasPct: 0,
 minAttendanceMegajanlott: 0,
 minAttendanceMegajanlottPct: 0,
 attendanceSessions: [],
 hasLectures: false,
 totalLectures: 0,
 lectureAttendanceSessions: [],
 manualGrade: String(gradeNum),
 customBuckets: [],
 assessments: []
 };

 batch.set(doc(db, 'users', user.uid, 'subjects', subjId), payload);
 createdSubjectsCount++;
 });
 });

 const currentCode = currentSemesterMeta.code;
 const hasCurrentSem =
 savedSemesterDocs.some(d => getCanonicalSemesterCode(d.name) === currentCode) ||
 subjects.some(s => getCanonicalSemesterCode(s.semester) === currentCode);
 if (!hasCurrentSem) {
 batch.set(doc(db, 'users', user.uid, 'semesters', `sem_${now}_curr`), {
 name: currentCode
 });
 }

 if (isPastSemestersWizardMandatory || !hasCompletedPastSemestersOnboarding) {
 batch.set(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 pastSemestersOnboardingDone: true,
 hasPastSemesters: true,
 pastSemestersOnboardingAt: serverTimestamp()
 },
 { merge: true }
 );
 }

 await batch.commit();

 if (isPastSemestersWizardMandatory || !hasCompletedPastSemestersOnboarding) {
 try {
 localStorage.setItem(`bge_past_sem_onboarding_done_${user.uid}`, 'true');
 } catch {
 // ignore
 }
 setHasCompletedPastSemestersOnboarding(true);
 setHasAnsweredPastSemestersThisSession(true);
 setIsPastSemestersWizardMandatory(false);
 setIsPastSemestersPromptOpen(false);
 }

 setIsPastSemestersWizardOpen(false);
 setWizardStepIndex(0);
 setWizardEntriesBySem({});
 showToast(
 createdSubjectsCount > 0
 ? `${wizardPastSemesters.length} múltbéli félév és ${createdSubjectsCount} tárgy sikeresen mentve!`
 : `${createdSemestersCount} múltbéli félév létrehozva!`
 );
 } catch (err) {
 alert('Hiba a múltbéli félévek mentésekor: ' + err.message);
 } finally {
 setIsSavingPastSemesters(false);
 }
 };

 const generatedSemesterPreview = useMemo(() => {
 const base = buildSemesterFromStartInput(newSemesterStartYear, newSemesterSeason);
 if (!base) return null;
 let ordinal = semesters.length + 1;
 const newLin = getSemesterLinearIndex(base.code);
 if (newLin !== null && semesters.length > 0) {
 const firstSem = semesters[0];
 const firstLin = getSemesterLinearIndex(firstSem);
 const firstOrd = semesterOrdinalMap[firstSem] || 1;
 if (firstLin !== null) {
 ordinal = Math.max(1, firstOrd + (newLin - firstLin));
 }
 } else if (semesters.length === 0) {
 ordinal = 1;
 }
 return {
 ...base,
 ordinal,
 fullLabel: `${base.code} (${ordinal}. félév)`
 };
 }, [newSemesterStartYear, newSemesterSeason, semesters, semesterOrdinalMap]);

 const isGeneratedSemesterDuplicate = Boolean(
 generatedSemesterPreview &&
 semesters.some(s => getCanonicalSemesterCode(s) === generatedSemesterPreview.code)
 );

 const editSemesterPreview = useMemo(() => {
 const base = buildSemesterFromStartInput(editSemesterStartYear, editSemesterSeason);
 if (!base) return null;
 let ordinal = semesterOrdinalMap[editingSemesterOldName] || 1;
 const newLin = getSemesterLinearIndex(base.code);
 const otherSemesters = semesters.filter(s => s !== editingSemesterOldName);
 if (newLin !== null && otherSemesters.length > 0) {
 const refSem = otherSemesters[0];
 const refLin = getSemesterLinearIndex(refSem);
 const refOrd = semesterOrdinalMap[refSem] || 1;
 if (refLin !== null) {
 ordinal = Math.max(1, refOrd + (newLin - refLin));
 }
 }
 return {
 ...base,
 ordinal,
 fullLabel: `${base.code} (${ordinal}. félév)`
 };
 }, [editSemesterStartYear, editSemesterSeason, editingSemesterOldName, semesters, semesterOrdinalMap]);

 const isEditSemesterDuplicate = Boolean(
 editingSemesterOldName &&
 editSemesterPreview &&
 editSemesterPreview.code !== getCanonicalSemesterCode(editingSemesterOldName) &&
 semesters.some(s => getCanonicalSemesterCode(s) === editSemesterPreview.code)
 );

 const showToast = (msg) => {
 setTemplateToast(msg);
 setTimeout(() => {
 setTemplateToast(prev => (prev === msg ? '' : prev));
 }, 3400);
 };

 const handleCopyLink = async () => {
 const url = window.location.href;
 const fallbackCopy = () => {
 const ta = document.createElement('textarea');
 ta.value = url;
 ta.style.position = 'fixed';
 ta.style.opacity = '0';
 document.body.appendChild(ta);
 ta.focus();
 ta.select();
 document.execCommand('copy');
 document.body.removeChild(ta);
 };

 try {
 if (navigator.clipboard && navigator.clipboard.writeText) {
 await navigator.clipboard.writeText(url);
 } else {
 fallbackCopy();
 }
 } catch {
 fallbackCopy();
 }
 setLinkCopied(true);
 setTimeout(() => setLinkCopied(false), 2500);
 };

 const handleLogin = async () => {
 try {
 await signInWithPopup(auth, googleProvider);
 } catch (err) {
 const msg = err?.message || '';
 if (msg.includes('initial state') || msg.includes('sessionStorage') || inAppBrowser) {
 alert('A Google-bejelentkezés az alkalmazáson belüli böngészőben nem támogatott. Másold ki a linket, és nyisd meg Safariban vagy Chrome-ban!');
 } else {
 alert('Bejelentkezési hiba: ' + msg);
 }
 }
 };

 const handleLogout = async () => {
 setIsEditingNickname(false);
 clearLocalCachesByPrefix('bge_cache_');
 await signOut(auth);
 };

 const handleAddSemester = async (e) => {
 e.preventDefault();
 if (!user || !generatedSemesterPreview || isGeneratedSemesterDuplicate) return;
 const code = generatedSemesterPreview.code;
 const semId = `sem_${Date.now()}`;
 await setDoc(doc(db, 'users', user.uid, 'semesters', semId), { name: code });
 setSelectedSemester(code);
 setIsSemesterModalOpen(false);
 showToast(`„${generatedSemesterPreview.fullLabel}” félév létrehozva!`);
 };

 const handleOpenEditSemester = (semName) => {
 const extracted = extractSemesterEditInputs(semName);
 setEditingSemesterOldName(semName);
 setEditSemesterStartYear(extracted.startYear);
 setEditSemesterSeason(extracted.season);
 };

 const handleUpdateSemester = async (e) => {
 e.preventDefault();
 if (!user || !editingSemesterOldName || !editSemesterPreview || isEditSemesterDuplicate || isUpdatingSemester) return;
 const oldName = editingSemesterOldName;
 const newCode = editSemesterPreview.code;

 if (oldName === newCode) {
 setEditingSemesterOldName(null);
 return;
 }

 setIsUpdatingSemester(true);
 try {
 const batch = writeBatch(db);

 subjects
 .filter(s => s.semester === oldName)
 .forEach(subj => {
 batch.update(doc(db, 'users', user.uid, 'subjects', subj.id), { semester: newCode });
 });

 const matchingSemDocs = savedSemesterDocs.filter(d => d.name === oldName);
 if (matchingSemDocs.length > 0) {
 matchingSemDocs.forEach(semDoc => {
 batch.update(doc(db, 'users', user.uid, 'semesters', semDoc.id), { name: newCode });
 });
 } else {
 batch.set(doc(db, 'users', user.uid, 'semesters', `sem_${Date.now()}`), { name: newCode });
 }

 await batch.commit();

 if (selectedSemester === oldName) {
 setSelectedSemester(newCode);
 }
 setEditingSemesterOldName(null);
 showToast(`Félév módosítva: „${editSemesterPreview.fullLabel}”`);
 } catch (err) {
 alert('Hiba a félév módosításakor: ' + err.message);
 } finally {
 setIsUpdatingSemester(false);
 }
 };

 const handleConfirmDeleteSemester = async () => {
 if (!user || !semesterToDelete || isDeletingSemester) return;
 const targetSem = semesterToDelete;
 const targetLabel = formatSemesterLabel(targetSem);
 setIsDeletingSemester(true);

 try {
 const batch = writeBatch(db);

 subjects
 .filter(s => s.semester === targetSem)
 .forEach(subj => {
 batch.delete(doc(db, 'users', user.uid, 'subjects', subj.id));
 });

 savedSemesterDocs
 .filter(d => d.name === targetSem)
 .forEach(semDoc => {
 batch.delete(doc(db, 'users', user.uid, 'semesters', semDoc.id));
 });

 await batch.commit();

 if (activeSubjectId && subjects.some(s => s.id === activeSubjectId && s.semester === targetSem)) {
 setActiveSubjectId(null);
 if (activeView === 'subject') {
 setActiveView('semester');
 }
 }

 if (selectedSemester === targetSem) {
 const remaining = semesters.filter(s => s !== targetSem);
 setSelectedSemester(remaining[0] || '');
 if (activeView === 'semester' || activeView === 'subject') {
 setActiveView('home');
 }
 }

 setSemesterToDelete(null);
 showToast(`„${targetLabel}” félév és minden adata törölve.`);
 } catch (err) {
 alert('Hiba a félév törlésekor: ' + err.message);
 } finally {
 setIsDeletingSemester(false);
 }
 };

 useEffect(() => {
 document.documentElement.style.filter = monochrome ? 'grayscale(100%)' : '';
 return () => {
 document.documentElement.style.filter = '';
 };
 }, [monochrome]);

 const buildSanitizedTemplate = (subj) => {
 const sanitizedBuckets = (subj.customBuckets || []).map(b => ({
 id: b.id,
 title: b.title,
 maxPoints: b.maxPoints ?? null
 }));

 const sanitizedAssessments = (subj.assessments || [])
 .filter(a => a && a.category !== 'Pluszpont')
 .map(a => ({
 id: a.id,
 category: a.category,
 title: String(a.title || '').trim(),
 date: '',
 time: '',
 max: a.max !== undefined && a.max !== null && a.max !== ''
 ? Number(a.max)
 : null,
 achieved: null,
 ...(a.category === 'ZH' ? { bonusPoints: null } : {}),
 ...(a.category === 'Egyeb' ? { bucketId: a.bucketId || null } : {})
 }));

 const totalClasses = Math.max(0, Number(subj.totalClasses ?? (subj.attendanceSessions || []).length) || 0);
 const sanitizedSessions = Array.from({ length: totalClasses }, (_, idx) => ({
 id: `att_${idx + 1}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 }));

 const hasLectures = subj.hasLectures !== false;
 const totalLectures = hasLectures ? totalClasses : 0;
 const sanitizedLectureSessions = hasLectures
 ? Array.from({ length: totalLectures }, (_, idx) => ({
 id: `lec_${idx + 1}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 }))
 : [];

 const rawSem = subj.semester || '';
 const ord = semesterOrdinalMap[rawSem] ?? parseExplicitSemesterOrdinal(rawSem);

 return {
 id: subj.id,
 sourceSemester: getCanonicalSemesterCode(rawSem),
 sourceSemesterOrdinal: ord || null,
 courseKind: subj.courseKind || 'regular',
 courseType: subj.courseType || 'mandatory',
 name: subj.name,
 credits: Number(subj.credits) || 0,
 alairasMin: Number(subj.alairasMin) || 0,
 megajanlottMin: subj.megajanlottMin !== undefined && subj.megajanlottMin !== null && subj.megajanlottMin !== ''
 ? Number(subj.megajanlottMin)
 : 59.5,
 megajanlottMinZH: Number(subj.megajanlottMinZH) || 0,
 totalClasses,
 minAttendanceAlairas: Number(subj.minAttendanceAlairas) || 0,
 minAttendanceAlairasPct: subj.minAttendanceAlairasPct !== undefined && subj.minAttendanceAlairasPct !== null && subj.minAttendanceAlairasPct !== ''
 ? Number(subj.minAttendanceAlairasPct)
 : (deriveAttendancePct(subj.minAttendanceAlairas, totalClasses) || 0),
 minAttendanceMegajanlott: Number(subj.minAttendanceMegajanlott) || 0,
 minAttendanceMegajanlottPct: subj.minAttendanceMegajanlottPct !== undefined && subj.minAttendanceMegajanlottPct !== null && subj.minAttendanceMegajanlottPct !== ''
 ? Number(subj.minAttendanceMegajanlottPct)
 : (deriveAttendancePct(subj.minAttendanceMegajanlott, totalClasses) || 0),
 attendanceSessions: sanitizedSessions,
 hasLectures,
 totalLectures,
 lectureAttendanceSessions: sanitizedLectureSessions,
 customBuckets: sanitizedBuckets,
 assessments: sanitizedAssessments,
 updatedAt: new Date().toISOString(),
 updatedAtMs: Date.now()
 };
 };

 const handlePublishTemplate = async (subj) => {
 if (!isAdmin || !subj) return;
 try {
 const payload = buildSanitizedTemplate(subj);
 await setDoc(doc(db, 'subjectTemplates', subj.id), payload);
 await fetchTemplates(true);
 showToast(`„${subj.name}” sablon közzétéve/frissítve — mindenkinél automatikusan frissül adatvesztés nélkül!`);
 } catch (err) {
 alert('Hiba a sablon mentésekor: ' + err.message);
 }
 };

 const handlePublishSemesterTemplates = async () => {
 if (!isAdmin || semesterSubjects.length === 0) return;
 try {
 const batch = writeBatch(db);
 semesterSubjects.forEach(subj => {
 const payload = buildSanitizedTemplate(subj);
 batch.set(doc(db, 'subjectTemplates', subj.id), payload);
 });
 await batch.commit();
 await fetchTemplates(true);
 showToast(`${semesterSubjects.length} tárgysablon közzétéve/frissítve — mindenkinél automatikusan frissül adatvesztés nélkül!`);
 } catch (err) {
 alert('Hiba a sablonok mentésekor: ' + err.message);
 }
 };

 const handleDeleteTemplate = async (tplId, tplName) => {
 if (!isAdmin) return;
 if (!confirm(`Biztosan törlöd a(z) „${tplName}” sablont mindenki elől?`)) return;
 await deleteDoc(doc(db, 'subjectTemplates', tplId));
 await fetchTemplates(true);
 showToast(`„${tplName}” sablon törölve.`);
 };

 const isTemplateAlreadyTaken = (tpl) => {
  if (!tpl) return false;
  const targetSemester = editingSubject?.semester || selectedSemester || semesters[0] || getCurrentSemesterCode();
  const targetCanonicalSem = getCanonicalSemesterCode(targetSemester);
  const addedKey = `${targetCanonicalSem || targetSemester}__${tpl.id}`;
  if (addedTemplateIds[addedKey]) return true;

  const tplNameKey = normalizeTemplateMatchKey(tpl.name);
  const tplCourseKind = tpl.courseKind || 'regular';
  return subjects.some(s => {
   if (!s) return false;
   const subjCanonicalSem = getCanonicalSemesterCode(s.semester);
   const isSameSemester = targetCanonicalSem && subjCanonicalSem
    ? subjCanonicalSem === targetCanonicalSem
    : (s.semester || '') === targetSemester;
   if (!isSameSemester) return false;

   if (!tpl.isWebScrapedMajor && s.templateId && s.templateId === tpl.id) return true;
   return (
    tplNameKey !== '' &&
    normalizeTemplateMatchKey(s.name) === tplNameKey &&
    (s.courseKind || 'regular') === tplCourseKind
   );
  });
 };

 const handleCreateFromTemplate = async (tpl) => {
 if (!user || !tpl) return;
 if (isTemplateAlreadyTaken(tpl)) {
 showToast(`A(z) „${tpl.name}” tantárgy ebben a félévben már fel van véve!`);
 return;
 }
 const now = Date.now();
 const rand = () => Math.random().toString(36).slice(2, 6);
 const newSubjId = `subj_${now}_${rand()}`;
 const targetSemester = editingSubject?.semester || selectedSemester || semesters[0] || getCurrentSemesterCode();

 const bucketIdMap = {};
 const newBuckets = (tpl.customBuckets || []).map((b, i) => {
 const newBId = `bucket_${now}_${i}_${rand()}`;
 bucketIdMap[b.id] = newBId;
 return {
 id: newBId,
 templateBucketId: b.id,
 title: b.title,
 maxPoints: b.maxPoints ?? null
 };
 });

 const newAssessments = (tpl.assessments || [])
 .filter(a => a && a.category !== 'Pluszpont')
 .map((a, i) => ({
 id: `item_${now}_${i}_${rand()}`,
 templateItemId: a.id,
 category: a.category,
 title: a.title,
 date: '',
 time: '',
 max: a.max !== undefined && a.max !== null && a.max !== ''
 ? Number(a.max)
 : null,
 achieved: null,
 ...(a.category === 'ZH' ? { bonusPoints: null } : {}),
 ...(a.category === 'Egyeb'
 ? { bucketId: a.bucketId && bucketIdMap[a.bucketId] ? bucketIdMap[a.bucketId] : null }
 : {})
 }));

 const totalClasses = Math.max(0, Number(tpl.totalClasses) || 0);
 const newSessions = Array.from({ length: totalClasses }, (_, idx) => ({
 id: `att_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 }));

 const hasLectures = tpl.hasLectures !== false;
 const totalLectures = hasLectures ? totalClasses : 0;
 const newLectureSessions = hasLectures
 ? Array.from({ length: totalLectures }, (_, idx) => ({
 id: `lec_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 }))
 : [];

 const tplUpdatedMs = typeof tpl.updatedAtMs === 'number'
 ? tpl.updatedAtMs
 : (Date.parse(tpl.updatedAt || '') || Date.now());
 const payload = {
 id: newSubjId,
 ...(tpl.isWebScrapedMajor ? {} : { templateId: tpl.id, templateSyncedAtMs: tplUpdatedMs }),
 semester: targetSemester,
 courseKind: tpl.courseKind || 'regular',
 courseType: tpl.courseType || 'mandatory',
 disablePointCalc: false,
 isFailed: false,
 name: tpl.name,
 credits: Number(tpl.credits) || 0,
 alairasMin: Number(tpl.alairasMin) || 0,
 megajanlottMin: tpl.megajanlottMin !== undefined && tpl.megajanlottMin !== null && tpl.megajanlottMin !== ''
 ? Number(tpl.megajanlottMin)
 : 59.5,
 megajanlottMinZH: Number(tpl.megajanlottMinZH) || 0,
 totalClasses,
 minAttendanceAlairas: tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceAlairasPct)
 : (Number(tpl.minAttendanceAlairas) || 0),
 minAttendanceAlairasPct: tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? Number(tpl.minAttendanceAlairasPct)
 : (deriveAttendancePct(tpl.minAttendanceAlairas, totalClasses) || 0),
 minAttendanceMegajanlott: tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceMegajanlottPct)
 : (Number(tpl.minAttendanceMegajanlott) || 0),
 minAttendanceMegajanlottPct: tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? Number(tpl.minAttendanceMegajanlottPct)
 : (deriveAttendancePct(tpl.minAttendanceMegajanlott, totalClasses) || 0),
 attendanceSessions: newSessions,
 hasLectures,
 totalLectures,
 lectureAttendanceSessions: newLectureSessions,
 manualGrade: '',
 customBuckets: newBuckets,
 assessments: newAssessments
 };

 await setDoc(doc(db, 'users', user.uid, 'subjects', newSubjId), payload);
 setSelectedSemester(targetSemester);
 const targetCanonicalSem = getCanonicalSemesterCode(targetSemester);
 setAddedTemplateIds(prev => ({ ...prev, [`${targetCanonicalSem || targetSemester}__${tpl.id}`]: true }));
 showToast(
 shouldShowTemplateWarning
 ? `„${tpl.name}” felvéve! Nézd át a hivatalos, jelenlegi félévedre vonatkozó tantárgyleírás / tárgyteljesítési feltételeket, és ha szükséges, módosítsd a tárgy Beállítások menüjén belül!`
 : `„${tpl.name}” sikeresen felvéve!`
 );
 };

 const handleToggleCourseType = async (subj) => {
 if (!user || !subj) return;
 const cur = subj.courseType || 'mandatory';
 const nextType = cur === 'mandatory' ? 'mandatory_elective' : cur === 'mandatory_elective' ? 'elective' : 'mandatory';
 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
 courseType: nextType
 });
 showToast(
 `„${subj.name}” besorolása: ${nextType === 'mandatory_elective' ? 'Kötelezően választott' : nextType === 'elective' ? 'Szabadon választott' : 'Kötelező'}`
 );
 };

 const handleToggleSubjectFailed = async (subj) => {
 if (!user || !subj) return;
 const nextFailed = !subj.isFailed;
 const updateData = { isFailed: nextFailed };
 if (subj.disablePointCalc) {
 if (nextFailed) {
 updateData.manualGrade = '1';
 } else if (String(subj.manualGrade || '') === '1') {
 updateData.manualGrade = '';
 }
 }
 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), updateData);
 showToast(
 nextFailed
 ? `„${subj.name}” megjelölve „Tárgy nem lett teljesítve” állapotként (nem számít az átlagba).`
 : `„${subj.name}” „Tárgy nem lett teljesítve” jelölése visszavonva.`
 );
 };

 const getEffectiveScore = (assessment) => {
 if (isSim && simScores[assessment.id] !== undefined && simScores[assessment.id] !== '') {
 return Number(simScores[assessment.id]);
 }
 return assessment.achieved;
 };

 const getEffectiveManualGrade = (subj) => {
 if (isSim && Object.prototype.hasOwnProperty.call(simManualGrades, subj.id)) {
 return simManualGrades[subj.id];
 }
 return subj.manualGrade || '';
 };

 const calcStats = (subj) => {
 const isIntensiveCourse = subj.courseKind === 'intensive' || Boolean(subj.isIntensive);
 const isExamCourse = subj.courseKind === 'exam' && !isIntensiveCourse;
 const disablePointCalc = Boolean(subj.disablePointCalc);
 let zhElert = 0, zhMax = 0;
 const assessments = toArraySafe(subj.assessments);
 const customBuckets = toArraySafe(subj.customBuckets);

 const zhAssessments = assessments.filter(a => a.category === 'ZH');
 zhAssessments.forEach(a => {
 const val = getEffectiveScore(a);
 const hasScore = val !== null && val !== undefined && val !== '' && !isNaN(val);
 const basePts = hasScore ? Number(val) : 0;
 const bonusPts = (a.bonusPoints !== null && a.bonusPoints !== undefined && a.bonusPoints !== '' && !isNaN(a.bonusPoints))
 ? Number(a.bonusPoints)
 : 0;
 const max = (a.max !== null && a.max !== undefined && a.max !== '') ? (Number(a.max) || 0) : 0;
 zhElert += basePts + bonusPts;
 zhMax += max;
 });

 const sortCfg = subj.assessmentSortConfig || {};
 const pluszItems = sortCollectorItems(
 assessments.filter(a => a.category === 'Pluszpont'),
 sortCfg['Pluszpont'],
 getEffectiveScore
 );
 const pluszEval = evaluateCappedItems(pluszItems, BONUS_POINTS_CAP, getEffectiveScore);
 const pluszElert = pluszEval.countedElert;
 const pluszMax = pluszItems.some(a => a.max !== null && a.max !== undefined && a.max !== '' && Number(a.max) > 0)
 ? BONUS_POINTS_CAP
 : 0;

 let egyebElert = 0;
 let egyebMax = 0;
 const bucketStatsMap = {};

 customBuckets.forEach(bucket => {
 const bItems = sortCollectorItems(
 assessments.filter(a => a.category === 'Egyeb' && a.bucketId === bucket.id),
 sortCfg[`bucket_${bucket.id}`],
 getEffectiveScore
 );
 const bEval = evaluateCappedItems(bItems, bucket.maxPoints, getEffectiveScore);
 bucketStatsMap[bucket.id] = bEval;
 egyebElert += bEval.countedElert;
 egyebMax += bEval.effectiveMax;
 });

 const validBucketIds = new Set(customBuckets.map(b => b.id));
 const unassignedEgyebItems = sortCollectorItems(
 assessments.filter(
 a => a.category === 'Egyeb' && (!a.bucketId || !validBucketIds.has(a.bucketId))
 ),
 sortCfg['unassigned'],
 getEffectiveScore
 );
 const unassignedEgyebEval = evaluateCappedItems(unassignedEgyebItems, null, getEffectiveScore);
 egyebElert = +(egyebElert + unassignedEgyebEval.countedElert).toFixed(2);
 egyebMax = +(egyebMax + unassignedEgyebEval.effectiveMax).toFixed(2);

 const regularOsszElert = +(zhElert + pluszElert + egyebElert).toFixed(2);
 const regularOsszMax = +(zhMax + pluszMax + egyebMax).toFixed(2);

 const noAttendance = isExamCourse || isIntensiveCourse || disablePointCalc;
 const hasLectures = !noAttendance && subj.hasLectures !== false;

 const sessions = noAttendance ? [] : toArraySafe(subj.attendanceSessions);
 const totalClasses = noAttendance ? 0 : (Number(subj.totalClasses ?? sessions.length) || 0);
 const presentCount = noAttendance ? 0 : sessions.filter(s => s.status === 'present').length;
 const absentCount = noAttendance ? 0 : sessions.filter(s => s.status === 'absent').length;
 const minAttAlairas = noAttendance ? 0 : (Number(subj.minAttendanceAlairas) || 0);
 const minAttMegajanlott = (noAttendance || isIntensiveCourse) ? 0 : (Number(subj.minAttendanceMegajanlott) || 0);

 const lectureSessions = hasLectures ? toArraySafe(subj.lectureAttendanceSessions) : [];
 const totalLectures = hasLectures ? totalClasses : 0;
 const lecturePresentCount = hasLectures ? lectureSessions.filter(s => s.status === 'present').length : 0;
 const lectureAbsentCount = hasLectures ? lectureSessions.filter(s => s.status === 'absent').length : 0;

 const hasRecordedAttendance = sessions.some(s => s.status !== null);
 const maxAllowedAbsencesAlairas = totalClasses - minAttAlairas;
 const attendanceAlairasPossible = totalClasses === 0 || absentCount <= maxAllowedAbsencesAlairas;
 const attendanceAlairasMet = totalClasses === 0 || presentCount >= minAttAlairas || (!hasRecordedAttendance && minAttAlairas === 0);

 const maxAllowedAbsencesMegajanlott = totalClasses - minAttMegajanlott;
 const attendanceMegajanlottPossible = totalClasses === 0 || absentCount <= maxAllowedAbsencesMegajanlott;

 const effectiveAlairasMin = isExamCourse ? 0 : getEffectiveThreshold(subj.alairasMin);
 const firstZh = !isExamCourse ? (zhAssessments[0] || null) : null;
 const firstZhEff = firstZh ? getEffectiveScore(firstZh) : null;
 const firstZhHasScore = firstZhEff !== null && firstZhEff !== undefined && firstZhEff !== '' && !isNaN(Number(firstZhEff));
 const firstZhBonus = (firstZh && firstZh.bonusPoints !== null && firstZh.bonusPoints !== undefined && firstZh.bonusPoints !== '' && !isNaN(Number(firstZh.bonusPoints)))
 ? Number(firstZh.bonusPoints)
 : 0;
 const firstZhMax = (firstZh && firstZh.max !== null && firstZh.max !== undefined && firstZh.max !== '' && Number(firstZh.max) > 0)
 ? Number(firstZh.max)
 : 0;
 const firstZhPassed50Pct = Boolean(
 firstZhHasScore &&
 firstZhMax > 0 &&
 ((Number(firstZhEff) + firstZhBonus) / firstZhMax) >= 0.5
 );

 const alairasPontOk = regularOsszElert >= effectiveAlairasMin || firstZhPassed50Pct;
 const alairasTeljesul = isExamCourse ? true : (alairasPontOk && attendanceAlairasPossible);
 const alairasHianyzik = alairasPontOk ? 0 : Math.max(0, +(effectiveAlairasMin - regularOsszElert).toFixed(2));

 const megajanlottMin = (isExamCourse || isIntensiveCourse)
 ? 59.5
 : (subj.megajanlottMin !== undefined && subj.megajanlottMin !== null && subj.megajanlottMin !== ''
 ? Number(subj.megajanlottMin)
 : 59.5);
 const effectiveMegajanlottMin = getEffectiveThreshold(megajanlottMin);
 const megajanlottMinZH = (isExamCourse || isIntensiveCourse) ? 0 : (Number(subj.megajanlottMinZH) || 0);
 const effectiveMegajanlottMinZH = getEffectiveThreshold(megajanlottMinZH);

 const megajanlottPontOk = effectiveMegajanlottMin > 0 && regularOsszElert >= effectiveMegajanlottMin;
 const megajanlottZHOk = zhElert >= effectiveMegajanlottMinZH;
 const megajanlottTeljesul = alairasTeljesul && megajanlottPontOk && megajanlottZHOk && attendanceMegajanlottPossible;

 const megajanlottHianyzik = Math.max(0, +(effectiveMegajanlottMin - regularOsszElert).toFixed(2));
 const megajanlottZHHianyzik = Math.max(0, +(effectiveMegajanlottMinZH - zhElert).toFixed(2));
 const megajanlottEffectiveHianyzik = (!isExamCourse && megajanlottMinZH > 0)
 ? Math.max(megajanlottHianyzik, megajanlottZHHianyzik)
 : megajanlottHianyzik;

 const zhTotalCount = (!disablePointCalc && !isExamCourse) ? zhAssessments.length : 0;
 const zhWrittenCount = (!disablePointCalc && !isExamCourse)
 ? zhAssessments.filter(a => {
 const v = getEffectiveScore(a);
 return v !== null && v !== undefined && v !== '' && !isNaN(Number(v));
 }).length
 : 0;
 const allZhsFilled = zhTotalCount > 0 && zhWrittenCount === zhTotalCount;

 const effectiveManualGrade = getEffectiveManualGrade(subj);
 const hasManualGrade = Boolean(effectiveManualGrade && !isNaN(parseInt(effectiveManualGrade, 10)));
 const isSimulatedGrade = Boolean(
 isSim &&
 Object.prototype.hasOwnProperty.call(simManualGrades, subj.id) &&
 simManualGrades[subj.id] !== ''
 );

 const subjCanonicalSem = getCanonicalSemesterCode(subj.semester);
 const pendingJokerEntry =
 (subj.semester && jokerPendingBySem[subj.semester]) ||
 (subjCanonicalSem && jokerPendingBySem[subjCanonicalSem]) ||
 null;
 const hasPendingJokerForSubject = Boolean(
 !disablePointCalc &&
 !isExamCourse &&
 pendingJokerEntry &&
 pendingJokerEntry.subjectId === subj.id &&
 pendingJokerEntry.assessmentId &&
 zhAssessments.some(a => a.id === pendingJokerEntry.assessmentId && !a.isJokerRewritten)
 );
 const pendingJokerZhObj = hasPendingJokerForSubject
 ? (zhAssessments.find(a => a.id === pendingJokerEntry.assessmentId) || null)
 : null;
 const pendingJokerZhTitle = pendingJokerZhObj ? (pendingJokerZhObj.title || 'ZH') : '';
 const pendingJokerCurrentRaw = pendingJokerZhObj ? getEffectiveScore(pendingJokerZhObj) : null;
 const pendingJokerCurrentAchieved =
 pendingJokerCurrentRaw !== null && pendingJokerCurrentRaw !== undefined && pendingJokerCurrentRaw !== '' && !isNaN(Number(pendingJokerCurrentRaw))
 ? Number(pendingJokerCurrentRaw)
 : 0;
 const pendingJokerTargetScoreForZhMin =
 hasPendingJokerForSubject && megajanlottZHHianyzik > 0
 ? +(pendingJokerCurrentAchieved + megajanlottZHHianyzik).toFixed(2)
 : null;

 const autoFailedByNoSignature = Boolean(
 !disablePointCalc &&
 !isExamCourse &&
 !hasManualGrade &&
 !hasPendingJokerForSubject &&
 ((allZhsFilled && !alairasPontOk) || !attendanceAlairasPossible)
 );

 const needsAutoExam = Boolean(
 !disablePointCalc &&
 !isExamCourse &&
 !hasPendingJokerForSubject &&
 allZhsFilled &&
 alairasTeljesul &&
 (!megajanlottZHOk || !megajanlottPontOk)
 );

 const autoExamHistory = Array.isArray(subj.autoExamHistory) ? subj.autoExamHistory : [];
 const autoExamAttemptCount = needsAutoExam ? (autoExamHistory.length + 1) : 0;
 const autoExamRaw = needsAutoExam
 ? getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore })
 : null;
 const hasAutoExamScore =
 needsAutoExam &&
 autoExamRaw !== null &&
 autoExamRaw !== undefined &&
 autoExamRaw !== '' &&
 !isNaN(Number(autoExamRaw));
 const autoExamBonusNum = (subj.autoExamBonusPoints !== null && subj.autoExamBonusPoints !== undefined && subj.autoExamBonusPoints !== '' && !isNaN(Number(subj.autoExamBonusPoints)))
 ? Number(subj.autoExamBonusPoints)
 : 0;
 const autoExamScoreNum = hasAutoExamScore ? +(Number(autoExamRaw) + autoExamBonusNum).toFixed(2) : 0;
 const canRewriteAutoExam = Boolean(
 needsAutoExam &&
 hasAutoExamScore &&
 autoExamScoreNum < 59.5 &&
 autoExamAttemptCount < 3
 );

 // For exam courses ('vizsgakurzus'), newest attempt is at the top (index 0) and older rewritten attempts are stored below
 const examAttemptsAll = isExamCourse ? (zhAssessments.length > 0 ? zhAssessments : assessments) : [];
 const examAttemptCount = isExamCourse ? examAttemptsAll.length : 0;
 const examItem = isExamCourse ? (examAttemptsAll[0] || null) : null;
 const examItemRaw = examItem ? getEffectiveScore(examItem) : null;
 const hasExamScore =
 isExamCourse &&
 examItemRaw !== null &&
 examItemRaw !== undefined &&
 examItemRaw !== '' &&
 !isNaN(Number(examItemRaw));
 const examItemBonusNum = (examItem && examItem.bonusPoints !== null && examItem.bonusPoints !== undefined && examItem.bonusPoints !== '' && !isNaN(Number(examItem.bonusPoints)))
 ? Number(examItem.bonusPoints)
 : 0;
 const examScoreNum = hasExamScore ? +(Number(examItemRaw) + examItemBonusNum).toFixed(2) : 0;
 const canRewriteExamCourse = Boolean(
 isExamCourse &&
 examItem &&
 hasExamScore &&
 examScoreNum < 59.5 &&
 examAttemptCount < 3
 );

 const canUndoExamCourseRewrite = Boolean(
 !disablePointCalc &&
 !hasManualGrade &&
 isExamCourse &&
 examAttemptCount > 1 &&
 !hasExamScore
 );

 const canUndoAutoExamRewrite = Boolean(
 !disablePointCalc &&
 !hasManualGrade &&
 needsAutoExam &&
 autoExamAttemptCount > 1 &&
 !hasAutoExamScore
 );

 const isExamAwaitingRewrite = Boolean(
 canUndoExamCourseRewrite || canUndoAutoExamRewrite
 );

 const osszElert = isExamCourse
 ? +examScoreNum.toFixed(2)
 : needsAutoExam
 ? +autoExamScoreNum.toFixed(2)
 : regularOsszElert;

 const autoExamMax = 100;
 const examCourseMax = 100;

 const osszMax = isExamCourse
 ? examCourseMax
 : needsAutoExam
 ? autoExamMax
 : regularOsszMax;

 const effectiveOfferMin = (isExamCourse || needsAutoExam) ? 59.5 : (effectiveMegajanlottMin || 59.5);
 const nextOfferedMilestone = getNextOfferedGradeMilestone(osszElert, effectiveOfferMin);

 const passedByExam =
 !disablePointCalc &&
 !hasManualGrade &&
 ((isExamCourse && hasExamScore && examScoreNum >= 59.5) ||
 (needsAutoExam && hasAutoExamScore && autoExamScoreNum >= 59.5));

 const autoFailedByExam =
 !disablePointCalc &&
 !hasManualGrade &&
 ((isExamCourse && hasExamScore && examScoreNum < 59.5) ||
 (needsAutoExam && hasAutoExamScore && autoExamScoreNum < 59.5));

 const isManualGradeOne = hasManualGrade && parseInt(effectiveManualGrade, 10) === 1;
 const isFailed =
 !isExamAwaitingRewrite &&
 (((!isSim && Boolean(subj.isFailed)) && !passedByExam) ||
 isManualGradeOne ||
 autoFailedByNoSignature ||
 autoFailedByExam);
 const isGradeOnlyCard = disablePointCalc || (!isFailed && hasManualGrade) || (isFailed && isManualGradeOne);

 let progressLabel = null;
 let progressStage = 'pending';
 let projectedGrade = null;

 if (isFailed) {
 projectedGrade = null;
 progressLabel = 'Tárgy nem lett teljesítve';
 progressStage = 'failed';
 } else if (hasManualGrade) {
 projectedGrade = parseInt(effectiveManualGrade, 10);
 progressLabel = isSimulatedGrade ? `Jegy: ${projectedGrade} (Szim.)` : `Jegy: ${projectedGrade}`;
 progressStage = 'offered';
 } else if (disablePointCalc) {
 projectedGrade = null;
 progressLabel = 'Nincs jegy';
 progressStage = 'pending';
 } else if (isExamCourse) {
 if (hasExamScore && examScoreNum >= 59.5) {
 projectedGrade = getGradeFromScore(examScoreNum);
 progressLabel = `Vizsgajegy: ${projectedGrade}`;
 progressStage = 'offered';
 } else if (examAttemptCount > 1) {
 progressLabel = `${examAttemptCount}. vizsga (várakozik)`;
 progressStage = 'exam';
 } else {
 progressLabel = null;
 progressStage = 'pending';
 }
 } else if (needsAutoExam) {
 if (hasAutoExamScore && autoExamScoreNum >= 59.5) {
 projectedGrade = getGradeFromScore(autoExamScoreNum);
 progressLabel = `Vizsgajegy: ${projectedGrade}`;
 progressStage = 'offered';
 } else if (autoExamAttemptCount > 1) {
 progressLabel = `${autoExamAttemptCount}. vizsga (várakozik)`;
 progressStage = 'exam';
 } else {
 progressLabel = 'Vizsga';
 progressStage = 'exam';
 }
 } else if (megajanlottTeljesul) {
 projectedGrade = getGradeFromScore(regularOsszElert);
 progressLabel = `Megajánlott: ${projectedGrade}`;
 progressStage = 'offered';
 } else if (hasPendingJokerForSubject) {
 progressLabel = `Joker ZH várakozik (${pendingJokerZhTitle})`;
 progressStage = 'joker_pending';
 } else if (alairasTeljesul) {
 progressLabel = 'Vizsga';
 progressStage = 'exam';
 } else {
 progressLabel = 'Folyamatban';
 progressStage = 'pending';
 }

 const isCompletedByOfferedGrade = Boolean(
 !isFailed &&
 !disablePointCalc &&
 !isExamCourse &&
 !needsAutoExam &&
 !hasPendingJokerForSubject &&
 allZhsFilled &&
 megajanlottTeljesul &&
 projectedGrade !== null &&
 projectedGrade >= 2
 );
 const isCompletedByExam = Boolean(
 !isFailed &&
 passedByExam &&
 projectedGrade !== null &&
 projectedGrade >= 2
 );
 const isCompletedByManualGradeNoPoints = Boolean(
 !isFailed &&
 (disablePointCalc || isIntensiveCourse) &&
 hasManualGrade &&
 projectedGrade !== null &&
 projectedGrade >= 2
 );
 const isSubjectCompleted = isCompletedByOfferedGrade || isCompletedByExam || isCompletedByManualGradeNoPoints;

 return {
 isIntensiveCourse,
 isExamCourse,
 disablePointCalc,
 isGradeOnlyCard,
 zhTotalCount,
 zhWrittenCount,
 allZhsFilled,
 isSubjectCompleted,
 hasManualGrade,
 hasPendingJokerForSubject,
 pendingJokerZhTitle,
 pendingJokerTargetScoreForZhMin,
 autoFailedByNoSignature,
 needsAutoExam,
 hasAutoExamScore,
 autoExamMax,
 hasExamScore,
 autoExamHistory,
 autoExamAttemptCount,
 canRewriteAutoExam,
 canUndoAutoExamRewrite,
 examAttemptCount,
 examCourseMax,
 canRewriteExamCourse,
 canUndoExamCourseRewrite,
 isExamAwaitingRewrite,
 isFailed,
 isSimulatedGrade,
 zhElert: +zhElert.toFixed(2), zhMax,
 pluszElert, pluszMax,
 rawPluszElert: pluszEval.rawElert,
 pluszProcessed: pluszEval.processed,
 egyebElert, egyebMax,
 bucketStatsMap,
 unassignedEgyebEval,
 regularOsszElert,
 regularOsszMax,
 osszElert, osszMax,
 hasLectures,
 totalClasses, presentCount, absentCount,
 totalLectures, lecturePresentCount, lectureAbsentCount,
 minAttAlairas, minAttMegajanlott,
 attendanceAlairasPossible, attendanceAlairasMet,
 alairasTeljesul: isFailed ? false : (isGradeOnlyCard ? true : alairasTeljesul),
 alairasHianyzik,
 megajanlottMin: effectiveOfferMin,
 megajanlottMinZH,
 megajanlottTeljesul: isGradeOnlyCard
 ? Boolean(projectedGrade && projectedGrade >= 2)
 : isExamCourse
 ? (hasExamScore && examScoreNum >= 59.5)
 : needsAutoExam
 ? (hasAutoExamScore && autoExamScoreNum >= 59.5)
 : megajanlottTeljesul,
 firstZhPassed50Pct,
 megajanlottPontOk,
 megajanlottHianyzik,
 megajanlottZHOk, megajanlottZHHianyzik,
 megajanlottEffectiveHianyzik,
 nextOfferedMilestone,
 progressLabel, progressStage, projectedGrade
 };
 };

 const subjectStatsMap = useMemo(() => {
 const map = {};
 subjects.forEach(subj => {
 map[subj.id] = calcStats(subj);
 });
 return map;
 }, [subjects, isSim, simScores, simManualGrades, jokerPendingBySem]);

 const subjectsBySemesterMap = useMemo(() => {
 const map = new Map();
 subjects.forEach(subj => {
 const key = subj.semester || '';
 if (!map.has(key)) map.set(key, []);
 map.get(key).push(subj);
 });
 return map;
 }, [subjects]);

 const calcSemesterSummary = (semName) => {
 const list = subjectsBySemesterMap.get(semName || '') || [];
 let alairtDb = 0, teljesitettTargyDb = 0, felvettKredit = 0, teljesitettKredit = 0, sulyozottOsszeg = 0;
 let fElert = 0, fMax = 0;

 list.forEach(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const cred = Number(subj.credits) || 0;
 felvettKredit += cred;

 if (st.isFailed) {
 return;
 }

 if (st.alairasTeljesul) alairtDb++;
 if (st.isSubjectCompleted) teljesitettTargyDb++;
 if (!st.isGradeOnlyCard) {
 fElert += st.osszElert;
 fMax += st.osszMax;
 }

 if (st.projectedGrade && st.projectedGrade >= 2) {
 teljesitettKredit += cred;
 sulyozottOsszeg += cred * st.projectedGrade;
 }
 });

 const ki = sulyozottOsszeg / 30;
 const kki = felvettKredit > 0 ? ki * (teljesitettKredit / felvettKredit) : 0;
 const atlag = teljesitettKredit > 0 ? sulyozottOsszeg / teljesitettKredit : 0;

 return {
 alairtDb,
 teljesitettTargyDb,
 osszesTargy: list.length,
 felvettKredit,
 teljesitettKredit,
 ki: formatHu(ki, 2),
 kki: formatHu(kki, 2),
 kiNum: ki,
 kkiNum: kki,
 atlag: formatHu(atlag, 2),
 atlagNum: atlag,
 pontArany: fMax > 0 ? Math.round((fElert / fMax) * 100) : 0,
 fElert: formatHu(fElert, 1),
 fMax: formatHu(fMax, 0)
 };
 };

 const degreeCreditSummary = useMemo(() => {
 let totalCompleted = 0;
 let mandatoryCompleted = 0;
 let mandatoryElectiveCompleted = 0;
 let electiveCompleted = 0;

 subjects.forEach(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 if (!st.isFailed && st.projectedGrade && st.projectedGrade >= 2) {
 const cred = Number(subj.credits) || 0;
 totalCompleted += cred;
 const cType = subj.courseType || 'mandatory';
 if (cType === 'elective') {
 electiveCompleted += cred;
 } else if (cType === 'mandatory_elective') {
 mandatoryElectiveCompleted += cred;
 } else {
 mandatoryCompleted += cred;
 }
 }
 });

 return {
 totalCompleted,
 mandatoryCompleted,
 mandatoryElectiveCompleted,
 electiveCompleted
 };
 }, [subjects, subjectStatsMap]);

 const academicYearGroups = useMemo(() => {
 const groupsMap = new Map();
 semesters.forEach(semName => {
 const info = parseAcademicYearInfo(semName);
 const stats = calcSemesterSummary(semName);
 const semOrd = semesterOrdinalMap[semName] ?? parseExplicitSemesterOrdinal(semName);
 if (!groupsMap.has(info.yearKey)) {
 groupsMap.set(info.yearKey, {
 yearKey: info.yearKey,
 baseLabel: info.baseLabel,
 explicitYearNum: info.explicitYearNum,
 items: []
 });
 }
 groupsMap.get(info.yearKey).items.push({
 semName,
 semOrd,
 term: info.term,
 stats,
 isCurrent: isCurrentSemester(semName)
 });
 });

 return Array.from(groupsMap.values()).map((group, gIdx) => {
 group.items.sort((a, b) => {
 if (a.term && b.term && a.term !== b.term) return a.term - b.term;
 return a.semName.localeCompare(b.semName, 'hu');
 });

 const minSemOrd = group.items
 .map(it => it.semOrd)
 .filter(n => typeof n === 'number' && !isNaN(n))
 .sort((a, b) => a - b)[0];

 const yearOrdinal = group.explicitYearNum ?? (minSemOrd ? Math.ceil(minSemOrd / 2) : gIdx + 1);
 const yearLabel = group.yearKey === 'egyeb'
 ? group.baseLabel
 : group.explicitYearNum
 ? `${group.explicitYearNum}. tanév`
 : `${group.baseLabel} (${yearOrdinal}. tanév)`;

 const activeItems = group.items.filter(it => it.stats.teljesitettKredit > 0);
 const avgWeighted = activeItems.length > 0
 ? activeItems.reduce((sum, it) => sum + it.stats.atlagNum, 0) / activeItems.length
 : 0;
 const totalCompletedCredits = group.items.reduce((sum, it) => sum + it.stats.teljesitettKredit, 0);
 const totalTakenCredits = group.items.reduce((sum, it) => sum + it.stats.felvettKredit, 0);
 const hasTwoActiveSemesters = activeItems.length >= 2;
 const isSafe = avgWeighted >= reclassificationThreshold;
 const neededSecondSemesterAvg = activeItems.length === 1
 ? Math.max(0, +(reclassificationThreshold * 2 - activeItems[0].stats.atlagNum).toFixed(2))
 : null;

 return {
 ...group,
 yearOrdinal,
 yearLabel,
 activeCount: activeItems.length,
 avgWeighted,
 totalCompletedCredits,
 totalTakenCredits,
 hasTwoActiveSemesters,
 isSafe,
 neededSecondSemesterAvg
 };
 });
 }, [semesters, subjectsBySemesterMap, subjectStatsMap, semesterOrdinalMap, reclassificationThreshold]);

 const getReclassificationSubInfo = (semName, currentAvgNum, hasCompletedCredits) => {
  const info = parseAcademicYearInfo(semName);
  if (info.term === 1) {
   if (hasCompletedCredits) {
    const needed = Math.max(0, +(reclassificationThreshold * 2 - currentAvgNum).toFixed(2));
    return {
     term: 1,
     neededSpringAvg: needed,
     annualAvg: null,
     detailText: needed > 0
      ? `/2-ben kell: min. ${formatHu(needed, 2)}`
      : '/2-ben is biztos!',
     isSafe: needed <= 5
    };
   }
   return {
    term: 1,
    neededSpringAvg: null,
    annualAvg: null,
    detailText: `Küszöb: ${formatHu(reclassificationThreshold, 2)}`,
    isSafe: true
   };
  }
  if (info.term === 2) {
   const group = academicYearGroups.find(g => g.yearKey === info.yearKey);
   const fallItem = group?.items?.find(it => it.term === 1 && it.stats.teljesitettKredit > 0) || null;
   if (fallItem && hasCompletedCredits) {
    const annualAvg = (fallItem.stats.atlagNum + currentAvgNum) / 2;
    return {
     term: 2,
     neededSpringAvg: null,
     annualAvg,
     detailText: `Éves átlag: ${formatHu(annualAvg, 2)}`,
     isSafe: annualAvg >= reclassificationThreshold
    };
   }
   if (fallItem && !hasCompletedCredits) {
    return {
     term: 2,
     neededSpringAvg: null,
     annualAvg: fallItem.stats.atlagNum,
     detailText: `Éves (eddig): ${formatHu(fallItem.stats.atlagNum, 2)}`,
     isSafe: fallItem.stats.atlagNum >= reclassificationThreshold
    };
   }
   if (hasCompletedCredits) {
    return {
     term: 2,
     neededSpringAvg: null,
     annualAvg: currentAvgNum,
     detailText: `Éves átlag: ${formatHu(currentAvgNum, 2)}`,
     isSafe: currentAvgNum >= reclassificationThreshold
    };
   }
   return {
    term: 2,
    neededSpringAvg: null,
    annualAvg: null,
    detailText: `Küszöb: ${formatHu(reclassificationThreshold, 2)}`,
    isSafe: true
   };
  }
  return {
   term: null,
   neededSpringAvg: null,
   annualAvg: null,
   detailText: `Küszöb: ${formatHu(reclassificationThreshold, 2)}`,
   isSafe: currentAvgNum >= reclassificationThreshold
  };
 };

 const semesterSubjects = useMemo(() => {
 const rawList = subjects.filter(s => s.semester === selectedSemester);
 const list = [...rawList];

 const getComparablePoints = (subj) => {
 const st = subjectStatsMap[subj.id];
 if (!st) return 0;
 return st.needsAutoExam ? st.regularOsszElert : st.osszElert;
 };

 if (sortMode === 'az') {
 list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
 } else if (sortMode === 'za') {
 list.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'hu'));
 } else if (sortMode === 'points_desc') {
 list.sort((a, b) => {
 const diff = getComparablePoints(b) - getComparablePoints(a);
 return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '', 'hu');
 });
 } else if (sortMode === 'points_asc') {
 list.sort((a, b) => {
 const diff = getComparablePoints(a) - getComparablePoints(b);
 return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '', 'hu');
 });
 } else if (sortMode === 'custom') {
 const canonical = getCanonicalSemesterCode(selectedSemester);
 const savedOrder = customOrderMap[selectedSemester] || customOrderMap[canonical] || [];
 if (Array.isArray(savedOrder) && savedOrder.length > 0) {
 const indexMap = new Map(savedOrder.map((id, idx) => [id, idx]));
 list.sort((a, b) => {
 const idxA = indexMap.has(a.id) ? indexMap.get(a.id) : Number.MAX_SAFE_INTEGER;
 const idxB = indexMap.has(b.id) ? indexMap.get(b.id) : Number.MAX_SAFE_INTEGER;
 if (idxA !== idxB) return idxA - idxB;
 return (a.name || '').localeCompare(b.name || '', 'hu');
 });
 }
 }

 return list;
 }, [subjects, selectedSemester, sortMode, subjectStatsMap, customOrderMap]);

 const getFinalGradeForAvgCalc = (subj) => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 if (st.isFailed) return 1;
 if ((st.isSubjectCompleted || st.hasManualGrade) && st.projectedGrade && st.projectedGrade >= 2 && st.projectedGrade <= 5) {
 return st.projectedGrade;
 }
 return null;
 };

 const getDefaultGradeForAvgCalc = (subj) => {
 const finalGrade = getFinalGradeForAvgCalc(subj);
 if (finalGrade !== null) return finalGrade;
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 if (st.projectedGrade && st.projectedGrade >= 2 && st.projectedGrade <= 5) {
 return st.projectedGrade;
 }
 return 3;
 };

 const handleOpenAvgCalcModal = () => {
 const initialMap = {};
 semesterSubjects.forEach(subj => {
 initialMap[subj.id] = getDefaultGradeForAvgCalc(subj);
 });
 setAvgCalcGrades(initialMap);
 setIsAvgCalcOpen(true);
 };

 const avgCalcSummary = useMemo(() => {
 let totalTakenCredits = 0;
 let completedCredits = 0;
 let weightedSum = 0;
 let countedSubjects = 0;

 semesterSubjects.forEach(subj => {
 const cred = Number(subj.credits) || 0;
 const g = avgCalcGrades[subj.id];
 if (g === null || g === undefined || g === 0) {
 return;
 }
 const gradeNum = Number(g);
 totalTakenCredits += cred;
 countedSubjects++;
 if (gradeNum >= 2) {
 completedCredits += cred;
 weightedSum += cred * gradeNum;
 }
 });

 const weightedAvg = completedCredits > 0 ? weightedSum / completedCredits : 0;
 const ki = weightedSum / 30;
 const kki = totalTakenCredits > 0 ? ki * (completedCredits / totalTakenCredits) : 0;

 return {
 totalTakenCredits,
 completedCredits,
 countedSubjects,
 weightedAvg,
 ki,
 kki
 };
 }, [semesterSubjects, avgCalcGrades]);

 const handleSelectSortMode = (nextMode) => {
 setSortMode(nextMode);
 setIsSortMenuOpen(false);
 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 { subjectSortMode: nextMode },
 { merge: true }
 ).catch(() => {});
 }
 };

 const handleOpenCustomSortModal = () => {
 setIsSortMenuOpen(false);
 setCustomSortDraftIds(semesterSubjects.map(s => s.id));
 setDraggedSubjectIdx(null);
 setDragOverSubjectIdx(null);
 setIsCustomSortModalOpen(true);
 };

 const handleMoveCustomSortItem = (fromIdx, toIdx) => {
 if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
 setCustomSortDraftIds(prev => {
 if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
 const next = [...prev];
 const [moved] = next.splice(fromIdx, 1);
 next.splice(toIdx, 0, moved);
 return next;
 });
 };

 const handleSaveCustomSort = async (e) => {
 e.preventDefault();
 const canonical = getCanonicalSemesterCode(selectedSemester);
 const updatedMap = {
 ...customOrderMap,
 [selectedSemester]: customSortDraftIds,
 ...(canonical ? { [canonical]: customSortDraftIds } : {})
 };
 setCustomOrderMap(updatedMap);
 localStorage.setItem('bge_subject_custom_order_v1', JSON.stringify(updatedMap));
 setSortMode('custom');
 localStorage.setItem('bge_subject_sort_mode', 'custom');
 setIsCustomSortModalOpen(false);
 showToast('Egyéni tárgyrend elmentve!');

 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 subjectSortMode: 'custom',
 subjectCustomOrder: updatedMap
 },
 { merge: true }
 ).catch(() => {});
 }
 };

 const handleSelectItemSortMode = async (subj, collectorKey, nextMode) => {
 if (!user || !subj || !collectorKey) return;
 setOpenItemSortMenuKey(null);
 const prevCfg = subj.assessmentSortConfig || {};
 const prevCollector = prevCfg[collectorKey] || {};
 const nextConfig = {
 ...prevCfg,
 [collectorKey]: {
 ...prevCollector,
 mode: nextMode
 }
 };
 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
 assessmentSortConfig: nextConfig
 });
 };

 const handleOpenItemCustomSortModal = (subj, collectorKey, collectorTitle, currentSortedItems) => {
 setOpenItemSortMenuKey(null);
 setDraggedItemIdx(null);
 setDragOverItemIdx(null);
 setItemCustomSortModal({
 subjectId: subj.id,
 subjectName: subj.name,
 collectorKey,
 collectorTitle,
 draftIds: (currentSortedItems || []).map(item => item.id)
 });
 };

 const handleMoveItemCustomSort = (fromIdx, toIdx) => {
 if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
 setItemCustomSortModal(prev => {
 if (!prev || fromIdx >= prev.draftIds.length || toIdx >= prev.draftIds.length) return prev;
 const nextIds = [...prev.draftIds];
 const [moved] = nextIds.splice(fromIdx, 1);
 nextIds.splice(toIdx, 0, moved);
 return { ...prev, draftIds: nextIds };
 });
 };

 const handleSaveItemCustomSort = async (e) => {
 e.preventDefault();
 if (!user || !itemCustomSortModal) return;
 const targetSubj = subjects.find(s => s.id === itemCustomSortModal.subjectId);
 if (!targetSubj) {
 setItemCustomSortModal(null);
 return;
 }
 const prevCfg = targetSubj.assessmentSortConfig || {};
 const nextConfig = {
 ...prevCfg,
 [itemCustomSortModal.collectorKey]: {
 mode: 'custom',
 customOrder: itemCustomSortModal.draftIds
 }
 };
 await updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessmentSortConfig: nextConfig
 });
 setItemCustomSortModal(null);
 showToast(`Egyéni sorrend elmentve (${itemCustomSortModal.collectorTitle})!`);
 };

 const activeJokerInfo = useMemo(() => {
 for (const subj of semesterSubjects) {
 const found = (subj.assessments || []).find(a => a.isJokerRewritten);
 if (found) {
 return { subject: subj, assessment: found };
 }
 }
 return null;
 }, [semesterSubjects]);

 const pendingJokerInfo = useMemo(() => {
 if (activeJokerInfo) return null;
 const canonical = getCanonicalSemesterCode(selectedSemester);
 const saved = jokerPendingBySem[selectedSemester] || (canonical ? jokerPendingBySem[canonical] : null);
 if (!saved || !saved.subjectId || !saved.assessmentId) return null;
 const subj = semesterSubjects.find(s => s.id === saved.subjectId && s.courseKind !== 'exam');
 if (!subj) return null;
 const zh = (subj.assessments || []).find(a => a.id === saved.assessmentId && a.category === 'ZH' && !a.isJokerRewritten);
 if (!zh) return null;
 return {
  subject: subj,
  assessment: zh,
  date: saved.date || zh.jokerDate || '',
  time: saved.time || zh.jokerTime || ''
 };
 }, [activeJokerInfo, jokerPendingBySem, selectedSemester, semesterSubjects]);

 const persistJokerPendingForSemester = (semName, entryOrNull) => {
 const canonical = getCanonicalSemesterCode(semName);
 setJokerPendingBySem(prev => {
 const next = { ...prev };
 if (entryOrNull) {
 next[semName] = entryOrNull;
 if (canonical) next[canonical] = entryOrNull;
 } else {
 delete next[semName];
 if (canonical) delete next[canonical];
 }
 try {
 localStorage.setItem('bge_joker_pending_by_sem_v1', JSON.stringify(next));
 } catch {
 // ignore
 }
 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 { jokerPendingBySem: next },
 { mergeFields: ['jokerPendingBySem'] }
 ).catch(() => {});
 }
 return next;
 });
 };

 const jokerOverviewData = useMemo(() => {
 if (!isJokerModalOpen) return { rows: [], top3Ids: new Set() };
 const rows = [];
 const candidateLowZhs = [];

 semesterSubjects.forEach(subj => {
 if (subj.courseKind === 'exam') return;
 const zhs = (Array.isArray(subj.assessments) ? subj.assessments : []).filter(a => a && a.category === 'ZH');
 if (zhs.length === 0) return;

 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const slots = [0, 1, 2].map(slotIdx => {
 const zh = zhs[slotIdx] || null;
 if (!zh) return null;
 const eff = getEffectiveScore(zh);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 const basePts = hasScore ? Number(eff) : null;
 const bonusPts = (zh.bonusPoints !== null && zh.bonusPoints !== undefined && zh.bonusPoints !== '' && !isNaN(Number(zh.bonusPoints)))
 ? Number(zh.bonusPoints)
 : 0;
 const totalPts = basePts !== null ? +(basePts + bonusPts).toFixed(2) : null;
 return {
 slotIdx,
 zh,
 hasScore,
 basePts,
 bonusPts,
 totalPts
 };
 });

 // Find the single lowest scored ZH for this subject (if any ZH has a score)
 const scoredSlots = slots.filter(s => s && s.hasScore);
 let lowestSlot = null;
 if (scoredSlots.length > 0) {
 lowestSlot = scoredSlots.reduce((minS, curS) =>
 curS.totalPts < minS.totalPts ? curS : minS
 );
 candidateLowZhs.push({
 subjectId: subj.id,
 assessmentId: lowestSlot.zh.id,
 score: lowestSlot.totalPts
 });
 }

 // Compute how many extra points this subject's highlighted ZH needs for offered grade (or next better grade)
 let improvementHint = '';
 if (lowestSlot) {
 const offerMin = getEffectiveThreshold(st.megajanlottMin || 59.5);
 const zhMin = getEffectiveThreshold(st.megajanlottMinZH);

 if (!st.megajanlottTeljesul) {
 const needForTotal2 = Math.max(0, +(offerMin - st.regularOsszElert).toFixed(2));
 const needForZhMin = zhMin > 0 ? Math.max(0, +(zhMin - st.zhElert).toFixed(2)) : 0;
 const neededPts = Math.max(needForTotal2, needForZhMin);
 if (neededPts > 0) {
 improvementHint = `A ${lowestSlot.zh.title}-nak még +${formatHu(neededPts)} ponttal kell jobbnak lennie a megajánlott 2-eshez`;
 } else if (!st.alairasTeljesul && st.alairasHianyzik > 0) {
 improvementHint = `A ${lowestSlot.zh.title}-nak még +${formatHu(st.alairasHianyzik)} ponttal kell jobbnak lennie az aláíráshoz`;
 }
 } else {
 const ms = st.nextOfferedMilestone;
 if (!ms.allMaxed && ms.needed > 0) {
 improvementHint = `A ${lowestSlot.zh.title}-nak még +${formatHu(ms.needed)} ponttal kell jobbnak lennie a megajánlott ${ms.targetGrade}-eshez`;
 } else {
 improvementHint = `Megajánlott 5-ös már megvan (${formatHu(st.regularOsszElert)} p)`;
 }
 }
 }

 rows.push({
 subject: subj,
 stats: st,
 zhs,
 slots,
 lowestAssessmentId: lowestSlot ? lowestSlot.zh.id : null,
 improvementHint
 });
 });

 // Pick top 3 lowest scored ZHs globally (max 1 per subject already guaranteed)
 const top3Ids = new Set(
 [...candidateLowZhs]
 .sort((a, b) => a.score - b.score)
 .slice(0, 3)
 .map(item => item.assessmentId)
 );

 return { rows, top3Ids };
 }, [isJokerModalOpen, semesterSubjects, subjectStatsMap, isSim, simScores]);

 const kpis = useMemo(
 () => calcSemesterSummary(selectedSemester),
 [subjectsBySemesterMap, selectedSemester, subjectStatsMap]
 );

 const activeMajorObject = useMemo(
 () => BGE_MAJORS.find(m => m.id === selectedSubjectMajorId) || null,
 [selectedSubjectMajorId]
 );

 const activeMajorTemplates = useMemo(() => {
 if (!selectedSubjectMajorId) return [];
 if (selectedSubjectMajorId === 'gazdasaginformatikus') {
 return templates;
 }
 return buildTemplatesForMajor(selectedSubjectMajorId);
 }, [selectedSubjectMajorId, templates]);

 const semesterMatchingTemplates = useMemo(() => {
 const targetSem = editingSubject?.semester || selectedSemester;
 const targetCanonical = getCanonicalSemesterCode(targetSem);
 const targetOrd = semesterOrdinalMap[targetSem] ?? parseExplicitSemesterOrdinal(targetSem);

 return activeMajorTemplates.filter(t => {
 const tplCanonical = getCanonicalSemesterCode(t.sourceSemester);
 if (targetCanonical && tplCanonical && targetCanonical === tplCanonical) return true;
 const tplOrd = t.sourceSemesterOrdinal ?? parseExplicitSemesterOrdinal(t.sourceSemester);
 if (targetOrd && tplOrd && targetOrd === tplOrd) return true;
 return false;
 });
 }, [activeMajorTemplates, editingSubject, selectedSemester, semesterOrdinalMap]);

 const filteredTemplates = useMemo(() => {
 const baseList = templateSemesterScope === 'current' ? semesterMatchingTemplates : activeMajorTemplates;
 const q = templateSearch.trim().toLowerCase();
 if (!q) return baseList;
 return baseList.filter(t =>
 (t.name || '').toLowerCase().includes(q) ||
 (t.sourceSemester ? formatSemesterLabel(t.sourceSemester) : `${t.sourceSemesterOrdinal}. félév`).toLowerCase().includes(q)
 );
 }, [templateSemesterScope, semesterMatchingTemplates, activeMajorTemplates, templateSearch, semesterOrdinalMap]);

 const handleOpenCreateNewSubjectModal = () => {
 if (templates.length === 0) {
 fetchTemplates(true);
 }
 setEditingSubject({
 semester: selectedSemester || semesters[0] || getCurrentSemesterCode(),
 courseKind: 'regular',
 courseType: 'mandatory',
 isIntensive: false,
 disablePointCalc: false,
 isFailed: false,
 name: '',
 credits: '',
 alairasMin: 39.5,
 megajanlottMin: 59.5,
 megajanlottMinZH: 50,
 hasPractice: true,
 totalClasses: '',
 minAttendanceAlairas: '',
 minAttendanceAlairasPct: '',
 minAttendanceMegajanlott: '',
 minAttendanceMegajanlottPct: '',
 attendanceSessions: [],
 hasLectures: true,
 totalLectures: '',
 lectureAttendanceSessions: [],
 manualGrade: '',
 customBuckets: [],
 assessments: []
 });
 setAddedTemplateIds({});
 setTemplateSearch('');
 setTemplateSemesterScope('current');
 setSelectedSubjectMajorId(userMajorId || null);
 setSubjectModalMode('choice');
 setSubjectWizardStep(1);
 setIsSubjectModalOpen(true);
 };

 const buildAutoZhAssessmentsForCredits = (zhCount, existingAssessments = []) => {
 const count = Math.max(0, Number(zhCount) || 0);
 if (count <= 0) return [];
 const existingZhs = (existingAssessments || []).filter(a => a && a.category === 'ZH');
 const nonZhs = (existingAssessments || []).filter(a => a && a.category !== 'ZH');
 const now = Date.now();
 const nextZhs = Array.from({ length: count }, (_, idx) => {
  const ex = existingZhs[idx];
  return {
   id: ex?.id || `auto_zh_${now}_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`,
   category: 'ZH',
   title: `${idx + 1}. ZH`,
   date: ex?.date || '',
   time: ex?.time || '',
   max: ex?.max ?? null,
   achieved: ex?.achieved ?? null,
   bonusPoints: ex?.bonusPoints ?? null,
   isAutoCreditZh: true
  };
 });
 return [...nextZhs, ...nonZhs];
 };

 const handleSubjectCreditsChange = (rawCredits) => {
 setEditingSubject(prev => {
 if (!prev) return prev;
 const trimmed = String(rawCredits).trim();
 const num = Number(trimmed);
 const autoZhCount = trimmed !== '' && num === 3 ? 2 : trimmed !== '' && num === 6 ? 3 : 0;
 const existingList = Array.isArray(prev.assessments) ? prev.assessments : [];
 const hasManualItems = existingList.some(a => a && !a.isAutoCreditZh);
 const nextAssessments = !prev.id
  ? (autoZhCount > 0
   ? buildAutoZhAssessmentsForCredits(autoZhCount, existingList)
   : (hasManualItems ? existingList : []))
  : existingList;

 if (prev.id || prev.hasPractice === false) {
 return { ...prev, credits: rawCredits, assessments: nextAssessments };
 }
 const hasLec = prev.hasLectures !== false;
 if (trimmed !== '' && num === 3) {
 return {
 ...prev,
 credits: rawCredits,
 totalClasses: 6,
 minAttendanceAlairasPct: 50,
 minAttendanceAlairas: 3,
 minAttendanceMegajanlottPct: 67,
 minAttendanceMegajanlott: 4,
 totalLectures: hasLec ? 6 : 0,
 assessments: nextAssessments
 };
 }
 if (trimmed !== '' && num === 6) {
 return {
 ...prev,
 credits: rawCredits,
 totalClasses: 12,
 minAttendanceAlairasPct: 50,
 minAttendanceAlairas: 6,
 minAttendanceMegajanlottPct: 75,
 minAttendanceMegajanlott: 9,
 totalLectures: hasLec ? 12 : 0,
 assessments: nextAssessments
 };
 }
 return {
 ...prev,
 credits: rawCredits,
 totalClasses: '',
 minAttendanceAlairasPct: '',
 minAttendanceAlairas: '',
 minAttendanceMegajanlottPct: '',
 minAttendanceMegajanlott: '',
 totalLectures: '',
 assessments: nextAssessments
 };
 });
 };

 const normalizeJokerSnapshot = ({ date, time, score }) => {
 const norm = (v) => (v === null || v === undefined ? '' : String(v).trim());
 return {
 date: norm(date),
 time: norm(time),
 score: norm(score)
 };
 };

 const hasUnsavedJokerChanges = () => {
 if (!isJokerModalOpen || !jokerModalInitialRef.current) return false;
 const cur = normalizeJokerSnapshot({ date: jokerDate, time: jokerTime, score: jokerNewScore });
 const init = jokerModalInitialRef.current;
 return cur.date !== init.date || cur.time !== init.time || cur.score !== init.score;
 };

 const closeJokerModalForce = () => {
 setIsJokerUnsavedWarningOpen(false);
 jokerModalInitialRef.current = null;
 setIsJokerModalOpen(false);
 };

 const requestCloseJokerModal = () => {
 if (isSavingJoker) return false;
 if (hasUnsavedJokerChanges()) {
 setIsJokerUnsavedWarningOpen(true);
 return false;
 }
 closeJokerModalForce();
 return true;
 };

 const handleOpenJokerModal = () => {
 if (activeJokerInfo) {
 showToast(
 `A félév Joker ZH-ja már felhasználva: ${activeJokerInfo.subject.name} — ${activeJokerInfo.assessment.title} (${formatHu(activeJokerInfo.assessment.achieved)} p)`
 );
 return;
 }

 let initDate = '';
 let initTime = '';
 let initScore = '';

 if (pendingJokerInfo) {
 initDate = pendingJokerInfo.date || '';
 initTime = pendingJokerInfo.time || '';
 initScore = '';
 setJokerSubjectId(pendingJokerInfo.subject.id);
 setJokerAssessmentId(pendingJokerInfo.assessment.id);
 setJokerDate(initDate);
 setJokerTime(initTime);
 setJokerNewScore(initScore);
 setJokerModalStep('score');
 } else {
 const firstSubjWithZh = semesterSubjects.find(s =>
 s.courseKind !== 'exam' && (s.assessments || []).some(a => a.category === 'ZH')
 ) || semesterSubjects[0];
 const sId = firstSubjWithZh?.id || '';
 const firstZh = (firstSubjWithZh?.assessments || []).find(a => a.category === 'ZH');
 setJokerSubjectId(sId);
 setJokerAssessmentId(firstZh?.id || '');
 setJokerDate('');
 setJokerTime('');
 setJokerNewScore('');
 setJokerModalStep('select');
 }
 jokerModalInitialRef.current = normalizeJokerSnapshot({ date: initDate, time: initTime, score: initScore });
 setIsJokerUnsavedWarningOpen(false);
 setIsJokerModalOpen(true);
 };

 const handleSelectJokerTarget = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (activeJokerInfo) {
 showToast('Ebben a félévben már felhasználtad a Joker ZH-t, többször nem választható ki.');
 closeJokerModalForce();
 return;
 }
 if (pendingJokerInfo) {
 showToast('Már kiválasztottál egy Joker ZH-t erre a félévre, többször nem választható ki.');
 setJokerModalStep('score');
 return;
 }
 if (!jokerSubjectId || !jokerAssessmentId) return;
 const targetSubj = semesterSubjects.find(s => s.id === jokerSubjectId);
 const targetZh = (targetSubj?.assessments || []).find(a => a.id === jokerAssessmentId && a.category === 'ZH');
 if (!targetSubj || !targetZh) return;

 const normDate = normalizeDateToIso(jokerDate) || (jokerDate || '').trim();
 const normTime = jokerTime ? (parseKeyboardAttendanceTime(jokerTime) || normalizeTimeHHMM(jokerTime, '')) : '';

 persistJokerPendingForSemester(selectedSemester, {
 subjectId: targetSubj.id,
 assessmentId: targetZh.id,
 date: normDate,
 time: normTime,
 savedAt: Date.now()
 });

 if (user) {
 const updatedAssessments = (targetSubj.assessments || []).map(a =>
 a.id === targetZh.id
 ? { ...a, jokerDate: normDate, jokerTime: normTime }
 : a
 );
 updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessments: updatedAssessments
 }).catch(() => {});
 }

 setJokerDate(normDate);
 setJokerTime(normTime);
 setJokerNewScore('');
 jokerModalInitialRef.current = normalizeJokerSnapshot({ date: normDate, time: normTime, score: '' });
 setIsJokerUnsavedWarningOpen(false);
 setJokerModalStep('score');
 showToast(
 normDate
 ? `Joker ZH kijelölve: ${targetSubj.name} — ${targetZh.title} (${normDate}${normTime ? ` ${normTime}` : ''})`
 : `Joker ZH kijelölve: ${targetSubj.name} — ${targetZh.title}`
 );
 };

 const handleUpdatePendingJokerSchedule = async () => {
 if (!jokerSubjectId || !jokerAssessmentId) return;
 const targetSubj = semesterSubjects.find(s => s.id === jokerSubjectId);
 const targetZh = (targetSubj?.assessments || []).find(a => a.id === jokerAssessmentId && a.category === 'ZH');
 if (!targetSubj || !targetZh) return;

 const normDate = normalizeDateToIso(jokerDate) || (jokerDate || '').trim();
 const normTime = jokerTime ? (parseKeyboardAttendanceTime(jokerTime) || normalizeTimeHHMM(jokerTime, '')) : '';

 persistJokerPendingForSemester(selectedSemester, {
 subjectId: targetSubj.id,
 assessmentId: targetZh.id,
 date: normDate,
 time: normTime,
 savedAt: Date.now()
 });

 if (user) {
 const updatedAssessments = (targetSubj.assessments || []).map(a =>
 a.id === targetZh.id
 ? { ...a, jokerDate: normDate, jokerTime: normTime }
 : a
 );
 await updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessments: updatedAssessments
 }).catch(() => {});
 }

 setJokerDate(normDate);
 setJokerTime(normTime);
 jokerModalInitialRef.current = normalizeJokerSnapshot({
 date: normDate,
 time: normTime,
 score: jokerModalInitialRef.current?.score ?? ''
 });
 showToast(
 normDate
 ? `Joker ZH időpont mentve: ${normDate}${normTime ? ` • ${normTime}` : ''}`
 : 'Joker ZH időpont törölve.'
 );
 };

 const handleClearPendingJokerSelection = () => {
 showToast('A Joker ZH kijelölése csak egyszer választható, nem törölhető.');
 };

 const handleSaveJokerZh = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!user || !jokerSubjectId || !jokerAssessmentId || jokerNewScore === '' || isSavingJoker) return;

 if (activeJokerInfo) {
 showToast('Ebben a félévben már megírtad a Joker ZH-t, többször nem lehet.');
 closeJokerModalForce();
 return;
 }

 const targetSubj = semesterSubjects.find(s => s.id === jokerSubjectId);
 if (!targetSubj) return;
 const targetZh = (targetSubj.assessments || []).find(a => a.id === jokerAssessmentId && a.category === 'ZH');
 if (!targetZh) return;

 const parsedNew = Number(jokerNewScore);
 if (isNaN(parsedNew)) return;

 const normDate = normalizeDateToIso(jokerDate) || (jokerDate || '').trim();
 const normTime = jokerTime ? (parseKeyboardAttendanceTime(jokerTime) || normalizeTimeHHMM(jokerTime, '')) : '';

 setIsSavingJoker(true);
 try {
 const updatedTargetAssessments = (targetSubj.assessments || []).map(a => {
 if (a.id !== targetZh.id) return a;
 const origVal = a.achieved !== undefined && a.achieved !== '' ? a.achieved : null;
 return {
 ...a,
 achieved: parsedNew,
 isJokerRewritten: true,
 jokerOriginalAchieved: origVal,
 jokerDate: normDate,
 jokerTime: normTime
 };
 });

 await updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessments: updatedTargetAssessments
 });

 persistJokerPendingForSemester(selectedSemester, null);

 setSimScores(prev => {
 const copy = { ...prev };
 delete copy[targetZh.id];
 return copy;
 });

 closeJokerModalForce();
 setJokerModalStep('select');
 showToast(`Joker ZH rögzítve: ${targetSubj.name} — ${targetZh.title} (${formatHu(parsedNew)} p)`);
 } catch (err) {
 alert('Hiba a Joker ZH mentésekor: ' + err.message);
 } finally {
 setIsSavingJoker(false);
 }
 };

 const handleRevertJokerZh = async () => {
 showToast('A megírt Joker ZH nem vonható vissza, egy félévben csak egyszer használható fel.');
 };

 const handleSaveSubject = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!editingSubject || !editingSubject.name.trim()) return;
 const id = editingSubject.id || `subj_${Date.now()}`;

 if (isSim && editingSubject.id) {
 const simGradeVal = editingSubject.manualGrade || '';
 setSimManualGrades(prev => ({
 ...prev,
 [editingSubject.id]: simGradeVal
 }));
 setIsSubjectModalOpen(false);
 setEditingSubject(null);
 setSelectedSubjectMajorId(null);
 showToast(
 simGradeVal
 ? `Szimulált jegy (${simGradeVal}) beállítva: ${editingSubject.name}`
 : `Szimulált jegy törölve (pontok alapján számol): ${editingSubject.name}`
 );
 return;
 }

 const isIntensive = editingSubject.courseKind === 'intensive' || Boolean(editingSubject.isIntensive);
 const isExam = !isIntensive && editingSubject.courseKind === 'exam';
 const disablePointCalc = isIntensive ? false : Boolean(editingSubject.disablePointCalc);
 const hasPractice = editingSubject.hasPractice !== false;
 const noAttendance = isExam || isIntensive || disablePointCalc || !hasPractice;
 const hasLectures = !noAttendance && editingSubject.hasLectures !== false;
 const totalClasses = noAttendance ? 0 : Math.max(0, Number(editingSubject.totalClasses) || 0);
 const sessions = noAttendance ? [] : createDefaultSessions(totalClasses, editingSubject.attendanceSessions || []);
 const totalLectures = hasLectures ? totalClasses : 0;
 const lectureSessions = hasLectures ? createDefaultSessions(totalLectures, editingSubject.lectureAttendanceSessions || []) : [];
 const targetSem = (editingSubject.semester || '').trim() || semesters[0] || getCurrentSemesterCode();

 let finalBuckets = editingSubject.customBuckets || [];
 let finalAssessments = editingSubject.assessments || [];
 if (!editingSubject.id && !isExam && !isIntensive && !disablePointCalc) {
  const credNum = Number(String(editingSubject.credits ?? '').trim());
  const autoZhCount = credNum === 3 ? 2 : credNum === 6 ? 3 : 0;
  if (autoZhCount > 0 && finalAssessments.filter(a => a && a.category === 'ZH').length === 0) {
   finalAssessments = buildAutoZhAssessmentsForCredits(autoZhCount, finalAssessments);
  }
 }
 finalAssessments = finalAssessments.map(({ isAutoCreditZh, ...rest }) => rest);

 if (isExam) {
 finalBuckets = [];
 const existingExamItems = finalAssessments.filter(a => a.category === 'ZH');
 if (existingExamItems.length > 0) {
 finalAssessments = existingExamItems.map((exItem, idx) => ({
 ...exItem,
 category: 'ZH',
 title: exItem.title || (existingExamItems.length > 1 ? `${existingExamItems.length - idx}. vizsga` : 'Vizsga'),
 date: exItem.date || '',
 time: exItem.time || '',
 max: 100,
 achieved: exItem.achieved !== undefined ? exItem.achieved : null
 }));
 } else {
 const fallbackItem = finalAssessments[0];
 finalAssessments = [
 {
 id: fallbackItem?.id || `exam_${Date.now()}`,
 category: 'ZH',
 title: isIntensive ? 'Intenzív heti vizsga' : 'Vizsga',
 date: fallbackItem?.date || '',
 time: fallbackItem?.time || '',
 max: 100,
 achieved: fallbackItem?.achieved !== undefined ? fallbackItem.achieved : null
 }
 ];
 }
 } else if (isIntensive) {
 const existingZhItems = finalAssessments.filter(a => a.category === 'ZH');
 if (existingZhItems.length === 0) {
 finalAssessments = [
 {
 id: `intensive_exam_${Date.now()}`,
 category: 'ZH',
 title: 'Gyakorlati vizsga',
 date: '',
 time: '',
 max: 100,
 achieved: null,
 bonusPoints: null
 },
 ...finalAssessments
 ];
 }
 }

 const payload = {
 id,
 semester: targetSem,
 courseKind: isIntensive ? 'intensive' : isExam ? 'exam' : 'regular',
 courseType: editingSubject.courseType || 'mandatory',
 isIntensive,
 disablePointCalc,
 isFailed: disablePointCalc
 ? (editingSubject.manualGrade === '1' ? true : (editingSubject.manualGrade && editingSubject.manualGrade !== '1' ? false : Boolean(editingSubject.isFailed)))
 : Boolean(editingSubject.isFailed),
 name: editingSubject.name.trim(),
 credits: Number(editingSubject.credits) || 0,
 alairasMin: isExam ? 0 : (Number(editingSubject.alairasMin) || 0),
 megajanlottMin: (isExam || isIntensive)
 ? 59.5
 : (editingSubject.megajanlottMin === '' || editingSubject.megajanlottMin === undefined
 ? 59.5
 : Number(editingSubject.megajanlottMin)),
 megajanlottMinZH: (isExam || isIntensive) ? 0 : (Number(editingSubject.megajanlottMinZH) || 0),
 totalClasses,
 minAttendanceAlairas: noAttendance
 ? 0
 : (editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined
 ? calcMinAttendanceFromPct(totalClasses, editingSubject.minAttendanceAlairasPct)
 : (Number(editingSubject.minAttendanceAlairas) || 0)),
 minAttendanceAlairasPct: noAttendance
 ? 0
 : (editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined
 ? Math.min(100, Math.max(0, Number(editingSubject.minAttendanceAlairasPct) || 0))
 : (deriveAttendancePct(editingSubject.minAttendanceAlairas, totalClasses) || 0)),
 minAttendanceMegajanlott: (noAttendance || isIntensive)
 ? 0
 : (editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined
 ? calcMinAttendanceFromPct(totalClasses, editingSubject.minAttendanceMegajanlottPct)
 : (Number(editingSubject.minAttendanceMegajanlott) || 0)),
 minAttendanceMegajanlottPct: (noAttendance || isIntensive)
 ? 0
 : (editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined
 ? Math.min(100, Math.max(0, Number(editingSubject.minAttendanceMegajanlottPct) || 0))
 : (deriveAttendancePct(editingSubject.minAttendanceMegajanlott, totalClasses) || 0)),
 attendanceSessions: sessions,
 hasLectures,
 totalLectures,
 lectureAttendanceSessions: lectureSessions,
 manualGrade: editingSubject.manualGrade || '',
 customBuckets: finalBuckets,
 assessments: finalAssessments,
 ...(editingSubject.templateId ? { templateId: editingSubject.templateId } : {}),
 ...(editingSubject.templateSyncedAtMs ? { templateSyncedAtMs: editingSubject.templateSyncedAtMs } : {}),
 ...(editingSubject.assessmentSortConfig ? { assessmentSortConfig: editingSubject.assessmentSortConfig } : {}),
 ...(editingSubject.autoExamScore !== undefined ? { autoExamScore: editingSubject.autoExamScore } : {}),
 ...(editingSubject.autoExamMax !== undefined ? { autoExamMax: editingSubject.autoExamMax } : {}),
 ...(editingSubject.autoExamDate !== undefined ? { autoExamDate: editingSubject.autoExamDate } : {}),
 ...(editingSubject.autoExamTime !== undefined ? { autoExamTime: editingSubject.autoExamTime } : {}),
 ...(Array.isArray(editingSubject.autoExamHistory) ? { autoExamHistory: editingSubject.autoExamHistory } : {})
 };

 await setDoc(doc(db, 'users', user.uid, 'subjects', id), payload);
 setSelectedSemester(payload.semester);
 setIsSubjectModalOpen(false);
 setEditingSubject(null);
 setSelectedSubjectMajorId(null);
 setSubjectWizardStep(1);
 setSubjectModalMode('choice');
 };

 const handleDeleteSubject = async (subjId) => {
 if (!confirm('Biztosan törlöd ezt a tantárgyat minden pontszámával együtt?')) return;
 await deleteDoc(doc(db, 'users', user.uid, 'subjects', subjId));
 setActiveSubjectId(null);
 if (activeView === 'subject') {
 setViewSlideDir('right');
 setActiveView('semester');
 }
 };

 const activeSubject = useMemo(
 () => subjects.find(s => s.id === activeSubjectId) || null,
 [subjects, activeSubjectId]
 );

 useEffect(() => {
 if (activeView === 'subject' && userDataLoaded && !activeSubject) {
 setActiveSubjectId(null);
 setActiveView('semester');
 }
 }, [activeView, userDataLoaded, activeSubject]);

 const unreadNoticesCount = useMemo(
 () => visibleNoticeboardItems.filter(n => n.id && !seenNoticeIds.includes(n.id)).length,
 [visibleNoticeboardItems, seenNoticeIds]
 );

 const isAnyModalOpen = Boolean(
 rewriteExamModal ||
 bucketModal ||
 itemModal ||
 isSemesterModalOpen ||
 isPastSemestersPromptOpen ||
 isPastSemestersWizardOpen ||
 excelImportTargetSemCode ||
 isTimetableImportModalOpen ||
 editingSemesterOldName ||
 isSubjectModalOpen ||
 isDegreeCreditsModalOpen ||
 isThresholdModalOpen ||
 isNotifSettingsModalOpen ||
 isGazdinfoOnboardingOpen ||
 isWelcomeOpen ||
 isFeedbackOpen ||
 isTutorialOpen ||
 isChangelogOpen ||
 isJokerModalOpen ||
 semesterToDelete ||
 isCustomSortModalOpen ||
 Boolean(itemCustomSortModal) ||
 isAvgCalcOpen ||
 isSemesterStatsOpen ||
 isSemesterCompletedModalOpen ||
 isStatsModalOpen ||
 isAdminDashboardOpen ||
 Boolean(surveyModalMode) ||
 isInstallGuideOpen ||
 mustAcceptGdpr ||
 isGdprModalOpen ||
 mustSelectMajor ||
 isMajorSelectModalOpen ||
 isNoticeboardOpen ||
 Boolean(activeNoticePopup) ||
 isCountdownModalOpen ||
 isCalendarSyncModalOpen
 );

 useEffect(() => {
 if (!isAnyModalOpen && !infoTooltipModal && !(activeView === 'menu' && isEditingNickname) && !(activeView === 'subject' && activeSubject)) return;

 const handleModalKeyDown = (e) => {
 if (e.isComposing) return;

 if (e.key === 'Escape') {
 e.preventDefault();
 if (mustAcceptGdpr || mustSelectMajor || isPastSemestersPromptOpen) return;
 if (infoTooltipModal) { setInfoTooltipModal(null); return; }
 if (!isAnyModalOpen && activeView === 'menu' && isEditingNickname) {
 setIsEditingNickname(false);
 return;
 }
 if (isMajorSelectModalOpen && !isSavingMajor) { setIsMajorSelectModalOpen(false); return; }
 if (activeNoticePopup) { handleMarkNoticeAsRead(activeNoticePopup.id); return; }
 if (isNoticeUnsavedWarningOpen) { setIsNoticeUnsavedWarningOpen(false); setPendingNoticeCloseAction(null); return; }
 if (isNoticeboardOpen) { requestNoticeCloseOrAction('close_board'); return; }
 if (isGdprModalOpen) { setIsGdprModalOpen(false); return; }
 if (excelImportTargetSemCode && !isParsingExcel) {
 setExcelImportTargetSemCode(null);
 return;
 }
 if (isTimetableImportModalOpen && !isParsingTimetableExcel && !isSavingTimetableImport) {
 setIsTimetableImportModalOpen(false);
 return;
 }
 if (itemCustomSortModal) { setItemCustomSortModal(null); return; }
 if (isItemUnsavedWarningOpen) { setIsItemUnsavedWarningOpen(false); return; }
 if (itemModal) { requestCloseItemModal(); return; }
 if (rewriteExamModal && !isSavingRewriteExam) { setRewriteExamModal(null); return; }
 if (bucketModal) { setBucketModal(null); return; }
 if (isSubjectModalOpen) {
 setIsSubjectModalOpen(false);
 setSelectedSubjectMajorId(null);
 setSubjectWizardStep(1);
 setSubjectModalMode('choice');
 return;
 }
 if (isJokerUnsavedWarningOpen) { setIsJokerUnsavedWarningOpen(false); return; }
 if (isJokerModalOpen && !isSavingJoker) { requestCloseJokerModal(); return; }
 if (isCustomSortModalOpen) { setIsCustomSortModalOpen(false); return; }
 if (isAvgCalcOpen) { setIsAvgCalcOpen(false); return; }
 if (isSemesterCompletedModalOpen) { setIsSemesterCompletedModalOpen(false); return; }
 if (isSemesterStatsOpen) { setIsSemesterStatsOpen(false); return; }
 if (isDegreeCreditsModalOpen) { setIsDegreeCreditsModalOpen(false); return; }
 if (isThresholdModalOpen) { setIsThresholdModalOpen(false); return; }
 if (isCalendarSyncModalOpen) { setIsCalendarSyncModalOpen(false); return; }
 if (isCountdownModalOpen && !isSavingCountdown) { setIsCountdownModalOpen(false); return; }
 if (isNotifSettingsModalOpen && !isSavingNotifPrefs) { setIsNotifSettingsModalOpen(false); return; }
 if (isPastSemestersWizardOpen && !isSavingPastSemesters) {
 if (isPastSemestersWizardMandatory) return;
 setIsPastSemestersWizardOpen(false);
 return;
 }
 if (isSemesterModalOpen) { setIsSemesterModalOpen(false); return; }
 if (editingSemesterOldName && !isUpdatingSemester) { setEditingSemesterOldName(null); return; }
 if (semesterToDelete && !isDeletingSemester) { setSemesterToDelete(null); return; }
 if (isInstallGuideOpen) { setIsInstallGuideOpen(false); return; }
 if (surveyModalMode) { if (surveyModalMode === 'fill') setSurveyDismissedSession(true); setSurveyModalMode(null); return; }
 if (isAdminDashboardOpen) { setIsAdminDashboardOpen(false); return; }
 if (isStatsModalOpen) { setIsStatsModalOpen(false); return; }
 if (isFeedbackOpen) { setIsFeedbackOpen(false); return; }
 if (isChangelogOpen) { handleCloseChangelog(); return; }
 if (isTutorialOpen) { handleCloseTutorial(); return; }
 if (isWelcomeOpen) { handleCloseWelcome(); return; }
 if (isGazdinfoOnboardingOpen && !isApplyingGazdinfoSetup) {
 handleAnswerGazdinfoOnboarding(false);
 return;
 }
 if (activeView === 'subject' && activeSubject) { closeSubjectPage(); return; }
 }

 if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
 if (mustAcceptGdpr) return;
 if (mustSelectMajor || isMajorSelectModalOpen) {
 if (majorDraftId && !isSavingMajor) {
 e.preventDefault();
 handleSaveUserMajor();
 }
 return;
 }
 const tag = (e.target?.tagName || '').toLowerCase();
 if (tag === 'textarea' || tag === 'button' || tag === 'a') return;

 if (excelImportTargetSemCode) return;

 const topForm = document.querySelector('[data-top-modal="true"] form');
 if (topForm) {
 e.preventDefault();
 if (typeof topForm.requestSubmit === 'function') {
 topForm.requestSubmit();
 } else {
 topForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
 }
 return;
 }

 if (semesterToDelete && !isDeletingSemester) {
 e.preventDefault();
 handleConfirmDeleteSemester();
 return;
 }
 if (isStatsModalOpen) {
 e.preventDefault();
 setIsStatsModalOpen(false);
 return;
 }
 if (isAvgCalcOpen) {
 e.preventDefault();
 setIsAvgCalcOpen(false);
 return;
 }
 if (activeNoticePopup) {
 e.preventDefault();
 handleMarkNoticeAsRead(activeNoticePopup.id);
 return;
 }
 if (isNoticeboardOpen) {
 e.preventDefault();
 requestNoticeCloseOrAction('close_board');
 return;
 }
 if (isChangelogOpen && !isAddingRelease) {
 e.preventDefault();
 handleCloseChangelog();
 return;
 }
 if (isTutorialOpen) {
 e.preventDefault();
 if (tutorialStep < TUTORIAL_SLIDES.length - 1) {
 setTutorialStep(prev => Math.min(TUTORIAL_SLIDES.length - 1, prev + 1));
 } else {
 handleCloseTutorial();
 }
 return;
 }
 if (isWelcomeOpen) {
 e.preventDefault();
 handleCloseWelcome();
 return;
 }
 if (isSubjectModalOpen && !editingSubject?.id && subjectModalMode === 'template' && selectedSubjectMajorId) {
 e.preventDefault();
 setIsSubjectModalOpen(false);
 setSelectedSubjectMajorId(null);
 setSubjectWizardStep(1);
 setSubjectModalMode('choice');
 return;
 }
 if (activeView === 'subject' && activeSubject && !isAnyModalOpen) {
 return;
 }
 }
 };

 window.addEventListener('keydown', handleModalKeyDown);
 return () => window.removeEventListener('keydown', handleModalKeyDown);
 });

 const historyDepthRef = useRef(0);
 const isHandlingPopStateRef = useRef(false);

 const getNavigationDepth = () => {
  let depth = 0;
  if (activeView === 'semester' || activeView === 'calendar' || activeView === 'menu') depth = 1;
  else if (activeView === 'subject') depth = 2;

  if (isEditingNickname && activeView === 'menu') depth += 1;
  if (isJokerModalOpen) depth += 1;
  if (isAvgCalcOpen) depth += 1;
  if (isSemesterStatsOpen) depth += 1;
  if (isSemesterCompletedModalOpen) depth += 1;
  if (isSubjectModalOpen) depth += 1;
  if (itemModal) depth += 1;
  if (rewriteExamModal) depth += 1;
  if (bucketModal) depth += 1;
  if (itemCustomSortModal) depth += 1;
  if (isCustomSortModalOpen) depth += 1;
  if (isTimetableImportModalOpen) depth += 1;
  if (isPastSemestersPromptOpen) depth += 1;
  if (isPastSemestersWizardOpen) depth += 1;
  if (excelImportTargetSemCode) depth += 1;
  if (isSemesterModalOpen) depth += 1;
  if (editingSemesterOldName) depth += 1;
  if (semesterToDelete) depth += 1;
  if (isDegreeCreditsModalOpen) depth += 1;
  if (isThresholdModalOpen) depth += 1;
  if (infoTooltipModal) depth += 1;
  if (isCalendarSyncModalOpen) depth += 1;
  if (isCountdownModalOpen) depth += 1;
  if (isNotifSettingsModalOpen) depth += 1;
  if (isAdminDashboardOpen) depth += 1;
  if (surveyModalMode) depth += 1;
  if (isStatsModalOpen) depth += 1;
  if (isFeedbackOpen) depth += 1;
  if (isTutorialOpen) depth += 1;
  if (isChangelogOpen) depth += 1;
  if (isNoticeboardOpen) depth += 1;
  if (activeNoticePopup) depth += 1;
  if (isInstallGuideOpen) depth += 1;
  if (isGdprModalOpen) depth += 1;
  if (isMajorSelectModalOpen) depth += 1;
  return depth;
 };

 useEffect(() => {
  if (isHandlingPopStateRef.current) {
   isHandlingPopStateRef.current = false;
   return;
  }
  const targetDepth = getNavigationDepth();
  if (targetDepth > historyDepthRef.current) {
   const diff = targetDepth - historyDepthRef.current;
   for (let i = 0; i < diff; i++) {
    window.history.pushState({ bgeNavDepth: historyDepthRef.current + i + 1 }, '');
   }
   historyDepthRef.current = targetDepth;
  } else if (targetDepth < historyDepthRef.current) {
   historyDepthRef.current = targetDepth;
  }
 });

 useEffect(() => {
  const handlePopState = () => {
   if (mustAcceptGdpr || mustSelectMajor || isPastSemestersPromptOpen) {
    window.history.pushState({ bgeNavDepth: 1 }, '');
    return;
   }

   isHandlingPopStateRef.current = true;
   historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);

   if (infoTooltipModal) { setInfoTooltipModal(null); return; }
   if (excelImportTargetSemCode && !isParsingExcel) { setExcelImportTargetSemCode(null); return; }
   if (itemCustomSortModal) { setItemCustomSortModal(null); return; }
   if (isItemUnsavedWarningOpen) {
    setIsItemUnsavedWarningOpen(false);
    window.history.pushState({ bgeNavDepth: Math.max(1, historyDepthRef.current + 1) }, '');
    return;
   }
   if (itemModal) {
    if (hasUnsavedItemModalChanges()) {
     setIsItemUnsavedWarningOpen(true);
     window.history.pushState({ bgeNavDepth: Math.max(1, historyDepthRef.current + 1) }, '');
     return;
    }
    closeItemModalForce();
    return;
   }
   if (rewriteExamModal && !isSavingRewriteExam) { setRewriteExamModal(null); return; }
 if (bucketModal) { setBucketModal(null); return; }
   if (isSubjectModalOpen) {
    if (!editingSubject?.id) {
     if (subjectModalMode === 'wizard') {
      if (subjectWizardStep > 1) {
       setSubjectWizardStep(prev => Math.max(1, prev - 1));
       return;
      }
      setSubjectModalMode('choice');
      return;
     }
     if (subjectModalMode === 'template') {
      setSubjectModalMode('choice');
      return;
     }
    }
    setIsSubjectModalOpen(false);
    setSelectedSubjectMajorId(null);
    setSubjectWizardStep(1);
    setSubjectModalMode('choice');
    return;
   }
   if (isTimetableImportModalOpen && !isParsingTimetableExcel && !isSavingTimetableImport) {
    if (timetableImportStep === 'review') {
     setTimetableImportStep('upload');
     setTimetableImportError('');
     return;
    }
    setIsTimetableImportModalOpen(false);
    return;
   }
   if (isJokerUnsavedWarningOpen) {
    setIsJokerUnsavedWarningOpen(false);
    window.history.pushState({ bgeNavDepth: Math.max(1, historyDepthRef.current + 1) }, '');
    return;
   }
   if (isJokerModalOpen && !isSavingJoker) {
    if (jokerModalStep === 'score' && !pendingJokerInfo) {
     setJokerModalStep('select');
     return;
    }
    if (hasUnsavedJokerChanges()) {
     setIsJokerUnsavedWarningOpen(true);
     window.history.pushState({ bgeNavDepth: Math.max(1, historyDepthRef.current + 1) }, '');
     return;
    }
    closeJokerModalForce();
    return;
   }
   if (isPastSemestersWizardOpen && !isSavingPastSemesters) {
    if (wizardStepIndex > 0) {
     setWizardStepIndex(prev => Math.max(0, prev - 1));
     return;
    }
    if (isPastSemestersWizardMandatory) {
     window.history.pushState({ bgeNavDepth: 1 }, '');
     return;
    }
    setIsPastSemestersWizardOpen(false);
    return;
   }
   if (isMajorSelectModalOpen && !isSavingMajor) { setIsMajorSelectModalOpen(false); return; }
   if (activeNoticePopup) { handleMarkNoticeAsRead(activeNoticePopup.id); return; }
   if (isNoticeUnsavedWarningOpen) { setIsNoticeUnsavedWarningOpen(false); setPendingNoticeCloseAction(null); return; }
 if (isNoticeboardOpen) { requestNoticeCloseOrAction('close_board'); return; }
   if (isGdprModalOpen) { setIsGdprModalOpen(false); return; }
   if (isCustomSortModalOpen) { setIsCustomSortModalOpen(false); return; }
   if (isAvgCalcOpen) { setIsAvgCalcOpen(false); return; }
 if (isSemesterCompletedModalOpen) { setIsSemesterCompletedModalOpen(false); return; }
 if (isSemesterStatsOpen) { setIsSemesterStatsOpen(false); return; }
   if (isDegreeCreditsModalOpen) { setIsDegreeCreditsModalOpen(false); return; }
   if (isThresholdModalOpen) { setIsThresholdModalOpen(false); return; }
   if (isCalendarSyncModalOpen) { setIsCalendarSyncModalOpen(false); return; }
   if (isCountdownModalOpen && !isSavingCountdown) { setIsCountdownModalOpen(false); return; }
   if (isNotifSettingsModalOpen && !isSavingNotifPrefs) { setIsNotifSettingsModalOpen(false); return; }
   if (isSemesterModalOpen) { setIsSemesterModalOpen(false); return; }
   if (editingSemesterOldName && !isUpdatingSemester) { setEditingSemesterOldName(null); return; }
   if (semesterToDelete && !isDeletingSemester) { setSemesterToDelete(null); return; }
   if (isInstallGuideOpen) { setIsInstallGuideOpen(false); return; }
   if (surveyModalMode) { if (surveyModalMode === 'fill') setSurveyDismissedSession(true); setSurveyModalMode(null); return; }
   if (isAdminDashboardOpen) { setIsAdminDashboardOpen(false); return; }
   if (isStatsModalOpen) { setIsStatsModalOpen(false); return; }
   if (isFeedbackOpen) { setIsFeedbackOpen(false); return; }
   if (isChangelogOpen) { handleCloseChangelog(); return; }
   if (isTutorialOpen) { handleCloseTutorial(); return; }
   if (isWelcomeOpen) { handleCloseWelcome(); return; }
   if (activeView === 'menu' && isEditingNickname) { setIsEditingNickname(false); return; }

   if (activeView === 'subject') {
    closeSubjectPage();
    return;
   }
   if (activeView === 'semester' || activeView === 'calendar' || activeView === 'menu') {
    navigateWithSlide('home');
    return;
   }

   isHandlingPopStateRef.current = false;
  };

  window.addEventListener('popstate', handlePopState);
  return () => window.removeEventListener('popstate', handlePopState);
 });

 const overlaySavedScrollPosRef = useRef(0);
 const overlayAnchorItemIdRef = useRef(null);
 const prevAnyModalOpenRef = useRef(false);
 const lastKnownScrollPosByViewRef = useRef({ home: 0, semester: 0, subject: 0, calendar: 0, menu: 0 });

 const getCurrentDocumentScrollTop = () => {
 if (typeof window === 'undefined') return 0;
 return Math.max(
 window.scrollY || 0,
 window.pageYOffset || 0,
 document.documentElement ? document.documentElement.scrollTop : 0,
 document.body ? document.body.scrollTop : 0
 );
 };

 useEffect(() => {
 if (isAnyModalOpen) return;
 const trackScroll = () => {
 const y = getCurrentDocumentScrollTop();
 lastKnownScrollPosByViewRef.current[activeView] = y;
 };
 trackScroll();
 window.addEventListener('scroll', trackScroll, { passive: true });
 return () => window.removeEventListener('scroll', trackScroll);
 }, [activeView, isAnyModalOpen]);

 const captureScrollBeforeOverlay = (anchorItemId = null) => {
 const currentY = Math.max(
 getCurrentDocumentScrollTop(),
 lastKnownScrollPosByViewRef.current[activeView] || 0
 );
 overlaySavedScrollPosRef.current = currentY;
 if (anchorItemId) {
 overlayAnchorItemIdRef.current = anchorItemId;
 }
 };

 const normalizeItemModalSnapshot = (m) => {
 if (!m) return null;
 const norm = (v) => (v === null || v === undefined ? '' : String(v).trim());
 return {
 title: norm(m.title),
 date: norm(m.date),
 time: norm(m.time),
 achieved: norm(m.achieved),
 max: norm(m.max),
 bonusPoints: norm(m.bonusPoints)
 };
 };

 const hasUnsavedItemModalChanges = () => {
 if (!itemModal || !itemModalInitialRef.current) return false;
 const cur = normalizeItemModalSnapshot(itemModal);
 const init = itemModalInitialRef.current;
 return (
 cur.title !== init.title ||
 cur.date !== init.date ||
 cur.time !== init.time ||
 cur.achieved !== init.achieved ||
 cur.max !== init.max ||
 cur.bonusPoints !== init.bonusPoints
 );
 };

 const closeItemModalForce = () => {
 setIsItemUnsavedWarningOpen(false);
 itemModalInitialRef.current = null;
 setItemModal(null);
 };

 const requestCloseItemModal = () => {
 if (hasUnsavedItemModalChanges()) {
 setIsItemUnsavedWarningOpen(true);
 return false;
 }
 closeItemModalForce();
 return true;
 };

 const openItemEditorModal = (modalState) => {
 if (!itemModal) {
 captureScrollBeforeOverlay(modalState?.id || null);
 }
 itemModalInitialRef.current = normalizeItemModalSnapshot(modalState);
 setIsItemUnsavedWarningOpen(false);
 setItemModal(modalState);
 };

 useEffect(() => {
 if (isAnyModalOpen && !prevAnyModalOpenRef.current) {
 const trackedY = lastKnownScrollPosByViewRef.current[activeView] || 0;
 const liveY = getCurrentDocumentScrollTop();
 const bestY = Math.max(overlaySavedScrollPosRef.current || 0, trackedY, liveY);
 if (bestY > 0) {
 overlaySavedScrollPosRef.current = bestY;
 }
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 if (document.documentElement) document.documentElement.scrollTop = 0;
 if (document.body) document.body.scrollTop = 0;
 } else if (!isAnyModalOpen && prevAnyModalOpenRef.current) {
 const restoreY = Math.max(
 overlaySavedScrollPosRef.current || 0,
 lastKnownScrollPosByViewRef.current[activeView] || 0
 );
 const anchorId = overlayAnchorItemIdRef.current;

 const performRestore = () => {
 if (restoreY > 0) {
 window.scrollTo({ top: restoreY, left: 0, behavior: 'auto' });
 if (document.documentElement) document.documentElement.scrollTop = restoreY;
 if (document.body) document.body.scrollTop = restoreY;
 }
 if (anchorId) {
 const rowEl = document.querySelector(`[data-assessment-row-id="${anchorId}"]`);
 if (rowEl && typeof rowEl.getBoundingClientRect === 'function') {
 const rect = rowEl.getBoundingClientRect();
 const vh = window.innerHeight || document.documentElement.clientHeight || 0;
 if (rect.top < 72 || rect.bottom > vh - 24) {
 rowEl.scrollIntoView({ behavior: 'auto', block: 'center' });
 }
 }
 }
 };

 performRestore();
 requestAnimationFrame(() => {
 performRestore();
 requestAnimationFrame(() => {
 performRestore();
 setTimeout(() => {
 performRestore();
 overlaySavedScrollPosRef.current = 0;
 overlayAnchorItemIdRef.current = null;
 }, 90);
 });
 });
 }
 prevAnyModalOpenRef.current = isAnyModalOpen;
 }, [isAnyModalOpen, activeView]);

 const handleSaveBucketModal = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!activeSubject || !bucketModal) return;
 const trimmed = bucketModal.title.trim();
 if (!trimmed) return;

 const parsedCap = bucketModal.maxPoints === '' || bucketModal.maxPoints === null || bucketModal.maxPoints === undefined
 ? null
 : Number(bucketModal.maxPoints);

 const existingBuckets = activeSubject.customBuckets || [];
 const formattedBucket = {
 id: bucketModal.id || `bucket_${Date.now()}`,
 title: trimmed,
 maxPoints: parsedCap
 };

 const updatedBuckets = bucketModal.id
 ? existingBuckets.map(b => (b.id === bucketModal.id ? formattedBucket : b))
 : [...existingBuckets, formattedBucket];

 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 customBuckets: updatedBuckets
 });
 setBucketModal(null);
 };

 const handleDeleteBucket = async (bucketId) => {
 if (!activeSubject) return;
 if (!confirm('Biztosan törlöd ezt a gyűjtőt és a benne lévő összes tételt?')) return;
 const updatedBuckets = (activeSubject.customBuckets || []).filter(b => b.id !== bucketId);
 const updatedAssessments = (activeSubject.assessments || []).filter(a => a.bucketId !== bucketId);
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 customBuckets: updatedBuckets,
 assessments: updatedAssessments
 });
 };

 const handleSaveItemModal = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!activeSubject || !itemModal) return;

 const parsedAchieved = itemModal.achieved === '' || itemModal.achieved === null || itemModal.achieved === undefined
 ? null
 : Number(itemModal.achieved);
 if (itemModal.achieved !== '' && itemModal.achieved !== null && itemModal.achieved !== undefined && isNaN(parsedAchieved)) {
 return;
 }

 if (itemModal.isAutoExam) {
 const autoExamItemId = `auto_exam_${activeSubject.id}`;
 if (isSim) {
 setSimScores(prev => ({
 ...prev,
 [autoExamItemId]: parsedAchieved === null ? undefined : parsedAchieved
 }));
 } else {
 const normalizedAutoExamTime = itemModal.time ? (parseKeyboardAttendanceTime(itemModal.time) || normalizeTimeHHMM(itemModal.time, '')) : '';
 const parsedAutoExamBonus = (itemModal.bonusPoints !== '' && itemModal.bonusPoints !== null && itemModal.bonusPoints !== undefined && !isNaN(Number(itemModal.bonusPoints)))
 ? Number(itemModal.bonusPoints)
 : null;
 const nextAutoExamMax = 100;

 const updatePayload = {
 autoExamScore: parsedAchieved,
 autoExamMax: nextAutoExamMax,
 autoExamBonusPoints: parsedAutoExamBonus,
 autoExamDate: itemModal.date || '',
 autoExamTime: normalizedAutoExamTime
 };
 if (parsedAchieved !== null && (parsedAchieved + (parsedAutoExamBonus || 0)) >= 59.5 && activeSubject.isFailed) {
 updatePayload.isFailed = false;
 }
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), updatePayload);
 }
 closeItemModalForce();
 return;
 }

 const existing = activeSubject.assessments || [];
 let finalTitle = (itemModal.title || '').trim();
 if (!finalTitle) {
 if (itemModal.category === 'ZH') {
 finalTitle = activeSubject.courseKind === 'exam' ? 'Vizsga' : getNextZhTitle(existing);
 } else {
 return;
 }
 }

 const rawParsedMax = (itemModal.max === '' || itemModal.max === null || itemModal.max === undefined)
 ? null
 : Number(itemModal.max);
 const parsedMax = activeSubject.courseKind === 'exam' ? 100 : rawParsedMax;
 const parsedBonus = (itemModal.category === 'ZH' && itemModal.bonusPoints !== '' && itemModal.bonusPoints !== null && itemModal.bonusPoints !== undefined)
 ? Number(itemModal.bonusPoints)
 : null;

 if (isSim && itemModal.id) {
 setSimScores(prev => ({
 ...prev,
 [itemModal.id]: parsedAchieved === null ? undefined : parsedAchieved
 }));
 closeItemModalForce();
 return;
 }

 const prevItem = itemModal.id ? existing.find(a => a.id === itemModal.id) : null;
 const itemId = itemModal.id || `item_${Date.now()}`;
 const subjSem = activeSubject.semester || selectedSemester;
 const subjCanonSem = getCanonicalSemesterCode(subjSem);
 const pendingForSubjSem =
 (subjSem && jokerPendingBySem[subjSem]) ||
 (subjCanonSem && jokerPendingBySem[subjCanonSem]) ||
 null;
 const hasRewrittenJokerInSubjSem = subjects.some(
 s =>
 (s.semester === subjSem || (subjCanonSem && getCanonicalSemesterCode(s.semester) === subjCanonSem)) &&
 (s.assessments || []).some(a => a.isJokerRewritten)
 );
 const isCompletingPendingJokerHere = Boolean(
 !isSim &&
 !hasRewrittenJokerInSubjSem &&
 itemModal.category === 'ZH' &&
 parsedAchieved !== null &&
 pendingForSubjSem &&
 pendingForSubjSem.subjectId === activeSubject.id &&
 pendingForSubjSem.assessmentId === itemId
 );

 const normalizedItemTime = itemModal.time ? (parseKeyboardAttendanceTime(itemModal.time) || normalizeTimeHHMM(itemModal.time, '')) : '';
 const formattedItem = {
 id: itemId,
 category: itemModal.category,
 title: finalTitle,
 date: itemModal.date || '',
 time: normalizedItemTime,
 max: parsedMax,
 achieved: parsedAchieved,
 ...(itemModal.category === 'ZH' ? { bonusPoints: parsedBonus } : {}),
 ...(itemModal.category === 'Egyeb' ? { bucketId: itemModal.bucketId || null } : {}),
 ...(prevItem?.isRewrittenExamAttempt ? { isRewrittenExamAttempt: true } : {}),
 ...(prevItem?.attemptNumber !== undefined ? { attemptNumber: prevItem.attemptNumber } : {}),
 ...(isCompletingPendingJokerHere
 ? {
 isJokerRewritten: true,
 jokerOriginalAchieved: prevItem?.isJokerRewritten
 ? (prevItem.jokerOriginalAchieved ?? null)
 : (prevItem?.achieved !== undefined && prevItem?.achieved !== '' ? prevItem.achieved : null)
 }
 : prevItem?.isJokerRewritten
 ? {
 isJokerRewritten: true,
 jokerOriginalAchieved: prevItem.jokerOriginalAchieved ?? null
 }
 : {})
 };

 const hasExisting = existing.some(a => a.id === itemId);
 const updated = hasExisting
 ? existing.map(a => (a.id === itemId ? formattedItem : a))
 : [...existing, formattedItem];

 const itemUpdatePayload = {
 assessments: updated
 };
 if (activeSubject.isIntensive && parsedAchieved !== null) {
 itemUpdatePayload.manualGrade = '';
 itemUpdatePayload.isFailed = false;
 } else if (
 activeSubject.courseKind === 'exam' &&
 parsedAchieved !== null &&
 parsedAchieved >= 59.5 &&
 activeSubject.isFailed
 ) {
 itemUpdatePayload.isFailed = false;
 }
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), itemUpdatePayload);
 if (isCompletingPendingJokerHere) {
 persistJokerPendingForSemester(subjSem, null);
 }
 closeItemModalForce();
 };

 const handleDeleteAssessment = async (itemId, closeItemModal = false) => {
 if (!activeSubject || !itemId) return;
 const updated = (activeSubject.assessments || []).filter(a => a.id !== itemId);
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 assessments: updated
 });
 const subjSem = activeSubject.semester || selectedSemester;
 const subjCanonSem = getCanonicalSemesterCode(subjSem);
 const pendingForSubjSem =
 (subjSem && jokerPendingBySem[subjSem]) ||
 (subjCanonSem && jokerPendingBySem[subjCanonSem]) ||
 null;
 if (
 pendingForSubjSem &&
 pendingForSubjSem.subjectId === activeSubject.id &&
 pendingForSubjSem.assessmentId === itemId
 ) {
 persistJokerPendingForSemester(subjSem, null);
 }
 if (closeItemModal) {
 closeItemModalForce();
 showToast('Tétel törölve.');
 }
 };

 const handleRewriteExam = (subj) => {
 if (!user || !subj) return;
 const st = subjectStatsMap[subj.id] || calcStats(subj);

 if (subj.courseKind === 'exam') {
  const existing = toArraySafe(subj.assessments);
  const currentActive = existing[0] || null;
  if (!currentActive) return;
  if (existing.length >= 3) {
   showToast('A BGE szabályzata szerint maximum 3 alkalommal lehet vizsgázni.');
   return;
  }
  const effScore = getEffectiveScore(currentActive);
  const hasScore = effScore !== null && effScore !== undefined && effScore !== '' && !isNaN(Number(effScore));
  if (!hasScore || Number(effScore) >= 59.5) return;
  if (isSim) {
   showToast('Szimulátor módban a vizsga újraírása csak valós adatbázis-mentéssel rögzíthető.');
   return;
  }
  captureScrollBeforeOverlay();
  setRewriteExamModal({
   subject: subj,
   nextAttemptNum: existing.length + 1,
   date: '',
   time: ''
  });
  return;
 }

 if (!st.needsAutoExam || !st.canRewriteAutoExam) return;
 const history = Array.isArray(subj.autoExamHistory) ? subj.autoExamHistory : [];
 if (history.length >= 2) {
  showToast('A BGE szabályzata szerint maximum 3 alkalommal lehet vizsgázni.');
  return;
 }
 captureScrollBeforeOverlay();
 setRewriteExamModal({
  subject: subj,
  nextAttemptNum: history.length + 2,
  date: '',
  time: ''
 });
 };

 const handleConfirmRewriteExam = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!user || !rewriteExamModal || isSavingRewriteExam) return;

 const { subject: subj, nextAttemptNum, date, time } = rewriteExamModal;
 const normDate = normalizeDateToIso(date) || String(date || '').trim();
 const normTime = time ? (parseKeyboardAttendanceTime(time) || normalizeTimeHHMM(time, '')) : '';
 if (!normDate) {
  showToast('Add meg a következő vizsga dátumát!');
  return;
 }

 setIsSavingRewriteExam(true);
 try {
  const st = subjectStatsMap[subj.id] || calcStats(subj);
  const now = Date.now();
  const rand = () => Math.random().toString(36).slice(2, 6);

  if (subj.courseKind === 'exam') {
   const existing = toArraySafe(subj.assessments);
   const currentActive = existing[0] || null;
   if (!currentActive || existing.length >= 3) return;
   const effScore = getEffectiveScore(currentActive);
   const archivedCurrent = {
    ...currentActive,
    achieved: Number(effScore),
    isRewrittenExamAttempt: true,
    attemptNumber: existing.length === 1 ? 1 : (currentActive.attemptNumber || 1)
   };
   const newExamAttempt = {
    id: `exam_${now}_${rand()}`,
    category: 'ZH',
    title: `${nextAttemptNum}. vizsga`,
    date: normDate,
    time: normTime,
    max: 100,
    achieved: null,
    attemptNumber: nextAttemptNum
   };
   const updatedAssessments = [newExamAttempt, archivedCurrent, ...existing.slice(1)];
   await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
    assessments: updatedAssessments,
    isFailed: false
   });
   setRewriteExamModal(null);
   showToast(`${nextAttemptNum}. vizsgaalkalom rögzítve: ${normDate}${normTime ? ` • ${normTime}` : ''}`);
   return;
  }

  const history = Array.isArray(subj.autoExamHistory) ? subj.autoExamHistory : [];
  if (history.length >= 2) return;
  const currentAttemptNum = history.length + 1;
  const effAutoScore = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
  const archivedEntry = {
   id: `auto_exam_hist_${now}_${rand()}`,
   attemptNumber: currentAttemptNum,
   title: `${currentAttemptNum}. vizsga`,
   achieved: Number(effAutoScore),
   max: st.autoExamMax || 100,
   date: subj.autoExamDate || '',
   time: subj.autoExamTime || ''
  };
  const updatedHistory = [archivedEntry, ...history];
  if (isSim) {
   setSimScores(prev => {
    const next = { ...prev };
    delete next[`auto_exam_${subj.id}`];
    return next;
   });
  }
  await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
   autoExamHistory: updatedHistory,
   autoExamScore: null,
   autoExamDate: normDate,
   autoExamTime: normTime,
   isFailed: false
  });
  setRewriteExamModal(null);
  showToast(`${nextAttemptNum}. vizsgaalkalom rögzítve: ${normDate}${normTime ? ` • ${normTime}` : ''}`);
 } catch (err) {
  alert('Hiba a következő vizsga rögzítésekor: ' + err.message);
 } finally {
  setIsSavingRewriteExam(false);
 }
 };

 const handleUndoRewriteExam = async (subj) => {
 if (!user || !subj) return;

 if (subj.courseKind === 'exam') {
  const existing = toArraySafe(subj.assessments);
  if (existing.length <= 1) return;
  const activeAttempt = existing[0];
  const effScore = getEffectiveScore(activeAttempt);
  const hasScore = effScore !== null && effScore !== undefined && effScore !== '' && !isNaN(Number(effScore));
  if (hasScore) {
   showToast('Csak akkor vonható vissza az újraírás, ha még nincs beírva az új eredmény.');
   return;
  }

  const previousAttempt = existing[1];
  const remainingOlder = existing.slice(2);
  const restoredPrevious = {
   ...previousAttempt,
   title: remainingOlder.length === 0 ? 'Vizsga' : (previousAttempt.title || `${remainingOlder.length + 1}. vizsga`),
   isRewrittenExamAttempt: false
  };
  const updatedAssessments = [restoredPrevious, ...remainingOlder];

  if (isSim) {
   setSimScores(prev => {
    const next = { ...prev };
    delete next[activeAttempt.id];
    return next;
   });
  }

  await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
   assessments: updatedAssessments,
   isFailed: false
  });

  showToast('Vizsga újraírása visszavonva, az előző eredmény visszaállítva.');
  return;
 }

 const history = Array.isArray(subj.autoExamHistory) ? subj.autoExamHistory : [];
 if (history.length === 0) return;
 const effAuto = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
 const hasAutoVal = effAuto !== null && effAuto !== undefined && effAuto !== '' && !isNaN(Number(effAuto));
 if (hasAutoVal) {
  showToast('Csak akkor vonható vissza az újraírás, ha még nincs beírva az új eredmény.');
  return;
 }

 const [latestArchived, ...olderHistory] = history;

 if (isSim) {
  setSimScores(prev => {
   const next = { ...prev };
   delete next[`auto_exam_${subj.id}`];
   return next;
  });
 }

 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
  autoExamHistory: olderHistory,
  autoExamScore: latestArchived.achieved !== undefined && latestArchived.achieved !== null ? Number(latestArchived.achieved) : null,
  autoExamDate: latestArchived.date || '',
  autoExamTime: latestArchived.time || '',
  isFailed: false
 });

 showToast('Vizsga újraírása visszavonva, az előző eredmény visszaállítva.');
 };

 const detectAttendanceSeriesProposal = (sessionsList) => {
  const list = Array.isArray(sessionsList) ? sessionsList : [];
  if (list.length < 3) return null;

  const filledIndices = [];
  for (let i = 0; i < list.length; i++) {
   if (normalizeDateToIso(list[i]?.date)) {
    filledIndices.push(i);
   }
  }
  if (filledIndices.length < 2) return null;

  const emptyIndices = [];
  for (let i = 0; i < list.length; i++) {
   if (!normalizeDateToIso(list[i]?.date)) {
    emptyIndices.push(i);
   }
  }
  if (emptyIndices.length === 0) return null;

  const idx1 = filledIndices[filledIndices.length - 2];
  const idx2 = filledIndices[filledIndices.length - 1];
  const indexGap = idx2 - idx1;
  if (indexGap <= 0) return null;

  const firstIso = normalizeDateToIso(list[idx1]?.date);
  const secondIso = normalizeDateToIso(list[idx2]?.date);
  if (!firstIso || !secondIso) return null;

  const [y1, m1, d1] = firstIso.split('-').map(Number);
  const [y2, m2, d2] = secondIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  const diffMs = utc2 - utc1;
  if (diffMs <= 0) return null;

  const stepMsPerSlot = diffMs / indexGap;
  const stepDays = Math.round(stepMsPerSlot / 86400000);
  const t1 = (list[idx1]?.time || '').trim();
  const t2 = (list[idx2]?.time || '').trim();
  const commonTime = t2 || t1 || '';

  const previewItems = [];
  const nextList = list.map((item, i) => {
   const curDate = normalizeDateToIso(item?.date);
   if (curDate) return { ...item };

   const targetUtc = new Date(Math.round(utc1 + (i - idx1) * stepMsPerSlot));
   const iso = `${targetUtc.getUTCFullYear()}-${String(targetUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(targetUtc.getUTCDate()).padStart(2, '0')}`;
   const curTime = (item?.time || '').trim();
   const finalTime = curTime || commonTime;
   previewItems.push({ index: i + 1, date: iso, time: finalTime });
   return {
    ...item,
    date: iso,
    time: finalTime
   };
  });

  if (previewItems.length === 0) return null;

  return {
   updatedList: nextList,
   autoFilledCount: previewItems.length,
   stepDays,
   commonTime,
   sampleRows: previewItems.slice(0, 3),
   signature: `${filledIndices.join(',')}|${firstIso}|${secondIso}|${commonTime}|${emptyIndices.length}`
  };
 };

 const detectAssessmentSeriesProposal = (itemsList, categoryLabel = 'Tétel') => {
  const list = Array.isArray(itemsList) ? itemsList : [];
  if (list.length < 2) return null;

  // Detect patterns across the ordered items in this collector:
  // Pattern A: Date progression (when >= 2 items have dates and >= 1 item has empty date)
  // Pattern B: Max points repetition (when >= 2 items have the exact same max points and >= 1 item has empty max)
  // Pattern C: Time repetition (when >= 1 item with date has time and target dated items lack time)
  const datedIndices = [];
  const maxFilledIndices = [];
  const timedIndices = [];

  list.forEach((it, idx) => {
   if (normalizeDateToIso(it?.date)) datedIndices.push(idx);
   if (it?.max !== null && it?.max !== undefined && it?.max !== '' && !isNaN(Number(it.max))) {
    maxFilledIndices.push(idx);
   }
   if ((it?.time || '').trim()) timedIndices.push(idx);
  });

  let hasDatePattern = false;
  let utc1 = 0;
  let idx1 = 0;
  let stepMsPerSlot = 0;
  let stepDays = 0;

  if (datedIndices.length >= 2 && datedIndices.length < list.length) {
   const dIdx1 = datedIndices[datedIndices.length - 2];
   const dIdx2 = datedIndices[datedIndices.length - 1];
   const gap = dIdx2 - dIdx1;
   if (gap > 0) {
    const iso1 = normalizeDateToIso(list[dIdx1]?.date);
    const iso2 = normalizeDateToIso(list[dIdx2]?.date);
    if (iso1 && iso2) {
     const [y1, m1, d1] = iso1.split('-').map(Number);
     const [y2, m2, d2] = iso2.split('-').map(Number);
     const u1 = Date.UTC(y1, m1 - 1, d1);
     const u2 = Date.UTC(y2, m2 - 1, d2);
     if (u2 > u1) {
      hasDatePattern = true;
      utc1 = u1;
      idx1 = dIdx1;
      stepMsPerSlot = (u2 - u1) / gap;
      stepDays = Math.round(stepMsPerSlot / 86400000);
     }
    }
   }
  }

  let hasMaxPattern = false;
  let commonMax = null;
  if (maxFilledIndices.length >= 2 && maxFilledIndices.length < list.length) {
   const m1 = Number(list[maxFilledIndices[maxFilledIndices.length - 2]].max);
   const m2 = Number(list[maxFilledIndices[maxFilledIndices.length - 1]].max);
   if (!isNaN(m1) && !isNaN(m2) && m1 === m2 && m1 > 0) {
    hasMaxPattern = true;
    commonMax = m2;
   }
  }

  const commonTime = timedIndices.length > 0
   ? (list[timedIndices[timedIndices.length - 1]]?.time || '').trim()
   : '';

  if (!hasDatePattern && !hasMaxPattern) return null;

  const updatesById = {};
  const previewParts = [];
  let affectedCount = 0;

  list.forEach((it, i) => {
   const patch = {};
   let changed = false;

   if (hasDatePattern && !normalizeDateToIso(it?.date)) {
    const targetUtc = new Date(Math.round(utc1 + (i - idx1) * stepMsPerSlot));
    const iso = `${targetUtc.getUTCFullYear()}-${String(targetUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(targetUtc.getUTCDate()).padStart(2, '0')}`;
    patch.date = iso;
    if (!(it?.time || '').trim() && commonTime) {
     patch.time = commonTime;
    }
    changed = true;
   } else if (commonTime && normalizeDateToIso(it?.date) && !(it?.time || '').trim()) {
    patch.time = commonTime;
    changed = true;
   }

   if (hasMaxPattern && (it?.max === null || it?.max === undefined || it?.max === '')) {
    patch.max = commonMax;
    changed = true;
   }

   if (changed && it?.id) {
    updatesById[it.id] = patch;
    affectedCount += 1;
    if (previewParts.length < 3) {
     const descBits = [];
     if (patch.date) descBits.push(`${patch.date}${patch.time ? ` ${patch.time}` : ''}`);
     else if (patch.time) descBits.push(patch.time);
     if (patch.max !== undefined) descBits.push(`max ${formatHu(patch.max)} p`);
     previewParts.push(`${it.title || `${i + 1}. ${categoryLabel}`}: ${descBits.join(', ')}`);
    }
   }
  });

  if (affectedCount === 0) return null;

  const patternLabels = [];
  if (hasDatePattern) patternLabels.push(`${stepDays} napos dátumlépésköz`);
  if (hasMaxPattern) patternLabels.push(`egységes ${formatHu(commonMax)} p max pont`);

  return {
   updatesById,
   affectedCount,
   patternSummary: patternLabels.join(' + '),
   previewParts,
   signature: `${list.map(x => `${x.id}:${x.date || ''}:${x.time || ''}:${x.max ?? ''}`).join(';')}`
  };
 };

 const applyExcelSeriesAutoFill = (sessionsList, editedIdx, changes) => {
  const nextList = sessionsList.map((s, idx) =>
   idx === editedIdx ? { ...s, ...changes } : { ...s }
  );

  // Csak akkor indul el, ha a felhasználó dátumot módosít (és pontosan 2 alkalom dátuma van kitöltve)
  if (!Object.prototype.hasOwnProperty.call(changes, 'date')) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  const newDateIso = normalizeDateToIso(changes.date);
  if (!newDateIso || nextList.length < 3) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  // Gyűjtsük ki az összes eddig dátummal kitöltött alkalmat sorrendben
  const filledIndices = [];
  for (let i = 0; i < nextList.length; i++) {
   if (normalizeDateToIso(nextList[i]?.date)) {
    filledIndices.push(i);
   }
  }

  // Szigorúan megvárjuk, míg pontosan 2 alkalom dátuma van beírva
  if (filledIndices.length !== 2) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  const idx1 = filledIndices[0];
  const idx2 = filledIndices[1];
  const indexGap = idx2 - idx1;
  if (indexGap <= 0) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  const firstIso = normalizeDateToIso(nextList[idx1]?.date);
  const secondIso = normalizeDateToIso(nextList[idx2]?.date);
  if (!firstIso || !secondIso) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  const [y1, m1, d1] = firstIso.split('-').map(Number);
  const [y2, m2, d2] = secondIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  const diffMs = utc2 - utc1;
  if (diffMs <= 0) {
   return { updated: nextList, autoFilledCount: 0 };
  }

  const stepMsPerSlot = diffMs / indexGap;
  const t1 = (nextList[idx1]?.time || '').trim();
  const t2 = (nextList[idx2]?.time || '').trim();
  const commonTime = (editedIdx === idx2 ? t2 : t1) || t2 || t1 || '';

  let autoFilledCount = 0;
  for (let i = 0; i < nextList.length; i++) {
   if (i === idx1 || i === idx2) continue;
   const curDate = normalizeDateToIso(nextList[i]?.date);
   if (curDate) continue;

   const targetUtc = new Date(Math.round(utc1 + (i - idx1) * stepMsPerSlot));
   const iso = `${targetUtc.getUTCFullYear()}-${String(targetUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(targetUtc.getUTCDate()).padStart(2, '0')}`;
   const curTime = (nextList[i]?.time || '').trim();

   nextList[i] = {
    ...nextList[i],
    date: iso,
    time: curTime || commonTime
   };
   autoFilledCount += 1;
  }

  return { updated: nextList, autoFilledCount };
 };

 const handleUpdateSession = async (sessionIdx, changes) => {
 if (!activeSubject) return;
 const baseSessions = createDefaultSessions(
 activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length,
 activeSubject.attendanceSessions || []
 );
 const updated = baseSessions.map((s, idx) => {
  if (idx !== sessionIdx) return { ...s };
  const merged = { ...s, ...changes };
  if (
   Object.prototype.hasOwnProperty.call(changes, 'time') &&
   !Object.prototype.hasOwnProperty.call(changes, 'endTime') &&
   !String(merged.endTime || '').trim()
  ) {
   merged.endTime = deriveDefaultSessionEndTime(merged.time);
  }
  return merged;
 });
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 attendanceSessions: updated
 });
 };

 const handleApplyDetectedAttendanceAutoFill = async (kind, proposal) => {
 if (!activeSubject || !proposal?.updatedList) return;
 const fieldName = kind === 'lecture' ? 'lectureAttendanceSessions' : 'attendanceSessions';
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 [fieldName]: proposal.updatedList
 });
 showToast(
 kind === 'lecture'
  ? `Automatikus kitöltés alkalmazva: ${proposal.autoFilledCount} előadás sora kitöltve!`
  : `Automatikus kitöltés alkalmazva: ${proposal.autoFilledCount} gyakorlati alkalom sora kitöltve!`
 );
 };

 const handleApplyDetectedAssessmentAutoFill = async (collectorLabel, proposal) => {
 if (!activeSubject || !proposal?.updatesById) return;
 const existing = toArraySafe(activeSubject.assessments);
 const updated = existing.map(item => {
  const patch = proposal.updatesById[item.id];
  return patch ? { ...item, ...patch } : item;
 });
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 assessments: updated
 });
 showToast(`Automatikus kitöltés alkalmazva (${collectorLabel}): ${proposal.affectedCount} tétel frissítve!`);
 };

 const handleUpdateLectureSession = async (sessionIdx, changes) => {
 if (!activeSubject) return;
 const baseLectureSessions = createDefaultSessions(
 Math.max(
  Number(activeSubject.totalClasses) || 0,
  Number(activeSubject.totalLectures) || 0,
  (activeSubject.lectureAttendanceSessions || []).length
 ),
 activeSubject.lectureAttendanceSessions || []
 );
 const updated = baseLectureSessions.map((s, idx) => {
  if (idx !== sessionIdx) return { ...s };
  const merged = { ...s, ...changes };
  if (
   Object.prototype.hasOwnProperty.call(changes, 'time') &&
   !Object.prototype.hasOwnProperty.call(changes, 'endTime') &&
   !String(merged.endTime || '').trim()
  ) {
   merged.endTime = deriveDefaultSessionEndTime(merged.time);
  }
  return merged;
 });
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 lectureAttendanceSessions: updated
 });
 };

 const subjectsMissingAttendanceDates = useMemo(() => {
  const isSessionComplete = (s) => {
   const hasDate = Boolean(s?.date && String(s.date).trim());
   const hasStartTime = Boolean(s?.time && String(s.time).trim());
   const hasExplicitEnd = Boolean(s?.endTime && String(s.endTime).trim());
   const hasEnd = hasExplicitEnd || (hasStartTime && Boolean(deriveDefaultSessionEndTime(s.time)));
   return hasDate && hasStartTime && hasEnd;
  };

  return semesterSubjects.filter((subj) => {
   if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return false;
   const pracTotal = Math.max(Number(subj.totalClasses) || 0, toArraySafe(subj.attendanceSessions).length);
   const pracSessions = createDefaultSessions(pracTotal, toArraySafe(subj.attendanceSessions));
   const missingPractice = pracTotal > 0 && pracSessions.some(s => !isSessionComplete(s));

   const hasLec = subj.hasLectures !== false;
   const lecTotal = hasLec ? Math.max(Number(subj.totalLectures) || 0, pracTotal, toArraySafe(subj.lectureAttendanceSessions).length) : 0;
   const lecSessions = hasLec ? createDefaultSessions(lecTotal, toArraySafe(subj.lectureAttendanceSessions)) : [];
   const missingLecture = hasLec && lecTotal > 0 && lecSessions.some(s => !isSessionComplete(s));

   return missingPractice || missingLecture;
  });
 }, [semesterSubjects]);

 const hasMissingAttendanceDates = subjectsMissingAttendanceDates.length > 0;
 const handleOpenTimetableImportModal = () => {
  setTimetableImportStep('upload');
  setTimetableImportError('');
  setTimetableImportPreview(null);
  setManualTimetableMap({});
  setIsTimetableImportModalOpen(true);
 };

 const handleTimetableExcelFileSelected = async (e) => {
  const file = e.target?.files?.[0];
  if (e.target) {
   e.target.value = '';
  }
  if (!file) return;

  setIsParsingTimetableExcel(true);
  setTimetableImportError('');
  setTimetableImportPreview(null);
  setManualTimetableMap({});

  try {
   const buffer = await file.arrayBuffer();
   const parsed = await parseNeptunTimetableWorkbook(buffer, selectedSemester);

   if (!parsed || parsed.totalEvents === 0 || parsed.courses.length === 0) {
    setTimetableImportError(
     'Nem találtunk feldolgozható órarendi alkalmakat a fájlban. Ellenőrizd, hogy a Neptun Naptár → Naptár kezelése → Naptár exportálása (Excel) fájlt választottad-e ki!'
    );
    return;
   }

   const matchResult = matchTimetableToSemesterSubjects(parsed, semesterSubjects);
   const eligibleSubjectsCount = matchResult.matched.length + matchResult.unmatchedSubjects.length;
   if (eligibleSubjectsCount === 0) {
    setTimetableImportError(
     'Ebben a félévben nincs olyan tárgyad, amelyhez jelenléti alkalmakat lehetne rendelni (vizsgakurzusokhoz nem tartozik jelenlét).'
    );
    return;
   }

   setTimetableImportPreview({
    fileName: file.name,
    totalEvents: parsed.totalEvents,
    matched: matchResult.matched,
    unmatchedSubjects: matchResult.unmatchedSubjects,
    unmatchedExcelCourses: matchResult.unmatchedExcelCourses,
    allExcelCourses: matchResult.allExcelCourses
   });
   setTimetableImportStep('review');
  } catch (err) {
   console.error('Órarend Excel feldolgozási hiba:', err);
   setTimetableImportError(
    'Hiba történt az órarend Excel fájl beolvasása közben. Kérjük, tölts fel érvényes .xlsx vagy .xls fájlt!'
   );
  } finally {
   setIsParsingTimetableExcel(false);
  }
 };

 const handleApplyTimetableImport = async () => {
  if (!user || !timetableImportPreview || isSavingTimetableImport) return;
  const autoMatchedItems = timetableImportPreview.matched || [];
  const allExcelCourses = timetableImportPreview.allExcelCourses || [];
  const manuallyPairedItems = (timetableImportPreview.unmatchedSubjects || [])
   .map((uSubj) => {
    const chosenNormName = manualTimetableMap[uSubj.subjectId];
    if (!chosenNormName) return null;
    const foundExcel = allExcelCourses.find(c => c.normalizedName === chosenNormName);
    if (!foundExcel) return null;
    return {
     subjectId: uSubj.subjectId,
     subjectName: uSubj.subjectName,
     excelCourseName: foundExcel.name,
     excelNormalizedName: foundExcel.normalizedName,
     practice: foundExcel.practice,
     lecture: foundExcel.lecture,
     hasLectures: uSubj.hasLectures
    };
   })
   .filter(Boolean);

  const matchedItems = [...autoMatchedItems, ...manuallyPairedItems];
  if (matchedItems.length === 0) return;

  setIsSavingTimetableImport(true);
  try {
   const batch = writeBatch(db);
   const now = Date.now();
   let updatedSubjectsCount = 0;
   let totalFilledSessions = 0;

   const mergeTimetableIntoSessions = (existingRaw, importedEvents, targetCount, prefix) => {
    const existing = toArraySafe(existingRaw);
    const finalCount = Math.max(targetCount, importedEvents.length);
    const statusByDate = new Map();
    existing.forEach((s) => {
     if (s && s.date && s.status) {
      const iso = normalizeDateToIso(s.date);
      if (iso && !statusByDate.has(iso)) {
       statusByDate.set(iso, s.status);
      }
     }
    });

    return Array.from({ length: finalCount }, (_, idx) => {
     const ex = existing[idx];
     const imp = importedEvents[idx];
     if (imp) {
      const preservedStatus = statusByDate.get(imp.date) ?? (ex && !ex.date ? (ex.status ?? null) : (ex?.status ?? null));
      return {
       id: ex?.id || `${prefix}_${idx + 1}_${now}_${Math.random().toString(36).slice(2, 6)}`,
       index: idx + 1,
       date: imp.date,
       time: imp.time || '',
       endTime: imp.endTime || '',
       status: preservedStatus
      };
     }
     return {
      id: ex?.id || `${prefix}_${idx + 1}_${now}_${Math.random().toString(36).slice(2, 6)}`,
      index: idx + 1,
      date: ex?.date || '',
      time: ex?.time || '',
      endTime: ex?.endTime || '',
      status: ex?.status ?? null
     };
    });
   };

   matchedItems.forEach((m) => {
    const subj = semesterSubjects.find(s => s.id === m.subjectId);
    if (!subj) return;

    const updatePayload = {};
    let changed = false;

    if (m.practice.length > 0) {
     const basePracCount = Math.max(Number(subj.totalClasses) || 0, toArraySafe(subj.attendanceSessions).length);
     const mergedPrac = mergeTimetableIntoSessions(subj.attendanceSessions, m.practice, basePracCount, 'att');
     updatePayload.attendanceSessions = mergedPrac;
     if (mergedPrac.length > (Number(subj.totalClasses) || 0)) {
      updatePayload.totalClasses = mergedPrac.length;
     }
     totalFilledSessions += m.practice.length;
     changed = true;
    }

    if (m.lecture.length > 0) {
     const baseLecCount = Math.max(
      Number(subj.totalLectures) || 0,
      Number(subj.totalClasses) || 0,
      toArraySafe(subj.lectureAttendanceSessions).length
     );
     const mergedLec = mergeTimetableIntoSessions(subj.lectureAttendanceSessions, m.lecture, baseLecCount, 'lec');
     updatePayload.hasLectures = true;
     updatePayload.lectureAttendanceSessions = mergedLec;
     updatePayload.totalLectures = mergedLec.length;
     totalFilledSessions += m.lecture.length;
     changed = true;
    }

    if (changed) {
     batch.update(doc(db, 'users', user.uid, 'subjects', subj.id), updatePayload);
     updatedSubjectsCount += 1;
    }
   });

   await batch.commit();
   setIsTimetableImportModalOpen(false);
   setTimetableImportStep('upload');
   setTimetableImportPreview(null);
   setManualTimetableMap({});
   setTimetableImportError('');
   showToast(`Órarend importálva: ${updatedSubjectsCount} tárgynál összesen ${totalFilledSessions} időpont beírva!`);
  } catch (err) {
   alert('Hiba az órarend mentésekor: ' + err.message);
  } finally {
   setIsSavingTimetableImport(false);
  }
 };


 const semesterAttendanceSummary = useMemo(() => {
 if (!isSemesterStatsOpen) {
 return {
 practiceRows: [],
 lectureRows: [],
 totalPracticePresent: 0,
 totalPracticeAbsent: 0,
 practiceRemaining: 0,
 totalPracticeClasses: 0,
 practicePct: null,
 practiceAbsentPct: 0,
 totalLecturePresent: 0,
 totalLectureAbsent: 0,
 lectureRemaining: 0,
 totalLectureClasses: 0,
 lecturePct: null,
 lectureAbsentPct: 0
 };
 }
 let totalPracticePresent = 0;
 let totalPracticeAbsent = 0;
 let totalPracticeClasses = 0;
 let totalLecturePresent = 0;
 let totalLectureAbsent = 0;
 let totalLectureClasses = 0;
 const practiceRows = [];
 const lectureRows = [];

 semesterSubjects.forEach((subj) => {
 if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return;
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const pPres = Number(st.presentCount) || 0;
 const pAbs = Number(st.absentCount) || 0;
 const pTot = Math.max(Number(st.totalClasses) || 0, toArraySafe(subj.attendanceSessions).length);
 const pRem = Math.max(0, pTot - pPres - pAbs);

 if (pTot > 0) {
  totalPracticePresent += pPres;
  totalPracticeAbsent += pAbs;
  totalPracticeClasses += pTot;

  const minAttAlairasVal = Number(st.minAttAlairas) || 0;
  const minAttMegajanlottVal = Number(st.minAttMegajanlott) || 0;
  const hasReachedMegajanlottAttendance = minAttMegajanlottVal > 0 && pPres >= minAttMegajanlottVal;
  const hasReachedAlairasAttendance = minAttAlairasVal > 0 && pPres >= minAttAlairasVal;

  practiceRows.push({
  id: subj.id,
  name: subj.name || 'Névtelen tárgy',
  practicePresent: pPres,
  practiceAbsent: pAbs,
  practiceRemaining: pRem,
  practiceTotal: pTot,
  practicePresentPct: Math.min(100, Math.max(0, Math.round((pPres / pTot) * 100))),
  practiceAbsentPct: Math.min(100, Math.max(0, Math.round((pAbs / pTot) * 100))),
  minAttAlairas: minAttAlairasVal,
  minAttMegajanlott: minAttMegajanlottVal,
  hasReachedAlairasAttendance,
  hasReachedMegajanlottAttendance,
  attendanceAlairasPossible: Boolean(st.attendanceAlairasPossible)
  });
 }

 if (st.hasLectures) {
 const lPres = Number(st.lecturePresentCount) || 0;
 const lAbs = Number(st.lectureAbsentCount) || 0;
 const lTot = Math.max(Number(st.totalLectures) || 0, pTot, toArraySafe(subj.lectureAttendanceSessions).length);
 const lRem = Math.max(0, lTot - lPres - lAbs);

 if (lTot > 0) {
  totalLecturePresent += lPres;
  totalLectureAbsent += lAbs;
  totalLectureClasses += lTot;

  lectureRows.push({
  id: subj.id,
  name: subj.name || 'Névtelen tárgy',
  lecturePresent: lPres,
  lectureAbsent: lAbs,
  lectureRemaining: lRem,
  lectureTotal: lTot,
  lecturePresentPct: Math.min(100, Math.max(0, Math.round((lPres / lTot) * 100))),
  lectureAbsentPct: Math.min(100, Math.max(0, Math.round((lAbs / lTot) * 100)))
  });
 }
 }
 });

 const practiceRemaining = Math.max(0, totalPracticeClasses - totalPracticePresent - totalPracticeAbsent);
 const lectureRemaining = Math.max(0, totalLectureClasses - totalLecturePresent - totalLectureAbsent);

 return {
 practiceRows,
 lectureRows,
 totalPracticePresent,
 totalPracticeAbsent,
 practiceRemaining,
 totalPracticeClasses,
 practicePct: totalPracticeClasses > 0 ? Math.min(100, Math.max(0, Math.round((totalPracticePresent / totalPracticeClasses) * 100))) : null,
 practiceAbsentPct: totalPracticeClasses > 0 ? Math.min(100, Math.max(0, Math.round((totalPracticeAbsent / totalPracticeClasses) * 100))) : 0,
 totalLecturePresent,
 totalLectureAbsent,
 lectureRemaining,
 totalLectureClasses,
 lecturePct: totalLectureClasses > 0 ? Math.min(100, Math.max(0, Math.round((totalLecturePresent / totalLectureClasses) * 100))) : null,
 lectureAbsentPct: totalLectureClasses > 0 ? Math.min(100, Math.max(0, Math.round((totalLectureAbsent / totalLectureClasses) * 100))) : 0
 };
 }, [isSemesterStatsOpen, semesterSubjects, subjectStatsMap]);

 const semesterZhSummary = useMemo(() => {
 if (!isSemesterStatsOpen) {
 return { rows: [], totalEarned: 0, totalMax: 0, gradedZhCount: 0, totalZhCount: 0, overallPct: null };
 }
 let totalEarned = 0;
 let totalMax = 0;
 let gradedZhCount = 0;
 let totalZhCount = 0;
 const rows = [];

 semesterSubjects.forEach((subj) => {
 if (!subj || subj.disablePointCalc) return;
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const assessments = toArraySafe(subj.assessments);
 const items = [];

 if (subj.courseKind === 'exam') {
  const zhs = assessments.filter(a => a && a.category === 'ZH');
  const examAttemptsAll = zhs.length > 0 ? zhs : assessments;
  const activeExam = examAttemptsAll[0] || null;
  if (activeExam) {
   const eff = getEffectiveScore(activeExam);
   const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
   const earned = hasScore ? +Number(eff).toFixed(2) : null;
   const maxPts = (activeExam.max !== null && activeExam.max !== undefined && activeExam.max !== '' && !isNaN(Number(activeExam.max)))
    ? Number(activeExam.max)
    : 100;

   totalZhCount += 1;
   if (hasScore) {
    gradedZhCount += 1;
    totalEarned += earned;
   }
   if (maxPts > 0) {
    totalMax += maxPts;
   }

   const pct = (hasScore && maxPts > 0)
    ? Math.min(100, Math.max(0, +((earned / maxPts) * 100).toFixed(1)))
    : null;

   items.push({
    id: activeExam.id || `exam_${subj.id}`,
    title: activeExam.title || 'Vizsga',
    hasScore,
    earned,
    maxPts,
    pct,
    isExam: true
   });
  }
 } else {
  const zhs = assessments.filter(a => a && a.category === 'ZH');
  zhs.forEach((zh, zIdx) => {
   const eff = getEffectiveScore(zh);
   const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
   const basePts = hasScore ? Number(eff) : 0;
   const bonusPts = (zh.bonusPoints !== null && zh.bonusPoints !== undefined && zh.bonusPoints !== '' && !isNaN(Number(zh.bonusPoints)))
    ? Number(zh.bonusPoints)
    : 0;
   const earned = hasScore ? +(basePts + bonusPts).toFixed(2) : null;
   const maxPts = (zh.max !== null && zh.max !== undefined && zh.max !== '' && !isNaN(Number(zh.max)))
    ? Number(zh.max)
    : null;

   totalZhCount += 1;
   if (hasScore) {
    gradedZhCount += 1;
    totalEarned += earned;
   }
   if (maxPts !== null && maxPts > 0) {
    totalMax += maxPts;
   }

   const pct = (hasScore && maxPts && maxPts > 0)
    ? Math.min(100, Math.max(0, +((earned / maxPts) * 100).toFixed(1)))
    : null;

   items.push({
    id: zh.id || `zh_${subj.id}_${zIdx}`,
    title: zh.title || `${zIdx + 1}. ZH`,
    hasScore,
    earned,
    maxPts,
    pct,
    isExam: false
   });
  });

  if (st.needsAutoExam) {
   const autoExamRaw = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
   const hasScore = autoExamRaw !== null && autoExamRaw !== undefined && autoExamRaw !== '' && !isNaN(Number(autoExamRaw));
   const earned = hasScore ? +Number(autoExamRaw).toFixed(2) : null;
   const maxPts = st.autoExamMax || 100;

   totalZhCount += 1;
   if (hasScore) {
    gradedZhCount += 1;
    totalEarned += earned;
   }
   totalMax += maxPts;

   const pct = hasScore
    ? Math.min(100, Math.max(0, +((earned / maxPts) * 100).toFixed(1)))
    : null;

   items.push({
    id: `auto_exam_${subj.id}`,
    title: st.autoExamAttemptCount > 1 ? `${st.autoExamAttemptCount}. vizsga` : 'Vizsga',
    hasScore,
    earned,
    maxPts,
    pct,
    isExam: true
   });
  }
 }

 if (items.length === 0) return;

 const subjEarned = items.reduce((acc, it) => acc + (it.hasScore ? it.earned : 0), 0);
 const subjMax = items.reduce((acc, it) => acc + (it.maxPts && it.maxPts > 0 ? it.maxPts : 0), 0);
 const subjGradedCount = items.filter(it => it.hasScore).length;
 const subjPct = (subjMax > 0 && subjGradedCount > 0)
 ? Math.min(100, Math.max(0, +((subjEarned / subjMax) * 100).toFixed(1)))
 : null;

 rows.push({
 id: subj.id,
 name: subj.name || 'Névtelen tárgy',
 isExamCourse: subj.courseKind === 'exam',
 items,
 subjEarned: +subjEarned.toFixed(2),
 subjMax: +subjMax.toFixed(2),
 subjGradedCount,
 subjTotalCount: items.length,
 subjPct
 });
 });

 const overallPct = (totalMax > 0 && gradedZhCount > 0)
 ? Math.min(100, Math.max(0, +((totalEarned / totalMax) * 100).toFixed(1)))
 : null;

 return {
 rows,
 totalEarned: +totalEarned.toFixed(2),
 totalMax: +totalMax.toFixed(2),
 gradedZhCount,
 totalZhCount,
 overallPct
 };
 }, [isSemesterStatsOpen, semesterSubjects, subjectStatsMap, isSim, simScores]);

 const semesterExtraStats = useMemo(() => {
  if (!isSemesterStatsOpen) {
   return {
    bestZh: null,
    worstZh: null,
    gradedCount: 0,
    gradeDist: {
     5: { count: 0, credits: 0 },
     4: { count: 0, credits: 0 },
     3: { count: 0, credits: 0 },
     2: { count: 0, credits: 0 },
     failed: { count: 0, credits: 0 },
     pending: { count: 0, credits: 0 }
    },
    totalSubjects: semesterSubjects.length
   };
  }
  const gradedList = [];
  (semesterZhSummary.rows || []).forEach((sRow) => {
   (sRow.items || []).forEach((it) => {
    if (!it.hasScore) return;
    gradedList.push({
     subjectId: sRow.id,
     subjectName: sRow.name,
     zhId: it.id,
     zhTitle: it.title,
     earned: it.earned,
     maxPts: it.maxPts,
     pct: it.pct
    });
   });
  });

  const compareZh = (a, b) => {
   if (a.pct !== null && b.pct !== null && a.pct !== b.pct) return a.pct - b.pct;
   if (a.pct !== null && b.pct === null) return 1;
   if (a.pct === null && b.pct !== null) return -1;
   return (a.earned ?? 0) - (b.earned ?? 0);
  };

  let bestZh = null;
  let worstZh = null;
  if (gradedList.length > 0) {
   const sorted = [...gradedList].sort(compareZh);
   worstZh = sorted[0];
   bestZh = sorted[sorted.length - 1];
  }

  const dist = {
   5: { count: 0, credits: 0 },
   4: { count: 0, credits: 0 },
   3: { count: 0, credits: 0 },
   2: { count: 0, credits: 0 },
   failed: { count: 0, credits: 0 },
   pending: { count: 0, credits: 0 }
  };

  semesterSubjects.forEach((subj) => {
   const st = subjectStatsMap[subj.id] || calcStats(subj);
   const cred = Number(subj.credits) || 0;
   if (st.isFailed) {
    dist.failed.count += 1;
    dist.failed.credits += cred;
   } else if (st.projectedGrade && st.projectedGrade >= 2 && st.projectedGrade <= 5) {
    dist[st.projectedGrade].count += 1;
    dist[st.projectedGrade].credits += cred;
   } else {
    dist.pending.count += 1;
    dist.pending.credits += cred;
   }
  });

  return {
   bestZh,
   worstZh,
   gradedCount: gradedList.length,
   gradeDist: dist,
   totalSubjects: semesterSubjects.length
  };
 }, [isSemesterStatsOpen, semesterZhSummary, semesterSubjects, subjectStatsMap]);

 const [isTodayBoxCollapsed, setIsTodayBoxCollapsed] = useState(false);
 const [isAwaitingBoxCollapsed, setIsAwaitingBoxCollapsed] = useState(false);
 const [savingTodayItemKey, setSavingTodayItemKey] = useState(null);

 const [todayIso, setTodayIso] = useState(() => getTodayIsoLocal());
 useEffect(() => {
  const syncTodayDate = () => {
   const latestIso = getTodayIsoLocal();
   setTodayIso(prev => (prev !== latestIso ? latestIso : prev));
  };
  const intervalId = setInterval(syncTodayDate, 30 * 1000);
  const onVis = () => {
   if (document.visibilityState === 'visible') syncTodayDate();
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('focus', syncTodayDate);
  return () => {
   clearInterval(intervalId);
   document.removeEventListener('visibilitychange', onVis);
   window.removeEventListener('focus', syncTodayDate);
  };
 }, []);
 const todayDisplayHu = `${getTodayFormattedHu()} (${getTodayWeekdayHu()})`;

 const activeCountdowns = useMemo(() => {
  return (countdownsList || [])
   .filter(
    (c) =>
     c &&
     c.active === true &&
     !c.acknowledgedByAdmin &&
     typeof c.targetAtMs === 'number' &&
     !isNaN(c.targetAtMs)
   )
   .sort((a, b) => Number(b.targetAtMs) - Number(a.targetAtMs))
   .slice(0, MAX_ACTIVE_COUNTDOWNS);
 }, [countdownsList]);

 const visibleCountdowns = useMemo(() => {
  return activeCountdowns.filter((c) => {
   if (isAdmin) return true;
   const audience = c.targetAudience || 'all';
   if (audience === 'gazdinfo') return isUserGazdinfo;
   return true;
  });
 }, [activeCountdowns, isAdmin, isUserGazdinfo]);

 const hasActiveCountdowns = activeCountdowns.length > 0;
 const hasVisibleCountdowns = visibleCountdowns.length > 0;

 const getCountdownNotifyFlags = (cfg) => {
  if (!cfg || cfg.notifyEnabled === false) {
   return { before1d: false, before1h: false, before15m: false, atEvent: false, hasAny: false };
  }
  const nm = cfg.notifyMilestones;
  if (nm && typeof nm === 'object') {
   const before1d = nm.before1d !== false;
   const before1h = nm.before1h !== false;
   const before15m = nm.before15m !== false;
   const atEvent = nm.atEvent !== false;
   return {
    before1d,
    before1h,
    before15m,
    atEvent,
    hasAny: before1d || before1h || before15m || atEvent
   };
  }
  return { before1d: true, before1h: true, before15m: true, atEvent: true, hasAny: true };
 };

 const formatCountdownNotifySummary = (cfg) => {
  const nf = getCountdownNotifyFlags(cfg);
  if (!nf.hasAny) return 'Nincs értesítés';
  const parts = [];
  if (nf.before1d) parts.push('1 nap');
  if (nf.before1h) parts.push('1 óra');
  if (nf.before15m) parts.push('15 perc');
  if (nf.atEvent) parts.push('0 perc');
  return parts.join(', ');
 };

 const getCountdownDateAndTime = (cfg) => {
  if (!cfg) return { dateIso: '', time: '', isAllDay: false };
  let dateIso = normalizeDateToIso(cfg.targetDate);
  const explicitAllDay = Boolean(cfg.isAllDay === true || cfg.targetTime === '');
  let time = explicitAllDay ? '' : normalizeTimeHHMM(cfg.targetTime, '');
  if ((!dateIso || (!explicitAllDay && !time)) && typeof cfg.targetAtMs === 'number' && !isNaN(cfg.targetAtMs)) {
   const d = new Date(cfg.targetAtMs);
   if (!dateIso) {
    dateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
   }
   if (!explicitAllDay && !time) {
    time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
   }
  }
  return { dateIso, time, isAllDay: explicitAllDay || !time };
 };

 const todayDueItems = useMemo(() => {
  const items = [];

  semesterSubjects.forEach((subj) => {
   if (!subj) return;
   const isExamCourse = subj.courseKind === 'exam';
   const disablePointCalc = Boolean(subj.disablePointCalc);
   const customBuckets = toArraySafe(subj.customBuckets);
   const bucketTitleMap = new Map(customBuckets.map(b => [b.id, b.title]));

   if (!disablePointCalc) {
    const isPendingJokerSubj = Boolean(pendingJokerInfo && pendingJokerInfo.subject.id === subj.id);
    const pendingJokerId = isPendingJokerSubj ? pendingJokerInfo.assessment.id : null;
    const pendingJokerDateIso = isPendingJokerSubj
     ? normalizeDateToIso(pendingJokerInfo.date || pendingJokerInfo.assessment?.jokerDate)
     : '';
    const pendingJokerActiveInToday = Boolean(isPendingJokerSubj && pendingJokerDateIso && pendingJokerDateIso <= todayIso);

    toArraySafe(subj.assessments).forEach((a, aIdx) => {
     if (!a) return;
     if (isExamCourse && (aIdx > 0 || a.isRewrittenExamAttempt)) return;
     if (pendingJokerActiveInToday && a.id === pendingJokerId) return;
     const itemDateIso = normalizeDateToIso(a.date);
     if (!itemDateIso) return;
     const eff = getEffectiveScore(a);
     const hasValue = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
     const isExamItem = isExamCourse;
     const isAwaitingGrading = itemDateIso < todayIso && !hasValue;
     if (itemDateIso !== todayIso && !isAwaitingGrading) return;

     const bucketTitle = a.category === 'Egyeb' && a.bucketId ? bucketTitleMap.get(a.bucketId) : '';

     let badgeLabel = 'Egyéb';
     let badgeTone = 'violet';
     let priority = 3;

     if (isExamItem) {
      badgeLabel = 'Vizsga';
      badgeTone = 'orange';
      priority = 0;
     } else if (a.category === 'ZH') {
      badgeLabel = 'ZH';
      badgeTone = 'amber';
      priority = 1;
     } else if (a.category === 'Pluszpont') {
      badgeLabel = 'Pluszpont';
      badgeTone = 'emerald';
      priority = 2;
     } else if (bucketTitle) {
      badgeLabel = bucketTitle;
      badgeTone = 'violet';
      priority = 3;
     }

     items.push({
      key: `assess_${subj.id}_${a.id}`,
      kind: 'assessment',
      priority: isAwaitingGrading ? -1 : priority,
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      assessmentId: a.id,
      category: a.category,
      title: a.title || (a.category === 'ZH' ? 'ZH' : 'Tétel'),
      dateIso: itemDateIso,
      isAwaitingGrading,
      time: a.time || '',
      badgeLabel,
      badgeTone,
      max: (a.max !== null && a.max !== undefined && a.max !== '' && !isNaN(Number(a.max))) ? Number(a.max) : null,
      achieved: hasValue ? Number(eff) : null,
      hasValue,
      isCompleted: hasValue
     });
    });

    // Pending Joker ZH with date set (today or past day awaiting result)
    if (pendingJokerActiveInToday && pendingJokerInfo?.assessment) {
     const pZh = pendingJokerInfo.assessment;
     const isAwaitingJoker = pendingJokerDateIso < todayIso;
     const simVal = isSim && simScores[pZh.id] !== undefined && simScores[pZh.id] !== '' ? Number(simScores[pZh.id]) : null;
     const hasSimVal = simVal !== null && !isNaN(simVal);
     items.push({
      key: `joker_${subj.id}_${pZh.id}`,
      kind: 'joker_zh',
      priority: isAwaitingJoker ? -1 : 0,
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      assessmentId: pZh.id,
      category: 'ZH',
      title: pZh.title || 'ZH',
      dateIso: pendingJokerDateIso,
      isAwaitingGrading: isAwaitingJoker,
      time: pendingJokerInfo.time || pZh.jokerTime || '',
      badgeLabel: 'Joker ZH',
      badgeTone: 'violet',
      max: (pZh.max !== null && pZh.max !== undefined && pZh.max !== '' && !isNaN(Number(pZh.max))) ? Number(pZh.max) : null,
      achieved: hasSimVal ? simVal : null,
      hasValue: hasSimVal,
      isCompleted: hasSimVal
     });
    }

    // Completed Joker ZH written today (stays visible as completed for the rest of today)
    toArraySafe(subj.assessments).forEach((a) => {
     if (!a || a.category !== 'ZH' || !a.isJokerRewritten) return;
     if (pendingJokerActiveInToday && a.id === pendingJokerId) return;
     const jDateIso = normalizeDateToIso(a.jokerDate);
     if (!jDateIso || jDateIso !== todayIso) return;
     const eff = getEffectiveScore(a);
     const hasVal = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
     items.push({
      key: `joker_${subj.id}_${a.id}`,
      kind: 'joker_zh',
      priority: 0,
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      assessmentId: a.id,
      category: 'ZH',
      title: a.title || 'ZH',
      dateIso: jDateIso,
      isAwaitingGrading: false,
      time: a.jokerTime || '',
      badgeLabel: 'Joker ZH',
      badgeTone: 'violet',
      max: (a.max !== null && a.max !== undefined && a.max !== '' && !isNaN(Number(a.max))) ? Number(a.max) : null,
      achieved: hasVal ? Number(eff) : null,
      hasValue: hasVal,
      isCompleted: hasVal
     });
    });

    const stForToday = subjectStatsMap[subj.id];
    const autoExamDateIso = normalizeDateToIso(subj.autoExamDate);
    if (!isExamCourse && stForToday?.needsAutoExam && autoExamDateIso) {
     const autoExamId = `auto_exam_${subj.id}`;
     const effAuto = getEffectiveScore({ id: autoExamId, achieved: subj.autoExamScore });
     const hasAutoVal = effAuto !== null && effAuto !== undefined && effAuto !== '' && !isNaN(Number(effAuto));
     const isAwaitingGrading = autoExamDateIso < todayIso && !hasAutoVal;
     if (autoExamDateIso === todayIso || isAwaitingGrading) {
      items.push({
       key: `autoexam_${subj.id}`,
       kind: 'auto_exam',
       priority: isAwaitingGrading ? -1 : 0,
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       assessmentId: autoExamId,
       category: 'ZH',
       title: stForToday.autoExamAttemptCount > 1 ? `${stForToday.autoExamAttemptCount}. vizsga` : 'Vizsga',
       dateIso: autoExamDateIso,
       isAwaitingGrading,
       time: subj.autoExamTime || '',
       badgeLabel: 'Vizsga',
       badgeTone: 'orange',
       max: 100,
       achieved: hasAutoVal ? Number(effAuto) : null,
       hasValue: hasAutoVal,
       isCompleted: hasAutoVal
      });
     }
    }
   }

   if (!disablePointCalc && !isExamCourse) {
    toArraySafe(subj.attendanceSessions).forEach((sess, idx) => {
     if (!sess || normalizeDateToIso(sess.date) !== todayIso) return;
     const status = sess.status ?? null;
     items.push({
      key: `prac_${subj.id}_${idx}`,
      kind: 'attendance_practice',
      priority: 4,
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      sessionIdx: idx,
      sessionNumber: sess.index || idx + 1,
      title: `${sess.index || idx + 1}. gyakorlat`,
      time: sess.time || '',
      badgeLabel: 'Gyakorlat',
      badgeTone: 'amber',
      status,
      isCompleted: status === 'present' || status === 'absent'
     });
    });

    if (subj.hasLectures !== false) {
     toArraySafe(subj.lectureAttendanceSessions).forEach((sess, idx) => {
      if (!sess || normalizeDateToIso(sess.date) !== todayIso) return;
      const status = sess.status ?? null;
      items.push({
       key: `lec_${subj.id}_${idx}`,
       kind: 'attendance_lecture',
       priority: 5,
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       sessionIdx: idx,
       sessionNumber: sess.index || idx + 1,
       title: `${sess.index || idx + 1}. előadás`,
       time: sess.time || '',
       badgeLabel: 'Előadás',
       badgeTone: 'sky',
       status,
       isCompleted: status === 'present' || status === 'absent'
      });
     });
    }
   }
  });

  const parseTimeToMinutes = (timeStr) => {
   if (!timeStr) return null;
   const m = String(timeStr).trim().match(/^(\d{1,2})[:.](\d{2})$/);
   if (!m) return null;
   const hh = parseInt(m[1], 10);
   const mm = parseInt(m[2], 10);
   if (isNaN(hh) || isNaN(mm)) return null;
   return hh * 60 + mm;
  };

  const bonusItems = [];
  const primaryItems = [];
  items.forEach((it) => {
   if (it.kind === 'assessment' && it.category === 'Pluszpont') {
    bonusItems.push(it);
   } else {
    primaryItems.push(it);
   }
  });

  primaryItems.sort((a, b) => {
   const aWait = Boolean(a.isAwaitingGrading);
   const bWait = Boolean(b.isAwaitingGrading);
   if (aWait !== bWait) return aWait ? -1 : 1;
   if (aWait && bWait && a.dateIso && b.dateIso && a.dateIso !== b.dateIso) {
    return a.dateIso.localeCompare(b.dateIso);
   }
   const ta = parseTimeToMinutes(a.time);
   const tb = parseTimeToMinutes(b.time);
   if (ta !== null && tb !== null && ta !== tb) return ta - tb;
   if (ta !== null && tb === null) return -1;
   if (ta === null && tb !== null) return 1;
   if (a.priority !== b.priority) return a.priority - b.priority;
   const subjCmp = (a.subjectName || '').localeCompare(b.subjectName || '', 'hu');
   if (subjCmp !== 0) return subjCmp;
   return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
  });

  bonusItems.sort((a, b) => {
   const subjCmp = (a.subjectName || '').localeCompare(b.subjectName || '', 'hu');
   if (subjCmp !== 0) return subjCmp;
   return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
  });

  const attendanceBySubject = new Map();
  primaryItems.forEach((it) => {
   if (it.kind === 'attendance_practice' || it.kind === 'attendance_lecture') {
    if (!attendanceBySubject.has(it.subjectId)) {
     attendanceBySubject.set(it.subjectId, []);
    }
    attendanceBySubject.get(it.subjectId).push(it);
   }
  });

  const attachedByAttendanceKey = new Map();
  const unattachedBonusItems = [];

  bonusItems.forEach((bItem) => {
   const subjAttendances = attendanceBySubject.get(bItem.subjectId);
   if (!subjAttendances || subjAttendances.length === 0) {
    unattachedBonusItems.push(bItem);
    return;
   }

   let targetAtt = subjAttendances[0];
   if (subjAttendances.length > 1) {
    const normTitle = normalizeCourseNameForTimetable(bItem.title);
    if (normTitle.includes('eloadas') || normTitle.includes('elmelet')) {
     targetAtt = subjAttendances.find(a => a.kind === 'attendance_lecture') || subjAttendances[0];
    } else if (normTitle.includes('gyakorlat') || normTitle.includes('labor')) {
     targetAtt = subjAttendances.find(a => a.kind === 'attendance_practice') || subjAttendances[0];
    }
   }

   if (!attachedByAttendanceKey.has(targetAtt.key)) {
    attachedByAttendanceKey.set(targetAtt.key, []);
   }
   attachedByAttendanceKey.get(targetAtt.key).push({
    ...bItem,
    isGroupedUnderAttendance: true
   });
  });

  const orderedItems = [];
  primaryItems.forEach((it) => {
   orderedItems.push(it);
   if (attachedByAttendanceKey.has(it.key)) {
    orderedItems.push(...attachedByAttendanceKey.get(it.key));
   }
  });

  if (unattachedBonusItems.length > 0) {
   orderedItems.push(...unattachedBonusItems);
  }

  (visibleCountdowns || []).forEach((cfg) => {
   const { dateIso: cDateIso, time: cTime, isAllDay: cAllDay } = getCountdownDateAndTime(cfg);
   if (!cDateIso || cDateIso !== todayIso) return;
   orderedItems.unshift({
    key: `countdown_${cfg.id || cfg.targetAtMs}`,
    kind: 'countdown',
    priority: -2,
    subjectId: null,
    subjectName: cfg.title || 'Visszaszámláló',
    title: (cfg.targetAudience === 'gazdinfo') ? 'Csak Gazdaságinformatikusoknak' : 'Minden hallgatónak',
    dateIso: cDateIso,
    isAwaitingGrading: false,
    time: cTime,
    isAllDay: cAllDay,
    targetAtMs: cfg.targetAtMs,
    countdownId: cfg.id,
    badgeLabel: 'Visszaszámláló',
    badgeTone: 'cyan',
    max: null,
    achieved: null,
    hasValue: false,
    isCompleted: true
   });
  });

  return orderedItems;
 }, [semesterSubjects, subjectStatsMap, pendingJokerInfo, jokerPendingBySem, visibleCountdowns, todayIso, isSim, simScores]);

 const strictlyTodayDueItems = useMemo(
  () => todayDueItems.filter(it => !it.isAwaitingGrading),
  [todayDueItems]
 );

 const awaitingGradingItems = useMemo(
  () => todayDueItems.filter(it => Boolean(it.isAwaitingGrading)),
  [todayDueItems]
 );

 const todayCompletedCount = useMemo(
  () => strictlyTodayDueItems.filter(it => it.isCompleted).length,
  [strictlyTodayDueItems]
 );

 const prevTodayAllCompletedRef = useRef(false);
 useEffect(() => {
  const totalToday = strictlyTodayDueItems.length;
  const allCompleted = totalToday > 0 && todayCompletedCount === totalToday;

  if (allCompleted && !prevTodayAllCompletedRef.current) {
   setIsTodayBoxCollapsed(true);
  } else if (!allCompleted && prevTodayAllCompletedRef.current) {
   setIsTodayBoxCollapsed(false);
  }

  prevTodayAllCompletedRef.current = allCompleted;
 }, [strictlyTodayDueItems.length, todayCompletedCount]);

 // Trigger confetti celebration popup every time the user enters a semester where all subjects are completed and no Joker ZH is pending
 useEffect(() => {
  if (activeView !== 'semester') {
   lastCelebratedSemVisitRef.current = null;
   setIsSemesterCompletedModalOpen(false);
   return;
  }
  if (!user || !userDataLoaded || !selectedSemester) return;

  const semList = subjectsBySemesterMap.get(selectedSemester) || [];
  if (semList.length === 0) return;

  const allCompleted = semList.every((subj) => {
   const st = subjectStatsMap[subj.id] || calcStats(subj);
   return Boolean(st && st.isSubjectCompleted && !st.isFailed);
  });

  const canonicalSem = getCanonicalSemesterCode(selectedSemester);
  const pendingJokerForSem =
   (selectedSemester && jokerPendingBySem[selectedSemester]) ||
   (canonicalSem && jokerPendingBySem[canonicalSem]) ||
   null;
  const hasRewrittenJokerInSem = semList.some(
   s => (s.assessments || []).some(a => a.isJokerRewritten)
  );
  const hasPendingJokerInSem = Boolean(
   !hasRewrittenJokerInSem &&
   pendingJokerForSem &&
   pendingJokerForSem.subjectId &&
   pendingJokerForSem.assessmentId
  );

  if (allCompleted && !hasPendingJokerInSem) {
   const visitKey = `${selectedSemester}`;
   if (lastCelebratedSemVisitRef.current !== visitKey) {
    lastCelebratedSemVisitRef.current = visitKey;
    setIsSemesterCompletedModalOpen(true);
   }
  } else {
   lastCelebratedSemVisitRef.current = null;
   setIsSemesterCompletedModalOpen(false);
  }
 }, [activeView, user, userDataLoaded, selectedSemester, subjectsBySemesterMap, subjectStatsMap, jokerPendingBySem]);

 // Sync today's reminder schedule to Firestore (so Firebase Cloud Functions can also send background web-push when the app is closed)
 useEffect(() => {
  if (!user || !userDataLoaded) return;
  const currentIso = getTodayIsoLocal();
  const untimedMins = parseTimeHHMMToMinutes(untimedReminderTime) ?? (8 * 60);
  const leadMins = Math.max(0, Number(timedLeadMinutes) || 0);

  const isEntryAwaiting = (it) => {
   if (!it || it.isCompleted) return false;
   const eventDateIso = it.dateIso || currentIso;
   return Boolean(
    it.isAwaitingGrading ||
    (eventDateIso < currentIso && it.kind !== 'attendance_practice' && it.kind !== 'attendance_lecture')
   );
  };

  // Only strictly TODAY's items go into regular "Ma esedékes" entries (never awaiting-grading items)
  const scheduledEntries = todayDueItems
   .filter((it) => it && it.kind !== 'countdown' && !isEntryAwaiting(it))
   .map((it) => {
   const eventDateIso = it.dateIso || currentIso;
   const eventStartMins = it.time ? parseTimeHHMMToMinutes(it.time) : null;
   const triggerMins = eventStartMins !== null
    ? Math.max(0, eventStartMins - leadMins)
    : untimedMins;
   const isJoker = it.kind === 'joker_zh';
   const normEvTime = it.time ? normalizeTimeHHMM(it.time, '') : '';
   const notificationTitle = isJoker
    ? `👑 Ma esedékes Joker ZH: ${it.subjectName}`
    : `📅 Ma esedékes: ${it.subjectName}`;
   const notificationBody = `${it.title} (${it.badgeLabel}) — ma esedékes!`;

   return {
    key: normEvTime ? `${it.key}__${normEvTime}` : it.key,
    date: currentIso,
    eventDate: eventDateIso,
    subjectName: it.subjectName,
    title: it.title,
    badgeLabel: it.badgeLabel,
    eventTime: it.time || '',
    triggerTime: formatMinutesToHHMM(triggerMins),
    triggerMinutesOfDay: triggerMins,
    isAwaitingGrading: false,
    statusLabel: 'Ma esedékes',
    notificationTitle,
    notificationBody,
    isCompleted: Boolean(it.isCompleted)
   };
  });

  // Separate awaiting-grading items into their own standalone notification with title "Eredményre vár"
  const awaitingItemsForSync = todayDueItems.filter(
   (it) => it && it.kind !== 'countdown' && isEntryAwaiting(it)
  );
  const awaitingStructuredList = awaitingItemsForSync.map((it) => {
   const eventDateIso = it.dateIso || currentIso;
   const dateStrHu = eventDateIso ? `${eventDateIso.replace(/-/g, '.')}.` : 'korábbi';
   return {
    key: it.key,
    eventDate: eventDateIso,
    dateStrHu,
    subjectName: it.subjectName,
    title: it.title,
    badgeLabel: it.badgeLabel || 'Tétel'
   };
  });

  if (awaitingStructuredList.length > 0) {
   const awaitingTriggerTime = formatMinutesToHHMM(untimedMins);
   const awaitingBody = awaitingStructuredList.length === 1
    ? `${awaitingStructuredList[0].subjectName}: ${awaitingStructuredList[0].title} (${awaitingStructuredList[0].dateStrHu}) — még nem rögzítetted az eredményt!`
    : `${awaitingStructuredList
       .slice(0, 4)
       .map((a) => `${a.subjectName}: ${a.title} (${a.dateStrHu})`)
       .join(' • ')}${awaitingStructuredList.length > 4 ? ` (+${awaitingStructuredList.length - 4} további)` : ''}`;

   scheduledEntries.push({
    key: `bge_awaiting_grading_${currentIso}`,
    date: currentIso,
    eventDate: currentIso,
    subjectName: awaitingStructuredList.length === 1 ? awaitingStructuredList[0].subjectName : 'Eredményre váró tételek',
    title: awaitingStructuredList.map((a) => a.title).join(', '),
    badgeLabel: 'Eredményre vár',
    eventTime: awaitingTriggerTime,
    triggerTime: awaitingTriggerTime,
    triggerMinutesOfDay: untimedMins,
    isAwaitingGrading: true,
    statusLabel: 'Eredményre vár',
    notificationTitle: 'Eredményre vár',
    notificationBody: awaitingBody,
    isCompleted: false
   });
  }

  // Add today's active countdown milestones (1d, 1h, 15m, 0m) so the background push worker sends them even when the app is closed
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const ONE_HOUR_MS = 60 * 60 * 1000;
  const FIFTEEN_MIN_MS = 15 * 60 * 1000;

  (visibleCountdowns || []).forEach((cfg) => {
   const targetAtMs = Number(cfg.targetAtMs);
   const startedAtMs = Number(cfg.startedAtMs) || targetAtMs;
   if (isNaN(targetAtMs)) return;

   const nf = getCountdownNotifyFlags(cfg);
   if (!nf.hasAny) return;

   const totalDurationMs = Math.max(0, targetAtMs - startedAtMs);
   const cId = cfg.id || String(targetAtMs);
   const title = cfg.title || 'Visszaszámláló';
   const targetLabel = formatCountdownTargetHu(cfg);
   const { dateIso: cDateIso, time: cTime } = getCountdownDateAndTime(cfg);

   const milestones = [];
   if (nf.before1d && totalDurationMs >= ONE_DAY_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_1d_${cId}`,
     atMs: targetAtMs - ONE_DAY_MS,
     subTitle: '1 nap múlva lejár',
     notifTitle: `⏳ 1 nap múlva lejár: ${title}`,
     notifBody: `Kevesebb mint 24 óra van hátra (${targetLabel}).`
    });
   }
   if (nf.before1h && totalDurationMs >= ONE_HOUR_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_1h_${cId}`,
     atMs: targetAtMs - ONE_HOUR_MS,
     subTitle: '1 óra múlva lejár',
     notifTitle: `⏰ 1 óra múlva lejár: ${title}`,
     notifBody: `Kevesebb mint 1 óra van hátra (${targetLabel}).`
    });
   }
   if (nf.before15m && totalDurationMs >= FIFTEEN_MIN_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_15m_${cId}`,
     atMs: targetAtMs - FIFTEEN_MIN_MS,
     subTitle: '15 perc múlva lejár',
     notifTitle: `🔔 15 perc múlva: ${title}`,
     notifBody: `Mindjárt itt az idő! Lejárat: ${targetLabel}.`
    });
   }
   if (nf.atEvent) {
    milestones.push({
     tag: `bge_countdown_0m_${cId}`,
     atMs: targetAtMs,
     subTitle: 'Visszaszámláló lejárta',
     notifTitle: `🚨 Elérkezett az idő: ${title}`,
     notifBody: `A visszaszámláló lejárt (${targetLabel})!`
    });
   }

   milestones.forEach((msItem) => {
    const dt = new Date(msItem.atMs);
    if (isNaN(dt.getTime())) return;
    const msIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (msIso !== currentIso) return;

    const triggerMins = dt.getHours() * 60 + dt.getMinutes();
    scheduledEntries.push({
     key: msItem.tag,
     date: currentIso,
     eventDate: cDateIso || currentIso,
     subjectName: title,
     title: msItem.subTitle,
     badgeLabel: 'Visszaszámláló',
     eventTime: cTime || formatMinutesToHHMM(triggerMins),
     triggerTime: formatMinutesToHHMM(triggerMins),
     triggerMinutesOfDay: triggerMins,
     isAwaitingGrading: false,
     statusLabel: 'Ma esedékes',
     notificationTitle: msItem.notifTitle,
     notificationBody: msItem.notifBody,
     isCompleted: false
    });
   });
  });

  // Add 06:00 morning summary push for any ZH / Vizsga / Joker ZH scheduled for TODAY
  const morningExamItemsForSync = todayDueItems.filter((it) => {
   if (!it || it.isCompleted) return false;
   const evDate = it.dateIso || currentIso;
   if (evDate !== currentIso || it.isAwaitingGrading) return false;
   return (
    it.kind === 'joker_zh' ||
    it.kind === 'auto_exam' ||
    it.badgeLabel === 'Vizsga' ||
    (it.kind === 'assessment' && it.category === 'ZH')
   );
  });

  if (morningExamItemsForSync.length > 0) {
   const effectiveMorningTime = normalizeTimeHHMM(morningExamReminderTime, MORNING_EXAM_REMINDER_TIME);
   const morningMins = parseTimeHHMMToMinutes(effectiveMorningTime) ?? (6 * 60);
   let morningTitle = '';
   let morningBody = '';

   if (morningExamItemsForSync.length === 1) {
    const single = morningExamItemsForSync[0];
    const isJoker = single.kind === 'joker_zh';
    const isExam = single.kind === 'auto_exam' || single.badgeLabel === 'Vizsga';
    morningTitle = isJoker
     ? `👑 Ma esedékes Joker ZH: ${single.subjectName}`
     : isExam
      ? `🎓 Ma esedékes vizsga: ${single.subjectName}`
      : `📝 Ma esedékes ZH: ${single.subjectName}`;
    morningBody = `${single.title}${single.time ? ` (${single.time}-kor)` : ''} — ma írod, sok sikert!`;
   } else {
    const typeSet = [];
    if (morningExamItemsForSync.some(it => it.kind === 'assessment' && it.category === 'ZH' && it.badgeLabel !== 'Vizsga')) typeSet.push('ZH');
    if (morningExamItemsForSync.some(it => it.kind === 'auto_exam' || it.badgeLabel === 'Vizsga')) typeSet.push('vizsga');
    if (morningExamItemsForSync.some(it => it.kind === 'joker_zh')) typeSet.push('Joker ZH');
    const typeLabelJoined = typeSet.length > 0 ? typeSet.join(' / ') : 'ZH / vizsga';
    const summaryParts = morningExamItemsForSync
     .slice(0, 4)
     .map(it => `${it.subjectName}: ${it.title}${it.time ? ` (${it.time})` : ''}`)
     .join(' • ');
    const extraTxt = morningExamItemsForSync.length > 4 ? ` (+${morningExamItemsForSync.length - 4} további)` : '';
    morningTitle = `📝 Ma esedékes ${typeLabelJoined} (${morningExamItemsForSync.length} db)`;
    morningBody = `${summaryParts}${extraTxt}`;
   }

   scheduledEntries.unshift({
    key: `bge_morning_exam_zh_${currentIso}_${effectiveMorningTime}`,
    date: currentIso,
    eventDate: currentIso,
    subjectName: morningExamItemsForSync.length === 1 ? morningExamItemsForSync[0].subjectName : 'Mai számonkérések',
    title: morningExamItemsForSync.map(it => it.title).join(', '),
    badgeLabel: 'Reggeli ZH / Vizsga',
    eventTime: morningExamItemsForSync[0]?.time || effectiveMorningTime,
    triggerTime: effectiveMorningTime,
    triggerMinutesOfDay: morningMins,
    isAwaitingGrading: false,
    statusLabel: 'Ma esedékes',
    notificationTitle: morningTitle,
    notificationBody: morningBody,
    isCompleted: false
   });
  }

  setDoc(
   doc(db, 'users', user.uid, 'settings', 'dailyReminders'),
   {
    uid: user.uid,
    date: currentIso,
    enabled: Boolean(notifEnabled),
    untimedReminderTime,
    timedLeadMinutes: leadMins,
    morningExamReminderTime: normalizeTimeHHMM(morningExamReminderTime, MORNING_EXAM_REMINDER_TIME),
    items: scheduledEntries,
    awaitingItems: awaitingStructuredList,
    updatedAtMs: Date.now()
   },
   { merge: true }
  ).catch(() => {});
 }, [user, userDataLoaded, todayDueItems, visibleCountdowns, todayIso, notifEnabled, untimedReminderTime, timedLeadMinutes, morningExamReminderTime]);

 // Live client-side reminder scheduler (fires exact notifications while app/tab/PWA is open)
 useEffect(() => {
  if (!user || !notifEnabled || notifPermissionState !== 'granted') return;
  if (!todayDueItems || todayDueItems.length === 0) return;

  const checkDueRemindersNow = () => {
   const now = new Date();
   const currentIso = getTodayIsoLocal();
   if (currentIso !== todayIso) {
    setTodayIso(currentIso);
    return;
   }

   const nowMins = now.getHours() * 60 + now.getMinutes();
   const untimedTargetMins = parseTimeHHMMToMinutes(untimedReminderTime) ?? (8 * 60);
   const leadMins = Math.max(0, Number(timedLeadMinutes) || 0);

   // Helper: an item is awaiting grading if flagged OR its scheduled date is strictly before todayIso and has no value yet
   const isItemAwaitingToday = (it) => Boolean(
    it.isAwaitingGrading ||
    (!it.isCompleted && it.dateIso && it.dateIso < currentIso && it.kind !== 'attendance_practice' && it.kind !== 'attendance_lecture')
   );

   // 0) Morning reminder for any ZH / Vizsga / Joker ZH scheduled strictly for TODAY (re-triggers if time changes)
   const effectiveMorningTime = normalizeTimeHHMM(morningExamReminderTime, MORNING_EXAM_REMINDER_TIME);
   const morningExamTargetMins = parseTimeHHMMToMinutes(effectiveMorningTime) ?? (6 * 60);
   const morningExamsDueToday = todayDueItems.filter(it => {
    if (!it || it.isCompleted || isItemAwaitingToday(it)) return false;
    if (it.dateIso && it.dateIso !== currentIso) return false;
    return (
     it.kind === 'joker_zh' ||
     it.kind === 'auto_exam' ||
     it.badgeLabel === 'Vizsga' ||
     (it.kind === 'assessment' && it.category === 'ZH')
    );
   });

   if (morningExamsDueToday.length > 0 && nowMins >= morningExamTargetMins) {
    let morningTitle = '';
    let morningBody = '';
    const scheduleSig = morningExamsDueToday
     .map(it => `${it.key}:${normalizeTimeHHMM(it.time || '', 'untimed')}`)
     .sort()
     .join('|');
    const safeSig = scheduleSig.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120);

    if (morningExamsDueToday.length === 1) {
     const single = morningExamsDueToday[0];
     const isJoker = single.kind === 'joker_zh';
     const isExam = single.kind === 'auto_exam' || single.badgeLabel === 'Vizsga';
     morningTitle = isJoker
      ? `👑 Ma esedékes Joker ZH: ${single.subjectName}`
      : isExam
       ? `🎓 Ma esedékes vizsga: ${single.subjectName}`
       : `📝 Ma esedékes ZH: ${single.subjectName}`;
     morningBody = `${single.title}${single.time ? ` (${single.time}-kor)` : ''} — ma írod, sok sikert!`;
    } else {
     const typeSet = [];
     if (morningExamsDueToday.some(it => it.kind === 'assessment' && it.category === 'ZH' && it.badgeLabel !== 'Vizsga')) typeSet.push('ZH');
     if (morningExamsDueToday.some(it => it.kind === 'auto_exam' || it.badgeLabel === 'Vizsga')) typeSet.push('vizsga');
     if (morningExamsDueToday.some(it => it.kind === 'joker_zh')) typeSet.push('Joker ZH');
     const typeLabelJoined = typeSet.length > 0 ? typeSet.join(' / ') : 'ZH / vizsga';
     const summaryParts = morningExamsDueToday
      .slice(0, 4)
      .map(it => `${it.subjectName}: ${it.title}${it.time ? ` (${it.time})` : ''}`)
      .join(' • ');
     const extraTxt = morningExamsDueToday.length > 4 ? ` (+${morningExamsDueToday.length - 4} további)` : '';
     morningTitle = `📝 Ma esedékes ${typeLabelJoined} (${morningExamsDueToday.length} db)`;
     morningBody = `${summaryParts}${extraTxt}`;
    }

    dispatchSystemNotification({
     tag: `bge_morning_exam_zh_${currentIso}_${effectiveMorningTime}_${safeSig}`,
     title: morningTitle,
     body: morningBody
    });
   }

   // 1) Group untimed items strictly scheduled for TODAY at untimedReminderTime (excluding awaiting items & Joker ZH)
   const untimedDueNow = todayDueItems.filter(it => {
    if (it.isCompleted || isItemAwaitingToday(it) || it.kind === 'joker_zh') return false;
    if (it.dateIso && it.dateIso !== currentIso) return false;
    const startMins = it.time ? parseTimeHHMMToMinutes(it.time) : null;
    return startMins === null;
   });

   if (untimedDueNow.length > 0 && nowMins >= untimedTargetMins && nowMins <= untimedTargetMins + 240) {
    const summaryLines = untimedDueNow
     .slice(0, 4)
     .map(it => `${it.subjectName}: ${it.title} (${it.badgeLabel})`)
     .join(' • ');
    const extraCount = untimedDueNow.length > 4 ? ` (+${untimedDueNow.length - 4} további)` : '';
    dispatchSystemNotification({
     tag: `bge_untimed_${currentIso}_${untimedReminderTime}`,
     title: `📅 Ma esedékes teendők (${untimedDueNow.length} db)`,
     body: `${summaryLines}${extraCount}`
    });
   }

   // 1b) Dedicated separate notification for ALL awaiting-grading items with title "Eredményre vár"
   const awaitingDueNow = todayDueItems.filter(it => it && !it.isCompleted && isItemAwaitingToday(it));
   if (awaitingDueNow.length > 0 && nowMins >= untimedTargetMins) {
    const awaitingBody = awaitingDueNow.length === 1
     ? `${awaitingDueNow[0].subjectName}: ${awaitingDueNow[0].title} (${awaitingDueNow[0].dateIso ? `${awaitingDueNow[0].dateIso.replace(/-/g, '.')}.` : 'korábbi'}) — még nem rögzítetted az eredményt!`
     : `${awaitingDueNow
        .slice(0, 4)
        .map(it => `${it.subjectName}: ${it.title} (${it.dateIso ? `${it.dateIso.replace(/-/g, '.')}.` : 'korábbi'})`)
        .join(' • ')}${awaitingDueNow.length > 4 ? ` (+${awaitingDueNow.length - 4} további)` : ''}`;
    dispatchSystemNotification({
     tag: `bge_awaiting_grading_${currentIso}`,
     title: 'Eredményre vár',
     body: awaitingBody
    });
   }

   // 1c) Untimed today Joker ZH reminder (non-awaiting)
   todayDueItems.forEach((it) => {
    if (it.isCompleted || isItemAwaitingToday(it)) return;

    if (it.kind === 'joker_zh') {
     const startMins = it.time ? parseTimeHHMMToMinutes(it.time) : null;
     if (startMins === null && nowMins >= untimedTargetMins) {
      dispatchSystemNotification({
       tag: `bge_joker_untimed_${currentIso}_${it.key}`,
       title: `👑 Ma esedékes Joker ZH: ${it.subjectName}`,
       body: `${it.title} — ma esedékes, ne felejtsd el rögzíteni az eredményt!`
      });
     }
    }
   });

   // 2) Timed items strictly scheduled for TODAY: fire timedLeadMinutes before start time (and re-fire if time changes)
   todayDueItems.forEach((it) => {
    if (it.isCompleted || isItemAwaitingToday(it) || !it.time) return;
    const itemDateIso = it.dateIso || currentIso;
    if (itemDateIso !== currentIso) return;
    const normTime = normalizeTimeHHMM(it.time, '');
    if (!normTime) return;
    const startMins = parseTimeHHMMToMinutes(normTime);
    if (startMins === null) return;
    const triggerMins = Math.max(0, startMins - leadMins);

    if (nowMins >= triggerMins && nowMins <= startMins + 45) {
     const minsUntil = startMins - nowMins;
     const whenText = minsUntil > 0
      ? `${minsUntil} perc múlva (${normTime}-kor) kezdődik`
      : minsUntil === 0
       ? `Most (${normTime}-kor) kezdődik`
       : `${Math.abs(minsUntil)} perce (${normTime}-kor) kezdődött`;
     dispatchSystemNotification({
      tag: `bge_timed_${itemDateIso}_${it.key}_${normTime}_lead${leadMins}_trig${triggerMins}`,
      title: `⏰ ${it.badgeLabel}: ${it.subjectName}`,
      body: `${it.title} — ${whenText}!`
     });
    }
   });
  };

  checkDueRemindersNow();
  const intervalId = setInterval(checkDueRemindersNow, 15 * 1000);
  const onVis = () => {
   if (document.visibilityState === 'visible') checkDueRemindersNow();
  };
  document.addEventListener('visibilitychange', onVis);

  return () => {
   clearInterval(intervalId);
   document.removeEventListener('visibilitychange', onVis);
  };
 }, [user, notifEnabled, notifPermissionState, todayDueItems, todayIso, untimedReminderTime, timedLeadMinutes, morningExamReminderTime]);

// Countdown notification scheduler for all active countdowns matching user audience (on start + 1d, 1h, 15m, 0m)
 useEffect(() => {
  if (!user || activeCountdowns.length === 0) return;

  const audienceCountdowns = activeCountdowns.filter((c) => {
   const audience = c.targetAudience || 'all';
   if (audience === 'gazdinfo') return isUserGazdinfo;
   return true;
  });
  if (audienceCountdowns.length === 0) return;

  const checkCountdownNotifications = () => {
   if (!notifEnabled || notifPermissionState !== 'granted') return;
   const now = Date.now();
   const ONE_DAY_MS = 24 * 60 * 60 * 1000;
   const ONE_HOUR_MS = 60 * 60 * 1000;
   const FIFTEEN_MIN_MS = 15 * 60 * 1000;

   audienceCountdowns.forEach((cfg) => {
    const targetAtMs = Number(cfg.targetAtMs);
    const startedAtMs = Number(cfg.startedAtMs) || targetAtMs;
    if (isNaN(targetAtMs)) return;

    const nf = getCountdownNotifyFlags(cfg);
    if (!nf.hasAny) return;

    const remainingMs = targetAtMs - now;
    const totalDurationMs = Math.max(0, targetAtMs - startedAtMs);
    const cId = cfg.id || String(targetAtMs);
    const title = cfg.title || 'Visszaszámláló';
    const targetLabel = formatCountdownTargetHu(cfg);

    // 1) Új visszaszámláló indult (ha még nem járt le, és nem saját maga indította el)
    const isSelfCreated = Boolean(
     cfg.createdBy &&
     user?.email &&
     cfg.createdBy.toLowerCase() === user.email.toLowerCase()
    );
    if (remainingMs > 0 && !isSelfCreated) {
     dispatchSystemNotification({
      tag: `bge_countdown_start_${cId}`,
      title: `⏳ Új visszaszámláló indult: ${title}`,
      body: `Lejárat: ${targetLabel}`
     });
    }

    // 2) Lejárat előtt 1 nappal
    if (
     nf.before1d &&
     totalDurationMs >= ONE_DAY_MS - 60000 &&
     remainingMs <= ONE_DAY_MS &&
     remainingMs > ONE_HOUR_MS
    ) {
     dispatchSystemNotification({
      tag: `bge_countdown_1d_${cId}`,
      title: `⏳ 1 nap múlva lejár: ${title}`,
      body: `Kevesebb mint 24 óra van hátra (${targetLabel}).`
     });
    }

    // 3) Lejárat előtt 1 órával
    if (
     nf.before1h &&
     totalDurationMs >= ONE_HOUR_MS - 60000 &&
     remainingMs <= ONE_HOUR_MS &&
     remainingMs > FIFTEEN_MIN_MS
    ) {
     dispatchSystemNotification({
      tag: `bge_countdown_1h_${cId}`,
      title: `⏰ 1 óra múlva lejár: ${title}`,
      body: `Kevesebb mint 1 óra van hátra (${targetLabel}).`
     });
    }

    // 4) Lejárat előtt 15 perccel
    if (
     nf.before15m &&
     totalDurationMs >= FIFTEEN_MIN_MS - 60000 &&
     remainingMs <= FIFTEEN_MIN_MS &&
     remainingMs > 0
    ) {
     dispatchSystemNotification({
      tag: `bge_countdown_15m_${cId}`,
      title: `🔔 15 perc múlva: ${title}`,
      body: `Mindjárt itt az idő! Lejárat: ${targetLabel}.`
     });
    }

    // 5) Lejáratkor (0 perccel, az esemény idején)
    if (nf.atEvent && remainingMs <= 0) {
     dispatchSystemNotification({
      tag: `bge_countdown_0m_${cId}`,
      title: `🚨 Elérkezett az idő: ${title}`,
      body: `A visszaszámláló lejárt (${targetLabel})!`
     });
    }
   });
  };

  checkCountdownNotifications();
  const intervalId = setInterval(checkCountdownNotifications, 5 * 1000);
  const onVis = () => {
   if (document.visibilityState === 'visible') checkCountdownNotifications();
  };
  document.addEventListener('visibilitychange', onVis);

  return () => {
   clearInterval(intervalId);
   document.removeEventListener('visibilitychange', onVis);
  };
 }, [user, activeCountdowns, isUserGazdinfo, notifEnabled, notifPermissionState]);

 const resetCountdownFormDraft = () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  setEditingCountdownId(null);
  setCountdownTitleDraft('');
  setCountdownNotesDraft('');
  setCountdownDateDraft(iso);
  setCountdownTimeDraft('');
  setCountdownStartDateDraft('');
  setCountdownStartTimeDraft('');
  setCountdownModeDraft('until');
  setCountdownAudienceDraft('all');
  setCountdownNotifyDraft({
   before1d: true,
   before1h: true,
   before15m: true,
   atEvent: true
  });
 };

 const handleOpenCountdownModal = (targetCountdown = null, initialView = null) => {
  if (!isAdmin) return;
  if (targetCountdown && targetCountdown.id) {
   setEditingCountdownId(targetCountdown.id);
   setCountdownTitleDraft(targetCountdown.title || '');
   setCountdownNotesDraft(targetCountdown.notes || '');
   setCountdownDateDraft(normalizeDateToIso(targetCountdown.targetDate) || getTodayIsoLocal());
   const isEditAllDay = Boolean(targetCountdown.isAllDay === true || targetCountdown.targetTime === '');
   setCountdownTimeDraft(isEditAllDay ? '' : normalizeTimeHHMM(targetCountdown.targetTime, ''));
   setCountdownStartDateDraft(targetCountdown.hasCustomStartDate ? (normalizeDateToIso(targetCountdown.startDate) || '') : '');
   setCountdownStartTimeDraft(targetCountdown.hasCustomStartDate ? (normalizeTimeHHMM(targetCountdown.startTime, '') || '') : '');
   setCountdownModeDraft(targetCountdown.mode === 'duration' ? 'duration' : 'until');
   setCountdownAudienceDraft(targetCountdown.targetAudience === 'gazdinfo' ? 'gazdinfo' : 'all');
   const nf = getCountdownNotifyFlags(targetCountdown);
   setCountdownNotifyDraft({
    before1d: nf.before1d,
    before1h: nf.before1h,
    before15m: nf.before15m,
    atEvent: nf.atEvent
   });
   setCountdownModalView('form');
  } else {
   resetCountdownFormDraft();
   setCountdownModalView(initialView === 'form' ? 'form' : 'list');
  }
  setIsCountdownModalOpen(true);
 };

 const handleSaveCountdown = async (e) => {
  if (e && e.preventDefault) e.preventDefault();
  if (!isAdmin || isSavingCountdown) return;
  const trimmedTitle = countdownTitleDraft.trim();
  const dateIso = normalizeDateToIso(countdownDateDraft);
  const timeNorm = normalizeTimeHHMM(countdownTimeDraft, '');
  const isAllDay = !timeNorm;
  if (!trimmedTitle || !dateIso) return;

  if (!editingCountdownId && activeCountdowns.length >= MAX_ACTIVE_COUNTDOWNS) {
   alert(`Egyszerre legfeljebb ${MAX_ACTIVE_COUNTDOWNS} visszaszámláló futhat. Előbb állíts le vagy okézz le egy meglévőt!`);
   return;
  }

  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = isAllDay ? [0, 0] : timeNorm.split(':').map(Number);
  const targetAtMs = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
  if (isNaN(targetAtMs)) return;

  const nowMs = Date.now();
  if (isAllDay) {
   if (dateIso < getTodayIsoLocal()) {
    alert('Kérlek, mai vagy jövőbeli dátumot adj meg az egész napos visszaszámlálóhoz!');
    return;
   }
  } else if (targetAtMs <= nowMs) {
   alert('Kérlek, jövőbeli dátumot és időpontot adj meg a visszaszámláló lejáratához!');
   return;
  }

  const countdownMode = countdownModeDraft === 'duration' ? 'duration' : 'until';
  const startDateIso = normalizeDateToIso(countdownStartDateDraft);
  if (countdownMode === 'duration' && !startDateIso) {
   alert('Esemény időtartama módban kérlek add meg az időszak kezdő dátumát is!');
   return;
  }
  const hasCustomStartDate = Boolean(startDateIso);
  let customStartAtMs = null;
  let startTimeNorm = '';
  if (hasCustomStartDate) {
   startTimeNorm = normalizeTimeHHMM(countdownStartTimeDraft, '00:00');
   const [sy, sm, sd] = startDateIso.split('-').map(Number);
   const [shh, smm] = startTimeNorm.split(':').map(Number);
   customStartAtMs = new Date(sy, sm - 1, sd, shh, smm, 0, 0).getTime();
   if (isNaN(customStartAtMs)) return;
   if (customStartAtMs >= targetAtMs) {
    alert(
     countdownMode === 'duration'
      ? 'Az időszak kezdetének korábbinak kell lennie a befejezés időpontjánál!'
      : 'A kezdő dátumnak és időpontnak korábbinak kell lennie a lejárat időpontjánál!'
    );
    return;
   }
  }

  setIsSavingCountdown(true);
  try {
   const audience = countdownAudienceDraft === 'gazdinfo' ? 'gazdinfo' : 'all';
   const existingItem = editingCountdownId
    ? activeCountdowns.find((item) => item.id === editingCountdownId) || null
    : null;
   const publishedAtMs = existingItem?.publishedAtMs || (!existingItem?.hasCustomStartDate && existingItem?.startedAtMs) || nowMs;
   const effectiveStartedAtMs = hasCustomStartDate ? customStartAtMs : publishedAtMs;
   const countdownId = editingCountdownId || `countdown_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
   const notifyMilestones = {
    before1d: Boolean(countdownNotifyDraft?.before1d),
    before1h: Boolean(countdownNotifyDraft?.before1h),
    before15m: Boolean(countdownNotifyDraft?.before15m),
    atEvent: Boolean(countdownNotifyDraft?.atEvent)
   };
   const notifyEnabledForCountdown =
    notifyMilestones.before1d ||
    notifyMilestones.before1h ||
    notifyMilestones.before15m ||
    notifyMilestones.atEvent;
   const newCountdownObj = {
    id: countdownId,
    active: true,
    acknowledgedByAdmin: false,
    mode: countdownMode,
    title: trimmedTitle,
    notes: String(countdownNotesDraft || '').trim(),
    targetDate: dateIso,
    targetTime: isAllDay ? '' : timeNorm,
    isAllDay,
    targetAtMs,
    startDate: hasCustomStartDate ? startDateIso : '',
    startTime: hasCustomStartDate ? startTimeNorm : '',
    hasCustomStartDate,
    publishedAtMs,
    startedAtMs: effectiveStartedAtMs,
    targetAudience: audience,
    notifyEnabled: notifyEnabledForCountdown,
    notifyMilestones,
    milestonesMs: {
     before1d: notifyMilestones.before1d ? targetAtMs - 24 * 60 * 60 * 1000 : null,
     before1h: notifyMilestones.before1h ? targetAtMs - 60 * 60 * 1000 : null,
     before15m: notifyMilestones.before15m ? targetAtMs - 15 * 60 * 1000 : null,
     atEvent: notifyMilestones.atEvent ? targetAtMs : null
    },
    createdBy: existingItem?.createdBy || user?.email || CREATOR_EMAIL,
    updatedAtMs: nowMs
   };

   const updatedItems = (editingCountdownId
    ? activeCountdowns.map((item) => (item.id === editingCountdownId ? newCountdownObj : item))
    : [...activeCountdowns, newCountdownObj]
   )
    .sort((a, b) => Number(b.targetAtMs) - Number(a.targetAtMs))
    .slice(0, MAX_ACTIVE_COUNTDOWNS);

   await setDoc(doc(db, 'appConfig', 'countdown'), {
    items: updatedItems,
    maxCount: MAX_ACTIVE_COUNTDOWNS,
    active: updatedItems.length > 0,
    updatedAt: serverTimestamp(),
    updatedAtMs: nowMs
   });

   resetCountdownFormDraft();
   setCountdownModalView('list');
   showToast(
    editingCountdownId
     ? `Visszaszámláló frissítve: ${trimmedTitle}`
     : audience === 'gazdinfo'
      ? `Visszaszámláló elindítva (Gazdinfó): ${trimmedTitle}`
      : `Visszaszámláló elindítva (Mindenki): ${trimmedTitle}`
   );
  } catch (err) {
   alert('Hiba a visszaszámláló mentésekor: ' + err.message);
  } finally {
   setIsSavingCountdown(false);
  }
 };

 const handleAcknowledgeCountdown = async (targetId) => {
  if (!isAdmin || acknowledgingCountdownId || !targetId) return;
  setAcknowledgingCountdownId(targetId);
  try {
   const remainingItems = activeCountdowns.filter((item) => item.id !== targetId);
   await setDoc(doc(db, 'appConfig', 'countdown'), {
    items: remainingItems,
    maxCount: MAX_ACTIVE_COUNTDOWNS,
    active: remainingItems.length > 0,
    updatedAt: serverTimestamp(),
    updatedAtMs: Date.now()
   });
   if (editingCountdownId === targetId) {
    resetCountdownFormDraft();
   }
   showToast('Visszaszámláló leokézva és eltávolítva mindenkinél.');
  } catch (err) {
   alert('Hiba a visszaszámláló leokézásakor: ' + err.message);
  } finally {
   setAcknowledgingCountdownId(null);
  }
 };

 const todayActionStateRef = useRef({
  user,
  subjects,
  isSim,
  selectedSemester,
  jokerPendingBySem
 });
 todayActionStateRef.current = {
  user,
  subjects,
  isSim,
  selectedSemester,
  jokerPendingBySem
 };

 const handleTodayAttendanceToggle = useCallback(async (subjectId, sessionKind, sessionIdx, targetStatus) => {
  const { user: curUser, subjects: curSubjects } = todayActionStateRef.current;
  if (!curUser) return;
  const subj = curSubjects.find(s => s.id === subjectId);
  if (!subj) return;

  const isLecture = sessionKind === 'attendance_lecture';
  const fieldName = isLecture ? 'lectureAttendanceSessions' : 'attendanceSessions';
  const itemKey = `${isLecture ? 'lec' : 'prac'}_${subjectId}_${sessionIdx}`;
  const baseSessions = createDefaultSessions(
   subj.totalClasses ?? toArraySafe(subj.attendanceSessions).length,
   toArraySafe(subj[fieldName])
  );
  const currentStatus = baseSessions[sessionIdx]?.status ?? null;
  const nextStatus = currentStatus === targetStatus ? null : targetStatus;

  const updated = baseSessions.map((s, idx) =>
   idx === sessionIdx ? { ...s, status: nextStatus } : s
  );

  // Optimistic UI update for instant 0ms mobile feedback
  const previousFieldSnapshot = subj[fieldName];
  setSubjects(prev => prev.map(s => (s.id === subj.id ? { ...s, [fieldName]: updated } : s)));
  setSavingTodayItemKey(itemKey);
  try {
   await updateDoc(doc(db, 'users', curUser.uid, 'subjects', subj.id), {
    [fieldName]: updated
   });
  } catch (err) {
   setSubjects(prev => prev.map(s => (s.id === subj.id ? { ...s, [fieldName]: previousFieldSnapshot } : s)));
   alert('Hiba a jelenlét mentésekor: ' + err.message);
  } finally {
   setSavingTodayItemKey(null);
  }
 }, []);

 const handleTodayAssessmentScoreSave = useCallback(async (subjectId, assessmentId, rawInput, itemKind = null, itemKeyOverride = null) => {
  const {
   user: curUser,
   subjects: curSubjects,
   isSim: curIsSim,
   selectedSemester: curSelectedSem,
   jokerPendingBySem: curJokerPending
  } = todayActionStateRef.current;
  if (!curUser) return;
  const subj = curSubjects.find(s => s.id === subjectId);
  if (!subj) return;

  const trimmed = String(rawInput ?? '').trim();
  const parsedVal = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
  if (trimmed !== '' && isNaN(parsedVal)) {
   showToast('Érvénytelen pontszám!');
   return;
  }

  const isAutoExamTarget = String(assessmentId || '').startsWith('auto_exam_');
  const itemKey = itemKeyOverride || (isAutoExamTarget ? `autoexam_${subjectId}` : `assess_${subjectId}_${assessmentId}`);

  if (curIsSim) {
   setSimScores(prev => ({
    ...prev,
    [assessmentId]: parsedVal === null ? undefined : parsedVal
   }));
   showToast(
    parsedVal === null
     ? 'Szimulált pontszám törölve.'
     : `Szimulált pontszám rögzítve: ${formatHu(parsedVal)} p`
   );
   return;
  }

  setSavingTodayItemKey(itemKey);
  try {
   if (isAutoExamTarget) {
    const updatePayload = { autoExamScore: parsedVal };
    if (parsedVal !== null && parsedVal >= 59.5 && subj.isFailed) {
     updatePayload.isFailed = false;
    }
    await updateDoc(doc(db, 'users', curUser.uid, 'subjects', subj.id), updatePayload);
    showToast(
     parsedVal === null
      ? 'Vizsgapontszám törölve.'
      : `Vizsgapontszám mentve: ${formatHu(parsedVal)} p`
    );
    return;
   }

   const existing = toArraySafe(subj.assessments);
   const prevItem = existing.find(a => a.id === assessmentId);
   if (!prevItem) return;

   const subjSem = subj.semester || curSelectedSem;
   const subjCanonSem = getCanonicalSemesterCode(subjSem);
   const pendingForSubjSem =
    (subjSem && curJokerPending[subjSem]) ||
    (subjCanonSem && curJokerPending[subjCanonSem]) ||
    null;
   const isPendingJokerMatch = Boolean(
    prevItem.category === 'ZH' &&
    pendingForSubjSem &&
    pendingForSubjSem.subjectId === subj.id &&
    pendingForSubjSem.assessmentId === assessmentId
   );
   if (itemKind === 'joker_zh' && isPendingJokerMatch && parsedVal === null) {
    showToast('Add meg a Joker ZH elért pontszámát!');
    return;
   }
   const hasRewrittenJokerInSubjSem = curSubjects.some(
    s =>
     (s.semester === subjSem || (subjCanonSem && getCanonicalSemesterCode(s.semester) === subjCanonSem)) &&
     (s.assessments || []).some(a => a.isJokerRewritten)
   );
   const isCompletingPendingJokerHere = Boolean(!hasRewrittenJokerInSubjSem && isPendingJokerMatch && parsedVal !== null);

   const updated = existing.map(a => {
    if (a.id !== assessmentId) return a;
    return {
     ...a,
     achieved: parsedVal,
     ...(isCompletingPendingJokerHere
      ? {
         isJokerRewritten: true,
         jokerOriginalAchieved: a.isJokerRewritten
          ? (a.jokerOriginalAchieved ?? null)
          : (a.achieved !== undefined && a.achieved !== '' ? a.achieved : null),
         jokerDate: pendingForSubjSem?.date || a.jokerDate || '',
         jokerTime: pendingForSubjSem?.time || a.jokerTime || ''
        }
      : {})
    };
   });

   const updatePayload = { assessments: updated };
   if (subj.courseKind === 'exam' && parsedVal !== null && parsedVal >= 59.5 && subj.isFailed) {
    updatePayload.isFailed = false;
   }

   await updateDoc(doc(db, 'users', curUser.uid, 'subjects', subj.id), updatePayload);
   if (isCompletingPendingJokerHere) {
    persistJokerPendingForSemester(subjSem, null);
   }

   showToast(
    parsedVal === null
     ? `Pontszám törölve (${prevItem.title}).`
     : `Pontszám mentve: ${prevItem.title} — ${formatHu(parsedVal)} p`
   );
  } catch (err) {
   alert('Hiba a pontszám mentésekor: ' + err.message);
  } finally {
   setSavingTodayItemKey(null);
  }
 }, []);

 const handleReloadForUpdate = async () => {
 if (isReloadingApp) return;
 setIsReloadingApp(true);
 try {
 clearLocalCachesByPrefix('bge_cache_');
 localStorage.removeItem(TEMPLATES_CACHE_KEY);
 localStorage.removeItem(RELEASES_CACHE_KEY);
 localStorage.removeItem(NOTICEBOARD_CACHE_KEY);
 localStorage.removeItem(STATS_CACHE_KEY);
 try {
 sessionStorage.clear();
 } catch {}

 if ('caches' in window) {
 const cacheKeys = await caches.keys();
 await Promise.all(cacheKeys.map(k => caches.delete(k).catch(() => false)));
 }

 if ('serviceWorker' in navigator) {
 const regs = await navigator.serviceWorker.getRegistrations();
 await Promise.all(regs.map(async (r) => {
 const scriptUrl = r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || '';
 const isFcmSw = scriptUrl.includes('firebase-messaging-sw.js');
 try {
 if (r.waiting) {
 r.waiting.postMessage({ type: 'SKIP_WAITING' });
 }
 } catch {}
 if (isFcmSw) {
 await r.update().catch(() => false);
 } else {
 await r.unregister().catch(() => false);
 }
 }));
 }

 // Előmelegítjük a szerverről a friss index.html-t és a JS modulokat cache: 'reload' móddal
 const freshHtmlRes = await fetch(`/?_hard_reload=${Date.now()}`, {
 cache: 'reload',
 headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' }
 }).catch(() => null);

 if (freshHtmlRes && freshHtmlRes.ok) {
 const freshHtml = await freshHtmlRes.text().catch(() => '');
 const assetUrls = Array.from(
 freshHtml.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+\.(?:js|css))["']/gi)
 ).map(m => m[1]);
 await Promise.all(
 assetUrls.slice(0, 12).map(assetUrl =>
 fetch(assetUrl, { cache: 'reload' }).catch(() => null)
 )
 );
 }
 } catch {
 // ignore
 }

 try {
 if (pendingUpdateKeyRef.current) {
 localStorage.setItem(APPLIED_UPDATE_KEY_STORAGE, pendingUpdateKeyRef.current);
 }
 } catch {
 // ignore
 }
 setIsNewVersionAvailable(false);
 try {
 const u = new URL(window.location.origin + window.location.pathname);
 u.searchParams.set('_bge_hard_reload', String(Date.now()));
 window.location.replace(u.toString());
 } catch {
 window.location.reload();
 }
 };

 const isDataReady = !authLoading && maintenanceLoaded && (
 (isMaintenanceMode && !isAdmin) || !user || userDataLoaded
 );
 const loadingTargetProgress = isDataReady
 ? 1
 : Math.min(
 0.9,
 0.15 +
 (maintenanceLoaded ? 0.25 : 0) +
 (!authLoading ? 0.35 : 0) +
 (user && userDataLoaded ? 0.25 : 0)
 );

 const bgPage = isOledMode
 ? 'bg-black text-[#F8FAFC] bge-oled-mode'
 : darkMode
 ? 'bg-transparent text-[#F4F5F7]'
 : 'bg-transparent text-[#121417]';
 const bgCard = isOledMode
 ? 'bge-surface-card border-white/14'
 : darkMode
 ? 'bge-surface-card border-white/15'
 : 'bge-surface-card border-white/75';
 const bgSubCard = isOledMode
 ? 'bge-surface-sub border-white/12'
 : darkMode
 ? 'bge-surface-sub border-white/12'
 : 'bge-surface-sub border-white/70';
 const modalBackdrop = isOledMode
 ? 'bg-black/75 backdrop-blur-md text-[#F8FAFC] bge-oled-mode'
 : darkMode
 ? 'bg-[#0B0D12]/65 backdrop-blur-md text-[#F4F5F7]'
 : 'bg-[#F3F2EC]/60 backdrop-blur-md text-[#121417]';
 const modalCard = isOledMode
 ? 'bge-glass-modal md:border-white/15 text-[#F8FAFC]'
 : darkMode
 ? 'bge-glass-modal md:border-white/16 text-[#F4F5F7]'
 : 'bge-glass-modal md:border-white/80 text-[#121417]';
 const modalHeader = isOledMode
 ? 'bg-black/45 backdrop-blur-xl text-white border-b border-white/12'
 : darkMode
 ? 'bg-slate-900/45 backdrop-blur-xl text-[#F4F5F7] border-b border-white/12'
 : 'bg-white/55 backdrop-blur-xl text-[#121417] border-b border-white/75';
 const modalCloseBtn = darkMode
 ? 'bg-transparent text-slate-400 hover:text-white'
 : 'bg-transparent text-slate-500 hover:text-slate-900';
 const modalHeaderSubtext = darkMode ? 'text-slate-400' : 'text-slate-500';
 const modalHeaderAmber = darkMode ? 'text-amber-400' : 'text-amber-600';
 const modalHeaderEmerald = darkMode ? 'text-emerald-400' : 'text-emerald-600';
 const modalHeaderCyan = darkMode ? 'text-cyan-300' : 'text-cyan-700';
 const textMuted = darkMode ? 'text-slate-400' : 'text-slate-500';
 const textStrong = darkMode ? 'text-white' : 'text-slate-900';
 const inputStyle = isOledMode
 ? 'bg-white/[0.06] border-white/15 text-white placeholder-[#7B8291] focus:border-[#F5B731] text-base sm:text-sm'
 : darkMode
 ? 'bg-white/[0.07] border-white/15 text-[#F4F5F7] placeholder-[#8B93A3] focus:border-[#F5B731] text-base sm:text-sm'
 : 'bg-white/65 border-white/80 text-[#121417] placeholder-[#7A818D] focus:border-[#121417] text-base sm:text-sm';


 const renderMobileNexusBanner = (extraMarginClass = 'mb-3') => {
  if (!isNexusButtonVisible) return null;
  return (
   <div className={`sm:hidden ${extraMarginClass}`}>
    <a
     href={NEXUS_UNI_URL}
     target="_blank"
     rel="noopener noreferrer"
     title="Tervezd meg az órarended a NEXUS felületén"
     aria-label="Tervezd meg az órarended a NEXUS felületén"
     className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-extrabold flex items-center justify-between gap-2.5 transition cursor-pointer ${bgCard} !border-violet-500/45 ${
      darkMode ? 'text-violet-200' : 'text-slate-900'
     }`}
    >
     <span className="whitespace-normal break-words ">Tervezd meg az órarended:</span>
     <span className="inline-flex items-center gap-1.5 shrink-0">
      <img
       src={NEXUS_LOGO_DATA_URI}
       alt="NEXUS"
       className="h-5 w-auto object-contain shrink-0"
      />
      <ExternalLink className={`w-3.5 h-3.5 shrink-0 ${darkMode ? 'text-violet-300' : 'text-violet-600'}`} />
     </span>
    </a>
   </div>
  );
 };

 const renderCountdownBanner = (extraMarginClass = 'mb-4 sm:mb-5') => {
  const isAllowedCountdownView =
   !isAnyModalOpen &&
   (activeView === 'home' ||
    activeView === 'calendar' ||
    (activeView === 'semester' &&
     (isCurrentSemester(selectedSemester) || selectedSemester === currentTargetSemester)));
  const showCountdowns = Boolean(isAllowedCountdownView && hasVisibleCountdowns && visibleCountdowns.length > 0);
  if (!showCountdowns && !isNexusButtonVisible) return null;

  return (
   <>
    {renderMobileNexusBanner(showCountdowns ? 'mb-3' : extraMarginClass)}
    {showCountdowns && (
     <CountdownBanner
      visibleCountdowns={visibleCountdowns}
      darkMode={darkMode}
      isOledMode={isOledMode}
      isAdmin={isAdmin}
      acknowledgingCountdownId={acknowledgingCountdownId}
      onAcknowledge={handleAcknowledgeCountdown}
      onOpenNotes={setInfoTooltipModal}
      extraMarginClass={extraMarginClass}
     />
    )}
   </>
  );
 };

 const shiftCalendarWeek = (deltaWeeks) => {
  const iso = normalizeDateToIso(calendarWeekStartIso) || getTodayIsoLocal();
  const [y, m, d] = iso.split('-').map(Number);
  const next = new Date(y, m - 1, d + deltaWeeks * 7);
  setCalendarWeekStartIso(
   `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
  );
 };

 const scrollMobileCalendarToToday = (smooth = true) => {
  if (typeof window === 'undefined') return;
  if (window.innerWidth >= 1024) return;
  const todayEl = document.querySelector('[data-calendar-today="true"]');
  if (todayEl && typeof todayEl.getBoundingClientRect === 'function') {
   const rect = todayEl.getBoundingClientRect();
   const headerOffset = 84;
   const targetY = Math.max(0, window.scrollY + rect.top - headerOffset);
   window.scrollTo({
    top: targetY,
    left: 0,
    behavior: smooth ? 'smooth' : 'auto'
   });
  }
 };

 const jumpCalendarToCurrentWeek = () => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  setCalendarWeekStartIso(
   `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
  );
  requestAnimationFrame(() => {
   setTimeout(() => scrollMobileCalendarToToday(true), 80);
  });
 };

 useEffect(() => {
  if (activeView !== 'calendar' || isAnyModalOpen) return;
  if (typeof window === 'undefined' || window.innerWidth >= 1024) return;

  const t1 = setTimeout(() => scrollMobileCalendarToToday(true), 120);
  const t2 = setTimeout(() => scrollMobileCalendarToToday(true), 340);
  return () => {
   clearTimeout(t1);
   clearTimeout(t2);
  };
 }, [activeView, isAnyModalOpen, calendarWeekStartIso]);

 const weeklyCalendarData = useMemo(() => {
  const baseIso = normalizeDateToIso(calendarWeekStartIso) || getTodayIsoLocal();
  const [by, bm, bd] = baseIso.split('-').map(Number);
  const startDate = new Date(by, bm - 1, bd);
  const dayOfWeek = startDate.getDay();
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + diffToMon);

  const dayNamesShort = ['Hét', 'Kedd', 'Sze', 'Csüt', 'Pén', 'Szo', 'Vas'];
  const dayNamesFull = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'];
  const monthNamesShort = ['jan.', 'feb.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];

  const days = Array.from({ length: 7 }, (_, idx) => {
   const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
   const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
   return {
    idx,
    iso,
    dayNum: dt.getDate(),
    monthShort: monthNamesShort[dt.getMonth()],
    shortName: dayNamesShort[idx],
    fullName: dayNamesFull[idx],
    isToday: iso === todayIso,
    isWeekend: idx >= 5,
    events: []
   };
  });

  const dayByIso = new Map(days.map(d => [d.iso, d]));
  const startIso = days[0].iso;
  const endIso = days[6].iso;

  const parseTimeToMinutes = (timeStr) => {
   if (!timeStr) return null;
   const m = String(timeStr).trim().match(/^(\d{1,2})[:.](\d{2})$/);
   if (!m) return null;
   const hh = parseInt(m[1], 10);
   const mm = parseInt(m[2], 10);
   if (isNaN(hh) || isNaN(mm)) return null;
   return hh * 60 + mm;
  };

  const targetSubjects = semesterSubjects.length > 0 ? semesterSubjects : subjects;
  const pendingEntry =
   (selectedSemester && jokerPendingBySem[selectedSemester]) ||
   (getCanonicalSemesterCode(selectedSemester) && jokerPendingBySem[getCanonicalSemesterCode(selectedSemester)]) ||
   null;

  targetSubjects.forEach((subj) => {
   if (!subj) return;
   const isExamCourse = subj.courseKind === 'exam';
   const disablePointCalc = Boolean(subj.disablePointCalc);
   const customBuckets = toArraySafe(subj.customBuckets);
   const bucketTitleMap = new Map(customBuckets.map(b => [b.id, b.title]));
   const st = subjectStatsMap[subj.id];

   if (!disablePointCalc) {
    toArraySafe(subj.assessments).forEach((a, aIdx) => {
     if (!a) return;
     if (isExamCourse && (aIdx > 0 || a.isRewrittenExamAttempt)) return;

     // Regular assessment date
     const itemDateIso = normalizeDateToIso(a.date);
     if (itemDateIso && dayByIso.has(itemDateIso)) {
      const eff = getEffectiveScore(a);
      const hasValue = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
      const bucketTitle = a.category === 'Egyeb' && a.bucketId ? bucketTitleMap.get(a.bucketId) : '';

      let typeKey = 'other';
      let typeLabel = bucketTitle || 'Egyéb';
      if (isExamCourse) {
       typeKey = 'exam';
       typeLabel = 'Vizsga';
      } else if (a.category === 'ZH') {
       typeKey = 'zh';
       typeLabel = 'ZH';
      } else if (a.category === 'Pluszpont') {
       typeKey = 'bonus';
       typeLabel = 'Pluszpont';
      }

      dayByIso.get(itemDateIso).events.push({
       id: `cal_assess_${subj.id}_${a.id}`,
       dateIso: itemDateIso,
       time: a.time || '',
       typeKey,
       typeLabel,
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       title: a.title || typeLabel,
       targetTab: 'points',
       targetSubTab: null,
       targetAnchorId: a.id,
       isCompleted: hasValue,
       scoreText: hasValue
        ? `${formatHu(Number(eff))}${a.max ? ` / ${formatHu(a.max)}` : ''} p`
        : (a.max ? `Max: ${formatHu(a.max)} p` : '')
      });
     }

     // Joker ZH date (either pending or already rewritten)
     if (!isExamCourse && a.category === 'ZH') {
      const isPendingThis = Boolean(!a.isJokerRewritten && pendingEntry && pendingEntry.subjectId === subj.id && pendingEntry.assessmentId === a.id);
      const rawJokerDate = isPendingThis ? (pendingEntry.date || a.jokerDate) : (a.isJokerRewritten ? a.jokerDate : '');
      const rawJokerTime = isPendingThis ? (pendingEntry.time || a.jokerTime) : (a.isJokerRewritten ? a.jokerTime : '');
      const jDateIso = normalizeDateToIso(rawJokerDate);
      if (jDateIso && dayByIso.has(jDateIso)) {
       const eff = getEffectiveScore(a);
       const hasValue = !isPendingThis && eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
       dayByIso.get(jDateIso).events.push({
        id: `cal_joker_${subj.id}_${a.id}`,
        dateIso: jDateIso,
        time: rawJokerTime || '',
        typeKey: 'joker',
        typeLabel: 'Joker ZH',
        subjectId: subj.id,
        subjectName: subj.name || 'Névtelen tárgy',
        title: `${a.title || 'ZH'} (Joker újraírás)`,
        targetTab: 'joker',
        targetSubTab: null,
        isCompleted: hasValue,
        scoreText: hasValue ? `${formatHu(Number(eff))}${a.max ? ` / ${formatHu(a.max)}` : ''} p` : 'Várakozik'
       });
      }
     }
    });

    // Automatic exam date on regular courses
    const autoExamDateIso = normalizeDateToIso(subj.autoExamDate);
    if (!isExamCourse && st?.needsAutoExam && autoExamDateIso && dayByIso.has(autoExamDateIso)) {
     const effAuto = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
     const hasAutoVal = effAuto !== null && effAuto !== undefined && effAuto !== '' && !isNaN(Number(effAuto));
     dayByIso.get(autoExamDateIso).events.push({
      id: `cal_autoexam_${subj.id}`,
      dateIso: autoExamDateIso,
      time: subj.autoExamTime || '',
      typeKey: 'exam',
      typeLabel: 'Vizsga',
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      title: st.autoExamAttemptCount > 1 ? `${st.autoExamAttemptCount}. vizsga` : 'Vizsga',
      targetTab: 'points',
      targetSubTab: null,
      targetAnchorId: `auto_exam_${subj.id}`,
      isCompleted: hasAutoVal,
      scoreText: hasAutoVal ? `${formatHu(Number(effAuto))} / 100 p` : 'Max: 100 p'
     });
    }

    // Practice & Lecture attendance sessions
    if (!isExamCourse) {
     toArraySafe(subj.attendanceSessions).forEach((sess, idx) => {
      const sIso = normalizeDateToIso(sess?.date);
      if (!sIso || !dayByIso.has(sIso)) return;
      dayByIso.get(sIso).events.push({
       id: `cal_prac_${subj.id}_${idx}`,
       dateIso: sIso,
       time: sess.time || '',
       typeKey: 'practice',
       typeLabel: 'Gyakorlat',
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       title: `${sess.index || idx + 1}. gyakorlat`,
       targetTab: 'attendance',
       targetSubTab: 'practice',
       sessionIdx: idx,
       targetAnchorId: `att_prac_${subj.id}_${idx}`,
       attendanceStatus: sess.status || null,
       isCompleted: sess.status === 'present' || sess.status === 'absent',
       scoreText: sess.status === 'present' ? 'Jelen voltál' : sess.status === 'absent' ? 'Hiányzás' : ''
      });
     });

     if (subj.hasLectures !== false) {
      toArraySafe(subj.lectureAttendanceSessions).forEach((sess, idx) => {
       const sIso = normalizeDateToIso(sess?.date);
       if (!sIso || !dayByIso.has(sIso)) return;
       dayByIso.get(sIso).events.push({
        id: `cal_lec_${subj.id}_${idx}`,
        dateIso: sIso,
        time: sess.time || '',
        typeKey: 'lecture',
        typeLabel: 'Előadás',
        subjectId: subj.id,
        subjectName: subj.name || 'Névtelen tárgy',
        title: `${sess.index || idx + 1}. előadás`,
        targetTab: 'attendance',
        targetSubTab: 'lecture',
        sessionIdx: idx,
        targetAnchorId: `att_lec_${subj.id}_${idx}`,
        attendanceStatus: sess.status || null,
        isCompleted: sess.status === 'present' || sess.status === 'absent',
        scoreText: sess.status === 'present' ? 'Jelen voltál' : sess.status === 'absent' ? 'Hiányzás' : ''
       });
      });
     }
    }
   }
  });

  const typePriority = {
   exam: 0,
   zh: 1,
   joker: 2,
   bonus: 3,
   other: 4,
   practice: 5,
   lecture: 6
  };

  days.forEach((d) => {
   d.events.sort((a, b) => {
    const ta = parseTimeToMinutes(a.time);
    const tb = parseTimeToMinutes(b.time);
    if (ta !== null && tb !== null && ta !== tb) return ta - tb;
    if (ta !== null && tb === null) return -1;
    if (ta === null && tb !== null) return 1;
    const pa = typePriority[a.typeKey] ?? 9;
    const pb = typePriority[b.typeKey] ?? 9;
    if (pa !== pb) return pa - pb;
    return (a.subjectName || '').localeCompare(b.subjectName || '', 'hu');
   });
  });

  (visibleCountdowns || []).forEach((cfg) => {
   const { dateIso: cDateIso, time: cTime, isAllDay: cAllDay } = getCountdownDateAndTime(cfg);
   if (!cDateIso || !dayByIso.has(cDateIso)) return;
   dayByIso.get(cDateIso).events.push({
    id: `cal_countdown_${cfg.id || cfg.targetAtMs}`,
    typeKey: 'countdown',
    typeLabel: 'Visszaszámláló',
    subjectId: null,
    subjectName: cfg.title || 'Visszaszámláló',
    title: (cfg.targetAudience === 'gazdinfo') ? 'Csak Gazdaságinformatikusoknak' : 'Minden hallgatónak',
    time: cTime,
    scoreText: cAllDay ? 'Egész napos' : '',
    isCompleted: false,
    targetTab: 'countdown',
    targetSubTab: null,
    priority: 0
   });
  });

  days.forEach(d => {
   d.events.sort((a, b) => {
    const tA = a.time || '99:99';
    const tB = b.time || '99:99';
    if (tA !== tB) return tA.localeCompare(tB);
    if (a.priority !== b.priority) return a.priority - b.priority;
    return (a.subjectName || '').localeCompare(b.subjectName || '', 'hu');
   });
  });

  const allWeekEvents = days.flatMap(d => d.events);
  const countsByType = {
   all: allWeekEvents.length,
   countdown: allWeekEvents.filter(e => e.typeKey === 'countdown').length,
   practice: allWeekEvents.filter(e => e.typeKey === 'practice').length,
   lecture: allWeekEvents.filter(e => e.typeKey === 'lecture').length,
   zh: allWeekEvents.filter(e => e.typeKey === 'zh').length,
   joker: allWeekEvents.filter(e => e.typeKey === 'joker').length,
   exam: allWeekEvents.filter(e => e.typeKey === 'exam').length,
   bonus: allWeekEvents.filter(e => e.typeKey === 'bonus').length,
   other: allWeekEvents.filter(e => e.typeKey === 'other').length
  };

  const endDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const rangeLabel = monday.getMonth() === endDate.getMonth()
   ? `${monday.getFullYear()}. ${monthNamesShort[monday.getMonth()]} ${monday.getDate()}–${endDate.getDate()}.`
   : `${monday.getFullYear()}. ${monthNamesShort[monday.getMonth()]} ${monday.getDate()}. – ${monthNamesShort[endDate.getMonth()]} ${endDate.getDate()}.`;

  const isCurrentWeek = days.some(d => d.isToday);

  return {
   days,
   startIso,
   endIso,
   rangeLabel,
   isCurrentWeek,
   totalEvents: allWeekEvents.length,
   countsByType
  };
 }, [
  calendarWeekStartIso,
  todayIso,
  semesterSubjects,
  subjects,
  selectedSemester,
  jokerPendingBySem,
  subjectStatsMap,
  visibleCountdowns,
  isSim,
  simScores
 ]);

 const CALENDAR_TYPE_META = {
  countdown: {
   label: 'Visszaszámláló',
   dot: 'bg-cyan-400',
   pillDark: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/45',
   pillLight: 'bg-cyan-100 text-cyan-900 border-cyan-300',
   cardDark: 'bg-cyan-500/12 border-cyan-400/40 hover:bg-cyan-500/20',
   cardLight: 'bg-cyan-50/90 border-cyan-300/90 hover:bg-cyan-100/80',
   accentBar: 'bg-cyan-400'
  },
  practice: {
   label: 'Gyakorlat',
   dot: 'bg-amber-400',
   pillDark: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
   pillLight: 'bg-amber-100 text-amber-900 border-amber-300',
   cardDark: 'bg-amber-400/12 border-amber-400/35 hover:bg-amber-400/20',
   cardLight: 'bg-amber-50/90 border-amber-300/90 hover:bg-amber-100/80',
   accentBar: 'bg-amber-400'
  },
  lecture: {
   label: 'Előadás',
   dot: 'bg-sky-400',
   pillDark: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
   pillLight: 'bg-sky-100 text-sky-900 border-sky-300',
   cardDark: 'bg-sky-500/12 border-sky-500/35 hover:bg-sky-500/20',
   cardLight: 'bg-sky-50/90 border-sky-300/90 hover:bg-sky-100/80',
   accentBar: 'bg-sky-400'
  },
  zh: {
   label: 'ZH',
   dot: 'bg-rose-500',
   pillDark: 'bg-rose-500/20 text-rose-300 border-rose-500/45',
   pillLight: 'bg-rose-100 text-rose-900 border-rose-300',
   cardDark: 'bg-rose-500/14 border-rose-500/40 hover:bg-rose-500/22',
   cardLight: 'bg-rose-50/95 border-rose-300/90 hover:bg-rose-100/85',
   accentBar: 'bg-rose-500'
  },
  joker: {
   label: 'Joker ZH',
   dot: 'bg-violet-500',
   pillDark: 'bg-violet-500/20 text-violet-300 border-violet-500/45',
   pillLight: 'bg-violet-100 text-violet-900 border-violet-300',
   cardDark: 'bg-violet-500/14 border-violet-500/40 hover:bg-violet-500/22',
   cardLight: 'bg-violet-50/95 border-violet-300/90 hover:bg-violet-100/85',
   accentBar: 'bg-violet-500'
  },
  exam: {
   label: 'Vizsga',
   dot: 'bg-amber-700',
   pillDark: 'bg-amber-900/55 text-amber-200 border-amber-700/75',
   pillLight: 'bg-amber-200/85 text-amber-950 border-amber-700/70',
   cardDark: 'bg-amber-950/50 border-amber-700/75 hover:bg-amber-900/60',
   cardLight: 'bg-amber-100/85 border-amber-700/75 hover:bg-amber-200/75',
   accentBar: 'bg-amber-700'
  },
  bonus: {
   label: 'Pluszpont',
   dot: 'bg-emerald-500',
   pillDark: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
   pillLight: 'bg-emerald-100 text-emerald-900 border-emerald-300',
   cardDark: 'bg-emerald-500/12 border-emerald-500/35 hover:bg-emerald-500/20',
   cardLight: 'bg-emerald-50/90 border-emerald-300/90 hover:bg-emerald-100/80',
   accentBar: 'bg-emerald-500'
  },
  other: {
   label: 'Egyéb',
   dot: 'bg-slate-400',
   pillDark: 'bg-slate-700/55 text-slate-200 border-slate-500/50',
   pillLight: 'bg-slate-200/90 text-slate-800 border-slate-400/70',
   cardDark: 'bg-slate-800/45 border-slate-600/45 hover:bg-slate-800/65',
   cardLight: 'bg-slate-100/90 border-slate-300/90 hover:bg-slate-200/75',
   accentBar: 'bg-slate-400'
  }
 };

 const persistCalendarSyncPrefs = (overrides = {}) => {
  const nextSelectedTypes = overrides.selectedTypes ?? calendarSyncSelectedTypes;
  const nextScope = overrides.scope ?? calendarSyncScope;
  const nextDur = overrides.durationMinutes ?? calendarSyncDurationMins;
  const nextRem = overrides.reminderMinutes ?? calendarSyncReminderMins;

  if (overrides.selectedTypes) setCalendarSyncSelectedTypes(nextSelectedTypes);
  if (overrides.scope) setCalendarSyncScope(nextScope);
  if (overrides.durationMinutes !== undefined) setCalendarSyncDurationMins(nextDur);
  if (overrides.reminderMinutes !== undefined) setCalendarSyncReminderMins(nextRem);

  const payload = {
   selectedTypes: nextSelectedTypes,
   scope: nextScope,
   durationMinutes: nextDur,
   reminderMinutes: nextRem
  };

  try {
   localStorage.setItem(CALENDAR_SYNC_PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
   // ignore
  }

  if (user) {
   setDoc(
    doc(db, 'users', user.uid, 'settings', 'preferences'),
    { calendarSyncPrefs: payload },
    { merge: true }
   ).catch(() => {});
  }
 };

 const toggleCalendarSyncType = (typeKey) => {
  const nextTypes = {
   ...calendarSyncSelectedTypes,
   [typeKey]: !calendarSyncSelectedTypes[typeKey]
  };
  persistCalendarSyncPrefs({ selectedTypes: nextTypes });
 };

 const setAllCalendarSyncTypes = (enabled) => {
  const nextTypes = {};
  CALENDAR_SYNC_EVENT_TYPES.forEach(k => {
   nextTypes[k] = Boolean(enabled);
  });
  persistCalendarSyncPrefs({ selectedTypes: nextTypes });
 };

 const allSemesterCalendarEvents = useMemo(() => {
  if (activeView !== 'calendar' && !isCalendarSyncModalOpen) return [];
  const events = [];
  const targetSubjects = semesterSubjects.length > 0 ? semesterSubjects : subjects;
  const activeSemLabel = formatSemesterLabel(selectedSemester || currentTargetSemester);
  const pendingEntry =
   (selectedSemester && jokerPendingBySem[selectedSemester]) ||
   (getCanonicalSemesterCode(selectedSemester) && jokerPendingBySem[getCanonicalSemesterCode(selectedSemester)]) ||
   null;

  targetSubjects.forEach((subj) => {
   if (!subj) return;
   const isExamCourse = subj.courseKind === 'exam';
   const disablePointCalc = Boolean(subj.disablePointCalc);
   const customBuckets = toArraySafe(subj.customBuckets);
   const bucketTitleMap = new Map(customBuckets.map(b => [b.id, b.title]));
   const st = subjectStatsMap[subj.id];

   if (!disablePointCalc) {
    toArraySafe(subj.assessments).forEach((a, aIdx) => {
     if (!a) return;
     if (isExamCourse && (aIdx > 0 || a.isRewrittenExamAttempt)) return;

     const itemDateIso = normalizeDateToIso(a.date);
     if (itemDateIso) {
      const eff = getEffectiveScore(a);
      const hasValue = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
      const bucketTitle = a.category === 'Egyeb' && a.bucketId ? bucketTitleMap.get(a.bucketId) : '';

      let typeKey = 'other';
      let typeLabel = bucketTitle || 'Egyéb';
      if (isExamCourse) {
       typeKey = 'exam';
       typeLabel = 'Vizsga';
      } else if (a.category === 'ZH') {
       typeKey = 'zh';
       typeLabel = 'ZH';
      } else if (a.category === 'Pluszpont') {
       typeKey = 'bonus';
       typeLabel = 'Pluszpont';
      }

      events.push({
       id: `cal_assess_${subj.id}_${a.id}`,
       dateIso: itemDateIso,
       time: a.time || '',
       typeKey,
       typeLabel,
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       title: a.title || typeLabel,
       semesterLabel: activeSemLabel,
       scoreText: hasValue
        ? `${formatHu(Number(eff))}${a.max ? ` / ${formatHu(a.max)}` : ''} p`
        : (a.max ? `Max: ${formatHu(a.max)} p` : '')
      });
     }

     if (!isExamCourse && a.category === 'ZH') {
      const isPendingThis = Boolean(!a.isJokerRewritten && pendingEntry && pendingEntry.subjectId === subj.id && pendingEntry.assessmentId === a.id);
      const rawJokerDate = isPendingThis ? (pendingEntry.date || a.jokerDate) : (a.isJokerRewritten ? a.jokerDate : '');
      const rawJokerTime = isPendingThis ? (pendingEntry.time || a.jokerTime) : (a.isJokerRewritten ? a.jokerTime : '');
      const jDateIso = normalizeDateToIso(rawJokerDate);
      if (jDateIso) {
       const eff = getEffectiveScore(a);
       const hasValue = !isPendingThis && eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
       events.push({
        id: `cal_joker_${subj.id}_${a.id}`,
        dateIso: jDateIso,
        time: rawJokerTime || '',
        typeKey: 'joker',
        typeLabel: 'Joker ZH',
        subjectId: subj.id,
        subjectName: subj.name || 'Névtelen tárgy',
        title: `${a.title || 'ZH'} (Joker újraírás)`,
        semesterLabel: activeSemLabel,
        scoreText: hasValue ? `${formatHu(Number(eff))}${a.max ? ` / ${formatHu(a.max)}` : ''} p` : 'Várakozik'
       });
      }
     }
    });

    const autoExamDateIso = normalizeDateToIso(subj.autoExamDate);
    if (!isExamCourse && st?.needsAutoExam && autoExamDateIso) {
     const effAuto = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
     const hasAutoVal = effAuto !== null && effAuto !== undefined && effAuto !== '' && !isNaN(Number(effAuto));
     events.push({
      id: `cal_autoexam_${subj.id}`,
      dateIso: autoExamDateIso,
      time: subj.autoExamTime || '',
      typeKey: 'exam',
      typeLabel: 'Vizsga',
      subjectId: subj.id,
      subjectName: subj.name || 'Névtelen tárgy',
      title: st.autoExamAttemptCount > 1 ? `${st.autoExamAttemptCount}. vizsga` : 'Vizsga',
      semesterLabel: activeSemLabel,
      scoreText: hasAutoVal ? `${formatHu(Number(effAuto))} / 100 p` : 'Max: 100 p'
     });
    }

    if (!isExamCourse) {
     toArraySafe(subj.attendanceSessions).forEach((sess, idx) => {
      const sIso = normalizeDateToIso(sess?.date);
      if (!sIso) return;
      events.push({
       id: `cal_prac_${subj.id}_${idx}`,
       dateIso: sIso,
       time: sess.time || '',
       endTime: sess.endTime || (sess.time ? deriveDefaultSessionEndTime(sess.time) : ''),
       typeKey: 'practice',
       typeLabel: 'Gyakorlat',
       subjectId: subj.id,
       subjectName: subj.name || 'Névtelen tárgy',
       title: `${sess.index || idx + 1}. gyakorlat`,
       semesterLabel: activeSemLabel,
       scoreText: sess.status === 'present' ? 'Jelen voltál' : sess.status === 'absent' ? 'Hiányzás' : ''
      });
     });

     if (subj.hasLectures !== false) {
      toArraySafe(subj.lectureAttendanceSessions).forEach((sess, idx) => {
       const sIso = normalizeDateToIso(sess?.date);
       if (!sIso) return;
       events.push({
        id: `cal_lec_${subj.id}_${idx}`,
        dateIso: sIso,
        time: sess.time || '',
        endTime: sess.endTime || (sess.time ? deriveDefaultSessionEndTime(sess.time) : ''),
        typeKey: 'lecture',
        typeLabel: 'Előadás',
        subjectId: subj.id,
        subjectName: subj.name || 'Névtelen tárgy',
        title: `${sess.index || idx + 1}. előadás`,
        semesterLabel: activeSemLabel,
        scoreText: sess.status === 'present' ? 'Jelen voltál' : sess.status === 'absent' ? 'Hiányzás' : ''
       });
      });
     }
    }
   }
  });

  (visibleCountdowns || []).forEach((cfg) => {
   const { dateIso: cDateIso, time: cTime } = getCountdownDateAndTime(cfg);
   if (!cDateIso) return;
   events.push({
    id: `cal_countdown_${cfg.id || cfg.targetAtMs}`,
    dateIso: cDateIso,
    time: cTime || '',
    typeKey: 'countdown',
    typeLabel: 'Visszaszámláló',
    subjectId: null,
    subjectName: cfg.title || 'Visszaszámláló',
    title: (cfg.targetAudience === 'gazdinfo') ? 'Csak Gazdaságinformatikusoknak' : 'Minden hallgatónak',
    semesterLabel: activeSemLabel,
    scoreText: ''
   });
  });

  events.sort((a, b) => {
   if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
   const tA = a.time || '99:99';
   const tB = b.time || '99:99';
   if (tA !== tB) return tA.localeCompare(tB);
   return (a.subjectName || '').localeCompare(b.subjectName || '', 'hu');
  });

  return events;
 }, [
  semesterSubjects,
  subjects,
  selectedSemester,
  currentTargetSemester,
  jokerPendingBySem,
  subjectStatsMap,
  visibleCountdowns,
  activeView,
  isCalendarSyncModalOpen,
  isSim,
  simScores
 ]);

 const calendarSyncScopeEvents = useMemo(() => {
  if (calendarSyncScope === 'upcoming') {
   return allSemesterCalendarEvents.filter(ev => ev.dateIso >= todayIso);
  }
  if (calendarSyncScope === 'week') {
   return allSemesterCalendarEvents.filter(
    ev => ev.dateIso >= weeklyCalendarData.startIso && ev.dateIso <= weeklyCalendarData.endIso
   );
  }
  return allSemesterCalendarEvents;
 }, [allSemesterCalendarEvents, calendarSyncScope, todayIso, weeklyCalendarData.startIso, weeklyCalendarData.endIso]);

 const calendarSyncCountsByType = useMemo(() => {
  const counts = {};
  CALENDAR_SYNC_EVENT_TYPES.forEach(k => {
   counts[k] = 0;
  });
  calendarSyncScopeEvents.forEach(ev => {
   if (Object.prototype.hasOwnProperty.call(counts, ev.typeKey)) {
    counts[ev.typeKey] += 1;
   }
  });
  return counts;
 }, [calendarSyncScopeEvents]);

 const calendarSyncFilteredEvents = useMemo(() => {
  return calendarSyncScopeEvents.filter(ev => Boolean(calendarSyncSelectedTypes[ev.typeKey]));
 }, [calendarSyncScopeEvents, calendarSyncSelectedTypes]);

 const handleExportCalendarIcs = async ({ useNativeShare = false } = {}) => {
  if (calendarSyncFilteredEvents.length === 0) {
   showToast('Nincs exportálható esemény a kiválasztott szűrőkkel.');
   return;
  }

  const semCode = getCanonicalSemesterCode(selectedSemester || currentTargetSemester).replace(/[^0-9a-zA-Z_-]/g, '_');
  const fileName = `bge-progress-${semCode || 'naptar'}.ics`;
  const calName = `BGE Progress (${formatSemesterLabel(selectedSemester || currentTargetSemester)})`;
  const icsText = buildIcsCalendarContent({
   events: calendarSyncFilteredEvents,
   calendarName: calName,
   durationMinutes: calendarSyncDurationMins,
   reminderMinutes: calendarSyncReminderMins
  });

  const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });

  if (useNativeShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
   try {
    const file = new File([blob], fileName, { type: 'text/calendar;charset=utf-8' });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
     await navigator.share({
      title: calName,
      text: `${calendarSyncFilteredEvents.length} egyetemi esemény a BGE Progress alkalmazásból`,
      files: [file]
     });
     showToast(`${calendarSyncFilteredEvents.length} esemény megosztva a naptárral!`);
     return;
    }
   } catch (err) {
    if (err && err.name === 'AbortError') return;
    // fallback to direct download below
   }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  showToast(
   calendarSyncPlatform === 'ios'
    ? `${calendarSyncFilteredEvents.length} esemény exportálva (.ics)! Nyisd meg a fájlt az iOS Naptárba való felvételhez.`
    : `${calendarSyncFilteredEvents.length} esemény letöltve (.ics)! Importáld a Google Naptárban.`
  );
 };

 const renderCalendarPage = () => {
  const filterTypes = ['practice', 'lecture', 'zh', 'joker', 'exam', 'bonus', 'other'];
  const filteredTotalCount = calendarTypeFilter === 'all'
   ? weeklyCalendarData.totalEvents
   : (weeklyCalendarData.countsByType[calendarTypeFilter] || 0);

  return (
   <div>
    <header className={`bge-dashboard-header sticky top-0 z-30 shadow-md border-b backdrop-blur-2xl transition-colors duration-200 ${
     isOledMode
      ? 'bg-black text-white border-white/12'
      : darkMode
      ? 'bg-slate-900/48 text-white border-white/15'
      : 'bg-white/44 text-slate-900 border-white/75'
    }`}>
     <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
      <button
       type="button"
       data-no-glass="true"
       onClick={() => navigateWithSlide('home')}
       className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group min-w-0 bg-transparent border-0 shadow-none"
      >
       <img
        src="/logo.png"
        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
        alt="BGE Logó"
        className="h-9 sm:h-11 w-auto object-contain shrink-0"
       />
       <div className="min-w-0">
        <h1 className={`font-bold text-sm sm:text-lg leading-tight transition whitespace-normal break-words ${
         darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
        }`}>
         Heti naptár
        </h1>
        <p className={`text-[11px] sm:text-xs font-semibold whitespace-normal break-words sm:max-w-xs ${
         darkMode ? 'text-slate-300' : 'text-slate-600'
        }`}>
         {formatSemesterLabel(selectedSemester || currentTargetSemester)}
        </p>
       </div>
      </button>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
       {renderTopFeedbackButton(darkMode)}
       {renderNoticeboardBellButton(darkMode)}
      </div>
     </div>

     {isAdmin && isMaintenanceMode && (
      <div className="bg-amber-400 text-slate-950 text-xs font-bold px-3 sm:px-4 py-2 text-center flex flex-wrap items-center justify-center gap-2 shadow-sm">
       <Wrench className="w-4 h-4 shrink-0" />
       <span>
        <strong>Maintenance mód AKTÍV:</strong> Jelenleg csak te (admin) éred el az alkalmazást.
       </span>
       <button
        type="button"
        disabled={isTogglingMaintenance}
        onClick={handleToggleMaintenanceMode}
        className="px-2.5 py-1 rounded-lg bg-slate-950 text-amber-400 hover:bg-slate-800 text-[11px] font-extrabold transition cursor-pointer"
       >
        Kikapcsolás most
       </button>
      </div>
     )}
    </header>

    {isSim && (
     <div className="mt-3 bg-amber-400 text-slate-950 text-xs font-medium px-3 sm:px-4 py-1.5 text-center">
      <strong>„Mi lenne, ha?” szimulációs mód aktív:</strong> A naptár a szimulált eredményekkel számol.
      <button data-no-glass="true" onClick={handleResetAndExitSimulator} className="underline ml-2 font-bold cursor-pointer">
       Visszaállítás
      </button>
     </div>
    )}

    <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
     {renderCountdownBanner('mb-4 sm:mb-5')}
     {/* HETI VEZÉRLŐSÁV + TÍPUS SZŰRŐK */}
     <section className={`rounded-3xl border p-4 sm:p-5 space-y-4 ${bgCard}`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
       <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-500 border border-amber-400/35 flex items-center justify-center shrink-0">
         <CalendarDays className="w-5 h-5" />
        </div>
        <div className="min-w-0">
         <div className="flex items-center gap-2 flex-wrap">
          <h2 className={`text-base sm:text-xl font-extrabold tracking-tight ${textStrong}`}>
           {weeklyCalendarData.rangeLabel}
          </h2>
          {weeklyCalendarData.isCurrentWeek && (
           <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-400 text-slate-950 shadow-xs">
            Aktuális hét
           </span>
          )}
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
           darkMode
            ? 'bg-slate-800/80 text-slate-300 border-white/10'
            : 'bg-slate-100 text-slate-700 border-slate-200'
          }`}>
           {filteredTotalCount} esemény ezen a héten
          </span>
         </div>
         <p className={`text-xs mt-0.5 ${textMuted}`}>
          Kattints bármelyik eseményre a tantárgy részleteinek vagy jelenlétének megnyitásához.
         </p>
        </div>
       </div>

       <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
        {semesters.length > 1 && (
         <select
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(e.target.value)}
          aria-label="Félév kiválasztása"
          className={`px-2.5 py-2 rounded-xl border text-xs font-bold focus:outline-none cursor-pointer ${inputStyle}`}
         >
          {semesters.map(sem => (
           <option key={sem} value={sem} className={darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}>
            {formatSemesterLabel(sem)}
           </option>
          ))}
         </select>
        )}

        <button
         type="button"
         onClick={() => {
          setShowCalendarSyncPreviewList(false);
          setIsCalendarSyncModalOpen(true);
         }}
         className={`px-3 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition cursor-pointer shadow-xs ${
          darkMode
           ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-400/40'
           : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
         }`}
        >
         <RefreshCw className="w-3.5 h-3.5 shrink-0" />
         <span>Szinkronizálás</span>
         {allSemesterCalendarEvents.length > 0 && (
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
           darkMode ? 'bg-emerald-400/25 text-emerald-200' : 'bg-emerald-200/90 text-emerald-900'
          }`}>
           {calendarSyncFilteredEvents.length}
          </span>
         )}
        </button>

        <div className="inline-flex items-center gap-1">
         <button
          type="button"
          onClick={() => shiftCalendarWeek(-1)}
          title="Előző hét"
          aria-label="Előző hét"
          className={`p-2 rounded-xl border transition cursor-pointer ${
           darkMode
            ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-white/12'
            : 'bg-white/75 hover:bg-slate-100 text-slate-800 border-slate-200'
          }`}
         >
          <ChevronLeft className="w-4 h-4" />
         </button>

         <button
          type="button"
          onClick={jumpCalendarToCurrentWeek}
          disabled={weeklyCalendarData.isCurrentWeek}
          className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer disabled:opacity-50 disabled:cursor-default ${
           weeklyCalendarData.isCurrentWeek
            ? darkMode
              ? 'bg-slate-800/50 text-slate-400 border-white/10'
              : 'bg-slate-100 text-slate-500 border-slate-200'
            : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-500 shadow-xs'
          }`}
         >
          Ma / Aktuális hét
         </button>

         <button
          type="button"
          onClick={() => shiftCalendarWeek(1)}
          title="Következő hét"
          aria-label="Következő hét"
          className={`p-2 rounded-xl border transition cursor-pointer ${
           darkMode
            ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-white/12'
            : 'bg-white/75 hover:bg-slate-100 text-slate-800 border-slate-200'
          }`}
         >
          <ChevronRight className="w-4 h-4" />
         </button>
        </div>
       </div>
      </div>

      {/* SZÍNKÓDOLT TÍPUS SZŰRŐK / JELMAGYARÁZAT */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 no-scrollbar">
       <button
        type="button"
        onClick={() => setCalendarTypeFilter('all')}
        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
         calendarTypeFilter === 'all'
          ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
          : darkMode
           ? 'bg-slate-800/70 text-slate-300 border-white/12 hover:bg-slate-800'
           : 'bg-white/75 text-slate-700 border-slate-200 hover:bg-slate-100'
        }`}
       >
        <span>Összes</span>
        <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
         calendarTypeFilter === 'all'
          ? 'bg-slate-950/15 text-slate-950'
          : darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-200/80 text-slate-700'
        }`}>
         {weeklyCalendarData.countsByType.all}
        </span>
       </button>

       {filterTypes.map((tKey) => {
        const meta = CALENDAR_TYPE_META[tKey];
        const count = weeklyCalendarData.countsByType[tKey] || 0;
        const isActive = calendarTypeFilter === tKey;
        return (
         <button
          key={tKey}
          type="button"
          onClick={() => setCalendarTypeFilter(prev => (prev === tKey ? 'all' : tKey))}
          className={`px-3 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
           isActive
            ? (darkMode ? meta.pillDark : meta.pillLight) + ' ring-2 ring-amber-400/60'
            : darkMode
             ? 'bg-slate-800/60 text-slate-300 border-white/10 hover:bg-slate-800'
             : 'bg-white/70 text-slate-700 border-slate-200/90 hover:bg-slate-100'
          }`}
         >
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`} />
          <span>{meta.label}</span>
          {count > 0 && (
           <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
            darkMode ? 'bg-white/10 text-white' : 'bg-slate-900/10 text-slate-900'
           }`}>
            {count}
           </span>
          )}
         </button>
        );
       })}
      </div>
     </section>

     {/* MOBIL 7 NAPOS NAPVÁLASZTÓ SZALAG + KIVÁLASZTOTT NAP ESEMÉNYEI */}
     {(() => {
      const activeDayObj =
       weeklyCalendarData.days.find(d => d.iso === mobileCalendarDayIso) ||
       weeklyCalendarData.days.find(d => d.isToday) ||
       weeklyCalendarData.days[0];
      const activeMobileEvents = activeDayObj
       ? (calendarTypeFilter === 'all'
          ? activeDayObj.events
          : activeDayObj.events.filter(ev => ev.typeKey === calendarTypeFilter))
       : [];
      return (
       <section className="lg:hidden space-y-3">
        <div className={`rounded-2xl border p-2 grid grid-cols-7 gap-1 ${bgCard}`}>
         {weeklyCalendarData.days.map((day) => {
          const dayFiltered = calendarTypeFilter === 'all'
           ? day.events
           : day.events.filter(ev => ev.typeKey === calendarTypeFilter);
          const isSelected = activeDayObj && day.iso === activeDayObj.iso;
          const uniqueDots = Array.from(new Set(dayFiltered.map(e => e.typeKey))).slice(0, 3);
          return (
           <button
            key={`mob_strip_${day.iso}`}
            type="button"
            data-no-glass="ghost"
            onClick={() => setMobileCalendarDayIso(day.iso)}
            style={
             isSelected
              ? {
                 background: 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)',
                 color: '#0F172A',
                 boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 4px 10px rgba(245,158,11,0.35)'
                }
              : undefined
            }
            className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
             isSelected
              ? 'font-black'
              : day.isToday
               ? darkMode
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/45'
                : 'bg-amber-50 text-amber-800 border border-amber-300'
               : darkMode
                ? 'text-slate-300 hover:bg-slate-800/80'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
           >
            <span className="text-[10px] font-extrabold uppercase leading-none opacity-85">
             {day.shortName.slice(0, 2)}
            </span>
            <span className="text-sm font-black leading-none tabular-nums">
             {day.dayNum}
            </span>
            <span className="flex items-center justify-center gap-0.5 h-1.5">
             {uniqueDots.map(tk => (
              <span
               key={tk}
               className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-slate-950/75' : (CALENDAR_TYPE_META[tk]?.dot || 'bg-amber-400')}`}
              />
             ))}
            </span>
           </button>
          );
         })}
        </div>

        {activeDayObj && (
         <div
          onTouchStart={(e) => {
           if (e.touches && e.touches.length === 1) {
            calendarSwipeStartXRef.current = e.touches[0].clientX;
           }
          }}
          onTouchEnd={(e) => {
           const startX = calendarSwipeStartXRef.current;
           calendarSwipeStartXRef.current = null;
           if (startX === null || !e.changedTouches || e.changedTouches.length === 0) return;
           const dx = e.changedTouches[0].clientX - startX;
           if (Math.abs(dx) < 55) return;
           const curIdx = weeklyCalendarData.days.findIndex(d => d.iso === activeDayObj.iso);
           if (curIdx === -1) return;
           if (dx < 0) {
            if (curIdx < 6) {
             setMobileCalendarDayIso(weeklyCalendarData.days[curIdx + 1].iso);
            } else {
             const nextIso = addDaysToIso(activeDayObj.iso, 1);
             shiftCalendarWeek(1);
             if (nextIso) setMobileCalendarDayIso(nextIso);
            }
           } else {
            if (curIdx > 0) {
             setMobileCalendarDayIso(weeklyCalendarData.days[curIdx - 1].iso);
            } else {
             const prevIso = addDaysToIso(activeDayObj.iso, -1);
             shiftCalendarWeek(-1);
             if (prevIso) setMobileCalendarDayIso(prevIso);
            }
           }
          }}
          className={`rounded-2xl border overflow-hidden ${bgCard}`}
         >
          <div className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
           activeDayObj.isToday
            ? darkMode ? 'bg-amber-400/15 border-amber-400/35' : 'bg-amber-50 border-amber-200'
            : darkMode ? 'bg-slate-800/40 border-white/10' : 'bg-slate-50/70 border-slate-200/70'
          }`}>
           <div className="flex items-center gap-2">
            <span className={`text-sm font-extrabold ${activeDayObj.isToday ? 'text-amber-500' : textStrong}`}>
             {activeDayObj.fullName}
            </span>
            <span className={`text-xs font-semibold ${textMuted}`}>
             {activeDayObj.monthShort} {activeDayObj.dayNum}.
            </span>
            {activeDayObj.isToday && (
             <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-400 text-slate-950">
              Ma
             </span>
            )}
           </div>
           <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
            darkMode ? 'bg-white/10 text-slate-200' : 'bg-slate-200/80 text-slate-700'
           }`}>
            {activeMobileEvents.length} esemény
           </span>
          </div>

          <div className="p-3 space-y-2">
           {activeMobileEvents.length === 0 ? (
            <p className={`text-xs text-center py-6 font-medium ${textMuted}`}>
             Erre a napra nincs rögzített teendő.
            </p>
           ) : (
            activeMobileEvents.map((ev) => {
             const meta = CALENDAR_TYPE_META[ev.typeKey] || CALENDAR_TYPE_META.other;
             const isAttEv = (ev.typeKey === 'practice' || ev.typeKey === 'lecture') && ev.subjectId && typeof ev.sessionIdx === 'number';
             const attKind = ev.typeKey === 'lecture' ? 'attendance_lecture' : 'attendance_practice';
             const isSavingEv = savingTodayItemKey === `${ev.typeKey === 'lecture' ? 'lec' : 'prac'}_${ev.subjectId}_${ev.sessionIdx}`;
             return (
              <div
               key={`mob_ev_${ev.id}`}
               className={`relative w-full text-left rounded-xl border p-3 pl-3.5 transition overflow-hidden space-y-2.5 ${
                darkMode ? meta.cardDark : meta.cardLight
               }`}
              >
               <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-1 ${meta.accentBar}`} />
               <button
                type="button"
                data-no-glass="true"
                onClick={() => {
                 if (ev.targetTab === 'countdown') {
                  navigateWithSlide('home');
                 } else if (ev.targetTab === 'joker') {
                  handleOpenJokerModal();
                 } else {
                  openSubjectPage(ev.subjectId, ev.targetTab, ev.targetSubTab, ev.targetAnchorId || null);
                 }
                }}
                className="w-full text-left cursor-pointer block"
               >
                <div className="flex items-center justify-between gap-2 mb-1">
                 <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
                  darkMode ? meta.pillDark : meta.pillLight
                 }`}>
                  {ev.typeLabel}
                 </span>
                 {ev.time && (
                  <span className={`text-xs font-mono font-extrabold inline-flex items-center gap-1 ${textStrong}`}>
                   <Clock className="w-3 h-3 text-amber-500" />
                   {ev.time}
                  </span>
                 )}
                </div>
                <p className={`text-sm font-extrabold leading-snug ${textStrong}`}>{ev.subjectName}</p>
                <p className={`text-xs font-semibold mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{ev.title}</p>
                {ev.scoreText && !isAttEv && (
                 <p className={`text-[11px] font-bold mt-1 ${ev.isCompleted ? 'text-emerald-500' : textMuted}`}>
                  {ev.scoreText}
                 </p>
                )}
               </button>

               {isAttEv && (
                <div className="flex items-center gap-1.5 pt-1">
                 <button
                  type="button"
                  disabled={isSavingEv}
                  onClick={() => handleTodayAttendanceToggle(ev.subjectId, attKind, ev.sessionIdx, 'present')}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-60 ${
                   ev.attendanceStatus === 'present'
                    ? ev.typeKey === 'lecture'
                     ? 'bg-sky-500 text-white shadow-xs'
                     : 'bg-emerald-500 text-white shadow-xs'
                    : darkMode
                     ? 'bg-slate-800/90 text-slate-200 border border-white/10'
                     : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                 >
                  <Check className="w-3.5 h-3.5" /> Ott voltam
                 </button>
                 <button
                  type="button"
                  disabled={isSavingEv}
                  onClick={() => handleTodayAttendanceToggle(ev.subjectId, attKind, ev.sessionIdx, 'absent')}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-60 ${
                   ev.attendanceStatus === 'absent'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : darkMode
                     ? 'bg-slate-800/90 text-slate-200 border border-white/10'
                     : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                 >
                  <X className="w-3.5 h-3.5" /> Hiányzás
                 </button>
                </div>
               )}
              </div>
             );
            })
           )}
          </div>
         </div>
        )}
       </section>
      );
     })()}

     {/* ASZTALI HETI NAPTÁR RÁCS (HÉTFŐ - VASÁRNAP) */}
     <section className="hidden lg:grid lg:grid-cols-7 gap-3">
      {weeklyCalendarData.days.map((day) => {
       const dayEvents = calendarTypeFilter === 'all'
        ? day.events
        : day.events.filter(ev => ev.typeKey === calendarTypeFilter);

       return (
        <div
         key={day.iso}
         data-calendar-today={day.isToday ? 'true' : undefined}
         className={`rounded-2xl border flex flex-col min-h-[150px] lg:min-h-[380px] overflow-hidden transition-all ${
          day.isToday
           ? darkMode
            ? 'bg-slate-900/72 border-amber-400/75 ring-2 ring-amber-400/30 shadow-lg shadow-amber-500/10 backdrop-blur-xl'
            : 'bg-white/82 border-amber-400 ring-2 ring-amber-400/35 shadow-lg shadow-amber-500/10 backdrop-blur-xl'
           : day.isWeekend
            ? darkMode
             ? 'bg-slate-900/32 border-white/10 backdrop-blur-xl'
             : 'bg-white/34 border-white/65 backdrop-blur-xl'
            : bgCard
         }`}
        >
         {/* Nap fejléc */}
         <div className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 ${
          day.isToday
           ? darkMode
            ? 'bg-amber-400/18 border-amber-400/35'
            : 'bg-amber-400/20 border-amber-300'
           : darkMode
            ? 'bg-slate-800/35 border-white/10'
            : 'bg-slate-50/60 border-slate-200/70'
         }`}>
          <div className="flex items-center gap-2 min-w-0">
           <span className={`text-xs font-extrabold uppercase tracking-wide ${
            day.isToday
             ? 'text-amber-500'
             : day.isWeekend
              ? textMuted
              : textStrong
           }`}>
            <span className="lg:hidden">{day.fullName}</span>
            <span className="hidden lg:inline">{day.shortName}</span>
           </span>
           <span className={`text-[11px] font-semibold ${textMuted}`}>
            {day.monthShort} {day.dayNum}.
           </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
           {day.isToday && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-400 text-slate-950">
             Ma
            </span>
           )}
           {dayEvents.length > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
             darkMode ? 'bg-white/12 text-slate-200' : 'bg-slate-900/10 text-slate-800'
            }`}>
             {dayEvents.length}
            </span>
           )}
          </div>
         </div>

         {/* Napi események listája */}
         <div className="p-2.5 flex-1 flex flex-col gap-2">
          {dayEvents.length === 0 ? (
           <div className="flex-1 flex items-center justify-center py-4 lg:py-8 text-center">
            <span className={`text-[11px] font-medium ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}>
             Nincs teendő
            </span>
           </div>
          ) : (
           dayEvents.map((ev) => {
            const meta = CALENDAR_TYPE_META[ev.typeKey] || CALENDAR_TYPE_META.other;
            return (
             <button
              key={ev.id}
              type="button"
              data-no-glass="true"
              onClick={() => {
               if (ev.targetTab === 'countdown') {
                navigateWithSlide('home');
               } else if (ev.targetTab === 'joker') {
                handleOpenJokerModal();
               } else {
                openSubjectPage(ev.subjectId, ev.targetTab, ev.targetSubTab, ev.targetAnchorId || null);
               }
              }}
              className={`relative w-full text-left rounded-xl border p-2.5 pl-3 transition cursor-pointer group overflow-hidden ${
               darkMode ? meta.cardDark : meta.cardLight
              }`}
             >
              <span
               aria-hidden="true"
               className={`absolute left-0 top-0 bottom-0 w-1 ${meta.accentBar}`}
              />

              <div className="flex items-center justify-between gap-1.5 mb-1">
               <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border whitespace-normal break-words ${
                darkMode ? meta.pillDark : meta.pillLight
               }`}>
                {ev.typeLabel}
               </span>

               {ev.time && (
                <span className={`text-[10px] font-mono font-extrabold inline-flex items-center gap-0.5 shrink-0 ${
                 darkMode ? 'text-slate-200' : 'text-slate-800'
                }`}>
                 <Clock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                 {ev.time}
                </span>
               )}
              </div>

              <p className={`text-xs font-extrabold leading-snug whitespace-normal break-words group-hover:text-amber-500 transition ${textStrong}`}>
               {ev.subjectName}
              </p>

              <p className={`text-[11px] font-semibold mt-0.5 whitespace-normal break-words ${
               darkMode ? 'text-slate-300' : 'text-slate-700'
              }`}>
               {ev.title}
              </p>

              {(ev.scoreText || ev.isCompleted) && (
               <div className="mt-1.5 flex items-center justify-between gap-1">
                {ev.scoreText ? (
                 <span className={`text-[10px] font-bold whitespace-normal break-words ${
                  ev.attendanceStatus === 'absent'
                   ? 'text-rose-500'
                   : ev.isCompleted
                    ? 'text-emerald-500'
                    : textMuted
                 }`}>
                  {ev.scoreText}
                 </span>
                ) : <span />}

                {ev.isCompleted && (
                 <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                  ev.attendanceStatus === 'absent'
                   ? 'bg-rose-500/20 text-rose-500'
                   : 'bg-emerald-500/20 text-emerald-500'
                 }`}>
                  {ev.attendanceStatus === 'absent'
                   ? <X className="w-2.5 h-2.5" />
                   : <Check className="w-2.5 h-2.5" />}
                 </span>
                )}
               </div>
              )}
             </button>
            );
           })
          )}
         </div>
        </div>
       );
      })}
     </section>

     {filteredTotalCount === 0 && (
      <div className={`rounded-2xl border p-5 text-center space-y-2 ${bgCard}`}>
       <p className={`text-xs sm:text-sm font-bold ${textStrong}`}>
        Ezen a héten nincs megjeleníthető tétel{calendarTypeFilter !== 'all' ? ' a kiválasztott szűrővel' : ''}.
       </p>
       <p className={`text-xs ${textMuted}`}>
        A dátummal ellátott gyakorlatok, előadások, ZH-k, vizsgák, pluszpontok és egyéb tételek automatikusan megjelennek itt.
       </p>
      </div>
     )}

     {appFooter}
    </main>
   </div>
  );
 };

 const shouldPreRenderAppUnderSplash = Boolean(
 !splashHidden &&
 user &&
 !authLoading &&
 !(isMaintenanceMode && !isAdmin) &&
 !(showMaintenanceFinishedRefresh && !isAdmin)
 );

 if (!splashHidden && !shouldPreRenderAppUnderSplash) {
 return (
 <WavyLogoSplashScreen
 darkMode={darkMode}
 isOledMode={isOledMode}
 targetProgress={loadingTargetProgress}
 isDataReady={isDataReady}
 reduceAnimations={reduceAnimations}
 onComplete={() => setSplashHidden(true)}
 />
 );
 }

 if (isMaintenanceMode && !isAdmin) {
 return (
 <div className={`min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-200 ${bgPage}`}>
 <button
 type="button"
 onClick={() => setDarkMode(!darkMode)}
 title={darkMode ? 'Világos mód' : 'Sötét mód'}
 className={`fixed top-4 right-4 z-30 p-2.5 rounded-xl border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 shadow-sm'
 }`}
 >
 {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
 </button>

 <div className="max-w-2xl w-full text-center space-y-5 sm:space-y-6 my-auto">
 <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/20 text-amber-500 border border-amber-400/40 text-xs font-extrabold uppercase tracking-wider">
 <Wrench className="w-3.5 h-3.5" />
 <span>Karbantartás folyamatban</span>
 </div>

 <MaintenanceRepairIllustration darkMode={darkMode} />

 <div className="space-y-2 px-2">
 <h1 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${textStrong}`}>
 BGE Progress • Rendszerfrissítés
 </h1>
 <p className={`text-sm sm:text-base font-semibold leading-relaxed max-w-xl mx-auto ${
 darkMode ? 'text-slate-200' : 'text-slate-700'
 }`}>
 Csongi épp karbantartást vagy új frissítéseket hoz az alkalmazásba. Hamarosan végez, és tudod folytatni az app használatát. Köszönöm a türelmed!
 </p>
 </div>

 <DinoRunnerGame darkMode={darkMode} isOledMode={isOledMode} />

 <div className="pt-1 flex flex-col items-center gap-2">
 {!user ? (
 <button
 data-no-glass="true"
 type="button"
 onClick={handleLogin}
 className={`text-[11px] underline decoration-dotted underline-offset-4 hover:text-amber-500 transition cursor-pointer ${textMuted}`}
 >
 Adminisztrátori belépés
 </button>
 ) : (
 <div className="flex items-center gap-3 text-[11px]">
 <span className={textMuted}>Bejelentkezve: {user.email}</span>
 <button
 data-no-glass="true"
 type="button"
 onClick={handleLogout}
 className="text-rose-500 hover:underline font-semibold cursor-pointer"
 >
 Kijelentkezés
 </button>
 </div>
 )}
 </div>
 </div>
 </div>
 );
 }

 if (showMaintenanceFinishedRefresh && !isAdmin) {
 return (
 <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-200 ${bgPage}`}>
 <div className={`border-2 border-emerald-500/70 max-w-md w-full rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5 ${bgCard}`}>
 <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 flex items-center justify-center mx-auto">
 <CheckCircle2 className="w-9 h-9" />
 </div>

 <div className="space-y-2">
 <span className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-500">
 Karbantartás befejezve
 </span>
 <h1 className={`text-xl sm:text-2xl font-extrabold ${textStrong}`}>
 Elkészült a frissítés!
 </h1>
 <p className={`text-xs sm:text-sm leading-relaxed ${textMuted}`}>
 Csongi végzett a karbantartással. Kattints az alábbi frissítés gombra, hogy betöltsd a legújabb verziót és folytasd az alkalmazás használatát!
 </p>
 </div>

 <button
 type="button"
 disabled={isReloadingApp}
 onClick={handleReloadForUpdate}
 className="w-full py-3.5 px-5 rounded-2xl text-sm sm:text-base font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
 >
 <RefreshCw className={`w-5 h-5 ${isReloadingApp ? 'animate-spin' : ''}`} />
 <span>{isReloadingApp ? 'Oldal frissítése...' : 'Oldal frissítése'}</span>
 </button>
 </div>
 </div>
 );
 }

 if (!user) {
 return (
 <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-200 ${bgPage}`}>
 <div className={`border max-w-md w-full rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-5 relative ${bgCard}`}>
 <button
 onClick={() => setDarkMode(!darkMode)}
 title={darkMode ? 'Világos mód' : 'Sötét mód'}
 className={`absolute top-4 right-4 p-2.5 rounded-xl border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
 </button>

 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-28 sm:h-36 w-auto mx-auto object-contain"
 />
 <div>
 <h1 className={`text-2xl font-extrabold ${textStrong}`}>BGE Progress</h1>
 <p className={`text-sm mt-1.5 ${textMuted}`}>
 ZH-k, pluszpontok, jelenlétek és kreditindex egyetlen felhőalapú dashboardon.
 </p>
 </div>

 {inAppBrowser && (
 <div className={`text-left rounded-xl border p-4 space-y-3 ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/40 text-amber-100'
 : 'bg-amber-50 border-amber-300 text-slate-800'
 }`}>
 <div className="flex items-start gap-2.5">
 <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
 <div className="text-xs leading-relaxed space-y-1">
 <p className="font-bold text-sm">
 Beépített böngésző észlelve ({inAppBrowser})
 </p>
 <p className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
 A Google biztonsági okokból tiltja a fiókos belépést az alkalmazásokon belüli böngészőkben. Nyisd meg az oldalt <strong>Safariban vagy Chrome-ban</strong> (jobb felső/alsó <code>•••</code> menü → <em>Megnyitás böngészőben</em>), vagy másold ki a linket:
 </p>
 </div>
 </div>
 <button
 type="button"
 onClick={handleCopyLink}
 className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
 >
 {linkCopied ? (
 <>
 <Check className="w-4 h-4" /> Link másolva! Illeszd be Safariba / Chrome-ba
 </>
 ) : (
 <>
 <Copy className="w-4 h-4" /> Link másolása
 </>
 )}
 </button>
 </div>
 )}

 <button
 onClick={handleLogin}
 className={`w-full py-3.5 px-4 font-semibold rounded-xl flex items-center justify-center gap-3 transition cursor-pointer ${
 darkMode
 ? 'bg-white hover:bg-slate-100 text-slate-900'
 : 'bg-slate-900 hover:bg-slate-800 text-white'
 }`}
 >
 <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
 Bejelentkezés Google-fiókkal
 </button>
 </div>
 </div>
 );
 }

 const subjectsCountInDeleteTarget = semesterToDelete
 ? subjects.filter(s => s.semester === semesterToDelete).length
 : 0;

 const selectedJokerSubject = semesterSubjects.find(s => s.id === jokerSubjectId) || null;
 const availableZhsForJoker = (selectedJokerSubject?.assessments || []).filter(a => a.category === 'ZH');
 const selectedJokerZh = availableZhsForJoker.find(a => a.id === jokerAssessmentId) || null;

 const currentSlide = TUTORIAL_SLIDES[tutorialStep] || TUTORIAL_SLIDES[0];
 const thresholdFormatted = formatHu(reclassificationThreshold, 2);

 const sortModeLabelMap = {
 az: 'A → Z',
 za: 'Z → A',
 points_desc: 'Pontszám (csökkenő)',
 points_asc: 'Pontszám (növekvő)',
 custom: 'Egyéni sorrend'
 };

 const renderNoticeboardBellButton = (isDarkHeader = false) => {
 const btnClass = isDarkHeader
 ? 'h-9 w-9 sm:h-8 sm:w-8 rounded-lg bg-slate-800/60 hover:bg-slate-700/75 text-amber-400 border border-white/15 inline-flex items-center justify-center transition cursor-pointer relative shrink-0'
 : darkMode
 ? 'h-9 w-9 sm:h-8 sm:w-8 rounded-lg bg-slate-900/55 hover:bg-slate-800/75 text-amber-400 border border-white/15 inline-flex items-center justify-center transition cursor-pointer relative shrink-0'
 : 'h-9 w-9 sm:h-8 sm:w-8 rounded-lg bg-white/58 hover:bg-amber-50/85 text-amber-600 border border-white/80 shadow-2xs inline-flex items-center justify-center transition cursor-pointer relative shrink-0';

 return (
 <button
 type="button"
 onClick={() => {
 setIsAddingNotice(false);
 setIsNoticeboardOpen(true);
 if (visibleNoticeboardItems.length > 0) {
 const allIds = visibleNoticeboardItems.map(n => n.id).filter(Boolean);
 setSeenNoticeIds(prev => {
 const merged = Array.from(new Set([...prev, ...allIds]));
 try {
 localStorage.setItem(SEEN_NOTICES_STORAGE_KEY, JSON.stringify(merged));
 } catch {
 // ignore
 }
 return merged;
 });
 recordNoticeReadInFirestore(allIds);
 }
 }}
 title="Faliújság — Közérdekű információk"
 aria-label="Faliújság — Közérdekű információk"
 className={btnClass}
 >
 <Bell className="w-4 h-4" />
 {unreadNoticesCount > 0 && (
 <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center leading-none shadow-xs">
 {unreadNoticesCount}
 </span>
 )}
 </button>
 );
 };

 const renderTopFeedbackButton = (isDarkHeader = false) => {
 const btnClass = isDarkHeader
 ? 'h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-slate-800/60 hover:bg-slate-700/75 text-amber-400 border border-white/15 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0'
 : darkMode
 ? 'h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-slate-900/55 hover:bg-slate-800/75 text-amber-400 border border-white/15 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0'
 : 'h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-white/58 hover:bg-amber-50/85 text-amber-700 border border-white/80 shadow-2xs text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0';

 const nexusLinkClass = isDarkHeader
 ? 'hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-slate-800/65 hover:bg-violet-950/70 text-violet-200 border border-violet-400/30 hover:border-violet-400/60 text-xs font-bold items-center justify-center gap-1.5 transition cursor-pointer shrink-0'
 : darkMode
 ? 'hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-slate-900/60 hover:bg-violet-950/65 text-violet-200 border border-violet-400/30 hover:border-violet-400/60 text-xs font-bold items-center justify-center gap-1.5 transition cursor-pointer shrink-0'
 : 'hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-white/65 hover:bg-violet-50/90 text-slate-800 border border-violet-300/80 hover:border-violet-400 shadow-2xs text-xs font-bold items-center justify-center gap-1.5 transition cursor-pointer shrink-0';

 return (
 <>
 {isNexusButtonVisible && (
 <a
 href={NEXUS_UNI_URL}
 target="_blank"
 rel="noopener noreferrer"
 title="Tervezd meg az órarended a NEXUS felületén"
 aria-label="Tervezd meg az órarended a NEXUS felületén"
 className={nexusLinkClass}
 >
 <span className="leading-[1.1] whitespace-nowrap">
 Tervezd meg az órarended:
 </span>
 <img
 src={NEXUS_LOGO_DATA_URI}
 alt="NEXUS"
 className="h-4 w-auto object-contain shrink-0"
 />
 </a>
 )}

 <button
 type="button"
 onClick={() => {
 setFeedbackMailTriggered(false);
 setIsFeedbackOpen(true);
 }}
 title="Visszajelzés küldése"
 aria-label="Visszajelzés küldése"
 className={btnClass}
 >
 <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0" />
 <span className="hidden sm:inline">Visszajelzés</span>
 </button>
 </>
 );
 };

 const appFooter = (
 <footer className={`mt-12 sm:mt-14 pt-6 border-t space-y-4 bg-transparent ${
 darkMode ? 'border-slate-800/80 text-slate-500' : 'border-slate-200/80 text-slate-400'
 }`}>
 <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
 <a
 href={INSTAGRAM_URL}
 target="_blank"
 rel="noopener noreferrer"
 title="Instagram: @cserkeszcsongi"
 className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-semibold transition ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-pink-400 border-slate-800'
 : 'bg-white hover:bg-pink-50 text-slate-600 hover:text-pink-600 border-slate-200 shadow-2xs'
 }`}
 >
 <InstagramIcon className="w-4 h-4 text-pink-500" />
 <span>@cserkeszcsongi</span>
 </a>

 <a
 href={FACEBOOK_URL}
 target="_blank"
 rel="noopener noreferrer"
 title="Facebook: @cserkeszcsongi"
 className={`inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-semibold transition ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-blue-400 border-slate-800'
 : 'bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-600 border-slate-200 shadow-2xs'
 }`}
 >
 <FacebookIcon className="w-4 h-4 text-blue-500" />
 <span>@cserkeszcsongi</span>
 </a>

 <a
 href={REVOLUT_URL}
 target="_blank"
 rel="noopener noreferrer"
 title={`Támogasd munkásságom Revoluton: ${REVOLUT_TAG}`}
 className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-bold transition ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-sky-400 border-slate-800 hover:border-sky-400/50'
 : 'bg-white hover:bg-sky-50 text-sky-700 border-slate-200 hover:border-sky-400 shadow-2xs'
 }`}
 >
 <RevolutIcon className="w-4 h-4 text-sky-500" />
 <span>Támogasd munkásságom ({REVOLUT_TAG})</span>
 </a>

 <button
 type="button"
 onClick={() => {
 setFeedbackMailTriggered(false);
 setIsFeedbackOpen(true);
 }}
 className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-amber-400 border-slate-800 hover:border-amber-400/50'
 : 'bg-white hover:bg-amber-50 text-slate-800 border-slate-200 hover:border-amber-400 shadow-2xs'
 }`}
 >
 <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
 <span>Visszajelzés</span>
 </button>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsGdprModalOpen(true); }}
 className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-emerald-400 border-slate-800 hover:border-emerald-400/50'
 : 'bg-white hover:bg-emerald-50 text-emerald-700 border-slate-200 hover:border-emerald-400 shadow-2xs'
 }`}
 >
 <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
 <span>Adatvédelem (GDPR)</span>
 </button>
 </div>

 <p className="text-center text-xs leading-relaxed px-2">
 Az alkalmazás koncepcióját, működését és UI felületét megtervezte:{' '}
 <button
 type="button"
 data-no-glass="true"
 onClick={() => setIsWelcomeOpen(true)}
 className="font-medium underline decoration-dotted underline-offset-2 hover:text-amber-500 transition cursor-pointer bg-transparent"
 >
 Cserkész Csongor
 </button>{' '}
 • A kivitelezésben segítségül hívva: <span className="font-medium">Gemini 4 Hydrogen modell</span>
 </p>
 </footer>
 );


 const renderSubjectPage = () => {
 if (!activeSubject) return null;
 const st = subjectStatsMap[activeSubject.id] || calcStats(activeSubject);
 const itemSortCfg = activeSubject.assessmentSortConfig || {};
 const zhItems = sortCollectorItems(
 (activeSubject.assessments || []).filter(a => a.category === 'ZH'),
 itemSortCfg['ZH'],
 getEffectiveScore
 );

 const renderCollectorSortMenu = (collectorKey, collectorTitle, currentItems) => {
 if (!currentItems || currentItems.length === 0) return null;
 const currentMode = itemSortCfg[collectorKey]?.mode || 'custom';
 const isOpen = openItemSortMenuKey === collectorKey;
 const compactModeLabels = {
 az: 'A → Z',
 za: 'Z → A',
 points_desc: 'Pont ↓',
 points_asc: 'Pont ↑',
 custom: 'Egyéni'
 };

 const portalHost = typeof document !== 'undefined' ? document.querySelector('.bge-fluid-app') : null;

 return (
 <div data-item-sort-menu="true" className={`relative ${isOpen ? 'z-50' : 'z-20'}`}>
 <button
 type="button"
 onClick={(e) => {
 if (openItemSortMenuKey === collectorKey) {
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 return;
 }
 const btnRect = e.currentTarget.getBoundingClientRect();
 const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
 const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
 const menuW = Math.min(240, vw - 32);
 const estMenuH = 248;
 let left = btnRect.left;
 if (left + menuW > vw - 12) {
 left = Math.max(12, btnRect.right - menuW);
 }
 left = Math.max(12, left);
 const openUpward = btnRect.bottom + 6 + estMenuH > vh - 12 && btnRect.top - 6 - estMenuH >= 12;
 setOpenItemSortMenuAlign(left + menuW >= btnRect.right - 2 ? 'right' : 'left');
 setOpenItemSortMenuPos({
 left,
 top: openUpward ? undefined : btnRect.bottom + 6,
 bottom: openUpward ? vh - btnRect.top + 6 : undefined
 });
 setOpenItemSortMenuKey(collectorKey);
 }}
 aria-expanded={isOpen}
 title={`Tételek rendezése (${collectorTitle})`}
 className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-2xs'
 }`}
 >
 <ArrowUpDown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
 <span className="hidden sm:inline">Rendezés:</span>
 <span className="text-amber-500">{compactModeLabels[currentMode] || 'Egyéni'}</span>
 <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
 </button>

 {isOpen && openItemSortMenuPos && portalHost && createPortal(
 <div
 data-item-sort-menu="true"
 onClick={(e) => e.stopPropagation()}
 style={{
 position: 'fixed',
 left: `${openItemSortMenuPos.left}px`,
 ...(openItemSortMenuPos.top !== undefined ? { top: `${openItemSortMenuPos.top}px` } : {}),
 ...(openItemSortMenuPos.bottom !== undefined ? { bottom: `${openItemSortMenuPos.bottom}px` } : {}),
 zIndex: 90
 }}
 className={`bge-frosted-dropdown bge-fluid-reveal w-60 max-w-[calc(100vw-2rem)] rounded-2xl border shadow-2xl p-2 space-y-1 ${
 darkMode
 ? 'bg-slate-900/82 border-white/15 text-slate-100 backdrop-blur-2xl'
 : 'bg-white/84 border-white/80 text-slate-800 backdrop-blur-2xl'
 }`}
 >
 {[
 { id: 'az', label: 'A → Z (ABC sorrend)' },
 { id: 'za', label: 'Z → A (fordított ABC)' },
 { id: 'points_desc', label: 'Pontszám (csökkenő)' },
 { id: 'points_asc', label: 'Pontszám (növekvő)' }
 ].map(opt => {
 const active = currentMode === opt.id;
 return (
 <button
 data-no-glass="ghost"
 key={opt.id}
 type="button"
 onClick={() => handleSelectItemSortMode(activeSubject, collectorKey, opt.id)}
 className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 active
 ? 'bg-amber-400 text-slate-950'
 : darkMode
 ? 'hover:bg-slate-800 text-slate-200'
 : 'hover:bg-slate-100 text-slate-700'
 }`}
 >
 <span>{opt.label}</span>
 {active && <Check className="w-3.5 h-3.5 shrink-0" />}
 </button>
 );
 })}

 <div className={`my-1 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`} />

 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => handleOpenItemCustomSortModal(activeSubject, collectorKey, collectorTitle, currentItems)}
 className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 currentMode === 'custom'
 ? 'bg-amber-400 text-slate-950'
 : darkMode
 ? 'hover:bg-slate-800 text-amber-400'
 : 'hover:bg-amber-50 text-slate-900'
 }`}
 >
 <span className="flex items-center gap-1.5">
 <GripVertical className="w-3.5 h-3.5" />
 Egyéni sorrend beállítása...
 </span>
 {currentMode === 'custom' && <Check className="w-3.5 h-3.5 shrink-0" />}
 </button>
 </div>,
 portalHost
 )}
 </div>
 );
 };
 const customBuckets = activeSubject.customBuckets || [];
 const sessions = createDefaultSessions(
 activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length,
 activeSubject.attendanceSessions || []
 );
 const lectureSessions = st.hasLectures
 ? createDefaultSessions(
 activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length,
 activeSubject.lectureAttendanceSessions || []
 )
 : [];
 const alreadyPublished = templates.some(t => t.id === activeSubject.id);
 const activeCourseType = activeSubject.courseType || 'mandatory';
 const isElective = activeCourseType === 'elective';
 const isMandatoryElective = activeCourseType === 'mandatory_elective';

 const zhSummaryPct = formatPct(st.zhElert, st.zhMax);
 const pluszSummaryPct = formatPct(st.pluszElert, BONUS_POINTS_CAP);
 const egyebSummaryPct = formatPct(st.egyebElert, st.egyebMax);
 const osszSummaryPct = formatPct(st.osszElert, st.osszMax);

 const renderAutoFillPromptBanner = ({ promptKey, signature, title, subtitle, sampleText, accent = 'amber', onAccept }) => {
  if (!signature || dismissedAutoFillSigs[promptKey] === signature) return null;

  const toneClasses = accent === 'sky'
   ? darkMode
    ? 'bg-sky-950/90 border-sky-400/70 text-sky-100 shadow-sky-950/50'
    : 'bg-sky-50/95 border-sky-400 text-sky-950 shadow-sky-900/10'
   : accent === 'emerald'
   ? darkMode
    ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100 shadow-emerald-950/50'
    : 'bg-emerald-50/95 border-emerald-400 text-emerald-950 shadow-emerald-900/10'
   : darkMode
    ? 'bg-slate-900/95 border-amber-400/80 text-amber-100 shadow-black/50'
    : 'bg-amber-50/95 border-amber-400 text-slate-900 shadow-amber-900/10';

  const iconBg = accent === 'sky'
   ? 'bg-sky-500 text-white'
   : accent === 'emerald'
   ? 'bg-emerald-500 text-white'
   : 'bg-amber-400 text-slate-950';

  const yesBtn = accent === 'sky'
   ? 'bg-sky-500 hover:bg-sky-400 text-white'
   : accent === 'emerald'
   ? 'bg-emerald-500 hover:bg-emerald-400 text-white'
   : 'bg-amber-400 hover:bg-amber-300 text-slate-950';

  return (
   <div
    role="region"
    aria-label="Automatikus kitöltés javaslat"
    className={`bge-fluid-reveal rounded-2xl border-2 p-3 sm:p-3.5 shadow-lg backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${toneClasses}`}
   >
    <div className="flex items-start gap-2.5 min-w-0">
     <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-xs ${iconBg}`}>
      <Sparkles className="w-4 h-4" />
     </div>
     <div className="min-w-0 space-y-0.5">
      <p className="text-xs sm:text-sm font-extrabold leading-snug">
       {title}
      </p>
      <p className={`text-[11px] leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
       {subtitle}
      </p>
      {sampleText && (
       <p className={`text-[10px] font-mono whitespace-normal break-words pt-0.5 ${darkMode ? 'text-amber-300/90' : 'text-slate-700'}`}>
        {sampleText}
       </p>
      )}
     </div>
    </div>

    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
     <button
      type="button"
      onClick={() => {
       setDismissedAutoFillSigs(prev => ({ ...prev, [promptKey]: signature }));
       onAccept();
      }}
      className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 shadow-sm transition cursor-pointer ${yesBtn}`}
     >
      <Check className="w-3.5 h-3.5" />
      <span>Igen</span>
     </button>
     <button
      type="button"
      onClick={() => setDismissedAutoFillSigs(prev => ({ ...prev, [promptKey]: signature }))}
      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
       darkMode
        ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
        : 'bg-white/90 hover:bg-slate-100 text-slate-700 border-slate-300'
      }`}
     >
      <X className="w-3.5 h-3.5" />
      <span>Nem</span>
     </button>
    </div>
   </div>
  );
 };

 const renderItemRow = (item, capMeta = null, rowIdx = 0) => {
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 const hasMax = item.max !== null && item.max !== undefined && item.max !== '' && Number(item.max) > 0;
 const bonusVal = (item.category === 'ZH' && item.bonusPoints !== null && item.bonusPoints !== undefined && item.bonusPoints !== '' && !isNaN(item.bonusPoints))
 ? Number(item.bonusPoints)
 : 0;
 const totalItemScore = hasScore ? +(Number(eff) + bonusVal).toFixed(2) : null;
 const itemPct = hasMax ? formatPct(totalItemScore, item.max) : null;
 const isRewrittenExamAttempt = Boolean(st.isExamCourse && (rowIdx > 0 || item.isRewrittenExamAttempt));
 const isDimmed = Boolean(capMeta?.isExceedingCap);
 const isPartial = capMeta?.isPartialCap;
 const showRewriteExamCourseBtn = Boolean(
 st.isExamCourse &&
 rowIdx === 0 &&
 !isRewrittenExamAttempt &&
 st.canRewriteExamCourse
 );
 const showUndoRewriteExamCourseBtn = Boolean(
 st.isExamCourse &&
 rowIdx === 0 &&
 !isRewrittenExamAttempt &&
 st.canUndoExamCourseRewrite
 );

 const itemTotalPts = totalItemScore;
 const itemFailedState = Boolean(
  isRewrittenExamAttempt ||
  (hasScore && st.isExamCourse && itemTotalPts < 59.5) ||
  (hasScore && !st.isExamCourse && item.category === 'ZH' && item.max && Number(item.max) > 0 && (itemTotalPts / Number(item.max)) < 0.5)
 );
 let rowBorderBg = bgCard;
 if (itemFailedState) {
 rowBorderBg = `${bgCard} bge-tone-failed !border-rose-500/65`;
 } else if (isDimmed) {
 rowBorderBg = `${bgSubCard} opacity-80`;
 } else if (item.isJokerRewritten) {
 rowBorderBg = `${bgCard} bge-tone-joker !border-violet-500/60`;
 } else if (!hasScore) {
 rowBorderBg = `${bgCard} bge-tone-pending border-dashed !border-amber-400/60`;
 } else if (hasScore && st.isExamCourse && itemTotalPts >= 59.5) {
 rowBorderBg = `${bgCard} bge-tone-completed !border-emerald-500/60`;
 }

 return (
 <div
 key={item.id}
 data-assessment-row-id={item.id}
 className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-3 rounded-xl border transition ${rowBorderBg}`}
 >
 <div className={`min-w-0 flex-1 transition-opacity ${
 (st.needsAutoExam || st.autoFailedByNoSignature || isDimmed) ? 'opacity-45 grayscale' : ''
 }`}>
 <div className="flex items-center gap-1.5 flex-wrap">
 <p className={`text-sm font-semibold break-words ${
 isRewrittenExamAttempt
 ? (darkMode ? 'text-rose-200' : 'text-rose-900')
 : isDimmed ? textMuted : textStrong
 }`}>
 {item.title}
 </p>
 {bonusVal > 0 && (
 <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
 }`}>
 +{formatHu(bonusVal)} p többletpont
 </span>
 )}
 {isRewrittenExamAttempt ? (
 <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
 darkMode ? 'bg-rose-500/25 text-rose-200 border-rose-500/50' : 'bg-rose-100 text-rose-800 border-rose-300'
 }`}>
 Korábbi sikertelen vizsga (újraírva)
 </span>
 ) : isDimmed && capMeta ? (
 <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-200 text-slate-600'
 }`}>
 Nem beszámítható ({formatHu(capMeta.cap)} p limit)
 </span>
 ) : null}
 {isPartial && (
 <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30' : 'bg-amber-100 text-amber-800'
 }`}>
 Csak +{formatHu(capMeta.countedPts)} p beszámítható ({formatHu(capMeta.cap)} p limit)
 </span>
 )}
 </div>
 {(item.date || item.time) && (
 <p className={`text-xs mt-1 flex items-center gap-1.5 flex-wrap ${textMuted}`}>
 {item.date && <span>{item.date}</span>}
 {item.time && (
 <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
 {item.date ? '• ' : ''}<Clock className="w-3 h-3 shrink-0" /> {item.time}
 </span>
 )}
 </p>
 )}

 {item.isJokerRewritten && (
 <div className={`mt-2 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
 darkMode
 ? 'bg-violet-600/25 text-violet-200 border-violet-500/50'
 : 'bg-violet-100 text-violet-900 border-violet-300'
 }`}>
 <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-violet-600 text-white text-[10px] font-extrabold">
 <JokerIcon className="w-3 h-3" /> JOKER ZH
 </span>
 <span>
 Ez a ZH Joker ZH-val újra lett írva • Eredeti eredmény:{' '}
 <strong>
 {item.jokerOriginalAchieved !== null && item.jokerOriginalAchieved !== undefined
 ? `${formatHu(item.jokerOriginalAchieved)} p`
 : 'nincs rögzítve'}
 </strong>
 </span>

 </div>
 )}
 </div>

 <div className={`flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-2 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 ${darkMode ? 'border-slate-700/60' : 'border-slate-200/80'}`}>
 <div className={`flex items-center gap-2 transition-opacity ${
 (st.needsAutoExam || st.autoFailedByNoSignature || isDimmed) ? 'opacity-45 grayscale' : ''
 }`}>
 {!st.isExamCourse && (
 <span className={`min-w-[4.75rem] text-right border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-extrabold ${
 darkMode
 ? 'bg-slate-900/80 border-slate-700 text-white'
 : 'bg-slate-50 border-slate-200 text-slate-900'
 }`}>
 {hasScore && bonusVal > 0 ? (
 <>
 <span className={darkMode ? 'text-white' : 'text-slate-900'}>{formatHu(eff)}</span>
 <span className={darkMode ? 'text-emerald-400' : 'text-emerald-600'}>+{formatHu(bonusVal)}</span>
 <span className={`font-normal ${textMuted}`}>=</span>
 <span className={darkMode ? 'text-amber-400' : 'text-amber-600'}>{formatHu(totalItemScore)}</span>
 </>
 ) : (
 hasScore ? formatHu(eff) : '?'
 )}
 <span className={`font-medium text-xs ${textMuted}`}>
 {hasMax ? ` / ${formatHu(item.max)} p` : ' p'}
 </span>
 </span>
 )}

 <span
 className={`min-w-[3.5rem] px-2 text-center text-xs font-bold py-1.5 rounded-lg ${
 isRewrittenExamAttempt
 ? darkMode ? 'bg-rose-500/25 text-rose-200 border border-rose-500/50' : 'bg-rose-100 text-rose-800 border border-rose-300'
 : isDimmed
 ? darkMode ? 'bg-slate-800 text-slate-500' : 'bg-slate-200 text-slate-500'
 : itemPct !== null
 ? itemPct >= 50
 ? darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
 : darkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-200 text-slate-800'
 : darkMode ? 'bg-slate-800/70 text-slate-500' : 'bg-slate-100 text-slate-400'
 }`}
 >
 {itemPct !== null ? `${formatHu(itemPct)}%` : '—'}
 </span>
 </div>

 <div className="flex items-center gap-2 ml-auto sm:ml-0">
 {showRewriteExamCourseBtn && (
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleRewriteExam(activeSubject);
 }}
 title={`Vizsga újraírása (${st.examAttemptCount + 1}. / 3 alkalom)`}
 className="px-3 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
 >
 <RotateCcw className="w-3.5 h-3.5 shrink-0" />
 <span>Újraírom</span>
 </button>
 )}
 {showUndoRewriteExamCourseBtn && (
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleUndoRewriteExam(activeSubject);
 }}
 title="Vizsga újraírásának visszavonása"
 className={`px-3 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
 }`}
 >
 <X className="w-3.5 h-3.5 text-rose-500 shrink-0" />
 <span>Újraírás visszavonása</span>
 </button>
 )}
 {!isRewrittenExamAttempt && (
 <button
 type="button"
 onClick={() => openItemEditorModal({
 id: item.id,
 category: item.category,
 bucketId: item.bucketId || '',
 title: item.title,
 date: item.date || '',
 time: item.time || '',
 max: item.max ?? '',
 achieved: eff ?? '',
 bonusPoints: item.bonusPoints ?? '',
 confirmDelete: false
 })}
 title={st.isExamCourse ? 'Vizsgapontszám és időpont szerkesztése' : 'Tétel szerkesztése / törlése'}
 className={`px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-lg border transition cursor-pointer inline-flex items-center justify-center gap-1.5 min-w-[4.5rem] ${
 darkMode
 ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 hover:border-amber-400/50'
 : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-300'
 }`}
 >
 <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-500 shrink-0" />
 {!st.isExamCourse && (
 <>
 <span className={`text-xs font-extrabold select-none ${textMuted}`}>/</span>
 <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-rose-500 shrink-0" />
 </>
 )}
 </button>
 )}
 </div>
 </div>
 </div>
 );
 };



 return (
 <div
 key={`view-subject-${activeSubject.id}`}
 onAnimationEnd={(e) => {
  if (e.target === e.currentTarget && viewSlideDir !== 'none') setViewSlideDir('none');
 }}
 className={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
 >
 <header className={`bge-dashboard-header sticky top-0 z-30 shadow-md border-b backdrop-blur-2xl transition-colors duration-200 ${
 darkMode
 ? 'bg-slate-900/48 text-white border-white/15'
 : 'bg-white/44 text-slate-900 border-white/75'
 }`}>
 <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
 <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
 <button
 type="button"
 onClick={closeSubjectPage}
 title="Vissza a féléves dashboardra"
 aria-label="Vissza a féléves dashboardra"
 className={`px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-800/75 hover:bg-slate-700 text-white border-white/15'
 : 'bg-white/75 hover:bg-slate-100 text-slate-900 border-slate-300/80 shadow-2xs'
 }`}
 >
 <ArrowLeft className="w-4 h-4 text-amber-500 shrink-0" />
 <span>Vissza</span>
 </button>
 <div className="min-w-0">
 <h1 className={`font-bold text-sm sm:text-lg leading-tight whitespace-normal break-words ${textStrong}`}>
 {activeSubject.name}
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold whitespace-normal break-words ${
 darkMode ? 'text-slate-300' : 'text-slate-600'
 }`}>
 {formatSemesterLabel(activeSubject.semester)} • {activeSubject.credits} kredit
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
 {renderTopFeedbackButton(darkMode)}
 {renderNoticeboardBellButton(darkMode)}
 </div>
 </div>

 {isAdmin && isMaintenanceMode && (
 <div className="bg-amber-400 text-slate-950 text-xs font-bold px-3 sm:px-4 py-2 text-center flex flex-wrap items-center justify-center gap-2 shadow-sm">
 <Wrench className="w-4 h-4 shrink-0" />
 <span>
 <strong>Maintenance mód AKTÍV:</strong> Jelenleg csak te (admin) éred el az alkalmazást.
 </span>
 <button
 type="button"
 disabled={isTogglingMaintenance}
 onClick={handleToggleMaintenanceMode}
 className="px-2.5 py-1 rounded-lg bg-slate-950 text-amber-400 hover:bg-slate-800 text-[11px] font-extrabold transition cursor-pointer"
 >
 Kikapcsolás most
 </button>
 </div>
 )}

 {!st.disablePointCalc && (
 <div className={`border-t px-3 sm:px-4 py-1.5 ${
  darkMode ? 'border-white/10 bg-slate-950/45' : 'border-slate-200/70 bg-slate-50/75'
 }`}>
 <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold overflow-x-auto no-scrollbar">
 <div className="flex items-center gap-2 shrink-0">
 <span className={textStrong}>
  {(st.isExamCourse || st.needsAutoExam)
   ? `${formatHu(st.osszElert)}%`
   : `${formatHu(st.regularOsszElert)}${st.regularOsszMax > 0 ? ` / ${formatHu(st.regularOsszMax)}` : ''} p`}
 </span>
 {st.progressLabel && (
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
  st.isFailed
   ? 'bg-rose-500 text-white'
   : st.megajanlottTeljesul
    ? 'bg-emerald-500/20 text-emerald-500'
    : 'bg-amber-400/20 text-amber-500'
 }`}>
  {st.progressLabel}
 </span>
 )}
 </div>
 <div className="flex items-center gap-2.5 shrink-0">
 {!st.isExamCourse && !st.isIntensiveCourse && st.totalClasses > 0 && (
 <span className={!st.attendanceAlairasPossible ? 'text-rose-500' : st.presentCount >= st.minAttAlairas ? 'text-emerald-500' : textMuted}>
  Gyak: {st.presentCount}/{st.totalClasses}
 </span>
 )}
 {!st.isFailed && !st.nextOfferedMilestone.allMaxed && (
 <span className={textMuted}>
  Következő jegy: +{formatHu(st.nextOfferedMilestone.needed)}{(st.isExamCourse || st.needsAutoExam) ? '%' : ' p'}
 </span>
 )}
 </div>
 </div>
 </div>
 )}

 {isSim && (
 <div className="bg-amber-400 text-slate-950 text-xs font-medium px-3 sm:px-4 py-1.5 text-center">
 <strong>„Mi lenne, ha?” szimulációs mód aktív:</strong> Módosítsd a pontszámokat vagy válassz előre meghatározott jegyet a tárgy Beállításaiban (nem ment az adatbázisba).
 <button data-no-glass="true" onClick={handleResetAndExitSimulator} className="underline ml-2 font-bold cursor-pointer">
 Visszaállítás
 </button>
 </div>
 )}
 </header>

 <main className="max-w-4xl w-full min-w-0 mx-auto px-3 sm:px-4 pt-4 sm:pt-6 relative z-0 overflow-x-clip">
 <div className={`rounded-2xl border p-4 sm:p-5 mb-4 sm:mb-5 space-y-3 ${bgCard}`}>
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0 flex-1">
 <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
 <h2 className={`font-extrabold text-base sm:text-xl leading-snug ${textStrong}`}>{activeSubject.name}</h2>
 {st.progressLabel && (
 <span className={`px-2.5 py-0.5 text-[11px] sm:text-xs font-bold rounded-full whitespace-nowrap ${
 st.isFailed
 ? 'bg-rose-500 text-white'
 : 'bg-amber-400 text-slate-950'
 }`}>
 {st.progressLabel}
 </span>
 )}
 <span
 className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
 isElective
 ? darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
 : 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35'
 : isMandatoryElective
 ? darkMode
 ? 'bg-violet-500/20 text-violet-300 border-violet-400/40'
 : 'bg-violet-500/15 text-violet-700 border-violet-500/35'
 : darkMode
 ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
 : 'bg-sky-500/15 text-sky-700 border-sky-500/35'
 }`}
 >
 {isElective ? 'Szabadon választott' : isMandatoryElective ? 'Kötelezően választott' : 'Kötelező'}
 </span>
 {(st.isExamCourse || st.isIntensiveCourse) && (
 <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
 st.isIntensiveCourse
 ? darkMode
 ? 'bg-teal-500/25 text-teal-200 border-teal-400/40'
 : 'bg-teal-500/15 text-teal-700 border-teal-400/40'
 : darkMode
 ? 'bg-violet-500/25 text-violet-200 border-violet-400/40'
 : 'bg-violet-500/15 text-violet-700 border-violet-400/40'
 }`}>
 {st.isIntensiveCourse ? 'Intenzív heti' : 'Vizsgakurzus'}
 </span>
 )}
 </div>
 <p className={`text-xs mt-1.5 leading-snug ${textMuted}`}>
 {st.disablePointCalc
 ? `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Pontszámítás kikapcsolva`
 : st.isExamCourse
 ? `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Vizsgakurzus (2-es határ: 59,5 p)`
 : st.isIntensiveCourse
 ? `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Intenzív heti • Aláírás: ${formatHu(activeSubject.alairasMin)} p | Megajánlott: 59,5 p`
 : `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Aláírás: ${formatHu(activeSubject.alairasMin)} p | ZH min: ${formatHu(activeSubject.megajanlottMinZH)} p | Megajánlott: ${formatHu(activeSubject.megajanlottMin)} p`}
 </p>
 </div>
 </div>

 <div className={`flex items-center gap-2 pt-2.5 border-t overflow-x-auto ${darkMode ? 'border-white/10' : 'border-slate-200/80'}`}>
 {isAdmin && (
 <button
 onClick={() => handlePublishTemplate(activeSubject)}
 title="Közzététel a többiek számára sablonként"
 className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 alreadyPublished
 ? darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
 : 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/40 hover:bg-emerald-500/25'
 : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
 }`}
 >
 <UploadCloud className="w-3.5 h-3.5" />
 {alreadyPublished ? 'Sablon frissítése' : 'Közzététel sablonként'}
 </button>
 )}
 <button
 onClick={() => {
 setEditingSubject({
 ...activeSubject,
 courseKind: activeSubject.courseKind || 'regular',
 courseType: activeSubject.courseType || 'mandatory',
 disablePointCalc: Boolean(activeSubject.disablePointCalc),
 isFailed: Boolean(activeSubject.isFailed),
 manualGrade: getEffectiveManualGrade(activeSubject),
 customBuckets: activeSubject.customBuckets || [],
 hasPractice: Number(activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length) > 0,
 hasLectures: activeSubject.hasLectures !== false,
 totalClasses: activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length,
 minAttendanceAlairas: activeSubject.minAttendanceAlairas ?? 0,
 minAttendanceAlairasPct: (activeSubject.minAttendanceAlairasPct !== undefined && activeSubject.minAttendanceAlairasPct !== null && activeSubject.minAttendanceAlairasPct !== '')
 ? activeSubject.minAttendanceAlairasPct
 : deriveAttendancePct(activeSubject.minAttendanceAlairas ?? 0, activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length),
 minAttendanceMegajanlott: activeSubject.minAttendanceMegajanlott ?? 0,
 minAttendanceMegajanlottPct: (activeSubject.minAttendanceMegajanlottPct !== undefined && activeSubject.minAttendanceMegajanlottPct !== null && activeSubject.minAttendanceMegajanlottPct !== '')
 ? activeSubject.minAttendanceMegajanlottPct
 : deriveAttendancePct(activeSubject.minAttendanceMegajanlott ?? 0, activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length),
 totalLectures: activeSubject.totalLectures ?? (activeSubject.lectureAttendanceSessions || []).length
 });
 setIsSubjectModalOpen(true);
 }}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shrink-0 border transition ${
 darkMode
 ? 'bg-slate-800/75 hover:bg-slate-700 text-white border-white/10'
 : 'bg-white/75 hover:bg-slate-100 text-slate-800 border-slate-300/80'
 }`}
 >
 <Settings className="w-3.5 h-3.5" /> Beállítások
 </button>
 <button
 onClick={() => handleDeleteSubject(activeSubject.id)}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shrink-0 ml-auto border transition ${
 darkMode
 ? 'bg-rose-500/20 text-rose-300 border-rose-500/30 hover:bg-rose-500/30'
 : 'bg-rose-500/12 text-rose-600 border-rose-300/70 hover:bg-rose-500/20'
 }`}
 >
 <Trash2 className="w-3.5 h-3.5" /> Törlés
 </button>
 </div>
 </div>

 {!st.isExamCourse && !st.isIntensiveCourse && !st.disablePointCalc && (
 <div className={`rounded-2xl border p-1.5 mb-4 sm:mb-5 grid grid-cols-2 gap-1.5 ${bgCard}`}>
 <button
 type="button"
 data-no-glass="ghost"
 onClick={() => {
 setDetailTab('points');
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 }}
 className={`py-2.5 px-3 sm:px-4 rounded-xl text-sm sm:text-base font-extrabold transition cursor-pointer flex flex-col items-center justify-center text-center leading-tight ${
 detailTab === 'points'
 ? 'bg-amber-400 text-slate-950 shadow-sm'
 : darkMode
 ? 'bg-slate-800/45 text-slate-100 hover:bg-slate-800/75 border border-white/10'
 : 'bg-white/65 text-slate-800 hover:bg-white border border-slate-200/80'
 }`}
 >
 <span>Pontszámok és ZH-k</span>
 </button>
 <button
 type="button"
 data-no-glass="ghost"
 onClick={() => {
 setDetailTab('attendance');
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 }}
 className={`py-2.5 px-3 sm:px-4 rounded-xl text-sm sm:text-base font-extrabold transition cursor-pointer flex flex-col items-center justify-center gap-1 text-center leading-tight ${
 detailTab === 'attendance'
 ? 'bg-amber-400 text-slate-950 shadow-sm'
 : darkMode
 ? 'bg-slate-800/45 text-slate-100 hover:bg-slate-800/75 border border-white/10'
 : 'bg-white/65 text-slate-800 hover:bg-white border border-slate-200/80'
 }`}
 >
 <span>Jelenlét</span>
 {(st.totalClasses > 0 || st.totalLectures > 0) && (
 <div className="flex items-center justify-center gap-1 flex-wrap">
 {st.totalClasses > 0 && (
 <span title="Gyakorlati jelenlét" className={`text-[10px] leading-none px-1.5 py-0.5 rounded-full font-bold ${
 detailTab === 'attendance'
 ? 'bg-slate-950/15 text-slate-950'
 : !st.attendanceAlairasPossible
 ? 'bg-rose-500/20 text-rose-400'
 : 'bg-emerald-500/20 text-emerald-500'
 }`}>
 Gyak: {st.presentCount}/{st.totalClasses}
 </span>
 )}
 {st.totalLectures > 0 && (
 <span title="Előadás jelenlét" className={`text-[10px] leading-none px-1.5 py-0.5 rounded-full font-bold ${
 detailTab === 'attendance'
 ? 'bg-slate-950/15 text-slate-950'
 : 'bg-sky-500/20 text-sky-400'
 }`}>
 Ea: {st.lecturePresentCount}/{st.totalLectures}
 </span>
 )}
 </div>
 )}
 </button>
 </div>
 )}

 <div style={{ overflowAnchor: 'none' }}>
 <div
 key={`detail-${activeSubject?.id || 'none'}-${detailTab}-${attendanceSubTab}`}
 className="bge-step-enter space-y-5 sm:space-y-6"
 >
 {(() => {
  if (st.disablePointCalc || st.isFailed || st.isIntensiveCourse) return null;
  const allAssessmentsDone =
   (st.isExamCourse && st.hasExamScore) ||
   (st.needsAutoExam && st.hasAutoExamScore) ||
   (!st.isExamCourse && !st.needsAutoExam && st.allZhsFilled && !st.hasPendingJokerForSubject);
  if (!allAssessmentsDone) return null;

  const naturalGrade =
   st.isExamCourse || st.needsAutoExam
    ? (st.osszElert >= 59.5 ? getGradeFromScore(st.osszElert) : null)
    : st.megajanlottTeljesul
     ? getGradeFromScore(st.regularOsszElert)
     : null;

  const formatGradeNominal = (g) => {
   const n = Number(g);
   if (n === 3) return '3-as';
   if (n === 5) return '5-ös';
   if (n === 2) return '2-es';
   if (n === 4) return '4-es';
   if (n === 1) return '1-es';
   return `${g}`;
  };

  const formatGradeInstrumental = (g) => {
   const n = Number(g);
   if (n === 3) return '3-assal';
   if (n === 5) return '5-össel';
   if (n === 2) return '2-essel';
   if (n === 4) return '4-essel';
   if (n === 1) return '1-essel';
   return `${g}`;
  };

  const betterGradeOptions = [2, 3, 4, 5].filter((g) => (naturalGrade !== null ? g > naturalGrade : true));
  if (!st.hasManualGrade && betterGradeOptions.length === 0) return null;

  const handleSetBetterGrade = async (gradeVal) => {
   const nextVal = gradeVal ? String(gradeVal) : '';
   if (isSim) {
    setSimManualGrades((prev) => ({ ...prev, [activeSubject.id]: nextVal }));
    showToast(nextVal ? `Szimulált jobb jegy beállítva: ${formatGradeNominal(nextVal)}` : 'Szimulált jegy visszaállítva.');
    return;
   }
   if (!user) return;
   await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
    manualGrade: nextVal
   });
   showToast(
    nextVal
     ? `Jobb jegy (${formatGradeNominal(nextVal)}) rögzítve a(z) „${activeSubject.name}” tárgyhoz!`
     : 'Visszaállítva a pontszámok alapján számolt jegyre.'
   );
  };

  return (
   <div className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
    st.hasManualGrade
     ? darkMode
      ? 'bg-emerald-950/30 border-emerald-500/45'
      : 'bg-emerald-50/85 border-emerald-300'
     : darkMode
      ? 'bg-amber-950/25 border-amber-400/40'
      : 'bg-amber-50/85 border-amber-300'
   }`}>
    <div className="min-w-0">
     <p className={`text-xs sm:text-sm font-extrabold flex items-center gap-1.5 ${textStrong}`}>
      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
      <span>
       {st.hasManualGrade
        ? `Jobb jegy rögzítve: ${formatGradeNominal(st.projectedGrade)}`
        : 'Minden ZH / vizsga megírva — jobb jegyet kaptál a tárgyból?'}
      </span>
     </p>
     <p className={`text-[11px] sm:text-xs mt-0.5 ${textMuted}`}>
      {st.hasManualGrade
       ? (naturalGrade !== null
        ? `A pontjaid alapján ${formatGradeNominal(naturalGrade)} lenne, de jelenleg ${formatGradeInstrumental(st.projectedGrade)} számol az átlag.`
        : `Jelenleg a manuálisan beállított ${formatGradeNominal(st.projectedGrade)} jeggyel számol az átlag.`)
       : (naturalGrade !== null
        ? `A pontjaid alapján jelenleg ${formatGradeNominal(naturalGrade)} a jegyed. Ha a tanár jobb jegyet adott, válaszd ki:`
        : 'Ha mégis kaptál megajánlott / végleges jegyet, itt beállíthatod:')}
     </p>
    </div>
    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
     {betterGradeOptions.map((g) => {
      const isSelected = st.hasManualGrade && Number(st.projectedGrade) === g;
      return (
       <button
        key={g}
        type="button"
        onClick={() => handleSetBetterGrade(g)}
        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
         isSelected
          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
          : darkMode
           ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
           : 'bg-white hover:bg-amber-100 text-slate-900 border-slate-200'
        }`}
       >
        {formatGradeNominal(g)}
       </button>
      );
     })}
     {st.hasManualGrade && (
      <button
       type="button"
       onClick={() => handleSetBetterGrade('')}
       className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
        darkMode
         ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
         : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
       }`}
      >
       <RotateCcw className="w-3.5 h-3.5" />
       <span>Visszaállítás</span>
      </button>
     )}
    </div>
   </div>
  );
 })()}
 {st.disablePointCalc ? (
 <div className="space-y-4">
 <div className={`p-5 rounded-2xl border-2 text-center space-y-3 ${
 st.isFailed
 ? darkMode
 ? 'bg-rose-950/35 border-rose-500/60'
 : 'bg-rose-50 border-rose-300'
 : st.projectedGrade
 ? darkMode
 ? 'bg-emerald-950/25 border-emerald-500/50'
 : 'bg-emerald-50/80 border-emerald-300'
 : bgSubCard
 }`}>
 <p className={`text-xs font-bold uppercase tracking-wider ${textMuted}`}>
 Pontszámítás kikapcsolva • Közvetlen jegy alapú tárgy
 </p>

 {st.isFailed ? (
 <div>
 <span className="text-4xl sm:text-5xl font-black text-rose-500">
 X
 </span>
 <p className="text-sm sm:text-base font-extrabold text-rose-500 mt-1">
 Tárgy nem lett teljesítve
 </p>
 </div>
 ) : st.projectedGrade ? (
 <div>
 <span className="text-4xl sm:text-5xl font-black text-emerald-500">
 {st.projectedGrade}
 </span>
 <p className={`text-xs mt-1 ${textMuted}`}>
 {st.isSimulatedGrade ? 'Szimulált megajánlott / végleges jegy' : 'Beállított megajánlott / végleges jegy'}
 </p>
 </div>
 ) : (
 <p className={`text-base font-bold ${textMuted}`}>
 Még nincs beállítva jegy
 </p>
 )}

 <div className="pt-2">
 <button
 type="button"
 onClick={() => {
 setEditingSubject({
 ...activeSubject,
 courseKind: activeSubject.courseKind || 'regular',
 courseType: activeSubject.courseType || 'mandatory',
 disablePointCalc: Boolean(activeSubject.disablePointCalc),
 isFailed: Boolean(activeSubject.isFailed),
 manualGrade: getEffectiveManualGrade(activeSubject),
 customBuckets: activeSubject.customBuckets || [],
 hasPractice: Number(activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length) > 0,
 hasLectures: activeSubject.hasLectures !== false,
 totalClasses: activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length,
 minAttendanceAlairas: activeSubject.minAttendanceAlairas ?? 0,
 minAttendanceAlairasPct: (activeSubject.minAttendanceAlairasPct !== undefined && activeSubject.minAttendanceAlairasPct !== null && activeSubject.minAttendanceAlairasPct !== '')
 ? activeSubject.minAttendanceAlairasPct
 : deriveAttendancePct(activeSubject.minAttendanceAlairas ?? 0, activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length),
 minAttendanceMegajanlott: activeSubject.minAttendanceMegajanlott ?? 0,
 minAttendanceMegajanlottPct: (activeSubject.minAttendanceMegajanlottPct !== undefined && activeSubject.minAttendanceMegajanlottPct !== null && activeSubject.minAttendanceMegajanlottPct !== '')
 ? activeSubject.minAttendanceMegajanlottPct
 : deriveAttendancePct(activeSubject.minAttendanceMegajanlott ?? 0, activeSubject.totalClasses ?? (activeSubject.attendanceSessions || []).length),
 totalLectures: activeSubject.totalLectures ?? (activeSubject.lectureAttendanceSessions || []).length
 });
 setIsSubjectModalOpen(true);
 }}
 className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1.5 transition cursor-pointer"
 >
 <Pencil className="w-3.5 h-3.5" /> Jegy beállítása / módosítása
 </button>
 </div>
 </div>
 </div>
 ) : st.isExamCourse ? (
 <>
 <div className="grid grid-cols-1 gap-3 text-center">
 <div className={`p-4 rounded-xl border-2 ${darkMode ? 'bg-slate-800 border-amber-400/50' : 'bg-amber-50/60 border-amber-400'}`}>
 <div className="flex items-center justify-center gap-2 flex-wrap">
 <p className={`text-xs font-semibold uppercase ${textMuted}`}>{activeSubject.isIntensive ? 'Intenzív heti eredmény' : 'Vizsgakurzus eredménye'}</p>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 darkMode ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40' : 'bg-violet-100 text-violet-800 border border-violet-300'
 }`}>
 {Math.max(1, (activeSubject.assessments || []).filter(a => a.category === 'ZH').length)}. / 3 vizsgaalkalom
 </span>
 </div>
 <p className={`text-2xl font-extrabold mt-1 ${textStrong}`}>
 {st.hasExamScore ? `${formatHu(st.osszElert)}%` : '? %'}
 </p>
 </div>
 </div>

 <div>
 <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
 <h3 className={`font-bold text-sm sm:text-base ${textStrong}`}>Vizsgaeredmény</h3>
 <span className={`text-xs ${textMuted}`}>2-es határ: 59,5% • Max. 3 alkalom</span>
 </div>

 {(activeSubject.assessments || []).filter(a => a.category === 'ZH').length === 0 ? (
 <div className={`p-4 rounded-xl border text-center space-y-2 ${bgSubCard}`}>
 <p className={`text-xs ${textMuted}`}>Még nincs rögzített vizsga tétel ehhez a kurzushoz.</p>
 <button
 type="button"
 onClick={() => openItemEditorModal({
 id: `exam_${Date.now()}`,
 category: 'ZH',
 bucketId: '',
 title: 'Vizsga',
 date: '',
 time: '',
 max: 100,
 achieved: '',
 bonusPoints: ''
 })}
 className="px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1.5 cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" /> Vizsga tétel létrehozása
 </button>
 </div>
 ) : (
 <div className="space-y-2.5">
 {(activeSubject.assessments || []).filter(a => a.category === 'ZH').map((item, idx) => renderItemRow(item, null, idx))}
 {(activeSubject.assessments || []).filter(a => a.category === 'ZH').length >= 3 && st.hasExamScore && st.osszElert < 59.5 && (
 <p className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
 darkMode ? 'bg-rose-950/35 border-rose-500/40 text-rose-300' : 'bg-rose-50 border-rose-300 text-rose-800'
 }`}>
 Elérted a BGE vizsgaszabályzat szerinti maximum 3 vizsgalehetőséget ebben a félévben, így ez a vizsga már nem írható újra.
 </p>
 )}
 </div>
 )}
 </div>

 {activeSubject.isIntensive && (() => {
 const currentManual = getEffectiveManualGrade(activeSubject);
 const handlePickIntensiveGrade = async (gradeStr) => {
 if (isSim) {
 setSimManualGrades((prev) => ({ ...prev, [activeSubject.id]: gradeStr }));
 showToast(gradeStr ? `Szimulált jegy beállítva: ${gradeStr === '1' ? 'X (Nem teljesítve)' : gradeStr}` : 'Szimulált jegy törölve (pontszám alapján számol).');
 return;
 }
 if (!user) return;
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 manualGrade: gradeStr,
 isFailed: gradeStr === '1'
 });
 showToast(
 gradeStr === '1'
 ? 'Megjelölve: Tárgy nem lett teljesítve (X)'
 : gradeStr
 ? `Végleges jegy beállítva: ${gradeStr}`
 : 'Kézi jegy törölve — ismét a vizsgapontszám alapján értékel.'
 );
 };
 const gradeButtons = [
 { val: '1', label: 'X', activeCls: 'bg-rose-600 text-white border-rose-600 shadow-sm', idleCls: darkMode ? 'bg-rose-950/35 hover:bg-rose-900/50 text-rose-300 border-rose-500/40' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200' },
 { val: '2', label: '2', activeCls: 'bg-orange-500 text-white border-orange-500 shadow-sm', idleCls: darkMode ? 'bg-orange-950/35 hover:bg-orange-900/50 text-orange-300 border-orange-500/40' : 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-200' },
 { val: '3', label: '3', activeCls: 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm', idleCls: darkMode ? 'bg-amber-950/35 hover:bg-amber-900/50 text-amber-300 border-amber-500/40' : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200' },
 { val: '4', label: '4', activeCls: 'bg-lime-500 text-slate-950 border-lime-500 shadow-sm', idleCls: darkMode ? 'bg-lime-950/35 hover:bg-lime-900/50 text-lime-300 border-lime-500/40' : 'bg-lime-50 hover:bg-lime-100 text-lime-700 border-lime-200' },
 { val: '5', label: '5', activeCls: 'bg-emerald-600 text-white border-emerald-600 shadow-sm', idleCls: darkMode ? 'bg-emerald-950/35 hover:bg-emerald-900/50 text-emerald-300 border-emerald-500/40' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200' }
 ];
 return (
 <div className={`p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
 Végleges jegy kiválasztása
 </p>
 <p className={`text-[11px] ${textMuted}`}>
 {currentManual
 ? 'Jelenleg a kiválasztott jegy alapján értékel (ha pontot írsz a vizsgához, átvált pont alapúra).'
 : 'Ha a vizsga helyett közvetlenül jegyet kaptál, koppints rá:'}
 </p>
 </div>
 {currentManual && (
 <button
 type="button"
 onClick={() => handlePickIntensiveGrade('')}
 className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 <RotateCcw className="w-3 h-3" />
 <span>Pont alapján</span>
 </button>
 )}
 </div>
 <div className="grid grid-cols-5 gap-2">
 {gradeButtons.map((gb) => {
 const isSel = String(currentManual) === gb.val;
 return (
 <button
 key={gb.val}
 type="button"
 onClick={() => handlePickIntensiveGrade(isSel ? '' : gb.val)}
 className={`py-2.5 rounded-xl text-sm font-black border-2 transition cursor-pointer ${
 isSel ? gb.activeCls : gb.idleCls
 }`}
 >
 {gb.label}
 </button>
 );
 })}
 </div>
 </div>
 );
 })()}
 </>
 ) : detailTab === 'points' ? (
 <>
 <div className={`grid ${st.isIntensiveCourse ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4'} gap-2.5 sm:gap-3 text-center`}>
 {!st.isIntensiveCourse && (
 <>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs ${textMuted}`}>ZH összpont</p>
 <p className={`text-base sm:text-lg font-bold ${textStrong}`}>
 {formatHu(st.zhElert)}{st.zhMax > 0 && <span className={`text-xs font-normal ${textMuted}`}> / {formatHu(st.zhMax)}</span>}
 </p>
 {zhSummaryPct !== null && (
 <p className="text-[11px] font-semibold text-amber-500 mt-0.5">{formatHu(zhSummaryPct)}%</p>
 )}
 </div>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs ${textMuted}`}>Pluszpont (max {BONUS_POINTS_CAP})</p>
 <p className="text-base sm:text-lg font-bold text-emerald-500">
 +{formatHu(st.pluszElert)} <span className={`text-xs font-normal ${textMuted}`}>/ {BONUS_POINTS_CAP}</span>
 </p>
 {st.rawPluszElert > BONUS_POINTS_CAP && (
 <p className="text-[10px] font-semibold text-amber-500 mt-0.5">
 (Nyers: +{formatHu(st.rawPluszElert)} p)
 </p>
 )}
 {pluszSummaryPct !== null && (
 <p className="text-[11px] font-semibold text-emerald-500 mt-0.5">{formatHu(pluszSummaryPct)}%</p>
 )}
 </div>

 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs ${textMuted}`}>Egyéb gyűjtők</p>
 <p className="text-base sm:text-lg font-bold text-sky-500">
 +{formatHu(st.egyebElert)}{st.egyebMax > 0 && <span className={`text-xs font-normal ${textMuted}`}> / {formatHu(st.egyebMax)}</span>}
 </p>
 {egyebSummaryPct !== null && (
 <p className="text-[11px] font-semibold text-sky-500 mt-0.5">{formatHu(egyebSummaryPct)}%</p>
 )}
 </div>
 </>
 )}

 <div className={`p-3 rounded-xl border ${darkMode ? 'bg-slate-800 border-amber-400/50' : 'bg-amber-50/60 border-amber-400'}`}>
 <p className={`text-[11px] sm:text-xs ${textMuted}`}>
 {st.needsAutoExam ? 'Vizsgapontszám' : 'Összesen'}
 </p>
 <p className={`text-base sm:text-lg font-extrabold ${textStrong}`}>
 {st.needsAutoExam && !st.hasAutoExamScore ? '?' : formatHu(st.osszElert)}
 {st.osszMax > 0 && <span className={`text-xs font-normal ${textMuted}`}> / {formatHu(st.osszMax)}</span>}
 </p>
 {osszSummaryPct !== null && !(st.needsAutoExam && !st.hasAutoExamScore) && (
 <p className="text-[11px] font-bold text-amber-500 mt-0.5">{formatHu(osszSummaryPct)}%</p>
 )}
 {!st.isFailed && !st.isGradeOnlyCard && st.megajanlottMin > 0 && !(st.needsAutoExam && !st.hasAutoExamScore) && (
 <p className={`text-[10px] leading-tight mt-1 font-semibold ${
 st.megajanlottTeljesul
 ? 'text-emerald-500'
 : (!st.needsAutoExam && st.megajanlottPontOk && !st.megajanlottZHOk && st.megajanlottZHHianyzik > 0)
 ? (darkMode ? 'text-amber-400' : 'text-amber-600')
 : textMuted
 }`}>
 {st.needsAutoExam
 ? (st.megajanlottTeljesul
 ? `Vizsgajegy (${st.projectedGrade}) megvan`
 : `Vizsgajegyhez még ${formatHu(st.megajanlottHianyzik)} p kell`)
 : (st.megajanlottTeljesul
 ? `Megajánlott (${st.projectedGrade}) megvan`
 : st.megajanlottPontOk && !st.megajanlottZHOk && st.megajanlottZHHianyzik > 0
 ? `ZH-kból még ${formatHu(st.megajanlottZHHianyzik)} p kell (min. ${formatHu(st.megajanlottMinZH)} p)${st.pendingJokerTargetScoreForZhMin !== null ? ` • ${st.pendingJokerZhTitle}: min. ${formatHu(st.pendingJokerTargetScoreForZhMin)} p` : ''}`
 : st.megajanlottEffectiveHianyzik > 0
 ? `Megajánlotthoz még ${formatHu(st.megajanlottEffectiveHianyzik)} p kell`
 : 'Megajánlott feltételek folyamatban')}
 </p>
 )}
 </div>
 </div>

 {st.hasPendingJokerForSubject && (
 <div className={`p-4 rounded-2xl border-2 space-y-2 ${
 darkMode
 ? 'bg-violet-950/40 border-violet-500/70 text-violet-100'
 : 'bg-violet-50 border-violet-300 text-violet-950'
 }`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider bg-violet-600 text-white">
 <JokerIcon className="w-3.5 h-3.5" /> JOKER ZH VÁRAKOZIK
 </span>
 <span className="text-xs sm:text-sm font-extrabold">
 {st.pendingJokerZhTitle} eredményre vár
 </span>
 {(pendingJokerInfo?.date || pendingJokerInfo?.time) && (
 <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
  darkMode
   ? 'bg-violet-600/25 text-violet-300 border-violet-500/40'
   : 'bg-violet-100 text-violet-900 border-violet-400/60'
 }`}>
 <Clock className="w-3 h-3 shrink-0" />
 {pendingJokerInfo.date || ''}{pendingJokerInfo.date && pendingJokerInfo.time ? ' • ' : ''}{pendingJokerInfo.time || ''}
 </span>
 )}
 </div>
 <button
 type="button"
 onClick={() => {
 setActiveSubjectId(null);
 handleOpenJokerModal();
 }}
 className="px-3 py-1 rounded-lg text-xs font-extrabold bg-violet-600 hover:bg-violet-500 text-white transition cursor-pointer"
 >
 Joker ZH pontszám beírása
 </button>
 </div>
 <p className={`text-xs leading-relaxed ${
 darkMode ? 'text-violet-200/90' : 'text-violet-900'
 }`}>
 A(z) <strong>{st.pendingJokerZhTitle}</strong> ki van választva Joker ZH újraírásra, ezért a tárgy addig várakozó állapotban marad és nem kerül automatikusan bukott vagy vizsga módba, amíg a Joker ZH eredményét nem rögzíted.
 </p>
 </div>
 )}

 {st.autoFailedByNoSignature && (
 <div className={`p-4 sm:p-5 rounded-2xl border-2 space-y-2.5 ${
 darkMode
 ? 'bg-rose-950/45 border-rose-500/80 text-rose-100'
 : 'bg-rose-50 border-rose-400 text-rose-950'
 }`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider bg-rose-600 text-white">
 NINCS ALÁÍRÁS
 </span>
 <span className="text-xs sm:text-sm font-extrabold">
 Vizsgára nem bocsátható • Tárgy nem lett teljesítve
 </span>
 </div>
 {!st.attendanceAlairasPossible ? (
 <span className="text-xs font-bold text-rose-500">
 Jelenlét: {st.presentCount} / {st.totalClasses} (min. {st.minAttAlairas})
 </span>
 ) : (
 <span className="text-xs font-bold text-rose-500">
 Aláírás határ: {formatHu(activeSubject.alairasMin)} pont
 </span>
 )}
 </div>

 <p className={`text-xs sm:text-sm leading-relaxed font-semibold ${
 darkMode ? 'text-rose-200' : 'text-rose-900'
 }`}>
 {!st.attendanceAlairasPossible ? (
 <>
 A gyakorlati hiányzásaid száma meghaladta a megengedettet, ezért <strong>nincs aláírásod</strong>, így <strong>vizsgázni sem mehetsz el</strong> — a tárgyat <strong>újra fel kell venned egy évvel később</strong>.
 </>
 ) : (
 <>
 Minden ZH eredményed rögzítve lett, de sem az 1. ZH-d nem érte el az 50%-ot, sem a félévközi összpontszámod (<strong>{formatHu(st.regularOsszElert)} p</strong>) nem érte el az aláíráshoz szükséges <strong>{formatHu(activeSubject.alairasMin)} pontot</strong>. Mivel <strong>nincs aláírásod</strong>, <strong>vizsgázni sem mehetsz el</strong>, szóval a tárgyat <strong>újra fel kell venned egy évvel később</strong>.
 </>
 )}
 </p>
 </div>
 )}

 {st.needsAutoExam && !st.autoFailedByNoSignature && (
 <div className={`p-4 rounded-2xl border-2 space-y-3 ${
 darkMode
 ? 'bg-amber-950/45 border-amber-600/80 text-amber-100'
 : 'bg-amber-100/85 border-amber-600/80 text-amber-950'
 }`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wider bg-amber-700 text-white">
 VIZSGA
 </span>
 <span className="text-xs sm:text-sm font-extrabold">
 Automatikus vizsga mód (%)
 </span>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 darkMode ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40' : 'bg-amber-200 text-amber-950 border border-amber-500/50'
 }`}>
 {st.autoExamAttemptCount}. / 3 alkalom
 </span>
 </div>
 <span className="text-xs font-bold">
 2-es határ: 59,5%
 </span>
 </div>

 <p className={`text-xs leading-relaxed ${
 darkMode ? 'text-amber-200/90' : 'text-amber-950/90'
 }`}>
 Minden ZH eredményed rögzítve lett, de a ZH minimum vagy a megajánlott jegy ponthatára nem teljesült (félévközi összpont: <strong>{formatHu(st.regularOsszElert)} p</strong>). Írd be a vizsgán elért százalékos eredményedet (és opcionálisan a dátumot/időpontot) a ceruza ikonra kattintva:
 </p>

 <div
 data-assessment-row-id={`auto_exam_${activeSubject.id}`}
 className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border ${bgCard} ${
  st.hasAutoExamScore
   ? st.osszElert >= 59.5
    ? 'bge-tone-completed !border-emerald-500/65'
    : 'bge-tone-failed !border-rose-500/65'
   : 'bge-tone-exam !border-amber-500/65'
 }`}>
 <div>
 <div className="flex items-center gap-2 flex-wrap">
 <p className={`text-sm font-extrabold ${textStrong}`}>
 {st.autoExamAttemptCount > 1 ? `${st.autoExamAttemptCount}. vizsga (aktuális)` : 'Vizsgaeredmény'}
 </p>
 {(activeSubject.autoExamDate || activeSubject.autoExamTime) && (
 <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
 <Clock className="w-3 h-3 shrink-0" />
 {activeSubject.autoExamDate || ''}{activeSubject.autoExamDate && activeSubject.autoExamTime ? ' • ' : ''}{activeSubject.autoExamTime || ''}
 </span>
 )}
 {st.hasAutoExamScore && st.osszElert >= 59.5 && st.projectedGrade && (
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500 text-white">
 Vizsgajegy: {st.projectedGrade}
 </span>
 )}
 </div>
 <p className={`text-[11px] ${textMuted}`}>
 59,5%-tól 2-es, 69,5%-tól 3-as, 79,5%-tól 4-es, 89,5%-tól 5-ös • 59,5% alatt „Tárgy nem lett teljesítve” (max. 3 vizsgaalkalom)
 </p>
 </div>

 <div className="flex items-center gap-2 ml-auto flex-wrap justify-end">
 <span
 className={`min-w-[4.5rem] px-3 text-center text-xs sm:text-sm font-extrabold py-1.5 rounded-lg ${
 st.hasAutoExamScore
 ? st.osszElert >= 59.5
 ? 'bg-emerald-500 text-white'
 : 'bg-rose-500 text-white'
 : darkMode ? 'bg-slate-800 text-slate-400 border border-amber-500/40' : 'bg-amber-50 text-slate-600 border border-amber-400'
 }`}
 >
 {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '? %'}
 </span>

 {st.canRewriteAutoExam && (
 <button
 type="button"
 onClick={() => handleRewriteExam(activeSubject)}
 title={`Vizsga újraírása (${st.autoExamAttemptCount + 1}. / 3 alkalom)`}
 className="px-3 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer"
 >
 <RotateCcw className="w-3.5 h-3.5 shrink-0" />
 <span>Újraírom</span>
 </button>
 )}

 {st.canUndoAutoExamRewrite && (
 <button
 type="button"
 onClick={() => handleUndoRewriteExam(activeSubject)}
 title="Vizsga újraírásának visszavonása"
 className={`px-3 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
 }`}
 >
 <X className="w-3.5 h-3.5 text-rose-500 shrink-0" />
 <span>Újraírás visszavonása</span>
 </button>
 )}

 <button
 type="button"
 onClick={() => openItemEditorModal({
 id: `auto_exam_${activeSubject.id}`,
 isAutoExam: true,
 category: 'ZH',
 bucketId: '',
 title: st.autoExamAttemptCount > 1 ? `${st.autoExamAttemptCount}. vizsga` : 'Vizsga',
 date: activeSubject.autoExamDate || '',
 time: activeSubject.autoExamTime || '',
 max: activeSubject.autoExamMax !== null && activeSubject.autoExamMax !== undefined && activeSubject.autoExamMax !== '' ? activeSubject.autoExamMax : 100,
 achieved: activeSubject.autoExamScore !== null && activeSubject.autoExamScore !== undefined ? activeSubject.autoExamScore : '',
 bonusPoints: activeSubject.autoExamBonusPoints ?? ''
 })}
 title="Vizsgapontszám és időpont szerkesztése"
 className={`p-2 sm:p-1.5 rounded-lg border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
 : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-600'
 }`}
 >
 <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
 </button>
 </div>
 </div>

 {st.autoExamHistory.length > 0 && (
 <div className="space-y-2 pt-1">
 {st.autoExamHistory.map((prevAttempt, idx) => {
 const attemptNum = prevAttempt.attemptNumber || (st.autoExamHistory.length - idx);
 const prevPct = formatPct(prevAttempt.achieved, prevAttempt.max || 100);
 return (
 <div
 key={prevAttempt.id || `prev_auto_exam_${idx}`}
 className={`flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl border ${
 darkMode
 ? 'bg-rose-950/35 border-rose-500/55'
 : 'bg-rose-50/85 border-rose-300'
 }`}
 >
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <p className={`text-xs sm:text-sm font-bold ${darkMode ? 'text-rose-200' : 'text-rose-900'}`}>
 {prevAttempt.title || `${attemptNum}. vizsga`}
 </p>
 <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
 darkMode ? 'bg-rose-500/25 text-rose-200 border-rose-500/50' : 'bg-rose-100 text-rose-800 border-rose-300'
 }`}>
 Korábbi sikertelen vizsga (újraírva)
 </span>
 </div>
 {(prevAttempt.date || prevAttempt.time) && (
 <p className={`text-[11px] mt-0.5 flex items-center gap-1 ${darkMode ? 'text-rose-300/80' : 'text-rose-700/80'}`}>
 {prevAttempt.date || ''}{prevAttempt.date && prevAttempt.time ? ' • ' : ''}{prevAttempt.time || ''}
 </p>
 )}
 </div>

 <div className="flex items-center gap-2 ml-auto">
 <span className={`min-w-[3.5rem] px-2.5 text-center text-xs font-extrabold py-1 rounded-lg border ${
 darkMode ? 'bg-rose-500/25 text-rose-200 border-rose-500/50' : 'bg-rose-100 text-rose-800 border-rose-300'
 }`}>
 {prevPct !== null ? `${formatHu(prevPct)}%` : '—'}
 </span>
 </div>
 </div>
 );
 })}
 </div>
 )}

 {st.autoExamAttemptCount >= 3 && st.hasAutoExamScore && st.osszElert < 59.5 && (
 <p className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
 darkMode ? 'bg-rose-950/40 border-rose-500/45 text-rose-300' : 'bg-rose-50 border-rose-300 text-rose-800'
 }`}>
 Elérted a BGE vizsgaszabályzat szerinti maximum 3 vizsgalehetőséget ebben a félévben, így ez a vizsga már nem írható újra.
 </p>
 )}
 </div>
 )}

 <div>
 <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
 <div className={`flex items-center gap-2 flex-wrap ${(st.needsAutoExam || st.autoFailedByNoSignature) ? 'opacity-50' : ''}`}>
 <h3 className={`font-bold text-sm sm:text-base ${textStrong}`}>
 {st.isIntensiveCourse ? 'Gyakorlati vizsga' : 'ZH-k (Zárthelyi dolgozatok)'}
 </h3>
 <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
 darkMode ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30' : 'bg-amber-100 text-amber-900 border border-amber-300'
 }`}>
 {formatHu(st.zhElert)}{st.zhMax > 0 ? ` / ${formatHu(st.zhMax)} p` : ' p'}
 {zhSummaryPct !== null && ` (${formatHu(zhSummaryPct)}%)`}
 </span>
 {st.megajanlottMinZH > 0 && (
 <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
 st.megajanlottZHOk
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
 : 'bg-emerald-50 text-emerald-800 border-emerald-300'
 : darkMode
 ? 'bg-slate-800/90 text-slate-300 border-slate-700'
 : 'bg-slate-100 text-slate-700 border-slate-300'
 }`}>
 {st.megajanlottZHOk
 ? `ZH min. (${formatHu(st.megajanlottMinZH)} p) megvan`
 : `ZH min.-hoz (${formatHu(st.megajanlottMinZH)} p) még ${formatHu(st.megajanlottZHHianyzik)} p kell${st.pendingJokerTargetScoreForZhMin !== null ? ` • ${st.pendingJokerZhTitle}: min. ${formatHu(st.pendingJokerTargetScoreForZhMin)} p` : ''}`}
 </span>
 )}
 </div>
 <div className="flex items-center gap-1.5 flex-wrap shrink-0">
 {renderCollectorSortMenu('ZH', st.isIntensiveCourse ? 'Gyakorlati vizsga' : 'ZH-k (Zárthelyi dolgozatok)', zhItems)}
 <button
 onClick={() => openItemEditorModal({
 category: 'ZH',
 bucketId: '',
 title: st.isIntensiveCourse ? 'Gyakorlati vizsga' : getNextZhTitle(activeSubject.assessments),
 date: '',
 time: '',
 max: st.isIntensiveCourse ? 100 : '',
 achieved: '',
 bonusPoints: ''
 })}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer shrink-0 ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-amber-400' : 'bg-slate-900 hover:bg-slate-800 text-white'
 }`}
 >
 <Plus className="w-3.5 h-3.5" /> {st.isIntensiveCourse ? 'Gyakorlati vizsga hozzáadása' : 'ZH hozzáadása'}
 </button>
 </div>
 </div>

 {(() => {
  const zhProposal = detectAssessmentSeriesProposal(zhItems, 'ZH');
  if (!zhProposal) return null;
  return (
   <div className="mb-2.5">
    {renderAutoFillPromptBanner({
     promptKey: `zh_${activeSubject.id}`,
     signature: zhProposal.signature,
     title: 'Alkalmazhatja az automatikus kitöltést a ZH-knál?',
     subtitle: `Felismert minta (${zhProposal.patternSummary}) alapján ${zhProposal.affectedCount} további ZH sor kitölthető.`,
     sampleText: zhProposal.previewParts.join(' • '),
     accent: 'amber',
     onAccept: () => handleApplyDetectedAssessmentAutoFill('ZH-k', zhProposal)
    })}
   </div>
  );
 })()}

 {(() => {
 const hasMissingZhMax = !st.isIntensiveCourse && zhItems.some(zh => (
 zh.max === null || zh.max === undefined || String(zh.max).trim() === '' || isNaN(Number(zh.max))
 ));
 if (!hasMissingZhMax) return null;
 return (
 <div
 role="alert"
 className={`mb-2.5 px-3.5 py-2.5 rounded-xl border flex items-start gap-2.5 text-xs ${
 darkMode
 ? 'bg-rose-950/45 border-rose-500/60 text-rose-200'
 : 'bg-rose-50 border-rose-300 text-rose-900'
 }`}
 >
 <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${darkMode ? 'text-rose-400' : 'text-rose-600'}`} />
 <p className="font-semibold leading-relaxed">
 Ki kell tölteni a ZH-k max pontszámát! Ez a <strong className={darkMode ? 'text-white' : 'text-rose-950'}>CoSpace</strong>-ben a tárgy <strong className={darkMode ? 'text-white' : 'text-rose-950'}>előadás színterében</strong> a <strong className={darkMode ? 'text-white' : 'text-rose-950'}>Tantárgyleírás</strong> Excel fájl <strong className={darkMode ? 'text-white' : 'text-rose-950'}>Tárgyteljesítési feltételek</strong> munkalapján érhető el.
 </p>
 </div>
 );
 })()}

 {zhItems.length === 0 ? (
 <p className={`text-xs italic ${textMuted}`}>{st.isIntensiveCourse ? 'Még nincs rögzített gyakorlati vizsga.' : 'Még nincs rögzített ZH.'}</p>
 ) : (
 <div className="space-y-2.5">
 {zhItems.map(item => renderItemRow(item, null))}
 </div>
 )}
 </div>

 {st.isIntensiveCourse && (() => {
 const currentManual = getEffectiveManualGrade(activeSubject);
 const handlePickIntensiveGrade = async (gradeStr) => {
 if (isSim) {
 setSimManualGrades((prev) => ({ ...prev, [activeSubject.id]: gradeStr }));
 showToast(gradeStr ? `Szimulált jegy beállítva: ${gradeStr === '1' ? 'X (Nem teljesítve)' : gradeStr}` : 'Szimulált jegy törölve (pontszám alapján számol).');
 return;
 }
 if (!user) return;
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 manualGrade: gradeStr,
 isFailed: gradeStr === '1'
 });
 showToast(
 gradeStr === '1'
 ? 'Megjelölve: Tárgy nem lett teljesítve (X)'
 : gradeStr
 ? `Végleges jegy beállítva: ${gradeStr}`
 : 'Kézi jegy törölve — ismét a pontszám alapján értékel.'
 );
 };
 const gradeButtons = [
 { val: '1', label: 'X', activeCls: 'bg-rose-600 text-white border-rose-600 shadow-sm', idleCls: darkMode ? 'bg-rose-950/35 hover:bg-rose-900/50 text-rose-300 border-rose-500/40' : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200' },
 { val: '2', label: '2', activeCls: 'bg-orange-500 text-white border-orange-500 shadow-sm', idleCls: darkMode ? 'bg-orange-950/35 hover:bg-orange-900/50 text-orange-300 border-orange-500/40' : 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-200' },
 { val: '3', label: '3', activeCls: 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm', idleCls: darkMode ? 'bg-amber-950/35 hover:bg-amber-900/50 text-amber-300 border-amber-500/40' : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200' },
 { val: '4', label: '4', activeCls: 'bg-lime-500 text-slate-950 border-lime-500 shadow-sm', idleCls: darkMode ? 'bg-lime-950/35 hover:bg-lime-900/50 text-lime-300 border-lime-500/40' : 'bg-lime-50 hover:bg-lime-100 text-lime-700 border-lime-200' },
 { val: '5', label: '5', activeCls: 'bg-emerald-600 text-white border-emerald-600 shadow-sm', idleCls: darkMode ? 'bg-emerald-950/35 hover:bg-emerald-900/50 text-emerald-300 border-emerald-500/40' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200' }
 ];
 return (
 <div className={`p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
 Végleges jegy kiválasztása
 </p>
 <p className={`text-[11px] ${textMuted}`}>
 {currentManual
 ? 'Jelenleg a kiválasztott jegy alapján értékel (ha pontot írsz a vizsgához, átvált pont alapúra).'
 : 'Ha a pontszám helyett közvetlenül jegyet kaptál, koppints rá:'}
 </p>
 </div>
 {currentManual && (
 <button
 type="button"
 onClick={() => handlePickIntensiveGrade('')}
 className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 <RotateCcw className="w-3 h-3" />
 <span>Pont alapján</span>
 </button>
 )}
 </div>
 <div className="grid grid-cols-5 gap-2">
 {gradeButtons.map((gb) => {
 const isSel = String(currentManual) === gb.val;
 return (
 <button
 key={gb.val}
 type="button"
 onClick={() => handlePickIntensiveGrade(isSel ? '' : gb.val)}
 className={`py-2.5 rounded-xl text-sm font-black border-2 transition cursor-pointer ${
 isSel ? gb.activeCls : gb.idleCls
 }`}
 >
 {gb.label}
 </button>
 );
 })}
 </div>
 </div>
 );
 })()}

 {!st.isIntensiveCourse && (
 <>
 <div>
 <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
 <div className={(st.needsAutoExam || st.autoFailedByNoSignature) ? 'opacity-50' : ''}>
 <div className="flex items-center gap-2 flex-wrap">
 <h3 className={`font-bold text-sm sm:text-base ${textStrong}`}>Pluszpontok</h3>
 <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
 darkMode ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
 }`}>
 +{formatHu(st.pluszElert)} / {BONUS_POINTS_CAP} p
 {pluszSummaryPct !== null && ` (${formatHu(pluszSummaryPct)}%)`}
 </span>
 {st.rawPluszElert > BONUS_POINTS_CAP && (
 <span className="text-[11px] font-semibold text-amber-500">
 (Nyers: +{formatHu(st.rawPluszElert)} p)
 </span>
 )}
 </div>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Ebben a kategóriában maximum <strong>{BONUS_POINTS_CAP} pont</strong> számítható be az összpontszámba.
 </p>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap shrink-0">
 {renderCollectorSortMenu('Pluszpont', 'Pluszpontok', st.pluszProcessed.map(p => p.item))}
 <button
 onClick={() => openItemEditorModal({ category: 'Pluszpont', bucketId: '', title: '', date: '', time: '', max: '', achieved: '' })}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer shrink-0 ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-emerald-400' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
 }`}
 >
 <Plus className="w-3.5 h-3.5" /> Pluszpont hozzáadása
 </button>
 </div>
 </div>

 {(() => {
  const pluszRawItems = st.pluszProcessed.map(p => p.item);
  const pluszProposal = detectAssessmentSeriesProposal(pluszRawItems, 'Pluszpont');
  if (!pluszProposal) return null;
  return (
   <div className="mb-2.5">
    {renderAutoFillPromptBanner({
     promptKey: `plusz_${activeSubject.id}`,
     signature: pluszProposal.signature,
     title: 'Alkalmazhatja az automatikus kitöltést a pluszpontoknál?',
     subtitle: `Felismert minta (${pluszProposal.patternSummary}) alapján ${pluszProposal.affectedCount} további pluszpont sor kitölthető.`,
     sampleText: pluszProposal.previewParts.join(' • '),
     accent: 'emerald',
     onAccept: () => handleApplyDetectedAssessmentAutoFill('Pluszpontok', pluszProposal)
    })}
   </div>
  );
 })()}

 {st.pluszProcessed.length === 0 ? (
 <p className={`text-xs italic ${textMuted}`}>Még nincs rögzített pluszpont.</p>
 ) : (
 <div className="space-y-2.5">
 {st.pluszProcessed.map(({ item, capMeta }) => renderItemRow(item, capMeta))}
 </div>
 )}
 </div>

 <div className="space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className={(st.needsAutoExam || st.autoFailedByNoSignature) ? 'opacity-50' : ''}>
 <div className="flex items-center gap-2 flex-wrap">
 <h3 className={`font-bold text-sm sm:text-base ${textStrong}`}>Egyéb számonkérések / Gyűjtők</h3>
 <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
 darkMode ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30' : 'bg-sky-100 text-sky-800 border border-sky-300'
 }`}>
 +{formatHu(st.egyebElert)}{st.egyebMax > 0 ? ` / ${formatHu(st.egyebMax)} p` : ' p'}
 {egyebSummaryPct !== null && ` (${formatHu(egyebSummaryPct)}%)`}
 </span>
 </div>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Hozz létre saját pontgyűjtőket (pl. Órai munka, Beadandó) opcionális ponthatárral.
 </p>
 </div>
 <button
 onClick={() => setBucketModal({ title: '', maxPoints: '' })}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer shrink-0 ${
 darkMode ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30 hover:bg-sky-500/30' : 'bg-sky-600 hover:bg-sky-500 text-white'
 }`}
 >
 <FolderPlus className="w-3.5 h-3.5" /> Új gyűjtő létrehozása
 </button>
 </div>

 {customBuckets.length === 0 && st.unassignedEgyebEval.processed.length === 0 && (
 <p className={`text-xs italic ${textMuted}`}>
 Még nincs létrehozott egyéb gyűjtő. Kattints az „Új gyűjtő létrehozása” gombra!
 </p>
 )}

 {customBuckets.map(bucket => {
 const bStats = st.bucketStatsMap[bucket.id] || { processed: [], countedElert: 0, rawElert: 0, effectiveMax: 0 };
 const bPct = bStats.effectiveMax > 0 ? formatPct(bStats.countedElert, bStats.effectiveMax) : null;
 const hasBucketCap = bucket.maxPoints !== null && bucket.maxPoints !== undefined && bucket.maxPoints !== '' && Number(bucket.maxPoints) > 0;

 return (
 <div
 key={bucket.id}
 className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-opacity ${bgSubCard} ${
 (st.needsAutoExam || st.autoFailedByNoSignature) ? 'opacity-50' : ''
 }`}
 >
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <h4 className={`font-bold text-sm ${textStrong}`}>{bucket.title}</h4>
 <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
 darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-800'
 }`}>
 {formatHu(bStats.countedElert)}{hasBucketCap ? ` / ${formatHu(bucket.maxPoints)} p` : ' p'}
 {bPct !== null && ` (${formatHu(bPct)}%)`}
 </span>
 {hasBucketCap && bStats.rawElert > Number(bucket.maxPoints) && (
 <span className="text-[11px] font-semibold text-amber-500">
 (Nyers: {formatHu(bStats.rawElert)} p)
 </span>
 )}
 </div>
 </div>

 <div className="flex items-center gap-1.5 flex-wrap">
 {renderCollectorSortMenu(`bucket_${bucket.id}`, bucket.title, bStats.processed.map(p => p.item))}
 <button
 onClick={() => openItemEditorModal({ category: 'Egyeb', bucketId: bucket.id, title: '', date: '', time: '', max: '', achieved: '' })}
 className={`px-2.5 py-1.5 sm:py-1 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-sky-400' : 'bg-slate-900 hover:bg-slate-800 text-white'
 }`}
 >
 <Plus className="w-3 h-3" /> Tétel hozzáadása
 </button>
 <button
 data-no-glass="true"
 onClick={() => setBucketModal({ id: bucket.id, title: bucket.title, maxPoints: bucket.maxPoints ?? '' })}
 title="Gyűjtő szerkesztése"
 className="p-2 sm:p-1.5 text-slate-400 hover:text-amber-500 cursor-pointer"
 >
 <Pencil className="w-3.5 h-3.5" />
 </button>
 <button
 data-no-glass="true"
 onClick={() => handleDeleteBucket(bucket.id)}
 title="Gyűjtő törlése"
 className="p-2 sm:p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>

 {(() => {
  const bucketRawItems = bStats.processed.map(p => p.item);
  const bucketProposal = detectAssessmentSeriesProposal(bucketRawItems, bucket.title);
  if (!bucketProposal) return null;
  return (
   <div>
    {renderAutoFillPromptBanner({
     promptKey: `bucket_${activeSubject.id}_${bucket.id}`,
     signature: bucketProposal.signature,
     title: `Alkalmazhatja az automatikus kitöltést („${bucket.title}”)?`,
     subtitle: `Felismert minta (${bucketProposal.patternSummary}) alapján ${bucketProposal.affectedCount} további tétel kitölthető.`,
     sampleText: bucketProposal.previewParts.join(' • '),
     accent: 'sky',
     onAccept: () => handleApplyDetectedAssessmentAutoFill(bucket.title, bucketProposal)
    })}
   </div>
  );
 })()}

 {bStats.processed.length === 0 ? (
 <p className={`text-xs italic ${textMuted}`}>Még nincs tétel ebben a gyűjtőben.</p>
 ) : (
 <div className="space-y-2.5">
 {bStats.processed.map(({ item, capMeta }) => renderItemRow(item, capMeta))}
 </div>
 )}
 </div>
 );
 })}

 {st.unassignedEgyebEval.processed.length > 0 && (() => {
 const unassignedPct = st.unassignedEgyebEval.effectiveMax > 0
 ? formatPct(st.unassignedEgyebEval.countedElert, st.unassignedEgyebEval.effectiveMax)
 : null;
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-opacity ${bgSubCard} ${
 (st.needsAutoExam || st.autoFailedByNoSignature) ? 'opacity-50' : ''
 }`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2 flex-wrap">
 <h4 className={`font-bold text-sm ${textStrong}`}>Besorolatlan egyéb tételek</h4>
 <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${
 darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-800'
 }`}>
 {formatHu(st.unassignedEgyebEval.countedElert)}{st.unassignedEgyebEval.effectiveMax > 0 ? ` / ${formatHu(st.unassignedEgyebEval.effectiveMax)} p` : ' p'}
 {unassignedPct !== null && ` (${formatHu(unassignedPct)}%)`}
 </span>
 </div>
 {renderCollectorSortMenu('unassigned', 'Besorolatlan egyéb tételek', st.unassignedEgyebEval.processed.map(p => p.item))}
 </div>
 {(() => {
  const unassignedRawItems = st.unassignedEgyebEval.processed.map(p => p.item);
  const unassignedProposal = detectAssessmentSeriesProposal(unassignedRawItems, 'Tétel');
  if (!unassignedProposal) return null;
  return (
   <div>
    {renderAutoFillPromptBanner({
     promptKey: `unassigned_${activeSubject.id}`,
     signature: unassignedProposal.signature,
     title: 'Alkalmazhatja az automatikus kitöltést a tételeknél?',
     subtitle: `Felismert minta (${unassignedProposal.patternSummary}) alapján ${unassignedProposal.affectedCount} további tétel kitölthető.`,
     sampleText: unassignedProposal.previewParts.join(' • '),
     accent: 'sky',
     onAccept: () => handleApplyDetectedAssessmentAutoFill('Egyéb tételek', unassignedProposal)
    })}
   </div>
  );
 })()}

 <div className="space-y-2.5">
 {st.unassignedEgyebEval.processed.map(({ item, capMeta }) => renderItemRow(item, capMeta))}
 </div>
 </div>
 );
 })()}
 </div>
 </>
 )}
 </>
 ) : (
 <div className="space-y-4">
 {st.hasLectures && (
 /* KÜLÖN FELÜLET VÁLASZTÓ: GYAKORLATOK vs. ELŐADÁSOK */
 <div className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${
 darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-100 border-slate-200'
 }`}>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setAttendanceSubTab('practice')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
 attendanceSubTab === 'practice'
 ? 'bg-amber-400 text-slate-950 shadow-sm'
 : darkMode
 ? 'text-slate-300 hover:text-white hover:bg-slate-700/60'
 : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
 }`}
 >
 <span>Gyakorlatok</span>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 attendanceSubTab === 'practice'
 ? 'bg-slate-950/15 text-slate-950'
 : darkMode ? 'bg-slate-700 text-slate-200' : 'bg-white text-slate-700'
 }`}>
 {st.presentCount}/{st.totalClasses}
 </span>
 </button>

 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setAttendanceSubTab('lecture')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
 attendanceSubTab === 'lecture'
 ? 'bg-sky-500 text-white shadow-sm'
 : darkMode
 ? 'text-slate-300 hover:text-white hover:bg-slate-700/60'
 : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
 }`}
 >
 <span>Előadások</span>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 attendanceSubTab === 'lecture'
 ? 'bg-white/20 text-white'
 : darkMode ? 'bg-slate-700 text-sky-300' : 'bg-white text-sky-700'
 }`}>
 {st.lecturePresentCount}/{st.totalLectures}
 </span>
 </button>
 </div>
 )}

 {(!st.hasLectures || attendanceSubTab === 'practice') ? (
 <>
 <div className={`p-4 rounded-xl border space-y-3 ${bgSubCard}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-sm font-bold ${textStrong}`}>
 Gyakorlati jelenlét: {st.presentCount} / {st.totalClasses} alkalom
 </p>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Aláírás minimum: <strong>{st.minAttAlairas} jelenlét</strong> (max. {Math.max(0, st.totalClasses - st.minAttAlairas)} hiányzás)
 {st.minAttMegajanlott > 0 && (
 <> • Megajánlott minimum: <strong>{st.minAttMegajanlott} jelenlét</strong></>
 )}
 </p>
 </div>
 {st.totalClasses > 0 && (
 <span className={`px-3 py-1 rounded-full text-xs font-bold ${
 !st.attendanceAlairasPossible
 ? 'bg-rose-500/20 text-rose-400'
 : st.presentCount >= st.minAttAlairas
 ? 'bg-emerald-500/20 text-emerald-500'
 : 'bg-amber-400/20 text-amber-500'
 }`}>
 {!st.attendanceAlairasPossible
 ? 'Túl sok hiányzás (aláírás veszélyben)'
 : st.presentCount >= st.minAttAlairas
 ? 'Jelenléti minimum teljesítve'
 : `Még ${st.minAttAlairas - st.presentCount} jelenlét kell`}
 </span>
 )}
 </div>

 {st.totalClasses > 0 && (() => {
 const neededAlairas = Math.max(0, st.minAttAlairas - st.presentCount);
 const neededMegajanlott = Math.max(0, st.minAttMegajanlott - st.presentCount);
 const unrecordedCount = Math.max(0, st.totalClasses - st.presentCount - st.absentCount);
 const maxPossiblePresent = st.presentCount + unrecordedCount;
 const alairasReachable = maxPossiblePresent >= st.minAttAlairas;
 const megajanlottReachable = maxPossiblePresent >= st.minAttMegajanlott;

 const grayCardClass = darkMode
 ? 'bg-slate-800/90 border-slate-700/90'
 : 'bg-slate-100/90 border-slate-200';

 return (
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Jelen voltam
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {st.presentCount} <span className={`text-xs font-normal ${textMuted}`}>alkalom</span>
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Hátralévő óra: {unrecordedCount}
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Hiányoztam
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {st.absentCount} <span className={`text-xs font-normal ${textMuted}`}>alkalom</span>
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Max. aláíráshoz: {Math.max(0, st.totalClasses - st.minAttAlairas)}
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Aláíráshoz kell
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${
 neededAlairas === 0
 ? 'text-emerald-500'
 : !alairasReachable
 ? 'text-rose-500'
 : textStrong
 }`}>
 {neededAlairas === 0
 ? 'Megvan'
 : !alairasReachable
 ? 'Nem elérhető'
 : `${neededAlairas} jelenlét`}
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Min. {st.minAttAlairas} / {st.totalClasses} alkalom
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Megajánlotthoz kell
 </p>
 {st.minAttMegajanlott > 0 ? (
 <>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${
 neededMegajanlott === 0
 ? 'text-emerald-500'
 : !megajanlottReachable
 ? 'text-rose-500'
 : textStrong
 }`}>
 {neededMegajanlott === 0
 ? 'Megvan'
 : !megajanlottReachable
 ? 'Nem elérhető'
 : `${neededMegajanlott} jelenlét`}
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Min. {st.minAttMegajanlott} / {st.totalClasses} alkalom
 </p>
 </>
 ) : (
 <>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textMuted}`}>—</p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>Nincs külön limit</p>
 </>
 )}
 </div>
 </div>
 );
 })()}
 </div>

 {st.totalClasses === 0 ? (
 <p className={`text-sm text-center py-6 ${textMuted}`}>
 Ehhez a tantárgyhoz nincs beállítva kötelező gyakorlati óraszám. A „Beállítások” gombra kattintva adhatod meg az alkalmak számát.
 </p>
 ) : (
 <div className="space-y-2.5">
 {(() => {
  const pracProposal = detectAttendanceSeriesProposal(sessions);
  if (pracProposal) {
   const sampleStr = pracProposal.sampleRows
    .map(r => `${r.index}. alk.: ${r.date}${r.time ? ` (${r.time})` : ''}`)
    .join(' • ');
   return renderAutoFillPromptBanner({
    promptKey: `att_prac_${activeSubject.id}`,
    signature: pracProposal.signature,
    title: 'Alkalmazhatja az automatikus kitöltést a gyakorlatoknál?',
    subtitle: `Felismert ${pracProposal.stepDays} napos lépésköz alapján ${pracProposal.autoFilledCount} üres gyakorlati sor kitölthető.`,
    sampleText: sampleStr,
    accent: 'amber',
    onAccept: () => handleApplyDetectedAttendanceAutoFill('practice', pracProposal)
   });
  }
  if (sessions.length >= 3) {
   return (
    <div className={`px-3 py-2 rounded-xl border text-[11px] flex items-center gap-2 ${
     darkMode
      ? 'bg-amber-400/10 border-amber-400/30 text-amber-200/90'
      : 'bg-amber-50/90 border-amber-300/80 text-amber-950'
    }`}>
     <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
     <span>
      <strong>Tipp (Excel-szerű kitöltés):</strong> Írd be két gyakorlat dátumát (és opcionálisan időpontját), és megjelenik az automatikus sorozatkitöltés gomb!
     </span>
    </div>
   );
  }
  return null;
 })()}
 {sessions.map((sess, idx) => (
 <div
 key={sess.id || idx}
 data-assessment-row-id={`att_prac_${activeSubject.id}_${idx}`}
 className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 rounded-xl border ${
 sess.status === 'present'
 ? darkMode ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-emerald-200 bg-emerald-50/70'
 : sess.status === 'absent'
 ? darkMode ? 'border-rose-500/40 bg-rose-500/10' : 'border-rose-200 bg-rose-50/70'
 : bgCard
 }`}
 >
 <div className="flex items-center gap-2 min-w-0 flex-wrap sm:flex-nowrap">
 <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
 }`}>
 {idx + 1}.
 </span>
 <AttendanceDateInput
 value={sess.date || ''}
 onCommit={(nextDate) => handleUpdateSession(idx, { date: nextDate })}
 darkMode={darkMode}
 inputStyle={inputStyle}
 />
 <AttendanceTimeInput
 value={sess.time || ''}
 onCommit={(nextTime) => handleUpdateSession(idx, { time: nextTime })}
 darkMode={darkMode}
 inputStyle={inputStyle}
 />
  <span className={`text-xs font-bold select-none ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>–</span>
  <AttendanceTimeInput
  value={sess.endTime || (sess.time ? deriveDefaultSessionEndTime(sess.time) : '')}
  onCommit={(nextEndTime) => handleUpdateSession(idx, { endTime: nextEndTime })}
  darkMode={darkMode}
  inputStyle={inputStyle}
  />
 </div>

 <div className="flex items-center gap-2 w-full sm:w-auto">
 <button
 type="button"
 onClick={() =>
 handleUpdateSession(idx, {
 status: sess.status === 'present' ? null : 'present'
 })
 }
 className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
 sess.status === 'present'
 ? 'bg-emerald-500 text-white shadow-sm'
 : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
 }`}
 >
 <Check className="w-3.5 h-3.5" /> Jelen
 </button>
 <button
 type="button"
 onClick={() =>
 handleUpdateSession(idx, {
 status: sess.status === 'absent' ? null : 'absent'
 })
 }
 className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
 sess.status === 'absent'
 ? 'bg-rose-500 text-white shadow-sm'
 : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
 }`}
 >
 <X className="w-3.5 h-3.5" /> Hiányzás
 </button>
 </div>
 </div>
 ))}
 </div>
 )}
 </>
 ) : (
 <>
 {/* ELŐADÁSOK JELENLÉTI FELÜLETE (NINCS KÖTELEZŐ MINIMUM) */}
 <div className={`p-4 rounded-xl border space-y-3 ${bgSubCard}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-sm font-bold ${textStrong}`}>
 Előadás jelenlét: {st.lecturePresentCount} / {st.totalLectures} alkalom
 </p>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Az előadásokon való részvételnek <strong>nincs kötelező minimuma</strong> (nem befolyásolja az aláírást).
 </p>
 </div>
 <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/20 text-sky-400 border border-sky-500/35">
 Nincs kötelező minimum
 </span>
 </div>

 {st.totalLectures > 0 && (() => {
 const unrecordedLectures = Math.max(0, st.totalLectures - st.lecturePresentCount - st.lectureAbsentCount);
 const lectureRatePct = Math.round((st.lecturePresentCount / st.totalLectures) * 100);
 const grayCardClass = darkMode
 ? 'bg-slate-800/90 border-slate-700/90'
 : 'bg-slate-100/90 border-slate-200';

 return (
 <div className="grid grid-cols-3 gap-2">
 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Jelen voltam
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {st.lecturePresentCount} <span className={`text-xs font-normal ${textMuted}`}>alkalom</span>
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Hátralévő: {unrecordedLectures}
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Hiányoztam
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {st.lectureAbsentCount} <span className={`text-xs font-normal ${textMuted}`}>alkalom</span>
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Nincs hiányzási limit
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border text-center ${grayCardClass}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
 Részvételi arány
 </p>
 <p className="text-base sm:text-lg font-extrabold mt-0.5 text-sky-500">
 {lectureRatePct}%
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 {st.lecturePresentCount} / {st.totalLectures} előadás
 </p>
 </div>
 </div>
 );
 })()}
 </div>

 {st.totalLectures === 0 ? (
 <div className={`p-5 rounded-xl border text-center space-y-2 ${bgSubCard}`}>
 <p className={`text-sm font-semibold ${textStrong}`}>
 Ehhez a tantárgyhoz még nincs megadva előadás alkalomszám.
 </p>
 <p className={`text-xs ${textMuted}`}>
 A felső sávban található <strong>„Beállítások”</strong> gombra kattintva adhatod meg a gyakorlatok / előadások számát (pl. 6 vagy 12 alkalom).
 </p>
 </div>
 ) : (
 <div className="space-y-2.5">
 {(() => {
  const lecProposal = detectAttendanceSeriesProposal(lectureSessions);
  if (lecProposal) {
   const sampleStr = lecProposal.sampleRows
    .map(r => `${r.index}. ea.: ${r.date}${r.time ? ` (${r.time})` : ''}`)
    .join(' • ');
   return renderAutoFillPromptBanner({
    promptKey: `att_lec_${activeSubject.id}`,
    signature: lecProposal.signature,
    title: 'Alkalmazhatja az automatikus kitöltést az előadásoknál?',
    subtitle: `Felismert ${lecProposal.stepDays} napos lépésköz alapján ${lecProposal.autoFilledCount} üres előadás sor kitölthető.`,
    sampleText: sampleStr,
    accent: 'sky',
    onAccept: () => handleApplyDetectedAttendanceAutoFill('lecture', lecProposal)
   });
  }
  if (lectureSessions.length >= 3) {
   return (
    <div className={`px-3 py-2 rounded-xl border text-[11px] flex items-center gap-2 ${
     darkMode
      ? 'bg-sky-500/10 border-sky-500/30 text-sky-200/90'
      : 'bg-sky-50/90 border-sky-300/80 text-sky-950'
    }`}>
     <Sparkles className="w-3.5 h-3.5 text-sky-500 shrink-0" />
     <span>
      <strong>Tipp (Excel-szerű kitöltés):</strong> Írd be két előadás dátumát (és opcionálisan időpontját), és megjelenik az automatikus sorozatkitöltés gomb!
     </span>
    </div>
   );
  }
  return null;
 })()}
 {lectureSessions.map((sess, idx) => (
 <div
 key={sess.id || idx}
 data-assessment-row-id={`att_lec_${activeSubject.id}_${idx}`}
 className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 rounded-xl border ${
 sess.status === 'present'
 ? darkMode ? 'border-sky-500/40 bg-sky-500/10' : 'border-sky-200 bg-sky-50/70'
 : sess.status === 'absent'
 ? darkMode ? 'border-rose-500/40 bg-rose-500/10' : 'border-rose-200 bg-rose-50/70'
 : bgCard
 }`}
 >
 <div className="flex items-center gap-2 min-w-0 flex-wrap sm:flex-nowrap">
 <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
 darkMode ? 'bg-slate-800 text-sky-300' : 'bg-sky-50 text-sky-700'
 }`}>
 {idx + 1}.
 </span>
 <AttendanceDateInput
 value={sess.date || ''}
 onCommit={(nextDate) => handleUpdateLectureSession(idx, { date: nextDate })}
 darkMode={darkMode}
 inputStyle={inputStyle}
 />
 <AttendanceTimeInput
 value={sess.time || ''}
 onCommit={(nextTime) => handleUpdateLectureSession(idx, { time: nextTime })}
 darkMode={darkMode}
 inputStyle={inputStyle}
 />
  <span className={`text-xs font-bold select-none ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>–</span>
  <AttendanceTimeInput
  value={sess.endTime || (sess.time ? deriveDefaultSessionEndTime(sess.time) : '')}
  onCommit={(nextEndTime) => handleUpdateLectureSession(idx, { endTime: nextEndTime })}
  darkMode={darkMode}
  inputStyle={inputStyle}
  />
 </div>

 <div className="flex items-center gap-2 w-full sm:w-auto">
 <button
 type="button"
 onClick={() =>
 handleUpdateLectureSession(idx, {
 status: sess.status === 'present' ? null : 'present'
 })
 }
 className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
 sess.status === 'present'
 ? 'bg-sky-500 text-white shadow-sm'
 : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
 }`}
 >
 <Check className="w-3.5 h-3.5" /> Jelen
 </button>
 <button
 type="button"
 onClick={() =>
 handleUpdateLectureSession(idx, {
 status: sess.status === 'absent' ? null : 'absent'
 })
 }
 className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
 sess.status === 'absent'
 ? 'bg-rose-500 text-white shadow-sm'
 : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
 }`}
 >
 <X className="w-3.5 h-3.5" /> Hiányzás
 </button>
 </div>
 </div>
 ))}
 </div>
 )}
 </>
 )}
 </div>
 )}

 <div className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
 darkMode ? 'border-slate-800' : 'border-slate-200'
 }`}>
 <div className="text-xs">
 {activeSubject.isFailed ? (
 <span className="text-rose-500 font-bold">
 Ez a tárgy jelenleg „Tárgy nem lett teljesítve” állapotban van (nem számít az átlagba).
 </span>
 ) : st.autoFailedByNoSignature ? (
 <span className="text-rose-500 font-bold">
 Aláírás hiánya miatt automatikusan „Tárgy nem lett teljesítve” állapotban van (nem számít az átlagba).
 </span>
 ) : (
 <span className={textMuted}>
 Nem sikerült a tárgy vagy az aláírás? Jelöld meg nem teljesítettként:
 </span>
 )}
 </div>
 <button
 type="button"
 onClick={() => handleToggleSubjectFailed(activeSubject)}
 className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0 ${
 activeSubject.isFailed
 ? darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
 : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-600 shadow-sm'
 }`}
 >
 {activeSubject.isFailed ? 'Állapot visszavonása' : 'Tárgy nem lett teljesítve'}
 </button>
 </div>
 
 </div>
 </div>

 {appFooter}
 </main>
 </div>
 );
 };


 const renderMenuPage = () => (
 <div>
 <header className={`bge-dashboard-header sticky top-0 z-30 shadow-md border-b backdrop-blur-2xl transition-colors duration-200 ${
 darkMode
 ? 'bg-slate-900/48 text-white border-white/15'
 : 'bg-white/44 text-slate-900 border-white/75'
 }`}>
 <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
 <button
 type="button"
 data-no-glass="true"
 onClick={() => navigateWithSlide('home')}
 className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group min-w-0 bg-transparent border-0 shadow-none"
 >
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-9 sm:h-11 w-auto object-contain shrink-0"
 />
 <div className="min-w-0">
 <h1 className={`font-bold text-sm sm:text-lg leading-tight transition whitespace-normal break-words ${
 darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
 }`}>
 Menü és beállítások
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold whitespace-normal break-words sm:max-w-xs ${
 darkMode ? 'text-slate-300' : 'text-slate-600'
 }`}>
 Profil, megjelenés és eszközök
 </p>
 </div>
 </button>

 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
 {renderTopFeedbackButton(darkMode)}
 {renderNoticeboardBellButton(darkMode)}
 </div>
 </div>

 {isAdmin && isMaintenanceMode && (
 <div className="bg-amber-400 text-slate-950 text-xs font-bold px-3 sm:px-4 py-2 text-center flex flex-wrap items-center justify-center gap-2 shadow-sm">
 <Wrench className="w-4 h-4 shrink-0" />
 <span>
 <strong>Maintenance mód AKTÍV:</strong> Jelenleg csak te (admin) éred el az alkalmazást.
 </span>
 <button
 type="button"
 disabled={isTogglingMaintenance}
 onClick={handleToggleMaintenanceMode}
 className="px-2.5 py-1 rounded-lg bg-slate-950 text-amber-400 hover:bg-slate-800 text-[11px] font-extrabold transition cursor-pointer"
 >
 Kikapcsolás most
 </button>
 </div>
 )}

 {isSim && (
 <div className="bg-amber-400 text-slate-950 text-xs font-medium px-3 sm:px-4 py-1.5 text-center">
 <strong>„Mi lenne, ha?” szimulációs mód aktív:</strong> Tervezett pontszámokkal és szimulált jegyekkel számol az app (nem ment az adatbázisba).
 <button data-no-glass="true" onClick={handleResetAndExitSimulator} className="underline ml-2 font-bold cursor-pointer">
 Visszaállítás
 </button>
 </div>
 )}
 </header>

 <main className="max-w-4xl w-full min-w-0 mx-auto px-3 sm:px-4 pt-5 sm:pt-7 space-y-5 overflow-x-clip">
 {/* 1. HALLGATÓI PROFIL KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${bgCard}`}>
 <div className="flex items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <User className="w-4 h-4 text-amber-500 shrink-0" />
 <h2 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
 Hallgatói profil
 </h2>
 </div>
 {isAdmin && (
 <span className="px-2.5 py-0.5 text-[10px] font-extrabold uppercase rounded-full bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
 Admin
 </span>
 )}
 </div>

 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex items-start gap-3 min-w-0">
 <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-500 flex items-center justify-center shrink-0">
 <User className="w-5 h-5 sm:w-6 sm:h-6" />
 </div>
 <div className="min-w-0 flex-1">
 <div className="flex items-center gap-2 flex-wrap">
 <p className={`text-base sm:text-lg font-extrabold whitespace-normal break-words ${textStrong}`}>
 {userNickname || user.displayName || 'Hallgató'}
 </p>
 {userNickname && (
 <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
 Becenév
 </span>
 )}
 </div>
 {user.displayName && (
 <p className={`text-xs sm:text-sm whitespace-normal break-words mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
 <span className={textMuted}>Teljes név:</span>{' '}
 <strong className="font-semibold">{user.displayName}</strong>
 </p>
 )}
 <p className={`text-xs whitespace-normal break-words mt-1 flex items-center gap-1.5 ${textMuted}`} title={user.email || ''}>
 <Mail className="w-3.5 h-3.5 shrink-0 text-amber-500/80" />
 <span className="whitespace-normal break-words ">{user.email}</span>
 </p>
 </div>
 </div>

 <div className={`pt-3 border-t ${darkMode ? 'border-white/10' : 'border-slate-200/80'}`}>
 {!isEditingNickname ? (
 <div className="flex items-center justify-between gap-3">
 <div className="min-w-0">
 <span className={`text-[10px] font-bold uppercase tracking-wider block ${textMuted}`}>
 Becenév
 </span>
 <span className={`text-sm font-bold whitespace-normal break-words block mt-0.5 ${userNickname ? textStrong : textMuted}`}>
 {userNickname || 'Nincs megadva'}
 </span>
 </div>
 <button
 type="button"
 onClick={() => {
 setNicknameDraft(userNickname || '');
 setIsEditingNickname(true);
 }}
 className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-900/75 hover:bg-slate-800 text-amber-300 border-white/15'
 : 'bg-white/80 hover:bg-amber-50 text-slate-800 border-slate-300 shadow-2xs'
 }`}
 >
 <Pencil className="w-3.5 h-3.5 text-amber-500" />
 <span>{userNickname ? 'Módosítás' : 'Becenév adása'}</span>
 </button>
 </div>
 ) : (
 <form onSubmit={handleSaveUserNickname} className="bge-fluid-reveal space-y-2.5">
 <label className={`block text-[11px] font-bold uppercase tracking-wider ${textMuted}`}>
 Saját becenév megadása
 </label>
 <input
 type="text"
 maxLength={40}
 autoFocus
 placeholder="Pl. Csongi"
 value={nicknameDraft}
 onChange={(e) => setNicknameDraft(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none ${inputStyle}`}
 />
 <div className="flex items-center justify-between gap-2">
 {userNickname ? (
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingNickname}
 onClick={() => setNicknameDraft('')}
 className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
 >
 Törlés
 </button>
 ) : (
 <span />
 )}
 <div className="flex items-center gap-2">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingNickname}
 onClick={() => setIsEditingNickname(false)}
 className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingNickname}
 className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
 >
 <Check className="w-3.5 h-3.5" />
 <span>{isSavingNickname ? 'Mentés...' : 'Mentés'}</span>
 </button>
 </div>
 </div>
 </form>
 )}
 </div>
 </div>

 <button
 type="button"
 onClick={() => {
 setIsEditingNickname(false);
 handleOpenMajorSelectModal();
 }}
 title="Kattints a szakod módosításához (pl. szakváltás esetén)"
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-amber-400/12 hover:bg-amber-400/20 text-amber-200 border-amber-400/35'
 : 'bg-amber-50/85 hover:bg-amber-100/90 text-slate-900 border-amber-300'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <span className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-500 flex items-center justify-center shrink-0">
 <GraduationCap className="w-5 h-5" />
 </span>
 <span className="min-w-0">
 <span className={`block text-[10px] font-bold uppercase tracking-wider ${textMuted}`}>
 Aktuális szakod
 </span>
 <span className="block whitespace-normal break-words font-extrabold">
 {userMajorObj ? userMajorObj.label : 'Szak kiválasztása'}
 </span>
 </span>
 </span>
 <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-400 text-slate-950 shrink-0">
 <Pencil className="w-3 h-3" /> Szak váltása
 </span>
 </button>
 </div>

 {/* 2. MEGJELENÉS ÉS NÉZET KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${bgCard}`}>
 <div className="flex items-center gap-2">
 <Palette className="w-4 h-4 text-amber-500 shrink-0" />
 <h2 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
 Megjelenés és nézet
 </h2>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
 <div className="space-y-1.5">
 <p className={`text-[11px] font-bold uppercase tracking-wider px-1 ${textMuted}`}>
 Téma
 </p>
 <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border ${
 isOledMode
 ? 'bg-neutral-950 border-white/15'
 : darkMode
 ? 'bg-slate-800/75 border-white/10'
 : 'bg-slate-100/80 border-slate-200'
 }`}>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setThemeMode('light')}
 className={`py-2.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
 themeMode === 'light'
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : 'text-slate-300 hover:text-white'
 }`}
 >
 <Sun className="w-3.5 h-3.5 shrink-0" /> Világos
 </button>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setThemeMode('dark')}
 className={`py-2.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
 themeMode === 'dark'
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode
 ? 'text-slate-300 hover:text-white'
 : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <Moon className="w-3.5 h-3.5 shrink-0" /> Sötét
 </button>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setThemeMode('oled')}
 title="Teljesen fekete (#000000) háttér OLED kijelzőkhöz"
 className={`py-2.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
 themeMode === 'oled'
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode
 ? 'text-slate-300 hover:text-white'
 : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <Smartphone className="w-3.5 h-3.5 shrink-0" /> OLED
 </button>
 </div>
 </div>

 <div className="space-y-1.5">
 <p className={`text-[11px] font-bold uppercase tracking-wider px-1 ${textMuted}`}>
 Színpaletta
 </p>
 <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
 darkMode ? 'bg-slate-800/75 border-white/10' : 'bg-slate-100/80 border-slate-200'
 }`}>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setMonochrome(false)}
 className={`py-2.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
 !monochrome
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <Palette className="w-3.5 h-3.5" /> Színes
 </button>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setMonochrome(true)}
 className={`py-2.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
 monochrome
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <span className="w-3.5 h-3.5 rounded-full border-2 border-current inline-flex items-center justify-center">
 <span className="w-1.5 h-1.5 rounded-full bg-current" />
 </span>
 Monokróm
 </button>
 </div>
 </div>

 <div className="space-y-1.5">
 <p className={`text-[11px] font-bold uppercase tracking-wider px-1 ${textMuted}`}>
 Tárgykártyák nézete
 </p>
 <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
 darkMode ? 'bg-slate-800/75 border-white/10' : 'bg-slate-100/80 border-slate-200'
 }`}>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setSimpleView(true)}
 className={`py-2.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
 simpleView
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <LayoutList className="w-3.5 h-3.5" /> Egyszerű
 </button>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => setSimpleView(false)}
 className={`py-2.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
 !simpleView
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
 }`}
 >
 <Layers className="w-3.5 h-3.5" /> Részletes
 </button>
 </div>
 </div>
 </div>

 <button
 type="button"
 role="switch"
 aria-checked={reduceAnimations}
 onClick={() => handleToggleReduceAnimations(!reduceAnimations)}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 reduceAnimations
 ? darkMode
 ? 'bg-amber-400/15 hover:bg-amber-400/22 text-amber-200 border-amber-400/45'
 : 'bg-amber-50/90 hover:bg-amber-100/85 text-slate-900 border-amber-300'
 : darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-amber-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <FastForward className={`w-4 h-4 shrink-0 ${reduceAnimations ? 'text-amber-500' : 'text-sky-500'}`} />
 <span className="min-w-0">
 <span className="block font-extrabold">Reduce animations</span>
 <span className={`block text-[11px] font-medium mt-0.5 ${textMuted}`}>
 Letiltja az animációkat és átmeneteket a gyorsabb, gördülékenyebb működésért
 </span>
 </span>
 </span>
 <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
 reduceAnimations
 ? 'bg-amber-400 text-slate-950'
 : darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 {reduceAnimations ? 'BE' : 'KI'}
 </span>
 </button>
 </div>

 {/* 3. TANULMÁNYI BEÁLLÍTÁSOK KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-6 space-y-3.5 ${bgCard}`}>
 <div className="flex items-center gap-2">
 <Settings className="w-4 h-4 text-amber-500 shrink-0" />
 <h2 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
 Tanulmányi beállítások
 </h2>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenThresholdModal(); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-amber-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <SlidersHorizontal className="w-4 h-4 text-amber-500 shrink-0" />
 <span className="whitespace-normal break-words ">Átsorolási küszöb</span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/30 shrink-0">
 {thresholdFormatted}
 </span>
 </button>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-emerald-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <GraduationCap className="w-4 h-4 text-emerald-500 shrink-0" />
 <span className="whitespace-normal break-words ">Képzési kreditek</span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 shrink-0">
 {degreeTotalCredits} kr.
 </span>
 </button>

 <button
 type="button"
 onClick={() => {
 if (isSim) {
 handleResetAndExitSimulator();
 } else {
 setIsSim(true);
 showToast('Szimulátor mód bekapcsolva!');
 }
 }}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 isSim
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-md shadow-amber-400/25'
 : darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-amber-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <FlaskConical className={`w-4 h-4 shrink-0 ${isSim ? 'text-slate-950' : 'text-amber-500'}`} />
 <span className="min-w-0">
 <span className="block font-extrabold">Szimulátor mód („Mi lenne, ha?”)</span>
 <span className={`block text-[11px] font-medium mt-0.5 ${isSim ? 'text-slate-900/80' : textMuted}`}>
 Pontszámok és jegyek kockázatmentes kipróbálása adatbázis-mentés nélkül
 </span>
 </span>
 </span>
 <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
 isSim
 ? 'bg-slate-950 text-amber-400'
 : darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 {isSim ? 'BE' : 'KI'}
 </span>
 </button>
 </div>
 </div>

 {/* 3/B. ÉRTESÍTÉSEK ÉS EMLÉKEZTETŐK KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-6 space-y-3.5 ${bgCard}`}>
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <div className="flex items-center gap-2">
 <BellRing className="w-4 h-4 text-amber-500 shrink-0" />
 <h2 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
 Értesítések és emlékeztetők
 </h2>
 </div>
 <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
 notifEnabled && notifPermissionState === 'granted'
 ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/35'
 : darkMode
 ? 'bg-slate-800 text-slate-400 border border-white/10'
 : 'bg-slate-100 text-slate-600 border border-slate-200'
 }`}>
 {notifEnabled && notifPermissionState === 'granted' ? 'Aktív' : 'Kikapcsolva'}
 </span>
 </div>

 <button
 type="button"
 disabled={isRequestingNotifPerm}
 onClick={handleTogglePushNotifications}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-3 text-left transition cursor-pointer disabled:opacity-60 ${
 notifEnabled && notifPermissionState === 'granted'
 ? darkMode
 ? 'bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-100 border-emerald-500/45'
 : 'bg-emerald-50/85 hover:bg-emerald-100/80 text-slate-900 border-emerald-300'
 : darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-amber-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 {notifEnabled && notifPermissionState === 'granted' ? (
 <BellRing className="w-4 h-4 text-emerald-500 shrink-0" />
 ) : (
 <BellOff className="w-4 h-4 text-amber-500 shrink-0" />
 )}
 <span className="min-w-0">
 <span className="block font-extrabold">Push értesítések (Minden értesítés)</span>
 <span className={`block text-[11px] font-medium mt-0.5 ${textMuted}`}>
 {notifPermissionState === 'denied'
 ? 'A böngészőben tiltva van — engedélyezd az oldal beállításaiban'
 : 'Faliújság, visszaszámlálók, napi órák/ZH-k/vizsgák és eredményre váró tételek'}
 </span>
 </span>
 </span>
 <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
 notifEnabled && notifPermissionState === 'granted'
 ? 'bg-emerald-500 text-white'
 : darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 {isRequestingNotifPerm ? '...' : (notifEnabled && notifPermissionState === 'granted' ? 'BE' : 'KI')}
 </span>
 </button>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenNotifSettingsModal(); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-amber-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <Clock className="w-4 h-4 text-amber-500 shrink-0" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words ">Időpont nélküli & „Eredményre vár”</span>
 <span className={`block text-[10px] font-medium ${textMuted}`}>Pluszpontok, időpont nélküli tételek és Eredményre vár</span>
 </span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/30 shrink-0">
 {untimedReminderTime}
 </span>
 </button>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenNotifSettingsModal(); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-sky-50/75 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <Bell className="w-4 h-4 text-sky-500 shrink-0" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words ">Időpontos események előtt</span>
 <span className={`block text-[10px] font-medium ${textMuted}`}>Órák, ZH-k, vizsgák és egyéb időpontos tételek</span>
 </span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-sky-500/15 text-sky-500 border border-sky-500/30 shrink-0">
 {timedLeadMinutes} perccel
 </span>
 </button>
 </div>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenNotifSettingsModal(); }}
 className={`w-full px-4 py-3 rounded-2xl text-xs font-semibold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-violet-950/25 hover:bg-violet-950/40 border-violet-500/30 text-violet-100'
 : 'bg-violet-50/80 hover:bg-violet-100/80 border-violet-200 text-violet-950'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <GraduationCap className="w-4 h-4 text-violet-500 shrink-0" />
 <span className="min-w-0">
 <span className="block font-bold whitespace-normal break-words ">Reggeli ZH / Vizsga / Joker ZH</span>
 <span className={`block text-[10px] font-medium ${darkMode ? 'text-violet-300/80' : 'text-violet-700/80'}`}>
 Automatikus reggeli értesítő a mai ZH-król, vizsgákról és Joker ZH-król
 </span>
 </span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-violet-500/20 text-violet-400 border border-violet-500/35 shrink-0">
 {morningExamReminderTime}
 </span>
 </button>

 <div className="flex items-center justify-between gap-2 pt-0.5">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenNotifSettingsModal(); }}
 className={`bg-transparent text-xs font-bold inline-flex items-center gap-1.5 hover:underline cursor-pointer ${
 darkMode ? 'text-amber-400' : 'text-amber-700'
 }`}
 >
 <SlidersHorizontal className="w-3.5 h-3.5" />
 <span>Értesítési időzítések</span>
 </button>

 <button
 type="button"
 onClick={handleSendTestPushNotification}
 className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/12'
 : 'bg-white/80 hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 <BellRing className="w-3 h-3 text-amber-500" />
 <span>Teszt értesítés</span>
 </button>
 </div>
 </div>

 {/* 4. INFORMÁCIÓK & ESZKÖZÖK KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-6 space-y-3.5 ${bgCard}`}>
 <div className="flex items-center gap-2">
 <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
 <h2 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
 Információk & Eszközök
 </h2>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
 {canShowMobileInstall && (
 <button
 type="button"
 onClick={handleTriggerMobileInstall}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border-amber-400/40'
 : 'bg-amber-50/90 hover:bg-amber-100 text-amber-900 border-amber-300'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <Download className="w-4 h-4 text-amber-500 shrink-0" />
 <span>Letöltés parancsikonként</span>
 </span>
 <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
 </button>
 )}

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsStatsModalOpen(true); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <BarChart3 className="w-4 h-4 text-violet-500 shrink-0" />
 <span>App statisztika</span>
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </button>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenTutorial(); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
 <span>Bemutató</span>
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </button>

 <button
 type="button"
 onClick={() => setIsWelcomeOpen(true)}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <User className="w-4 h-4 text-emerald-500 shrink-0" />
 <span>Köszöntő</span>
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </button>

 {latestRelease && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsChangelogOpen(true); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <History className="w-4 h-4 text-amber-500 shrink-0" />
 <span className="whitespace-normal break-words ">Verziótörténet</span>
 </span>
 <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/30 shrink-0">
 {latestRelease.version}
 </span>
 </button>
 )}

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsGdprModalOpen(true); }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
 <span>Adatvédelem (GDPR)</span>
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </button>

 <button
 type="button"
 onClick={() => {
 setFeedbackMailTriggered(false);
 setIsFeedbackOpen(true);
 }}
 className={`w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <MessageSquare className="w-4 h-4 text-amber-500 shrink-0" />
 <span>Visszajelzés küldése</span>
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </button>

 {isAdmin && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsAdminDashboardOpen(true); }}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 darkMode
 ? 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border-amber-400/40'
 : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
 <span>Admin Dashboard (Csak Admin)</span>
 </span>
 <ChevronRight className="w-4 h-4 text-amber-500 shrink-0" />
 </button>
 )}

 {isAdmin && (
 <button
 type="button"
 role="switch"
 aria-checked={isMaintenanceMode}
 disabled={isTogglingMaintenance}
 onClick={handleToggleMaintenanceMode}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 isMaintenanceMode
 ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-md shadow-amber-400/25'
 : darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5">
 <Wrench className={`w-4 h-4 shrink-0 ${isMaintenanceMode ? 'text-slate-950' : 'text-amber-500'}`} />
 <span>Maintenance mód (Admin)</span>
 </span>
 <span
 className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 ${
 isMaintenanceMode
 ? 'bg-slate-950'
 : darkMode ? 'bg-slate-700' : 'bg-slate-300'
 }`}
 >
 <span
 className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
 isMaintenanceMode
 ? 'translate-x-4.5 bg-amber-400'
 : 'translate-x-1 bg-white'
 }`}
 />
 </span>
 </button>
 )}
 {isAdmin && (
 <button
 type="button"
 role="switch"
 aria-checked={isNexusButtonVisible}
 disabled={isTogglingNexusButton}
 onClick={handleToggleNexusButton}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 isNexusButtonVisible
 ? darkMode
 ? 'bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 border-violet-400/50 shadow-sm'
 : 'bg-violet-50 hover:bg-violet-100/80 text-violet-900 border-violet-400/70 shadow-sm'
 : darkMode
 ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
 : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <CalendarDays className="w-4 h-4 shrink-0 text-violet-400" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words ">NEXUS órarendtervező gomb (Admin)</span>
 <span className={`block text-[11px] font-semibold mt-0.5 ${
 isNexusButtonVisible
 ? darkMode ? 'text-violet-300/85' : 'text-violet-700'
 : textMuted
 }`}>
 {isNexusButtonVisible
 ? 'Bekapcsolva — minden felhasználónál látható a fejlécben'
 : 'Kikapcsolva — elrejtve minden felhasználó elől'}
 </span>
 </span>
 </span>
 <span
 className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 ${
 isNexusButtonVisible
 ? 'bg-violet-500'
 : darkMode ? 'bg-slate-700' : 'bg-slate-300'
 }`}
 >
 <span
 className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
 isNexusButtonVisible
 ? 'translate-x-4.5 bg-white'
 : 'translate-x-1 bg-white'
 }`}
 />
 </span>
 </button>
 )}
 {isAdmin && (
 <button
 type="button"
 onClick={() => handleOpenCountdownModal()}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 hasActiveCountdowns
 ? darkMode
  ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border-amber-400/50 shadow-sm'
  : 'bg-amber-50 hover:bg-amber-100/80 text-amber-900 border-amber-400/70 shadow-sm'
 : darkMode
  ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
  : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <Clock className="w-4 h-4 shrink-0 text-amber-500" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words ">Visszaszámlálók (Admin • max {MAX_ACTIVE_COUNTDOWNS})</span>
 {hasActiveCountdowns && (
 <span className={`block text-[11px] font-semibold whitespace-normal break-words ${textMuted}`}>
 {activeCountdowns.map(c => c.title).join(' • ')}
 </span>
 )}
 </span>
 </span>
 <span className="flex items-center gap-2 shrink-0">
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
 hasActiveCountdowns
 ? 'bg-amber-400 text-slate-950'
 : darkMode
  ? 'bg-slate-700 text-slate-300'
  : 'bg-slate-200 text-slate-700'
 }`}>
 {activeCountdowns.length} / {MAX_ACTIVE_COUNTDOWNS}
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </span>
 </button>
 )}
 {activeSurvey && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setSurveyModalMode('fill'); }}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 !completedSurveyIds.includes(activeSurvey.id)
  ? darkMode
   ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/50 shadow-sm'
   : 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-900 border-emerald-400/70 shadow-sm'
  : darkMode
   ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
   : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <ClipboardList className="w-4 h-4 shrink-0 text-emerald-500" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words">{activeSurvey.title || 'App értékelése (Kérdőív)'}</span>
 <span className={`block text-[11px] font-semibold ${textMuted}`}>
 {completedSurveyIds.includes(activeSurvey.id) ? 'Már kitöltötted — köszönjük!' : '1–5 skálás értékelés + vélemény'}
 </span>
 </span>
 </span>
 <span className="flex items-center gap-2 shrink-0">
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
 !completedSurveyIds.includes(activeSurvey.id)
  ? 'bg-emerald-500 text-white'
  : darkMode
   ? 'bg-slate-700 text-slate-300'
   : 'bg-slate-200 text-slate-700'
 }`}>
 {completedSurveyIds.includes(activeSurvey.id) ? 'Kitöltve' : 'ÚJ'}
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </span>
 </button>
 )}
 {isAdmin && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setSurveyModalMode('admin'); }}
 className={`sm:col-span-2 w-full px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
 activeSurvey
  ? darkMode
   ? 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border-amber-400/50 shadow-sm'
   : 'bg-amber-50 hover:bg-amber-100/80 text-amber-900 border-amber-400/70 shadow-sm'
  : darkMode
   ? 'bg-slate-800/65 hover:bg-slate-800 text-slate-100 border-white/12'
   : 'bg-white/65 hover:bg-slate-100/80 text-slate-800 border-slate-200/90'
 }`}
 >
 <span className="flex items-center gap-2.5 min-w-0">
 <ClipboardList className="w-4 h-4 shrink-0 text-amber-500" />
 <span className="min-w-0">
 <span className="block whitespace-normal break-words">Kérdőívek / Survey (Admin)</span>
 <span className={`block text-[11px] font-semibold ${textMuted}`}>
 {activeSurvey ? `Aktív: ${activeSurvey.title}` : '1–5 skálás + kifejtős kérdőívek létrehozása és eredmények'}
 </span>
 </span>
 </span>
 <span className="flex items-center gap-2 shrink-0">
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
 activeSurvey
  ? 'bg-emerald-500 text-white'
  : darkMode
   ? 'bg-slate-700 text-slate-300'
   : 'bg-slate-200 text-slate-700'
 }`}>
 {surveysList.length} db
 </span>
 <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
 </span>
 </button>
 )}
 </div>
 </div>

 {/* 5. KIJELENTKEZÉS KÁRTYA */}
 <div className={`rounded-2xl border p-4 sm:p-5 ${bgCard}`}>
 <button
 type="button"
 onClick={handleLogout}
 className="w-full px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 transition cursor-pointer"
 >
 <LogOut className="w-4 h-4" /> Kijelentkezés
 </button>
 </div>

 {appFooter}
 </main>
 </div>
 );


 const totalCreditPct = degreeTotalCredits > 0
 ? Math.min(100, Math.round((degreeCreditSummary.totalCompleted / degreeTotalCredits) * 100))
 : 0;
 const mandatoryCreditPct = degreeMandatoryCredits > 0
 ? Math.min(100, Math.round((degreeCreditSummary.mandatoryCompleted / degreeMandatoryCredits) * 100))
 : 100;
 const mandatoryElectiveCreditPct = degreeMandatoryElectiveCredits > 0
 ? Math.min(100, Math.round((degreeCreditSummary.mandatoryElectiveCompleted / degreeMandatoryElectiveCredits) * 100))
 : 100;
 const electiveCreditPct = degreeElectiveCredits > 0
 ? Math.min(100, Math.round((degreeCreditSummary.electiveCompleted / degreeElectiveCredits) * 100))
 : 100;


 return (
 <>
 {!splashHidden && (
 <WavyLogoSplashScreen
 darkMode={darkMode}
 isOledMode={isOledMode}
 targetProgress={loadingTargetProgress}
 isDataReady={isDataReady}
 reduceAnimations={reduceAnimations}
 onComplete={() => setSplashHidden(true)}
 />
 )}
 <div className={`bge-fluid-app ${reduceAnimations ? 'bge-reduce-motion' : ''} relative z-0 min-h-screen pb-32 sm:pb-28 transition-colors duration-300 ${bgPage}`}>
 <style>{`
 html, body {
 overflow-x: clip;
 max-width: 100%;
 }
 .bge-fluid-app {
 overflow-x: clip;
 max-width: 100%;
 width: 100%;
 touch-action: manipulation;
 -webkit-tap-highlight-color: transparent;
 }
 .bge-fluid-app button,
 .bge-fluid-app a,
 .bge-fluid-app input,
 .bge-fluid-app select,
 .bge-fluid-app textarea,
 .bge-fluid-app [role="button"] {
 touch-action: manipulation;
 -webkit-tap-highlight-color: transparent;
 }
 .bge-card-cv {
 content-visibility: auto;
 contain-intrinsic-size: auto 230px;
 }
 .bge-card-cv.bge-card-cv-simple {
 contain-intrinsic-size: auto 115px;
 }
 @keyframes bgeFluidEnter {
 from {
 opacity: 0;
 transform: translate3d(0, 10px, 0) scale(0.988);
 }
 to {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 }
 }
 @keyframes bgeCollapseReveal {
 from {
 opacity: 0;
 transform: translate3d(0, -8px, 0) scale(0.985);
 }
 to {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 }
 }
 @keyframes bgeLiquidGlassOpen {
 0% {
 opacity: 0;
 transform: translate3d(0, 16px, 0) scale(0.76);
 }
 62% {
 opacity: 1;
 transform: translate3d(0, -3px, 0) scale(1.02);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 }
 }
 @keyframes bgeLiquidGlassClose {
 0% {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 }
 100% {
 opacity: 0;
 transform: translate3d(0, 12px, 0) scale(0.82);
 }
 }
 @keyframes bgeLiquidItemIn {
 0% {
 opacity: 0;
 transform: translate3d(0, 8px, 0) scale(0.95);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 }
 }
 @keyframes bgeBackdropFadeIn {
 from {
 opacity: 0;
 }
 to {
 opacity: 1;
 }
 }
 .bge-fluid-app button:not([data-nav-pill="true"]),
 .bge-fluid-app [role="button"],
 .bge-fluid-app a[href] {
 transition: transform 220ms cubic-bezier(0.34, 1.38, 0.64, 1), background-color 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
 }
 .bge-fluid-app button:not([data-nav-pill="true"]):active:not(:disabled),
 .bge-fluid-app [role="button"]:active:not([aria-disabled="true"]),
 .bge-fluid-app a[href]:active {
 transform: scale(0.955);
 transition-duration: 110ms;
 }
 .bge-fluid-reveal {
 animation: bgeCollapseReveal 300ms cubic-bezier(0.34, 1.25, 0.64, 1) both;
 transform-origin: top center;
 }
 .bge-liquid-glass-panel {
 position: relative;
 overflow: hidden;
 transform-origin: bottom right;
 box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 16px 36px rgba(15, 23, 42, 0.24), 0 4px 10px rgba(15, 23, 42, 0.12);
 }
 .bge-liquid-glass-open {
 animation: bgeLiquidGlassOpen 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 .bge-liquid-glass-closing {
 animation: bgeLiquidGlassClose 180ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
 pointer-events: none;
 }
 .bge-liquid-item-1 {
 animation: bgeLiquidItemIn 220ms cubic-bezier(0.22, 1, 0.36, 1) 30ms both;
 }
 .bge-liquid-item-2 {
 animation: bgeLiquidItemIn 240ms cubic-bezier(0.22, 1, 0.36, 1) 60ms both;
 }
 .bge-liquid-item-3 {
 animation: bgeLiquidItemIn 260ms cubic-bezier(0.22, 1, 0.36, 1) 90ms both;
 }
 .bge-fluid-app .fixed.inset-0 {
 animation: bgeBackdropFadeIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 .bge-fluid-app .fixed.inset-0 > div {
 animation: bgeFluidEnter 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 @keyframes bgeSlideFromRight {
 0% { opacity: 0; transform: translate3d(16px, 0, 0); }
 100% { opacity: 1; transform: translate3d(0, 0, 0); }
 }
 @keyframes bgeSlideFromLeft {
 0% { opacity: 0; transform: translate3d(-16px, 0, 0); }
 100% { opacity: 1; transform: translate3d(0, 0, 0); }
 }
 @keyframes bgeBottomSheetSlideUp {
 0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.975); }
 100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 }
 .bge-view-slide-left {
 animation: bgeSlideFromRight 180ms cubic-bezier(0.22, 1, 0.36, 1);
 }
 .bge-view-slide-right {
 animation: bgeSlideFromLeft 180ms cubic-bezier(0.22, 1, 0.36, 1);
 }
 /* === FROSTED GLASS RENDSZER (áttetsző, blurözött fejléc, gombok és legördülők) === */
 .bge-fluid-app header,
 .bge-fluid-app header.bge-dashboard-header {
 backdrop-filter: blur(24px) saturate(180%) !important;
 -webkit-backdrop-filter: blur(24px) saturate(180%) !important;
 }
 .bge-fluid-app footer {
 background-color: transparent !important;
 }
 .bge-fluid-app .bge-frosted-dropdown {
 backdrop-filter: blur(20px) saturate(170%) !important;
 -webkit-backdrop-filter: blur(20px) saturate(170%) !important;
 box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 16px 36px rgba(15, 23, 42, 0.28), 0 4px 10px rgba(15, 23, 42, 0.14) !important;
 }
 .bge-fluid-app button:not([data-no-glass="true"]):not([data-no-glass="ghost"]):not([data-nav-pill="true"]),
 .bge-fluid-app a[href]:not([data-no-glass="true"]):not([data-no-glass="ghost"]) {
 box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 2px 8px rgba(15, 23, 42, 0.14);
 }
 .bge-fluid-app button[data-no-glass="true"],
 .bge-fluid-app a[href][data-no-glass="true"] {
 background-color: transparent !important;
 backdrop-filter: none !important;
 -webkit-backdrop-filter: none !important;
 box-shadow: none !important;
 }
 .bge-fluid-app button[data-no-glass="ghost"],
 .bge-fluid-app a[href][data-no-glass="ghost"] {
 backdrop-filter: none !important;
 -webkit-backdrop-filter: none !important;
 box-shadow: none !important;
 }

 /* === NYITÁS, BECSUKÁS ÉS ÁLLAPOTVÁLTÁS ANIMÁCIÓK (120Hz GPU COMPOSITOR) === */
 @keyframes bgeModalBackdropIn {
 from { opacity: 0; }
 to { opacity: 1; }
 }
 @keyframes bgeModalBackdropOut {
 from { opacity: 1; }
 to { opacity: 0; }
 }
 @keyframes bgeModalCardIn {
 from { opacity: 0; transform: translate3d(0, 16px, 0) scale(0.96); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 }
 @keyframes bgeModalCardOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 to { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.955); }
 }
 @keyframes bgeSheetOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 to { opacity: 0; transform: translate3d(0, 20px, 0) scale(0.96); }
 }
 @keyframes bgeDropdownIn {
 0% { opacity: 0; transform: translate3d(0, -8px, 0) scale(0.96); }
 100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 }
 @keyframes bgeDropdownOut {
 0% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 100% { opacity: 0; transform: translate3d(0, -8px, 0) scale(0.96); }
 }
 @keyframes bgeCollapseOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1); }
 to { opacity: 0; transform: translate3d(0, -8px, 0) scaleY(0.965); }
 }
 @keyframes bgeToastIn {
 from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.955); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 }
 @keyframes bgeToastOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 to { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.955); }
 }
 @keyframes bgeStepMorph {
 from { opacity: 0; transform: translate3d(12px, 0, 0) scale(0.985); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
 }

 .bge-presence-modal-enter > .fixed.inset-0 {
 animation: bgeModalBackdropIn 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 .bge-presence-modal-enter > .fixed.inset-0 > div {
 animation: bgeModalCardIn 300ms cubic-bezier(0.34, 1.24, 0.64, 1) both;
 }
 .bge-presence-modal-exit > .fixed.inset-0 {
 animation: bgeModalBackdropOut 230ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }
 .bge-presence-modal-exit > .fixed.inset-0 > div {
 animation: bgeModalCardOut 230ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }

 .bge-presence-backdrop-enter > .fixed.inset-0 {
 animation: bgeModalBackdropIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 .bge-presence-backdrop-exit > .fixed.inset-0 {
 animation: bgeModalBackdropOut 220ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }

 .bge-presence-sheet-enter {
 animation: bgeBottomSheetSlideUp 280ms cubic-bezier(0.34, 1.32, 0.64, 1) both;
 }
 .bge-presence-sheet-exit {
 animation: bgeSheetOut 220ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }

 .bge-presence-dropdown-enter > * {
 animation: bgeDropdownIn 220ms cubic-bezier(0.34, 1.28, 0.64, 1) backwards;
 }
 .bge-presence-dropdown-exit > * {
 animation: bgeDropdownOut 185ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }

 .bge-presence-collapse-enter {
 animation: bgeCollapseReveal 280ms cubic-bezier(0.34, 1.25, 0.64, 1) both;
 transform-origin: top center;
 }
 .bge-presence-collapse-exit {
 animation: bgeCollapseOut 210ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 transform-origin: top center;
 pointer-events: none !important;
 }

 .bge-presence-toast-enter > * {
 animation: bgeToastIn 260ms cubic-bezier(0.34, 1.28, 0.64, 1) both;
 }
 .bge-presence-toast-exit > * {
 animation: bgeToastOut 210ms cubic-bezier(0.32, 0.72, 0, 1) forwards !important;
 pointer-events: none !important;
 }

 .bge-step-enter {
 animation: bgeStepMorph 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }

 @keyframes bgeStatsPatternDrift {
 0% { transform: translate3d(0, 0, 0); }
 100% { transform: translate3d(-33.333333%, 0, 0); }
 }
 .bge-stats-pattern-track {
 display: flex;
 width: max-content;
 flex-shrink: 0;
 animation: bgeStatsPatternDrift 22s linear infinite;
 will-change: transform;
 backface-visibility: hidden;
 transform: translate3d(0, 0, 0);
 }

 @keyframes bgeConfettiFall {
 0% {
 transform: translate3d(0, -24px, 0) rotate(0deg);
 opacity: 0;
 }
 10% {
 opacity: 0.85;
 }
 82% {
 opacity: 0.85;
 }
 100% {
 transform: translate3d(var(--bge-drift, 18px), 480px, 0) rotate(var(--bge-rot, 540deg));
 opacity: 0;
 }
 }
 .bge-confetti-piece {
 position: absolute;
 top: -16px;
 border-radius: 2px;
 opacity: 0;
 animation: bgeConfettiFall var(--bge-dur, 3.4s) linear var(--bge-delay, 0s) infinite both;
 will-change: transform, opacity;
 pointer-events: none;
 }

 .bge-fluid-app.bge-reduce-motion,
 .bge-fluid-app.bge-reduce-motion *,
 .bge-fluid-app.bge-reduce-motion *::before,
 .bge-fluid-app.bge-reduce-motion *::after {
 animation: none !important;
 animation-duration: 0.001ms !important;
 animation-iteration-count: 1 !important;
 transition: none !important;
 transition-duration: 0.001ms !important;
 scroll-behavior: auto !important;
 }
 .bge-fluid-app.bge-reduce-motion button:active,
 .bge-fluid-app.bge-reduce-motion [role="button"]:active,
 .bge-fluid-app.bge-reduce-motion a[href]:active {
 transform: none !important;
 }

 @media (prefers-reduced-motion: reduce) {
 .bge-fluid-app *,
 .bge-fluid-app *::before,
 .bge-fluid-app *::after {
 animation-duration: 0.01ms !important;
 animation-iteration-count: 1 !important;
 transition-duration: 0.01ms !important;
 }
 }
 `}</style>

 {/* AMBIENT FROSTED GLASS HÁTTÉRRÉTEG */}
 <div
 aria-hidden="true"
 className="pointer-events-none fixed top-0 left-0 right-0 -z-10"
 style={{
 height: '100lvh',
 minHeight: '100vh',
 transform: 'translate3d(0, 0, 0)',
 backfaceVisibility: 'hidden',
 WebkitBackfaceVisibility: 'hidden',
 contain: 'strict',
 backgroundImage: darkMode
 ? 'radial-gradient(circle 340px at 8% 8%, rgba(251, 191, 36, 0.16) 0%, rgba(251, 191, 36, 0) 72%), radial-gradient(circle 380px at 92% 42%, rgba(14, 165, 233, 0.16) 0%, rgba(14, 165, 233, 0) 72%), radial-gradient(circle 360px at 34% 92%, rgba(16, 185, 129, 0.13) 0%, rgba(16, 185, 129, 0) 72%)'
 : 'radial-gradient(circle 340px at 8% 8%, rgba(252, 211, 77, 0.36) 0%, rgba(252, 211, 77, 0) 72%), radial-gradient(circle 380px at 92% 42%, rgba(125, 211, 252, 0.34) 0%, rgba(125, 211, 252, 0) 72%), radial-gradient(circle 360px at 34% 92%, rgba(110, 231, 183, 0.30) 0%, rgba(110, 231, 183, 0) 72%)'
 }}
 />

 <input
 ref={neptunExcelInputRef}
 type="file"
 accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
 onChange={handleNeptunExcelFileSelected}
 className="hidden"
 />

 <input
 ref={timetableExcelInputRef}
 type="file"
 accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
 onChange={handleTimetableExcelFileSelected}
 className="hidden"
 />
 {/* ALSÓ 03 LIQUID NOTCH (LIQUID GLASS) NAVIGÁCIÓS SÁV */}
 {(() => {
 const displayedSem =
  (activeView === 'semester' || activeView === 'subject')
   ? (selectedSemester || currentTargetSemester)
   : currentTargetSemester;
 const navSemLabel = getShortSemesterNavLabel(displayedSem);
 return (
 <LiquidNotchNav
 activeView={activeView}
 darkMode={darkMode}
 isOledMode={isOledMode}
 hidden={isAnyModalOpen}
 navSemLabel={navSemLabel}
 semesterTitle={`${formatSemesterLabel(displayedSem)} megnyitása`}
 onNavigateHome={() => navigateWithSlide('home')}
 onNavigateSemester={() => navigateWithSlide('semester', currentTargetSemester)}
 onNavigateCalendar={() => navigateWithSlide('calendar')}
 onNavigateMenu={() => navigateWithSlide('menu')}
 />
 );
 })()}

 <AnimatedPresence
  show={Boolean(isNewVersionAvailable && !updateBannerDismissedAt)}
  variant="toast"
  duration={240}
 >
  {isNewVersionAvailable && !updateBannerDismissedAt && (
   <div
    className={`fixed top-16 sm:top-20 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md z-[70] rounded-2xl border-2 border-emerald-400 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl flex items-center justify-between gap-2.5 ${
     isOledMode
      ? 'bg-black/95 text-white shadow-black/80'
      : darkMode
      ? 'bg-slate-900/95 text-slate-100 shadow-black/60'
      : 'bg-white/95 text-slate-900 shadow-slate-900/20'
    }`}
   >
    <div className="flex items-center gap-2 min-w-0">
     <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
     <div className="min-w-0">
      <p className="text-xs font-extrabold leading-tight truncate">
       Új verzió érhető el{(availableUpdateVersion && availableUpdateVersion !== initialKnownVersionRef.current) ? ` (${availableUpdateVersion})` : ''}!
      </p>
      <p className={`text-[10px] leading-tight truncate ${textMuted}`}>
       Frissítsd az oldalt a legújabb javításokhoz
      </p>
     </div>
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
     <button
      type="button"
      disabled={isReloadingApp}
      onClick={handleReloadForUpdate}
      className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
     >
      <RefreshCw className={`w-3.5 h-3.5 ${isReloadingApp ? 'animate-spin' : ''}`} />
      <span>{isReloadingApp ? 'Frissítés...' : 'Frissítés'}</span>
     </button>
     <button
      type="button"
      data-no-glass="true"
      onClick={() => setUpdateBannerDismissedAt(Date.now())}
      title="Bezárás"
      aria-label="Frissítés értesítő bezárása"
      className={`p-1 rounded-lg cursor-pointer ${textMuted} hover:text-emerald-500`}
     >
      <X className="w-4 h-4" />
     </button>
    </div>
   </div>
  )}
 </AnimatedPresence>

 <AnimatedPresence show={Boolean(templateToast)} variant="toast" duration={220}>
 {isOffline && (
 <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg flex items-center gap-2 max-w-[92vw]">
  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
  <span className="truncate">Offline mód • Helyben ment, nettel szinkronizál</span>
 </div>
 )}
 {templateToast && (
 <div className="fixed bottom-24 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-24 z-[60] bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs sm:text-sm font-semibold">
 <Check className="w-4 h-4 shrink-0" />
 <span>{templateToast}</span>
 </div>
 )}
 </AnimatedPresence>

 {/* KICSI FELUGRÓ MINI EMLÉKEZTETŐ ABLAK MOBILRA */}
 <AnimatedPresence show={Boolean(canShowMobileInstall && isInstallMiniPopupVisible && !isAnyModalOpen)} variant="toast" duration={220}>
 {canShowMobileInstall && isInstallMiniPopupVisible && !isAnyModalOpen && (
 <div
 className={`fixed bottom-[154px] left-3 right-24 sm:bottom-28 sm:left-5 sm:right-auto sm:max-w-xs z-40 rounded-2xl border-2 border-amber-400 p-3 shadow-2xl backdrop-blur-md transition-all ${
 darkMode
 ? 'bg-slate-900/95 text-slate-100 shadow-black/60'
 : 'bg-white/95 text-slate-900 shadow-slate-900/20'
 }`}
 >
 <div className="flex items-start gap-2.5">
 <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
 <Smartphone className="w-4 h-4" />
 </div>
 <div className="min-w-0 flex-1">
 <div className="flex items-start justify-between gap-1">
 <p className="text-xs font-extrabold leading-tight text-amber-500">
 Tedd ki parancsikonként!
 </p>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => {
 setIsInstallMiniPopupVisible(false);
 setIsInstallMiniDismissedSession(true);
 }}
 title="Bezárás"
 aria-label="Mini emlékeztető bezárása"
 className={`bg-transparent p-0.5 -mt-0.5 -mr-1 rounded-md cursor-pointer ${textMuted} hover:text-amber-500`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 </div>
 <p className={`text-[11px] leading-snug mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
 Töltsd le a BGE Progress-t a főképernyődre gyors eléréshez!
 </p>
 <div className="flex items-center gap-2 mt-2">
 <button
 type="button"
 onClick={handleTriggerMobileInstall}
 className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1 transition cursor-pointer"
 >
 <Download className="w-3 h-3" /> Letöltés
 </button>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => {
 setIsInstallMiniPopupVisible(false);
 setIsInstallMiniDismissedSession(true);
 }}
 className={`text-[11px] font-semibold cursor-pointer ${textMuted} hover:underline`}
 >
 Később
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* KICSI FELUGRÓ ABLAK ÉRTESÍTÉSEK BEKAPCSOLÁSÁHOZ */}
 <AnimatedPresence
 show={Boolean(
 canShowNotifPrompt &&
 isNotifPromptVisible &&
 !isAnyModalOpen &&
 !(canShowMobileInstall && isInstallMiniPopupVisible)
 )}
 variant="toast"
 duration={220}
 >
 {canShowNotifPrompt &&
 isNotifPromptVisible &&
 !isAnyModalOpen &&
 !(canShowMobileInstall && isInstallMiniPopupVisible) && (
 <div
 className={`fixed bottom-[154px] left-3 right-3 sm:bottom-28 sm:left-5 sm:right-auto sm:max-w-xs z-40 rounded-2xl border-2 border-amber-400 p-3 shadow-2xl backdrop-blur-md transition-all ${
 darkMode
 ? 'bg-slate-900/95 text-slate-100 shadow-black/60'
 : 'bg-white/95 text-slate-900 shadow-slate-900/20'
 }`}
 >
 <div className="flex items-start gap-2.5">
 <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
 <BellRing className="w-4 h-4" />
 </div>
 <div className="min-w-0 flex-1">
 <div className="flex items-start justify-between gap-1">
 <p className="text-xs font-extrabold leading-tight text-amber-500">
 Kapcsold be az értesítéseket!
 </p>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => {
 setIsNotifPromptVisible(false);
 setIsNotifPromptDismissedSession(true);
 }}
 title="Bezárás"
 aria-label="Értesítés felugró bezárása"
 className={`bg-transparent p-0.5 -mt-0.5 -mr-1 rounded-md cursor-pointer ${textMuted} hover:text-amber-500`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 </div>
 <p className={`text-[11px] leading-snug mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
 {notifPermissionState === 'denied'
 ? 'Az értesítések jelenleg le vannak tiltva a böngésződben. Engedélyezd őket, hogy ne maradj le a faliújságról és az óráidról!'
 : 'Kapj értesítést az új faliújság közleményekről és a ma esedékes óráidról, ZH-król!'}
 </p>
 <div className="flex items-center gap-2 mt-2">
 <button
 type="button"
 disabled={isRequestingNotifPerm}
 onClick={async () => {
 await handleTogglePushNotifications();
 }}
 className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-60"
 >
 <BellRing className="w-3 h-3" /> {isRequestingNotifPerm ? 'Bekapcsolás...' : 'Bekapcsolás'}
 </button>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => {
 setIsNotifPromptVisible(false);
 setIsNotifPromptDismissedSession(true);
 }}
 className={`bg-transparent text-[11px] font-semibold cursor-pointer ${textMuted} hover:underline`}
 >
 Később
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* MOBIL PARANCSIKON TELEPÍTÉSI ÚTMUTATÓ MODAL */}
 <AnimatedPresence show={Boolean(isInstallGuideOpen)} variant="modal" duration={240}>
 {isInstallGuideOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsInstallGuideOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <Download className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">App letöltése parancsikonként</h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>Főképernyőre helyezés mobilon</p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsInstallGuideOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0 max-w-2xl w-full mx-auto">
 {mobilePlatform.isIOS ? (
 <div className={`p-3.5 sm:p-4 rounded-xl border space-y-2.5 text-xs leading-relaxed ${bgSubCard}`}>
 <p className={`font-extrabold text-sm ${textStrong}`}>iPhone / iPad (Safari) lépések:</p>
 <ol className="space-y-2">
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
 <span>Koppints a böngésző alsó (vagy felső) sávjában található <strong className="inline-flex items-center gap-0.5 text-sky-500"><Share className="w-3.5 h-3.5" /> Megosztás</strong> ikonra.</span>
 </li>
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
 <span>Görgess lefelé, és válaszd a <strong>„Főképernyőhöz adás”</strong> (Add to Home Screen) opciót.</span>
 </li>
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
 <span>Jobb felül nyomj a <strong>Hozzáadás</strong> gombra — ezután saját app ikonról nyithatod meg!</span>
 </li>
 </ol>
 </div>
 ) : (
 <div className={`p-3.5 sm:p-4 rounded-xl border space-y-2.5 text-xs leading-relaxed ${bgSubCard}`}>
 <p className={`font-extrabold text-sm ${textStrong}`}>Android (Chrome / Edge) lépések:</p>
 <ol className="space-y-2">
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
 <span>Koppints a böngésző jobb felső sarkában található <strong>⋮ (három pont)</strong> menüikonra.</span>
 </li>
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
 <span>Válaszd a <strong>„Telepítés alkalmazásként”</strong> vagy a <strong>„Hozzáadás a kezdőképernyőhöz”</strong> menüpontot.</span>
 </li>
 <li className="flex items-start gap-2">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
 <span>Erősítsd meg a <strong>Telepítés / Hozzáadás</strong> gombbal!</span>
 </li>
 </ol>
 </div>
 )}

 <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
 : 'bg-emerald-50 border-emerald-300 text-emerald-900'
 }`}>
 Ha már kiraktad a főképernyőre, nyomj az alábbi gombra (vagy nyisd meg az appot az új parancsikonról), és a letöltés ikon többé nem jelenik meg.
 </div>

 <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsInstallGuideOpen(false)}
 className={`px-4 py-2 text-xs sm:text-sm rounded-xl cursor-pointer ${textMuted}`}
 >
 Bezárás
 </button>
 <button
 type="button"
 onClick={handleConfirmManualShortcutAdded}
 className="px-4 py-2.5 text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" /> Már kiraktam parancsikonként
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 <KeepAlivePane
 isActive={!isAnyModalOpen && activeView === 'home'}
 slideClass={viewSlideDir === 'right' ? 'bge-view-slide-right' : viewSlideDir === 'left' ? 'bge-view-slide-left' : ''}
 prewarmKey={userDataLoaded ? 1 : 0}
 render={() => (
 <div>
 {isAdmin && isMaintenanceMode && (
 <div className="bg-amber-400 text-slate-950 text-xs font-bold px-3 sm:px-4 py-2 text-center flex flex-wrap items-center justify-center gap-2 shadow-sm">
 <Wrench className="w-4 h-4 shrink-0" />
 <span>
 <strong>Maintenance mód AKTÍV:</strong> Jelenleg csak te (admin) éred el az alkalmazást, mindenki más a karbantartási képernyőt és a Dino játékot látja.
 </span>
 <button
 type="button"
 disabled={isTogglingMaintenance}
 onClick={handleToggleMaintenanceMode}
 className="px-2.5 py-1 rounded-lg bg-slate-950 text-amber-400 hover:bg-slate-800 text-[11px] font-extrabold transition cursor-pointer"
 >
 Kikapcsolás most
 </button>
 </div>
 )}

 <header className={`bge-dashboard-header sticky top-0 z-30 shadow-md border-b backdrop-blur-2xl transition-colors duration-200 ${
 darkMode
 ? 'bg-slate-900/48 text-white border-white/15'
 : 'bg-white/44 text-slate-900 border-white/75'
 }`}>
 <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
 <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
 <div className="min-w-0 flex items-center gap-1.5">
 {userNickname && (
 <span className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words sm:max-w-[160px] ${textStrong}`}>
 {userNickname}
 </span>
 )}
 <span className={`text-[11px] sm:text-xs whitespace-normal break-words sm:max-w-xs ${textMuted}`}>
 {userNickname ? `(${user.email})` : user.email}
 </span>
 </div>
 {isAdmin && (
 <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-amber-400/20 text-amber-500 border border-amber-400/30 shrink-0">
 Admin
 </span>
 )}
 </div>
 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
 {renderTopFeedbackButton(darkMode)}
 {renderNoticeboardBellButton(darkMode)}
 </div>
 </div>
 </header>

 {isSim && (
 <div className="mt-3 bg-amber-400 text-slate-950 text-xs font-medium px-3 sm:px-4 py-1.5 text-center">
 <strong>„Mi lenne, ha?” szimulációs mód aktív:</strong> Tervezett pontszámokkal és szimulált jegyekkel számol az app (nem ment az adatbázisba).
 <button data-no-glass="true" onClick={handleResetAndExitSimulator} className="underline ml-2 font-bold cursor-pointer">
 Visszaállítás
 </button>
 </div>
 )}

 <main className="max-w-6xl w-full min-w-0 mx-auto px-3 sm:px-4 pt-4 overflow-x-clip">
 {renderCountdownBanner()}
 <div className={`mb-5 sm:mb-6 rounded-2xl border px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3 transition-all ${bgCard}`}>
 <div className="flex items-center gap-3 min-w-0">
 <span
 className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-lg sm:text-xl shrink-0 border ${
 darkMode
 ? 'bg-amber-400/15 border-amber-400/35'
 : 'bg-amber-400/20 border-amber-400/40'
 }`}
 aria-hidden="true"
 >
 {dynamicGreeting.emoji}
 </span>
 <div className="min-w-0">
 <p className={`text-sm sm:text-base font-extrabold tracking-tight whitespace-normal break-words ${textStrong}`}>
 {dynamicGreeting.headline}
 </p>
 <p className={`text-[11px] sm:text-xs leading-snug mt-0.5 ${textMuted}`}>
 {dynamicGreeting.subline}
 </p>
 </div>
 </div>
 {!dynamicGreeting.hasNickname && (
 <button
 type="button"
 onClick={() => {
 setNicknameDraft('');
 setIsEditingNickname(true);
 navigateWithSlide('menu', null, { preserveNicknameEdit: true });
 }}
 className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shrink-0 transition cursor-pointer"
 >
 Becenév
 </button>
 )}
 </div>

 <div className="flex flex-col items-center text-center mb-5 sm:mb-7">
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-16 sm:h-24 w-auto mx-auto object-contain"
 />
 <h1 className={`text-xl sm:text-3xl font-extrabold tracking-tight mt-1.5 ${textStrong}`}>
 BGE Progress
 </h1>
 <p className={`text-xs sm:text-sm font-medium mt-0.5 px-2 ${textMuted}`}>
 Féléveid, kreditjeid, ZH-id és tanulmányi átlagod egyetlen átlátható felületen
 </p>
 {latestRelease && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsChangelogOpen(true); }}
 className={`mt-3.5 px-3.5 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${bgCard} ${textStrong}`}
 >
 <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px]">
 {latestRelease.version}
 </span>
 <span>Frissítve: {formatReleaseDateTime(latestRelease)}</span>
 <span className="text-amber-500 font-semibold">Változások →</span>
 </button>
 )}
 </div>

 <section className="mb-8 sm:mb-9">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
 <div className="flex items-start sm:items-center gap-2">
 <GraduationCap className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5 sm:mt-0" />
 <div>
 <h2 className={`text-base sm:text-lg font-bold leading-tight ${textStrong}`}>
 Képzési kreditelőrehaladás
 </h2>
 <p className={`text-xs mt-0.5 leading-relaxed ${textMuted}`}>
 A {degreeTotalCredits} kredites oklevélhez szükséges összes ({degreeMandatoryCredits} kötelező + {degreeMandatoryElectiveCredits} köt. választott + {degreeElectiveCredits} szab. választott) kredit állása.
 </p>
 </div>
 </div>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kötelező és szabadon választott kreditek számának szerkesztése"
 className={`self-start sm:self-auto px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${bgCard} ${textStrong} hover:border-emerald-400`}
 >
 <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-500" />
 <span>Kreditek: {degreeMandatoryCredits} + {degreeMandatoryElectiveCredits} + {degreeElectiveCredits}</span>
 <Pencil className="w-3 h-3 opacity-70" />
 </button>
 </div>

 <div className="space-y-3">
 <div className={`rounded-2xl border p-4 sm:p-6 ${bgCard} !border-emerald-500/45`}>
 <div className="flex items-start justify-between gap-3 mb-2">
 <div className="min-w-0">
 <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-emerald-500">
 Összes teljesített kredit
 </p>
 <p className={`text-3xl sm:text-4xl font-extrabold mt-0.5 leading-tight tabular-nums ${textStrong}`}>
 {degreeCreditSummary.totalCompleted}{' '}
 <span className={`text-base sm:text-lg font-semibold ${textMuted}`}>/ {degreeTotalCredits} kredit</span>
 </p>
 </div>
 <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold bg-emerald-500 text-white shadow-xs shrink-0 tabular-nums">
 {totalCreditPct}%
 </span>
 </div>

 <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
 <p className={`text-[11px] ${textMuted}`}>
 Automatikusan számolva: {degreeMandatoryCredits} kötelező + {degreeMandatoryElectiveCredits} köt. választott + {degreeElectiveCredits} szab. választott
 </p>
 <p className={`text-xs ${textMuted} ml-auto`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeTotalCredits - degreeCreditSummary.totalCompleted)}</strong> kr.
 </p>
 </div>

 <div className={`w-full h-3 sm:h-3.5 rounded-full overflow-hidden flex ${darkMode ? 'bg-slate-800' : 'bg-emerald-100'}`}>
 <div
 title={`Kötelező: ${degreeCreditSummary.mandatoryCompleted} kr`}
 className="h-full bg-emerald-500 transition-all duration-300"
 style={{ width: `${degreeTotalCredits > 0 ? Math.min(100, (degreeCreditSummary.mandatoryCompleted / degreeTotalCredits) * 100) : 0}%` }}
 />
 <div
 title={`Kötelezően választott: ${degreeCreditSummary.mandatoryElectiveCompleted} kr`}
 className="h-full bg-violet-500 transition-all duration-300"
 style={{ width: `${degreeTotalCredits > 0 ? Math.min(100, (degreeCreditSummary.mandatoryElectiveCompleted / degreeTotalCredits) * 100) : 0}%` }}
 />
 <div
 title={`Szabadon választott: ${degreeCreditSummary.electiveCompleted} kr`}
 className="h-full bg-sky-500 transition-all duration-300"
 style={{ width: `${degreeTotalCredits > 0 ? Math.min(100, (degreeCreditSummary.electiveCompleted / degreeTotalCredits) * 100) : 0}%` }}
 />
 </div>
 </div>

 <div className="grid grid-cols-3 gap-2 sm:gap-3">
 <div
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kattints a kötelező kreditszám szerkesztéséhez"
 className={`rounded-xl border p-2.5 sm:p-3.5 flex flex-col justify-between cursor-pointer transition group ${bgCard} hover:border-emerald-400`}
 >
 <div className="flex items-start justify-between gap-1 mb-2">
 <div className="min-w-0">
 <p className="text-[9px] sm:text-[11px] font-bold uppercase text-emerald-500 flex items-center gap-1">
 <span className="whitespace-normal break-words">Kötelező</span>
 <Pencil className="w-2.5 h-2.5 shrink-0 opacity-60 group-hover:opacity-100 transition" />
 </p>
 <p className={`text-sm sm:text-lg font-extrabold mt-0.5 tabular-nums ${textStrong}`}>
 {degreeCreditSummary.mandatoryCompleted}{' '}
 <span className={`text-[10px] sm:text-xs font-semibold ${textMuted}`}>/ {degreeMandatoryCredits}</span>
 </p>
 </div>
 <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-extrabold shrink-0 bg-emerald-500/15 text-emerald-500 tabular-nums">
 {mandatoryCreditPct}%
 </span>
 </div>
 <div>
 <div className={`w-full h-1.5 sm:h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-emerald-500 transition-all duration-300 rounded-full" style={{ width: `${mandatoryCreditPct}%` }} />
 </div>
 <p className={`text-[9px] sm:text-[11px] mt-1 whitespace-normal break-words ${textMuted}`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeMandatoryCredits - degreeCreditSummary.mandatoryCompleted)}</strong> kr.
 </p>
 </div>
 </div>

 <div
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kattints a kötelezően választott kreditszám szerkesztéséhez"
 className={`rounded-xl border p-2.5 sm:p-3.5 flex flex-col justify-between cursor-pointer transition group ${bgCard} hover:border-violet-400`}
 >
 <div className="flex items-start justify-between gap-1 mb-2">
 <div className="min-w-0">
 <p className="text-[9px] sm:text-[11px] font-bold uppercase text-violet-500 flex items-center gap-1">
 <span className="whitespace-normal break-words">Köt. választott</span>
 <Pencil className="w-2.5 h-2.5 shrink-0 opacity-60 group-hover:opacity-100 transition" />
 </p>
 <p className={`text-sm sm:text-lg font-extrabold mt-0.5 tabular-nums ${textStrong}`}>
 {degreeCreditSummary.mandatoryElectiveCompleted}{' '}
 <span className={`text-[10px] sm:text-xs font-semibold ${textMuted}`}>/ {degreeMandatoryElectiveCredits}</span>
 </p>
 </div>
 <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-extrabold shrink-0 bg-violet-500/15 text-violet-500 tabular-nums">
 {mandatoryElectiveCreditPct}%
 </span>
 </div>
 <div>
 <div className={`w-full h-1.5 sm:h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-violet-500 transition-all duration-300 rounded-full" style={{ width: `${mandatoryElectiveCreditPct}%` }} />
 </div>
 <p className={`text-[9px] sm:text-[11px] mt-1 whitespace-normal break-words ${textMuted}`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeMandatoryElectiveCredits - degreeCreditSummary.mandatoryElectiveCompleted)}</strong> kr.
 </p>
 </div>
 </div>

 <div
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kattints a szabadon választott kreditszám szerkesztéséhez"
 className={`rounded-xl border p-2.5 sm:p-3.5 flex flex-col justify-between cursor-pointer transition group ${bgCard} hover:border-sky-400`}
 >
 <div className="flex items-start justify-between gap-1 mb-2">
 <div className="min-w-0">
 <p className="text-[9px] sm:text-[11px] font-bold uppercase text-sky-500 flex items-center gap-1">
 <span className="whitespace-normal break-words">Szab. választott</span>
 <Pencil className="w-2.5 h-2.5 shrink-0 opacity-60 group-hover:opacity-100 transition" />
 </p>
 <p className={`text-sm sm:text-lg font-extrabold mt-0.5 tabular-nums ${textStrong}`}>
 {degreeCreditSummary.electiveCompleted}{' '}
 <span className={`text-[10px] sm:text-xs font-semibold ${textMuted}`}>/ {degreeElectiveCredits}</span>
 </p>
 </div>
 <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-extrabold shrink-0 bg-sky-500/15 text-sky-500 tabular-nums">
 {electiveCreditPct}%
 </span>
 </div>
 <div>
 <div className={`w-full h-1.5 sm:h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-sky-500 transition-all duration-300 rounded-full" style={{ width: `${electiveCreditPct}%` }} />
 </div>
 <p className={`text-[9px] sm:text-[11px] mt-1 whitespace-normal break-words ${textMuted}`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeElectiveCredits - degreeCreditSummary.electiveCompleted)}</strong> kr.
 </p>
 </div>
 </div>
 </div>
 </div>
 </section>
 {academicYearGroups.length > 0 && (
 <section className="mb-8 sm:mb-9">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
 <div className="flex items-start sm:items-center gap-2">
 <Scale className="w-5 h-5 text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
 <div>
 <h2 className={`text-base sm:text-lg font-bold leading-tight ${textStrong}`}>
 Tanéves súlyozott átlag összesítés (Átsorolási határ: {thresholdFormatted})
 </h2>
 <p className={`text-xs mt-0.5 leading-relaxed ${textMuted}`}>
 A tavaszi szemeszter végén az utolsó 2 félév súlyozott átlagának átlaga alapján dől el az ösztöndíjas státusz (a bukott tárgyak nem számítanak bele).
 </p>
 </div>
 </div>
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenThresholdModal(); }}
 title="Átsorolási súlyozott átlag küszöb módosítása szakod szerint"
 className={`self-start sm:self-auto px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-amber-400 border-slate-700 hover:border-amber-400/50'
 : 'bg-white hover:bg-amber-50 text-slate-800 border-slate-200 hover:border-amber-400 shadow-2xs'
 }`}
 >
 <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />
 <span>Küszöb: {thresholdFormatted}</span>
 <Pencil className="w-3 h-3 opacity-70" />
 </button>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 {academicYearGroups.map(group => {
 const barMax = Math.max(5, group.avgWeighted);
 const fillPct = Math.min(100, Math.max(0, (group.avgWeighted / barMax) * 100));
 const thresholdPct = (reclassificationThreshold / barMax) * 100;
 const diffFromThreshold = +(group.avgWeighted - reclassificationThreshold).toFixed(2);

 let badgeClass = '';
 let badgeText = '';
 let barFillClass = '';

 if (group.activeCount === 0) {
 badgeClass = darkMode
 ? 'bg-slate-800 text-slate-400 border border-slate-700'
 : 'bg-slate-100 text-slate-600 border border-slate-200';
 badgeText = 'Még nincs értékelt félév';
 barFillClass = 'bg-slate-400';
 } else if (group.hasTwoActiveSemesters) {
 if (group.isSafe) {
 badgeClass = darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
 : 'bg-emerald-100 text-emerald-800 border border-emerald-300';
 badgeText = `Ösztöndíjas szint (≥ ${thresholdFormatted})`;
 barFillClass = 'bg-emerald-500';
 } else {
 badgeClass = darkMode
 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
 : 'bg-rose-100 text-rose-800 border border-rose-300';
 badgeText = `Önköltséges veszély (< ${thresholdFormatted})`;
 barFillClass = 'bg-rose-500';
 }
 } else {
 if (group.isSafe) {
 badgeClass = darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
 : 'bg-emerald-100 text-emerald-800 border border-emerald-300';
 badgeText = 'Eddig ösztöndíjas szint (1/2 félév)';
 barFillClass = 'bg-emerald-500';
 } else {
 badgeClass = darkMode
 ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
 : 'bg-amber-100 text-amber-800 border border-amber-300';
 badgeText = `${thresholdFormatted} alatt (1/2 félév)`;
 barFillClass = 'bg-amber-400';
 }
 }

 return (
 <div
 key={group.yearKey}
 className={`bge-card-cv rounded-2xl border p-4 sm:p-5 flex flex-col justify-between ${bgCard} ${
  group.activeCount > 0
   ? group.isSafe
    ? 'bge-tone-completed !border-emerald-500/45'
    : group.hasTwoActiveSemesters
     ? 'bge-tone-failed !border-rose-500/55'
     : 'bge-tone-pending !border-amber-400/50'
   : ''
 }`}
 >
 <div>
 <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 sm:mb-4">
 <div>
 <h3 className={`font-extrabold text-base sm:text-lg ${textStrong}`}>
 {group.yearLabel}
 </h3>
 <p className={`text-[11px] ${textMuted}`}>
 Teljesített / felvett kredit: <strong className={textStrong}>{group.totalCompletedCredits} / {group.totalTakenCredits}</strong>
 </p>
 </div>
 <span className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-full whitespace-nowrap ${badgeClass}`}>
 {badgeText}
 </span>
 </div>

 <div className={`p-3 sm:p-3.5 rounded-xl border mb-4 flex items-center justify-between gap-3 ${bgSubCard}`}>
 <div>
 <p className={`text-[10px] sm:text-[11px] font-medium uppercase ${textMuted}`}>
 {group.hasTwoActiveSemesters ? '2 félév súlyozott átlaga' : 'Aktuális súlyozott átlag (1 félév)'}
 </p>
 <div className="flex items-center gap-2 mt-0.5">
 <span className={`text-2xl sm:text-3xl font-extrabold ${textStrong}`}>
 {formatHu(group.avgWeighted, 2)}
 </span>
{group.activeCount > 0 && (
 <span className={`text-xs font-bold ${
 diffFromThreshold >= 0 ? 'text-emerald-500' : 'text-rose-500'
 }`}>
 ({diffFromThreshold >= 0 ? `+${formatHu(diffFromThreshold, 2)}` : formatHu(diffFromThreshold, 2)})
 </span>
 )}
 </div>
 </div>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenThresholdModal(); }}
 title="Kattints az átsorolási határ módosításához"
 className="bg-transparent text-right shrink-0 group/th cursor-pointer"
 >
 <p className={`text-[10px] sm:text-[11px] font-medium uppercase flex items-center justify-end gap-1 ${textMuted}`}>
 Minimum határ <Pencil className="w-2.5 h-2.5" />
 </p>
 <p className={`text-lg font-bold mt-0.5 group-hover/th:text-amber-500 transition ${textStrong}`}>
 {thresholdFormatted}
 </p>
 </button>
 </div>

 <div className="mb-4">
 <div className={`relative isolate w-full h-3 rounded-full overflow-visible ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="w-full h-full rounded-full overflow-hidden">
 <div
 className={`h-full transition-all duration-300 ${barFillClass}`}
 style={{ width: `${fillPct}%` }}
 />
 </div>
 <div
 title={`Átsorolási határ: ${thresholdFormatted} súlyozott átlag`}
 style={{ left: `${thresholdPct}%` }}
 className={`absolute -top-1.5 -bottom-1.5 -translate-x-1/2 w-[3px] rounded-full z-10 ${
 darkMode ? 'bg-white' : 'bg-slate-900'
 }`}
 />
 </div>
 <div className="relative h-4 mt-1.5 text-[10px]">
 <span className={`absolute left-0 ${textMuted}`}>0,00</span>
 <span
 style={{ left: `${thresholdPct}%` }}
 className={`absolute -translate-x-1/2 whitespace-nowrap font-semibold ${textStrong}`}
 >
 Határ: {thresholdFormatted}
 </span>
 <span className={`absolute right-0 ${textMuted}`}>{formatHu(barMax, 2)}</span>
 </div>
 </div>

 <div className="space-y-1.5">
 {group.items.map(item => (
 <button
 key={item.semName}
 type="button"
 onClick={() => navigateWithSlide('semester', item.semName)}
 className={`w-full px-3 py-2.5 sm:py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${bgSubCard} ${
 item.isCurrent
 ? 'bge-tone-pending !border-amber-400/60'
 : 'hover:!border-amber-400/50'
 }`}
 >
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 flex-wrap">
 <p className={`text-xs font-bold whitespace-normal break-words ${textStrong}`}>
 {formatSemesterLabel(item.semName)}
 </p>
 {item.isCurrent && (
 <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold">
 Aktuális
 </span>
 )}
 </div>
 <p className={`text-[11px] ${textMuted}`}>
 {item.stats.osszesTargy > 0
 ? `${item.stats.teljesitettKredit} / ${item.stats.felvettKredit} kredit • KKI: ${item.stats.kki}`
 : 'Még nincs felvett tárgy'}
 </p>
 </div>
 <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg shrink-0 ${
 item.stats.teljesitettKredit === 0
 ? darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600'
 : item.stats.atlagNum >= reclassificationThreshold
 ? darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
 : darkMode ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-100 text-amber-800'
 }`}>
 Átlag: {item.stats.atlag}
 </span>
 </button>
 ))}

 {group.neededSecondSemesterAvg !== null && (
 <div className={`px-3 py-2 rounded-xl border border-dashed flex flex-wrap items-center justify-between gap-1 text-[11px] ${
 darkMode
 ? 'border-slate-700 bg-slate-900/60 text-slate-300'
 : 'border-slate-300 bg-slate-50/70 text-slate-700'
 }`}>
 <span>
 Tavaszi (/2) félévben szükséges súlyozott átlag a {thresholdFormatted}-höz:
 </span>
 <strong className={`font-extrabold shrink-0 ${
 group.neededSecondSemesterAvg > 5 ? 'text-rose-500' : 'text-amber-500'
 }`}>
 min. {formatHu(group.neededSecondSemesterAvg, 2)}
 </strong>
 </div>
 )}
 </div>
 </div>
 </div>
 );
 })}
 </div>
 </section>
 )}

 <div className="flex items-center justify-between gap-3 mb-4">
 <h2 className={`text-base sm:text-lg font-bold ${textStrong}`}>Félévek</h2>
 </div>

 {semesters.length === 0 ? (
 <div className={`border rounded-3xl p-6 sm:p-10 text-center max-w-xl mx-auto my-8 shadow-md space-y-5 ${bgCard}`}>
 <div className="w-14 h-14 rounded-2xl bg-amber-400/20 text-amber-500 border border-amber-400/40 flex items-center justify-center mx-auto shadow-sm">
 <GraduationCap className="w-7 h-7" />
 </div>
 <div className="space-y-2">
 <h3 className={`text-lg sm:text-xl font-extrabold ${textStrong}`}>Még nincs felvett féléved</h3>
 <p className={`text-xs sm:text-sm leading-relaxed ${textMuted}`}>
 Indítsd el a tanulmányi nyilvántartásodat! Kattints az alábbi <strong>Kezdés</strong> gombra az első féléved létrehozásához vagy a korábbi féléveid gyors feltöltéséhez.
 </p>
 </div>
 <div className="pt-1 flex flex-col items-center gap-3">
 <button
 type="button"
 onClick={() => {
 if (!hasAnsweredPastSemestersThisSession) {
 setIsPastSemestersPromptOpen(true);
 } else {
 setNewSemesterStartYear(String(new Date().getFullYear()));
 setNewSemesterSeason(new Date().getMonth() + 1 >= 7 ? 'osz' : 'tavasz');
 setIsSemesterModalOpen(true);
 }
 }}
 className="w-full sm:w-auto min-w-[220px] px-8 py-4 rounded-2xl text-base sm:text-lg font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg shadow-amber-400/25 inline-flex items-center justify-center gap-2.5 transition cursor-pointer"
 >
 <Sparkles className="w-5 h-5 shrink-0" />
 <span>Kezdés</span>
 <ChevronRight className="w-5 h-5 shrink-0" />
 </button>
 <button
 type="button"
 data-no-glass="true"
 onClick={() => setIsPastSemestersPromptOpen(true)}
 className={`text-xs font-semibold underline underline-offset-4 transition cursor-pointer ${
 darkMode ? 'text-slate-400 hover:text-amber-300' : 'text-slate-500 hover:text-amber-600'
 }`}
 >
 Korábbi félévek feltöltése (Neptun Excel import)
 </button>
 </div>
 </div>
 ) : (
 <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
 {semesters.map(sem => {
 const semStats = calcSemesterSummary(sem);
 const isCurrent = isCurrentSemester(sem);
 return (
 <div
 key={sem}
 onClick={() => navigateWithSlide('semester', sem)}
 className={`bge-card-cv rounded-2xl p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between group ${bgCard} ${
 isCurrent
 ? 'bge-tone-pending border-2 !border-amber-400 ring-2 ring-amber-400/20'
 : semStats.osszesTargy > 0 && semStats.teljesitettTargyDb === semStats.osszesTargy
 ? 'bge-tone-completed border !border-emerald-500/55 hover:!border-emerald-400'
 : 'border hover:!border-amber-400/65'
 }`}
 >
 <div>
 <div className="flex items-start justify-between gap-2 mb-4 sm:mb-5">
 <div className="min-w-0">
 {isCurrent && (
 <span className="inline-flex items-center gap-1 px-2.5 py-0.5 mb-1.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-amber-400 text-slate-950">
 <Sparkles className="w-3 h-3" /> Aktuális félév
 </span>
 )}
 <h3 className={`font-extrabold text-base sm:text-lg leading-snug group-hover:text-amber-500 transition ${textStrong}`}>
 {formatSemesterLabel(sem)}
 </h3>
 </div>
 <div className="flex items-center gap-1 shrink-0">
 <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
 }`}>
 {semStats.osszesTargy} tárgy
 </span>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleOpenEditSemester(sem);
 }}
 title="Félév évének / időszakának módosítása"
 className={`p-2 sm:p-1.5 rounded-lg transition cursor-pointer ${
 darkMode
 ? 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
 : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'
 }`}
 >
 <Pencil className="w-4 h-4" />
 </button>
 <button
 data-no-glass="ghost"
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 setSemesterToDelete(sem);
 }}
 title="Félév törlése"
 className={`p-2 sm:p-1.5 rounded-lg transition cursor-pointer ${
 darkMode
 ? 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/15'
 : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
 }`}
 >
 <Trash2 className="w-4 h-4" />
 </button>
 </div>
 </div>

 <div className="space-y-2.5 sm:space-y-3 mb-4 sm:mb-5">
 <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
 <div className={`p-3 sm:p-3.5 rounded-xl border ${bgSubCard}`}>
 <p className={`text-[10px] sm:text-[11px] font-medium uppercase ${textMuted}`}>
 Teljesített / felvett kredit
 </p>
 <p className={`text-lg sm:text-xl font-extrabold mt-1 ${textStrong}`}>
 {semStats.teljesitettKredit} / {semStats.felvettKredit}
 </p>
 </div>
 <div className={`p-3 sm:p-3.5 rounded-xl border ${bgSubCard}`}>
 <p className={`text-[10px] sm:text-[11px] font-medium uppercase ${textMuted}`}>
 Teljesített / összes tárgy
 </p>
 <p className={`text-lg sm:text-xl font-extrabold mt-1 ${
 semStats.osszesTargy > 0 && semStats.teljesitettTargyDb === semStats.osszesTargy
 ? 'text-emerald-500'
 : textStrong
 }`}>
 {semStats.teljesitettTargyDb} / {semStats.osszesTargy}
 </p>
 </div>
 </div>
 <div className={`p-3 sm:p-3.5 rounded-xl border flex items-center justify-between gap-3 ${bgSubCard}`}>
 <div>
 <p className={`text-[10px] sm:text-[11px] font-medium uppercase ${textMuted}`}>
 Korrigált kreditindex
 </p>
 <p className={`text-[10px] mt-0.5 ${textMuted}`}>
 Ösztöndíjakhoz nézik
 </p>
 </div>
 <p className={`text-2xl sm:text-3xl font-extrabold shrink-0 ${textStrong}`}>
 {semStats.kki}
 </p>
 </div>
 </div>
 </div>

 <div className={`pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
 darkMode ? 'border-slate-800' : 'border-slate-100'
 }`}>
 {(() => {
  const reclassInfo = getReclassificationSubInfo(sem, semStats.atlagNum, semStats.teljesitettKredit > 0);
  return (
   <div className={`space-y-0.5 ${textMuted}`}>
    <div>
     Súlyozott átlag: <strong className={textStrong}>{semStats.atlag}</strong> • Aláírás: <strong className={textStrong}>{semStats.alairtDb}/{semStats.osszesTargy}</strong>
    </div>
    <div className="text-[10px]">
     Átsoroláshoz nézik • <strong className={reclassInfo.isSafe ? 'text-emerald-500' : 'text-amber-500'}>{reclassInfo.detailText}</strong>
    </div>
   </div>
  );
 })()}
 <span className="font-semibold text-amber-500 group-hover:translate-x-0.5 transition-transform ml-auto">
 Megnyitás →
 </span>
 </div>
 </div>
 );
 })}
 </section>
 )}

 {appFooter}
 </main>

 </div>
 )}
 />

 <KeepAlivePane
 isActive={!isAnyModalOpen && activeView === 'calendar'}
 slideClass={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
 prewarmKey={userDataLoaded ? 1 : 0}
 render={renderCalendarPage}
 />

 <KeepAlivePane
 isActive={!isAnyModalOpen && activeView === 'menu'}
 slideClass={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
 prewarmKey={userDataLoaded ? 1 : 0}
 render={renderMenuPage}
 />

 {!isAnyModalOpen && activeView === 'subject' && activeSubject && renderSubjectPage()}

 <KeepAlivePane
 isActive={!isAnyModalOpen && activeView === 'semester'}
 slideClass={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
 prewarmKey={userDataLoaded ? 1 : 0}
 render={() => (
 <div>
 <header className={`bge-dashboard-header sticky top-0 z-30 shadow-md border-b backdrop-blur-2xl transition-colors duration-200 ${
 darkMode
 ? 'bg-slate-900/48 text-white border-white/15'
 : 'bg-white/44 text-slate-900 border-white/75'
 }`}>
 <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
 <button
 type="button"
 data-no-glass="true"
 onClick={() => navigateWithSlide('home')}
 className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group min-w-0 bg-transparent border-0 shadow-none"
 >
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-9 sm:h-11 w-auto object-contain shrink-0"
 />
 <div className="min-w-0">
 <h1 className={`font-bold text-sm sm:text-lg leading-tight transition whitespace-normal break-words ${
 darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
 }`}>
 BGE Progress
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold whitespace-normal break-words sm:max-w-xs ${
 darkMode ? 'text-slate-300' : 'text-slate-600'
 }`}>
 {formatSemesterLabel(selectedSemester)}
 </p>
 </div>
 </button>

 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
 <button
 type="button"
 onClick={() => (isSim ? handleResetAndExitSimulator() : setIsSim(true))}
 title={isSim ? 'Szimulátor kikapcsolása és visszaállítás' : '„Mi lenne, ha?” szimulátor mód bekapcsolása'}
 aria-label="Szimulátor mód"
 className={`h-9 sm:h-8 px-2.5 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
 isSim
  ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
  : darkMode
   ? 'bg-slate-800/60 hover:bg-slate-700/75 text-slate-200 border-white/15'
   : 'bg-white/60 hover:bg-amber-50 text-slate-800 border-white/80 shadow-2xs'
 }`}
 >
 <FlaskConical className={`w-3.5 h-3.5 shrink-0 ${isSim ? 'text-slate-950' : 'text-amber-500'}`} />
 <span className="hidden sm:inline">{isSim ? 'Szimulátor BE' : 'Szimulátor'}</span>
 </button>
 {renderTopFeedbackButton(darkMode)}
 {renderNoticeboardBellButton(darkMode)}
 </div>
 </div>

 {isSim && (
 <div className="bg-amber-400 text-slate-950 text-xs font-medium px-3 sm:px-4 py-1.5 text-center">
 <strong>„Mi lenne, ha?” szimulációs mód aktív:</strong> Módosítsd a pontszámokat vagy válassz előre meghatározott jegyet a tárgyak Beállításaiban (nem ment az adatbázisba).
 <button data-no-glass="true" onClick={handleResetAndExitSimulator} className="underline ml-2 font-bold cursor-pointer">
 Visszaállítás
 </button>
 </div>
 )}
 </header>

 <main className="max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-4 pt-5 sm:pt-6 relative z-0 overflow-x-clip">
 {(isCurrentSemester(selectedSemester) || selectedSemester === currentTargetSemester)
  ? renderCountdownBanner()
  : renderMobileNexusBanner('mb-4 sm:mb-5')}
 {isAdmin && semesterSubjects.length > 0 && (
 <div className={`mb-5 px-3.5 sm:px-4 py-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/30 text-amber-100'
 : 'bg-amber-50 border-amber-300 text-slate-800'
 }`}>
 <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm">
 <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
 <span>
 <strong>Admin mód:</strong> A(z) <strong>{formatSemesterLabel(selectedSemester)}</strong> mind a(z) <strong>{semesterSubjects.length}</strong> tárgyát közzéteheted sablonként mások számára.
 </span>
 </div>
 <button
 type="button"
 onClick={handlePublishSemesterTemplates}
 className="px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
 >
 <UploadCloud className="w-4 h-4" /> Félév tárgyainak közzététele sablonként
 </button>
 </div>
 )}

 {semesterSubjects.length === 0 && (
 <div className={`border rounded-2xl p-6 sm:p-8 text-center max-w-xl mx-auto my-8 shadow-sm space-y-3 ${bgCard}`}>
 <h2 className={`text-base font-bold ${textStrong}`}>Ebben a félévben még nincs felvett tárgy</h2>
 <p className={`text-xs sm:text-sm ${textMuted}`}>
 Kattints az alábbi <strong>„+ Új tárgy”</strong> gombra az első tantárgyad felvételéhez!
 </p>
 </div>
 )}

 {semesterSubjects.length > 0 && (() => {
 const hasAnyTodayOrAwaiting = strictlyTodayDueItems.length > 0 || awaitingGradingItems.length > 0;
 const effectiveActionTab =
  todayActionTab === 'awaiting' && awaitingGradingItems.length > 0
   ? 'awaiting'
   : strictlyTodayDueItems.length === 0 && awaitingGradingItems.length > 0
    ? 'awaiting'
    : todayActionTab;
 return (
 <div className="mb-4 sm:mb-5 space-y-2.5">
 {hasAnyTodayOrAwaiting && (
  <div className={`inline-flex p-1 rounded-xl border gap-1 ${bgCard}`}>
   <button
    type="button"
    data-no-glass="ghost"
    onClick={() => { setTodayActionTab('today'); setIsTodayBoxCollapsed(false); }}
    style={
     effectiveActionTab === 'today'
      ? {
         background: 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 100%)',
         color: '#0F172A',
         boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 3px 10px rgba(245,158,11,0.35)'
        }
      : undefined
    }
    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
     effectiveActionTab === 'today'
      ? ''
      : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
    }`}
   >
    <Calendar className="w-3.5 h-3.5" />
    <span>Ma esedékes</span>
    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black inline-flex items-center justify-center ${
     strictlyTodayDueItems.length > 0 && todayCompletedCount === strictlyTodayDueItems.length
      ? effectiveActionTab === 'today'
       ? 'bg-emerald-600 text-white'
       : 'bg-emerald-500/20 text-emerald-500'
      : effectiveActionTab === 'today'
       ? 'bg-slate-950/15 text-slate-950'
       : darkMode ? 'bg-white/10 text-slate-200' : 'bg-slate-200 text-slate-700'
    }`}>
     {strictlyTodayDueItems.length > 0 && todayCompletedCount === strictlyTodayDueItems.length ? (
      <Check className="w-3 h-3 stroke-[3]" />
     ) : (
      strictlyTodayDueItems.length
     )}
    </span>
   </button>
   <button
    type="button"
    data-no-glass="ghost"
    onClick={() => { setTodayActionTab('awaiting'); setIsAwaitingBoxCollapsed(false); }}
    style={
     effectiveActionTab === 'awaiting'
      ? {
         background: 'linear-gradient(180deg, #FB923C 0%, #EA580C 100%)',
         color: '#FFFFFF',
         boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3), 0 3px 10px rgba(234,88,12,0.35)'
        }
      : undefined
    }
    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
     effectiveActionTab === 'awaiting'
      ? ''
      : darkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
    }`}
   >
    <Clock className="w-3.5 h-3.5" />
    <span>Eredményre vár</span>
    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
     effectiveActionTab === 'awaiting' ? 'bg-white/20 text-white' : darkMode ? 'bg-white/10 text-slate-200' : 'bg-slate-200 text-slate-700'
    }`}>
     {awaitingGradingItems.length}
    </span>
   </button>
  </div>
 )}
 <div className="grid grid-cols-1 gap-3 items-stretch">
 {/* MA ESEDÉKES TEENDŐK ABLAK */}
 {(!hasAnyTodayOrAwaiting || effectiveActionTab === 'today') && (
 <section className="min-w-0">
  <div className={`rounded-2xl border overflow-hidden transition-all ${bgCard} ${
   strictlyTodayDueItems.length > 0
    ? todayCompletedCount === strictlyTodayDueItems.length
     ? '!border-emerald-500/50'
     : '!border-amber-400/55'
    : ''
  }`}>
   <button
    data-no-glass="ghost"
    type="button"
    onClick={() => {
     if (strictlyTodayDueItems.length > 0) setIsTodayBoxCollapsed(prev => !prev);
    }}
    aria-expanded={strictlyTodayDueItems.length > 0 ? !isTodayBoxCollapsed : undefined}
    className={`w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5 text-left transition ${
     strictlyTodayDueItems.length > 0 ? 'cursor-pointer' : 'cursor-default'
    }`}
   >
    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
     <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
      strictlyTodayDueItems.length > 0
       ? todayCompletedCount === strictlyTodayDueItems.length
        ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/35'
        : 'bg-amber-400/20 text-amber-500 border border-amber-400/40'
       : darkMode
        ? 'bg-slate-800/80 text-slate-400 border border-white/10'
        : 'bg-slate-100 text-slate-500 border border-slate-200'
     }`}>
      <Calendar className="w-4 h-4" />
     </div>
     <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
       <h2 className={`text-xs sm:text-sm font-extrabold tracking-tight ${textStrong}`}>
        Ma esedékes
       </h2>
       <span className={`text-[11px] font-semibold ${textMuted}`}>
        {todayDisplayHu}
       </span>
       {strictlyTodayDueItems.length > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold ${
         todayCompletedCount === strictlyTodayDueItems.length
          ? darkMode
           ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
           : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
          : darkMode
           ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
           : 'bg-amber-100 text-amber-900 border border-amber-300'
        }`}>
         {todayCompletedCount === strictlyTodayDueItems.length
          ? `Minden rögzítve (${todayCompletedCount}/${strictlyTodayDueItems.length})`
          : `${todayCompletedCount} / ${strictlyTodayDueItems.length} rögzítve`}
        </span>
       )}
      </div>
      {strictlyTodayDueItems.length === 0 && (
       <p className={`text-[11px] sm:text-xs mt-0.5 ${textMuted}`}>
        Mára nincs dátummal megadott előadás, gyakorlat, ZH vagy egyéb tétel.
       </p>
      )}
     </div>
    </div>

    {strictlyTodayDueItems.length > 0 && (
     <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 shrink-0">
      <span className="hidden sm:inline">{isTodayBoxCollapsed ? 'Megnyitás' : 'Összecsukás'}</span>
      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${!isTodayBoxCollapsed ? 'rotate-180' : ''}`} />
     </span>
    )}
   </button>

   {strictlyTodayDueItems.length > 0 && !isTodayBoxCollapsed && (
     <div className={`px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t space-y-2 ${
      darkMode ? 'border-white/10' : 'border-slate-200/80'
     }`}>
      {strictlyTodayDueItems.map((item) => {
       const isSavingThis = savingTodayItemKey === item.key;
       const calendarMetaKey =
        item.kind === 'countdown' ? 'countdown'
        : item.kind === 'joker_zh' ? 'joker'
        : (item.kind === 'auto_exam' || item.badgeLabel === 'Vizsga') ? 'exam'
        : item.kind === 'attendance_practice' ? 'practice'
        : item.kind === 'attendance_lecture' ? 'lecture'
        : (item.kind === 'assessment' && item.category === 'ZH') ? 'zh'
        : (item.kind === 'assessment' && item.category === 'Pluszpont') ? 'bonus'
        : 'other';
       const calMeta = CALENDAR_TYPE_META[calendarMetaKey] || CALENDAR_TYPE_META.other;
       const toneClasses = darkMode ? calMeta.pillDark : calMeta.pillLight;

       if (item.kind === 'countdown') {
        return (
         <div
          key={item.key}
          className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
           darkMode ? 'bg-cyan-500/10 border-cyan-400/35' : 'bg-cyan-50/80 border-cyan-300'
          }`}
         >
          <div className="flex items-center gap-2 min-w-0">
           <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 ${toneClasses}`}>
            {item.badgeLabel}
           </span>
           <div className="min-w-0">
            <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words ${textStrong}`}>
             {item.subjectName}
            </p>
            <p className={`text-[11px] whitespace-normal break-words flex items-center gap-1.5 ${textMuted}`}>
             <span>{item.title}</span>
             {item.time ? (
              <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
               • <Clock className="w-3 h-3 shrink-0" /> {item.time}
              </span>
             ) : (
              <span className="inline-flex items-center gap-0.5 font-bold text-cyan-500">
               • Egész napos
              </span>
             )}
            </p>
           </div>
          </div>

          <CountdownDuePill targetAtMs={item.targetAtMs} isAllDay={item.isAllDay} darkMode={darkMode} />
         </div>
        );
       }

       if (item.kind === 'attendance_practice' || item.kind === 'attendance_lecture') {
        const isLec = item.kind === 'attendance_lecture';
        if (item.isCompleted) {
         const isPres = item.status === 'present';
         return (
          <div
           key={item.key}
           onClick={() => openSubjectPage(item.subjectId, 'attendance', isLec ? 'lecture' : 'practice', `${isLec ? 'att_lec' : 'att_prac'}_${item.subjectId}_${item.sessionIdx}`)}
           className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition ${bgSubCard} ${
            isPres
             ? isLec ? '!border-sky-500/45' : '!border-emerald-500/45'
             : '!border-rose-500/45'
           }`}
          >
           <div className="flex items-center gap-2 min-w-0">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase border shrink-0 ${toneClasses}`}>
             {item.badgeLabel}
            </span>
            <p className={`text-xs font-bold truncate ${textStrong}`}>
             {item.subjectName} <span className={`font-medium ${textMuted}`}>• {item.title}</span>
            </p>
           </div>
           <span className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 ${
            isPres
             ? isLec
              ? 'bg-sky-500/15 text-sky-400 border border-sky-500/35'
              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
             : 'bg-rose-500/15 text-rose-400 border border-rose-500/35'
           }`}>
            {isPres ? <Check className="w-3 h-3 stroke-[2.8]" /> : <X className="w-3 h-3 stroke-[2.8]" />}
            {isPres ? 'Ott voltam' : 'Hiányzás'}
           </span>
          </div>
         );
        }
        return (
         <div
          key={item.key}
          className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${bgSubCard}`}
         >
          <button
           data-no-glass="true"
           type="button"
           onClick={() => openSubjectPage(item.subjectId, 'attendance', isLec ? 'lecture' : 'practice', `${isLec ? 'att_lec' : 'att_prac'}_${item.subjectId}_${item.sessionIdx}`)}
           title="Tantárgy jelenlét fül megnyitása"
           className="flex items-center gap-2 min-w-0 text-left cursor-pointer group bg-transparent"
          >
           <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 ${toneClasses}`}>
            {item.badgeLabel}
           </span>
           <div className="min-w-0">
            <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words group-hover:text-amber-500 transition ${textStrong}`}>
             {item.subjectName}
            </p>
            <p className={`text-[11px] whitespace-normal break-words flex items-center gap-1.5 ${textMuted}`}>
             <span>{item.title}</span>
             {item.time && (
              <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
               • <Clock className="w-3 h-3 shrink-0" /> {item.time}
              </span>
             )}
            </p>
           </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
           <button
            type="button"
            disabled={isSavingThis}
            onClick={() => handleTodayAttendanceToggle(item.subjectId, item.kind, item.sessionIdx, 'present')}
            title="Ott voltam (Jelen)"
            className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-60 ${
             darkMode
              ? 'bg-slate-800/90 text-slate-300 hover:bg-slate-700 border border-white/10'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
           >
            <Check className="w-3.5 h-3.5" /> Ott voltam
           </button>
           <button
            type="button"
            disabled={isSavingThis}
            onClick={() => handleTodayAttendanceToggle(item.subjectId, item.kind, item.sessionIdx, 'absent')}
            title="Nem voltam ott (Hiányzás)"
            className={`flex-1 sm:flex-initial justify-center px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-60 ${
             darkMode
              ? 'bg-slate-800/90 text-slate-300 hover:bg-slate-700 border border-white/10'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
           >
            <X className="w-3.5 h-3.5" /> Hiányzás
           </button>
          </div>
         </div>
        );
       }

       // Assessment row (ZH / Joker ZH / Vizsga / Pluszpont / Egyéb)
       if (item.hasValue) {
        return (
         <div
          key={item.key}
          onClick={() => {
           if (item.kind === 'joker_zh') {
            handleOpenJokerModal();
           } else {
            openSubjectPage(item.subjectId, 'points');
           }
          }}
          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition ${bgSubCard} !border-emerald-500/45 ${
           item.isGroupedUnderAttendance ? 'ml-3 sm:ml-5 border-l-2 border-l-emerald-500/70' : ''
          }`}
         >
          <div className="flex items-center gap-2 min-w-0">
           <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase border shrink-0 ${toneClasses}`}>
            {item.badgeLabel}
           </span>
           <p className={`text-xs font-bold truncate ${textStrong}`}>
            {item.subjectName} <span className={`font-medium ${textMuted}`}>• {item.title}</span>
           </p>
          </div>
          <span className="px-2 py-0.5 rounded-lg text-[11px] font-extrabold tabular-nums inline-flex items-center gap-1 shrink-0 bg-emerald-500/15 text-emerald-500 border border-emerald-500/35">
           <Check className="w-3 h-3 stroke-[2.8]" />
           {formatHu(item.achieved)}{item.max !== null ? ` / ${formatHu(item.max)}` : ''} p
          </span>
         </div>
        );
       }
       return (
        <div
         key={item.key}
         className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${bgSubCard} ${
          item.isGroupedUnderAttendance ? 'ml-3 sm:ml-5 border-l-2 border-l-emerald-500/70' : ''
         } ${
          item.isAwaitingGrading
           ? '!border-orange-500/50'
           : item.kind === 'joker_zh'
            ? '!border-violet-500/50'
            : ''
         }`}
        >
         <button
          data-no-glass="true"
          type="button"
          onClick={() => {
             if (item.kind === 'joker_zh') {
              handleOpenJokerModal();
             } else {
              openSubjectPage(item.subjectId, 'points');
             }
            }}
          title={item.kind === 'joker_zh' ? 'Joker ZH ablak megnyitása' : 'Tantárgy részleteinek megnyitása'}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer group bg-transparent"
         >
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 whitespace-normal break-words ${toneClasses}`}>
           {item.badgeLabel}
          </span>
          <div className="min-w-0">
           <div className="flex items-center gap-1.5 flex-wrap">
            <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words group-hover:text-amber-500 transition ${textStrong}`}>
             {item.subjectName}
            </p>
            {item.isAwaitingGrading && (
             <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${
              darkMode
               ? 'bg-orange-500/25 text-orange-300 border border-orange-400/40'
               : 'bg-orange-100 text-orange-900 border border-orange-300'
             }`}>
              Eredményre vár
             </span>
            )}
           </div>
           <p className={`text-[11px] whitespace-normal break-words flex items-center gap-1.5 flex-wrap ${textMuted}`}>
            <span>{item.title}{item.max !== null ? ` • max ${formatHu(item.max)} p` : ''}</span>
            {item.isAwaitingGrading && item.dateIso && (
             <span className={`inline-flex items-center gap-0.5 font-bold ${
              darkMode ? 'text-orange-300' : 'text-orange-700'
             }`}>
              • <Calendar className="w-3 h-3 shrink-0" /> {item.dateIso.replace(/-/g, '.')}.
             </span>
            )}
            {item.time && (
             <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
              • <Clock className="w-3 h-3 shrink-0" /> {item.time}
             </span>
            )}
           </p>
          </div>
         </button>

         <QuickScoreForm
          item={item}
          isSavingThis={isSavingThis}
          darkMode={darkMode}
          inputStyle={inputStyle}
          textMuted={textMuted}
          variant="today"
          onSave={handleTodayAssessmentScoreSave}
         />
        </div>
       );
      })}
     </div>
    )}

  </div>
 </section>
 )}

 {/* EREDMÉNYRE VÁR ABLAK (korábbi napok pontozatlan tételei) */}
 {hasAnyTodayOrAwaiting && effectiveActionTab === 'awaiting' && (
 <section className="min-w-0">
  <div className={`rounded-2xl border shadow-sm overflow-hidden transition-all ${
   awaitingGradingItems.length > 0
    ? darkMode
     ? 'bg-slate-900/88 border-orange-500/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_10px_26px_rgba(0,0,0,0.36)]'
     : 'bg-white/92 border-orange-400/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_24px_rgba(15,23,42,0.06)]'
    : `${bgCard} opacity-75`
  }`}>
   <button
    data-no-glass="ghost"
    type="button"
    onClick={() => {
     if (awaitingGradingItems.length > 0) setIsAwaitingBoxCollapsed(prev => !prev);
    }}
    aria-expanded={awaitingGradingItems.length > 0 ? !isAwaitingBoxCollapsed : undefined}
    className={`w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5 text-left transition ${
     awaitingGradingItems.length > 0 ? 'cursor-pointer' : 'cursor-default'
    }`}
   >
    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
     <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
      awaitingGradingItems.length > 0
       ? 'bg-orange-500/20 text-orange-500 border border-orange-500/35'
       : darkMode
        ? 'bg-slate-800/80 text-slate-400 border border-white/10'
        : 'bg-slate-100 text-slate-500 border border-slate-200'
     }`}>
      <Clock className="w-4 h-4" />
     </div>
     <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
       <h2 className={`text-xs sm:text-sm font-extrabold tracking-tight ${
        awaitingGradingItems.length > 0 ? textStrong : textMuted
       }`}>
        Eredményre vár
       </h2>
       {awaitingGradingItems.length > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold ${
         darkMode
          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/35'
          : 'bg-orange-100 text-orange-900 border border-orange-300'
        }`}>
         {awaitingGradingItems.length} tétel
        </span>
       )}
      </div>
      <p className={`text-[11px] sm:text-xs mt-0.5 ${textMuted}`}>
       {awaitingGradingItems.length > 0
        ? 'Korábbi napokra ütemezett számonkérések, amelyeknek még nincs beírva az eredménye'
        : 'Jelenleg nincs eredményre váró ZH, vizsga vagy egyéb tétel.'}
      </p>
     </div>
    </div>

    {awaitingGradingItems.length > 0 && (
     <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-500 shrink-0">
      <span className="hidden sm:inline">{isAwaitingBoxCollapsed ? 'Megnyitás' : 'Összecsukás'}</span>
      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${!isAwaitingBoxCollapsed ? 'rotate-180' : ''}`} />
     </span>
    )}
   </button>

   {awaitingGradingItems.length > 0 && !isAwaitingBoxCollapsed && (
     <div className={`px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t space-y-2 ${
      darkMode ? 'border-white/10' : 'border-slate-200/80'
     }`}>
      {awaitingGradingItems.map((item) => {
       const isSavingThis = savingTodayItemKey === item.key;
       const calendarMetaKey =
        item.kind === 'joker_zh' ? 'joker'
        : (item.kind === 'auto_exam' || item.badgeLabel === 'Vizsga') ? 'exam'
        : (item.kind === 'assessment' && item.category === 'ZH') ? 'zh'
        : (item.kind === 'assessment' && item.category === 'Pluszpont') ? 'bonus'
        : 'other';
       const calMeta = CALENDAR_TYPE_META[calendarMetaKey] || CALENDAR_TYPE_META.other;
       const toneClasses = darkMode ? calMeta.pillDark : calMeta.pillLight;

       return (
        <div
         key={item.key}
         className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
          darkMode
           ? 'bg-orange-950/20 border-orange-500/35'
           : 'bg-orange-50/60 border-orange-200'
         }`}
        >
         <button
          data-no-glass="ghost"
          type="button"
          onClick={() => {
           if (item.kind === 'joker_zh') {
            handleOpenJokerModal();
           } else {
            openSubjectPage(item.subjectId, 'points');
           }
          }}
          title={item.kind === 'joker_zh' ? 'Joker ZH ablak megnyitása' : 'Tantárgy részleteinek megnyitása'}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer group bg-transparent"
         >
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 whitespace-normal break-words ${toneClasses}`}>
           {item.badgeLabel}
          </span>
          <div className="min-w-0">
           <div className="flex items-center gap-1.5 flex-wrap">
            <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words group-hover:text-orange-500 transition ${textStrong}`}>
             {item.subjectName}
            </p>
           </div>
           <p className={`text-[11px] whitespace-normal break-words flex items-center gap-1.5 flex-wrap ${textMuted}`}>
            <span>{item.title}{item.max !== null ? ` • max ${formatHu(item.max)} p` : ''}</span>
            {item.dateIso && (
             <span className={`inline-flex items-center gap-0.5 font-bold ${
              darkMode ? 'text-orange-300' : 'text-orange-700'
             }`}>
              • <Calendar className="w-3 h-3 shrink-0" /> {item.dateIso.replace(/-/g, '.')}.
             </span>
            )}
            {item.time && (
             <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
              • <Clock className="w-3 h-3 shrink-0" /> {item.time}
             </span>
            )}
           </p>
          </div>
         </button>

         <QuickScoreForm
          item={item}
          isSavingThis={isSavingThis}
          darkMode={darkMode}
          inputStyle={inputStyle}
          textMuted={textMuted}
          variant="awaiting"
          onSave={handleTodayAssessmentScoreSave}
         />
        </div>
       );
      })}
     </div>
    )}

  </div>
 </section>
 )}
 </div>
 </div>
 );
 })()}

 {(() => {
  const eligibleZhSubjects = (semesterSubjects || []).filter((subj) => {
   if (!subj || subj.disablePointCalc || subj.courseKind === 'exam') return false;
   const zhs = toArraySafe(subj.assessments).filter(a => a && a.category === 'ZH');
   return zhs.length >= 2;
  });
  const shouldShowProminentStatsButton = eligibleZhSubjects.length > 0 && eligibleZhSubjects.every((subj) => {
   const zhs = toArraySafe(subj.assessments).filter(a => a && a.category === 'ZH');
   const gradedCount = zhs.filter((zh) => {
    const v = getEffectiveScore(zh);
    return v !== null && v !== undefined && String(v).trim() !== '' && !isNaN(Number(v));
   }).length;
   const requiredGradedCount = zhs.length >= 3 ? 2 : 1;
   return gradedCount >= requiredGradedCount;
  });

  if (!shouldShowProminentStatsButton) {
   return (
    <div className="mb-4 flex items-center justify-end">
     <button
      type="button"
      onClick={() => setIsSemesterStatsOpen(true)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shadow-xs transition cursor-pointer ${
       isOledMode
        ? 'bg-black hover:bg-slate-950 border-slate-700 hover:border-amber-400/60 text-slate-200'
        : darkMode
         ? 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 hover:border-amber-400/50 text-slate-200'
         : 'bg-white/90 hover:bg-amber-50/70 border-slate-200 hover:border-amber-400 text-slate-800'
      }`}
     >
      <BarChart3 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
      <span>Félév statisztikái</span>
      <ChevronRight className="w-3.5 h-3.5 opacity-75 shrink-0" />
     </button>
    </div>
   );
  }

  return (
   <div className="mb-5">
    <button
     type="button"
     onClick={() => setIsSemesterStatsOpen(true)}
     className={`group relative overflow-hidden w-full px-4 sm:px-5 py-4 sm:py-5 rounded-2xl border-2 shadow-md hover:shadow-lg flex items-center justify-between gap-3 transition-all duration-300 cursor-pointer ${
      isOledMode
       ? 'bg-black hover:bg-slate-950 border-amber-400/55 hover:border-amber-400 text-slate-100'
       : darkMode
        ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/40 hover:from-slate-800/95 hover:to-amber-950/55 border-amber-400/45 hover:border-amber-400/80 text-slate-100'
        : 'bg-gradient-to-r from-white via-amber-50/50 to-amber-100/60 hover:from-amber-50/70 hover:to-amber-100/85 border-amber-400/85 hover:border-amber-500 text-slate-900'
     }`}
    >
     {/* Continuous looping pattern background with statistical icons & BGE logo */}
     <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${
       isOledMode
        ? 'opacity-[0.22] group-hover:opacity-[0.30]'
        : darkMode
         ? 'opacity-[0.15] group-hover:opacity-[0.22]'
         : 'opacity-[0.18] group-hover:opacity-[0.26]'
      }`}
     >
      <div
       className="absolute -inset-x-20 -inset-y-16 flex items-center"
       style={{ transform: 'rotate(-8deg)' }}
      >
       <div className="bge-stats-pattern-track">
        {[0, 1, 2].map((dupIdx) => (
         <div key={dupIdx} className="shrink-0 flex flex-col justify-center gap-2">
          {[0, 1, 2, 3, 4].map((rowIdx) => (
           <div
            key={rowIdx}
            className="flex items-center"
           >
            {Array.from({ length: 24 }, (_, cellIdx) => {
             const kind = (cellIdx + rowIdx * 2) % 4;
             return (
              <span
               key={cellIdx}
               className="w-10 h-7 flex items-center justify-center shrink-0"
              >
               {kind === 0 ? (
                <img
                 src="/logo.png"
                 onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
                 }}
                 alt=""
                 className={`w-5 h-5 object-contain ${isOledMode ? 'grayscale brightness-200 contrast-125' : darkMode ? 'grayscale brightness-150' : 'grayscale brightness-50 contrast-125'}`}
                />
               ) : kind === 1 ? (
                <BarChart3
                 className={`w-4 h-4 ${darkMode ? 'text-amber-300' : 'text-amber-700'}`}
                />
               ) : kind === 2 ? (
                <svg
                 viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 strokeWidth="2"
                 strokeLinecap="round"
                 strokeLinejoin="round"
                 className={`w-4 h-4 ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}
                >
                 <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                 <path d="M22 12A10 10 0 0 0 12 2v10z" />
                </svg>
               ) : (
                <svg
                 viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 strokeWidth="2"
                 strokeLinecap="round"
                 strokeLinejoin="round"
                 className={`w-4 h-4 ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}
                >
                 <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                 <polyline points="16 7 22 7 22 13" />
                </svg>
               )}
              </span>
             );
            })}
           </div>
          ))}
         </div>
        ))}
       </div>
      </div>
     </div>

     <span className="relative z-10 inline-flex items-center gap-3 min-w-0 text-left">
      <span className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center shrink-0 shadow-xs ${
       darkMode
        ? 'bg-amber-400/15 border-amber-400/35 text-amber-400'
        : 'bg-amber-100 border-amber-300 text-amber-600'
      }`}>
       <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />
      </span>
      <span className="min-w-0">
       <span className="block text-sm sm:text-base font-extrabold tracking-tight whitespace-normal break-words ">
        Félév statisztikái
       </span>
       <span className={`block text-[11px] sm:text-xs font-medium whitespace-normal break-words ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
        Jelenlétek, ZH / vizsga eredmények és jegyeloszlás
       </span>
      </span>
     </span>

     <span className={`relative z-10 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 border transition-all duration-300 ${
      darkMode
       ? 'bg-amber-400/15 border-amber-400/35 text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950'
       : 'bg-amber-400/20 border-amber-400/50 text-amber-700 group-hover:bg-amber-400 group-hover:text-slate-950'
     }`}>
      <span>Megnyitás</span>
      <ChevronRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
     </span>
    </button>
   </div>
  );
 })()}

 {/* KOMPAKT KPI SZALAG (Kattintásra Félév statisztikái) */}
 {semesterSubjects.length > 0 && (
  <button
   type="button"
   onClick={() => setIsSemesterStatsOpen(true)}
   title="Kattints a részletes Félév statisztikái megnyitásához"
   className={`w-full mb-4 rounded-2xl border p-2.5 sm:p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left transition hover:border-amber-400/70 cursor-pointer ${bgCard}`}
  >
   <div className={`px-3 py-2 rounded-xl border ${bgSubCard}`}>
    <span className={`text-[10px] font-bold uppercase tracking-wider block ${textMuted}`}>Aláírások</span>
    <span className={`text-sm sm:text-base font-black tabular-nums ${textStrong}`}>
     {kpis.alairtDb} <span className={`text-xs font-semibold ${textMuted}`}>/ {kpis.osszesTargy}</span>
    </span>
   </div>
   <div className={`px-3 py-2 rounded-xl border ${bgSubCard}`}>
    <span className={`text-[10px] font-bold uppercase tracking-wider block ${textMuted}`}>Teljesítve</span>
    <span className="text-sm sm:text-base font-black tabular-nums text-emerald-500">
     {kpis.teljesitettTargyDb} <span className={`text-xs font-semibold ${textMuted}`}>/ {kpis.osszesTargy}</span>
    </span>
   </div>
   <div className={`px-3 py-2 rounded-xl border ${bgSubCard}`}>
    <span className={`text-[10px] font-bold uppercase tracking-wider block ${textMuted}`}>KKI (Ösztöndíj)</span>
    <span className={`text-sm sm:text-base font-black tabular-nums ${textStrong}`}>{kpis.kki}</span>
   </div>
   <div className={`px-3 py-2 rounded-xl border ${bgSubCard}`}>
    <span className={`text-[10px] font-bold uppercase tracking-wider block ${textMuted}`}>Súlyozott átlag</span>
    <span className={`text-sm sm:text-base font-black tabular-nums ${kpis.atlagNum >= reclassificationThreshold ? 'text-emerald-500' : 'text-amber-500'}`}>
     {kpis.atlag}
    </span>
   </div>
  </button>
 )}

 {/* GYORS-ESZKÖZTÁR A TANTÁRGYAK FELETT */}
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
 <div className="flex items-center justify-between gap-2">
 <h2 className={`text-base sm:text-lg font-extrabold ${textStrong}`}>
 Tantárgyak ({semesterSubjects.length})
 </h2>
 <button
  type="button"
  onClick={handleOpenCreateNewSubjectModal}
  className="sm:hidden px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1 shadow-xs transition cursor-pointer"
 >
  <Plus className="w-3.5 h-3.5 stroke-[2.75]" /> Új tárgy
 </button>
 </div>

 <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
 <button
  type="button"
  onClick={handleOpenCreateNewSubjectModal}
  className="hidden sm:inline-flex px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 items-center gap-1.5 shadow-xs transition cursor-pointer"
 >
  <Plus className="w-3.5 h-3.5 stroke-[2.75]" /> Új tárgy
 </button>

 {semesterSubjects.length > 0 && (
  <>
   <button
    type="button"
    onClick={handleOpenAvgCalcModal}
    className={`px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
     darkMode
      ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-400/35'
      : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-300 shadow-2xs'
    }`}
   >
    <Calculator className="w-3.5 h-3.5 shrink-0" />
    <span>Átlagszámoló</span>
   </button>

   <button
    type="button"
    onClick={handleOpenJokerModal}
    className={`px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer relative ${
     pendingJokerInfo
      ? 'bg-violet-600 text-white border-violet-400 shadow-sm'
      : darkMode
       ? 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border-violet-400/35'
       : 'bg-violet-50 hover:bg-violet-100 text-violet-900 border-violet-300 shadow-2xs'
    }`}
   >
    <JokerIcon className="w-3.5 h-3.5 shrink-0" />
    <span>Joker ZH</span>
    {pendingJokerInfo && (
     <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse shrink-0" />
    )}
   </button>
  </>
 )}
 {hasMissingAttendanceDates && (
 <button
 type="button"
 onClick={handleOpenTimetableImportModal}
 title="Neptun órarend Excel importálása a hiányzó jelenléti dátumok és időpontok kitöltéséhez"
 className={`px-3 py-2 sm:py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border-amber-400/45'
 : 'bg-amber-50 hover:bg-amber-100 text-slate-900 border-amber-400/80 shadow-2xs'
 }`}
 >
 <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500 shrink-0" />
 <span>Órarend import</span>
 <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white leading-none">
 {subjectsMissingAttendanceDates.length}
 </span>
 </button>
 )}

 <div data-sort-menu="true" className={`relative ${isSortMenuOpen ? 'z-50' : 'z-20'}`}>
 <button
 type="button"
 onClick={() => setIsSortMenuOpen(prev => !prev)}
 aria-expanded={isSortMenuOpen}
 className={`px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700'
 : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 shadow-2xs'
 }`}
 >
 <ArrowUpDown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
 <span>Rendezés:</span>
 <span className="text-amber-500">{sortModeLabelMap[sortMode] || 'Egyéni sorrend'}</span>
 <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isSortMenuOpen ? 'rotate-180' : ''}`} />
 </button>

 {isSortMenuOpen && (
 <div className={`bge-frosted-dropdown bge-fluid-reveal absolute right-0 mt-2 w-64 rounded-2xl border shadow-2xl p-2 space-y-1 z-50 ${
 darkMode
 ? 'bg-slate-900/82 border-white/15 text-slate-100 backdrop-blur-2xl'
 : 'bg-white/84 border-white/80 text-slate-800 backdrop-blur-2xl'
 }`}>
 {[
 { id: 'az', label: 'A → Z (ABC sorrend)' },
 { id: 'za', label: 'Z → A (fordított ABC)' },
 { id: 'points_desc', label: 'Összesített pont (csökkenő)' },
 { id: 'points_asc', label: 'Összesített pont (növekvő)' }
 ].map(opt => {
 const active = sortMode === opt.id;
 return (
 <button
 data-no-glass="ghost"
 key={opt.id}
 type="button"
 onClick={() => handleSelectSortMode(opt.id)}
 className={`w-full px-3 py-2.5 sm:py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 active
 ? 'bg-amber-400 text-slate-950'
 : darkMode
 ? 'hover:bg-slate-800 text-slate-200'
 : 'hover:bg-slate-100 text-slate-700'
 }`}
 >
 <span>{opt.label}</span>
 {active && <Check className="w-3.5 h-3.5 shrink-0" />}
 </button>
 );
 })}

 <div className={`my-1 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`} />

 <button
 data-no-glass="ghost"
 type="button"
 onClick={handleOpenCustomSortModal}
 className={`w-full px-3 py-2.5 sm:py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
 sortMode === 'custom'
 ? 'bg-amber-400 text-slate-950'
 : darkMode
 ? 'hover:bg-slate-800 text-amber-400'
 : 'hover:bg-amber-50 text-slate-900'
 }`}
 >
 <span className="flex items-center gap-1.5">
 <GripVertical className="w-3.5 h-3.5" />
 Egyéni sorrend beállítása...
 </span>
 {sortMode === 'custom' && <Check className="w-3.5 h-3.5 shrink-0" />}
 </button>
 </div>
 )}
 </div>
 </div>
 </div>

 <section key={`cards-${simpleView ? 'simple' : 'detail'}-${sortMode}`} className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 ${simpleView ? 'gap-2.5 sm:gap-3' : 'gap-3.5 sm:gap-4'}`}>
 {semesterSubjects.map(subj => (
  <SubjectCardItem
   key={subj.id}
   subj={subj}
   st={subjectStatsMap[subj.id] || calcStats(subj)}
   simpleView={simpleView}
   darkMode={darkMode}
   bgCard={bgCard}
   bgSubCard={bgSubCard}
   textStrong={textStrong}
   textMuted={textMuted}
   onOpenSubject={openSubjectPage}
  />
 ))}
 </section>

 {appFooter}
 </main>

 </div>
 )}
 />

 {/* FIX POZÍCIÓJÚ LEBEGŐ GYŰJTŐ GOMBOK AZ ALSÓ NAVIGÁCIÓS SÁV FELETT */}
 {!isAnyModalOpen && (activeView === 'home' ? (
 <div data-home-plus-menu="true" className="fixed bottom-[90px] right-4 sm:bottom-[94px] sm:right-7 z-30 flex flex-col items-end gap-3">
 {(isHomePlusMenuOpen || isHomePlusMenuClosing) && (
 <div className={`bge-liquid-glass-panel ${isHomePlusMenuClosing ? 'bge-liquid-glass-closing' : 'bge-liquid-glass-open'} w-72 sm:w-80 rounded-3xl border p-2.5 sm:p-3 shadow-2xl flex flex-col items-stretch gap-2 ${
 darkMode
 ? 'bg-slate-900/52 border-white/20 ring-1 ring-amber-400/35 text-slate-100 shadow-black/75'
 : 'bg-white/50 border-white/80 ring-1 ring-amber-400/40 text-slate-900 shadow-slate-900/18'
 }`}>
 <button
 type="button"
 onClick={() => {
 closeHomePlusMenuAnimated(() => handleOpenPastSemestersWizard());
 }}
 className={`bge-liquid-item-1 w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition cursor-pointer ${
 darkMode
 ? 'bg-emerald-950/35 hover:bg-emerald-900/45 border-emerald-500/45'
 : 'bg-emerald-50/90 hover:bg-emerald-100/80 border-emerald-300'
 }`}
 >
 <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
 <FastForward className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <p className={`text-xs sm:text-sm font-extrabold leading-tight ${textStrong}`}>
 Múltbéli félévek feltöltése
 </p>
 <p className={`text-[11px] mt-1 leading-snug ${textMuted}`}>
 Neptun Excel importtal vagy kézi beírással a korábbi félévek jegyeihez
 </p>
 </div>
 </button>

 <button
 type="button"
 onClick={() => {
 closeHomePlusMenuAnimated(() => {
 setNewSemesterStartYear(String(new Date().getFullYear()));
 setNewSemesterSeason('osz');
 setIsSemesterModalOpen(true);
 });
 }}
 className={`bge-liquid-item-2 w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700'
 : 'bg-slate-50 hover:bg-amber-50/80 border-slate-200'
 }`}
 >
 <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
 <FolderPlus className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <p className={`text-xs sm:text-sm font-extrabold leading-tight ${textStrong}`}>
 Új félév létrehozása
 </p>
 <p className={`text-[11px] mt-1 leading-snug ${textMuted}`}>
 Egyetlen új szemeszter felvétele évszám és Ősz / Tavasz alapján
 </p>
 </div>
 </button>
 </div>
 )}

 <button
 type="button"
 onClick={toggleHomePlusMenu}
 aria-expanded={isHomePlusMenuOpen && !isHomePlusMenuClosing}
 title="Félév hozzáadása vagy múltbéli félévek feltöltése"
 aria-label="Félév hozzáadása vagy múltbéli félévek feltöltése"
 className={`w-[60px] h-[60px] sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition transform hover:scale-105 active:scale-95 cursor-pointer ${
 isHomePlusMenuOpen
 ? 'bg-slate-900 text-amber-400 border-2 border-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.75)]'
 : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.75)] hover:shadow-[0_0_34px_rgba(251,191,36,0.95)]'
 }`}
 >
 <Plus className={`w-8 h-8 stroke-[2.75] transition-transform duration-200 ${isHomePlusMenuOpen ? 'rotate-45' : ''}`} />
 </button>
 </div>
 ) : null)}

 {/* MÚLTBÉLI FÉLÉVEK FELTÖLTÉSE VARÁZSLÓ MODAL */}
 <AnimatedPresence show={Boolean(isPastSemestersWizardOpen)} variant="modal" duration={240}>
 {isPastSemestersWizardOpen && (() => {
 const totalPastSteps = wizardPastSemesters.length;
 const activePastSem = wizardStepIndex >= 1 ? wizardPastSemesters[wizardStepIndex - 1] : null;
 const activeRows = activePastSem ? (wizardEntriesBySem[activePastSem.code] || []) : [];

 const totalFilledSubjectsAllSteps = wizardPastSemesters.reduce((acc, s) => {
 const rows = wizardEntriesBySem[s.code] || [];
 return acc + rows.filter(r => String(r.name || '').trim() !== '').length;
 }, 0);

 const getWizardGradeBtnStyle = (g, isSelected) => {
 if (g === 1) {
 return isSelected
 ? 'bg-red-600 text-white border-red-600 ring-2 ring-red-400/50 shadow-xs'
 : darkMode
 ? 'bg-red-950/40 hover:bg-red-900/60 text-red-300 border-red-700/60'
 : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300';
 }
 if (g === 2) {
 return isSelected
 ? 'bg-orange-500 text-white border-orange-500 ring-2 ring-orange-300/60 shadow-xs'
 : darkMode
 ? 'bg-orange-950/40 hover:bg-orange-900/60 text-orange-300 border-orange-700/60'
 : 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-300';
 }
 if (g === 3) {
 return isSelected
 ? 'bg-yellow-300 text-slate-950 border-yellow-400 ring-2 ring-yellow-200/70 shadow-xs'
 : darkMode
 ? 'bg-yellow-950/40 hover:bg-yellow-900/60 text-yellow-200 border-yellow-600/60'
 : 'bg-yellow-50 hover:bg-yellow-100 text-yellow-800 border-yellow-300';
 }
 if (g === 4) {
 return isSelected
 ? 'bg-lime-400 text-slate-950 border-lime-500 ring-2 ring-lime-300/70 shadow-xs'
 : darkMode
 ? 'bg-lime-950/40 hover:bg-lime-900/60 text-lime-300 border-lime-700/60'
 : 'bg-lime-50 hover:bg-lime-100 text-lime-800 border-lime-300';
 }
 return isSelected
 ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-400/60 shadow-xs'
 : darkMode
 ? 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-700/60'
 : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300';
 };

 return (
 <div
 data-top-modal={!excelImportTargetSemCode ? 'true' : undefined}
 onClick={() => !isSavingPastSemesters && !isPastSemestersWizardMandatory && setIsPastSemestersWizardOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-4xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
 <FastForward className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">
 Múltbéli félévek gyors feltöltése
 </h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderEmerald}`}>
 {wizardStepIndex === 0
 ? `Aktuális időszak: ${currentSemesterMeta.code} (${currentSemesterMeta.seasonLabel})`
 : `${wizardStepIndex} / ${totalPastSteps}. múltbéli félév • ${activePastSem?.fullLabel}`}
 </p>
 </div>
 </div>
 {!isPastSemestersWizardMandatory && (
 <button
  data-no-glass="true"
 type="button"
 disabled={isSavingPastSemesters}
 onClick={() => setIsPastSemestersWizardOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 )}
 </div>
 {isPastSemestersWizardMandatory && (
 <div className={`px-4 sm:px-6 py-2.5 border-b flex items-center gap-2 text-xs font-semibold shrink-0 ${
 darkMode
 ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
 : 'bg-amber-50 border-amber-200 text-amber-900'
 }`}>
 <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
 <span>
 <strong>Belépési lépés:</strong> Vedd fel a korábbi féléveidet és importáld a tárgyakat (pl. Neptun Excelből 1 kattintással), hogy a kreditjeid és az átlagaid pontosan induljanak!
 </span>
 </div>
 )}

 {wizardStepIndex >= 1 && totalPastSteps > 0 && (
 <div className={`px-3 sm:px-6 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto shrink-0 ${
 darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
 }`}>
 <button
 type="button"
 onClick={() => setWizardStepIndex(0)}
 className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
 : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
 }`}
 >
 Félévszám ({wizardCurrentOrdinal}.)
 </button>
 {wizardPastSemesters.map((pSem, idx) => {
 const stepNum = idx + 1;
 const isCurrentStep = wizardStepIndex === stepNum;
 const filledCount = (wizardEntriesBySem[pSem.code] || []).filter(
 r => String(r.name || '').trim() !== ''
 ).length;
 return (
 <button
 key={pSem.code}
 type="button"
 onClick={() => handleWizardGoToStep(stepNum)}
 className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 flex items-center gap-1 ${
 isCurrentStep
 ? 'bg-emerald-500 text-white shadow-xs'
 : darkMode
 ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
 : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
 }`}
 >
 <span>{pSem.ordinal}. félév ({pSem.code})</span>
 {filledCount > 0 && (
 <span className={`px-1.5 rounded-full text-[10px] ${
 isCurrentStep
 ? 'bg-white/25 text-white'
 : 'bg-emerald-500/20 text-emerald-500'
 }`}>
 {filledCount}
 </span>
 )}
 </button>
 );
 })}
 </div>
 )}

 <div key={`wizard-step-${wizardStepIndex}`} className="bge-step-enter p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0">
 {wizardStepIndex === 0 ? (
 <>
 <div className={`p-3.5 sm:p-4 rounded-xl border space-y-1.5 ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/35 text-amber-100'
 : 'bg-amber-50 border-amber-300 text-slate-800'
 }`}>
 <p className="text-xs sm:text-sm font-extrabold text-amber-500 flex items-center gap-1.5">
 <Calendar className="w-4 h-4 shrink-0" />
 Mai dátum alapján felismert jelenlegi szemeszter:
 </p>
 <p className="text-sm sm:text-base font-extrabold">
 {currentSemesterMeta.code} • {currentSemesterMeta.seasonLabel}
 </p>
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Válaszd ki alább, hogy <strong>most hanyadik félévedben jársz</strong> — ebből automatikusan visszaszámoljuk az összes korábbi őszi és tavaszi félévedet, amelyekhez Neptun Excel fájlból vagy kézzel is betöltheted a tárgyakat!
 </p>
 </div>

 <div>
 <label className={`block text-xs font-bold uppercase tracking-wide mb-2 ${textMuted}`}>
 Hanyadik félévben vagy most?
 </label>
 <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
 {[2, 3, 4, 5, 6, 7, 8].map(ord => {
 const selected = wizardCurrentOrdinal === ord;
 return (
 <button
 key={ord}
 type="button"
 onClick={() => setWizardCurrentOrdinal(ord)}
 className={`py-3 px-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
 selected
 ? 'bg-emerald-500 text-white border-emerald-500 shadow-md scale-[1.03]'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-emerald-50 text-slate-800 border-slate-200'
 }`}
 >
 {ord}. félév
 </button>
 );
 })}
 </div>
 </div>

 {wizardPastSemesters.length > 0 && (
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 ${bgSubCard}`}>
 <div className="flex items-center justify-between gap-2">
 <p className={`text-xs font-extrabold uppercase tracking-wide ${textStrong}`}>
 Visszaszámolt múltbéli félévek ({wizardPastSemesters.length} db):
 </p>
 <span className="text-[11px] font-bold text-emerald-500">
 1. félévtől {wizardCurrentOrdinal - 1}. félévig
 </span>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
 {wizardPastSemesters.map(pSem => (
 <div
 key={pSem.code}
 className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${bgCard}`}
 >
 <div>
 <p className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
 {pSem.fullLabel}
 </p>
 <p className={`text-[11px] ${textMuted}`}>{pSem.seasonLabel}</p>
 </div>
 <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
 {pSem.ordinal}. félév
 </span>
 </div>
 ))}
 </div>
 </div>
 )}
 </>
 ) : activePastSem ? (
 <>
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/40'
 : 'bg-emerald-50/75 border-emerald-300'
 }`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <span className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-500">
 {activePastSem.seasonLabel} • {wizardStepIndex}. / {totalPastSteps} múltbéli félév
 </span>
 <h3 className={`text-base sm:text-lg font-extrabold ${textStrong}`}>
 {activePastSem.fullLabel}
 </h3>
 </div>

 <div className="flex flex-wrap items-center gap-2">
 <button
 type="button"
 onClick={() => handleOpenExcelImportGuide(activePastSem.code)}
 className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm flex items-center gap-1.5 transition cursor-pointer shrink-0"
 >
 <FileSpreadsheet className="w-4 h-4" />
 <span>Excel fájl feltöltése</span>
 </button>

 <button
 type="button"
 onClick={() => handleAddWizardSubjectRow(activePastSem.code)}
 className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white flex items-center gap-1.5 transition cursor-pointer shrink-0"
 >
 <Plus className="w-4 h-4" /> Új tárgy sor
 </button>
 </div>
 </div>

 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Töltsd fel a Neptun Törzslapból kiexportált <strong>.xlsx</strong> fájlt (a tárgy neve, kreditje és a jegy számértéke automatikusan betöltődik), vagy írd be kézzel a tárgyakat alább!
 </p>
 </div>

 {(() => {
  const wizProposal = detectWizardSemSeriesProposal(activePastSem.code);
  if (!wizProposal || dismissedAutoFillSigs[`wiz_${activePastSem.code}`] === wizProposal.signature) return null;
  return (
   <div
    role="region"
    aria-label="Automatikus kitöltés javaslat"
    className={`bge-fluid-reveal rounded-2xl border-2 p-3 sm:p-3.5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
     darkMode
      ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100'
      : 'bg-emerald-50/95 border-emerald-400 text-emerald-950'
    }`}
   >
    <div className="flex items-start gap-2.5 min-w-0">
     <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
      <Sparkles className="w-4 h-4" />
     </div>
     <div className="min-w-0">
      <p className="text-xs sm:text-sm font-extrabold">
       Alkalmazhatja az automatikus kitöltést a kreditszámoknál?
      </p>
      <p className={`text-[11px] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
       A beírt minta alapján {wizProposal.affectedCount} üres sorhoz beírható a(z) <strong>{wizProposal.commonCredits} kredit</strong> érték.
      </p>
     </div>
    </div>
    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
     <button
      type="button"
      onClick={() => {
       setDismissedAutoFillSigs(prev => ({ ...prev, [`wiz_${activePastSem.code}`]: wizProposal.signature }));
       handleApplyWizardSemAutoFill(activePastSem.code, wizProposal);
      }}
      className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white inline-flex items-center gap-1 transition cursor-pointer"
     >
      <Check className="w-3.5 h-3.5" /> Igen
     </button>
     <button
      type="button"
      onClick={() => setDismissedAutoFillSigs(prev => ({ ...prev, [`wiz_${activePastSem.code}`]: wizProposal.signature }))}
      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
       darkMode
        ? 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
        : 'bg-white/90 hover:bg-slate-100 text-slate-700 border-slate-300'
      }`}
     >
      <X className="w-3.5 h-3.5" /> Nem
     </button>
    </div>
   </div>
  );
 })()}

 <div className="space-y-3">
 {activeRows.map((row, rIdx) => {
 const isFail = Number(row.grade) === 1;
 return (
 <div
 key={row.rowId}
 className={`p-3.5 rounded-2xl border space-y-3 transition ${
 isFail
 ? darkMode
 ? 'bg-rose-950/25 border-rose-500/45'
 : 'bg-rose-50/80 border-rose-300'
 : bgSubCard
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className={`text-xs font-extrabold ${textStrong}`}>
 {rIdx + 1}. tantárgy
 </span>
 <div className="flex items-center gap-1.5">
 <button
 type="button"
 onClick={() =>
 handleUpdateWizardSubjectRow(
 activePastSem.code,
 row.rowId,
 'courseType',
 row.courseType === 'mandatory' ? 'mandatory_elective' : row.courseType === 'mandatory_elective' ? 'elective' : 'mandatory'
 )
 }
 className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
 row.courseType === 'elective'
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300'
 : row.courseType === 'mandatory_elective'
 ? darkMode
 ? 'bg-violet-500/15 text-violet-300 border-violet-500/35'
 : 'bg-violet-50 text-violet-700 border-violet-300'
 : darkMode
 ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
 : 'bg-sky-50 text-sky-700 border-sky-300'
 }`}
 >
 {row.courseType === 'elective' ? 'Szab. választott' : row.courseType === 'mandatory_elective' ? 'Köt. választott' : 'Kötelező'}
 </button>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => handleRemoveWizardSubjectRow(activePastSem.code, row.rowId)}
 title="Sor törlése"
 className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition cursor-pointer"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 </div>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
 <div className="sm:col-span-8">
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 Tantárgy neve
 </label>
 <input
 type="text"
 placeholder="Pl. Gazdasági matematika"
 value={row.name}
 onChange={(e) =>
 handleUpdateWizardSubjectRow(activePastSem.code, row.rowId, 'name', e.target.value)
 }
 className={`w-full border rounded-xl px-3 py-2 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div className="sm:col-span-4">
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 Kreditszám
 </label>
 <input
 type="number"
 min="0"
 max="30"
 step="1"
 placeholder="Pl. 6"
 value={row.credits}
 onChange={(e) =>
 handleUpdateWizardSubjectRow(activePastSem.code, row.rowId, 'credits', e.target.value)
 }
 className={`w-full border rounded-xl px-3 py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>
 </div>

 <div>
 <div className="flex items-center justify-between mb-1.5">
 <label className={`text-[11px] font-semibold ${textMuted}`}>
 Elért jegy (X, 2–5)
 </label>
 {isFail && (
 <span className="text-[11px] font-bold text-rose-500">
 X = Tárgy nem lett teljesítve (nem számít az átlagba)
 </span>
 )}
 </div>
 <div className="grid grid-cols-5 gap-1.5">
 {[1, 2, 3, 4, 5].map(g => {
 const selected = Number(row.grade) === g;
 return (
 <button
 key={g}
 type="button"
 onClick={() =>
 handleUpdateWizardSubjectRow(activePastSem.code, row.rowId, 'grade', g)
 }
 className={`py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${getWizardGradeBtnStyle(g, selected)}`}
 >
 {g === 1 ? 'X' : g}
 </button>
 );
 })}
 </div>
 </div>
 </div>
 );
 })}
 </div>

 <button
 type="button"
 onClick={() => handleAddWizardSubjectRow(activePastSem.code)}
 className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border border-dashed flex items-center justify-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'border-slate-700 text-emerald-400 hover:bg-slate-800/70 hover:border-emerald-400/50'
 : 'border-slate-300 text-emerald-700 hover:bg-emerald-50/70 hover:border-emerald-400'
 }`}
 >
 <Plus className="w-4 h-4" /> További tantárgy hozzáadása ehhez a félévhez
 </button>
 </>
 ) : null}
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/75' : 'border-slate-200 bg-slate-50'
 }`}>
 {wizardStepIndex === 0 ? (
 <>
 {isPastSemestersWizardMandatory ? (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => {
 setIsPastSemestersWizardOpen(false);
 setIsPastSemestersWizardMandatory(false);
 setIsPastSemestersPromptOpen(true);
 }}
 className={`px-3.5 py-2 text-xs sm:text-sm rounded-xl inline-flex items-center gap-1 cursor-pointer ${textMuted}`}
 >
 <ChevronLeft className="w-4 h-4" />
 <span>Vissza a kérdéshez</span>
 </button>
 ) : (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsPastSemestersWizardOpen(false)}
 className={`px-4 py-2 text-xs sm:text-sm rounded-xl cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 )}
 <button
 type="button"
 disabled={wizardPastSemesters.length === 0}
 onClick={handleWizardStartStepping}
 className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-white flex items-center gap-1.5 transition cursor-pointer"
 >
 <span>Tovább az 1. félév tárgyaihoz</span>
 <ChevronRight className="w-4 h-4" />
 </button>
 </>
 ) : (
 <>
 <button
 type="button"
 disabled={isSavingPastSemesters}
 onClick={() => handleWizardGoToStep(wizardStepIndex - 1)}
 className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border flex items-center gap-1 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 <ChevronLeft className="w-4 h-4" />
 <span>{wizardStepIndex === 1 ? 'Félévszám' : 'Előző félév'}</span>
 </button>

 <span className={`text-[11px] font-semibold ${textMuted}`}>
 Kitöltött tárgyak: <strong className={textStrong}>{totalFilledSubjectsAllSteps} db</strong>
 </span>

 {wizardStepIndex < totalPastSteps ? (
 <button
 type="button"
 onClick={() => handleWizardGoToStep(wizardStepIndex + 1)}
 className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1 transition cursor-pointer"
 >
 <span>Következő félév ({wizardPastSemesters[wizardStepIndex]?.ordinal}.)</span>
 <ChevronRight className="w-4 h-4" />
 </button>
 ) : (
 <button
 type="button"
 disabled={isSavingPastSemesters || (isPastSemestersWizardMandatory && totalFilledSubjectsAllSteps === 0)}
 title={isPastSemestersWizardMandatory && totalFilledSubjectsAllSteps === 0 ? 'Vegyél fel vagy importálj legalább 1 korábbi tantárgyat a mentéshez!' : undefined}
 onClick={handleSavePastSemestersWizard}
 className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center gap-1.5 shadow-md transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>{isSavingPastSemesters ? 'Mentés...' : 'Összes félév mentése'}</span>
 </button>
 )}
 </>
 )}
 </div>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* NEPTUN EXCEL EXPORT ÚTMUTATÓ & FELTÖLTŐ PÁRBESZÉDABLAK */}
 <AnimatedPresence show={Boolean(excelImportTargetSemCode)} variant="modal" duration={240}>
 {excelImportTargetSemCode && (() => {
 const targetSemObj = wizardPastSemesters.find(s => s.code === excelImportTargetSemCode);
 const targetSemLabel = targetSemObj ? targetSemObj.fullLabel : excelImportTargetSemCode;

 const neptunExportSteps = [
 'Lépj be a Neptunba, és nyisd meg a bal oldali Menü pontot.',
 'Válaszd a Tanulmányok menüpontot.',
 'Kattints a Törzslap almenüre.',
 'Válaszd ki a fenti listából a megfelelő félévet (' + targetSemLabel + ').',
 'A felvett tárgyak táblázat mellett, a Szűrés gomb mellett található 3 db pontra (⋮) kattintva érhető el az Export gomb — töltsd le az Excel (.xlsx) fájlt!'
 ];

 return (
 <div
 data-top-modal="true"
 onClick={() => !isParsingExcel && setExcelImportTargetSemCode(null)}
 className={`fixed inset-0 ${modalBackdrop} z-[60] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <FileSpreadsheet className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">
 Neptun Excel fájl feltöltése
 </h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 Célfélév: {targetSemLabel}
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 disabled={isParsingExcel}
 onClick={() => setExcelImportTargetSemCode(null)}
 className={`p-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/35 text-amber-100'
 : 'bg-amber-50/90 border-amber-300 text-slate-800'
 }`}>
 <div className="flex items-center gap-2">
 <HelpCircle className="w-4 h-4 text-amber-500 shrink-0" />
 <p className="text-xs sm:text-sm font-extrabold text-amber-500">
 Hol tudod kiexportálni az Excel fájlt a Neptunból?
 </p>
 </div>

 <div className={`px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-extrabold leading-relaxed ${
 darkMode
 ? 'bg-slate-900/90 border-slate-700 text-amber-300'
 : 'bg-white border-amber-300 text-slate-900'
 }`}>
 Menü &gt; Tanulmányok &gt; Törzslap &gt; Félév kiválasztása a listából &gt; A felvett tárgyak mellett a szűrés gomb mellett a 3db pontra kattintva érhető el az export gomb.
 </div>

 <ol className="space-y-2 pt-0.5">
 {neptunExportSteps.map((stepTxt, idx) => (
 <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
 <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
 {idx + 1}
 </span>
 <span className={darkMode ? 'text-slate-200' : 'text-slate-700'}>{stepTxt}</span>
 </li>
 ))}
 </ol>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-1.5 text-xs ${bgSubCard}`}>
 <p className={`font-bold ${textStrong}`}>Mit olvas be automatikusan az alkalmazás?</p>
 <p className={textMuted}>
 A letöltött táblázatból kinyerjük a <strong>tárgy nevét</strong>, a <strong>kredit értékét</strong>, a <strong>kötelező / szabadon választott besorolást</strong>, valamint a szöveges érdemjegyből (pl. <em>„Elégséges (2)”</em>, <em>„Jeles (5)”</em>) kizárólag az <strong>1–5 számértéket</strong> (ha az eredmény cella üres, automatikusan <strong>1-esként</strong> olvassa be).
 </p>
 </div>

 {excelImportError && (
 <div className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
 darkMode
 ? 'bg-rose-950/40 border-rose-500/60 text-rose-200'
 : 'bg-rose-50 border-rose-300 text-rose-800'
 }`}>
 <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
 <span>{excelImportError}</span>
 </div>
 )}

 <button
 type="button"
 disabled={isParsingExcel}
 onClick={() => neptunExcelInputRef.current?.click()}
 className="w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <Upload className="w-5 h-5" />
 <span>{isParsingExcel ? 'Excel feldolgozása...' : 'Neptun Excel fájl (.xlsx) kiválasztása és feltöltése'}</span>
 </button>
 </div>

 <div className={`px-4 sm:px-6 py-3 border-t flex justify-end shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/75' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 data-no-glass="true"
 type="button"
 disabled={isParsingExcel}
 onClick={() => setExcelImportTargetSemCode(null)}
 className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 </div>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* NEPTUN ÓRAREND EXCEL IMPORTÁLÁS PÁRBESZÉDABLAK */}
 <AnimatedPresence show={Boolean(isTimetableImportModalOpen)} variant="modal" duration={240}>
 {isTimetableImportModalOpen && (() => {
  const timetableExportSteps = [
   'Lépj be a Neptunba, majd nyomd meg a Menü gombot.',
   'Kattints a Naptár fülre.',
   'Nyomd meg a Naptár kezelése gombot.',
   'Kattints a Naptár exportálása gombra, és exportáld ki az órarendet Excel (.xlsx) formátumban!'
  ];

  const isReviewStep = timetableImportStep === 'review' && Boolean(timetableImportPreview);
  const autoMatchedList = timetableImportPreview?.matched || [];
  const unmatchedSubjectsList = timetableImportPreview?.unmatchedSubjects || [];
  const allExcelCoursesList = timetableImportPreview?.allExcelCourses || [];

  const manualPairedCount = unmatchedSubjectsList.filter(u => {
   const chosen = manualTimetableMap[u.subjectId];
   return chosen && allExcelCoursesList.some(c => c.normalizedName === chosen);
  }).length;
  const totalReadySubjectsCount = autoMatchedList.length + manualPairedCount;

  // Courses already paired automatically or chosen for another subject
  const autoMatchedCourseKeys = new Set(autoMatchedList.map(m => m.excelNormalizedName));

  return (
  <div
   data-top-modal="true"
   onClick={() => !isParsingTimetableExcel && !isSavingTimetableImport && setIsTimetableImportModalOpen(false)}
   className={`fixed inset-0 ${modalBackdrop} z-[60] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
  >
   <div
    onClick={(e) => e.stopPropagation()}
    className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
   >
    <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
     <div className="flex items-center gap-2.5 min-w-0">
      <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
       <FileSpreadsheet className="w-5 h-5" />
      </div>
      <div className="min-w-0">
       <div className="flex items-center gap-2 flex-wrap">
        <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">
         {isReviewStep ? 'Tárgyak párosítása és megerősítés' : 'Neptun órarend importálása (Excel)'}
        </h2>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/40 shrink-0">
         {isReviewStep ? '2 / 2. lépés' : '1 / 2. lépés'}
        </span>
       </div>
       <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
        Aktuális félév: {formatSemesterLabel(selectedSemester)}
        {isReviewStep && timetableImportPreview?.fileName ? ` • ${timetableImportPreview.fileName}` : ''}
       </p>
      </div>
     </div>
     <button
      data-no-glass="true"
      type="button"
      disabled={isParsingTimetableExcel || isSavingTimetableImport}
      onClick={() => setIsTimetableImportModalOpen(false)}
      className={`p-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${modalCloseBtn}`}
     >
      <X className="w-5 h-5" />
     </button>
    </div>

    <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
     {!isReviewStep ? (
      <>
       <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${
        darkMode
         ? 'bg-amber-400/10 border-amber-400/35 text-amber-100'
         : 'bg-amber-50/90 border-amber-300 text-slate-800'
       }`}>
        <div className="flex items-center gap-2">
         <HelpCircle className="w-4 h-4 text-amber-500 shrink-0" />
         <p className="text-xs sm:text-sm font-extrabold text-amber-500">
          Hogyan exportáld ki az órarendet a Neptunból?
         </p>
        </div>

        <div className={`px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-extrabold leading-relaxed ${
         darkMode
          ? 'bg-slate-900/90 border-slate-700 text-amber-300'
          : 'bg-white border-amber-300 text-slate-900'
        }`}>
         Neptun belépés &gt; Menü &gt; Naptár &gt; Naptár kezelése &gt; Naptár exportálása &gt; Excel (.xlsx)
        </div>

        <ol className="space-y-2 pt-0.5">
         {timetableExportSteps.map((stepTxt, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
           <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
            {idx + 1}
           </span>
           <span className={darkMode ? 'text-slate-200' : 'text-slate-700'}>{stepTxt}</span>
          </li>
         ))}
        </ol>
       </div>

       <div className={`p-3.5 rounded-xl border space-y-1.5 text-xs ${bgSubCard}`}>
        <p className={`font-bold ${textStrong}`}>Mit olvas be az alkalmazás?</p>
        <p className={textMuted}>
         Az exportált Excelből kinyerjük a tantárgyak <strong>kezdési dátumát és időpontját</strong> (év, hónap, nap, óra, perc), majd a következő lépésben az automatikusan felismert tárgyak mellett a <strong>eltérő nevű tárgyakat is kézzel párosíthatod</strong> egy legördülő listából.
        </p>
       </div>

       {timetableImportError && (
        <div className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
         darkMode
          ? 'bg-rose-950/40 border-rose-500/60 text-rose-200'
          : 'bg-rose-50 border-rose-300 text-rose-800'
        }`}>
         <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
         <span>{timetableImportError}</span>
        </div>
       )}

       <button
        type="button"
        disabled={isParsingTimetableExcel || isSavingTimetableImport}
        onClick={() => timetableExcelInputRef.current?.click()}
        className="w-full py-3.5 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
       >
        <Upload className="w-5 h-5" />
        <span>
         {isParsingTimetableExcel
          ? 'Órarend elemzése...'
          : 'Neptun órarend Excel (.xlsx) kiválasztása'}
        </span>
       </button>
      </>
     ) : (
      <div className="bge-fluid-reveal space-y-4">
       <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 flex-wrap ${bgSubCard}`}>
        <span className={textMuted}>
         Beolvasott tárgyak az Excelben: <strong className={textStrong}>{allExcelCoursesList.length} db</strong> ({timetableImportPreview.totalEvents} alkalom)
        </span>
        <span className="font-extrabold text-emerald-500">
         Készen áll: {totalReadySubjectsCount} tárgy
        </span>
       </div>

       {/* 1. NEM FELISMERT TÁRGYAK KÉZI PÁROSÍTÁSA */}
       {unmatchedSubjectsList.length > 0 && (
        <div className={`p-3.5 sm:p-4 rounded-2xl border-2 space-y-3 ${
         darkMode
          ? 'bg-amber-400/10 border-amber-400/50'
          : 'bg-amber-50/90 border-amber-300'
        }`}>
         <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
           <p className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
            Nem felismert tárgyak ({unmatchedSubjectsList.length} db) — párosítás az Excelből
           </p>
           <p className={`text-[11px] leading-relaxed ${textMuted}`}>
            Ha egy tárgyadat máshogy nevezted el az appban, mint ahogy a Neptun Excelben szerepel (pl. <em>Üzleti angol</em>), válaszd ki a legördülő listából a hozzá tartozó Excel tárgynevet:
           </p>
          </div>
         </div>

         <div className="space-y-2.5">
          {unmatchedSubjectsList.map((uSubj) => {
           const chosenNorm = manualTimetableMap[uSubj.subjectId] || '';
           const chosenExcelCourse = chosenNorm
            ? allExcelCoursesList.find(c => c.normalizedName === chosenNorm) || null
            : null;
           const otherChosenNorms = new Set(
            Object.entries(manualTimetableMap)
             .filter(([sId, val]) => sId !== uSubj.subjectId && Boolean(val))
             .map(([, val]) => val)
           );

           return (
            <div
             key={uSubj.subjectId}
             className={`p-3 rounded-xl border space-y-2 transition ${
              chosenExcelCourse
               ? darkMode
                ? 'bg-emerald-950/30 border-emerald-500/50'
                : 'bg-white border-emerald-400 shadow-2xs'
               : bgSubCard
             }`}
            >
             <div className="flex items-center justify-between gap-2">
              <span className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words ${textStrong}`}>
               {uSubj.subjectName}
              </span>
              {chosenExcelCourse ? (
               <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-500 border border-emerald-500/35 shrink-0">
                Párosítva
               </span>
              ) : (
               <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-200/80 text-slate-600'
               }`}>
                Nincs párosítva
               </span>
              )}
             </div>

             <div>
              <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${textMuted}`}>
               Excelben felismert tárgy kiválasztása
              </label>
              <select
               value={chosenNorm}
               onChange={(e) => {
                const nextVal = e.target.value;
                setManualTimetableMap(prev => ({
                 ...prev,
                 [uSubj.subjectId]: nextVal
                }));
               }}
               className={`w-full border rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer ${inputStyle}`}
              >
               <option value="">— Nem párosítom (kimarad) —</option>
               {allExcelCoursesList.map((c) => {
                const isAlreadyUsed = autoMatchedCourseKeys.has(c.normalizedName) || otherChosenNorms.has(c.normalizedName);
                const countsLabel = [
                 c.practice.length > 0 ? `${c.practice.length} gyak.` : '',
                 c.lecture.length > 0 ? `${c.lecture.length} ea.` : ''
                ].filter(Boolean).join(', ');
                return (
                 <option key={c.normalizedName} value={c.normalizedName}>
                  {c.name}{countsLabel ? ` (${countsLabel})` : ''}{isAlreadyUsed ? ' • [már párosítva]' : ''}
                 </option>
                );
               })}
              </select>
             </div>

             {chosenExcelCourse && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-0.5">
               {chosenExcelCourse.practice.length > 0 && (
                <span className={`px-2 py-0.5 rounded-md font-bold ${
                 darkMode ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-100 text-amber-900'
                }`}>
                 Gyakorlat: {chosenExcelCourse.practice.length} alkalom ({chosenExcelCourse.practice[0].date}{chosenExcelCourse.practice[0].time ? ` ${chosenExcelCourse.practice[0].time}` : ''} – {chosenExcelCourse.practice[chosenExcelCourse.practice.length - 1].date})
                </span>
               )}
               {chosenExcelCourse.lecture.length > 0 && (
                <span className={`px-2 py-0.5 rounded-md font-bold ${
                 darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-900'
                }`}>
                 Előadás: {chosenExcelCourse.lecture.length} alkalom ({chosenExcelCourse.lecture[0].date}{chosenExcelCourse.lecture[0].time ? ` ${chosenExcelCourse.lecture[0].time}` : ''} – {chosenExcelCourse.lecture[chosenExcelCourse.lecture.length - 1].date})
                </span>
               )}
              </div>
             )}
            </div>
           );
          })}
         </div>
        </div>
       )}

       {/* 2. AUTOMATIKUSAN FELISMERT TÁRGYAK */}
       {autoMatchedList.length > 0 && (
        <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 ${
         darkMode
          ? 'bg-emerald-950/25 border-emerald-500/45'
          : 'bg-emerald-50/75 border-emerald-300'
        }`}>
         <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
           <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
           <p className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words ${textStrong}`}>
            Automatikusan felismert tárgyak ({autoMatchedList.length} db)
           </p>
          </div>
         </div>

         <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {autoMatchedList.map((m) => (
           <div
            key={m.subjectId}
            className={`p-2.5 rounded-xl border flex flex-col gap-1 text-xs ${bgSubCard}`}
           >
            <div className="flex items-center justify-between gap-2">
             <p className={`font-bold whitespace-normal break-words ${textStrong}`}>{m.subjectName}</p>
             {m.excelCourseName && normalizeCourseNameForTimetable(m.excelCourseName) !== normalizeCourseNameForTimetable(m.subjectName) && (
              <span className={`text-[10px] whitespace-normal break-words ${textMuted}`}>
               Excel: {m.excelCourseName}
              </span>
             )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
             {m.practice.length > 0 && (
              <span className={`px-2 py-0.5 rounded-md font-bold ${
               darkMode ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-100 text-amber-900'
              }`}>
               Gyakorlat: {m.practice.length} alkalom ({m.practice[0].date}{m.practice[0].time ? ` ${m.practice[0].time}` : ''} – {m.practice[m.practice.length - 1].date})
              </span>
             )}
             {m.lecture.length > 0 && (
              <span className={`px-2 py-0.5 rounded-md font-bold ${
               darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-900'
              }`}>
               Előadás: {m.lecture.length} alkalom ({m.lecture[0].date}{m.lecture[0].time ? ` ${m.lecture[0].time}` : ''} – {m.lecture[m.lecture.length - 1].date})
              </span>
             )}
            </div>
           </div>
          ))}
         </div>
        </div>
       )}
      </div>
     )}
    </div>

    <div className={`px-4 sm:px-6 py-3 border-t flex items-center justify-between gap-2 shrink-0 ${
     darkMode ? 'border-slate-800 bg-slate-900/75' : 'border-slate-200 bg-slate-50'
    }`}>
     {isReviewStep ? (
      <button
       data-no-glass="true"
       type="button"
       disabled={isParsingTimetableExcel || isSavingTimetableImport}
       onClick={() => {
        setTimetableImportStep('upload');
        setTimetableImportError('');
       }}
       className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
        darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
       }`}
      >
       <ArrowLeft className="w-4 h-4" />
       <span>Másik fájl</span>
      </button>
     ) : (
      <span />
     )}

     <div className="flex items-center gap-2">
      <button
       data-no-glass="true"
       type="button"
       disabled={isParsingTimetableExcel || isSavingTimetableImport}
       onClick={() => setIsTimetableImportModalOpen(false)}
       className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer ${textMuted}`}
      >
       Mégse
      </button>
      {isReviewStep && (
       <button
        type="button"
        disabled={isSavingTimetableImport || totalReadySubjectsCount === 0}
        onClick={handleApplyTimetableImport}
        className="px-4 py-2 text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 rounded-xl flex items-center gap-1.5 shadow-md transition cursor-pointer"
       >
        <Check className="w-4 h-4" />
        <span>
         {isSavingTimetableImport
          ? 'Mentés...'
          : `Megerősítés és hozzárendelés (${totalReadySubjectsCount} tárgy)`}
        </span>
       </button>
      )}
     </div>
    </div>
   </div>
  </div>
  );
 })()}
 </AnimatedPresence>
 {/* APP STATISZTIKA MODAL */}
 <AnimatedPresence show={Boolean(isStatsModalOpen)} variant="modal" duration={240}>
 {isStatsModalOpen && (() => {
 const sortedMajorsWithCounts = BGE_MAJORS.map(m => ({
 id: m.id,
 label: m.label,
 count: Number(appUsersStats.majorCounts?.[m.id] || 0)
 })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'hu'));

 return (
 <div
 data-top-modal="true"
 onClick={() => setIsStatsModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-violet-500 text-white flex items-center justify-center shrink-0">
 <BarChart3 className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">App statisztika</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>BGE Progress élő használati adatok</p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsStatsModalOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-3.5 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {/* 1. REGISZTRÁLTAK + LENYITHATÓ SZAKOK SZERINTI BONTÁS (AZ ÉLŐ MUNKAMENET FELETT) */}
 <div className={`p-4 rounded-2xl border space-y-2.5 ${bgSubCard}`}>
 <div className="flex items-center justify-between">
 <span className={`text-[11px] font-bold uppercase tracking-wide ${textMuted}`}>
 Regisztráltak
 </span>
 <Users className="w-4 h-4 text-sky-500" />
 </div>
 <div className="flex items-baseline justify-between gap-2">
 <p className={`text-2xl sm:text-3xl font-extrabold ${textStrong}`}>
 {statsLoading ? '...' : `${appUsersStats.totalUsers} fő`}
 </p>
 <p className={`text-[11px] ${textMuted}`}>Összes valaha belépett felhasználó</p>
 </div>

 <div className={`pt-2.5 border-t ${darkMode ? 'border-slate-700/80' : 'border-slate-200'}`}>
 <button
 type="button"
 onClick={() => setIsStatsMajorsExpanded(prev => !prev)}
 aria-expanded={isStatsMajorsExpanded}
 className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900/90 hover:bg-slate-900 text-sky-400 border border-slate-700'
 : 'bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 shadow-2xs'
 }`}
 >
 <span className="flex items-center gap-1.5 whitespace-normal break-words ">
 <GraduationCap className="w-4 h-4 shrink-0" />
 <span className="whitespace-normal break-words ">Szakok szerinti bontás</span>
 </span>
 <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isStatsMajorsExpanded ? 'rotate-180' : ''}`} />
 </button>
 </div>

 <AnimatedPresence show={Boolean(isStatsMajorsExpanded)} variant="collapse" duration={220}>
 {isStatsMajorsExpanded && (
 <div className={`pt-2 space-y-2 border-t ${darkMode ? 'border-slate-700/70' : 'border-slate-200/80'}`}>
 <div className="flex items-center justify-between gap-2 px-0.5">
 <p className={`text-[11px] font-extrabold uppercase tracking-wide flex items-center gap-1.5 ${textStrong}`}>
 <span>Regisztráltak szakok szerint</span>
 </p>
 <span className={`text-[11px] font-bold ${textMuted}`}>
 {statsLoading ? '...' : `${appUsersStats.totalUsers} fő összesen`}
 </span>
 </div>

 {statsLoading ? (
 <p className={`text-xs py-2 text-center ${textMuted}`}>Adatok betöltése...</p>
 ) : (
 <div className="space-y-1.5">
 {sortedMajorsWithCounts.map(item => {
 const pct = appUsersStats.totalUsers > 0
 ? Math.round((item.count / appUsersStats.totalUsers) * 100)
 : 0;
 return (
 <div
 key={item.id}
 className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 ${
 item.count > 0
 ? darkMode
 ? 'bg-slate-900/90 border-slate-700'
 : 'bg-white border-slate-200'
 : darkMode
 ? 'bg-slate-900/40 border-slate-800/80 opacity-65'
 : 'bg-white/60 border-slate-200/70 opacity-70'
 }`}
 >
 <div className="min-w-0 flex-1">
 <p className={`text-xs font-bold leading-snug break-words ${textStrong}`}>
 {item.label}
 </p>
 {item.count > 0 && (
 <div className={`w-full h-1.5 rounded-full overflow-hidden mt-1.5 ${
 darkMode ? 'bg-slate-800' : 'bg-slate-100'
 }`}>
 <div
 className="h-full bg-sky-500 rounded-full transition-all duration-300"
 style={{ width: `${Math.max(4, pct)}%` }}
 />
 </div>
 )}
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 {item.count > 0 && (
 <span className={`text-[10px] font-semibold ${textMuted}`}>
 ({pct}%)
 </span>
 )}
 <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
 item.count > 0
 ? darkMode
 ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
 : 'bg-sky-100 text-sky-800 border border-sky-300'
 : darkMode
 ? 'bg-slate-800 text-slate-400'
 : 'bg-slate-100 text-slate-500'
 }`}>
 {item.count} fő
 </span>
 </div>
 </div>
 );
 })}

 {appUsersStats.unknownMajorCount > 0 && (
 <div
 className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2.5 ${
 darkMode
 ? 'bg-slate-900/60 border-slate-800'
 : 'bg-slate-50 border-slate-200'
 }`}
 >
 <span className={`text-xs font-semibold ${textMuted}`}>
 Még nem választott szakot
 </span>
 <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 {appUsersStats.unknownMajorCount} fő
 </span>
 </div>
 )}
 </div>
 )}
 </div>
 )}
 </AnimatedPresence>
 </div>

 {/* 2. RENDSZERES FELHASZNÁLÓK (HETI LEGALÁBB 1-SZER MEGNYITJA) */}
 <div className={`p-4 rounded-2xl border-2 space-y-1.5 ${
 darkMode
 ? 'bg-amber-950/25 border-amber-500/45'
 : 'bg-amber-50/80 border-amber-300'
 }`}>
 <div className="flex items-center justify-between">
 <span className="text-[11px] font-bold uppercase tracking-wide text-amber-500">
 Rendszeres felhasználók
 </span>
 <RefreshCw className="w-4 h-4 text-amber-500" />
 </div>
 <div className="flex items-baseline justify-between gap-2">
 <p className={`text-2xl sm:text-3xl font-extrabold ${textStrong}`}>
 {statsLoading ? '...' : `${appUsersStats.regularUsers} fő`}
 </p>
 <p className={`text-[11px] ${textMuted}`}>Heti legalább 1-szer megnyitja (elmúlt 7 nap)</p>
 </div>
 </div>

 {/* 3. JELENLEG AKTÍV (ÉLŐ MUNKAMENET) */}
 <div className={`p-4 rounded-2xl border-2 space-y-1.5 ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/45'
 : 'bg-emerald-50/70 border-emerald-300'
 }`}>
 <div className="flex items-center justify-between">
 <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-500">
 Jelenleg aktív
 </span>
 <span className="relative flex h-2.5 w-2.5">
 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
 </span>
 </div>
 <div className="flex items-baseline justify-between gap-2">
 <p className={`text-2xl sm:text-3xl font-extrabold ${textStrong}`}>
 {statsLoading ? '...' : `${appUsersStats.activeUsers} fő`}
 </p>
 <p className={`text-[11px] ${textMuted}`}>Éppen most használja az appot</p>
 </div>
 </div>

 <div className={`p-3 rounded-xl border text-xs leading-relaxed ${bgSubCard} ${textMuted}`}>
 A regisztráltak minden egyedi belépett Google-fiókot számolnak, a rendszeres felhasználók azok, akik az elmúlt 7 napban (heti legalább 1-szer) megnyitották az appot, az élő aktív számláló pedig az elmúlt 3 percben aktív munkameneteket mutatja.
 </div>

 <div className="flex justify-end pt-1">
 <button
 type="button"
 onClick={() => setIsStatsModalOpen(false)}
 className="w-full sm:w-auto px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer"
 >
 Bezárás
 </button>
 </div>
 </div>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* ADMIN DASHBOARD MODAL */}
 <AnimatedPresence show={Boolean(isAdmin && isAdminDashboardOpen)} variant="modal" duration={240}>
 <AdminDashboardModal
 isOpen={Boolean(isAdmin && isAdminDashboardOpen)}
 isAdmin={isAdmin}
 onClose={() => setIsAdminDashboardOpen(false)}
 darkMode={darkMode}
 bgSubCard={bgSubCard}
 textStrong={textStrong}
 textMuted={textMuted}
 modalBackdrop={modalBackdrop}
 modalCard={modalCard}
 modalHeader={modalHeader}
 modalHeaderSubtext={modalHeaderSubtext}
 modalCloseBtn={modalCloseBtn}
 />
 </AnimatedPresence>

 {/* SURVEY / KÉRDŐÍV MODAL (ADMIN + KITÖLTÉS) */}
 <SurveyModal
 isOpen={Boolean(surveyModalMode)}
 mode={surveyModalMode}
 onClose={() => setSurveyModalMode(null)}
 onDismissForSession={() => {
  setSurveyDismissedSession(true);
  setSurveyModalMode(null);
 }}
 user={user}
 isAdmin={isAdmin}
 userMajorLabel={userMajorObj?.label || ''}
 surveys={surveysList}
 activeSurvey={activeSurvey}
 completedSurveyIds={completedSurveyIds}
 onSurveySubmitted={handleSurveySubmitted}
 showToast={showToast}
 darkMode={darkMode}
 isOledMode={isOledMode}
 modalBackdrop={modalBackdrop}
 modalCard={modalCard}
 modalHeader={modalHeader}
 modalCloseBtn={modalCloseBtn}
 modalHeaderSubtext={modalHeaderSubtext}
 textStrong={textStrong}
 textMuted={textMuted}
 inputStyle={inputStyle}
 />

 {/* ÁTLAGSZÁMOLÓ MODAL */}
 <AnimatedPresence show={Boolean(isSemesterStatsOpen)} variant="modal" duration={240}>
 {isSemesterStatsOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsSemesterStatsOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-4xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-500 flex items-center justify-center shrink-0">
 <BarChart3 className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Félév statisztikái</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 {formatSemesterLabel(selectedSemester)} • Jelenlétek, ZH-k és jegyeloszlás
 </p>
 </div>
 </div>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsSemesterStatsOpen(false)}
 aria-label="Bezárás"
 className={`p-1.5 bg-transparent border-0 shadow-none cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 pb-8 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
 {/* 0. MIRE FÓKUSZÁLJAK? — PRIORITÁS-NÉZET */}
 {(() => {
  const focusList = [];
  semesterSubjects.forEach((subj) => {
   const st = subjectStatsMap[subj.id];
   if (!st || st.isFailed || st.isSubjectCompleted || st.isGradeOnlyCard) return;
   const cred = Number(subj.credits) || 0;
   const remainingAbsences = st.totalClasses > 0 && st.minAttAlairas > 0
    ? Math.max(0, (st.totalClasses - st.minAttAlairas) - st.absentCount)
    : null;

   // Case 1: Attendance danger (0 or 1 absence left)
   if (remainingAbsences !== null && remainingAbsences <= 1 && st.presentCount < st.minAttAlairas) {
    focusList.push({
     id: `${subj.id}_att`,
     subjectId: subj.id,
     subjectName: subj.name,
     credits: cred,
     score: 100 + cred * 3 - remainingAbsences * 10,
     tone: 'rose',
     badge: remainingAbsences === 0 ? 'Nincs több hiányzás!' : '1 hiányzás maradt',
     reason: `Gyakorlat: ${st.presentCount}/${st.totalClasses} (min. ${st.minAttAlairas} kell az aláíráshoz)`
    });
    return;
   }

   // Case 2: Close to signature
   if (!st.isExamCourse && !st.needsAutoExam && !st.alairasTeljesul && st.alairasHianyzik > 0) {
    focusList.push({
     id: `${subj.id}_sig`,
     subjectId: subj.id,
     subjectName: subj.name,
     credits: cred,
     score: 80 + cred * 3 - Math.min(40, st.alairasHianyzik),
     tone: 'amber',
     badge: `Aláíráshoz +${formatHu(st.alairasHianyzik)} p`,
     reason: `${cred} kredites tárgy • Jelenleg ${formatHu(st.regularOsszElert)} p`
    });
    return;
   }

   // Case 3: Close to next offered/exam grade
   const ms = st.nextOfferedMilestone;
   if (ms && !ms.allMaxed && ms.needed > 0 && ms.needed <= 15) {
    const unit = (st.isExamCourse || st.needsAutoExam) ? '%' : ' p';
    focusList.push({
     id: `${subj.id}_grade`,
     subjectId: subj.id,
     subjectName: subj.name,
     credits: cred,
     score: 60 + cred * 4 - ms.needed * 2,
     tone: 'emerald',
     badge: `${ms.targetGrade}-eshez +${formatHu(ms.needed)}${unit}`,
     reason: `${cred} kredites tárgy • Nagy tét az átlagban`
    });
   }
  });

  const topFocus = focusList.sort((a, b) => b.score - a.score).slice(0, 3);
  if (topFocus.length === 0) return null;

  return (
   <section className={`rounded-2xl border p-4 space-y-3 ${bgSubCard}`}>
    <div className="flex items-center gap-2">
     <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
     <h3 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${textStrong}`}>
      Mire fókuszáljak most?
     </h3>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
     {topFocus.map((f) => (
      <button
       key={f.id}
       type="button"
       onClick={() => {
        setIsSemesterStatsOpen(false);
        openSubjectPage(f.subjectId, f.tone === 'rose' ? 'attendance' : 'points');
       }}
       className={`p-3 rounded-xl border text-left transition hover:border-amber-400 cursor-pointer flex flex-col justify-between gap-1.5 ${bgCard}`}
      >
       <div className="flex items-center justify-between gap-1.5">
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
         f.tone === 'rose'
          ? 'bg-rose-500/15 text-rose-500'
          : f.tone === 'amber'
           ? 'bg-amber-400/20 text-amber-500'
           : 'bg-emerald-500/15 text-emerald-500'
        }`}>
         {f.badge}
        </span>
        <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${textMuted}`} />
       </div>
       <p className={`text-xs sm:text-sm font-extrabold leading-snug ${textStrong}`}>{f.subjectName}</p>
       <p className={`text-[11px] leading-snug ${textMuted}`}>{f.reason}</p>
      </button>
     ))}
    </div>
   </section>
  );
 })()}

 {/* 1. FÉLÉVES ÖSSZESÍTŐ (6 STATISZTIKAI CSEMPE) */}
 <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Aláírások</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.alairtDb} / {kpis.osszesTargy}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>tárgy aláírási szinten</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Teljesített tárgyak</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${
 kpis.osszesTargy > 0 && kpis.teljesitettTargyDb === kpis.osszesTargy
 ? 'text-emerald-500'
 : textStrong
 }`}>{kpis.teljesitettTargyDb} / {kpis.osszesTargy}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>tárgy teljesítve</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Kreditek</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.teljesitettKredit} / {kpis.felvettKredit}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>teljesített / felvett kredit</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Korrigált KI (KKI)</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.kki}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>Ösztöndíjakhoz nézik</p>
 </div>
 {(() => {
  const dashReclass = getReclassificationSubInfo(selectedSemester, kpis.atlagNum, kpis.teljesitettKredit > 0);
  return (
   <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
    <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Súlyozott átlag</p>
    <p className={`text-xl sm:text-2xl font-bold mt-1 ${
     kpis.teljesitettKredit > 0
      ? (kpis.atlagNum >= reclassificationThreshold ? 'text-emerald-500' : 'text-amber-500')
      : textStrong
    }`}>{kpis.atlag}</p>
    <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>Átsoroláshoz nézik</p>
    <p className={`text-[10px] sm:text-[11px] font-bold mt-0.5 ${
     dashReclass.isSafe ? 'text-emerald-500' : 'text-amber-500'
    }`}>{dashReclass.detailText}</p>
   </div>
  );
 })()}
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgSubCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Féléves pontarány</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.pontArany}%</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>
 {kpis.fMax > 0 ? `${kpis.fElert} / ${kpis.fMax} összpont` : `${kpis.fElert} összpont`}
 </p>
 </div>
 </section>

 {/* 2. LEGJOBB & LEGROSSZABB ZH EREDMÉNY */}
 <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div
 onClick={() => {
 if (semesterExtraStats.bestZh) {
 setIsSemesterStatsOpen(false);
 openSubjectPage(semesterExtraStats.bestZh.subjectId, 'points');
 }
 }}
 className={`p-4 rounded-2xl border transition ${
 semesterExtraStats.bestZh ? 'cursor-pointer' : ''
 } ${darkMode ? 'bg-emerald-950/25 border-emerald-500/40 hover:border-emerald-400/70' : 'bg-emerald-50/75 border-emerald-200 hover:border-emerald-400'}`}
 >
 <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
 Legjobb ZH / vizsga eredmény
 </p>
 {semesterExtraStats.bestZh ? (
 <div className="mt-1.5 flex items-end justify-between gap-2">
 <div className="min-w-0">
 <p className={`text-sm font-extrabold whitespace-normal break-words ${textStrong}`}>{semesterExtraStats.bestZh.subjectName}</p>
 <p className={`text-xs ${textMuted}`}>{semesterExtraStats.bestZh.zhTitle}</p>
 </div>
 <div className="text-right shrink-0">
 <p className="text-lg font-black text-emerald-500">
 {semesterExtraStats.bestZh.pct !== null ? `${formatHu(semesterExtraStats.bestZh.pct, 1)}%` : `${formatHu(semesterExtraStats.bestZh.earned)} p`}
 </p>
 <p className={`text-[11px] font-semibold ${textMuted}`}>
 {formatHu(semesterExtraStats.bestZh.earned)}{semesterExtraStats.bestZh.maxPts ? ` / ${formatHu(semesterExtraStats.bestZh.maxPts)} p` : ' p'}
 </p>
 </div>
 </div>
 ) : (
 <p className={`text-xs italic mt-1.5 ${textMuted}`}>Még nincs rögzített ZH vagy vizsga eredmény.</p>
 )}
 </div>

 <div
 onClick={() => {
 if (semesterExtraStats.worstZh) {
 setIsSemesterStatsOpen(false);
 openSubjectPage(semesterExtraStats.worstZh.subjectId, 'points');
 }
 }}
 className={`p-4 rounded-2xl border transition ${
 semesterExtraStats.worstZh ? 'cursor-pointer' : ''
 } ${darkMode ? 'bg-rose-950/25 border-rose-500/40 hover:border-rose-400/70' : 'bg-rose-50/75 border-rose-200 hover:border-rose-400'}`}
 >
 <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-500">
 Legrosszabb ZH / vizsga eredmény
 </p>
 {semesterExtraStats.worstZh ? (
 <div className="mt-1.5 flex items-end justify-between gap-2">
 <div className="min-w-0">
 <p className={`text-sm font-extrabold whitespace-normal break-words ${textStrong}`}>{semesterExtraStats.worstZh.subjectName}</p>
 <p className={`text-xs ${textMuted}`}>{semesterExtraStats.worstZh.zhTitle}</p>
 </div>
 <div className="text-right shrink-0">
 <p className="text-lg font-black text-rose-500">
 {semesterExtraStats.worstZh.pct !== null ? `${formatHu(semesterExtraStats.worstZh.pct, 1)}%` : `${formatHu(semesterExtraStats.worstZh.earned)} p`}
 </p>
 <p className={`text-[11px] font-semibold ${textMuted}`}>
 {formatHu(semesterExtraStats.worstZh.earned)}{semesterExtraStats.worstZh.maxPts ? ` / ${formatHu(semesterExtraStats.worstZh.maxPts)} p` : ' p'}
 </p>
 </div>
 </div>
 ) : (
 <p className={`text-xs italic mt-1.5 ${textMuted}`}>Még nincs rögzített ZH vagy vizsga eredmény.</p>
 )}
 </div>
 </section>

 {/* 2.5 FÉLÉVEK ÖSSZEHASONLÍTÁSA — KKI & ZH / VIZSGA ÁTLAG PONT DIAGRAM */}
 {(() => {
 const selIdx = semesters.indexOf(selectedSemester);
 const chartSemesters = selIdx !== -1 ? semesters.slice(0, selIdx + 1) : semesters;

 const pointsData = chartSemesters.map((semName) => {
 const sum = calcSemesterSummary(semName);
 const semSubjs = subjectsBySemesterMap.get(semName || '') || [];
 const zhPcts = [];

 semSubjs.forEach((subj) => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const assessments = toArraySafe(subj.assessments);
 assessments.filter((a) => a && a.category === 'ZH').forEach((a) => {
 const eff = getEffectiveScore(a);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 const maxPts = a.max !== null && a.max !== undefined && a.max !== '' ? Number(a.max) : 0;
 if (hasScore && maxPts > 0) {
 const bonus = (a.bonusPoints !== null && a.bonusPoints !== undefined && a.bonusPoints !== '' && !isNaN(Number(a.bonusPoints)))
 ? Number(a.bonusPoints)
 : 0;
 const pct = ((Number(eff) + bonus) / maxPts) * 100;
 zhPcts.push(pct);
 }
 });
 if (st.needsAutoExam && st.hasAutoExamScore) {
 zhPcts.push(st.osszElert);
 }
 });

 const avgZhPct = zhPcts.length > 0
 ? +(zhPcts.reduce((acc, v) => acc + v, 0) / zhPcts.length).toFixed(1)
 : null;

 return {
 semName,
 shortLabel: getShortSemesterNavLabel(semName),
 fullLabel: formatSemesterLabel(semName),
 isSelected: semName === selectedSemester,
 kki: Number(sum.kkiNum) || 0,
 hasCredits: sum.felvettKredit > 0,
 avgZhPct,
 zhCount: zhPcts.length
 };
 });

 if (pointsData.length === 0) return null;

 const W = 600;
 const H = 230;
 const padL = 42;
 const padR = 46;
 const padT = 26;
 const padB = 38;
 const plotW = W - padL - padR;
 const plotH = H - padT - padB;

 const maxKkiVal = Math.max(5, ...pointsData.map((d) => Math.ceil(d.kki)));
 const innerPadX = pointsData.length <= 2 ? 95 : pointsData.length === 3 ? 68 : 48;
 const innerPlotW = Math.max(40, plotW - innerPadX * 2);
 const getX = (idx) => (pointsData.length === 1 ? padL + plotW / 2 : padL + innerPadX + (idx / (pointsData.length - 1)) * innerPlotW);
 const getYKki = (val) => padT + plotH - (Math.min(maxKkiVal, Math.max(0, val)) / maxKkiVal) * plotH;
 const getYZh = (pct) => padT + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH;

 const kkiPath = pointsData
 .map((d, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getYKki(d.kki).toFixed(1)}`)
 .join(' ');

 const zhValidPoints = pointsData
 .map((d, idx) => ({ ...d, idx }))
 .filter((d) => d.avgZhPct !== null);

 const zhPath = zhValidPoints
 .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(d.idx).toFixed(1)} ${getYZh(d.avgZhPct).toFixed(1)}`)
 .join(' ');

 const currentPoint = pointsData[pointsData.length - 1];
 const prevPoint = pointsData.length >= 2 ? pointsData[pointsData.length - 2] : null;
 const kkiDiffPrev = prevPoint ? +(currentPoint.kki - prevPoint.kki).toFixed(2) : null;
 const kkiDiffPrevPct = prevPoint && prevPoint.kki > 0
 ? +(((currentPoint.kki - prevPoint.kki) / prevPoint.kki) * 100).toFixed(1)
 : null;

 const prevKkiPoints = pointsData.slice(0, -1);
 const bestPrevKkiPoint = prevKkiPoints.length > 0
 ? prevKkiPoints.reduce((best, cur) => (cur.kki > best.kki ? cur : best), prevKkiPoints[0])
 : null;

 const prevZhPoint = zhValidPoints.length >= 2 && zhValidPoints[zhValidPoints.length - 1].semName === currentPoint.semName
 ? zhValidPoints[zhValidPoints.length - 2]
 : null;
 const zhDiffPrev = (currentPoint.avgZhPct !== null && prevZhPoint)
 ? +(currentPoint.avgZhPct - prevZhPoint.avgZhPct).toFixed(1)
 : null;

 const firstPoint = pointsData.length >= 3 ? pointsData[0] : null;
 const kkiDiffFirst = firstPoint ? +(currentPoint.kki - firstPoint.kki).toFixed(2) : null;

 return (
 <section className={`p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${textStrong}`}>
 Félévek összehasonlítása (KKI & ZH / Vizsga átlag)
 </p>
 <p className={`text-[11px] mt-0.5 ${textMuted}`}>
 A jelenlegi és az előző félévek korrigált kreditindexe (KKI) és átlagos ZH / vizsga eredményei
 </p>
 </div>
 <div className="flex items-center gap-3 text-[11px] font-bold">
 <span className="inline-flex items-center gap-1.5 text-amber-500">
 <span className="w-3 h-2.5 rounded-[3px] bg-amber-500/80 border border-amber-400 inline-block" />
 KKI (0–{maxKkiVal})
 </span>
 <span className="inline-flex items-center gap-1.5 text-sky-500">
 <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" />
 ZH / Vizsga átlag (%)
 </span>
 </div>
 </div>

 <div className={`rounded-xl border p-2 sm:p-3 overflow-x-auto ${darkMode ? 'bg-slate-900/60 border-slate-700/70' : 'bg-white/80 border-slate-200'}`}>
 <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[320px] h-auto select-none" role="img" aria-label="Félévek KKI és ZH / vizsga átlag pont diagram">
 {/* Horizontal grid lines & dual axis labels */}
 {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
 const y = padT + plotH - frac * plotH;
 const kkiTick = formatHu(frac * maxKkiVal, 1);
 const pctTick = `${Math.round(frac * 100)}%`;
 return (
 <g key={frac}>
 <line
 x1={padL}
 y1={y}
 x2={W - padR}
 y2={y}
 stroke={darkMode ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.18)'}
 strokeDasharray={frac === 0 ? undefined : '4 4'}
 strokeWidth="1"
 />
 <text
 x={padL - 8}
 y={y + 3.5}
 textAnchor="end"
 fontSize="10"
 fontWeight="700"
 fill="#f59e0b"
 >
 {kkiTick}
 </text>
 <text
 x={W - padR + 8}
 y={y + 3.5}
 textAnchor="start"
 fontSize="10"
 fontWeight="700"
 fill="#0ea5e9"
 >
 {pctTick}
 </text>
 </g>
 );
 })}

 {/* KKI bars (oszlopdiagram) */}
 {pointsData.map((d, idx) => {
 const cx = getX(idx);
 const cyKki = getYKki(d.kki);
 const barW = pointsData.length <= 3 ? 42 : pointsData.length <= 5 ? 32 : 24;
 const barH = Math.max(0, padT + plotH - cyKki);
 const cyZh = d.avgZhPct !== null ? getYZh(d.avgZhPct) : null;
 const tooClose = cyZh !== null && Math.abs(cyKki - cyZh) < 22;
 const kkiLabelY = tooClose && cyKki >= cyZh ? cyKki + 15 : cyKki - 7;

 return (
 <g key={`bar_${d.semName}`}>
 {barH > 0 && (
 <rect
 x={cx - barW / 2}
 y={cyKki}
 width={barW}
 height={barH}
 rx="6"
 ry="6"
 fill={d.isSelected ? '#f59e0b' : (darkMode ? 'rgba(245,158,11,0.45)' : 'rgba(245,158,11,0.52)')}
 stroke={d.isSelected ? '#fbbf24' : 'rgba(245,158,11,0.75)'}
 strokeWidth={d.isSelected ? '1.8' : '1.2'}
 />
 )}
 <text
 x={cx}
 y={Math.max(12, Math.min(padT + plotH - 4, kkiLabelY))}
 textAnchor="middle"
 fontSize="10.5"
 fontWeight="800"
 fill="#f59e0b"
 stroke={darkMode ? '#0f172a' : '#ffffff'}
 strokeWidth="3"
 paintOrder="stroke"
 >
 {formatHu(d.kki, 2)}
 </text>

 {/* X-axis semester label */}
 <text
 x={cx}
 y={H - 12}
 textAnchor="middle"
 fontSize="10.5"
 fontWeight={d.isSelected ? '800' : '600'}
 fill={d.isSelected ? (darkMode ? '#fbbf24' : '#b45309') : (darkMode ? '#94a3b8' : '#64748b')}
 >
 {d.shortLabel}
 </text>
 </g>
 );
 })}

 {/* ZH / Exam avg connecting line (vonaldiagram) */}
 {zhValidPoints.length >= 2 && (
 <path
 d={zhPath}
 fill="none"
 stroke="#0ea5e9"
 strokeWidth="2.8"
 strokeLinecap="round"
 strokeLinejoin="round"
 opacity="0.95"
 />
 )}

 {/* ZH / Exam avg dots & labels on top */}
 {pointsData.map((d, idx) => {
 if (d.avgZhPct === null) return null;
 const cx = getX(idx);
 const cyKki = getYKki(d.kki);
 const cyZh = getYZh(d.avgZhPct);
 const tooClose = Math.abs(cyKki - cyZh) < 22;
 const zhLabelY = tooClose && cyZh > cyKki ? cyZh + 17 : cyZh - 11;

 return (
 <g key={`zh_${d.semName}`}>
 <circle
 cx={cx}
 cy={cyZh}
 r={d.isSelected ? 6 : 4.8}
 fill="#0ea5e9"
 stroke={darkMode ? '#0f172a' : '#ffffff'}
 strokeWidth="2"
 />
 <text
 x={cx}
 y={Math.max(12, Math.min(padT + plotH - 4, zhLabelY))}
 textAnchor="middle"
 fontSize="10.5"
 fontWeight="800"
 fill="#0ea5e9"
 stroke={darkMode ? '#0f172a' : '#ffffff'}
 strokeWidth="3"
 paintOrder="stroke"
 >
 {formatHu(d.avgZhPct, 1)}%
 </text>
 </g>
 );
 })}
 </svg>
 </div>

 {/* Összehasonlító elemzés / szöveges kiemelések */}
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
 {/* KKI összehasonlítás */}
 <div className={`p-3 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200'}`}>
 <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-500">
 KKI összehasonlítás
 </p>
 {prevPoint ? (
 <p className={`leading-relaxed ${textStrong}`}>
 {kkiDiffPrev > 0 ? (
 <>
 <span className="font-extrabold text-emerald-500">+{formatHu(kkiDiffPrev, 2)}</span>
 {kkiDiffPrevPct !== null && <span className="text-emerald-500 font-bold"> (+{formatHu(kkiDiffPrevPct, 1)}%)</span>}
 {' '}jobb az előző ({prevPoint.shortLabel}) félévnél ({formatHu(prevPoint.kki, 2)} → {formatHu(currentPoint.kki, 2)}).
 </>
 ) : kkiDiffPrev < 0 ? (
 <>
 <span className="font-extrabold text-rose-500">{formatHu(kkiDiffPrev, 2)}</span>
 {kkiDiffPrevPct !== null && <span className="text-rose-500 font-bold"> ({formatHu(kkiDiffPrevPct, 1)}%)</span>}
 {' '}alacsonyabb az előző ({prevPoint.shortLabel}) félévnél ({formatHu(prevPoint.kki, 2)} → {formatHu(currentPoint.kki, 2)}).
 </>
 ) : (
 <>Pontosan megegyezik az előző ({prevPoint.shortLabel}) félév KKI-jével ({formatHu(currentPoint.kki, 2)}).</>
 )}
 </p>
 ) : (
 <p className={`leading-relaxed ${textMuted}`}>
 Jelenlegi KKI: <strong className={textStrong}>{formatHu(currentPoint.kki, 2)}</strong>. Több félév felvétele után itt látod majd a félévek közötti különbséget.
 </p>
 )}

 {bestPrevKkiPoint && (
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 {currentPoint.kki > bestPrevKkiPoint.kki ? (
 <>
 Eddigi legjobb féléved! <strong className="text-emerald-500">+{formatHu(+(currentPoint.kki - bestPrevKkiPoint.kki).toFixed(2), 2)}</strong>-dal jobb a korábbi rekordnál ({bestPrevKkiPoint.shortLabel}: {formatHu(bestPrevKkiPoint.kki, 2)}).
 </>
 ) : currentPoint.kki < bestPrevKkiPoint.kki ? (
 <>
 A legjobb eddigi féléved ({bestPrevKkiPoint.shortLabel}: <strong className={textStrong}>{formatHu(bestPrevKkiPoint.kki, 2)}</strong>) <strong className="text-amber-500">{formatHu(+(bestPrevKkiPoint.kki - currentPoint.kki).toFixed(2), 2)}</strong>-dal magasabb a jelenleginél.
 </>
 ) : (
 <>Beállítottad a korábbi KKI rekordodat ({bestPrevKkiPoint.shortLabel}: {formatHu(bestPrevKkiPoint.kki, 2)})!</>
 )}
 </p>
 )}

 {firstPoint && kkiDiffFirst !== null && (
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Az 1. félévhez képest ({formatHu(firstPoint.kki, 2)}):{' '}
 <strong className={kkiDiffFirst > 0 ? 'text-emerald-500' : kkiDiffFirst < 0 ? 'text-rose-500' : textStrong}>
 {kkiDiffFirst > 0 ? `+${formatHu(kkiDiffFirst, 2)}` : formatHu(kkiDiffFirst, 2)}
 </strong>
 </p>
 )}
 </div>

 {/* ZH / Vizsga átlag összehasonlítás */}
 <div className={`p-3 rounded-xl border space-y-1.5 ${darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200'}`}>
 <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-500">
 ZH / Vizsga átlag összehasonlítás
 </p>
 {currentPoint.avgZhPct !== null ? (
 <>
 {prevZhPoint && zhDiffPrev !== null ? (
 <p className={`leading-relaxed ${textStrong}`}>
 {zhDiffPrev > 0 ? (
 <>
 <span className="font-extrabold text-emerald-500">+{formatHu(zhDiffPrev, 1)} százalékponttal</span> jobb, mint a(z) {prevZhPoint.shortLabel} átlaga ({formatHu(prevZhPoint.avgZhPct, 1)}% → {formatHu(currentPoint.avgZhPct, 1)}%).
 </>
 ) : zhDiffPrev < 0 ? (
 <>
 <span className="font-extrabold text-rose-500">{formatHu(zhDiffPrev, 1)} százalékponttal</span> gyengébb, mint a(z) {prevZhPoint.shortLabel} átlaga ({formatHu(prevZhPoint.avgZhPct, 1)}% → {formatHu(currentPoint.avgZhPct, 1)}%).
 </>
 ) : (
 <>Megegyezik a(z) {prevZhPoint.shortLabel} ZH / vizsga átlagával ({formatHu(currentPoint.avgZhPct, 1)}%).</>
 )}
 </p>
 ) : (
 <p className={`leading-relaxed ${textStrong}`}>
 Jelenlegi átlag: <span className="font-extrabold text-sky-500">{formatHu(currentPoint.avgZhPct, 1)}%</span> ({currentPoint.zhCount} értékelt ZH / vizsga alapján).
 </p>
 )}
 {!prevZhPoint && (
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 A korábbi félévekben nincs rögzített ZH / vizsga pontszám az összehasonlításhoz.
 </p>
 )}
 </>
 ) : (
 <p className={`leading-relaxed ${textMuted}`}>
 Ebben a félévben még nincs rögzített, max ponttal rendelkező ZH vagy vizsga eredmény.
 </p>
 )}
 </div>
 </div>
 </section>
 );
 })()}

 {/* 3. MEGAJÁNLOTT / VÉGLEGES JEGYEK ELOSZLÁSA */}
 <section className={`p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <div className="flex items-center justify-between gap-2">
 <p className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${textStrong}`}>
 Megajánlott / végleges jegyek eloszlása
 </p>
 <span className={`text-[11px] font-bold ${textMuted}`}>
 {semesterExtraStats.totalSubjects} tárgy
 </span>
 </div>
 <div className="space-y-2">
 {[
 { key: 5, label: '5 (Jeles)', bar: 'bg-emerald-500', badge: 'bg-emerald-600 text-white' },
 { key: 4, label: '4 (Jó)', bar: 'bg-lime-400', badge: 'bg-lime-400 text-slate-950' },
 { key: 3, label: '3 (Közepes)', bar: 'bg-yellow-300', badge: 'bg-yellow-300 text-slate-950' },
 { key: 2, label: '2 (Elégséges)', bar: 'bg-orange-500', badge: 'bg-orange-500 text-white' },
 { key: 'failed', label: 'X (Nincs teljesítve)', bar: 'bg-rose-500', badge: 'bg-rose-600 text-white' },
 { key: 'pending', label: 'Folyamatban / Vizsga', bar: 'bg-slate-400', badge: darkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-200 text-slate-700' }
 ].map((row) => {
 const item = semesterExtraStats.gradeDist[row.key] || { count: 0, credits: 0 };
 const pct = semesterExtraStats.totalSubjects > 0
 ? Math.round((item.count / semesterExtraStats.totalSubjects) * 100)
 : 0;
 return (
 <div key={String(row.key)} className="space-y-1">
 <div className="flex items-center justify-between gap-2 text-xs">
 <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${row.badge}`}>
 {row.label}
 </span>
 <span className={`font-bold ${textStrong}`}>
 {item.count} db <span className={`font-normal ${textMuted}`}>({item.credits} kr. • {pct}%)</span>
 </span>
 </div>
 <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className={`h-full rounded-full transition-all duration-300 ${row.bar}`} style={{ width: `${pct}%` }} />
 </div>
 </div>
 );
 })}
 </div>
 </section>

 {/* 4. GYAKORLATOK & ELŐADÁSOK JELENLÉTE (KÜLÖN GÖRGETHETŐ SZEKCIÓK) */}
 <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
 {/* GYAKORLATOK JELENLÉTE */}
 <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${bgSubCard}`}>
 <div className="space-y-2">
 <div className="flex items-start justify-between gap-2">
 <div>
 <p className="text-xs font-extrabold uppercase tracking-wide text-amber-500">
 Gyakorlatok jelenléte
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-2xl font-extrabold ${textStrong}`}>
 {semesterAttendanceSummary.practicePct !== null ? `${semesterAttendanceSummary.practicePct}%` : '—'}
 </span>
 <span className={`text-xs ${textMuted}`}>
 {semesterAttendanceSummary.totalPracticePresent} / {semesterAttendanceSummary.totalPracticeClasses} alkalom
 </span>
 </div>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] font-bold">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700'}`}>
 Hiányzás: {semesterAttendanceSummary.totalPracticeAbsent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
 Hátra: {semesterAttendanceSummary.practiceRemaining}
 </span>
 </div>
 </div>
 <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${semesterAttendanceSummary.practicePct ?? 0}%` }} />
 </div>
 </div>

 {(semesterAttendanceSummary.practiceRows || []).length > 0 ? (
 <div className={`space-y-1.5 pt-2 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
 {(semesterAttendanceSummary.practiceRows || []).map((it) => (
 <button
 key={`stat_prac_${it.id}`}
 type="button"
 onClick={() => {
 setIsSemesterStatsOpen(false);
 openSubjectPage(it.id, 'attendance', 'practice');
 }}
 className={`w-full text-left px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
 darkMode ? 'bg-slate-900/70 border-slate-800 hover:border-amber-400/50' : 'bg-white border-slate-200 hover:border-amber-400'
 }`}
 >
 <span className={`font-bold whitespace-normal break-words flex items-center gap-1.5 ${textStrong}`}>
 <span className="whitespace-normal break-words ">{it.name}</span>
 {it.hasReachedMegajanlottAttendance ? (
 <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" title="Megajánlott jelenléti minimum teljesült" />
 ) : it.hasReachedAlairasAttendance ? (
 <CheckCircle2 className="w-3.5 h-3.5 text-sky-500 shrink-0" title="Aláírási jelenléti minimum teljesült" />
 ) : null}
 </span>
 <span className="shrink-0 font-bold text-[11px] flex items-center gap-1.5">
 <span className={it.attendanceAlairasPossible ? 'text-emerald-500' : 'text-rose-500'}>{it.practicePresent}/{it.practiceTotal}</span>
 <span className={textMuted}>• -{it.practiceAbsent}</span>
 </span>
 </button>
 ))}
 </div>
 ) : (
 <p className={`text-xs italic ${textMuted}`}>Nincs gyakorlati jelenléttel rendelkező tárgy.</p>
 )}
 </div>

 {/* ELŐADÁSOK JELENLÉTE */}
 <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${bgSubCard}`}>
 <div className="space-y-2">
 <div className="flex items-start justify-between gap-2">
 <div>
 <p className="text-xs font-extrabold uppercase tracking-wide text-sky-500">
 Előadások jelenléte
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-2xl font-extrabold ${textStrong}`}>
 {semesterAttendanceSummary.lecturePct !== null ? `${semesterAttendanceSummary.lecturePct}%` : '—'}
 </span>
 <span className={`text-xs ${textMuted}`}>
 {semesterAttendanceSummary.totalLecturePresent} / {semesterAttendanceSummary.totalLectureClasses} alkalom
 </span>
 </div>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] font-bold">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700'}`}>
 Hiányzás: {semesterAttendanceSummary.totalLectureAbsent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
 Hátra: {semesterAttendanceSummary.lectureRemaining}
 </span>
 </div>
 </div>
 <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-sky-500 transition-all duration-300" style={{ width: `${semesterAttendanceSummary.lecturePct ?? 0}%` }} />
 </div>
 </div>

 {(semesterAttendanceSummary.lectureRows || []).length > 0 ? (
 <div className={`space-y-1.5 pt-2 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
 {(semesterAttendanceSummary.lectureRows || []).map((it) => (
 <button
 key={`stat_lec_${it.id}`}
 type="button"
 onClick={() => {
 setIsSemesterStatsOpen(false);
 openSubjectPage(it.id, 'attendance', 'lecture');
 }}
 className={`w-full text-left px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
 darkMode ? 'bg-slate-900/70 border-slate-800 hover:border-sky-400/50' : 'bg-white border-slate-200 hover:border-sky-400'
 }`}
 >
 <span className={`font-bold whitespace-normal break-words ${textStrong}`}>{it.name}</span>
 <span className="shrink-0 font-bold text-[11px] flex items-center gap-1.5">
 <span className="text-sky-500">{it.lecturePresent}/{it.lectureTotal}</span>
 <span className={textMuted}>• -{it.lectureAbsent}</span>
 </span>
 </button>
 ))}
 </div>
 ) : (
 <p className={`text-xs italic ${textMuted}`}>Nincs előadás jelenléttel rendelkező tárgy.</p>
 )}
 </div>
 </section>

 {/* 5. ZH EREDMÉNYEK & ÖSSZ TELJESÍTÉS (KÜLÖN GÖRGETHETŐ SZEKCIÓ) */}
 <section className={`p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <div className="flex items-start justify-between gap-2 flex-wrap">
 <div>
 <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-500">
 ZH és vizsga eredmények & össz teljesítés
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-2xl font-extrabold ${textStrong}`}>
 {semesterZhSummary.overallPct !== null ? `${formatHu(semesterZhSummary.overallPct, 1)}%` : '—'}
 </span>
 <span className={`text-xs ${textMuted}`}>
 {formatHu(semesterZhSummary.totalEarned)} / {semesterZhSummary.totalMax > 0 ? formatHu(semesterZhSummary.totalMax) : '—'} p
 </span>
 </div>
 </div>
 <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
 {semesterZhSummary.gradedZhCount} / {semesterZhSummary.totalZhCount} megírva
 </span>
 </div>

 <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${semesterZhSummary.overallPct ?? 0}%` }} />
 </div>

 {semesterZhSummary.rows.length > 0 ? (
 <div className={`pt-2 px-1 sm:px-1.5 border-t overflow-x-auto ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
 <table className="w-full text-left border-separate border-spacing-y-0.5 text-xs tabular-nums">
 <thead>
 <tr className={`text-[10px] uppercase ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 <th className="py-1.5 pl-3 pr-2 font-bold">Tárgy / ZH / Vizsga</th>
 <th className="py-1.5 px-2 font-bold text-right">Pont</th>
 <th className="py-1.5 pl-2 pr-3 font-bold text-right">Arány</th>
 </tr>
 </thead>
 <tbody>
 {semesterZhSummary.rows.map((sRow) => (
 <React.Fragment key={`sem_stat_zh_${sRow.id}`}>
 <tr
 onClick={() => {
 setIsSemesterStatsOpen(false);
 openSubjectPage(sRow.id, 'points');
 }}
 className={`cursor-pointer transition-colors ${
 darkMode ? 'bg-slate-900/75 hover:bg-slate-800' : 'bg-slate-100/90 hover:bg-amber-50'
 }`}
 >
 <td className={`py-2 pl-3 pr-2 rounded-l-xl font-extrabold ${textStrong}`}>{sRow.name}</td>
 <td className={`py-2 px-2 text-right font-bold whitespace-nowrap ${textStrong}`}>
 {sRow.subjGradedCount > 0
 ? `${formatHu(sRow.subjEarned)}${sRow.subjMax > 0 ? ` / ${formatHu(sRow.subjMax)} p` : ' p'}`
 : `—${sRow.subjMax > 0 ? ` / ${formatHu(sRow.subjMax)} p` : ''}`}
 </td>
 <td className={`py-2 pl-2 pr-3 rounded-r-xl text-right font-extrabold whitespace-nowrap ${
 sRow.subjPct !== null ? 'text-emerald-500' : textMuted
 }`}>
 {sRow.subjPct !== null ? `${formatHu(sRow.subjPct, 1)}%` : '—'}
 </td>
 </tr>
 {sRow.items.map((zhItem) => (
 <tr
 key={zhItem.id}
 className={darkMode ? 'hover:bg-slate-900/40' : 'hover:bg-slate-50'}
 >
 <td className={`py-1.5 pl-5 pr-2 rounded-l-xl ${textMuted}`}>{zhItem.title}</td>
 <td className={`py-1.5 px-2 text-right whitespace-nowrap ${textStrong}`}>
 {zhItem.hasScore
 ? `${formatHu(zhItem.earned)}${zhItem.maxPts && zhItem.maxPts > 0 ? ` / ${formatHu(zhItem.maxPts)} p` : ' p'}`
 : `—${zhItem.maxPts && zhItem.maxPts > 0 ? ` / ${formatHu(zhItem.maxPts)} p` : ''}`}
 </td>
 <td className={`py-1.5 pl-2 pr-3 rounded-r-xl text-right font-bold whitespace-nowrap ${
 zhItem.pct !== null ? 'text-emerald-500' : textMuted
 }`}>
 {zhItem.pct !== null ? `${formatHu(zhItem.pct, 1)}%` : '—'}
 </td>
 </tr>
 ))}
 </React.Fragment>
 ))}
 </tbody>
 </table>
 </div>
 ) : (
 <p className={`text-xs italic ${textMuted}`}>Nincs rögzített ZH vagy vizsga ebben a félévben.</p>
 )}
 </section>
 </div>

 </div>
 </div>
 )}
 </AnimatedPresence>

 <AnimatedPresence show={Boolean(isAvgCalcOpen)} variant="modal" duration={240}>
 {isAvgCalcOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsAvgCalcOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-9 h-9 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0">
 <Calculator className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Átlagszámoló (1–5 jegyek)</h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderCyan}`}>{formatSemesterLabel(selectedSemester)}</p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsAvgCalcOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-b shrink-0 ${
 darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-cyan-50/70 border-slate-200'
 }`}>
 {(() => {
  const avgReclass = getReclassificationSubInfo(
   selectedSemester,
   avgCalcSummary.weightedAvg,
   avgCalcSummary.completedCredits > 0
  );
  return (
   <div className="grid grid-cols-3 gap-2 text-center">
    <div className={`p-2.5 rounded-xl border ${bgCard}`}>
     <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>Súlyozott átlag</span>
     <strong className={`text-lg sm:text-xl font-extrabold block ${
      avgCalcSummary.weightedAvg >= reclassificationThreshold ? 'text-emerald-500' : 'text-amber-500'
     }`}>
      {formatHu(avgCalcSummary.weightedAvg, 2)}
     </strong>
     <span className={`text-[9px] sm:text-[10px] block mt-0.5 ${textMuted}`}>Átsoroláshoz nézik</span>
     <span className={`text-[9px] sm:text-[10px] font-bold block ${
      avgReclass.isSafe ? 'text-emerald-500' : 'text-amber-500'
     }`}>{avgReclass.detailText}</span>
    </div>
    <div className={`p-2.5 rounded-xl border ${bgCard}`}>
     <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>Korrigált KI (KKI)</span>
     <strong className={`text-lg sm:text-xl font-extrabold block ${textStrong}`}>
      {formatHu(avgCalcSummary.kki, 2)}
     </strong>
     <span className={`text-[9px] sm:text-[10px] block mt-0.5 ${textMuted}`}>Ösztöndíjakhoz nézik</span>
    </div>
    <div className={`p-2.5 rounded-xl border ${bgCard}`}>
     <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>Teljesített kr.</span>
     <strong className={`text-lg sm:text-xl font-extrabold block ${textStrong}`}>
      {avgCalcSummary.completedCredits}{' '}
      <span className={`text-xs font-semibold ${textMuted}`}>/ {avgCalcSummary.totalTakenCredits}</span>
     </strong>
    </div>
   </div>
  );
 })()}

 <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2.5">
 <span className={`text-[11px] font-semibold ${textMuted}`}>Gyors kitöltés:</span>
 <div className="flex items-center gap-1.5 flex-wrap">
 {[2, 3, 4, 5].map(presetGrade => (
 <button
 key={presetGrade}
 type="button"
 onClick={() => {
 const allSet = {};
 semesterSubjects.forEach(s => {
 const finalGrade = getFinalGradeForAvgCalc(s);
 allSet[s.id] = finalGrade !== null ? finalGrade : presetGrade;
 });
 setAvgCalcGrades(allSet);
 }}
 className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-cyan-100 text-slate-800 border-slate-200'
 }`}
 >
 Mind {presetGrade}-es
 </button>
 ))}
 <button
 type="button"
 onClick={handleOpenAvgCalcModal}
 title="Visszaállítás a jelenlegi állásra"
 className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-cyan-400 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-cyan-700 border-slate-200'
 }`}
 >
 <RotateCcw className="w-3 h-3" /> Alaphelyzet
 </button>
 </div>
 </div>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-3 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {semesterSubjects.map(subj => {
 const finalGrade = getFinalGradeForAvgCalc(subj);
 const defaultGrade = getDefaultGradeForAvgCalc(subj);
 const currentVal = avgCalcGrades[subj.id] ?? defaultGrade;
 const isExcluded = currentVal === 0;
 const isFailGrade = currentVal === 1;

 const gradeLabels = {
 0: 'Kihagyva',
 1: '1 (Elégtelen)',
 2: '2 (Elégséges)',
 3: '3 (Közepes)',
 4: '4 (Jó)',
 5: '5 (Jeles)'
 };

 const gradeBadgeStyles = {
 0: darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600',
 1: 'bg-red-600 text-white',
 2: 'bg-orange-500 text-white',
 3: 'bg-yellow-300 text-slate-950',
 4: 'bg-lime-400 text-slate-950',
 5: 'bg-emerald-600 text-white'
 };

 const getGradeBtnClass = (g, selected) => {
 if (g === 1) {
 return selected
 ? 'bg-red-600 text-white border-red-600 ring-2 ring-red-400/50 shadow-sm scale-[1.03]'
 : darkMode
 ? 'bg-red-950/40 hover:bg-red-900/60 text-red-300 border-red-700/60'
 : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300';
 }
 if (g === 2) {
 return selected
 ? 'bg-orange-500 text-white border-orange-500 ring-2 ring-orange-300/60 shadow-sm scale-[1.03]'
 : darkMode
 ? 'bg-orange-950/40 hover:bg-orange-900/60 text-orange-300 border-orange-700/60'
 : 'bg-orange-50 hover:bg-orange-100 text-orange-700 border-orange-300';
 }
 if (g === 3) {
 return selected
 ? 'bg-yellow-300 text-slate-950 border-yellow-400 ring-2 ring-yellow-200/70 shadow-sm scale-[1.03]'
 : darkMode
 ? 'bg-yellow-950/40 hover:bg-yellow-900/60 text-yellow-200 border-yellow-600/60'
 : 'bg-yellow-50 hover:bg-yellow-100 text-yellow-800 border-yellow-300';
 }
 if (g === 4) {
 return selected
 ? 'bg-lime-400 text-slate-950 border-lime-500 ring-2 ring-lime-300/70 shadow-sm scale-[1.03]'
 : darkMode
 ? 'bg-lime-950/40 hover:bg-lime-900/60 text-lime-300 border-lime-700/60'
 : 'bg-lime-50 hover:bg-lime-100 text-lime-800 border-lime-300';
 }
 return selected
 ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-400/60 shadow-sm scale-[1.03]'
 : darkMode
 ? 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-700/60'
 : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300';
 };

 return (
 <div
 key={subj.id}
 className={`p-3.5 rounded-xl border transition space-y-2.5 ${
 isExcluded
 ? darkMode
 ? 'bg-slate-900/40 border-slate-800 opacity-55'
 : 'bg-slate-100/80 border-slate-200 opacity-60'
 : isFailGrade
 ? darkMode
 ? 'bg-rose-950/25 border-rose-500/45'
 : 'bg-rose-50/80 border-rose-300'
 : bgSubCard
 }`}
 >
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 flex-wrap">
 <span className="text-xs font-bold text-amber-500">{subj.credits} kredit</span>
 <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 {(subj.courseType || 'mandatory') === 'elective' ? 'Szab. vál.' : (subj.courseType || 'mandatory') === 'mandatory_elective' ? 'Köt. vál.' : 'Kötelező'}
 </span>
 {finalGrade !== null && (
 <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold border ${
 finalGrade === 1
 ? darkMode
 ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
 : 'bg-rose-50 text-rose-700 border-rose-300'
 : darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300'
 }`}>
 {finalGrade === 1 ? 'Végleges: X' : `Végleges: ${finalGrade}`}
 </span>
 )}
 </div>
 <p className={`text-sm font-bold leading-snug mt-0.5 ${textStrong}`}>{subj.name}</p>
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${gradeBadgeStyles[currentVal]}`}>
 {gradeLabels[currentVal]}
 </span>
 </div>
 </div>

 <div className="grid grid-cols-6 gap-1.5">
 {[1, 2, 3, 4, 5].map(g => {
 const selected = currentVal === g;
 return (
 <button
 key={g}
 type="button"
 onClick={() => setAvgCalcGrades(prev => ({ ...prev, [subj.id]: g }))}
 className={`py-2 rounded-lg text-xs font-extrabold border transition cursor-pointer ${getGradeBtnClass(g, selected)}`}
 >
 {g}
 </button>
 );
 })}
 <button
 type="button"
 onClick={() =>
 setAvgCalcGrades(prev => ({
 ...prev,
 [subj.id]: isExcluded ? defaultGrade : 0
 }))
 }
 title="Tárgy kihagyása az átlagszámításból"
 className={`py-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
 isExcluded
 ? 'bg-slate-600 text-white border-slate-500'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-500 border-slate-200'
 }`}
 >
 Kihagy
 </button>
 </div>
 </div>
 );
 })}
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex items-center justify-between gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
 }`}>
 <span className={`text-[11px] ${textMuted}`}>
 Csak tervezéshez — nem módosítja a tárgyak valós adatait.
 </span>
 <button
 type="button"
 onClick={() => setIsAvgCalcOpen(false)}
 className="px-5 py-2 text-xs sm:text-sm font-bold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-xl cursor-pointer shrink-0"
 >
 Bezárás
 </button>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 


 {/* EGYÉNI TÁRGYRENDEZŐ MODAL */}
 <AnimatedPresence show={Boolean(isCustomSortModalOpen)} variant="modal" duration={240}>
 {isCustomSortModalOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsCustomSortModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <ArrowUpDown className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Egyéni sorrend beállítása</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>{formatSemesterLabel(selectedSemester)}</p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsCustomSortModalOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSaveCustomSort} className="flex flex-col flex-1 min-h-0">
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-2.5 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <p className={`text-xs mb-3 leading-relaxed ${textMuted}`}>
 Húzd a tantárgyakat a kívánt sorrendbe (vagy használd a jobb oldali nyilakat), majd kattints a <strong>Mentés</strong> gombra:
 </p>

 {customSortDraftIds.map((subjId, idx) => {
 const subj = semesterSubjects.find(s => s.id === subjId);
 if (!subj) return null;
 const isDragging = draggedSubjectIdx === idx;
 const isDragOver = dragOverSubjectIdx === idx && draggedSubjectIdx !== idx;

 return (
 <div
 key={subj.id}
 draggable
 onDragStart={() => setDraggedSubjectIdx(idx)}
 onDragOver={(e) => {
 e.preventDefault();
 if (dragOverSubjectIdx !== idx) {
 setDragOverSubjectIdx(idx);
 }
 }}
 onDrop={(e) => {
 e.preventDefault();
 if (draggedSubjectIdx !== null) {
 handleMoveCustomSortItem(draggedSubjectIdx, idx);
 }
 setDraggedSubjectIdx(null);
 setDragOverSubjectIdx(null);
 }}
 onDragEnd={() => {
 setDraggedSubjectIdx(null);
 setDragOverSubjectIdx(null);
 }}
 className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 select-none transition cursor-grab active:cursor-grabbing ${
 isDragging
 ? 'opacity-50 border-amber-400 scale-[0.99]'
 : isDragOver
 ? darkMode
 ? 'border-amber-400 bg-amber-400/15'
 : 'border-amber-400 bg-amber-50'
 : darkMode
 ? 'bg-slate-800/80 border-slate-700 hover:border-slate-600'
 : 'bg-slate-50 border-slate-200 hover:border-slate-300'
 }`}
 >
 <div className="flex items-center gap-2.5 min-w-0">
 <GripVertical className={`w-4 h-4 shrink-0 ${textMuted}`} />
 <span className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-500 text-[11px] font-extrabold flex items-center justify-center shrink-0">
 {idx + 1}
 </span>
 <div className="min-w-0">
 <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words ${textStrong}`}>
 {subj.name}
 </p>
 <p className={`text-[10px] ${textMuted}`}>
 {subj.credits} kredit • {subj.isIntensive ? 'Intenzív heti' : subj.courseKind === 'exam' ? 'Vizsgakurzus' : (subj.courseType === 'elective' ? 'Szabadon választott' : subj.courseType === 'mandatory_elective' ? 'Kötelezően választott' : 'Kötelező')}
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1 shrink-0">
 <button
 type="button"
 disabled={idx === 0}
 onClick={() => handleMoveCustomSortItem(idx, idx - 1)}
 title="Feljebb"
 className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
 darkMode
 ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-400'
 : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
 }`}
 >
 <ArrowUp className="w-3.5 h-3.5" />
 </button>
 <button
 type="button"
 disabled={idx === customSortDraftIds.length - 1}
 onClick={() => handleMoveCustomSortItem(idx, idx + 1)}
 title="Lejjebb"
 className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
 darkMode
 ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-400'
 : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
 }`}
 >
 <ArrowDown className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 );
 })}
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex justify-end gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsCustomSortModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer"
 >
 Mentés
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* EGYÉNI TÉTELSORREND MODAL (GYŰJTŐNKÉNT) */}
 <AnimatedPresence show={Boolean(itemCustomSortModal)} variant="modal" duration={240}>
 {itemCustomSortModal && (() => {
 const targetSubj = subjects.find(s => s.id === itemCustomSortModal.subjectId);
 const subjAssessments = toArraySafe(targetSubj?.assessments);
 return (
 <div
 data-top-modal="true"
 onClick={() => setItemCustomSortModal(null)}
 className={`fixed inset-0 ${modalBackdrop} z-[60] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <ArrowUpDown className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Egyéni sorrend beállítása</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 {itemCustomSortModal.collectorTitle} • {itemCustomSortModal.subjectName}
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setItemCustomSortModal(null)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSaveItemCustomSort} className="flex flex-col flex-1 min-h-0">
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-2.5 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <p className={`text-xs mb-3 leading-relaxed ${textMuted}`}>
 Húzd a pont tételeket a kívánt sorrendbe (vagy használd a jobb oldali nyilakat), majd kattints a <strong>Mentés</strong> gombra:
 </p>

 {itemCustomSortModal.draftIds.map((itemId, idx) => {
 const item = subjAssessments.find(a => a.id === itemId);
 if (!item) return null;
 const isDragging = draggedItemIdx === idx;
 const isDragOver = dragOverItemIdx === idx && draggedItemIdx !== idx;
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 const bonusVal = (item.category === 'ZH' && item.bonusPoints !== null && item.bonusPoints !== undefined && item.bonusPoints !== '' && !isNaN(Number(item.bonusPoints)))
 ? Number(item.bonusPoints)
 : 0;
 const totalScore = hasScore ? +(Number(eff) + bonusVal).toFixed(2) : null;
 const hasMax = item.max !== null && item.max !== undefined && item.max !== '' && Number(item.max) > 0;

 return (
 <div
 key={item.id}
 draggable
 onDragStart={() => setDraggedItemIdx(idx)}
 onDragOver={(e) => {
 e.preventDefault();
 if (dragOverItemIdx !== idx) {
 setDragOverItemIdx(idx);
 }
 }}
 onDrop={(e) => {
 e.preventDefault();
 if (draggedItemIdx !== null) {
 handleMoveItemCustomSort(draggedItemIdx, idx);
 }
 setDraggedItemIdx(null);
 setDragOverItemIdx(null);
 }}
 onDragEnd={() => {
 setDraggedItemIdx(null);
 setDragOverItemIdx(null);
 }}
 className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 select-none transition cursor-grab active:cursor-grabbing ${
 isDragging
 ? 'opacity-50 border-amber-400 scale-[0.99]'
 : isDragOver
 ? darkMode
 ? 'border-amber-400 bg-amber-400/15'
 : 'border-amber-400 bg-amber-50'
 : darkMode
 ? 'bg-slate-800/80 border-slate-700 hover:border-slate-600'
 : 'bg-slate-50 border-slate-200 hover:border-slate-300'
 }`}
 >
 <div className="flex items-center gap-2.5 min-w-0">
 <GripVertical className={`w-4 h-4 shrink-0 ${textMuted}`} />
 <span className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-500 text-[11px] font-extrabold flex items-center justify-center shrink-0">
 {idx + 1}
 </span>
 <div className="min-w-0">
 <p className={`text-xs sm:text-sm font-bold whitespace-normal break-words ${textStrong}`}>
 {item.title}
 </p>
 <p className={`text-[10px] ${textMuted}`}>
 {hasScore
 ? `${formatHu(totalScore)}${hasMax ? ` / ${formatHu(item.max)} p` : ' p'}`
 : hasMax
 ? `— / ${formatHu(item.max)} p`
 : 'Még nincs pontszám'}
 {item.date ? ` • ${item.date}` : ''}
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1 shrink-0">
 <button
 type="button"
 disabled={idx === 0}
 onClick={() => handleMoveItemCustomSort(idx, idx - 1)}
 title="Feljebb"
 className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
 darkMode
 ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-400'
 : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
 }`}
 >
 <ArrowUp className="w-3.5 h-3.5" />
 </button>
 <button
 type="button"
 disabled={idx === itemCustomSortModal.draftIds.length - 1}
 onClick={() => handleMoveItemCustomSort(idx, idx + 1)}
 title="Lejjebb"
 className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
 darkMode
 ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-400'
 : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
 }`}
 >
 <ArrowDown className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 );
 })}
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex justify-end gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setItemCustomSortModal(null)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer"
 >
 Mentés
 </button>
 </div>
 </form>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* ADATVÉDELMI TÁJÉKOZTATÓ (GDPR) — KÖTELEZŐ EGYSZERI ELFOGADÁS / MEGTEKINTÉS */}
 <AnimatedPresence show={Boolean(mustAcceptGdpr || isGdprModalOpen)} variant="modal" duration={240}>
 {(mustAcceptGdpr || isGdprModalOpen) && (
 <div
 data-top-modal="true"
 onClick={() => {
 if (!mustAcceptGdpr) setIsGdprModalOpen(false);
 }}
 className={`fixed inset-0 ${modalBackdrop} z-[80] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
 <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">
 Személyes adatok védelme (GDPR)
 </h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderEmerald}`}>
 {mustAcceptGdpr
 ? 'A folytatáshoz egyszeri elfogadás szükséges'
 : `Adatkezelési tájékoztató • ${GDPR_POLICY_VERSION} (2026. 11. 20.)`}
 </p>
 </div>
 </div>
 {!mustAcceptGdpr && (
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsGdprModalOpen(false)}
 title="Bezárás"
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 )}
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-3.5 flex-1 min-h-0 text-xs sm:text-sm leading-relaxed">
 <div className={`p-3.5 rounded-xl border ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-100'
 : 'bg-emerald-50/80 border-emerald-300 text-slate-800'
 }`}>
 <p className="font-bold text-emerald-500 mb-1">
 Átlátható és biztonságos adatkezelés
 </p>
 <p className={darkMode ? 'text-slate-200' : 'text-slate-700'}>
 A <strong>BGE Progress</strong> egy független, hallgatói kezdeményezésű, nem hivatalos alkalmazás. A személyes adataid védelmét az Európai Unió Általános Adatvédelmi Rendeletével (<strong>GDPR – EU 2016/679</strong>) összhangban kezeljük.
 </p>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <h3 className={`font-extrabold text-xs sm:text-sm flex items-center gap-2 ${textStrong}`}>
 <Database className="w-4 h-4 text-sky-500 shrink-0" />
 1. Milyen adatokat tárolunk és hol? (Google Firebase & Böngésző)
 </h3>
 <ul className={`list-disc pl-5 space-y-1.5 text-xs ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
 <li>
 <strong>Felhőalapú tárolás:</strong> A bejelentkezés és az adattárolás a Google által üzemeltetett <strong>Firebase Authentication</strong> és <strong>Cloud Firestore</strong> szolgáltatáson keresztül, titkosított (HTTPS/TLS) kapcsolaton történik.
 </li>
 <li>
 <strong>Fiók- és profiladatok:</strong> Bejelentkezéskor a Google-fiókod alapvető azonosító adatait (e-mail cím, megjelenített név, egyedi felhasználói azonosító – UID), az utolsó aktivitás időpontját (online jelenlét), valamint az általad kötelezően kiválasztott <strong>BGE alapszakot</strong> tároljuk. <strong>A jelszavadhoz az alkalmazás nem fér hozzá és nem tárolja azt.</strong>
 </li>
 <li>
 <strong>Tanulmányi adatok és személyes statisztika:</strong> A rögzített féléveidet, tantárgyaidat (kreditek, besorolás, gyakorlati és előadás jelenlétek, ZH- és vizsgapontszámok, JOKER ZH-k, egyéni tárgyrend és küszöbértékek), valamint az ezekből számolt személyes tanulmányi statisztikákat a rendszer kizárólag a saját, UID-alapú elszigetelt adatbázis-területeden tárolja és számolja — más felhasználók nem férnek hozzá.
 </li>
 <li>
 <strong>Helyi böngészőtárhely (<code>localStorage</code>):</strong> A gyorsabb betöltés és kényelmes használat érdekében a böngésződ helyi tárhelyében mentjük a megjelenítési beállításokat (sötét mód, monokróm paletta, egyszerű/részletes kártyanézet, rendezési mód), a tárgysablonok és faliújság-közlemények átmeneti gyorsítótárát, a függőben lévő JOKER ZH kijelölést, a PWA telepítési állapotot, valamint a karbantartási minijáték rekordpontszámát.
 </li>
 </ul>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <h3 className={`font-extrabold text-xs sm:text-sm flex items-center gap-2 ${textStrong}`}>
 <Lock className="w-4 h-4 text-amber-500 shrink-0" />
 2. Mire használjuk (és mire NEM) az adataidat?
 </h3>
 <ul className={`list-disc pl-5 space-y-1.5 text-xs ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
 <li>
 <strong>Személyre szabott funkciók:</strong> A kiválasztott BGE szakodat és tanulmányi adataidat kizárólag az alkalmazás funkcióinak működtetéséhez (szakspecifikus mintatantervi sablonok betöltése, célzott faliújság-közlemények megjelenítése, átlag- és KKI-számítás, eszközök közötti szinkronizáció) használjuk fel.
 </li>
 <li>
 <strong>Névtelen összesített App statisztika:</strong> Az „App statisztika” menüpontban kizárólag összesített, személyazonosításra alkalmatlan darabszámok jelennek meg: az összes regisztrált felhasználó száma, a szakok szerinti összesített megoszlás (fő és százalék), valamint az elmúlt 3 percben aktív munkamenetek száma. Egyéni hallgatói adatok, nevek vagy e-mail címek soha nem jelennek meg mások számára.
 </li>
 <li>
 <strong>Neptun Excel import (.xlsx / .xls):</strong> A „Múltbéli félévek feltöltése” funkcióban kiválasztott Neptun Törzslap Excel fájl feldolgozása <strong>100%-ban helyben, a saját böngésződben</strong> történik. Magát az Excel fájlt nem töltjük fel és nem tároljuk semmilyen szerveren; kizárólag a kinyert tárgynevek, kreditek és jegyek kerülnek mentésre a fiókodba.
 </li>
 <li>
 <strong>Adatvédelmi garancia:</strong> Adataidat <strong>harmadik félnek (sem a BGE-nek, sem más intézménynek vagy cégnek) nem adjuk ki, nem osztjuk meg és nem értékesítjük</strong>, továbbá semmilyen hirdetési, profilalkotási vagy kereskedelmi célra nem használjuk fel.
 </li>
 </ul>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-1.5 ${bgSubCard}`}>
 <h3 className={`font-extrabold text-xs sm:text-sm flex items-center gap-2 ${textStrong}`}>
 <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
 3. Jogaid, adatmódosítás és törlés
 </h3>
 <p className={`text-xs ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
 A kiválasztott szakodat bármikor módosíthatod a jobb felső <strong>Menü</strong> gomb alatt, a féléveidet és tantárgyaidat pedig szabadon szerkesztheted vagy törölheted az alkalmazáson belül. Teljes fiók- és minden kapcsolódó felhőadat végleges törléséhez, illetve bármilyen adatvédelmi kérdés esetén írj közvetlenül a fejlesztőnek a(z){' '}
 <a
 data-no-glass="true"
 href={`mailto:${CREATOR_EMAIL}?subject=${encodeURIComponent('BGE Progress — Adatvédelem / Adattörlési kérelem')}`}
 className="font-bold text-amber-500 underline underline-offset-2"
 >
 {CREATOR_EMAIL}
 </a>{' '}
 e-mail címen.
 </p>
 </div>
 </div>

 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-t shrink-0 space-y-3 ${
 darkMode ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
 }`}>
 {mustAcceptGdpr ? (
 <>
 <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition ${
 gdprCheckboxChecked
 ? darkMode
 ? 'bg-emerald-950/30 border-emerald-500/60'
 : 'bg-emerald-50 border-emerald-400'
 : darkMode
 ? 'bg-slate-800/70 border-slate-700 hover:border-slate-600'
 : 'bg-white border-slate-300 hover:border-slate-400'
 }`}>
 <input
 type="checkbox"
 checked={gdprCheckboxChecked}
 onChange={(e) => setGdprCheckboxChecked(e.target.checked)}
 className="mt-0.5 w-4 h-4 accent-emerald-500 rounded cursor-pointer shrink-0"
 />
 <span className={`text-xs font-semibold leading-snug ${textStrong}`}>
 Elolvastam, megértettem és elfogadom a BGE Progress adatvédelmi tájékoztatóját (GDPR), és hozzájárulok adataim Firebase-ben történő tárolásához az alkalmazás használatához.
 </span>
 </label>

 <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
 <button
 type="button"
 disabled={isSavingGdpr}
 onClick={handleLogout}
 className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 Nem fogadom el (Kijelentkezés)
 </button>
 <button
 type="button"
 disabled={!gdprCheckboxChecked || isSavingGdpr}
 onClick={handleAcceptGdpr}
 className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>{isSavingGdpr ? 'Mentés...' : 'Elfogadom és tovább az appba'}</span>
 </button>
 </div>
 </>
 ) : (
 <div className="flex items-center justify-between gap-2">
 <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
 <CheckCircle2 className="w-4 h-4" /> Elfogadva ({GDPR_POLICY_VERSION})
 </span>
 <button
 type="button"
 onClick={() => setIsGdprModalOpen(false)}
 className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer"
 >
 Bezárás
 </button>
 </div>
 )}
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>


 {/* SZAK KIVÁLASZTÁSA / MÓDOSÍTÁSA — KÖTELEZŐ BELÉPÉS UTÁN, KÉSŐBB MÓDOSÍTHATÓ A MENÜBEN */}
 <AnimatedPresence show={Boolean(mustSelectMajor || isMajorSelectModalOpen)} variant="modal" duration={240}>
 {(mustSelectMajor || isMajorSelectModalOpen) && (
 <div
 data-top-modal="true"
 onClick={() => {
 if (!mustSelectMajor && !isSavingMajor) setIsMajorSelectModalOpen(false);
 }}
 className={`fixed inset-0 ${modalBackdrop} z-[79] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">
 {mustSelectMajor ? 'Milyen szakra jársz a BGE-n?' : 'Szak módosítása'}
 </h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 {mustSelectMajor
 ? 'A folytatáshoz válaszd ki a szakodat (később a Menüben módosítható)'
 : 'Profilodhoz rendelt BGE alapszak frissítése'}
 </p>
 </div>
 </div>
 {!mustSelectMajor && (
 <button
  data-no-glass="true"
 type="button"
 disabled={isSavingMajor}
 onClick={() => setIsMajorSelectModalOpen(false)}
 title="Bezárás"
 className={`p-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 )}
 </div>

 <form onSubmit={handleSaveUserMajor} className="flex flex-col flex-1 min-h-0">
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-3 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/35 text-amber-100'
 : 'bg-amber-50/90 border-amber-300 text-slate-800'
 }`}>
 Válaszd ki a listából, hogy jelenleg melyik BGE szakon tanulsz. Ez az információ hozzárendelődik a profilodhoz, így a szakodnak megfelelő mintatantervi sablonokat és hirdetményeket kapod. Ha később szakot váltanál, a jobb felső <strong>Menü</strong> gomb alatt bármikor átállíthatod.
 </div>

 <div className="space-y-1.5">
 {BGE_MAJORS.map(major => {
 const isSelected = majorDraftId === major.id;
 return (
 <button
 key={major.id}
 type="button"
 onClick={() => setMajorDraftId(major.id)}
 className={`w-full px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition cursor-pointer ${
 isSelected
 ? 'bg-amber-400 text-slate-950 border-amber-400 font-extrabold shadow-sm'
 : darkMode
 ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-slate-700 font-semibold'
 : 'bg-slate-50 hover:bg-amber-50/80 text-slate-800 border-slate-200 font-semibold'
 }`}
 >
 <div className="flex items-center gap-2.5 min-w-0">
 <GraduationCap className={`w-4 h-4 shrink-0 ${isSelected ? 'text-slate-950' : 'text-amber-500'}`} />
 <span className="text-xs sm:text-sm leading-snug">{major.label}</span>
 </div>
 {isSelected && <Check className="w-4 h-4 shrink-0 stroke-[2.75]" />}
 </button>
 );
 })}
 </div>
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex items-center justify-end gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
 }`}>
 {!mustSelectMajor && (
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingMajor}
 onClick={() => setIsMajorSelectModalOpen(false)}
 className={`px-4 py-2 text-xs sm:text-sm rounded-xl cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 )}
 <button
 type="submit"
 disabled={!majorDraftId || isSavingMajor}
 className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>{isSavingMajor ? 'Mentés...' : 'Szak mentése és tovább'}</span>
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* ÚJ FELHASZNÁLÓ: „VANNAK KORÁBBI FÉLÉVEID?” FELUGRÓ ABLAK (SZAKVÁLASZTÁS UTÁN) */}
 <AnimatedPresence show={Boolean(isPastSemestersPromptOpen)} variant="modal" duration={240}>
 {isPastSemestersPromptOpen && (
 <div
 data-top-modal="true"
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center gap-3 shrink-0 ${modalHeader}`}>
 <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
 <History className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-base sm:text-lg leading-tight">
 Vannak már korábbi féléveid?
 </h2>
 <p className={`text-xs ${modalHeaderEmerald}`}>
 Kötelező beállítás a pontos kredit- és átlagszámításhoz
 </p>
 </div>
 </div>

 <div className="p-5 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <p className={`text-sm leading-relaxed ${textStrong}`}>
 Ha nem most kezded az 1. félévedet a BGE-n, hanem már teljesítettél korábbi féléveket, érdemes őket rögtön most feltölteni.
 </p>

 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-2 text-xs leading-relaxed ${
 darkMode ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-100' : 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
 }`}>
 <p className="font-extrabold flex items-center gap-1.5">
 <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
 <span>Villámgyors feltöltés Neptun Excelből!</span>
 </p>
 <p className="opacity-90">
 Ha az <strong>„Igen, vannak korábbi féléveim”</strong> gombot választod, azonnal megnyílik a Múltbéli félévek varázsló, ahol pár kattintással importálhatod a Neptun Törzslapból exportált tárgyaidat és jegyeidet — így az összesített kreditjeid, félévsorszámaid és átlagaid az első perctől pontosak lesznek.
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
 <button
 type="button"
 disabled={isSavingPastSemestersChoice}
 onClick={() => handleAnswerPastSemestersPrompt(false)}
 className={`py-3 px-4 rounded-2xl border text-sm font-bold transition cursor-pointer disabled:opacity-50 ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-white/12'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 {isSavingPastSemestersChoice ? 'Mentés...' : 'Nem, ez az 1. félévem'}
 </button>
 <button
 type="button"
 disabled={isSavingPastSemestersChoice}
 onClick={() => handleAnswerPastSemestersPrompt(true)}
 className="py-3 px-4 rounded-2xl text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white shadow-md inline-flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <FastForward className="w-4 h-4 shrink-0" />
 <span>Igen, vannak korábbi féléveim</span>
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* ÚJ FELHASZNÁLÓ: „GAZDINFÓS VAGY?” FELUGRÓ ABLAK */}
 <AnimatedPresence show={Boolean(isGazdinfoOnboardingOpen)} variant="modal" duration={240}>
 {isGazdinfoOnboardingOpen && (
 <div
 data-top-modal="true"
 onClick={() => !isApplyingGazdinfoSetup && handleAnswerGazdinfoOnboarding(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center gap-3 shrink-0 ${modalHeader}`}>
 <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <GraduationCap className="w-6 h-6" />
 </div>
 <div>
 <h2 className="font-extrabold text-base sm:text-lg leading-tight">Gazdinfós vagy?</h2>
 <p className={`text-xs font-semibold ${modalHeaderAmber}`}>Gyors kezdőbeállítás</p>
 </div>
 </div>

 <div className="p-5 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0 max-w-2xl w-full mx-auto">
 <p className={`text-sm leading-relaxed ${textStrong}`}>
 Szeretnéd, hogy automatikusan előkészítsük a félévedet a BGE Gazdaságinformatika mintatanterve alapján?
 </p>

 <div className={`p-3.5 rounded-xl border space-y-2 text-xs leading-relaxed ${bgSubCard}`}>
 <p className={darkMode ? 'text-slate-200' : 'text-slate-700'}>
 <strong className="text-amber-500">Igen:</strong> Automatikusan felvesszük neked az aktuális félévet (<strong>{getCurrentSemesterCode()}</strong>) és annak összes <strong>kötelező</strong> tantárgyát (üres pontértékekkel).
 </p>
 <p className={textMuted}>
 <strong>Nem:</strong> Üres profillal indulsz, és bármilyen szakon saját féléveket, illetve tantárgyakat hozhatsz létre.
 </p>
 </div>

 <div className="grid grid-cols-2 gap-3 pt-1">
 <button
 type="button"
 disabled={isApplyingGazdinfoSetup}
 onClick={() => handleAnswerGazdinfoOnboarding(false)}
 className={`py-3 px-4 rounded-xl text-sm font-bold border transition cursor-pointer disabled:opacity-50 ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
 }`}
 >
 Nem
 </button>
 <button
 type="button"
 disabled={isApplyingGazdinfoSetup}
 onClick={() => handleAnswerGazdinfoOnboarding(true)}
 className="py-3 px-4 rounded-xl text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
 >
 {isApplyingGazdinfoSetup ? 'Beállítás...' : 'Igen'}
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* KÉPZÉSI KREDITSZÁMOK (KÖTELEZŐ & SZAB. VÁLASZTOTT) SZERKESZTÉSE */}
 <AnimatedPresence show={Boolean(isDegreeCreditsModalOpen)} variant="modal" duration={240}>
 {isDegreeCreditsModalOpen && (() => {
 const draftMand = parseInt(String(mandatoryCreditsInput).trim(), 10);
 const draftMandElec = parseInt(String(mandatoryElectiveCreditsInput).trim(), 10);
 const draftElec = parseInt(String(electiveCreditsInput).trim(), 10);
 const isDraftValid =
 !isNaN(draftMand) && draftMand >= 0 &&
 !isNaN(draftMandElec) && draftMandElec >= 0 &&
 !isNaN(draftElec) && draftElec >= 0 &&
 draftMand + draftMandElec + draftElec > 0;
 const previewTotal = (!isNaN(draftMand) && draftMand >= 0 ? draftMand : 0) +
 (!isNaN(draftMandElec) && draftMandElec >= 0 ? draftMandElec : 0) +
 (!isNaN(draftElec) && draftElec >= 0 ? draftElec : 0);

 return (
 <div
 data-top-modal="true"
 onClick={() => setIsDegreeCreditsModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
 <GraduationCap className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Képzési kreditek beállítása</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 Kötelező + kötelezően választott + szabadon választott kreditek
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsDegreeCreditsModalOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSaveDegreeCredits} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Add meg a szakod mintatantervében előírt <strong>kötelező</strong>, <strong>kötelezően választott</strong> és <strong>szabadon választott</strong> kreditek számát — a teljes oklevélkreditet ezek összegéből automatikusan számoljuk ki:
 </p>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Kötelező kreditek
 </label>
 <input
 type="number"
 min="0"
 max="500"
 step="1"
 required
 placeholder="Pl. 198"
 value={mandatoryCreditsInput}
 onChange={e => setMandatoryCreditsInput(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Kötelezően választott
 </label>
 <input
 type="number"
 min="0"
 max="500"
 step="1"
 required
 placeholder="Pl. 18"
 value={mandatoryElectiveCreditsInput}
 onChange={e => setMandatoryElectiveCreditsInput(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Szab. választott kreditek
 </label>
 <input
 type="number"
 min="0"
 max="500"
 step="1"
 required
 placeholder="Pl. 12"
 value={electiveCreditsInput}
 onChange={e => setElectiveCreditsInput(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 </div>
 </div>

 <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/40'
 : 'bg-emerald-50/80 border-emerald-300'
 }`}>
 <div>
 <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-500">
 Kiszámolt teljes kreditszám
 </p>
 <p className={`text-[11px] ${textMuted}`}>
 {!isNaN(draftMand) && draftMand >= 0 ? draftMand : 0} kötelező + {!isNaN(draftMandElec) && draftMandElec >= 0 ? draftMandElec : 0} köt. választott + {!isNaN(draftElec) && draftElec >= 0 ? draftElec : 0} szab. választott
 </p>
 </div>
 <p className={`text-2xl font-extrabold ${textStrong}`}>
 {previewTotal} <span className={`text-xs font-semibold ${textMuted}`}>kredit</span>
 </p>
 </div>

 <div className="flex justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsDegreeCreditsModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={!isDraftValid}
 className="px-4 py-2 text-sm font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white rounded-lg cursor-pointer"
 >
 Kreditek mentése
 </button>
 </div>
 </form>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* ÁTSOROLÁSI SÚLYOZOTT ÁTLAG KÜSZÖB BEÁLLÍTÁSA */}
 <AnimatedPresence show={Boolean(isThresholdModalOpen)} variant="modal" duration={240}>
 {isThresholdModalOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsThresholdModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <SlidersHorizontal className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Átsorolási küszöb beállítása</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 Állami ösztöndíjas státusz megtartásához szükséges súlyozott átlag
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsThresholdModalOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSaveThreshold} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Add meg a szakodra vagy képzési területedre vonatkozó minimum <strong>súlyozott tanulmányi átlagot</strong>, amely alatt önköltséges képzésre történik az átsorolás:
 </p>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Gyorsválasztó (gyakori BGE / egyetemi küszöbök)
 </label>
 <div className="grid grid-cols-4 gap-1.5">
 {[2.75, 3.0, 3.25, 3.5].map(preset => {
 const presetStr = formatHu(preset, 2);
 const isSelected = thresholdInputText.replace('.', ',') === presetStr;
 return (
 <button
 key={preset}
 type="button"
 onClick={() => setThresholdInputText(presetStr)}
 className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
 isSelected
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
 }`}
 >
 {presetStr}
 </button>
 );
 })}
 </div>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Egyéni súlyozott átlag küszöb (1,00–5,00)
 </label>
 <input
 type="text"
 inputMode="decimal"
 required
 placeholder="Pl. 2,75 vagy 3,20"
 value={thresholdInputText}
 onChange={e => setThresholdInputText(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div className="flex justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsThresholdModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={(() => {
 const n = parseFloat(String(thresholdInputText).replace(',', '.'));
 return isNaN(n) || n < 1 || n > 5;
 })()}
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 rounded-lg cursor-pointer"
 >
 Küszöb mentése
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* KÖSZÖNTŐ ABLAK */}
 <AnimatedPresence show={Boolean(isWelcomeOpen)} variant="modal" duration={240}>
 {isWelcomeOpen && (
 <div
 data-top-modal="true"
 onClick={handleCloseWelcome}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-8 sm:h-9 w-auto object-contain shrink-0"
 />
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">Üdvözöllek a BGE Progress-ben!</h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 Cserkész Csongor • BGE PSZK — Gazdaságinformatika
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={handleCloseWelcome}
 title="Bezárás"
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 text-xs sm:text-sm leading-relaxed ${bgSubCard}`}>
 <p className={textStrong}>
 Sziasztok! <strong>Cserkész Csongor</strong> vagyok, jelenleg a <strong>4. félévemet</strong> csinálom a <strong>BGE</strong> gazdinfó szakán.
 </p>
 <p className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
 Ezt az oldalt saját hallgatói tapasztalatból és egy kis egészséges bosszankodásból raktam össze: eléggé zavaró volt, hogy CoSpace-en minden tárgy pontszáma külön helyen, átláthatatlanul van szétszórva.
 </p>
 <p className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
 Szerettem volna egy olyan felületet, ahol egy pillantással látszik, pontosan <strong>hány pont kell még az aláíráshoz vagy a megajánlott jegyhez</strong>, hogyan alakul a kreditindex, és mennyi hiányzás fér még bele.
 </p>
 <p className={darkMode ? 'text-slate-300' : 'text-slate-700'}>
 Remélem, nektek is legalább akkora segítség lesz a félév közbeni tervezésben és a ZH-k követésében, mint nekem!
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <a
 href={INSTAGRAM_URL}
 target="_blank"
 rel="noopener noreferrer"
 className={`p-3 rounded-xl border flex items-center justify-center gap-2.5 text-xs sm:text-sm font-bold transition ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-pink-400 border-slate-700 hover:border-pink-500/50'
 : 'bg-pink-50/70 hover:bg-pink-100/80 text-pink-700 border-pink-200'
 }`}
 >
 <InstagramIcon className="w-5 h-5 text-pink-500 shrink-0" />
 <span>@cserkeszcsongi</span>
 <ExternalLink className="w-3.5 h-3.5 opacity-70" />
 </a>

 <a
 href={FACEBOOK_URL}
 target="_blank"
 rel="noopener noreferrer"
 className={`p-3 rounded-xl border flex items-center justify-center gap-2.5 text-xs sm:text-sm font-bold transition ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-blue-400 border-slate-700 hover:border-blue-500/50'
 : 'bg-blue-50/70 hover:bg-blue-100/80 text-blue-700 border-blue-200'
 }`}
 >
 <FacebookIcon className="w-5 h-5 text-blue-500 shrink-0" />
 <span>@cserkeszcsongi</span>
 <ExternalLink className="w-3.5 h-3.5 opacity-70" />
 </a>
 </div>
 </div>

 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-t flex justify-end shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 type="button"
 onClick={handleCloseWelcome}
 className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 {localStorage.getItem('bge_tutorial_seen') !== 'true' ? (
 <>
 Tovább a bemutatóhoz <ChevronRight className="w-4 h-4" />
 </>
 ) : (
 <>
 <Check className="w-4 h-4" /> Rendben
 </>
 )}
 </button>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* VISSZAJELZÉS MODAL */}
 <AnimatedPresence show={Boolean(isFeedbackOpen)} variant="modal" duration={240}>
 {isFeedbackOpen && (() => {
 const { gmailWebUrl } = buildFeedbackMailLinks();
 return (
 <div
 data-top-modal="true"
 onClick={() => setIsFeedbackOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <MessageSquare className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Visszajelzés küldése</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 Címzett: <strong className={modalHeaderAmber}>{CREATOR_EMAIL}</strong>
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setIsFeedbackOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSendFeedbackSubmit} className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>Téma kiválasztása</label>
 <select
 value={feedbackCategory}
 onChange={e => setFeedbackCategory(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 >
 <option value="Új funkció ötlet">Új funkció ötlet</option>
 <option value="Hibajelentés">Hibajelentés</option>
 <option value="Tárgysablon kérése">Tárgysablon kérése</option>
 <option value="Általános visszajelzés">Általános visszajelzés</option>
 </select>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Üzeneted Csongornak
 </label>
 <textarea
 rows={4}
 required
 placeholder="Írd le az ötletedet, észrevételedet vagy hibajelentésedet..."
 value={feedbackMessage}
 onChange={e => setFeedbackMessage(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2 focus:outline-none ${inputStyle}`}
 />
 </div>

 {feedbackMailTriggered && (
 <div className={`p-3 rounded-xl border text-xs space-y-2 ${
 darkMode
 ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
 : 'bg-emerald-50 border-emerald-300 text-emerald-950'
 }`}>
 <p className="font-semibold">
 Megnyitottuk az alapértelmezett levelezőprogramodat az előre kitöltött üzenettel.
 </p>
 <p className={darkMode ? 'text-emerald-300/80' : 'text-emerald-800'}>
 Ha böngészős Gmailt használsz, vagy nem nyílt meg a levelező:
 </p>
 <div className="flex flex-wrap gap-2 pt-0.5">
 <a
 href={gmailWebUrl}
 target="_blank"
 rel="noopener noreferrer"
 className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 transition"
 >
 <Mail className="w-3.5 h-3.5" /> Megnyitás Gmailben <ExternalLink className="w-3 h-3" />
 </a>
 <button
 type="button"
 onClick={handleCopyCreatorEmail}
 className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
 : 'bg-white border-emerald-300 text-emerald-900 hover:bg-emerald-100'
 }`}
 >
 {feedbackEmailCopied ? (
 <>
 <Check className="w-3.5 h-3.5 text-emerald-500" /> Cím másolva!
 </>
 ) : (
 <>
 <Copy className="w-3.5 h-3.5" /> E-mail cím másolása
 </>
 )}
 </button>
 </div>
 </div>
 )}

 <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
 <a
 data-no-glass="true"
 href={gmailWebUrl}
 target="_blank"
 rel="noopener noreferrer"
 className={`text-xs font-semibold underline hover:text-amber-500 transition ${textMuted}`}
 >
 Küldés webes Gmailből →
 </a>
 <div className="flex items-center gap-2 ml-auto">
 <button
 type="button"
 onClick={() => setIsFeedbackOpen(false)}
 className={`px-3.5 py-2 text-sm font-semibold rounded-lg border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/60 hover:bg-slate-700/75 text-slate-200 border-white/10'
 : 'bg-white/75 hover:bg-slate-100 text-slate-700 border-slate-300/80'
 }`}
 >
 Bezárás
 </button>
 <button
 type="submit"
 disabled={!feedbackMessage.trim()}
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
 >
 <Mail className="w-4 h-4" /> Küldés e-mailben
 </button>
 </div>
 </div>
 </form>
 </div>
 </div>
 );
 })()}
 </AnimatedPresence>

 {/* BEMUTATÓ MODAL */}
 <AnimatedPresence show={Boolean(isTutorialOpen)} variant="modal" duration={240}>
 {isTutorialOpen && (
 <div
 data-top-modal="true"
 onClick={handleCloseTutorial}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <BookOpen className="w-4 h-4" />
 </div>
 <div>
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">BGE Progress Részletes Útmutató</h2>
 <p className={`text-[11px] ${modalHeaderSubtext}`}>
 {tutorialStep + 1} / {TUTORIAL_SLIDES.length} témakör • Válassz alább vagy lépegess végig
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={handleCloseTutorial}
 title="Bemutató bezárása"
 className={`p-1.5 cursor-pointer ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className={`px-3 sm:px-5 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto shrink-0 ${
 darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
 }`}>
 {TUTORIAL_SLIDES.map((s, idx) => (
 <button
 key={s.id}
 type="button"
 onClick={() => setTutorialStep(idx)}
 className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
 idx === tutorialStep
 ? 'bg-amber-400 text-slate-950 shadow-xs'
 : darkMode
 ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
 : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
 }`}
 >
 {s.shortLabel}
 </button>
 ))}
 </div>

 <div className={`w-full h-1.5 shrink-0 ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-amber-400 transition-all duration-300"
 style={{ width: `${((tutorialStep + 1) / TUTORIAL_SLIDES.length) * 100}%` }}
 />
 </div>

 <div key={`tutorial-slide-${tutorialStep}`} className="bge-step-enter p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 sm:space-y-5 flex-1 min-h-0">
 <div className={`p-3 sm:p-4 rounded-2xl border ${
 darkMode
 ? 'bg-gradient-to-br from-slate-800/90 to-slate-900 border-slate-700/80'
 : 'bg-gradient-to-br from-amber-50/70 via-slate-50 to-slate-100/80 border-slate-200'
 }`}>
 <TutorialSlidePreview slideId={currentSlide.id} darkMode={darkMode} />
 </div>

 <div className="space-y-2.5">
 <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-500 border border-amber-400/30">
 {currentSlide.badge}
 </span>
 <h3 className={`text-base sm:text-xl font-extrabold leading-snug ${textStrong}`}>
 {currentSlide.title}
 </h3>
 <p className={`text-xs sm:text-sm leading-relaxed ${textMuted}`}>
 {currentSlide.description}
 </p>
 </div>

 {Array.isArray(currentSlide.steps) && currentSlide.steps.length > 0 && (
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 ${bgSubCard}`}>
 <p className={`text-[11px] font-extrabold uppercase tracking-wider ${textStrong}`}>
 Így használd:
 </p>
 <ul className="space-y-2">
 {currentSlide.steps.map((stepText, sIdx) => (
 <li key={sIdx} className="flex items-start gap-2 text-xs sm:text-[13px] leading-relaxed">
 <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
 <span className={darkMode ? 'text-slate-200' : 'text-slate-700'}>{stepText}</span>
 </li>
 ))}
 </ul>
 </div>
 )}

 {currentSlide.tip && (
 <div className={`p-3 sm:p-3.5 rounded-xl border flex items-start gap-2.5 text-xs leading-relaxed ${
 darkMode
 ? 'bg-amber-400/10 border-amber-400/30 text-amber-100'
 : 'bg-amber-50/90 border-amber-300 text-slate-800'
 }`}>
 <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
 <div>
 <strong className="font-extrabold text-amber-500">Tipp: </strong>
 <span>{currentSlide.tip}</span>
 </div>
 </div>
 )}
 </div>

 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-t flex items-center justify-between gap-2 sm:gap-3 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 type="button"
 onClick={() => setTutorialStep(prev => Math.max(0, prev - 1))}
 disabled={tutorialStep === 0}
 className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border flex items-center gap-1 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 <ChevronLeft className="w-4 h-4" />
 <span>Előző</span>
 </button>

 <span className={`text-xs font-bold ${textMuted}`}>
 {tutorialStep + 1} / {TUTORIAL_SLIDES.length}
 </span>

 {tutorialStep < TUTORIAL_SLIDES.length - 1 ? (
 <button
 type="button"
 onClick={() => setTutorialStep(prev => Math.min(TUTORIAL_SLIDES.length - 1, prev + 1))}
 className="px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1 transition cursor-pointer"
 >
 Következő <ChevronRight className="w-4 h-4" />
 </button>
 ) : (
 <button
 type="button"
 onClick={handleCloseTutorial}
 className="px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-white flex items-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" /> Kezdhetjük!
 </button>
 )}
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* VERZIÓKÖVETÉS MODAL */}
 <AnimatedPresence show={Boolean(isChangelogOpen)} variant="modal" duration={240}>
 {isChangelogOpen && (
 <div
 data-top-modal="true"
 onClick={handleCloseChangelog}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <History className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">Verziókövetés & Újdonságok</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 BGE Progress • Jelenlegi verzió: <strong className={modalHeaderAmber}>{latestRelease?.version}</strong>
 </p>
 </div>
 </div>
 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
 {isAdmin && (
 <button
 type="button"
 onClick={() => {
  if (!isAddingRelease) {
   setNewReleaseDate(getTodayFormattedHu());
   setNewReleaseTime(getCurrentTimeHHMM());
  }
  setIsAddingRelease(!isAddingRelease);
 }}
 className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1 transition cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" />
 <span className="hidden sm:inline">Új verzió</span>
 </button>
 )}
 <button
  data-no-glass="true"
 type="button"
 onClick={handleCloseChangelog}
 className={`p-1.5 cursor-pointer ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>
 </div>

 <div className="bge-step-enter p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 sm:space-y-5 flex-1 min-h-0">
 {(() => {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const curDay = now.getDate();
  const dayOfWeek = now.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(curYear, curMonth - 1, curDay + diffToMonday);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const existingReleases = Array.isArray(allReleases) ? allReleases : [];
  const totalReleasesCount = existingReleases.length;
  let monthCount = 0;
  let weekCount = 0;
  let todayCount = 0;

  existingReleases.forEach((rel) => {
   const parts = String(rel?.date || '').trim().split(/[^0-9]+/).filter(Boolean);
   if (parts.length < 3) return;
   const y = parseInt(parts[0], 10);
   const mo = parseInt(parts[1], 10);
   const d = parseInt(parts[2], 10);
   if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return;
   const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);

   if (y === curYear && mo === curMonth) {
    monthCount += 1;
   }
   if (dt >= weekStart && dt <= weekEnd) {
    weekCount += 1;
   }
   if (y === curYear && mo === curMonth && d === curDay) {
    todayCount += 1;
   }
  });

  const monthSharePct = totalReleasesCount > 0 ? Math.round((monthCount / totalReleasesCount) * 100) : 0;
  const weekSharePct = totalReleasesCount > 0 ? Math.round((weekCount / totalReleasesCount) * 100) : 0;
  const todaySharePct = totalReleasesCount > 0 ? Math.round((todayCount / totalReleasesCount) * 100) : 0;

  return (
   <div className="space-y-2.5 sm:space-y-3">
    <div className={`rounded-2xl border p-3 sm:p-4 flex items-center justify-between gap-3 ${
     darkMode ? 'bg-slate-900/80 border-amber-400/30' : 'bg-amber-50/75 border-amber-300/80'
    }`}>
     <div>
      <p className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider ${textMuted}`}>
       Összes létező verzió
      </p>
      <p className={`text-xs mt-0.5 ${textMuted}`}>
       Havi: <strong>{monthCount}</strong> ({monthSharePct}%) • Heti: <strong>{weekCount}</strong> ({weekSharePct}%) • Napi: <strong>{todayCount}</strong> ({todaySharePct}%)
      </p>
     </div>
     <div className="text-right shrink-0">
      <span className={`text-2xl sm:text-3xl font-black tabular-nums ${textStrong}`}>
       {totalReleasesCount}
      </span>
      <span className={`block text-[10px] font-semibold ${textMuted}`}>
       verzió összesen
      </span>
     </div>
    </div>

    <div className="grid grid-cols-3 gap-2 sm:gap-3">
     <div className={`rounded-2xl border p-3 sm:p-3.5 text-center ${
      darkMode ? 'bg-slate-900/70 border-white/10' : 'bg-white/80 border-slate-200/90'
     }`}>
      <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide ${textMuted}`}>
       Ebben a hónapban
      </p>
      <p className={`text-xl sm:text-2xl font-black mt-1 tabular-nums ${textStrong}`}>
       {monthCount}
      </p>
      <p className={`text-[10px] mt-0.5 ${textMuted}`}>
       az összesből ({monthSharePct}%)
      </p>
     </div>

     <div className={`rounded-2xl border p-3 sm:p-3.5 text-center ${
      darkMode ? 'bg-slate-900/70 border-white/10' : 'bg-white/80 border-slate-200/90'
     }`}>
      <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide ${textMuted}`}>
       Ezen a héten
      </p>
      <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums text-amber-500">
       {weekCount}
      </p>
      <p className={`text-[10px] mt-0.5 ${textMuted}`}>
       az összesből ({weekSharePct}%)
      </p>
     </div>

     <div className={`rounded-2xl border p-3 sm:p-3.5 text-center ${
      darkMode ? 'bg-slate-900/70 border-white/10' : 'bg-white/80 border-slate-200/90'
     }`}>
      <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide ${textMuted}`}>
       Ma
      </p>
      <p className="text-xl sm:text-2xl font-black mt-1 tabular-nums text-emerald-500">
       {todayCount}
      </p>
      <p className={`text-[10px] mt-0.5 ${textMuted}`}>
       az összesből ({todaySharePct}%)
      </p>
     </div>
    </div>
   </div>
  );
 })()}

 {isAdmin && isAddingRelease && (
 <form
 onSubmit={handleSaveNewRelease}
 className={`p-4 rounded-xl border-2 border-amber-400/60 space-y-3 ${
 darkMode ? 'bg-amber-400/10' : 'bg-amber-50/70'
 }`}
 >
 <p className={`text-xs font-extrabold uppercase tracking-wide ${textStrong}`}>
 Új verzióbejegyzés közzététele
 </p>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Verziószám</label>
 <input
 type="text"
 required
 placeholder="Pl. v3.12.0"
 value={newReleaseVersion}
 onChange={e => setNewReleaseVersion(e.target.value)}
 className={`w-full border rounded-lg px-3 py-1.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Dátum</label>
 <input
 type="text"
 required
 placeholder="Pl. 2026. 12. 03."
 value={newReleaseDate}
 onChange={e => setNewReleaseDate(e.target.value)}
 className={`w-full border rounded-lg px-3 py-1.5 focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Időpont (ÓÓ:PP)</label>
 <input
 type="text"
 required
 placeholder="Pl. 23:19"
 value={newReleaseTime}
 onChange={e => setNewReleaseTime(e.target.value)}
 className={`w-full border rounded-lg px-3 py-1.5 font-mono focus:outline-none ${inputStyle}`}
 />
 </div>
 </div>
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 Frissítések felsorolása (soronként egy újítás)
 </label>
 <textarea
 rows={4}
 required
 placeholder={"Új szűrő a tantárgyakhoz\nGyorsabb pontszám-mentés\nHibajavítások"}
 value={newReleaseChangesText}
 onChange={e => setNewReleaseChangesText(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2 focus:outline-none ${inputStyle}`}
 />
 </div>
 <div className="flex justify-end gap-2">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsAddingRelease(false)}
 className={`px-3 py-1.5 text-xs rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingRelease}
 className="px-4 py-1.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer"
 >
 {isSavingRelease ? 'Mentés...' : 'Verzió közzététele'}
 </button>
 </div>
 </form>
 )}

 <div className="space-y-3.5 sm:space-y-4">
 {allReleases.map((rel, idx) => {
 const isLatest = idx === 0;
 return (
 <div
 key={rel.id || rel.version}
 className={`p-3.5 sm:p-4 rounded-2xl border transition ${
 isLatest
 ? darkMode
 ? 'bg-slate-800/80 border-amber-400/50'
 : 'bg-amber-50/50 border-amber-300'
 : bgSubCard
 }`}
 >
 <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
 <div className="flex items-center gap-2 flex-wrap">
 <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
 isLatest
 ? 'bg-amber-400 text-slate-950'
 : darkMode
 ? 'bg-slate-700 text-slate-200'
 : 'bg-slate-200 text-slate-800'
 }`}>
 <Tag className="w-3 h-3" /> {rel.version}
 </span>
 {isLatest && (
 <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
 Legújabb
 </span>
 )}
 </div>
 <div className="flex items-center gap-2">
 <span className={`text-xs font-medium flex items-center gap-1.5 flex-wrap ${textMuted}`}>
 <span className="inline-flex items-center gap-1">
 <Calendar className="w-3.5 h-3.5" /> {rel.date}
 </span>
 {getReleaseTime(rel) && (
 <span className="inline-flex items-center gap-1">
 <span>•</span>
 <Clock className="w-3.5 h-3.5" /> {getReleaseTime(rel)}
 </span>
 )}
 </span>
 {isAdmin && rel.isFirestore && (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => handleDeleteRelease(rel)}
 title="Verzióbejegyzés törlése"
 className="p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 )}
 </div>
 </div>
 <ul className={`space-y-1.5 text-xs sm:text-sm pl-4 list-disc ${
 darkMode ? 'text-slate-200' : 'text-slate-700'
 }`}>
 {(rel.changes || []).map((item, cIdx) => (
 <li key={cIdx} className="leading-relaxed">
 {item}
 </li>
 ))}
 </ul>
 </div>
 );
 })}
 </div>
 </div>

 <div className={`px-4 sm:px-6 py-3.5 border-t flex justify-end shrink-0 ${darkMode ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'}`}>
 <button
 type="button"
 onClick={handleCloseChangelog}
 className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer"
 >
 Rendben
 </button>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* JOKER ZH MODAL */}
 <AnimatedPresence show={Boolean(isJokerModalOpen)} variant="modal" duration={240}>
 {isJokerModalOpen && (
 <div
 data-top-modal={!isJokerUnsavedWarningOpen ? 'true' : undefined}
 onClick={() => requestCloseJokerModal()}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-4xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-violet-600/88 backdrop-blur-xl text-white flex justify-between items-center shrink-0">
 <div className="flex items-center gap-2.5 min-w-0">
 <JokerIcon className="w-5 h-5 shrink-0" />
 <div className="min-w-0">
 <h2 className="font-extrabold text-base leading-tight">
 {jokerModalStep === 'score' ? 'JOKER ZH — Pontszám rögzítése' : 'JOKER ZH'}
 </h2>
 <p className="text-[11px] text-violet-100 whitespace-normal break-words ">
 {jokerModalStep === 'score' && selectedJokerSubject && selectedJokerZh
 ? `${selectedJokerSubject.name} • ${selectedJokerZh.title}`
 : formatSemesterLabel(selectedSemester)}
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={() => requestCloseJokerModal()}
 className="bg-transparent text-violet-100 hover:text-white p-1.5 cursor-pointer disabled:opacity-50"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {jokerModalStep === 'score' && selectedJokerSubject && selectedJokerZh ? (
 <form noValidate onSubmit={handleSaveJokerZh} className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className={`p-3.5 rounded-xl border space-y-1.5 ${
 darkMode
 ? 'bg-violet-500/15 border-violet-500/40 text-violet-100'
 : 'bg-violet-50 border-violet-300 text-violet-950'
 }`}>
 <div className="flex items-center justify-between gap-2">
 <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-violet-600 text-white">
 Kiválasztott Joker ZH
 </span>

 </div>
 <p className={`text-sm font-extrabold pt-0.5 ${textStrong}`}>
 {selectedJokerSubject.name} — {selectedJokerZh.title}
 </p>
 <p className={`text-xs ${darkMode ? 'text-violet-200/85' : 'text-violet-900'}`}>
 Jelenlegi eredmény:{' '}
 <strong>
 {selectedJokerZh.achieved !== null && selectedJokerZh.achieved !== undefined && selectedJokerZh.achieved !== ''
 ? `${formatHu(selectedJokerZh.achieved)} p${selectedJokerZh.max ? ` / ${formatHu(selectedJokerZh.max)} p` : ''}`
 : 'nincs még rögzítve'}
 </strong>
 </p>
 {(jokerDate || jokerTime) && (
 <p className={`text-xs flex items-center gap-1.5 font-semibold ${darkMode ? 'text-amber-300' : 'text-violet-800'}`}>
 <Clock className="w-3.5 h-3.5 shrink-0" />
 <span>Megírás időpontja: {jokerDate || ''}{jokerDate && jokerTime ? ' • ' : ''}{jokerTime || ''}</span>
 </p>
 )}
 </div>

 <div className={`p-3 rounded-xl border space-y-2.5 ${bgSubCard}`}>
 <div className="flex items-center justify-between gap-2">
 <span className={`text-[11px] font-bold uppercase tracking-wide ${textMuted}`}>
 Joker ZH dátuma és időpontja (opcionális)
 </span>
 {pendingJokerInfo && (
 <button
 type="button"
 disabled={isSavingJoker}
 onClick={handleUpdatePendingJokerSchedule}
 className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-violet-600/20 hover:bg-violet-600/30 text-violet-400 border border-violet-500/35 transition cursor-pointer"
 >
 Időpont mentése
 </button>
 )}
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Dátum</label>
 <input
 type="date"
 value={jokerDate || ''}
 onChange={e => setJokerDate(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-violet-500 ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Időpont (óra:perc)</label>
 <div className="relative flex items-center">
 <input
 type="text"
 inputMode="numeric"
 autoComplete="off"
 spellCheck={false}
 maxLength={5}
 placeholder="ÓÓ:PP (pl. 10:00)"
 value={jokerTime || ''}
 onChange={e => setJokerTime(e.target.value)}
 onBlur={e => {
 const raw = String(e.target.value || '').trim();
 if (!raw) return;
 const parsed = parseKeyboardAttendanceTime(raw);
 if (parsed) setJokerTime(parsed);
 }}
 className={`w-full border rounded-lg pl-3 pr-8 py-2 text-xs font-mono focus:outline-none focus:border-violet-500 ${inputStyle}`}
 />
 {jokerTime ? (
 <button
 type="button"
 data-no-glass="true"
 tabIndex={-1}
 onClick={() => setJokerTime('')}
 title="Időpont törlése"
 className={`absolute right-2 p-0.5 rounded transition cursor-pointer ${
 darkMode ? 'text-slate-400 hover:text-rose-400' : 'text-slate-400 hover:text-rose-500'
 }`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 ) : (
 <Clock className={`pointer-events-none absolute right-2.5 w-3.5 h-3.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`} />
 )}
 </div>
 </div>
 </div>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Joker ZH-n elért új pontszám
 </label>
 <div className="flex items-center gap-2">
 <input
 type="number"
 step="0.01"
 autoFocus
 required
 placeholder="Pl. 24,5"
 value={jokerNewScore}
 onChange={e => setJokerNewScore(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-3 sm:py-2.5 text-base font-extrabold focus:outline-none focus:border-violet-500 ${inputStyle}`}
 />
 {selectedJokerZh.max && (
 <span className={`text-xs font-bold shrink-0 ${textMuted}`}>
 / {formatHu(selectedJokerZh.max)} p
 </span>
 )}
 </div>
 {jokerNewScore !== '' && !isNaN(Number(jokerNewScore)) && (
 <p className={`text-xs mt-1.5 ${textMuted}`}>
 Új rögzítendő pontszám: <strong className="text-violet-500">{formatHu(Number(jokerNewScore))} p</strong>
 </p>
 )}
 </div>

 <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/20">

 <div className="flex items-center gap-2 ml-auto">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={() => requestCloseJokerModal()}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Bezár
 </button>
 <button
 type="submit"
 disabled={isSavingJoker || jokerNewScore === ''}
 className="px-4 py-2 text-sm font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-lg flex items-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 {isSavingJoker ? 'Mentés...' : 'Pontszám mentése'}
 </button>
 </div>
 </div>
 </form>
 ) : (
 <form noValidate onSubmit={handleSelectJokerTarget} className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {activeJokerInfo && (
 <div className={`p-3.5 rounded-xl border space-y-2 ${
 darkMode
 ? 'bg-violet-500/15 border-violet-500/40 text-violet-100'
 : 'bg-violet-50 border-violet-300 text-violet-950'
 }`}>
 <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
 <div className="text-xs leading-relaxed">
 <p className="font-bold text-violet-500 uppercase tracking-wide text-[11px]">
 Korábban rögzített Joker ZH
 </p>
 <p className="font-semibold mt-0.5">
 {activeJokerInfo.subject.name} — {activeJokerInfo.assessment.title}
 </p>
 <p className={darkMode ? 'text-violet-200/80' : 'text-violet-800'}>
 Eredeti pontszám:{' '}
 <strong>
 {activeJokerInfo.assessment.jokerOriginalAchieved !== null && activeJokerInfo.assessment.jokerOriginalAchieved !== undefined
 ? `${formatHu(activeJokerInfo.assessment.jokerOriginalAchieved)} p`
 : 'nincs rögzítve'}
 </strong>{' '}
 → Új pontszám: <strong>{formatHu(activeJokerInfo.assessment.achieved)} p</strong>
 </p>
 </div>

 </div>
 </div>
 )}

 <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs leading-relaxed ${
 darkMode
 ? 'bg-violet-500/10 border-violet-500/35 text-violet-100'
 : 'bg-violet-50/80 border-violet-200 text-slate-800'
 }`}>
 <Lightbulb className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
 <p>
 <strong>Hogyan működik?</strong> A táblázatban lévő pontszámok <strong>kattinthatók</strong>: válassz ki egy ZH-t a táblázatból (vagy az alatta lévő listából) a <strong>Joker ZH</strong> megírásához, majd mentsd el a kijelölést. Ezután nyugodtan bezárhatod a menüt, és később — miután megírtad a Joker ZH-t és megvan az eredményed — visszalépve már közvetlenül beírhatod az új pontszámot. <strong>Figyelem:</strong> egy félévben a Joker ZH-t csak egyszer lehet kiválasztani és megírni!
 </p>
 </div>

 <div className="space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <p className={`text-xs font-extrabold uppercase tracking-wide ${textStrong}`}>
 Féléves ZH összefoglaló táblázat
 </p>
 <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-500">
 <span className="w-2.5 h-2.5 rounded-sm bg-amber-400/30 border border-amber-400 inline-block" />
 Top 3 legalacsonyabb pontszámú ZH
 </span>
 </div>

 {jokerOverviewData.rows.length === 0 ? (
 <p className={`text-xs italic p-4 rounded-xl border text-center ${bgSubCard} ${textMuted}`}>
 Ebben a félévben jelenleg nincs olyan tantárgy, amelyhez ZH lenne rögzítve.
 </p>
 ) : (
 <div className={`rounded-xl border overflow-x-auto ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
 <table className="w-full text-left border-collapse text-xs">
 <thead>
 <tr className={darkMode ? 'bg-slate-800/95 text-slate-300 border-b border-slate-700' : 'bg-slate-100 text-slate-700 border-b border-slate-200'}>
 <th className="py-2.5 px-3 font-extrabold">Tantárgy</th>
 <th className="py-2.5 px-2.5 text-center font-extrabold whitespace-nowrap">1. ZH</th>
 <th className="py-2.5 px-2.5 text-center font-extrabold whitespace-nowrap">2. ZH</th>
 <th className="py-2.5 px-2.5 text-center font-extrabold whitespace-nowrap">3. ZH</th>
 </tr>
 </thead>
 <tbody className={`divide-y ${darkMode ? 'divide-slate-800' : 'divide-slate-200'}`}>
 {jokerOverviewData.rows.map(row => {
 const isRowSelected = jokerSubjectId === row.subject.id;
 return (
 <tr
 key={row.subject.id}
 className={
 isRowSelected
 ? darkMode
 ? 'bg-violet-950/30'
 : 'bg-violet-50/60'
 : darkMode
 ? 'bg-slate-900/40 hover:bg-slate-800/40'
 : 'bg-white hover:bg-slate-50/80'
 }
 >
 <td className="py-2.5 px-3 align-top min-w-[175px]">
 <p className={`font-bold leading-snug ${textStrong}`}>
 {row.subject.name}
 </p>
 {row.improvementHint && (
 <p className={`text-[11px] mt-0.5 leading-snug font-medium ${
 darkMode ? 'text-amber-300/90' : 'text-amber-700'
 }`}>
 {row.improvementHint}
 </p>
 )}
 </td>

 {row.slots.map((slot, sIdx) => {
 if (!slot) {
 return (
 <td key={sIdx} className="py-2.5 px-2.5 text-center align-middle">
 <span className="text-slate-400 dark:text-slate-500 font-bold select-none">—</span>
 </td>
 );
 }

 const isTop3Low =
 slot.hasScore &&
 slot.zh.id === row.lowestAssessmentId &&
 jokerOverviewData.top3Ids.has(slot.zh.id);

 const isChosenCell =
 jokerSubjectId === row.subject.id && jokerAssessmentId === slot.zh.id;

 return (
 <td key={sIdx} className="py-2 px-2 text-center align-middle whitespace-nowrap">
 <button
 type="button"
 onClick={() => {
 setJokerSubjectId(row.subject.id);
 setJokerAssessmentId(slot.zh.id);
 }}
 title="Kattints a ZH kiválasztásához"
 className={`px-2 py-1.5 rounded-lg border text-xs font-extrabold transition cursor-pointer inline-flex flex-col items-center justify-center min-w-[54px] ${
 isChosenCell
 ? 'bg-violet-600 text-white border-violet-400 ring-2 ring-violet-400/50 shadow-xs'
 : isTop3Low
 ? darkMode
 ? 'bg-amber-400/20 text-amber-300 border-amber-400/70 ring-1 ring-amber-400/40'
 : 'bg-amber-100 text-amber-950 border-amber-500 ring-1 ring-amber-400/50'
 : slot.hasScore
 ? darkMode
 ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-100 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
 : darkMode
 ? 'bg-slate-800/40 hover:bg-slate-800 text-slate-400 border-dashed border-slate-700'
 : 'bg-slate-50/70 hover:bg-slate-100 text-slate-500 border-dashed border-slate-300'
 }`}
 >
 <span>
 {slot.hasScore ? `${formatHu(slot.totalPts)} p` : '?'}
 </span>
 {isTop3Low && (
 <span className={`text-[9px] font-extrabold uppercase tracking-tight leading-none mt-0.5 ${
 isChosenCell ? 'text-amber-200' : 'text-amber-500'
 }`}>
 Alacsony
 </span>
 )}
 </button>
 </td>
 );
 })}
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 </div>

 {jokerOverviewData.rows.length > 0 && (
 <div className={`p-3.5 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <p className={`text-xs font-extrabold uppercase tracking-wide ${textStrong}`}>
 Melyik tárgy melyik ZH-ját írod újra?
 </p>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 1. Tantárgy kiválasztása
 </label>
 <select
 value={jokerSubjectId}
 onChange={(e) => {
 const nextSubjId = e.target.value;
 setJokerSubjectId(nextSubjId);
 const nextSubj = semesterSubjects.find(s => s.id === nextSubjId);
 const nextFirstZh = (nextSubj?.assessments || []).find(a => a.category === 'ZH');
 setJokerAssessmentId(nextFirstZh?.id || '');
 }}
 className={`w-full border rounded-xl px-3 py-2.5 sm:py-2 font-semibold focus:outline-none focus:border-violet-500 ${inputStyle}`}
 >
 {jokerOverviewData.rows.map(r => (
 <option key={r.subject.id} value={r.subject.id}>
 {r.subject.name} ({r.zhs.length} ZH)
 </option>
 ))}
 </select>
 </div>

 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 2. Újraírandó ZH kiválasztása
 </label>
 {availableZhsForJoker.length === 0 ? (
 <p className={`text-xs italic p-2.5 rounded-lg border ${bgCard} ${textMuted}`}>
 Ehhez a tantárgyhoz nincs ZH.
 </p>
 ) : (
 <select
 value={jokerAssessmentId}
 onChange={(e) => setJokerAssessmentId(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2.5 sm:py-2 font-semibold focus:outline-none focus:border-violet-500 ${inputStyle}`}
 >
 {availableZhsForJoker.map(zh => {
 const currentLabel = zh.achieved !== null && zh.achieved !== undefined && zh.achieved !== ''
 ? `${formatHu(zh.achieved)} p`
 : '?';
 const maxLabel = zh.max ? ` / ${formatHu(zh.max)} p` : '';
 return (
 <option key={zh.id} value={zh.id}>
 {zh.title} (jelenlegi: {currentLabel}{maxLabel})
 </option>
 );
 })}
 </select>
 )}
 </div>
 </div>

 <div className={`pt-2.5 border-t ${darkMode ? 'border-white/10' : 'border-slate-200/80'} space-y-2`}>
 <p className={`text-[11px] font-semibold ${textMuted}`}>
 3. Joker ZH dátuma és időpontja (opcionális — ha megadod, aznap megjelenik a „Ma esedékes” ablakban)
 </p>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Dátum</label>
 <input
 type="date"
 value={jokerDate || ''}
 onChange={e => setJokerDate(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2 font-semibold focus:outline-none focus:border-violet-500 ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>Időpont (óra:perc)</label>
 <div className="relative flex items-center">
 <input
 type="text"
 inputMode="numeric"
 autoComplete="off"
 spellCheck={false}
 maxLength={5}
 placeholder="ÓÓ:PP (pl. 10:00)"
 value={jokerTime || ''}
 onChange={e => setJokerTime(e.target.value)}
 onBlur={e => {
 const raw = String(e.target.value || '').trim();
 if (!raw) return;
 const parsed = parseKeyboardAttendanceTime(raw);
 if (parsed) setJokerTime(parsed);
 }}
 className={`w-full border rounded-xl pl-3 pr-8 py-2 font-mono focus:outline-none focus:border-violet-500 ${inputStyle}`}
 />
 {jokerTime ? (
 <button
 type="button"
 data-no-glass="true"
 tabIndex={-1}
 onClick={() => setJokerTime('')}
 title="Időpont törlése"
 className={`absolute right-2 p-0.5 rounded transition cursor-pointer ${
 darkMode ? 'text-slate-400 hover:text-rose-400' : 'text-slate-400 hover:text-rose-500'
 }`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 ) : (
 <Clock className={`pointer-events-none absolute right-2.5 w-3.5 h-3.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`} />
 )}
 </div>
 </div>
 </div>
 </div>
 </div>
 )}

 <div className="flex justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={() => requestCloseJokerModal()}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingJoker || !selectedJokerZh}
 className="px-4 py-2 text-sm font-bold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-lg flex items-center gap-1.5 transition cursor-pointer"
 >
 <JokerIcon className="w-4 h-4" />
 <span>Joker ZH kiválasztása és mentése</span>
 </button>
 </div>
 </form>
 )}
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* NEM MENTETT MÓDOSÍTÁSOK FIGYELMEZTETŐ ABLAK (JOKER ZH) */}
 <AnimatedPresence show={Boolean(isJokerModalOpen && isJokerUnsavedWarningOpen)} variant="modal" duration={200}>
 {isJokerModalOpen && isJokerUnsavedWarningOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsJokerUnsavedWarningOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-[70] flex items-center justify-center p-4 sm:p-6 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full max-w-md rounded-3xl border overflow-hidden shadow-2xl ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center gap-3 ${modalHeader}`}>
 <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-sm">
 <AlertTriangle className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h3 className="font-extrabold text-sm sm:text-base leading-tight">
 Nem mentett módosítások
 </h3>
 <p className={`text-[11px] font-medium ${textMuted}`}>
 A Joker ZH adatai (időpont / pontszám) megváltoztak
 </p>
 </div>
 </div>

 <div className="p-5 space-y-4">
 <p className={`text-xs sm:text-sm leading-relaxed ${textStrong}`}>
 A Joker ZH szerkesztése közben olyan módosításokat végeztél, amelyeket még nem mentettél el. Mit szeretnél tenni?
 </p>

 <div className="flex flex-col gap-2 pt-1">
 <button
 type="button"
 disabled={isSavingJoker}
 onClick={async () => {
 if (jokerModalStep === 'score') {
 if (jokerNewScore !== '') {
 await handleSaveJokerZh();
 } else {
 await handleUpdatePendingJokerSchedule();
 closeJokerModalForce();
 }
 } else {
 await handleSelectJokerTarget();
 closeJokerModalForce();
 }
 }}
 className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white shadow-md inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>Módosítások mentése</span>
 </button>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setIsJokerUnsavedWarningOpen(false)}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-white/12'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 Vissza
 </button>
 <button
 type="button"
 onClick={() => closeJokerModalForce()}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border-rose-500/40'
 : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
 }`}
 >
 Elvetés és kilépés
 </button>
 </div>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* FÉLÉV TÖRLÉSE MODAL */}
 <AnimatedPresence show={Boolean(semesterToDelete)} variant="modal" duration={240}>
 {semesterToDelete && (
 <div
 data-top-modal="true"
 onClick={() => !isDeletingSemester && setSemesterToDelete(null)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-rose-600/88 backdrop-blur-xl text-white flex justify-between items-center">
 <div className="flex items-center gap-2.5">
 <AlertTriangle className="w-5 h-5 shrink-0" />
 <h2 className="font-extrabold text-sm sm:text-base">Félév végleges törlése</h2>
 </div>
 <button
  data-no-glass="true"
 type="button"
 disabled={isDeletingSemester}
 onClick={() => setSemesterToDelete(null)}
 className="bg-transparent text-rose-100 hover:text-white p-1 cursor-pointer disabled:opacity-50"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0 max-w-2xl w-full mx-auto">
 <div className={`p-3.5 sm:p-4 rounded-xl border-2 border-rose-500/70 space-y-2 ${
 darkMode
 ? 'bg-rose-500/15 text-rose-100'
 : 'bg-rose-50 text-rose-950'
 }`}>
 <p className="font-extrabold text-xs sm:text-sm text-rose-500 uppercase tracking-wide flex items-center gap-1.5">
 <AlertTriangle className="w-4 h-4 shrink-0" />
 Figyelem! Minden adat véglegesen elvész!
 </p>
 <p className="text-xs sm:text-sm leading-relaxed">
 Biztosan törölni szeretnéd a(z) <strong>„{formatSemesterLabel(semesterToDelete)}”</strong> félévet? A művelet <strong>nem vonható vissza</strong>, és véglegesen törli:
 </p>
 <ul className="text-xs space-y-1 pl-4 list-disc font-medium">
 <li>A félév összes tantárgya (<strong>{subjectsCountInDeleteTarget} db tárgy</strong>)</li>
 <li>Minden rögzített ZH-pontszám, pluszpont és egyéni gyűjtő</li>
 <li>Az összes gyakorlati jelenléti bejegyzés</li>
 </ul>
 </div>

 <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
 <button
 type="button"
 disabled={isDeletingSemester}
 onClick={() => setSemesterToDelete(null)}
 className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-semibold rounded-xl border transition cursor-pointer disabled:opacity-50 ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
 }`}
 >
 Mégse
 </button>
 <button
 type="button"
 disabled={isDeletingSemester}
 onClick={handleConfirmDeleteSemester}
 className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
 >
 <Trash2 className="w-4 h-4" />
 {isDeletingSemester ? 'Törlés folyamatban...' : 'Igen, véglegesen törlöm'}
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* EGYÉB GYŰJTŐ LÉTREHOZÁSA / SZERKESZTÉSE MODAL */}
 <AnimatedPresence show={Boolean(bucketModal)} variant="modal" duration={240}>
 {bucketModal && (
 <div
 data-top-modal="true"
 onClick={() => setBucketModal(null)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <h2 className="font-bold text-sm sm:text-base">{bucketModal.id ? 'Gyűjtő szerkesztése' : 'Új egyéb gyűjtő létrehozása'}</h2>
 <button data-no-glass="true" onClick={() => setBucketModal(null)} className={`p-1 cursor-pointer ${modalCloseBtn}`}><X className="w-5 h-5" /></button>
 </div>
 <form onSubmit={handleSaveBucketModal} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>Gyűjtő megnevezése</label>
 <input
 type="text"
 required
 placeholder="Pl. Órai aktivitás, Beadandó feladatok"
 value={bucketModal.title}
 onChange={e => setBucketModal({ ...bucketModal, title: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Maximum beszámítható pont (opcionális)
 </label>
 <input
 type="number"
 step="1"
 placeholder="Hagyd üresen, ha nincs felső limit"
 value={bucketModal.maxPoints}
 onChange={e => setBucketModal({ ...bucketModal, maxPoints: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[11px] mt-1 ${textMuted}`}>
 Ha megadsz egy maximum értéket (pl. 10), a felette szerzett pontok automatikusan elszürkülnek és nem számítanak bele az összpontszámba.
 </p>
 </div>
 <div className="flex justify-end gap-2 pt-2">
 <button data-no-glass="true" type="button" onClick={() => setBucketModal(null)} className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}>Mégse</button>
 <button type="submit" className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer">Mentés</button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* TÉTEL (ZH / PLUSZPONT / EGYÉB / VIZSGA) HOZZÁADÁSA ÉS SZERKESZTÉSE MODAL */}
 <AnimatedPresence show={Boolean(itemModal)} variant="modal" duration={240}>
 {itemModal && (
 <div
 data-top-modal={!isItemUnsavedWarningOpen ? 'true' : undefined}
 onClick={() => requestCloseItemModal()}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <h2 className="font-bold text-sm sm:text-base">
 {itemModal.isAutoExam
 ? `Vizsgapontszám rögzítése (Max: ${formatHu((Number(itemModal.max) > 0 ? Number(itemModal.max) : 100))} p)`
 : activeSubject?.courseKind === 'exam'
 ? `Vizsgapontszám rögzítése (Max: ${formatHu((Number(itemModal.max) > 0 ? Number(itemModal.max) : 100))} p)`
 : `${itemModal.id ? 'Tétel szerkesztése' : 'Új tétel'} (${itemModal.category === 'Egyeb' ? 'Egyéb gyűjtő' : itemModal.category})`}
 </h2>
 <button data-no-glass="true" type="button" onClick={() => requestCloseItemModal()} className={`p-1 cursor-pointer ${modalCloseBtn}`}><X className="w-5 h-5" /></button>
 </div>
 <form noValidate onSubmit={handleSaveItemModal} className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {!itemModal.isAutoExam && activeSubject?.courseKind !== 'exam' && (
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Megnevezés {itemModal.category === 'ZH' && <span className="font-normal">(üresen hagyva: {getNextZhTitle(activeSubject?.assessments)})</span>}
 </label>
 <input
 type="text"
 required={itemModal.category !== 'ZH'}
 placeholder={itemModal.category === 'ZH' ? getNextZhTitle(activeSubject?.assessments) : 'Pl. Órai aktivitás, Beadandó'}
 value={itemModal.title}
 onChange={e => setItemModal({ ...itemModal, title: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 </div>
 )}

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>Dátum (opcionális)</label>
 <input
 type="date"
 value={itemModal.date || ''}
 onChange={e => setItemModal({ ...itemModal, date: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>Időpont (óra:perc, opcionális)</label>
 <div className="relative flex items-center">
 <input
 type="text"
 inputMode="numeric"
 autoComplete="off"
 spellCheck={false}
 maxLength={5}
 placeholder="ÓÓ:PP (pl. 10:15)"
 title="Időpont megadása (pl. 10:15, 08:20 vagy 1015)"
 value={itemModal.time || ''}
 onChange={e => setItemModal({ ...itemModal, time: e.target.value })}
 onBlur={e => {
 const raw = String(e.target.value || '').trim();
 if (!raw) return;
 const parsed = parseKeyboardAttendanceTime(raw);
 if (parsed) {
 setItemModal(prev => prev ? { ...prev, time: parsed } : prev);
 }
 }}
 className={`w-full border rounded-lg pl-3 pr-8 py-2.5 sm:py-2 font-mono focus:outline-none ${inputStyle}`}
 />
 {itemModal.time ? (
 <button
 type="button"
 data-no-glass="true"
 tabIndex={-1}
 onClick={() => setItemModal(prev => prev ? { ...prev, time: '' } : prev)}
 title="Időpont törlése"
 className={`absolute right-2 p-0.5 rounded transition cursor-pointer ${
 darkMode ? 'text-slate-400 hover:text-rose-400' : 'text-slate-400 hover:text-rose-500'
 }`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 ) : (
 <Clock className={`pointer-events-none absolute right-2.5 w-3.5 h-3.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`} />
 )}
 </div>
 </div>
 </div>

 <div className={`grid grid-cols-1 ${(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) ? '' : 'sm:grid-cols-2'} gap-3`}>
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 {(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) ? 'Elért eredmény (%)' : 'Elért pont'}
 </label>
 <div className="relative">
 <input
 type="number"
 step="any"
 autoFocus
 placeholder={(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) ? 'Pl. 74 (üresen hagyható)' : 'Üresen hagyható'}
 value={itemModal.achieved}
 onChange={e => setItemModal({ ...itemModal, achieved: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) ? 'pr-9' : ''} ${inputStyle}`}
 />
 {(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) && (
 <span className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-extrabold ${textMuted}`}>%</span>
 )}
 </div>
 </div>
 {!(activeSubject?.courseKind === 'exam' || itemModal.isAutoExam) && (
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Max pont (opcionális)
 </label>
 <input
 type="number"
 step="any"
 placeholder="Üresen hagyható"
 value={itemModal.max}
 onChange={e => setItemModal({ ...itemModal, max: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none disabled:opacity-60 ${inputStyle}`}
 />
 </div>
 )}
 </div>

 {(itemModal.isAutoExam || itemModal.category === 'ZH') && (
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 ZH / vizsga többletpont (opcionális)
 </label>
 <input
 type="number"
 step="0.5"
 placeholder="Pl. 2 (szabadon megadható, korlátlan)"
 value={itemModal.bonusPoints ?? ''}
 onChange={e => setItemModal({ ...itemModal, bonusPoints: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[11px] mt-1 ${textMuted}`}>
 Közvetlenül a ZH / vizsga pontszámához adódik hozzá (a százalékba és a minimumba is beleszámít).
 </p>
 </div>
 )}

 <div className="flex justify-end gap-2 pt-2">
 <button data-no-glass="true" type="button" onClick={() => requestCloseItemModal()} className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}>Mégse</button>
 <button type="submit" className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer">Mentés</button>
 </div>

 {itemModal.id && !itemModal.isAutoExam && activeSubject?.courseKind !== 'exam' && (
 <div className={`pt-4 mt-2 border-t ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
 {!itemModal.confirmDelete ? (
 <button
 type="button"
 onClick={() => setItemModal({ ...itemModal, confirmDelete: true })}
 className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold border flex items-center justify-center gap-2 transition cursor-pointer ${
 darkMode
 ? 'bg-rose-950/30 hover:bg-rose-900/50 text-rose-400 border-rose-500/40'
 : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
 }`}
 >
 <Trash2 className="w-4 h-4" />
 <span>Tétel törlése</span>
 </button>
 ) : (
 <div className={`p-3.5 rounded-xl border-2 space-y-2.5 ${
 darkMode
 ? 'bg-rose-950/45 border-rose-500/70 text-rose-100'
 : 'bg-rose-50 border-rose-400 text-rose-950'
 }`}>
 <div className="flex items-start gap-2">
 <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
 <p className="text-xs font-bold leading-snug">
 Biztosan törölni szeretnéd ezt a tételt („{itemModal.title || 'Névtelen tétel'}”)? Ez a művelet nem vonható vissza!
 </p>
 </div>
 <div className="grid grid-cols-2 gap-2 pt-0.5">
 <button
 type="button"
 onClick={() => setItemModal({ ...itemModal, confirmDelete: false })}
 className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 Mégse
 </button>
 <button
 type="button"
 onClick={() => handleDeleteAssessment(itemModal.id, true)}
 className="py-2 px-3 rounded-lg text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Trash2 className="w-3.5 h-3.5" />
 <span>Igen, törlés</span>
 </button>
 </div>
 </div>
 )}
 </div>
 )}
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* NEM MENTETT MÓDOSÍTÁSOK FIGYELMEZTETŐ ABLAK (TÉTELSZERKESZTÉS) */}
 <AnimatedPresence show={Boolean(itemModal && isItemUnsavedWarningOpen)} variant="modal" duration={200}>
 {itemModal && isItemUnsavedWarningOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsItemUnsavedWarningOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-[70] flex items-center justify-center p-4 sm:p-6 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full max-w-md rounded-3xl border overflow-hidden shadow-2xl ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center gap-3 ${modalHeader}`}>
 <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
 <AlertTriangle className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h3 className="font-extrabold text-sm sm:text-base leading-tight">
 Nem mentett módosítások
 </h3>
 <p className={`text-[11px] font-medium ${textMuted}`}>
 A tétel adatai megváltoztak
 </p>
 </div>
 </div>

 <div className="p-5 space-y-4">
 <p className={`text-xs sm:text-sm leading-relaxed ${textStrong}`}>
 A tétel szerkesztése közben olyan módosításokat végeztél, amelyeket még nem mentettél el. Mit szeretnél tenni?
 </p>

 <div className="flex flex-col gap-2 pt-1">
 <button
 type="button"
 onClick={() => handleSaveItemModal()}
 className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>Módosítások mentése</span>
 </button>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setIsItemUnsavedWarningOpen(false)}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-white/12'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
 }`}
 >
 Vissza
 </button>
 <button
 type="button"
 onClick={() => closeItemModalForce()}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 darkMode
 ? 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border-rose-500/40'
 : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
 }`}
 >
 Elvetés és kilépés
 </button>
 </div>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* INFORMÁCIÓS MAGYARÁZÓ ABLAK (SÚLYOZOTT ÁTLAG / KKI) */}
 <AnimatedPresence show={Boolean(infoTooltipModal)} variant="modal" duration={200}>
 {infoTooltipModal && (
 <div
 data-top-modal="true"
 onClick={() => setInfoTooltipModal(null)}
 className={`fixed inset-0 ${modalBackdrop} z-[75] flex items-center justify-center p-4 sm:p-6 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full max-w-md rounded-3xl border overflow-hidden shadow-2xl ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center justify-between gap-3 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
 <Info className="w-4.5 h-4.5" />
 </div>
 <h3 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">
 {infoTooltipModal.title}
 </h3>
 </div>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setInfoTooltipModal(null)}
 className={`p-1 cursor-pointer ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[75dvh]">
 {infoTooltipModal.kind === 'kki_breakdown' ? (
 <div className="space-y-4">
  {/* Élő kártya-előnézet vizuális kiemelésekkel */}
  <div className={`relative rounded-2xl border p-4 shadow-inner ${
   isOledMode
    ? 'bg-black border-white/15'
    : darkMode
     ? 'bg-slate-950/85 border-slate-700/80'
     : 'bg-slate-50 border-slate-200'
  }`}>
   <div className="flex items-center justify-between gap-2 mb-2">
    <span className={`text-[10px] font-bold uppercase tracking-wider ${textMuted}`}>
     Jelenlegi kártyád
    </span>
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
     darkMode ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600 border border-slate-200'
    }`}>
     {infoTooltipModal.teljesitettKredit} / {infoTooltipModal.felvettKredit} kredit
    </span>
   </div>

   <div className={`rounded-xl border p-3.5 ${
    isOledMode
     ? 'bg-zinc-950 border-white/15'
     : darkMode
      ? 'bg-slate-900/90 border-slate-700/70'
      : 'bg-white border-slate-200 shadow-xs'
   }`}>
    <p className={`text-[11px] font-semibold uppercase tracking-wide ${textMuted}`}>
     Aktuális értékeid
    </p>
    <div className="flex items-center flex-wrap gap-2 mt-1.5">
     <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 text-sm sm:text-base font-extrabold ${
      darkMode
       ? 'bg-amber-400/15 border-amber-400/80 text-amber-200'
       : 'bg-amber-50 border-amber-400 text-amber-900'
     }`}>
      <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black inline-flex items-center justify-center shrink-0">1</span>
      KKI: {infoTooltipModal.kki}
     </span>
     <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 text-sm sm:text-base font-extrabold ${
      darkMode
       ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-200'
       : 'bg-emerald-50 border-emerald-400 text-emerald-900'
     }`}>
      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white text-[10px] font-black inline-flex items-center justify-center shrink-0">2</span>
      Súlyozott átlag: {infoTooltipModal.atlag}
     </span>
    </div>
   </div>

   {/* Összekötő nyíl a magyarázatokhoz */}
   <div className="flex justify-center pt-2.5 -mb-1" aria-hidden="true">
    <svg width="24" height="16" viewBox="0 0 24 16" fill="none" className={darkMode ? 'text-slate-500' : 'text-slate-400'}>
     <path d="M12 1V13M12 13L6.5 7.5M12 13L17.5 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
   </div>
  </div>

  {/* Számozott, színkódolt magyarázatok */}
  <div className="space-y-2.5">
   <div className={`p-3 rounded-2xl border flex items-start gap-2.5 ${
    darkMode ? 'bg-amber-950/25 border-amber-400/40' : 'bg-amber-50/80 border-amber-200'
   }`}>
    <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black inline-flex items-center justify-center shrink-0 mt-0.5">1</span>
    <div className="min-w-0 text-xs leading-relaxed">
     <p className={`font-extrabold ${darkMode ? 'text-amber-200' : 'text-amber-950'}`}>
      Korrigált kreditindex (KKI): <span className="font-black">{infoTooltipModal.kki}</span>
     </p>
     <p className={textMuted}>
      A félévben teljesített kreditek és jegyek alapján, a teljesített/felvett kreditek arányával korrigálva. <strong className={textStrong}>Minden félévben ezt nézik a tanulmányi ösztöndíjakhoz!</strong>
     </p>
    </div>
   </div>

   <div className={`p-3 rounded-2xl border flex items-start gap-2.5 ${
    darkMode ? 'bg-emerald-950/25 border-emerald-500/35' : 'bg-emerald-50/70 border-emerald-200'
   }`}>
    <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[11px] font-black inline-flex items-center justify-center shrink-0 mt-0.5">2</span>
    <div className="min-w-0 text-xs leading-relaxed">
     <p className={`font-extrabold ${darkMode ? 'text-emerald-200' : 'text-emerald-950'}`}>
      Súlyozott tanulmányi átlag: <span className="font-black">{infoTooltipModal.atlag}</span>
     </p>
     <p className={textMuted}>
      A teljesített tárgyak kredittel súlyozott átlaga. <strong className={textStrong}>Tanév végén (tavasszal) a 2 félévet összesítve ez alapján döntenek az átsorolásról</strong> (önköltséges / államilag támogatott).
     </p>
    </div>
   </div>
  </div>
 </div>
 ) : (
 <p className={`text-xs sm:text-sm leading-relaxed whitespace-pre-line ${textStrong}`}>
 {infoTooltipModal.body}
 </p>
 )}
 <div className="flex justify-end pt-1">
 <button
 type="button"
 onClick={() => setInfoTooltipModal(null)}
 className="px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm transition cursor-pointer"
 >
 Értem
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* ÚJ FÉLÉV LÉTREHOZÁSA MODAL */}
 <AnimatedPresence show={Boolean(isSemesterModalOpen)} variant="modal" duration={240}>
 {isSemesterModalOpen && (
 <div
 data-top-modal="true"
 onClick={() => setIsSemesterModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <h2 className="font-bold text-sm sm:text-base">Új félév létrehozása</h2>
 <button data-no-glass="true" onClick={() => setIsSemesterModalOpen(false)} className={`p-1 cursor-pointer ${modalCloseBtn}`}><X className="w-5 h-5" /></button>
 </div>
 <form onSubmit={handleAddSemester} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 1. Félév kezdésének éve
 </label>
 <input
 type="number"
 min="2000"
 max="2099"
 step="1"
 required
 placeholder="Pl. 2026"
 value={newSemesterStartYear}
 onChange={e => setNewSemesterStartYear(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 2. Időszak kiválasztása
 </label>
 <div className="grid grid-cols-2 gap-2.5">
 <button
 type="button"
 onClick={() => setNewSemesterSeason('osz')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 newSemesterSeason === 'osz'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 Ősz (/1)
 </button>
 <button
 type="button"
 onClick={() => setNewSemesterSeason('tavasz')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 newSemesterSeason === 'tavasz'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 Tavasz (/2)
 </button>
 </div>
 </div>

 {generatedSemesterPreview && (
 <div className={`p-3.5 rounded-xl border ${
 isGeneratedSemesterDuplicate
 ? darkMode
 ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
 : 'bg-rose-50 border-rose-300 text-rose-900'
 : bgSubCard
 }`}>
 <p className={`text-[11px] font-semibold uppercase ${textMuted}`}>
 Létrehozandó félév megnevezése:
 </p>
 <p className={`text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {generatedSemesterPreview.fullLabel}
 </p>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 {generatedSemesterPreview.description}
 </p>
 {isGeneratedSemesterDuplicate && (
 <p className="text-xs font-bold text-rose-500 mt-1.5">
 Ez a félév már szerepel a listádban!
 </p>
 )}
 </div>
 )}

 <div className="flex justify-end gap-2 pt-2">
 <button data-no-glass="true" type="button" onClick={() => setIsSemesterModalOpen(false)} className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}>Mégse</button>
 <button
 type="submit"
 disabled={!generatedSemesterPreview || isGeneratedSemesterDuplicate}
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 rounded-lg cursor-pointer"
 >
 Félév létrehozása
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* FÉLÉV ÉVÉNEK / IDŐSZAKÁNAK MÓDOSÍTÁSA MODAL */}
 <AnimatedPresence show={Boolean(editingSemesterOldName)} variant="modal" duration={240}>
 {editingSemesterOldName && (
 <div
 data-top-modal="true"
 onClick={() => !isUpdatingSemester && setEditingSemesterOldName(null)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="min-w-0">
 <h2 className="font-bold text-sm sm:text-base">Félév módosítása</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>Jelenlegi: {formatSemesterLabel(editingSemesterOldName)}</p>
 </div>
 <button
  data-no-glass="true"
 type="button"
 disabled={isUpdatingSemester}
 onClick={() => setEditingSemesterOldName(null)}
 className={`p-1 cursor-pointer disabled:opacity-50 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>
 <form onSubmit={handleUpdateSemester} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 1. Félév kezdésének éve
 </label>
 <input
 type="number"
 min="2000"
 max="2099"
 step="1"
 required
 placeholder="Pl. 2026"
 value={editSemesterStartYear}
 onChange={e => setEditSemesterStartYear(e.target.value)}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 2. Időszak kiválasztása
 </label>
 <div className="grid grid-cols-2 gap-2.5">
 <button
 type="button"
 onClick={() => setEditSemesterSeason('osz')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 editSemesterSeason === 'osz'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 Ősz (/1)
 </button>
 <button
 type="button"
 onClick={() => setEditSemesterSeason('tavasz')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
 editSemesterSeason === 'tavasz'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 Tavasz (/2)
 </button>
 </div>
 </div>

 {editSemesterPreview && (
 <div className={`p-3.5 rounded-xl border ${
 isEditSemesterDuplicate
 ? darkMode
 ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
 : 'bg-rose-50 border-rose-300 text-rose-900'
 : bgSubCard
 }`}>
 <p className={`text-[11px] font-semibold uppercase ${textMuted}`}>
 Módosított félév megnevezése:
 </p>
 <p className={`text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {editSemesterPreview.fullLabel}
 </p>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 {editSemesterPreview.description}
 </p>
 {isEditSemesterDuplicate && (
 <p className="text-xs font-bold text-rose-500 mt-1.5">
 Ilyen félév már létezik a listádban!
 </p>
 )}
 </div>
 )}

 <div className="flex justify-end gap-2 pt-2">
 <button
 data-no-glass="true"
 type="button"
 disabled={isUpdatingSemester}
 onClick={() => setEditingSemesterOldName(null)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isUpdatingSemester || !editSemesterPreview || isEditSemesterDuplicate}
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 rounded-lg cursor-pointer"
 >
 {isUpdatingSemester ? 'Mentés...' : 'Módosítás mentése'}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* TANTÁRGY LÉTREHOZÁSA (LÉPÉSENKÉNTI WIZARD + SABLONOK) ÉS BEÁLLÍTÁSAI MODAL */}
 <AnimatedPresence show={Boolean(isSubjectModalOpen && editingSubject)} variant="modal" duration={240}>
 {isSubjectModalOpen && editingSubject && (
 <div
 data-top-modal="true"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="min-w-0">
 <h2 className="font-bold text-sm sm:text-base whitespace-normal break-words ">
 {editingSubject.id
 ? isSim
 ? 'Szimulált jegy beállítása'
 : 'Tantárgy beállításai'
 : subjectModalMode === 'template'
 ? 'Tallózás a sablonok közül'
 : subjectModalMode === 'wizard'
 ? `Új tárgy felvétele (${subjectWizardStep} / ${editingSubject.disablePointCalc || editingSubject.courseKind === 'exam' ? 3 : 5}. lépés)`
 : 'Tárgyfelvétel'}
 </h2>
 {!editingSubject.id && subjectModalMode === 'template' && activeMajorObject && (
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 Szak: {activeMajorObject.label}
 </p>
 )}
 {!editingSubject.id && subjectModalMode === 'wizard' && editingSubject.name.trim() && (
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 {editingSubject.name.trim()}{editingSubject.credits !== '' ? ` • ${editingSubject.credits} kredit` : ''}
 </p>
 )}
 {editingSubject.id && editingSubject.name.trim() && (
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 {editingSubject.name.trim()}{editingSubject.credits !== '' ? ` • ${editingSubject.credits} kredit` : ''}
 </p>
 )}
 </div>
 <button
  data-no-glass="true"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {!editingSubject.id && subjectModalMode === 'choice' ? (
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className="space-y-1">
 <h3 className={`font-extrabold text-base sm:text-lg ${textStrong}`}>
 Hogyan szeretnéd felvenni a tantárgyat?
 </h3>
 <p className={`text-xs sm:text-sm leading-relaxed ${textMuted}`}>
 Választhatsz az előre elkészített BGE tárgysablonok közül, vagy a lépésenkénti varázslóval létrehozhatsz egy teljesen új tárgyat a <strong className={textStrong}>{formatSemesterLabel(editingSubject.semester || selectedSemester)}</strong> félévbe.
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
 <button
 type="button"
 onClick={() => {
 setSubjectModalMode('template');
 setTemplateSemesterScope('current');
 setTemplateSearch('');
 if (!selectedSubjectMajorId && userMajorId) {
 setSelectedSubjectMajorId(userMajorId);
 }
 if (templates.length === 0) {
 fetchTemplates(true);
 }
 }}
 className={`p-5 rounded-2xl border-2 text-left flex flex-col justify-between gap-4 transition cursor-pointer group ${
 darkMode
 ? 'bg-amber-400/10 hover:bg-amber-400/20 border-amber-400/50 text-amber-100'
 : 'bg-amber-50/90 hover:bg-amber-100/80 border-amber-400 text-slate-900'
 }`}
 >
 <div className="flex items-start justify-between gap-3">
 <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
 <Layers className="w-6 h-6" />
 </div>
 <ChevronRight className="w-5 h-5 text-amber-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
 </div>
 <div>
 <span className={`text-sm sm:text-base font-extrabold block ${textStrong}`}>
 Tallózás a sablonok közül
 </span>
 <span className={`text-xs block mt-1 leading-relaxed ${textMuted}`}>
 BGE szakok mintatanterve és előre beállított ZH-, pont- és jelenléti sablonok egy kattintással.
 </span>
 </div>
 </button>

 <button
 type="button"
 onClick={() => {
 setSubjectWizardStep(1);
 setSubjectModalMode('wizard');
 }}
 className={`p-5 rounded-2xl border-2 text-left flex flex-col justify-between gap-4 transition cursor-pointer group ${
 darkMode
 ? 'bg-sky-500/10 hover:bg-sky-500/20 border-sky-400/45 text-sky-100'
 : 'bg-sky-50/90 hover:bg-sky-100/80 border-sky-400 text-slate-900'
 }`}
 >
 <div className="flex items-start justify-between gap-3">
 <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
 <Plus className="w-6 h-6" />
 </div>
 <ChevronRight className="w-5 h-5 text-sky-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
 </div>
 <div>
 <span className={`text-sm sm:text-base font-extrabold block ${textStrong}`}>
 Új tárgy felvétele
 </span>
 <span className={`text-xs block mt-1 leading-relaxed ${textMuted}`}>
 Lépésenkénti varázsló: név, kredit, besorolás, pontszámítás, gyakorlatok és tárgyteljesítési feltételek.
 </span>
 </div>
 </button>
 </div>

 <div className="flex justify-end pt-2">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`px-4 py-2 text-xs sm:text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 </div>
 </div>
 ) : !editingSubject.id && subjectModalMode === 'template' && !selectedSubjectMajorId ? (
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 <div className="flex items-start gap-3">
 <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <GraduationCap className="w-6 h-6" />
 </div>
 <div>
 <h3 className={`font-extrabold text-sm sm:text-base ${textStrong}`}>
 Milyen szakon tanulsz?
 </h3>
 <p className={`text-xs mt-0.5 leading-relaxed ${textMuted}`}>
 Válaszd ki a BGE alapszakodat a mintatanterv szerinti tárgysablonok böngészéséhez:
 </p>
 </div>
 </div>

 <div className="space-y-2">
 {BGE_MAJORS.map(major => (
 <button
 key={major.id}
 type="button"
 onClick={() => {
 setSelectedSubjectMajorId(major.id);
 setTemplateSemesterScope('current');
 setTemplateSearch('');
 if (major.isGazdinfo && templates.length === 0) {
 fetchTemplates(true);
 }
 }}
 className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition cursor-pointer ${
 major.isGazdinfo
 ? darkMode
 ? 'bg-amber-400/10 hover:bg-amber-400/20 border-amber-400/50 text-amber-100'
 : 'bg-amber-50/90 hover:bg-amber-100/80 border-amber-400 text-slate-900'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-100'
 : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
 }`}
 >
 <div className="min-w-0">
 <span className="text-xs sm:text-sm font-bold block leading-snug">
 {major.label}
 </span>
 <span className={`text-[11px] block mt-0.5 ${major.isGazdinfo ? 'text-amber-500 font-semibold' : textMuted}`}>
 {major.isGazdinfo
 ? 'Ellenőrzött ZH- és pontszámsablonok'
 : 'BGE mintatanterv tárgyai (kreditek és félévek szerint)'}
 </span>
 </div>
 <ChevronRight className="w-4 h-4 text-amber-500 shrink-0" />
 </button>
 ))}
 </div>

 <div className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
 darkMode ? 'border-slate-800' : 'border-slate-200'
 }`}>
 <button
 type="button"
 onClick={() => setSubjectModalMode('choice')}
 className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
 }`}
 >
 <ArrowLeft className="w-3.5 h-3.5" /> Vissza
 </button>

 <button
 data-no-glass="true"
 type="button"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`px-4 py-2 text-xs sm:text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 </div>
 </div>
 ) : !editingSubject.id && subjectModalMode === 'template' && selectedSubjectMajorId ? (
 <>
 <div className={`px-4 sm:px-6 pt-3 pb-2 border-b flex items-center justify-between gap-2 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
 }`}>
 <div className="flex items-center gap-2 min-w-0">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setSubjectModalMode('choice')}
 className={`p-1 rounded-lg transition cursor-pointer shrink-0 ${
 darkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200 text-slate-700'
 }`}
 title="Vissza a választáshoz"
 >
 <ArrowLeft className="w-4 h-4" />
 </button>
 <span className={`text-xs font-semibold whitespace-normal break-words ${textMuted}`}>
 Szak: <strong className={textStrong}>{activeMajorObject?.label || 'Egyedi'}</strong>
 </span>
 </div>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setSelectedSubjectMajorId(null)}
 className="text-xs font-bold text-amber-500 hover:underline cursor-pointer shrink-0"
 >
 Szak váltása
 </button>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {shouldShowTemplateWarning && (
 <div className={`p-3.5 rounded-xl border-2 flex items-start gap-2.5 text-xs leading-relaxed ${
 darkMode
 ? 'bg-amber-500/10 border-amber-400/50 text-amber-100'
 : 'bg-amber-50 border-amber-400 text-amber-950'
 }`}>
 <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
 <div>
 <p className="font-extrabold text-amber-500 mb-0.5">
 Figyelem! Ellenőrizd a tárgyteljesítési feltételeket!
 </p>
 <p>
 A sablonban szereplő ponthatárok és jelenléti minimumok eltérhetnek. Minden sablonból felvett tárgynál nézd át a hivatalos, jelenlegi félévedre vonatkozó <strong>tantárgyleírás / tárgyteljesítési feltételek</strong> dokumentumot, és ha szükséges, módosítsd őket a tárgy <strong>Beállítások</strong> menüjén belül!
 </p>
 </div>
 </div>
 )}

 <div className={`p-3 rounded-xl border text-xs leading-relaxed ${bgSubCard} ${textMuted}`}>
 Válassz a(z) <strong className={textStrong}>{activeMajorObject?.label}</strong> szak{' '}
 <strong className={textStrong}>{formatSemesterLabel(editingSubject.semester || selectedSemester)}</strong> félévének sablonjaiból:
 </div>

 <div className="flex items-center gap-2">
 <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border flex-1 text-xs font-semibold bg-slate-500/5 border-slate-500/20">
 <button
 type="button"
 onClick={() => setTemplateSemesterScope('current')}
 className={`py-2 px-2 rounded-lg transition cursor-pointer whitespace-normal break-words ${
 templateSemesterScope === 'current'
 ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
 : textMuted
 }`}
 >
 Csak ez a félév ({semesterMatchingTemplates.length})
 </button>
 <button
 type="button"
 onClick={() => setTemplateSemesterScope('all')}
 className={`py-2 px-2 rounded-lg transition cursor-pointer whitespace-normal break-words ${
 templateSemesterScope === 'all'
 ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
 : textMuted
 }`}
 >
 Összes félév ({activeMajorTemplates.length})
 </button>
 </div>

 {selectedSubjectMajorId === 'gazdasaginformatikus' && (
 <button
 type="button"
 disabled={isRefreshingTemplates}
 onClick={() => fetchTemplates(true)}
 title="Sablonok frissítése a felhőből"
 className={`p-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 <RefreshCw className={`w-4 h-4 ${isRefreshingTemplates ? 'animate-spin text-amber-500' : ''}`} />
 </button>
 )}
 </div>

 <div className="relative">
 <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`} />
 <input
 type="text"
 placeholder="Keresés tantárgy neve alapján..."
 value={templateSearch}
 onChange={e => setTemplateSearch(e.target.value)}
 className={`w-full border rounded-lg pl-9 pr-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 </div>

 {filteredTemplates.length === 0 ? (
 <div className={`p-5 rounded-xl border text-center space-y-2 ${bgSubCard}`}>
 <p className={`text-sm font-semibold ${textStrong}`}>
 {activeMajorTemplates.length === 0
 ? 'Még nincs közzétett sablon ehhez a szakhoz.'
 : templateSemesterScope === 'current' && semesterMatchingTemplates.length === 0
 ? `A(z) ${formatSemesterLabel(editingSubject.semester || selectedSemester)} félévhez még nincs sablon ebben a szakban.`
 : 'Nincs a keresésnek megfelelő sablon.'}
 </p>
 {templateSemesterScope === 'current' && activeMajorTemplates.length > 0 && (
 <button
 type="button"
 onClick={() => setTemplateSemesterScope('all')}
 className="px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-400/20 text-amber-500 border border-amber-400/40 cursor-pointer"
 >
 Összes félév sablonjainak mutatása ({activeMajorTemplates.length})
 </button>
 )}
 <button
 type="button"
 onClick={() => { setSubjectWizardStep(1); setSubjectModalMode('wizard'); }}
 className="px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-400 text-slate-950 cursor-pointer ml-2"
 >
 Új tárgy felvétele
 </button>
 </div>
 ) : (
 <div className="space-y-2.5">
 {filteredTemplates.map(tpl => {
 const zhCount = (tpl.assessments || []).filter(a => a.category === 'ZH').length;
 const isAdded = isTemplateAlreadyTaken(tpl);
 const isTplElective = (tpl.courseType || 'mandatory') === 'elective';
 const semDisplay = tpl.sourceSemester
 ? formatSemesterLabel(tpl.sourceSemester)
 : tpl.sourceSemesterOrdinal
 ? `${tpl.sourceSemesterOrdinal}. félév`
 : '';
 return (
 <div
 key={tpl.id}
 className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${bgSubCard}`}
 >
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 flex-wrap">
 <span className="text-xs font-bold text-amber-500">{tpl.credits} kredit</span>
 <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
 isTplElective
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300'
 : darkMode
 ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
 : 'bg-sky-50 text-sky-700 border-sky-300'
 }`}>
 {isTplElective ? 'Szabadon választott' : 'Kötelező'}
 </span>
 {tpl.courseKind === 'exam' && (
 <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
 darkMode
 ? 'bg-violet-500/15 text-violet-300 border-violet-500/35'
 : 'bg-violet-50 text-violet-700 border-violet-300'
 }`}>
 Vizsgakurzus
 </span>
 )}
 {semDisplay && (
 <span className={`text-[11px] px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/80 text-slate-700'
 }`}>
 {semDisplay}
 </span>
 )}
 </div>
 <h4 className={`font-bold text-sm mt-1 break-words ${textStrong}`}>{tpl.name}</h4>
 <p className={`text-[11px] mt-1 ${textMuted}`}>
 {tpl.courseKind === 'exam'
 ? 'Vizsgakurzus (2-es határ: 59,5 p • Max: 100 p)'
 : `Aláírás: ${formatHu(tpl.alairasMin)} p • Megajánlott: ${formatHu(tpl.megajanlottMin)} p • ${zhCount} ZH • ${tpl.totalClasses || 0} gyak.`}
 </p>
 </div>

 <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
 {isAdmin && !tpl.isWebScrapedMajor && (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => handleDeleteTemplate(tpl.id, tpl.name)}
 title="Sablon törlése (Admin)"
 className="p-2 text-slate-400 hover:text-rose-500 cursor-pointer"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 )}
 <button
 type="button"
 disabled={isAdded}
 onClick={() => handleCreateFromTemplate(tpl)}
 title={isAdded ? 'Ez a tantárgy már fel van véve a tárgyaid közé' : 'Tantárgy felvétele'}
 className={`px-3.5 py-2 sm:py-1.5 text-xs font-bold rounded-lg flex items-center gap-1 transition ${
 isAdded
 ? 'bg-emerald-500/85 text-white cursor-not-allowed opacity-90'
 : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
 }`}
 >
 {isAdded ? (
 <>
 <Check className="w-3.5 h-3.5" /> Már felvéve
 </>
 ) : (
 <>
 <Plus className="w-3.5 h-3.5" /> Felvétel
 </>
 )}
 </button>
 </div>
 </div>
 );
 })}
 </div>
 )}

 <div className="flex items-center justify-between pt-2">
 <button
 type="button"
 onClick={() => { setSubjectWizardStep(1); setSubjectModalMode('wizard'); }}
 className={`px-3.5 py-2 text-xs font-bold rounded-lg border cursor-pointer flex items-center gap-1.5 ${
 darkMode ? 'bg-slate-800 text-amber-400 border-slate-700 hover:bg-slate-700' : 'bg-white text-slate-800 border-slate-300 hover:bg-amber-50'
 }`}
 >
 <Plus className="w-3.5 h-3.5" /> Új tárgy felvétele kézzel
 </button>
 <button
 type="button"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer ${
 darkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
 }`}
 >
 Kész
 </button>
 </div>
 </div>
 </>
 ) : !editingSubject.id && subjectModalMode === 'wizard' ? (
 (() => {
 const isShortWizard = Boolean(editingSubject.disablePointCalc || editingSubject.courseKind === 'exam');
 const totalWizardSteps = isShortWizard ? 3 : 5;
 const stepLabels = isShortWizard
 ? ['Név & kredit', 'Besorolás', 'Pontszámítás']
 : ['Név & kredit', 'Besorolás', 'Pontszámítás', 'Gyakorlat', 'Feltételek'];
 const canGoStep1Next = Boolean(
 String(editingSubject.name || '').trim().length > 0 &&
 editingSubject.credits !== '' &&
 editingSubject.credits !== null &&
 editingSubject.credits !== undefined &&
 !isNaN(Number(editingSubject.credits)) &&
 Number(editingSubject.credits) >= 0
 );
 const isLastWizardStep = subjectWizardStep >= totalWizardSteps;

 const isIntensiveWizard = editingSubject.courseKind === 'intensive' || Boolean(editingSubject.isIntensive);
 const handleWizardSubmitOrNext = (e) => {
 e.preventDefault();
 if (subjectWizardStep === 1 && !canGoStep1Next) return;
 if (!isLastWizardStep) {
 setSubjectWizardStep(prev => {
 const next = Math.min(totalWizardSteps, prev + 1);
 return (isIntensiveWizard && (next === 3 || next === 4)) ? 5 : next;
 });
 return;
 }
 handleSaveSubject(e);
 };

 return (
 <form
 onSubmit={handleWizardSubmitOrNext}
 className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0 max-w-3xl w-full mx-auto flex flex-col"
 >
 {/* Progress stepper */}
 <div className="space-y-2 shrink-0">
 <div className="flex items-start gap-1.5">
 {stepLabels.map((lbl, idx) => {
 const stepNum = idx + 1;
 const isActive = subjectWizardStep === stepNum;
 const isDone = subjectWizardStep > stepNum;
 return (
 <div key={lbl} className="flex-1 flex flex-col gap-1 min-w-0">
 <div className={`h-1.5 rounded-full transition-all ${
 isActive
 ? 'bg-amber-400'
 : isDone
 ? 'bg-emerald-500'
 : darkMode
 ? 'bg-slate-800'
 : 'bg-slate-200'
 }`} />
 <span className={`text-[10px] font-bold leading-tight whitespace-normal break-words text-center flex flex-col items-center ${
 isActive
 ? 'text-amber-500'
 : isDone
 ? 'text-emerald-500'
 : textMuted
 }`}>
 <span>{stepNum}.</span>
 <span>{lbl}</span>
 </span>
 </div>
 );
 })}
 </div>
 </div>

 {/* Step body */}
 <div className="space-y-4 flex-1">
 {subjectWizardStep === 1 && (
 <div className="space-y-4 bge-step-enter">
 <div>
 <h3 className={`text-base font-extrabold ${textStrong}`}>
 1. Név és kreditszám
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Add meg a tantárgy nevét és a hozzá tartozó kreditszámot!
 </p>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Tantárgy neve *</label>
 <input
 type="text"
 required
 autoFocus
 placeholder="Pl. Statisztika I."
 value={editingSubject.name}
 onChange={e => setEditingSubject({ ...editingSubject, name: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Kreditszám *</label>
 <input
 type="number"
 min="0"
 max="30"
 required
 placeholder="Pl. 3 vagy 6"
 value={editingSubject.credits}
 onChange={e => handleSubjectCreditsChange(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 <div className="flex items-center gap-1.5 mt-2 flex-wrap">
 {[2, 3, 4, 6].map(c => (
 <button
 key={c}
 type="button"
 onClick={() => handleSubjectCreditsChange(String(c))}
 className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
 String(editingSubject.credits) === String(c)
 ? 'bg-amber-400 text-slate-950 border-amber-400'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 {c} kr
 </button>
 ))}
 </div>
 <p className={`text-[10px] mt-1.5 ${textMuted}`}>
 3 kr → 6 gyak. (3 / 4) + 2 ZH • 6 kr → 12 gyak. (6 / 9) + 3 ZH előtöltés
 </p>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Félév</label>
 {semesters.length > 0 ? (
 <select
 value={editingSubject.semester}
 onChange={e => setEditingSubject({ ...editingSubject, semester: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 >
 {semesters.map(sem => (
 <option key={sem} value={sem}>{formatSemesterLabel(sem)}</option>
 ))}
 </select>
 ) : (
 <input
 type="text"
 required
 value={editingSubject.semester}
 onChange={e => setEditingSubject({ ...editingSubject, semester: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 )}
 </div>
 </div>
 </div>
 )}

 {subjectWizardStep === 2 && (
 <div className="space-y-4 bge-step-enter">
 <div>
 <h3 className={`text-base font-extrabold ${textStrong}`}>
 2. Kötelező vagy szabadon választott tárgy?
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Válaszd ki a tantárgy besorolását a képzési kreditjeid pontos követéséhez!
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory', isIntensive: false })}
 className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
 (editingSubject.courseType || 'mandatory') === 'mandatory'
 ? 'bg-sky-600 text-white border-sky-500 shadow-md'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-extrabold">Kötelező tárgy</span>
 {(editingSubject.courseType || 'mandatory') === 'mandatory' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${(editingSubject.courseType || 'mandatory') === 'mandatory' ? 'text-sky-100' : textMuted}`}>
 A mintatanterv szerinti kötelező tantárgy.
 </p>
 </button>

 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory_elective' })}
 className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
 editingSubject.courseType === 'mandatory_elective'
 ? 'bg-violet-600 text-white border-violet-500 shadow-md'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-extrabold">Kötelezően választott</span>
 {editingSubject.courseType === 'mandatory_elective' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${editingSubject.courseType === 'mandatory_elective' ? 'text-violet-100' : textMuted}`}>
 A kötelezően választott kreditkeretbe számító tantárgy.
 </p>
 </button>

 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'elective' })}
 className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
 editingSubject.courseType === 'elective'
 ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-extrabold">Szabadon választott</span>
 {editingSubject.courseType === 'elective' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${editingSubject.courseType === 'elective' ? 'text-emerald-100' : textMuted}`}>
 A szabadon választott kreditkeretbe számító tantárgy.
 </p>
 </button>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2.5 ${bgSubCard}`}>
 <label className={`block text-xs font-bold ${textStrong}`}>Kurzus besorolása</label>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'regular', isIntensive: false })}
 className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 (editingSubject.courseKind || 'regular') === 'regular' && !editingSubject.isIntensive
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Kollokvium
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'exam', isIntensive: false })}
 className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'exam' && !editingSubject.isIntensive
 ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Vizsgakurzus
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({
 ...editingSubject,
 courseKind: 'intensive',
 isIntensive: true,
 disablePointCalc: false,
 hasPractice: false,
 hasLectures: false,
 totalClasses: 0,
 totalLectures: 0,
 megajanlottMin: 59.5,
 megajanlottMinZH: 0,
 minAttendanceMegajanlott: 0,
 minAttendanceMegajanlottPct: 0
 })}
 className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'intensive' || editingSubject.isIntensive
 ? 'bg-teal-600 text-white border-teal-500 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Intenzív heti kurzus (gyakorlati jegyes)
 </button>
 </div>
 {editingSubject.courseKind === 'exam' && !editingSubject.isIntensive && (
 <p className={`text-[11px] ${textMuted}`}>
 Vizsgakurzusnál egyetlen 100 pontos Vizsga tétel jön létre (2-es határ: 59,5 pont), jelenlét nélkül.
 </p>
 )}
 {(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) && (
 <p className={`text-[11px] ${textMuted}`}>
 A kollokviumhoz hasonlóan működik (ZH-k, pluszpontok, gyűjtők, aláírási feltételek), de a megajánlott / gyakorlati jegyhez fixen minimum 59,5 pont szükséges.
 </p>
 )}
 </div>
 </div>
 )}

 {subjectWizardStep === 3 && (
 <div className="space-y-4 bge-step-enter">
 <div>
 <h3 className={`text-base font-extrabold ${textStrong}`}>
 3. Pontszámítás ki / be
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Döntsd el, hogy pontok alapján (ZH-k, pluszpontok, jelenlét) vagy csak végleges jegy alapján szeretnéd követni ezt a tárgyat!
 </p>
 </div>

 <div className={`p-4 rounded-2xl border-2 space-y-3.5 transition ${
 !editingSubject.disablePointCalc
 ? darkMode
 ? 'bg-emerald-950/25 border-emerald-500/45'
 : 'bg-emerald-50/70 border-emerald-300'
 : bgSubCard
 }`}>
 <div className="flex items-center justify-between gap-4">
 <div className="min-w-0">
 <p className={`text-sm font-extrabold ${textStrong}`}>
 Pontszámítás {!editingSubject.disablePointCalc ? 'BEKAPCSOLVA' : 'KIKAPCSOLVA'}
 </p>
 <p className={`text-xs mt-1 leading-relaxed ${textMuted}`}>
 {!editingSubject.disablePointCalc
 ? 'ZH-k, pluszpontok, egyéni gyűjtők és jelenlétek alapján számolja a rendszer az aláírást és a megajánlott jegyet.'
 : 'Nincs pontszámítás és jelenlét — elég közvetlenül megadni a végleges jegyet (pl. intenzív heti kurzusnál). A 4–5. lépés automatikusan kihagyásra kerül.'}
 </p>
 </div>
 <button
 type="button"
 role="switch"
 aria-checked={!editingSubject.disablePointCalc}
 onClick={() =>
 setEditingSubject(prev => ({
 ...prev,
 disablePointCalc: !prev.disablePointCalc
 }))
 }
 className={`w-14 h-8 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
 !editingSubject.disablePointCalc
 ? 'bg-emerald-500'
 : darkMode
 ? 'bg-slate-700'
 : 'bg-slate-300'
 }`}
 >
 <span
 className={`block w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform ${
 !editingSubject.disablePointCalc ? 'translate-x-6' : 'translate-x-0'
 }`}
 />
 </button>
 </div>

 {editingSubject.disablePointCalc && (
 <div className={`pt-3 border-t space-y-2 ${
 darkMode ? 'border-slate-700/80' : 'border-slate-200'
 }`}>
 <label className={`block text-xs font-bold ${textStrong}`}>
 Végleges jegy kiválasztása (opcionális, később is beállítható)
 </label>
 <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
 {[
 { val: '', label: 'Nincs' },
 { val: '1', label: 'X' },
 { val: '2', label: '2' },
 { val: '3', label: '3' },
 { val: '4', label: '4' },
 { val: '5', label: '5' }
 ].map(opt => {
 const effectiveVal = editingSubject.isFailed && !(editingSubject.manualGrade || '') ? '1' : (editingSubject.manualGrade || '');
 const isSelected = effectiveVal === opt.val;
 return (
 <button
 key={opt.val || 'none'}
 type="button"
 onClick={() => setEditingSubject({
 ...editingSubject,
 manualGrade: opt.val,
 isFailed: opt.val === '1'
 })}
 className={`py-2.5 px-1.5 sm:px-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
 isSelected
 ? opt.val === '1'
 ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
 : 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 {opt.label}
 </button>
 );
 })}
 </div>
 </div>
 )}
 </div>
 </div>
 )}

 {subjectWizardStep === 4 && !isShortWizard && (
 <div className="space-y-4 bge-step-enter">
 <div>
 <h3 className={`text-base font-extrabold ${textStrong}`}>
 4. Van gyakorlat a tárgyhoz?
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Ha van gyakorlati óra, megadhatod az alkalmak számát, és a következő lépésben a jelenléti minimumokat is beállíthatod.
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <button
 type="button"
 onClick={() => {
 const credNum = Number(editingSubject.credits);
 const fallbackTotal = editingSubject.totalClasses !== '' && Number(editingSubject.totalClasses) > 0
 ? editingSubject.totalClasses
 : credNum === 3
 ? 6
 : credNum === 6
 ? 12
 : 12;
 const fallbackAlairasPct = editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined
 ? editingSubject.minAttendanceAlairasPct
 : 50;
 const fallbackMegajPct = editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined
 ? editingSubject.minAttendanceMegajanlottPct
 : (credNum === 3 ? 67 : 75);
 setEditingSubject(prev => ({
 ...prev,
 hasPractice: true,
 totalClasses: fallbackTotal,
 minAttendanceAlairasPct: fallbackAlairasPct,
 minAttendanceAlairas: calcMinAttendanceFromPct(fallbackTotal, fallbackAlairasPct),
 minAttendanceMegajanlottPct: fallbackMegajPct,
 minAttendanceMegajanlott: calcMinAttendanceFromPct(fallbackTotal, fallbackMegajPct)
 }));
 }}
 className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
 editingSubject.hasPractice !== false
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-md'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-extrabold">Igen, van gyakorlat</span>
 {editingSubject.hasPractice !== false && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${editingSubject.hasPractice !== false ? 'text-slate-900/80' : textMuted}`}>
 A Jelenlét fülön követheted a gyakorlati alkalmakat és a hiányzási limiteket.
 </p>
 </button>

 <button
 type="button"
 onClick={() =>
 setEditingSubject(prev => ({
 ...prev,
 hasPractice: false,
 totalClasses: 0,
 minAttendanceAlairas: 0,
 minAttendanceAlairasPct: 0,
 minAttendanceMegajanlott: 0,
 minAttendanceMegajanlottPct: 0,
 hasLectures: false
 }))
 }
 className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer space-y-1.5 ${
 editingSubject.hasPractice === false
 ? 'bg-slate-700 text-white border-slate-500 shadow-md'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-extrabold">Nem, nincs gyakorlat</span>
 {editingSubject.hasPractice === false && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${editingSubject.hasPractice === false ? 'text-slate-200' : textMuted}`}>
 Nem lesz kötelező gyakorlati jelenléti feltétel a tárgynál.
 </p>
 </button>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className={`p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
 <div>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összes gyakorlati alkalom száma a félévben
 </label>
 <input
 type="number"
 min="1"
 max="40"
 placeholder="Pl. 6 vagy 12"
 value={editingSubject.totalClasses}
 onChange={e => {
 const nextTotal = e.target.value;
 setEditingSubject(prev => ({
 ...prev,
 totalClasses: nextTotal,
 minAttendanceAlairas: prev.minAttendanceAlairasPct !== '' && prev.minAttendanceAlairasPct !== null && prev.minAttendanceAlairasPct !== undefined
 ? calcMinAttendanceFromPct(nextTotal, prev.minAttendanceAlairasPct)
 : prev.minAttendanceAlairas,
 minAttendanceMegajanlott: prev.minAttendanceMegajanlottPct !== '' && prev.minAttendanceMegajanlottPct !== null && prev.minAttendanceMegajanlottPct !== undefined
 ? calcMinAttendanceFromPct(nextTotal, prev.minAttendanceMegajanlottPct)
 : prev.minAttendanceMegajanlott
 }));
 }}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 </div>

 <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition ${
 editingSubject.hasLectures !== false
 ? darkMode
 ? 'bg-sky-950/25 border-sky-500/45'
 : 'bg-sky-50/75 border-sky-300'
 : bgSubCard
 }`}>
 <input
 type="checkbox"
 checked={editingSubject.hasLectures !== false}
 onChange={e =>
 setEditingSubject(prev => ({
 ...prev,
 hasLectures: e.target.checked
 }))
 }
 className="mt-0.5 w-4 h-4 accent-sky-500 rounded cursor-pointer shrink-0"
 />
 <div className="min-w-0">
 <span className={`block text-xs sm:text-sm font-bold ${textStrong}`}>
 Van előadás is a tárgyhoz
 </span>
 <span className={`block text-[11px] mt-0.5 ${textMuted}`}>
 Bekapcsolva a gyakorlatok mellett az előadások jelenlétét is külön naplózhatod (kötelező minimum nélkül).
 </span>
 </div>
 </label>
 </div>
 )}
 </div>
 )}

 {subjectWizardStep === 5 && !isShortWizard && (
 <div className="space-y-4 bge-step-enter">
 <div>
 <h3 className={`text-base font-extrabold ${textStrong}`}>
 5. Tárgyteljesítési feltételek
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Állítsd be az aláíráshoz és a megajánlott jegyhez szükséges minimumokat!
 </p>
 </div>

 {/* ALÁÍRÁSHOZ SZÜKSÉGES FELTÉTELEK */}
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${
 darkMode ? 'bg-sky-950/20 border-sky-500/35' : 'bg-sky-50/70 border-sky-200'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
 <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-sky-300' : 'text-sky-700'
 }`}>
 Aláíráshoz
 </h4>
 </div>

 <div className={`grid grid-cols-1 ${editingSubject.hasPractice !== false ? 'sm:grid-cols-2' : ''} gap-3`}>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összpontszám minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.alairasMin}
 onChange={e => setEditingSubject({ ...editingSubject, alairasMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 39,5 pont</p>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Gyakorlati jelenlét minimum (%)
 </label>
 <div className="relative">
 <input
 type="number"
 min="0"
 max="100"
 placeholder="pl. 50"
 value={editingSubject.minAttendanceAlairasPct ?? ''}
 onChange={e => {
 const nextPct = e.target.value;
 setEditingSubject({
 ...editingSubject,
 minAttendanceAlairasPct: nextPct,
 minAttendanceAlairas: calcMinAttendanceFromPct(editingSubject.totalClasses, nextPct)
 });
 }}
 className={`w-full border rounded-lg pl-3 pr-7 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <span className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold ${textMuted}`}>
 %
 </span>
 </div>
 {Number(editingSubject.totalClasses) > 0 && editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined && (
 <p className={`text-[11px] font-semibold mt-1.5 ${textMuted}`}>
 → Min. <strong className={textStrong}>{calcMinAttendanceFromPct(editingSubject.totalClasses, editingSubject.minAttendanceAlairasPct)}</strong> / {editingSubject.totalClasses} gyakorlat
 </p>
 )}
 </div>
 )}
 </div>
 </div>

 {/* MEGAJÁNLOTT JEGYHEZ SZÜKSÉGES FELTÉTELEK */}
 {(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) ? (
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-1.5 ${
 darkMode ? 'bg-teal-950/25 border-teal-500/40' : 'bg-teal-50/80 border-teal-300'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
 <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-teal-300' : 'text-teal-700'
 }`}>
 Megajánlott / gyakorlati jegyhez
 </h4>
 </div>
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Intenzív heti (gyakorlati jegyes) kurzusnál a megajánlott jegyhez fixen <strong className={textStrong}>minimum 59,5 pont</strong> szükséges (külön ZH- és jelenléti minimum nélkül).
 </p>
 </div>
 ) : (
 <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${
 darkMode ? 'bg-emerald-950/20 border-emerald-500/35' : 'bg-emerald-50/70 border-emerald-200'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
 <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-emerald-300' : 'text-emerald-700'
 }`}>
 Megajánlott jegyhez
 </h4>
 </div>

 <div className={`grid grid-cols-1 ${editingSubject.hasPractice !== false ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összpontszám minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.megajanlottMin ?? 59.5}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 59,5 pont</p>
 </div>

 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 ZH pontok minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.megajanlottMinZH ?? 50}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMinZH: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>0, ha nincs külön ZH minimum</p>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Gyakorlati jelenlét minimum (%)
 </label>
 <div className="relative">
 <input
 type="number"
 min="0"
 max="100"
 placeholder="pl. 75"
 value={editingSubject.minAttendanceMegajanlottPct ?? ''}
 onChange={e => {
 const nextPct = e.target.value;
 setEditingSubject({
 ...editingSubject,
 minAttendanceMegajanlottPct: nextPct,
 minAttendanceMegajanlott: calcMinAttendanceFromPct(editingSubject.totalClasses, nextPct)
 });
 }}
 className={`w-full border rounded-lg pl-3 pr-7 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <span className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold ${textMuted}`}>
 %
 </span>
 </div>
 {Number(editingSubject.totalClasses) > 0 && editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined && (
 <p className={`text-[11px] font-semibold mt-1.5 ${textMuted}`}>
 → Min. <strong className={textStrong}>{calcMinAttendanceFromPct(editingSubject.totalClasses, editingSubject.minAttendanceMegajanlottPct)}</strong> / {editingSubject.totalClasses} gyakorlat
 </p>
 )}
 </div>
 )}
 </div>
 </div>
 )}

 {editingSubject.hasPractice === false && (
 <div className={`p-3 rounded-xl border text-xs ${bgSubCard} ${textMuted}`}>
 A 4. lépésben azt választottad, hogy <strong>nincs gyakorlat</strong> ehhez a tárgyhoz, ezért gyakorlati jelenléti minimum nem kerül beállításra.
 </div>
 )}
 </div>
 )}
 </div>

 {/* Wizard navigation footer */}
 <div className={`pt-3.5 border-t flex items-center justify-between gap-2 shrink-0 ${
 darkMode ? 'border-slate-800' : 'border-slate-200'
 }`}>
 <button
 type="button"
 onClick={() => {
 if (subjectWizardStep > 1) {
 setSubjectWizardStep(prev => { const next = Math.max(1, prev - 1); return (isIntensiveWizard && (next === 3 || next === 4)) ? 2 : next; });
 } else {
 setSubjectModalMode('choice');
 }
 }}
 className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
 }`}
 >
 <ArrowLeft className="w-4 h-4" /> Vissza
 </button>

 <button
 type="submit"
 disabled={subjectWizardStep === 1 && !canGoStep1Next}
 className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition ${
 subjectWizardStep === 1 && !canGoStep1Next
 ? 'bg-slate-400/40 text-slate-500 cursor-not-allowed'
 : isLastWizardStep
 ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-md cursor-pointer'
 : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm cursor-pointer'
 }`}
 >
 {isLastWizardStep ? (
 <>
 <Check className="w-4 h-4" /> Tárgy létrehozása
 </>
 ) : (
 <>
 Tovább <ChevronRight className="w-4 h-4" />
 </>
 )}
 </button>
 </div>
 </form>
 );
 })()
 ) : editingSubject.id ? (
 <form onSubmit={handleSaveSubject} className="flex flex-col flex-1 min-h-0">
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {isSim && editingSubject.id ? (
 <>
 <div className={`p-3.5 rounded-xl border-2 border-amber-400/60 space-y-1.5 ${
 darkMode ? 'bg-amber-400/10 text-amber-100' : 'bg-amber-50 text-slate-800'
 }`}>
 <p className="text-xs font-extrabold uppercase tracking-wide text-amber-500 flex items-center gap-1.5">
 <FlaskConical className="w-4 h-4" /> Szimulátor mód aktív
 </p>
 <p className="text-xs leading-relaxed">
 Válassz egy előre meghatározott végleges jegyet a(z) <strong>{editingSubject.name}</strong> tantárgyhoz! A jegy azonnal frissíti a féléves és tanéves átlagokat, de <strong>nem mentődik az adatbázisba</strong>.
 </p>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>
 Szimulált megajánlott / végleges jegy
 </label>
 <div className="grid grid-cols-5 gap-2">
 {[
 { val: '', label: 'Pontok alapján' },
 { val: '2', label: '2' },
 { val: '3', label: '3' },
 { val: '4', label: '4' },
 { val: '5', label: '5' }
 ].map(opt => {
 const isSelected = (editingSubject.manualGrade || '') === opt.val;
 return (
 <button
 key={opt.val || 'auto'}
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, manualGrade: opt.val })}
 className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
 isSelected
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 {opt.label}
 </button>
 );
 })}
 </div>
 </div>
 </>
 ) : (
 <>
 {/* 1. ALAPADATOK: NÉV, KREDITSZÁM ÉS FÉLÉV */}
 <div className={`p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex items-center gap-2.5">
 <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
 1
 </span>
 <div>
 <h3 className={`text-sm font-extrabold ${textStrong}`}>Név és kreditszám</h3>
 <p className={`text-[11px] ${textMuted}`}>A tantárgy alapadatai és féléves besorolása</p>
 </div>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Tantárgy neve *</label>
 <input
 type="text"
 required
 placeholder="Pl. Statisztika I."
 value={editingSubject.name}
 onChange={e => setEditingSubject({ ...editingSubject, name: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Kreditszám *</label>
 <input
 type="number"
 min="0"
 max="30"
 required
 placeholder="Pl. 3 vagy 6"
 value={editingSubject.credits}
 onChange={e => handleSubjectCreditsChange(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 <div className="flex items-center gap-1.5 mt-2 flex-wrap">
 {[2, 3, 4, 6].map(c => (
 <button
 key={c}
 type="button"
 onClick={() => handleSubjectCreditsChange(String(c))}
 className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
 String(editingSubject.credits) === String(c)
 ? 'bg-amber-400 text-slate-950 border-amber-400'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 {c} kr
 </button>
 ))}
 </div>
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Félév</label>
 {semesters.length > 0 ? (
 <select
 value={editingSubject.semester}
 onChange={e => setEditingSubject({ ...editingSubject, semester: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 >
 {semesters.map(sem => (
 <option key={sem} value={sem}>{formatSemesterLabel(sem)}</option>
 ))}
 </select>
 ) : (
 <input
 type="text"
 required
 value={editingSubject.semester}
 onChange={e => setEditingSubject({ ...editingSubject, semester: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 )}
 </div>
 </div>
 </div>

 {/* 2. BESOROLÁS ÉS KURZUS TÍPUSA */}
 <div className={`p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex items-center gap-2.5">
 <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
 2
 </span>
 <div>
 <h3 className={`text-sm font-extrabold ${textStrong}`}>Besorolás és kurzus típusa</h3>
 <p className={`text-[11px] ${textMuted}`}>Kötelező vagy szabadon választott / intenzív heti tárgy</p>
 </div>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory', isIntensive: false })}
 className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
 (editingSubject.courseType || 'mandatory') === 'mandatory'
 ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-xs sm:text-sm font-extrabold">Kötelező tárgy</span>
 {(editingSubject.courseType || 'mandatory') === 'mandatory' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${(editingSubject.courseType || 'mandatory') === 'mandatory' ? 'text-sky-100' : textMuted}`}>
 A kötelező kreditek közé számít.
 </p>
 </button>

 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory_elective' })}
 className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
 editingSubject.courseType === 'mandatory_elective'
 ? 'bg-violet-600 text-white border-violet-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-xs sm:text-sm font-extrabold">Kötelezően választott</span>
 {editingSubject.courseType === 'mandatory_elective' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${editingSubject.courseType === 'mandatory_elective' ? 'text-violet-100' : textMuted}`}>
 A kötelezően választott keretbe számít.
 </p>
 </button>

 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'elective' })}
 className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
 editingSubject.courseType === 'elective'
 ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-xs sm:text-sm font-extrabold">Szabadon választott</span>
 {editingSubject.courseType === 'elective' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${editingSubject.courseType === 'elective' ? 'text-emerald-100' : textMuted}`}>
 A szabadon választott keretbe számít.
 </p>
 </button>
 </div>

 <div className="space-y-1.5">
 <label className={`block text-xs font-bold ${textMuted}`}>Kurzus besorolása</label>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'regular', isIntensive: false })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 (editingSubject.courseKind || 'regular') === 'regular' && !editingSubject.isIntensive
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Kollokvium
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'exam', isIntensive: false })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'exam' && !editingSubject.isIntensive
 ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Vizsgakurzus
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({
 ...editingSubject,
 courseKind: 'intensive',
 isIntensive: true,
 disablePointCalc: false,
 hasPractice: false,
 hasLectures: false,
 totalClasses: 0,
 totalLectures: 0,
 megajanlottMin: 59.5,
 megajanlottMinZH: 0,
 minAttendanceMegajanlott: 0,
 minAttendanceMegajanlottPct: 0
 })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'intensive' || editingSubject.isIntensive
 ? 'bg-teal-600 text-white border-teal-500 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Intenzív heti (gyakorlati jegyes)
 </button>
 </div>
 {editingSubject.courseKind === 'exam' && !editingSubject.isIntensive && (
 <p className={`text-[11px] ${textMuted}`}>
 Vizsgakurzusnál egyetlen 100 pontos Vizsga tétel szerepel (2-es határ: 59,5 pont), jelenlét nélkül.
 </p>
 )}
 {(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) && (
 <p className={`text-[11px] ${textMuted}`}>
 Intenzív heti (gyakorlati jegyes) kurzus: aláírási feltételek megadhatók, a megajánlott jegyhez pedig fixen minimum 59,5 pont szükséges.
 </p>
 )}
 </div>
 </div>

 {/* 3. PONTSZÁMÍTÁS KI / BE */}
 {!(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) && (
 <div className={`p-4 rounded-2xl border-2 space-y-3.5 transition ${
 !editingSubject.disablePointCalc
 ? darkMode
 ? 'bg-emerald-950/20 border-emerald-500/40'
 : 'bg-emerald-50/60 border-emerald-300'
 : bgSubCard
 }`}>
 <div className="flex items-center justify-between gap-3">
 <div className="flex items-center gap-2.5 min-w-0">
 <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
 3
 </span>
 <div className="min-w-0">
 <h3 className={`text-sm font-extrabold ${textStrong}`}>
 Pontszámítás {!editingSubject.disablePointCalc ? 'BEKAPCSOLVA' : 'KIKAPCSOLVA'}
 </h3>
 <p className={`text-[11px] mt-0.5 leading-relaxed ${textMuted}`}>
 {!editingSubject.disablePointCalc
 ? 'ZH-k, pluszpontok, gyűjtők és jelenlétek alapján számolja a rendszer az eredményt.'
 : 'Nincs pontszámítás és jelenlét — elég közvetlenül megadni a végleges jegyet.'}
 </p>
 </div>
 </div>
 <button
 type="button"
 role="switch"
 aria-checked={!editingSubject.disablePointCalc}
 onClick={() =>
 setEditingSubject(prev => ({
 ...prev,
 disablePointCalc: !prev.disablePointCalc
 }))
 }
 className={`w-14 h-8 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
 !editingSubject.disablePointCalc
 ? 'bg-emerald-500'
 : darkMode
 ? 'bg-slate-700'
 : 'bg-slate-300'
 }`}
 >
 <span
 className={`block w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform ${
 !editingSubject.disablePointCalc ? 'translate-x-6' : 'translate-x-0'
 }`}
 />
 </button>
 </div>

 {editingSubject.disablePointCalc && (
 <div className={`pt-3 border-t space-y-2 ${
 darkMode ? 'border-slate-700/80' : 'border-slate-200'
 }`}>
 <label className={`block text-xs font-bold ${textStrong}`}>
 Végleges jegy kiválasztása
 </label>
 <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
 {[
 { val: '', label: 'Nincs' },
 { val: '1', label: 'X' },
 { val: '2', label: '2' },
 { val: '3', label: '3' },
 { val: '4', label: '4' },
 { val: '5', label: '5' }
 ].map(opt => {
 const effectiveVal = editingSubject.isFailed && !(editingSubject.manualGrade || '') ? '1' : (editingSubject.manualGrade || '');
 const isSelected = effectiveVal === opt.val;
 return (
 <button
 key={opt.val || 'none'}
 type="button"
 onClick={() => setEditingSubject({
 ...editingSubject,
 manualGrade: opt.val,
 isFailed: opt.val === '1'
 })}
 className={`py-2.5 px-1.5 sm:px-2 rounded-xl text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
 isSelected
 ? opt.val === '1'
 ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
 : 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 {opt.label}
 </button>
 );
 })}
 </div>
 </div>
 )}
 </div>
 )}

 {editingSubject.courseKind !== 'exam' && !editingSubject.disablePointCalc && (
 <>
 {/* 4. GYAKORLAT ÉS ELŐADÁS */}
 {!(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) && (
 <div className={`p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex items-center gap-2.5">
 <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
 4
 </span>
 <div>
 <h3 className={`text-sm font-extrabold ${textStrong}`}>Gyakorlat és előadás</h3>
 <p className={`text-[11px] ${textMuted}`}>Állítsd be, tartozik-e gyakorlat és előadás a tárgyhoz</p>
 </div>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <button
 type="button"
 onClick={() => {
 const credNum = Number(editingSubject.credits);
 const fallbackTotal = editingSubject.totalClasses !== '' && Number(editingSubject.totalClasses) > 0
 ? editingSubject.totalClasses
 : credNum === 3
 ? 6
 : credNum === 6
 ? 12
 : 12;
 const fallbackAlairasPct = editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined && Number(editingSubject.minAttendanceAlairasPct) > 0
 ? editingSubject.minAttendanceAlairasPct
 : 50;
 const fallbackMegajPct = editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined && Number(editingSubject.minAttendanceMegajanlottPct) > 0
 ? editingSubject.minAttendanceMegajanlottPct
 : (credNum === 3 ? 67 : 75);
 setEditingSubject(prev => ({
 ...prev,
 hasPractice: true,
 totalClasses: fallbackTotal,
 minAttendanceAlairasPct: fallbackAlairasPct,
 minAttendanceAlairas: calcMinAttendanceFromPct(fallbackTotal, fallbackAlairasPct),
 minAttendanceMegajanlottPct: fallbackMegajPct,
 minAttendanceMegajanlott: calcMinAttendanceFromPct(fallbackTotal, fallbackMegajPct)
 }));
 }}
 className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
 editingSubject.hasPractice !== false
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-xs sm:text-sm font-extrabold">Igen, van gyakorlat</span>
 {editingSubject.hasPractice !== false && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${editingSubject.hasPractice !== false ? 'text-slate-900/80' : textMuted}`}>
 Gyakorlati jelenlét és hiányzási limitek követése.
 </p>
 </button>

 <button
 type="button"
 onClick={() =>
 setEditingSubject(prev => ({
 ...prev,
 hasPractice: false,
 totalClasses: 0,
 minAttendanceAlairas: 0,
 minAttendanceAlairasPct: 0,
 minAttendanceMegajanlott: 0,
 minAttendanceMegajanlottPct: 0,
 hasLectures: false
 }))
 }
 className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
 editingSubject.hasPractice === false
 ? 'bg-slate-700 text-white border-slate-500 shadow-sm'
 : darkMode
 ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-xs sm:text-sm font-extrabold">Nem, nincs gyakorlat</span>
 {editingSubject.hasPractice === false && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${editingSubject.hasPractice === false ? 'text-slate-200' : textMuted}`}>
 Nem lesz kötelező gyakorlati jelenléti feltétel.
 </p>
 </button>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className="space-y-3 pt-1">
 <div>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összes gyakorlati alkalom száma a félévben
 </label>
 <input
 type="number"
 min="0"
 max="40"
 placeholder="Pl. 6 vagy 12"
 value={editingSubject.totalClasses}
 onChange={e => {
 const nextTotal = e.target.value;
 setEditingSubject(prev => ({
 ...prev,
 totalClasses: nextTotal,
 minAttendanceAlairas: prev.minAttendanceAlairasPct !== '' && prev.minAttendanceAlairasPct !== null && prev.minAttendanceAlairasPct !== undefined
 ? calcMinAttendanceFromPct(nextTotal, prev.minAttendanceAlairasPct)
 : prev.minAttendanceAlairas,
 minAttendanceMegajanlott: prev.minAttendanceMegajanlottPct !== '' && prev.minAttendanceMegajanlottPct !== null && prev.minAttendanceMegajanlottPct !== undefined
 ? calcMinAttendanceFromPct(nextTotal, prev.minAttendanceMegajanlottPct)
 : prev.minAttendanceMegajanlott
 }));
 }}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 />
 </div>

 <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition ${
 editingSubject.hasLectures !== false
 ? darkMode
 ? 'bg-sky-950/25 border-sky-500/45'
 : 'bg-sky-50/75 border-sky-300'
 : darkMode
 ? 'bg-slate-800/50 border-slate-700'
 : 'bg-white border-slate-200'
 }`}>
 <input
 type="checkbox"
 checked={editingSubject.hasLectures !== false}
 onChange={e =>
 setEditingSubject(prev => ({
 ...prev,
 hasLectures: e.target.checked
 }))
 }
 className="mt-0.5 w-4 h-4 accent-sky-500 rounded cursor-pointer shrink-0"
 />
 <div className="min-w-0">
 <span className={`block text-xs sm:text-sm font-bold ${textStrong}`}>
 Van előadás is a tárgyhoz
 </span>
 <span className={`block text-[11px] mt-0.5 ${textMuted}`}>
 {editingSubject.hasLectures !== false
 ? 'Bekapcsolva: a gyakorlatok mellett az előadások jelenléte is követhető (kötelező minimum nélkül).'
 : 'Kikapcsolva: csak gyakorlati jelenlét lesz a tárgynál, előadás nem.'}
 </span>
 </div>
 </label>
 </div>
 )}
 </div>

 )}

 {/* 5. TÁRGYTELJESÍTÉSI FELTÉTELEK */}
 <div className={`p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
 <div className="flex items-center gap-2.5">
 <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
 5
 </span>
 <div>
 <h3 className={`text-sm font-extrabold ${textStrong}`}>Tárgyteljesítési feltételek</h3>
 <p className={`text-[11px] ${textMuted}`}>Aláírás és megajánlott jegy ponthatárai és jelenléti minimumai</p>
 </div>
 </div>

 {/* Aláíráshoz */}
 <div className={`p-3.5 rounded-xl border space-y-3 ${
 darkMode ? 'bg-sky-950/20 border-sky-500/35' : 'bg-sky-50/70 border-sky-200'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
 <h4 className={`text-xs font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-sky-300' : 'text-sky-700'
 }`}>
 Aláíráshoz
 </h4>
 </div>

 <div className={`grid grid-cols-1 ${editingSubject.hasPractice !== false ? 'sm:grid-cols-2' : ''} gap-3`}>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összpontszám minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.alairasMin}
 onChange={e => setEditingSubject({ ...editingSubject, alairasMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 39,5 pont</p>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Gyakorlati jelenlét minimum (%)
 </label>
 <div className="relative">
 <input
 type="number"
 min="0"
 max="100"
 placeholder="pl. 50"
 value={editingSubject.minAttendanceAlairasPct ?? ''}
 onChange={e => {
 const nextPct = e.target.value;
 setEditingSubject({
 ...editingSubject,
 minAttendanceAlairasPct: nextPct,
 minAttendanceAlairas: calcMinAttendanceFromPct(editingSubject.totalClasses, nextPct)
 });
 }}
 className={`w-full border rounded-lg pl-3 pr-7 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <span className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold ${textMuted}`}>
 %
 </span>
 </div>
 {Number(editingSubject.totalClasses) > 0 && editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined && (
 <p className={`text-[11px] font-semibold mt-1.5 ${textMuted}`}>
 → Min. <strong className={textStrong}>{calcMinAttendanceFromPct(editingSubject.totalClasses, editingSubject.minAttendanceAlairasPct)}</strong> / {editingSubject.totalClasses} gyakorlat
 </p>
 )}
 </div>
 )}
 </div>
 </div>

 {/* Megajánlott jegyhez */}
 {(editingSubject.courseKind === 'intensive' || editingSubject.isIntensive) ? (
 <div className={`p-3.5 rounded-xl border space-y-1.5 ${
 darkMode ? 'bg-teal-950/25 border-teal-500/40' : 'bg-teal-50/80 border-teal-300'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
 <h4 className={`text-xs font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-teal-300' : 'text-teal-700'
 }`}>
 Megajánlott / gyakorlati jegyhez
 </h4>
 </div>
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Intenzív heti (gyakorlati jegyes) kurzusnál a megajánlott jegyhez fixen <strong className={textStrong}>minimum 59,5 pont</strong> szükséges (külön ZH- és jelenléti minimum nélkül).
 </p>
 </div>
 ) : (
 <div className={`p-3.5 rounded-xl border space-y-3 ${
 darkMode ? 'bg-emerald-950/20 border-emerald-500/35' : 'bg-emerald-50/70 border-emerald-200'
 }`}>
 <div className="flex items-center gap-2">
 <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
 <h4 className={`text-xs font-extrabold uppercase tracking-wide ${
 darkMode ? 'text-emerald-300' : 'text-emerald-700'
 }`}>
 Megajánlott jegyhez
 </h4>
 </div>

 <div className={`grid grid-cols-1 ${editingSubject.hasPractice !== false ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Összpontszám minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.megajanlottMin ?? 59.5}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 59,5 pont</p>
 </div>

 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 ZH pontok minimum
 </label>
 <input
 type="number"
 step="any"
 min="0"
 value={editingSubject.megajanlottMinZH ?? 50}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMinZH: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>0, ha nincs külön ZH minimum</p>
 </div>

 {editingSubject.hasPractice !== false && (
 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 Gyakorlati jelenlét minimum (%)
 </label>
 <div className="relative">
 <input
 type="number"
 min="0"
 max="100"
 placeholder="pl. 75"
 value={editingSubject.minAttendanceMegajanlottPct ?? ''}
 onChange={e => {
 const nextPct = e.target.value;
 setEditingSubject({
 ...editingSubject,
 minAttendanceMegajanlottPct: nextPct,
 minAttendanceMegajanlott: calcMinAttendanceFromPct(editingSubject.totalClasses, nextPct)
 });
 }}
 className={`w-full border rounded-lg pl-3 pr-7 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <span className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold ${textMuted}`}>
 %
 </span>
 </div>
 {Number(editingSubject.totalClasses) > 0 && editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined && (
 <p className={`text-[11px] font-semibold mt-1.5 ${textMuted}`}>
 → Min. <strong className={textStrong}>{calcMinAttendanceFromPct(editingSubject.totalClasses, editingSubject.minAttendanceMegajanlottPct)}</strong> / {editingSubject.totalClasses} gyakorlat
 </p>
 )}
 </div>
 )}
 </div>
 </div>
 )}
 </div>
 </>
 )}

 {!editingSubject.disablePointCalc && (
 <div className={`p-4 rounded-2xl border space-y-2 ${bgSubCard}`}>
 <label className={`block text-xs font-bold ${textStrong}`}>
 Kézi jegy felülírás (opcionális)
 </label>
 <p className={`text-[11px] ${textMuted}`}>
 Ha nem a pontok alapján szeretnéd, hogy a rendszer kiszámolja a jegyet, itt kézzel felülírhatod.
 </p>
 <select
 value={editingSubject.manualGrade || ''}
 onChange={e => setEditingSubject({ ...editingSubject, manualGrade: e.target.value })}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none ${inputStyle}`}
 >
 <option value="">Automatikus (pontok alapján)</option>
 <option value="2">2 (Elégséges)</option>
 <option value="3">3 (Közepes)</option>
 <option value="4">4 (Jó)</option>
 <option value="5">5 (Jeles)</option>
 </select>
 </div>
 )}
 </>
 )}
 </div>

 {/* Sticky mentés/mégse sáv */}
 <div className={`px-4 sm:px-6 py-3.5 border-t flex items-center justify-end gap-2.5 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-white/75'
 }`}>
 <button
 data-no-glass="true"
 type="button"
 onClick={() => { setIsSubjectModalOpen(false); setSelectedSubjectMajorId(null); setSubjectWizardStep(1); setSubjectModalMode('choice'); }}
 className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 className="px-5 py-2.5 text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition"
 >
 <Check className="w-4 h-4" /> Mentés
 </button>
 </div>
 </form>
 ) : null}
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* FALIÚJSÁG — KÖZÉRDEKŰ INFORMÁCIÓK ABLAK */}
 <AnimatedPresence show={Boolean(isNoticeboardOpen)} variant="modal" duration={240}>
 {isNoticeboardOpen && (
 <div
 data-top-modal={!activeNoticePopup ? 'true' : undefined}
  onClick={() => {
  requestNoticeCloseOrAction('close_board');
  }}
 className={`fixed inset-0 ${modalBackdrop} z-[65] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-3xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <Bell className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Faliújság</h2>
 <p className={`text-[11px] font-semibold whitespace-normal break-words ${modalHeaderAmber}`}>
 Közérdekű információk és közlemények
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 {isAdmin && (
 <button
 type="button"
 onClick={() => {
  if (isAddingNotice) {
   requestNoticeCloseOrAction('cancel_editor');
  } else {
   const initTitle = noticeDraftData?.title || '';
   const initBody = noticeDraftData?.message || '';
   const initAud = noticeDraftData?.audience === 'gazdinfo' ? 'gazdinfo' : 'all';
   setNewNoticeTitle(initTitle);
   setNewNoticeBody(initBody);
   setNewNoticeAudience(initAud);
   noticeEditorInitialRef.current = { title: initTitle, message: initBody, audience: initAud };
   setIsAddingNotice(true);
  }
  }}
 title="Új közérdekű információ közzététele"
 className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center gap-1 transition cursor-pointer"
 >
 <Plus className="w-4 h-4 stroke-[2.75]" />
 <span>Új közlemény</span>
 </button>
 )}
 <button
  data-no-glass="true"
 type="button"
  onClick={() => {
  requestNoticeCloseOrAction('close_board');
  }}
 className={`p-1.5 cursor-pointer ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>
 </div>

 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-3.5 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {isAdmin && isAddingNotice && (
 <form
 onSubmit={handleSaveNewNotice}
 className={`p-4 rounded-2xl border-2 border-amber-400 space-y-3 ${
 darkMode ? 'bg-slate-800/90' : 'bg-amber-50/70'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <p className="text-xs sm:text-sm font-extrabold text-amber-500 flex items-center gap-1.5">
 <Bell className="w-4 h-4" /> Új faliújság közlemény létrehozása
 </p>
 <button
  data-no-glass="true"
 type="button"
  onClick={() => requestNoticeCloseOrAction('cancel_editor')}
 className={`bg-transparent p-1 rounded-lg cursor-pointer ${textMuted}`}
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <div>
 <label className={`block text-[11px] font-semibold mb-1.5 ${textMuted}`}>
 Célközönség kiválasztása
 </label>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setNewNoticeAudience('all')}
 className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
 newNoticeAudience === 'all'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 <Users className="w-3.5 h-3.5 shrink-0" />
 <span>Minden felhasználónak</span>
 </button>
 <button
 type="button"
 onClick={() => setNewNoticeAudience('gazdinfo')}
 className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
 newNoticeAudience === 'gazdinfo'
 ? 'bg-sky-500 text-white border-sky-500 shadow-xs'
 : darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 <GraduationCap className="w-3.5 h-3.5 shrink-0" />
 <span>Csak gazdinfósoknak</span>
 </button>
 </div>
 </div>

 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 Cím (opcionális)
 </label>
 <input
 type="text"
 placeholder="Pl. Karbantartási értesítő / Fontos tudnivaló"
 value={newNoticeTitle}
 onChange={e => setNewNoticeTitle(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
 Közlemény szövege
 </label>
 <textarea
 required
 rows={4}
 placeholder={
 newNoticeAudience === 'gazdinfo'
 ? 'Írd ide a közleményt, amely csak a Gazdaságinformatikus hallgatóknak jelenik meg...'
 : 'Írd ide a közérdekű információt, amely szaktól függetlenül minden felhasználónak megjelenik...'
 }
 value={newNoticeBody}
 onChange={e => setNewNoticeBody(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none resize-y ${inputStyle}`}
 />
 </div>

  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
  <div className="flex items-center gap-2">
  <button
  type="button"
  disabled={!newNoticeTitle.trim() && !newNoticeBody.trim()}
  onClick={() => {
   const saved = saveNoticeDraftInternal(newNoticeTitle, newNoticeBody, newNoticeAudience);
   if (saved) showToast('Piszkozat elmentve!');
  }}
  className={`px-3.5 py-2 text-xs font-extrabold rounded-xl border disabled:opacity-45 flex items-center gap-1.5 transition cursor-pointer ${
   darkMode
    ? 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-400/40'
    : 'bg-white hover:bg-amber-100/70 text-amber-800 border-amber-400/70'
  }`}
  >
  <History className="w-3.5 h-3.5" />
  <span>Piszkozat mentése</span>
  </button>
  {noticeDraftData && (
  <button
  data-no-glass="true"
  type="button"
  onClick={() => {
   clearNoticeDraftStorage();
   showToast('Mentett piszkozat törölve.');
  }}
  style={{ background: 'transparent', backgroundColor: 'transparent', border: 'none', boxShadow: 'none' }}
  className="bg-transparent hover:bg-transparent px-2.5 py-2 text-xs font-semibold text-rose-500 hover:text-rose-400 hover:underline cursor-pointer"
  >
  Piszkozat törlése
  </button>
  )}
  </div>
  <div className="flex items-center gap-2">
  <button
  data-no-glass="true"
  type="button"
  onClick={() => requestNoticeCloseOrAction('cancel_editor')}
  className={`px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer ${textMuted}`}
  >
  Mégse
  </button>
  <button
  type="submit"
  disabled={isSavingNotice || !newNoticeBody.trim()}
  className="px-4 py-2 text-xs font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
  >
  <Check className="w-4 h-4" />
  <span>
  {isSavingNotice
  ? 'Közzététel...'
  : newNoticeAudience === 'gazdinfo'
  ? 'Közzététel gazdinfósoknak'
  : 'Közzététel mindenkinek'}
  </span>
  </button>
  </div>
  </div>
  </form>
  )}

  {isAdmin && noticeDraftData && !isAddingNotice && (
  <div className={`p-3.5 rounded-2xl border border-dashed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
   darkMode ? 'bg-amber-950/25 border-amber-400/45' : 'bg-amber-50/90 border-amber-400/80'
  }`}>
  <div className="min-w-0">
  <div className="flex items-center gap-2 flex-wrap">
  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-400 text-slate-950">
  Mentett piszkozat
  </span>
  {noticeDraftData.savedAt && (
  <span className={`text-[11px] font-semibold ${textMuted}`}>
  Mentve: {noticeDraftData.savedAt}
  </span>
  )}
  </div>
  <p className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words mt-1 ${textStrong}`}>
  {noticeDraftData.title.trim() || 'Cím nélküli piszkozat'}
  </p>
  <p className={`text-xs whitespace-normal break-words mt-0.5 ${textMuted}`}>
  {noticeDraftData.message}
  </p>
  </div>
  <div className="flex items-center gap-2 shrink-0">
  <button
  type="button"
  onClick={() => {
   const t = noticeDraftData.title || '';
   const m = noticeDraftData.message || '';
   const aud = noticeDraftData.audience === 'gazdinfo' ? 'gazdinfo' : 'all';
   setNewNoticeTitle(t);
   setNewNoticeBody(m);
   setNewNoticeAudience(aud);
   noticeEditorInitialRef.current = { title: t, message: m, audience: aud };
   setIsAddingNotice(true);
  }}
  className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer"
  >
  Folytatás
  </button>
  <button
  type="button"
  onClick={() => {
   clearNoticeDraftStorage();
   showToast('Piszkozat törölve.');
  }}
  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
   darkMode ? 'bg-slate-900 border-slate-700 text-rose-400 hover:bg-slate-800' : 'bg-white border-slate-200 text-rose-600 hover:bg-rose-50'
  }`}
  >
  Törlés
  </button>
  </div>
  </div>
  )}

 {visibleNoticeboardItems.length === 0 ? (
 <div className={`p-6 rounded-2xl border text-center space-y-2 ${bgSubCard}`}>
 <Bell className={`w-7 h-7 mx-auto opacity-60 ${textMuted}`} />
 <p className={`text-sm font-bold ${textStrong}`}>Még nincs közzétett információ</p>
 <p className={`text-xs ${textMuted}`}>
 Itt fognak megjelenni a fejlesztő által közzétett közérdekű közlemények dátummal ellátva.
 </p>
 </div>
 ) : (
 <div className="space-y-2.5">
 {visibleNoticeboardItems.map((notice, idx) => (
 <div
 key={notice.id}
 className={`p-3.5 rounded-xl border space-y-1.5 ${
 idx === 0
 ? darkMode
 ? 'bg-amber-400/10 border-amber-400/40'
 : 'bg-amber-50/75 border-amber-300'
 : bgSubCard
 }`}
 >
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <span className={`text-[10px] font-semibold ${textMuted}`}>
 {notice.date || ''}
 </span>
 {idx === 0 && (
 <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-extrabold uppercase">
 Legfrissebb
 </span>
 )}
 {notice.targetAudience === 'gazdinfo' ? (
 <span className="px-2 py-0.2 rounded-full bg-sky-500/20 text-sky-400 border border-sky-500/35 text-[9px] font-extrabold">
 Csak gazdinfósoknak
 </span>
 ) : (
 isAdmin && (
 <span className={`px-2 py-0.2 rounded-full text-[9px] font-bold ${
 darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
 }`}>
 Mindenkinek
 </span>
 )
 )}
 </div>
 <h3 className={`text-xs sm:text-sm font-extrabold mt-0.5 ${textStrong}`}>
 {notice.title || 'Közérdekű információ'}
 </h3>
 </div>

 {isAdmin && (
 <button
 data-no-glass="ghost"
 type="button"
 onClick={() => handleDeleteNotice(notice)}
 title="Bejegyzés törlése"
 className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
 darkMode
 ? 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/15'
 : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
 }`}
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 )}
 </div>

 <p className={`text-xs leading-relaxed whitespace-pre-line ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
 {notice.message}
 </p>

  {isAdmin && (() => {
  const readersSet = new Set(
  Array.isArray(notice.readByUids) ? notice.readByUids.filter(Boolean) : []
  );
  const rawCreatedMs = typeof notice.createdAtMs === 'number'
  ? notice.createdAtMs
  : (Date.parse(notice.createdAt || '') || 0);
  let noticePublishedMs = rawCreatedMs;
  if (!noticePublishedMs && notice.date) {
  const isoD = normalizeDateToIso(notice.date);
  if (isoD) {
   const parsedEndOfDay = Date.parse(`${isoD}T23:59:59`);
   if (!isNaN(parsedEndOfDay)) noticePublishedMs = parsedEndOfDay;
  }
  }
  const isGazdOnly = (notice.targetAudience || 'all') === 'gazdinfo';
  (adminUsersActivity || []).forEach((u) => {
  if (!u || !u.uid) return;
  if (isGazdOnly && !u.isGazd) return;
  if (noticePublishedMs > 0 && u.activityMs >= noticePublishedMs) {
   readersSet.add(u.uid);
  }
  });
  const readCount = readersSet.size;
  return (
  <div className={`pt-2 mt-1 border-t flex items-center justify-between gap-2 text-[11px] font-bold ${
  darkMode ? 'border-slate-700/70 text-slate-400' : 'border-slate-200/80 text-slate-500'
  }`}>
  <span className="inline-flex items-center gap-1.5">
  <Eye className="w-3.5 h-3.5 text-amber-500 shrink-0" />
  <span>Elolvasta:</span>
  </span>
  <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
  darkMode
  ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
  : 'bg-amber-100 text-amber-900 border border-amber-300'
  }`}>
  {readCount} fő
  </span>
  </div>
  );
  })()}
 </div>
 ))}
 </div>
 )}
 </div>

 <div className={`px-4 sm:px-6 py-3 border-t flex justify-end shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/75' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 type="button"
 onClick={() => {
 setIsNoticeboardOpen(false);
 setIsAddingNotice(false);
 }}
 className="px-5 py-2 text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl cursor-pointer"
 >
 Bezárás
 </button>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

  <AnimatedPresence show={Boolean(isNoticeUnsavedWarningOpen)} variant="modal" duration={220}>
  {isNoticeUnsavedWarningOpen && (
  <div
  data-top-modal="true"
  onClick={() => {
   setIsNoticeUnsavedWarningOpen(false);
   setPendingNoticeCloseAction(null);
  }}
  className={`fixed inset-0 ${modalBackdrop} z-[85] flex items-center justify-center p-4`}
  >
  <div
  onClick={(e) => e.stopPropagation()}
  className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 ${modalCard}`}
  >
  <div className="flex items-start gap-3">
  <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-500 flex items-center justify-center shrink-0">
  <AlertTriangle className="w-5 h-5" />
  </div>
  <div className="min-w-0">
  <h3 className={`text-base font-extrabold ${textStrong}`}>
  Nem mentett módosításaid vannak
  </h3>
  <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${textMuted}`}>
  A faliújság bejegyzésben még nem publikált módosításaid vannak. Elmented piszkozatként, folytatod a szerkesztést, vagy elveted a változtatásokat?
  </p>
  </div>
  </div>

  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
  <button
  type="button"
  onClick={() => executeNoticeCloseAction(pendingNoticeCloseAction)}
  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
   darkMode
    ? 'bg-slate-900 hover:bg-slate-800 text-rose-300 border-rose-500/40'
    : 'bg-white hover:bg-rose-50 text-rose-600 border-rose-200'
  }`}
  >
  Elvetés és kilépés
  </button>
  <button
  type="button"
  onClick={() => {
   setIsNoticeUnsavedWarningOpen(false);
   setPendingNoticeCloseAction(null);
  }}
  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
   darkMode
    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
  }`}
  >
  Vissza
  </button>
  <button
  type="button"
  onClick={() => {
   const saved = saveNoticeDraftInternal(newNoticeTitle, newNoticeBody, newNoticeAudience);
   const act = pendingNoticeCloseAction;
   executeNoticeCloseAction(act);
   if (saved) showToast('Piszkozat elmentve!');
  }}
  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer"
  >
  Mentés piszkozatként
  </button>
  </div>
  </div>
  </div>
  )}
  </AnimatedPresence>

 {/* ÉRTESÍTÉSI IDŐZÍTÉSEK BEÁLLÍTÁSA MODAL */}
 <AnimatedPresence show={Boolean(isNotifSettingsModalOpen)} variant="modal" duration={240}>
 {isNotifSettingsModalOpen && (
 <div
 data-top-modal="true"
 onClick={() => !isSavingNotifPrefs && setIsNotifSettingsModalOpen(false)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <BellRing className="w-4 h-4" />
 </div>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">Értesítési időzítések</h2>
 <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
 Időpont nélküli & „Eredményre vár”, időpontos események előtti és reggeli ZH/vizsga értesítők
 </p>
 </div>
 </div>
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingNotifPrefs}
 onClick={() => setIsNotifSettingsModalOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSaveNotifSettingsModal} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <label className={`block text-xs font-extrabold ${textStrong}`}>
 1. Időpont nélküli napi tételek & „Eredményre vár” értesítési ideje
 </label>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Hány órakor küldjön értesítést a pontos kezdési időpont nélküli mai tételekről (pl. pluszpont, egyéb tétel) és a rögzítetlen eredményű („Eredményre vár”) tételekről?
 </p>
 <div className="flex items-center gap-2 pt-1">
 <input
 type="time"
 required
 value={untimedTimeDraft}
 onChange={(e) => setUntimedTimeDraft(e.target.value)}
 className={`border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 <div className="flex items-center gap-1.5 flex-wrap">
 {['07:30', '08:00', '09:00'].map(presetT => (
 <button
 key={presetT}
 type="button"
 onClick={() => setUntimedTimeDraft(presetT)}
 className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
 untimedTimeDraft === presetT
 ? 'bg-amber-400 text-slate-950 border-amber-400'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 {presetT}
 </button>
 ))}
 </div>
 </div>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <label className={`block text-xs font-extrabold ${textStrong}`}>
 2. Időpontos események előtti értesítés (perc)
 </label>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Minden pontos kezdési időponttal rendelkező mai esemény (előadás, gyakorlat, ZH, vizsga, Joker ZH, egyéb tétel) előtt hány perccel küldjön értesítést (alapértelmezett: 20 perc)?
 </p>
 <div className="grid grid-cols-5 gap-1.5 pt-1">
 {[5, 10, 15, 20, 30].map(mins => {
 const isSelected = String(leadMinutesDraft) === String(mins);
 return (
 <button
 key={mins}
 type="button"
 onClick={() => setLeadMinutesDraft(String(mins))}
 className={`py-2 px-1 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
 isSelected
 ? 'bg-sky-500 text-white border-sky-500 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
 }`}
 >
 {mins} p
 </button>
 );
 })}
 </div>
 <div className="flex items-center gap-2 pt-1.5">
 <input
 type="number"
 min="0"
 max="240"
 step="1"
 required
 placeholder="Pl. 20"
 value={leadMinutesDraft}
 onChange={(e) => setLeadMinutesDraft(e.target.value)}
 className={`w-28 border rounded-xl px-3 py-2 font-extrabold focus:outline-none ${inputStyle}`}
 />
 <span className={`text-xs font-semibold ${textMuted}`}>perccel a kezdés előtt (0–240 perc)</span>
 </div>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <label className={`block text-xs font-extrabold ${textStrong}`}>
 3. Reggeli ZH / Vizsga / Joker ZH értesítő ideje
 </label>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Ha a mai napra van ütemezve ZH, vizsga vagy Joker ZH, hány órakor érkezzen a reggeli összefoglaló értesítés?
 </p>
 <div className="flex items-center gap-2 pt-1">
 <input
 type="time"
 required
 value={morningExamTimeDraft}
 onChange={(e) => setMorningExamTimeDraft(e.target.value)}
 className={`border rounded-xl px-3.5 py-2.5 font-extrabold focus:outline-none ${inputStyle}`}
 />
 <div className="flex items-center gap-1.5 flex-wrap">
 {['06:00', '06:30', '07:00'].map(presetT => (
 <button
 key={presetT}
 type="button"
 onClick={() => setMorningExamTimeDraft(presetT)}
 className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
 morningExamTimeDraft === presetT
 ? 'bg-violet-500 text-white border-violet-500'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 {presetT}
 </button>
 ))}
 </div>
 </div>
 </div>

 <div className="flex justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingNotifPrefs}
 onClick={() => setIsNotifSettingsModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingNotifPrefs || (() => {
 const n = parseInt(String(leadMinutesDraft).trim(), 10);
 return isNaN(n) || n < 0 || n > 240;
 })()}
 className="px-4 py-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 rounded-lg cursor-pointer"
 >
 {isSavingNotifPrefs ? 'Mentés...' : 'Beállítások mentése'}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </AnimatedPresence>


 {/* KÜLSŐ NAPTÁR SZINKRONIZÁLÁS (iOS / GOOGLE CALENDAR) ABLAK */}
 <AnimatedPresence show={Boolean(isCalendarSyncModalOpen)} variant="modal" duration={240}>
 {isCalendarSyncModalOpen && (() => {
  const selectedTypeCount = CALENDAR_SYNC_EVENT_TYPES.filter(k => Boolean(calendarSyncSelectedTypes[k])).length;
  const allTypesSelected = selectedTypeCount === CALENDAR_SYNC_EVENT_TYPES.length;
  const canUseNativeFileShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
  <div
  data-top-modal="true"
  onClick={() => setIsCalendarSyncModalOpen(false)}
  className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
  >
  <div
  onClick={(e) => e.stopPropagation()}
  className={`w-full h-[100dvh] md:h-auto md:max-h-[92dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
  >
  <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
  <div className="flex items-center gap-2.5 min-w-0">
  <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
  <CalendarDays className="w-4 h-4" />
  </div>
  <div className="min-w-0">
  <h2 className="font-extrabold text-sm sm:text-base leading-tight whitespace-normal break-words ">
  Külső naptár szinkronizálás
  </h2>
  <p className={`text-[11px] whitespace-normal break-words ${modalHeaderSubtext}`}>
  Apple / iOS Naptár & Google Naptár • {formatSemesterLabel(selectedSemester || currentTargetSemester)}
  </p>
  </div>
  </div>
  <button
  data-no-glass="true"
  type="button"
  onClick={() => setIsCalendarSyncModalOpen(false)}
  className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
  >
  <X className="w-5 h-5" />
  </button>
  </div>

  <div className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain flex-1 min-h-0">
  {/* 1. PLATFORM VÁLASZTÓ */}
  <div className="space-y-2">
  <label className={`block text-xs font-extrabold uppercase tracking-wider ${textMuted}`}>
  1. Válaszd ki a külső naptárat
  </label>
  <div className="grid grid-cols-2 gap-2">
  <button
  type="button"
  onClick={() => setCalendarSyncPlatform('ios')}
  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
   calendarSyncPlatform === 'ios'
    ? darkMode
     ? 'bg-amber-400/20 border-amber-400 text-white ring-2 ring-amber-400/35'
     : 'bg-amber-50 border-amber-400 text-slate-900 ring-2 ring-amber-400/35'
    : darkMode
     ? 'bg-slate-800/60 border-white/10 text-slate-300 hover:bg-slate-800'
     : 'bg-white/75 border-slate-200 text-slate-700 hover:bg-slate-50'
  }`}
  >
  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
   calendarSyncPlatform === 'ios'
    ? 'bg-amber-400 text-slate-950'
    : darkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-100 text-slate-700'
  }`}>
  <Smartphone className="w-4 h-4" />
  </div>
  <div className="min-w-0">
  <span className="block text-xs sm:text-sm font-extrabold whitespace-normal break-words ">Apple / iOS Naptár</span>
  <span className={`block text-[10px] whitespace-normal break-words ${textMuted}`}>iPhone, iPad, Mac (.ics)</span>
  </div>
  </button>

  <button
  type="button"
  onClick={() => setCalendarSyncPlatform('google')}
  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
   calendarSyncPlatform === 'google'
    ? darkMode
     ? 'bg-sky-500/20 border-sky-400 text-white ring-2 ring-sky-400/35'
     : 'bg-sky-50 border-sky-400 text-slate-900 ring-2 ring-sky-400/35'
    : darkMode
     ? 'bg-slate-800/60 border-white/10 text-slate-300 hover:bg-slate-800'
     : 'bg-white/75 border-slate-200 text-slate-700 hover:bg-slate-50'
  }`}
  >
  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
   calendarSyncPlatform === 'google'
    ? 'bg-sky-500 text-white'
    : darkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-100 text-slate-700'
  }`}>
  <Calendar className="w-4 h-4" />
  </div>
  <div className="min-w-0">
  <span className="block text-xs sm:text-sm font-extrabold whitespace-normal break-words ">Google Naptár</span>
  <span className={`block text-[10px] whitespace-normal break-words ${textMuted}`}>Android, Web, iOS</span>
  </div>
  </button>
  </div>
  </div>

  {/* 2. ESEMÉNYTÍPUSOK KIVÁLASZTÁSA */}
  <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3 ${bgSubCard}`}>
  <div className="flex flex-wrap items-center justify-between gap-2">
  <div>
  <h3 className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
  2. Mely eseménytípusok szinkronizálódjanak?
  </h3>
  <p className={`text-[11px] ${textMuted}`}>
  {selectedTypeCount} / {CALENDAR_SYNC_EVENT_TYPES.length} kategória aktív • {calendarSyncFilteredEvents.length} esemény kiválasztva
  </p>
  </div>
  <div className="flex items-center gap-1.5">
  <button
  type="button"
  onClick={() => setAllCalendarSyncTypes(!allTypesSelected)}
  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
   darkMode
    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/12'
    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
  }`}
  >
  {allTypesSelected ? 'Kijelölés törlése' : 'Összes kijelölése'}
  </button>
  </div>
  </div>

  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
  {CALENDAR_SYNC_EVENT_TYPES.map((tKey) => {
   const meta = CALENDAR_TYPE_META[tKey] || CALENDAR_TYPE_META.other;
   const isChecked = Boolean(calendarSyncSelectedTypes[tKey]);
   const typeCount = calendarSyncCountsByType[tKey] || 0;
   return (
   <button
   key={tKey}
   type="button"
   onClick={() => toggleCalendarSyncType(tKey)}
   className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
    isChecked
     ? (darkMode ? meta.cardDark : meta.cardLight) + ' ring-1 ring-inset ring-white/15'
     : darkMode
      ? 'bg-slate-900/45 border-white/8 opacity-60 hover:opacity-90'
      : 'bg-white/50 border-slate-200/80 opacity-65 hover:opacity-95'
   }`}
   >
   <div className="flex items-center gap-2 min-w-0">
   <span className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
    isChecked
     ? 'bg-emerald-500 border-emerald-500 text-white'
     : darkMode ? 'border-slate-600 bg-slate-800' : 'border-slate-300 bg-white'
   }`}>
   {isChecked && <Check className="w-3 h-3" />}
   </span>
   <div className="min-w-0">
   <span className="flex items-center gap-1.5">
   <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
   <span className={`text-xs font-extrabold whitespace-normal break-words ${textStrong}`}>{meta.label}</span>
   </span>
   <span className={`text-[10px] font-semibold block ${textMuted}`}>
   {typeCount} db
   </span>
   </div>
   </div>
   </button>
   );
  })}
  </div>
  </div>

  {/* 3. IDŐSZAK, IDŐTARTAM ÉS EMLÉKEZTETŐ */}
  <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-3.5 ${bgSubCard}`}>
  <h3 className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
  3. Szinkronizálási beállítások
  </h3>

  <div className="space-y-1.5">
  <span className={`block text-[11px] font-bold ${textMuted}`}>Időszak (mely dátumok kerüljenek bele)</span>
  <div className="grid grid-cols-3 gap-1.5">
  {[
   { id: 'semester', label: 'Teljes félév' },
   { id: 'upcoming', label: 'Csak jövőbeli' },
   { id: 'week', label: 'Jelenlegi hét' }
  ].map(opt => (
  <button
  key={opt.id}
  type="button"
  onClick={() => persistCalendarSyncPrefs({ scope: opt.id })}
  className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
   calendarSyncScope === opt.id
    ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
    : darkMode
     ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-white/10'
     : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
  }`}
  >
  {opt.label}
  </button>
  ))}
  </div>
  </div>

  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
  <div className="space-y-1.5">
  <span className={`block text-[11px] font-bold ${textMuted}`}>Alapértelmezett időtartam (időpontos órákhoz)</span>
  <div className="grid grid-cols-4 gap-1.5">
  {[45, 60, 90, 120].map(mins => (
  <button
  key={mins}
  type="button"
  onClick={() => persistCalendarSyncPrefs({ durationMinutes: mins })}
  className={`py-1.5 px-1 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
   calendarSyncDurationMins === mins
    ? 'bg-sky-500 text-white border-sky-500 shadow-xs'
    : darkMode
     ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-white/10'
     : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
  }`}
  >
  {mins} p
  </button>
  ))}
  </div>
  </div>

  <div className="space-y-1.5">
  <span className={`block text-[11px] font-bold ${textMuted}`}>Emlékeztető a külső naptárban</span>
  <div className="grid grid-cols-5 gap-1">
  {[
   { mins: 0, label: 'Nincs' },
   { mins: 15, label: '15p' },
   { mins: 30, label: '30p' },
   { mins: 60, label: '1ó' },
   { mins: 1440, label: '1n' }
  ].map(opt => (
  <button
  key={opt.mins}
  type="button"
  onClick={() => persistCalendarSyncPrefs({ reminderMinutes: opt.mins })}
  className={`py-1.5 px-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
   calendarSyncReminderMins === opt.mins
    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
    : darkMode
     ? 'bg-slate-800/75 hover:bg-slate-800 text-slate-200 border-white/10'
     : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
  }`}
  >
  {opt.label}
  </button>
  ))}
  </div>
  </div>
  </div>
  </div>

  {/* 4. SZINKRONIZÁLÁS INDÍTÁSA (PLATFORMRA SZABVA) */}
  {calendarSyncFilteredEvents.length === 0 ? (
  <div className={`p-4 rounded-2xl border text-center space-y-1 ${
   darkMode ? 'bg-amber-950/25 border-amber-500/35' : 'bg-amber-50 border-amber-300'
  }`}>
  <p className={`text-xs sm:text-sm font-extrabold ${textStrong}`}>
  Nincs szinkronizálható esemény a jelenlegi kijelöléssel
  </p>
  <p className={`text-[11px] ${textMuted}`}>
  Jelölj be legalább egy olyan eseménykategóriát, amelyben van dátummal rögzített tétel, vagy válts „Teljes félév” időszakra.
  </p>
  </div>
  ) : calendarSyncPlatform === 'ios' ? (
  <div className={`p-4 rounded-2xl border space-y-3 ${
   darkMode ? 'bg-amber-500/10 border-amber-400/35' : 'bg-amber-50/80 border-amber-300'
  }`}>
  <div className="flex flex-col sm:flex-row gap-2">
  <button
  type="button"
  onClick={() => handleExportCalendarIcs({ useNativeShare: false })}
  className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
  >
  <Download className="w-4 h-4 shrink-0" />
  <span>Megnyitás iOS Naptárban / .ics letöltés ({calendarSyncFilteredEvents.length} db)</span>
  </button>

  {canUseNativeFileShare && (
  <button
  type="button"
  onClick={() => handleExportCalendarIcs({ useNativeShare: true })}
  className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold border inline-flex items-center justify-center gap-2 transition cursor-pointer ${
   darkMode
    ? 'bg-slate-800 hover:bg-slate-700 text-white border-white/15'
    : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300'
  }`}
  >
  <Share className="w-4 h-4 shrink-0" />
  <span>Megosztás</span>
  </button>
  )}
  </div>

  <div className={`text-[11px] space-y-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
  <p className="font-extrabold">Így működik iPhone / iPad / Mac eszközön:</p>
  <p>1. Koppints a fenti gombra — Safari / iOS esetén a rendszer közvetlenül felajánlja az <strong>Összes hozzáadása</strong> gombot az Apple Naptárban.</p>
  <p>2. Ha letöltésként mentődik, nyisd meg a letöltött <code>.ics</code> fájlt a Letöltések közül.</p>
  <p>3. Későbbi frissítéskor az újraimportálás <strong>nem duplikálja</strong> az eseményeket, hanem az azonosítójuk alapján frissíti őket.</p>
  </div>
  </div>
  ) : (
  <div className={`p-4 rounded-2xl border space-y-3 ${
   darkMode ? 'bg-sky-500/10 border-sky-400/35' : 'bg-sky-50/80 border-sky-300'
  }`}>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
  <button
  type="button"
  onClick={() => handleExportCalendarIcs({ useNativeShare: false })}
  className="py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold bg-sky-500 hover:bg-sky-400 text-white inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
  >
  <Download className="w-4 h-4 shrink-0" />
  <span>1. .ics letöltése ({calendarSyncFilteredEvents.length} db)</span>
  </button>

  <a
  href="https://calendar.google.com/calendar/u/0/r/settings/export"
  target="_blank"
  rel="noopener noreferrer"
  className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold border inline-flex items-center justify-center gap-2 transition cursor-pointer ${
   darkMode
    ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-sky-400/40'
    : 'bg-white hover:bg-sky-50 text-sky-800 border-sky-300'
  }`}
  >
  <ExternalLink className="w-4 h-4 shrink-0" />
  <span>2. Google Naptár importálás</span>
  </a>
  </div>

  <div className={`text-[11px] space-y-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
  <p className="font-extrabold">Tömeges szinkronizálás Google Naptárral:</p>
  <p>1. Töltsd le az <code>.ics</code> fájlt az <strong>1. gombbal</strong>.</p>
  <p>2. Nyisd meg a <strong>Google Naptár importálás</strong> oldalt (2. gomb), válaszd ki a letöltött fájlt és a cél naptárt (akár külön „BGE Progress” naptárt is létrehozhatsz), majd kattints az <strong>Importálás</strong> gombra.</p>
  <p>3. Az események egyedi azonosítóval rendelkeznek, így későbbi frissítéskor nem keletkeznek duplikátumok.</p>
  </div>
  </div>
  )}

  {/* 5. ESEMÉNYEK ELŐNÉZETE & EGYENKÉNTI 1-KATTINTÁSOS GOOGLE HOZZÁADÁS */}
  {calendarSyncFilteredEvents.length > 0 && (
  <div className={`rounded-2xl border overflow-hidden ${bgSubCard}`}>
  <button
  type="button"
  onClick={() => setShowCalendarSyncPreviewList(prev => !prev)}
  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
  >
  <div className="min-w-0">
  <span className={`text-xs font-extrabold block ${textStrong}`}>
  Szinkronizálandó események listája ({calendarSyncFilteredEvents.length} db)
  </span>
  <span className={`text-[10px] block ${textMuted}`}>
  Előnézet és egyenkénti 1-kattintásos hozzáadás Google Naptárhoz
  </span>
  </div>
  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${showCalendarSyncPreviewList ? 'rotate-180' : ''} ${textMuted}`} />
  </button>

  {showCalendarSyncPreviewList && (
  <div className={`border-t max-h-60 overflow-y-auto divide-y ${
   darkMode ? 'border-white/10 divide-white/8' : 'border-slate-200 divide-slate-200/70'
  }`}>
  {calendarSyncFilteredEvents.map((ev) => {
   const meta = CALENDAR_TYPE_META[ev.typeKey] || CALENDAR_TYPE_META.other;
   return (
   <div key={ev.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
   <div className="min-w-0 flex-1">
   <div className="flex items-center gap-1.5 flex-wrap">
   <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
   <span className={`text-[10px] font-mono font-bold ${textMuted}`}>
   {ev.time && ev.endTime
    ? formatSessionDateTimeRangeHu(ev.dateIso, ev.time, ev.endTime)
    : `${ev.dateIso}${ev.time ? ` • ${ev.time}` : ' • Egész nap'}`}
   </span>
   <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${
    darkMode ? meta.pillDark : meta.pillLight
   }`}>
   {ev.typeLabel}
   </span>
   </div>
   <p className={`text-xs font-bold whitespace-normal break-words mt-0.5 ${textStrong}`}>
   {buildCalendarExportTitle(ev)}
   </p>
   </div>
   <a
   href={buildGoogleCalendarSingleEventUrl(ev, calendarSyncDurationMins)}
   target="_blank"
   rel="noopener noreferrer"
   title="Hozzáadás Google Naptárhoz egy kattintással"
   className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border inline-flex items-center gap-1 shrink-0 transition ${
    darkMode
     ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-400/35'
     : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-300'
   }`}
   >
   <Plus className="w-3 h-3" />
   <span>Google</span>
   </a>
   </div>
   );
  })}
  </div>
  )}
  </div>
  )}
  </div>
  </div>
  </div>
  );
 })()}
 </AnimatedPresence>

 {/* ADMIN VISSZASZÁMLÁLÓ KONFIGURÁCIÓ ABLAK (MAX 5) */}
 <AnimatedPresence show={Boolean(isAdmin && isCountdownModalOpen)} variant="modal" duration={240}>
 {isAdmin && isCountdownModalOpen && (
 <div
 data-top-modal="true"
 onClick={() => { if (!isSavingCountdown && !acknowledgingCountdownId) setIsCountdownModalOpen(false); }}
 className={`fixed inset-0 ${modalBackdrop} z-[70] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-lg md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center justify-between gap-3 shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <Clock className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 mb-0.5">
 <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
 darkMode ? 'bg-amber-400/20 text-amber-300 border-amber-400/35' : 'bg-amber-400/25 text-amber-800 border-amber-500/40'
 }`}>
 Admin vezérlő
 </span>
 <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
 darkMode ? 'bg-slate-800 text-slate-300 border-white/10' : 'bg-slate-100 text-slate-700 border-slate-200'
 }`}>
 {activeCountdowns.length} / {MAX_ACTIVE_COUNTDOWNS} aktív
 </span>
 </div>
 <h2 className="font-extrabold text-base sm:text-lg leading-tight whitespace-normal break-words ">
 {countdownModalView === 'form'
  ? (editingCountdownId ? 'Visszaszámláló szerkesztése' : 'Új visszaszámláló létrehozása')
  : 'Visszaszámlálók kezelése'}
 </h2>
 </div>
 </div>
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingCountdown || Boolean(acknowledgingCountdownId)}
 onClick={() => setIsCountdownModalOpen(false)}
 title="Bezárás"
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0">
 {countdownModalView === 'list' ? (
 <div className="space-y-4">
 {activeCountdowns.length < MAX_ACTIVE_COUNTDOWNS ? (
 <button
 type="button"
 onClick={() => {
  resetCountdownFormDraft();
  setCountdownModalView('form');
 }}
 className="w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center gap-2 shadow-md shadow-amber-400/20 transition cursor-pointer"
 >
 <Plus className="w-4 h-4 shrink-0" />
 <span>Új visszaszámláló létrehozása ({activeCountdowns.length + 1}. / {MAX_ACTIVE_COUNTDOWNS})</span>
 </button>
 ) : (
 <div className={`p-3.5 rounded-2xl border text-xs leading-relaxed ${
 darkMode ? 'bg-amber-950/25 border-amber-400/40 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-950'
 }`}>
 <p className="font-extrabold">Elérted a maximumot ({MAX_ACTIVE_COUNTDOWNS} / {MAX_ACTIVE_COUNTDOWNS} aktív visszaszámláló).</p>
 <p className="mt-1 opacity-90">
 Új indításához válassz egy meglévőt az alábbi listából szerkesztésre, vagy állíts le / okézz le egyet.
 </p>
 </div>
 )}

 {hasActiveCountdowns ? (
 <div className="space-y-2.5">
 <div className="flex items-center justify-between gap-2">
 <span className={`text-xs font-extrabold uppercase tracking-wider ${textMuted}`}>
 Futó visszaszámlálók ({activeCountdowns.length} / {MAX_ACTIVE_COUNTDOWNS})
 </span>
 </div>

 {activeCountdowns.map((cfg) => {
 const itemNowSnapshot = Date.now();
 const itemNotStarted = itemNowSnapshot < Number(cfg.startedAtMs || 0);
 const itemExpired = !itemNotStarted && itemNowSnapshot >= Number(cfg.targetAtMs);
 const isAckingItem = acknowledgingCountdownId === cfg.id;
 const isEditingThis = editingCountdownId === cfg.id;
 return (
 <div
 key={cfg.id}
 className={`p-3.5 rounded-2xl border space-y-2.5 transition-all ${
 isEditingThis
 ? darkMode ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/40' : 'bg-amber-50 border-amber-500 ring-1 ring-amber-400/50'
 : itemExpired
 ? darkMode ? 'bg-emerald-950/35 border-emerald-500/45' : 'bg-emerald-50 border-emerald-300'
 : darkMode ? 'bg-slate-800/60 border-white/12' : 'bg-white/75 border-slate-200/90'
 }`}
 >
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0 flex-1">
 <p className={`text-xs sm:text-sm font-extrabold whitespace-normal break-words ${textStrong}`}>
 {cfg.title}
 </p>
 <p className={`text-[11px] mt-0.5 ${textMuted}`}>
 {cfg.hasCustomStartDate && cfg.startDate ? `Kezdés: ${cfg.startDate.replace(/-/g, '.')}.${cfg.startTime && cfg.startTime !== '00:00' ? ` ${cfg.startTime}` : ''} • ` : ''}
 Lejárat: {formatCountdownTargetHu(cfg)} • <strong>{cfg.targetAudience === 'gazdinfo' ? 'Gazdinfó' : 'Mindenki'}</strong>
 </p>
 <p className={`text-[10px] mt-0.5 flex items-center gap-1 font-semibold ${
  getCountdownNotifyFlags(cfg).hasAny ? textMuted : 'text-rose-400'
 }`}>
 {getCountdownNotifyFlags(cfg).hasAny
  ? <BellRing className="w-3 h-3 text-amber-500 shrink-0" />
  : <BellOff className="w-3 h-3 shrink-0" />}
 <span>Értesítések: {formatCountdownNotifySummary(cfg)}</span>
 </p>
 </div>
 <CountdownLiveBadge cfg={cfg} darkMode={darkMode} />
 </div>

 <div className="flex items-center gap-2">
 <button
 type="button"
 disabled={isSavingCountdown || Boolean(acknowledgingCountdownId)}
 onClick={() => handleOpenCountdownModal(cfg)}
 className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
 isEditingThis
 ? 'bg-amber-400 text-slate-950 border-amber-500'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
 : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
 }`}
 >
 <Pencil className="w-3.5 h-3.5" />
 <span>{isEditingThis ? 'Szerkesztés alatt' : 'Szerkesztés'}</span>
 </button>
 <button
 type="button"
 disabled={isAckingItem || isSavingCountdown}
 onClick={() => handleAcknowledgeCountdown(cfg.id)}
 className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
 itemExpired
 ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm'
 : 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
 }`}
 >
 <Check className="w-3.5 h-3.5" />
 <span>
 {isAckingItem
 ? 'Folyamatban...'
 : itemExpired
 ? 'Leokézás'
 : 'Leállítás'}
 </span>
 </button>
 </div>
 </div>
 );
 })}
 </div>
 ) : (
 <div className={`p-5 rounded-2xl border text-center space-y-1.5 ${bgSubCard}`}>
 <p className={`text-sm font-extrabold ${textStrong}`}>Nincs aktív visszaszámláló</p>
 <p className={`text-xs ${textMuted}`}>
 A fenti gombbal indíthatsz új visszaszámlálót, amely minden érintett hallgatónál megjelenik.
 </p>
 </div>
 )}
 </div>
 ) : (
 <form onSubmit={handleSaveCountdown} className="space-y-4">
 <div className="flex items-center justify-between gap-2">
 <button
 type="button"
 disabled={isSavingCountdown}
 onClick={() => {
  resetCountdownFormDraft();
  setCountdownModalView('list');
 }}
 className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition cursor-pointer ${
  darkMode ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-white/10' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
 }`}
 >
 <ArrowLeft className="w-3.5 h-3.5" /> Vissza a listához
 </button>
 <span className={`text-[11px] font-extrabold uppercase tracking-wider ${textMuted}`}>
 {editingCountdownId ? 'Szerkesztés' : `${activeCountdowns.length + 1}. / ${MAX_ACTIVE_COUNTDOWNS}`}
 </span>
 </div>

 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Cím *
 </label>
 <input
 type="text"
 required
 maxLength={100}
 placeholder={countdownModeDraft === 'duration' ? 'Pl. Vizsgaidőszak / Szorgalmi időszak' : 'Pl. Tárgyfelvétel kezdete / ZH határidő'}
 value={countdownTitleDraft}
 onChange={(e) => setCountdownTitleDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Megjegyzések (opcionális)
 </label>
 <textarea
 rows={3}
 maxLength={600}
 placeholder="Ide írhatsz plusz infókat, részleteket a visszaszámlálóhoz (a cím melletti (i) ikonra kattintva jelenik meg)..."
 value={countdownNotesDraft}
 onChange={(e) => setCountdownNotesDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none resize-y ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Visszaszámláló típusa *
 </label>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setCountdownModeDraft('until')}
 className={`p-3 rounded-xl text-left border transition cursor-pointer ${
 countdownModeDraft === 'until'
 ? 'bg-amber-400/20 border-amber-400 text-amber-500 shadow-xs'
 : darkMode
  ? 'bg-slate-800/70 text-slate-300 border-white/10 hover:bg-slate-800'
  : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-slate-100'
 }`}
 >
 <span className={`block text-xs sm:text-sm font-extrabold ${countdownModeDraft === 'until' ? (darkMode ? 'text-amber-300' : 'text-amber-900') : textStrong}`}>
 Esemény elérkezéséig
 </span>
 <span className={`block text-[10px] mt-0.5 leading-snug ${textMuted}`}>
 Egy esemény kezdetéig vagy határidejéig hátralévő időt mutatja.
 </span>
 </button>
 <button
 type="button"
 onClick={() => setCountdownModeDraft('duration')}
 className={`p-3 rounded-xl text-left border transition cursor-pointer ${
 countdownModeDraft === 'duration'
 ? 'bg-violet-500/20 border-violet-400 text-violet-400 shadow-xs'
 : darkMode
  ? 'bg-slate-800/70 text-slate-300 border-white/10 hover:bg-slate-800'
  : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-slate-100'
 }`}
 >
 <span className={`block text-xs sm:text-sm font-extrabold ${countdownModeDraft === 'duration' ? (darkMode ? 'text-violet-300' : 'text-violet-900') : textStrong}`}>
 Esemény időtartama
 </span>
 <span className={`block text-[10px] mt-0.5 leading-snug ${textMuted}`}>
 Egy időszak (pl. vizsgaidőszak) kezdetétől a végéig számol vissza.
 </span>
 </button>
 </div>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 {countdownModeDraft === 'duration' ? 'Időszak vége (dátum) *' : 'Lejárat dátuma *'}
 </label>
 <input
 type="date"
 required
 value={countdownDateDraft}
 onChange={(e) => setCountdownDateDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <div className="flex items-center justify-between gap-2 mb-1.5">
 <label className={`block text-xs font-extrabold uppercase tracking-wider ${textMuted}`}>
 {countdownModeDraft === 'duration' ? 'Időszak vége (idő, opcionális)' : 'Lejárat ideje (opcionális)'}
 </label>
 {countdownTimeDraft && (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setCountdownTimeDraft('')}
 className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
 >
 Törlés
 </button>
 )}
 </div>
 <input
 type="time"
 value={countdownTimeDraft}
 onChange={(e) => setCountdownTimeDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>
 Üresen hagyva egész napos eseményként kezeli az app.
 </p>
 </div>
 </div>

 <div className={`p-3.5 rounded-2xl border space-y-2.5 ${bgSubCard}`}>
 <div className="flex items-center justify-between gap-2">
 <span className={`text-[11px] font-extrabold uppercase tracking-wider ${textStrong}`}>
 {countdownModeDraft === 'duration' ? 'Időszak kezdete *' : 'Kezdő dátum (opcionális)'}
 </span>
 {countdownModeDraft !== 'duration' && (countdownStartDateDraft || countdownStartTimeDraft) && (
 <button
 data-no-glass="true"
 type="button"
 onClick={() => {
  setCountdownStartDateDraft('');
  setCountdownStartTimeDraft('');
 }}
 className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
 >
 Törlés
 </button>
 )}
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-[11px] font-bold mb-1 ${textMuted}`}>
 {countdownModeDraft === 'duration' ? 'Kezdés dátuma *' : 'Kezdés dátuma'}
 </label>
 <input
 type="date"
 required={countdownModeDraft === 'duration'}
 value={countdownStartDateDraft}
 onChange={(e) => setCountdownStartDateDraft(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-[11px] font-bold mb-1 ${textMuted}`}>
 Kezdés ideje (alap: 00:00)
 </label>
 <input
 type="time"
 value={countdownStartTimeDraft}
 disabled={!countdownStartDateDraft}
 onChange={(e) => setCountdownStartTimeDraft(e.target.value)}
 className={`w-full border rounded-xl px-3 py-2 text-sm font-semibold focus:outline-none disabled:opacity-50 ${inputStyle}`}
 />
 </div>
 </div>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 {countdownModeDraft === 'duration'
  ? 'A kezdési időpontig „Hamarosan” felirat jelenik meg, majd elindul a visszaszámlálás az időszak végéig.'
  : 'Ha üresen hagyod, a haladási sáv automatikusan a közzététel időpontjától számol vissza.'}
 </p>
 </div>

 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Célközönség *
 </label>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setCountdownAudienceDraft('all')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
 countdownAudienceDraft === 'all'
 ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
 : darkMode
  ? 'bg-slate-800/70 text-slate-300 border-white/10 hover:bg-slate-800'
  : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-slate-100'
 }`}
 >
 <Users className="w-4 h-4 shrink-0" />
 <span>Mindenki</span>
 </button>
 <button
 type="button"
 onClick={() => setCountdownAudienceDraft('gazdinfo')}
 className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
 countdownAudienceDraft === 'gazdinfo'
 ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
 : darkMode
  ? 'bg-slate-800/70 text-slate-300 border-white/10 hover:bg-slate-800'
  : 'bg-white/70 text-slate-700 border-slate-200 hover:bg-slate-100'
 }`}
 >
 <GraduationCap className="w-4 h-4 shrink-0" />
 <span>Gazdinfó</span>
 </button>
 </div>
 </div>

 <div className={`p-3.5 rounded-2xl border text-[11px] sm:text-xs leading-relaxed space-y-2.5 ${bgSubCard} ${textMuted}`}>
 <div className="flex items-center justify-between gap-2 flex-wrap">
 <p className={`font-bold flex items-center gap-1.5 ${textStrong}`}>
 {(countdownNotifyDraft.before1d || countdownNotifyDraft.before1h || countdownNotifyDraft.before15m || countdownNotifyDraft.atEvent)
  ? <BellRing className="w-3.5 h-3.5 text-amber-500 shrink-0" />
  : <BellOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
 <span>Értesítések küldése</span>
 </p>
 <div className="flex items-center gap-1.5">
 <button
  type="button"
  onClick={() => setCountdownNotifyDraft({ before1d: true, before1h: true, before15m: true, atEvent: true })}
  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
   (countdownNotifyDraft.before1d && countdownNotifyDraft.before1h && countdownNotifyDraft.before15m && countdownNotifyDraft.atEvent)
    ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
    : darkMode
     ? 'bg-slate-800/80 text-slate-300 border-white/10 hover:bg-slate-700'
     : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
  }`}
 >
  Mind be
 </button>
 <button
  type="button"
  onClick={() => setCountdownNotifyDraft({ before1d: false, before1h: false, before15m: false, atEvent: false })}
  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
   (!countdownNotifyDraft.before1d && !countdownNotifyDraft.before1h && !countdownNotifyDraft.before15m && !countdownNotifyDraft.atEvent)
    ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
    : darkMode
     ? 'bg-slate-800/80 text-slate-300 border-white/10 hover:bg-slate-700'
     : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
  }`}
 >
  Ne küldjön
 </button>
 </div>
 </div>

 <div className="grid grid-cols-2 gap-2">
 {[
  { key: 'before1d', label: '1 nappal előtte' },
  { key: 'before1h', label: '1 órával előtte' },
  { key: 'before15m', label: '15 perccel előtte' },
  { key: 'atEvent', label: '0 perccel (lejáratkor)' }
 ].map((opt) => {
  const isOn = Boolean(countdownNotifyDraft[opt.key]);
  return (
   <button
    key={opt.key}
    type="button"
    onClick={() => setCountdownNotifyDraft((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))}
    className={`py-2 px-2.5 rounded-xl text-xs font-extrabold border flex items-center justify-between gap-1.5 transition cursor-pointer ${
     isOn
      ? 'bg-amber-400/20 text-amber-500 border-amber-400/70'
      : darkMode
       ? 'bg-slate-900/60 text-slate-400 border-white/10 hover:bg-slate-800/80'
       : 'bg-white/70 text-slate-500 border-slate-200 hover:bg-slate-100'
    }`}
   >
    <span className="whitespace-normal break-words ">{opt.label}</span>
    <span className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${
     isOn
      ? 'bg-amber-400 text-slate-950'
      : darkMode
       ? 'bg-slate-800 text-slate-500 border border-white/10'
       : 'bg-slate-200 text-slate-400'
    }`}>
     {isOn ? <Check className="w-3 h-3" /> : <X className="w-2.5 h-2.5" />}
    </span>
   </button>
  );
 })}
 </div>

 <p className="text-[11px] leading-relaxed">
 {(countdownNotifyDraft.before1d || countdownNotifyDraft.before1h || countdownNotifyDraft.before15m || countdownNotifyDraft.atEvent)
  ? 'A bekapcsolt időpontokban az érintett célközönség push értesítést kap. Egyszerre legfeljebb '
  : 'Ehhez a visszaszámlálóhoz egyáltalán nem küld értesítést a rendszer. Egyszerre legfeljebb '}
 <strong>{MAX_ACTIVE_COUNTDOWNS} visszaszámláló</strong> futhat, és mindegyik a leokézásodig látható marad.
 </p>
 </div>

 <div className="flex justify-end gap-2 pt-2">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingCountdown}
 onClick={() => {
  resetCountdownFormDraft();
  setCountdownModalView('list');
 }}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingCountdown || !countdownTitleDraft.trim() || !countdownDateDraft}
 className="px-5 py-2.5 text-sm font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 rounded-xl shadow-md flex items-center gap-1.5 transition cursor-pointer"
 >
 <Clock className="w-4 h-4" />
 <span>
 {isSavingCountdown
 ? 'Mentés...'
 : editingCountdownId
 ? 'Módosítások mentése'
 : 'Új visszaszámláló indítása'}
 </span>
 </button>
 </div>
 </form>
 )}
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* KÖZÉRDEKŰ INFORMÁCIÓ — NAGY FELUGRÓ POP-UP BELÉPÉSKOR */}
 <AnimatedPresence show={Boolean(activeNoticePopup)} variant="modal" duration={240}>
 {activeNoticePopup && (
 <div
 data-top-modal="true"
 onClick={() => handleMarkNoticeAsRead(activeNoticePopup.id)}
 className={`fixed inset-0 ${modalBackdrop} z-[75] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-5 py-4 flex items-center justify-between gap-3 shrink-0 ${modalHeader}`}>
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <Bell className="w-5 h-5" />
 </div>
 <div className="min-w-0">
 <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border mb-0.5 ${darkMode ? 'bg-amber-400/20 text-amber-300 border-amber-400/35' : 'bg-amber-400/25 text-amber-800 border-amber-500/40'}`}>
 {activeNoticePopup.targetAudience === 'gazdinfo'
 ? 'Faliújság • Gazdaságinformatikus közlemény'
 : 'Faliújság • Közérdekű információ'}
 </span>
 <h2 className="font-extrabold text-base sm:text-lg leading-snug whitespace-normal break-words">
 {activeNoticePopup.title || 'Közérdekű információ'}
 </h2>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => handleMarkNoticeAsRead(activeNoticePopup.id)}
 title="Bezárás"
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0 max-w-3xl w-full mx-auto">
 {activeNoticePopup.date && (
 <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-500">
 <Calendar className="w-3.5 h-3.5" />
 <span>Közzétéve: {activeNoticePopup.date}</span>
 </div>
 )}

 <div className={`p-4 rounded-2xl border text-sm leading-relaxed whitespace-pre-line ${bgSubCard} ${textStrong}`}>
 {activeNoticePopup.message}
 </div>

 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Bezárás után ez a közlemény bármikor visszanézhető a felső sávban található <strong>Faliújság (csengő)</strong> ikonra kattintva.
 </p>
 </div>

 <div className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 shrink-0 ${
 darkMode ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
 }`}>
 <button
 type="button"
 onClick={() => handleMarkNoticeAsRead(activeNoticePopup.id)}
 className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>Elolvasva / Bezárás</span>
 </button>
 </div>
 </div>
 </div>
 )}
 </AnimatedPresence>
 {isOledMode && (
 <style>{`
 html,
 body,
 .bge-oled-mode,
 .bge-oled-mode.bge-glass-dark {
 background: #000000 !important;
 background-color: #000000 !important;
 background-image: none !important;
 }
 .bge-oled-mode header,
 .bge-oled-mode header.bge-dashboard-header,
 .bge-fluid-app.bge-glass-dark.bge-oled-mode header,
 .bge-fluid-app.bge-glass-dark.bge-oled-mode header.bge-dashboard-header {
 background: #000000 !important;
 background-color: #000000 !important;
 border-bottom: 1px solid rgba(255, 255, 255, 0.12) !important;
 box-shadow: 0 4px 20px rgba(0, 0, 0, 0.9) !important;
 }
 .bge-oled-mode .bge-bottom-nav-capsule:not([data-menu-active="true"]) {
 background: #000000 !important;
 background-color: #000000 !important;
 border-color: rgba(255, 255, 255, 0.16) !important;
 box-shadow: 0 12px 36px rgba(0, 0, 0, 0.98) !important;
 }
 .bge-bottom-nav-capsule[data-menu-active="true"] {
 background: #fbbf24 !important;
 background-color: #fbbf24 !important;
 }
 .bge-bottom-nav-capsule[data-menu-active="true"]::before {
 opacity: 0 !important;
 background: none !important;
 }
 .bge-oled-mode .bge-bottom-nav-capsule::before,
 .bge-oled-mode .bge-liquid-glass-panel::before {
 background: none !important;
 opacity: 0 !important;
 }
 .bge-oled-mode .bge-liquid-glass-panel {
 background: #000000 !important;
 background-color: #000000 !important;
 border-color: rgba(251, 191, 36, 0.4) !important;
 box-shadow: 0 20px 50px rgba(0, 0, 0, 0.98) !important;
 }
 .bge-oled-mode .bge-frosted-dropdown,
 .bge-fluid-app.bge-glass-dark.bge-oled-mode .bge-frosted-dropdown {
 background: #000000 !important;
 background-color: #000000 !important;
 border-color: rgba(255, 255, 255, 0.16) !important;
 box-shadow: 0 20px 48px rgba(0, 0, 0, 0.98) !important;
 }
 .bge-oled-mode .rounded-2xl,
 .bge-oled-mode .rounded-3xl {
 backdrop-filter: none !important;
 -webkit-backdrop-filter: none !important;
 }
 .bge-oled-mode .fixed.inset-0 {
 background-color: #000000 !important;
 background-image: none !important;
 }
 /* All solid/heavy slate-950 and slate-900 variants -> pure #000000 (keep subtle /5-/15 icon tints intact) */
 .bge-oled-mode [class*="bg-slate-950"]:not([class*="/12"]):not([class*="/15"]),
 .bge-oled-mode [class*="bg-slate-900"]:not([class*="/5"]):not([class*="/10"]) {
 background-color: #000000 !important;
 }
 /* All slate-800 and custom dark blue-slate variants -> pure #000000 or subtle #0a0a0a */
 .bge-oled-mode [class*="bg-slate-800"],
 .bge-oled-mode [class*="bg-[#1a2533]"] {
 background-color: #080808 !important;
 }
 .bge-oled-mode [class*="bg-slate-700"] {
 background-color: #121212 !important;
 }
 /* Slate gradients (greeting banner, maintenance box, tutorial preview) -> pure #000000 */
 .bge-oled-mode [class*="from-slate-900"],
 .bge-oled-mode [class*="from-slate-800"],
 .bge-oled-mode [class*="via-slate-900"],
 .bge-oled-mode [class*="to-slate-950"],
 .bge-oled-mode [class*="to-slate-900"] {
 --tw-gradient-from: #000000 !important;
 --tw-gradient-via: #000000 !important;
 --tw-gradient-to: #000000 !important;
 background-color: #000000 !important;
 }
 /* Hover states in OLED mode */
 .bge-oled-mode [class*="hover:bg-slate-800"]:hover,
 .bge-oled-mode [class*="hover:bg-slate-700"]:hover {
 background-color: #121212 !important;
 }
 /* Subtle neutral borders instead of bluish slate borders */
 .bge-oled-mode .border-slate-800,
 .bge-oled-mode .border-slate-700,
 .bge-oled-mode .border-slate-700\/90,
 .bge-oled-mode .border-slate-700\/80,
 .bge-oled-mode .border-slate-700\/70 {
 border-color: rgba(255, 255, 255, 0.14) !important;
 }
 `}</style>
 )}
<AnimatedPresence show={Boolean(isSemesterCompletedModalOpen)} variant="modal" duration={220}>
{isSemesterCompletedModalOpen && (
 <div
  data-top-modal="true"
  className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
  onClick={() => setIsSemesterCompletedModalOpen(false)}
 >
  <div
   onClick={(e) => e.stopPropagation()}
   className={`relative overflow-hidden w-full max-w-md rounded-3xl border-2 p-6 sm:p-8 text-center shadow-2xl ${
    isOledMode
     ? 'bg-black border-emerald-400/70 text-slate-100'
     : darkMode
      ? 'bg-slate-900 border-emerald-400/60 text-slate-100'
      : 'bg-white border-emerald-400 text-slate-900'
   }`}
  >
   {/* Confetti layer */}
   <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden opacity-75">
    {Array.from({ length: 24 }, (_, i) => {
     const colors = ['#10b981', '#fbbf24', '#38bdf8', '#a855f7', '#f43f5e', '#34d399'];
     const leftPct = ((i * 4.2 + (i % 5) * 2.1) % 94) + 3;
     const widthPx = 6 + (i % 3) * 2;
     const heightPx = 10 + (i % 3) * 3;
     const dur = (3.0 + (i % 5) * 0.4).toFixed(2);
     const delay = (-((i * 0.37) % 3.6)).toFixed(2);
     const drift = (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 9);
     const rot = (i % 2 === 0 ? 1 : -1) * (360 + (i % 3) * 180);
     return (
      <span
       key={i}
       className="bge-confetti-piece"
       style={{
        left: `${leftPct}%`,
        width: `${widthPx}px`,
        height: `${heightPx}px`,
        backgroundColor: colors[i % colors.length],
        '--bge-dur': `${dur}s`,
        '--bge-delay': `${delay}s`,
        '--bge-drift': `${drift}px`,
        '--bge-rot': `${rot}deg`
       }}
      />
     );
    })}
   </div>

   <div className="relative z-10 flex flex-col items-center">
    <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mb-4 shadow-md">
     <Sparkles className="w-8 h-8 text-emerald-500" />
    </div>

    <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${textStrong}`}>
     Gratulálok!
    </h2>
    <p className="text-lg sm:text-xl font-extrabold text-emerald-500 mt-1">
     Félév teljesítve!
    </p>
    <p className={`text-xs sm:text-sm mt-2 mb-6 max-w-xs ${textMuted}`}>
     Minden tantárgyadat sikeresen teljesítetted ebben a félévben ({formatSemesterLabel(selectedSemester)}).
    </p>

    {/* Animated patterned "Megnézem az eredményeimet" button */}
    <button
     type="button"
     onClick={() => {
      setIsSemesterCompletedModalOpen(false);
      setIsSemesterStatsOpen(true);
     }}
     className={`group relative overflow-hidden w-full px-4 py-3.5 rounded-2xl border-2 shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition-all duration-300 cursor-pointer mb-2.5 ${
      isOledMode
       ? 'bg-black hover:bg-slate-950 border-amber-400/70 hover:border-amber-400 text-slate-100'
       : darkMode
        ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/50 border-amber-400/60 hover:border-amber-400 text-slate-100'
        : 'bg-gradient-to-r from-white via-amber-50/70 to-amber-100/80 border-amber-400 hover:border-amber-500 text-slate-900'
     }`}
    >
     <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${
       isOledMode ? 'opacity-[0.22]' : darkMode ? 'opacity-[0.16]' : 'opacity-[0.19]'
      }`}
     >
      <div
       className="absolute -inset-x-20 -inset-y-12 flex items-center"
       style={{ transform: 'rotate(-8deg)' }}
      >
       <div className="bge-stats-pattern-track">
        {[0, 1, 2].map((dupIdx) => (
         <div key={dupIdx} className="shrink-0 flex flex-col justify-center gap-2">
          {[0, 1, 2].map((rowIdx) => (
           <div key={rowIdx} className="flex items-center">
            {Array.from({ length: 18 }, (_, cellIdx) => {
             const kind = (cellIdx + rowIdx * 2) % 4;
             return (
              <span key={cellIdx} className="w-9 h-6 flex items-center justify-center shrink-0">
               {kind === 0 ? (
                <BarChart3 className={`w-4 h-4 ${darkMode ? 'text-amber-300' : 'text-amber-700'}`} />
               ) : kind === 1 ? (
                <Sparkles className={`w-3.5 h-3.5 ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`} />
               ) : kind === 2 ? (
                <CheckCircle2 className={`w-3.5 h-3.5 ${darkMode ? 'text-sky-300' : 'text-sky-700'}`} />
               ) : (
                <GraduationCap className={`w-4 h-4 ${darkMode ? 'text-amber-300' : 'text-amber-700'}`} />
               )}
              </span>
             );
            })}
           </div>
          ))}
         </div>
        ))}
       </div>
      </div>
     </div>
     <BarChart3 className="relative z-10 w-4 h-4 text-amber-500 shrink-0" />
     <span className="relative z-10 text-sm sm:text-base font-extrabold">
      Megnézem az eredményeimet
     </span>
    </button>

    <button
     type="button"
     onClick={() => setIsSemesterCompletedModalOpen(false)}
     className={`w-full px-4 py-2.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
      darkMode
       ? 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-200'
       : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
     }`}
    >
     Bezárás
    </button>
   </div>
  </div>
 </div>
)}
</AnimatedPresence>

 {rewriteExamModal && (
 <div
 data-top-modal="true"
 onClick={() => { if (!isSavingRewriteExam) setRewriteExamModal(null); }}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-md md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <div className="min-w-0">
 <h2 className="font-extrabold text-sm sm:text-base leading-tight">
 {rewriteExamModal.nextAttemptNum}. vizsga időpontja
 </h2>
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
 {rewriteExamModal.subject?.name} • {rewriteExamModal.nextAttemptNum}. / 3 alkalom
 </p>
 </div>
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingRewriteExam}
 onClick={() => setRewriteExamModal(null)}
 className={`p-1.5 cursor-pointer shrink-0 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleConfirmRewriteExam} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
 <p className={`text-xs leading-relaxed ${textMuted}`}>
 Add meg a következő vizsgaalkalom dátumát és időpontját! Az előző sikertelen eredmény megmarad előzményként, és az új vizsga automatikusan bekerül a naptárba is.
 </p>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Dátum *
 </label>
 <input
 type="date"
 required
 autoFocus
 value={rewriteExamModal.date}
 onChange={(e) => setRewriteExamModal(prev => prev ? { ...prev, date: e.target.value } : prev)}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Kezdési időpont (opcionális)
 </label>
 <input
 type="time"
 value={rewriteExamModal.time}
 onChange={(e) => setRewriteExamModal(prev => prev ? { ...prev, time: e.target.value } : prev)}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>
 </div>

 <div className="flex justify-end gap-2 pt-2">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingRewriteExam}
 onClick={() => setRewriteExamModal(null)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingRewriteExam || !rewriteExamModal.date}
 className="px-4 py-2 text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer disabled:opacity-50"
 >
 {isSavingRewriteExam ? 'Mentés...' : 'Vizsga rögzítése'}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}

 </div>
 </>
 );
}
