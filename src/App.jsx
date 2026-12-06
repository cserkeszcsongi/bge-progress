import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import {
 collection, collectionGroup, doc, getDocs, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch,
 serverTimestamp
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
 Download, Smartphone, Share, ShieldCheck, Lock, Database, Bell, BellRing, BellOff, Wrench, Home, Clock, CalendarDays
} from 'lucide-react';
import { getMessaging, getToken, onMessage, isSupported as isMessagingSupported } from 'firebase/messaging';
import { auth, googleProvider, db } from './firebase';

let cachedXlsxLib = null;
async function getXlsxLib() {
 if (cachedXlsxLib) return cachedXlsxLib;
 cachedXlsxLib = await import(/* @vite-ignore */ 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
 return cachedXlsxLib;
}

const BONUS_POINTS_CAP = 10;
const DEFAULT_RECLASSIFICATION_AVG_THRESHOLD = 2.75;
const DEFAULT_DEGREE_MANDATORY_CREDITS = 198;
const DEFAULT_DEGREE_ELECTIVE_CREDITS = 12;

const ADMIN_EMAILS = ['csongorcserkesz@gmail.com'];
const ADMIN_COHORT_START_SEMESTER = '2025/2026/1';
const CREATOR_EMAIL = 'csongorcserkesz@gmail.com';
const INSTAGRAM_URL = 'https://www.instagram.com/cserkeszcsongi/';
const FACEBOOK_URL = 'https://www.facebook.com/cserkeszcsongi';
const REVOLUT_TAG = '@cserkeszcsongi';
const REVOLUT_URL = 'https://revolut.me/cserkeszcsongi';

const TEMPLATES_CACHE_KEY = 'bge_templates_cache_v1';
const TEMPLATES_CACHE_TTL_MS = 15 * 60 * 1000;
const RELEASES_CACHE_KEY = 'bge_releases_cache_v1';
const RELEASES_CACHE_TTL_MS = 30 * 60 * 1000;
const NOTICEBOARD_CACHE_KEY = 'bge_noticeboard_cache_v1';
const NOTICEBOARD_CACHE_TTL_MS = 10 * 60 * 1000;
const USER_SUBJECTS_CACHE_PREFIX = 'bge_cache_subjects_v1_';
const USER_SEMESTERS_CACHE_PREFIX = 'bge_cache_semesters_v1_';
const USER_PREFS_CACHE_PREFIX = 'bge_cache_prefs_v1_';
const USER_DATA_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const STATS_CACHE_KEY = 'bge_cache_app_stats_v1';
const STATS_CACHE_TTL_MS = 2 * 60 * 1000;
const SEEN_NOTICES_STORAGE_KEY = 'bge_seen_notice_ids_v1';
const UPDATE_CHECK_THROTTLE_MS = 30 * 1000;
const GDPR_POLICY_VERSION = 'v2.3.0';
const NOTIF_PREFS_STORAGE_KEY = 'bge_notif_prefs_v1';
const FIRED_NOTIFS_STORAGE_KEY = 'bge_fired_notifs_v1';
const COUNTDOWN_COLLAPSED_STORAGE_KEY = 'bge_countdown_collapsed_v1';
const DEFAULT_UNTIMED_REMINDER_TIME = '08:00';
const DEFAULT_TIMED_LEAD_MINUTES = 20;
const FIREBASE_VAPID_KEY = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_FIREBASE_VAPID_KEY)
 ? import.meta.env.VITE_FIREBASE_VAPID_KEY
 : '';

function normalizeTimeHHMM(rawTime, fallback = '08:00') {
 const str = String(rawTime || '').trim();
 const m = str.match(/^(\d{1,2})[:.](\d{2})$/);
 if (!m) return fallback;
 const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
 const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
 if (isNaN(hh) || isNaN(mm)) return fallback;
 return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function parseTimeHHMMToMinutes(rawTime) {
 const norm = normalizeTimeHHMM(rawTime, '');
 if (!norm) return null;
 const [hStr, mStr] = norm.split(':');
 return Number(hStr) * 60 + Number(mStr);
}

function formatMinutesToHHMM(totalMins) {
 const clamped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
 const hh = Math.floor(clamped / 60);
 const mm = clamped % 60;
 return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function playNotificationChime() {
 try {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(659.25, now);
  osc.frequency.setValueAtTime(880, now + 0.11);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
 } catch {
  // ignore audio autoplay restrictions
 }
}

const BGE_MAJORS = [
 { id: 'emberi_eroforrasok', label: 'Emberi erőforrások', isGazdinfo: false },
 { id: 'gazdalkodasi_es_menedzsment', label: 'Gazdálkodási és menedzsment (angol nyelven is)', isGazdinfo: false },
 { id: 'gazdasaginformatikus', label: 'Gazdaságinformatikus', isGazdinfo: true },
 { id: 'kereskedelem_es_marketing', label: 'Kereskedelem és marketing (angol nyelven is)', isGazdinfo: false },
 { id: 'kommunikacio_es_mediatudomany', label: 'Kommunikáció- és médiatudomány (angol nyelven is)', isGazdinfo: false },
 { id: 'kozossegszervezes', label: 'Közösségszervezés', isGazdinfo: false },
 { id: 'nemzetkozi_gazdalkodas', label: 'Nemzetközi gazdálkodás (angol nyelven is)', isGazdinfo: false },
 { id: 'nemzetkozi_tanulmanyok', label: 'Nemzetközi tanulmányok', isGazdinfo: false },
 { id: 'penzugy_es_szamvitel', label: 'Pénzügy és számvitel (angol nyelven is)', isGazdinfo: false },
 { id: 'szakoktato', label: 'Szakoktató', isGazdinfo: false },
 { id: 'turizmus_vendeglatas', label: 'Turizmus-vendéglátás (angol nyelven is)', isGazdinfo: false }
];

const NON_GAZDINFO_CURRICULA = {
 emberi_eroforrasok: {
 1: [
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Tanulás és fejlődés', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Gazdasági matematika', credits: 3 },
 { name: 'Közgazdaságtan alapjai', credits: 3 }
 ],
 2: [
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szolgáltatásmenedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Adatgyűjtés és -elemzés', credits: 6 },
 { name: 'Menedzseri közgazdaságtan', credits: 3 }
 ],
 3: [
 { name: 'Szervezeti magatartás', credits: 6 },
 { name: 'Marketing', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 3 }
 ],
 4: [
 { name: 'Toborzási és kiválasztási folyamat tervezése (projekttárgy)', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Üzleti tervezés', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 5: [
 { name: 'Emberierőforrás-tervezés nemzetközi környezetben (projekttárgy)', credits: 6 },
 { name: 'Munkaerőpiaci dinamikák', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Speciális szakismeret 3', credits: 3 }
 ],
 6: [
 { name: 'Munkavállalói élménytervezés (projekttárgy)', credits: 6 },
 { name: 'Szervezetfejlesztés', credits: 6 },
 { name: 'Projektmenedzsment', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 4', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 gazdalkodasi_es_menedzsment: {
 1: [
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Gazdasági matematika', credits: 3 },
 { name: 'Közgazdaságtan alapjai', credits: 3 }
 ],
 2: [
 { name: 'Marketing', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Adatgyűjtés és -elemzés', credits: 6 },
 { name: 'Menedzseri közgazdaságtan', credits: 3 }
 ],
 3: [
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szervezeti magatartás', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Szolgáltatásmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 3 }
 ],
 4: [
 { name: 'Alkalmazott szolgáltatásmenedzsment (projekttárgy)', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Projektmenedzsment', credits: 6 },
 { name: 'Üzleti tervezés', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 5: [
 { name: 'Alkalmazott projektmenedzsment (projekttárgy)', credits: 6 },
 { name: 'E-business menedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Speciális szakismeret 3', credits: 3 }
 ],
 6: [
 { name: 'Ügyfélélmény-menedzsment (projekttárgy)', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 4', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 kereskedelem_es_marketing: {
 1: [
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Marketing', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Modern közgazdaságtani alapismeretek', credits: 6 }
 ],
 2: [
 { name: 'Piacelemzés és marketingkutatás', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Üzleti elemzések módszertana', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 }
 ],
 3: [
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Értékesítési projektek alapjai', credits: 3 },
 { name: 'Marketingkommunikáció', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Eladásmenedzsment', credits: 3 }
 ],
 4: [
 { name: 'Fogyasztó- és vásárlóelemzés (projekttárgy)', credits: 6 },
 { name: 'Logisztika-menedzsment', credits: 3 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Döntéselőkészítő kvantitatív módszerek', credits: 3 },
 { name: 'Public Relations', credits: 6 }
 ],
 5: [
 { name: 'Logisztikai tervezés (projekttárgy)', credits: 6 },
 { name: 'Marketingkommunikáció tervezése', credits: 6 },
 { name: 'Nemzetközi piacok és fogyasztók', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Marketing projektek tervezése (projekttárgy)', credits: 6 },
 { name: 'Ellátásilánc-menedzsment', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Kereskedelem és digitalizáció', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 kommunikacio_es_mediatudomany: {
 1: [
 { name: 'Kommunikációelmélet', credits: 6 },
 { name: 'CSR és üzleti etika', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Modern közgazdaságtani alapismeretek', credits: 6 }
 ],
 2: [
 { name: 'Médiagazdaságtan', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Értékesítési projektek alapjai', credits: 3 },
 { name: 'Társadalomstatisztika', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Public Relations', credits: 6 }
 ],
 3: [
 { name: 'Médiarendszerek', credits: 3 },
 { name: 'Kommunikációs készségfejlesztés', credits: 3 },
 { name: 'Adatvizualizáció, adatprezentáció', credits: 3 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Piacelemzés és marketingkutatás', credits: 3 },
 { name: 'Fogyasztói magatartás', credits: 6 }
 ],
 4: [
 { name: 'Digitális kommunikáció (projekttárgy)', credits: 6 },
 { name: 'Kríziskommunikáció', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 5: [
 { name: 'Üzleti kampány tervezése (projekttárgy)', credits: 6 },
 { name: 'Kommunikáció szabályozási környezete', credits: 3 },
 { name: 'Marketingkommunikáció', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Kampányok hatékonyságának elemzése (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 14 }
 ]
 },
 kozossegszervezes: {
 1: [
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Magyar és egyetemes művelődéstörténet', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 }
 ],
 2: [
 { name: 'Közösségi nevelés', credits: 6 },
 { name: 'Lokális társadalomismeret', credits: 3 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 }
 ],
 3: [
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Közművelődési rendszerek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Élethosszig tartó tanulás', credits: 6 }
 ],
 4: [
 { name: 'Társadalmi felelősségvállalás projekt (projekttárgy)', credits: 6 },
 { name: 'Kultúraközvetítés és menedzsmentje', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Kutatásmódszertani alapismeretek', credits: 3 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Szakmai gyakorlat 1', credits: 3 }
 ],
 5: [
 { name: 'Közösségfejlesztési projekt (projekttárgy)', credits: 6 },
 { name: 'Tanulás és tanítás digitális környezetben', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Kulturális projekt (projekttárgy)', credits: 6 },
 { name: 'Művészetek és kreatív ipar', credits: 3 },
 { name: 'Szakdolgozat-feladat 1', credits: 1 },
 { name: 'Szakdolgozat-feladat 2', credits: 1 },
 { name: 'Szakdolgozat-feladat 3', credits: 1 },
 { name: 'Szakmai gyakorlat 2', credits: 9 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ]
 },
 nemzetkozi_gazdalkodas: {
 1: [
 { name: 'Gazdasági számítások alapjai', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 }
 ],
 2: [
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 2', credits: 3 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Nemzetközi üzleti folyamatok', credits: 3 },
 { name: 'Számvitel alapjai', credits: 6 }
 ],
 3: [
 { name: 'Nemzetközi ügylet- és árkockázat menedzsment', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 }
 ],
 4: [
 { name: 'Nemzetközi fenntarthatósági projekt (projekttárgy)', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Nemzetközi gazdasági adatok elemzése', credits: 3 }
 ],
 5: [
 { name: 'Nemzetközi tranzakciók kockázatkezelése (projekttárgy)', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Nemzetközi üzleti szituációk (projekttárgy)', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakmai gyakorlat 1', credits: 30 }
 ],
 8: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 },
 nemzetkozi_tanulmanyok: {
 1: [
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Egyetemes és európai történelem', credits: 3 }
 ],
 2: [
 { name: 'Európai politikai együttműködés és intézményei', credits: 3 },
 { name: 'Nemzetközi jog', credits: 3 },
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'EU hatáskörei, szakpolitikái', credits: 3 }
 ],
 3: [
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Nemzetközi gazdasági adatok elemzése', credits: 3 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 }
 ],
 4: [
 { name: 'Nemzetközi rendezvények szervezése (projekttárgy)', credits: 6 },
 { name: 'Gazdasági és kiberbiztonság', credits: 3 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 5: [
 { name: 'Nemzetközi együttműködések tervezése (projekttárgy)', credits: 6 },
 { name: 'Gazdaságdiplomácia', credits: 3 },
 { name: 'Geopolitika', credits: 3 },
 { name: 'Nemzetközi üzleti ismeretek', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Nemzetközi piacelemzés (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 14 }
 ]
 },
 penzugy_es_szamvitel: {
 1: [
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Üzleti matematika', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Közgazdaságtan 1', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 }
 ],
 2: [
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Adótan', credits: 6 },
 { name: 'Tevékenységek számvitele', credits: 6 },
 { name: 'Közgazdaságtan 2', credits: 3 },
 { name: 'Üzleti statisztika 1', credits: 3 },
 { name: 'Szervezetmenedzsment', credits: 6 }
 ],
 3: [
 { name: 'Vállalati pénzügyek', credits: 6 },
 { name: 'Pénzügyi számvitel', credits: 6 },
 { name: 'Üzleti statisztika 2', credits: 3 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 }
 ],
 4: [
 { name: 'Beszámolókészítés (projekttárgy)', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 }
 ],
 5: [
 { name: 'Vállalati pénzügyi elemzések (projekttárgy)', credits: 6 },
 { name: 'Költség- és eredménykontrolling', credits: 6 },
 { name: 'Tevékenységkontrolling', credits: 3 },
 { name: 'Speciális szakismeret 1', credits: 9 }
 ],
 6: [
 { name: 'Komplex elemzés (projekttárgy)', credits: 6 },
 { name: 'Nemzetközi pénzügyi piacok', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Projektmenedzsment alapjai', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 },
 szakoktato: {
 1: [
 { name: 'Neveléstan', credits: 6 },
 { name: 'Pszichológia', credits: 3 },
 { name: 'Tanulásmódszertan', credits: 3 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 }
 ],
 2: [
 { name: 'Csoportpszichológia és személyiségfejlesztés', credits: 3 },
 { name: 'Didaktika és oktatásszervezés a gyakorlatban', credits: 6 },
 { name: 'Digitális eszközök és prezentációs gyakorlat', credits: 3 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Marketing', credits: 6 }
 ],
 3: [
 { name: 'Iskolai projekt tervezése (projekttárgy)', credits: 3 },
 { name: 'Élethosszig tartó tanulás', credits: 3 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 }
 ],
 4: [
 { name: 'Az oktatás informatikai alapjai', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 6 },
 { name: 'Felzárkóztatás a szakképzésben', credits: 3 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 4 },
 { name: 'Szakképzés', credits: 3 }
 ],
 5: [
 { name: 'Interaktív segédanyag készítése (projekttárgy)', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Szakmai gyakorlat oktatásának tervezése (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Tanítási gyakorlat', credits: 11 }
 ]
 },
 turizmus_vendeglatas: {
 1: [
 { name: 'Gasztronómiai alapismeretek', credits: 3 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 }
 ],
 2: [
 { name: 'Szálláshelyi alapismeretek', credits: 3 },
 { name: 'Turisztikai erőforrások és desztinációk', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 2', credits: 3 },
 { name: 'Marketing', credits: 6 }
 ],
 3: [
 { name: 'Vendéglátás alapismeretek', credits: 3 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Vállalkozás és innováció', credits: 6 }
 ],
 4: [
 { name: 'Utazási irodai alapismeretek', credits: 3 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Fogyasztói magatartás', credits: 6 }
 ],
 5: [
 { name: 'Turisztikai élménytervezés (projekttárgy)', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Turisztikai vállalkozás tervezése (projekttárgy)', credits: 6 },
 { name: 'Turizmusmarketing (projekttárgy)', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakmai gyakorlat 1', credits: 30 }
 ],
 8: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 }
};

function buildTemplatesForMajor(majorId) {
 const majorCurriculum = NON_GAZDINFO_CURRICULA[majorId];
 if (!majorCurriculum) return [];
 const results = [];

 Object.entries(majorCurriculum).forEach(([semStr, courses]) => {
 const semOrd = Number(semStr);
 courses.forEach((course, idx) => {
 const cred = Number(course.credits) || 0;
 const zhCount = cred === 3 ? 2 : cred === 6 ? 3 : 0;
 const totalClasses = cred === 3 ? 6 : cred === 6 ? 12 : 0;
 const minAttendanceAlairasPct = totalClasses > 0 ? 50 : 0;
 const minAttendanceAlairas = calcMinAttendanceFromPct(totalClasses, minAttendanceAlairasPct);
 const minAttendanceMegajanlottPct = cred === 3 ? 67 : cred === 6 ? 75 : 0;
 const minAttendanceMegajanlott = calcMinAttendanceFromPct(totalClasses, minAttendanceMegajanlottPct);

 const assessments = Array.from({ length: zhCount }, (_, zIdx) => ({
 id: `tpl_zh_${majorId}_${semOrd}_${idx}_${zIdx + 1}`,
 category: 'ZH',
 title: `${zIdx + 1}. ZH`,
 date: '',
 max: null,
 achieved: null,
 bonusPoints: null
 }));

 results.push({
 id: `tpl_${majorId}_${semOrd}_${idx}`,
 majorId,
 isWebScrapedMajor: true,
 sourceSemester: '',
 sourceSemesterOrdinal: semOrd,
 courseKind: 'regular',
 courseType: 'mandatory',
 name: course.name,
 credits: cred,
 alairasMin: 40,
 megajanlottMin: 60,
 megajanlottMinZH: 50,
 totalClasses,
 minAttendanceAlairas,
 minAttendanceAlairasPct,
 minAttendanceMegajanlott,
 minAttendanceMegajanlottPct,
 attendanceSessions: [],
 hasLectures: true,
 totalLectures: totalClasses,
 lectureAttendanceSessions: [],
 customBuckets: [],
 assessments
 });
 });
 });

 return results;
}

const APP_RELEASES = [
  {
    version: 'v3.13.0',
    date: '2026. 12. 05.',
    time: '18:15',
    changes: [
      'Új lépésenkénti tárgyfelvétel varázsló (wizard): a tárgyfelvétel megnyitásakor elsőként 2 gomb közül választhatsz („Tallózás a sablonok közül” vagy „Új tárgy felvétele”), az egyedi tárgy létrehozásakor pedig 5 átlátható lépés kísér végig (1. Név és kreditszám, 2. Kötelező vagy szabadon választott / intenzív heti tárgy, 3. Pontszámítás ki/be, 4. Van-e gyakorlat, 5. Tárgyteljesítési feltételek)',
      'Figyelmeztető tájékoztató a sablonból történő tárgyfelvételnél: minden sablonböngészésnél és sablonfelvételnél megjelenik egy figyelmeztető üzenet, hogy a tárgyteljesítési feltételek azóta változhattak (különösen más szakon vagy félévben), ezért érdemes áttekinteni a tantárgyleírást és szükség esetén módosítani a tárgy Beállítások menüjében'
    ]
  },
  {
    version: 'v3.12.0',
    date: '2026. 12. 04.',
    time: '14:41',
    changes: [
      'Új teljes fekete OLED sötét mód a Menü → Megjelenés és nézet → Téma választóban: a Világos és Sötét mód mellett elérhető az OLED mód (#000000 tiszta fekete háttér, kártyák, alsó navigációs kapszula, legördülő menük, köszönő kártya, kreditdobozok és minden ablak), amely maximálisan kihasználja az OLED kijelzők végtelen kontrasztját és energiatakarékosságát'
    ]
  },
  {
    version: 'v3.11.2',
    date: '2026. 12. 03.',
    time: '23:19',
    changes: [
      'Verziókövető dokumentáció bővítése időponttal: mostantól minden új frissítésnél a dátum mellett a kiadás pontos időpontja (ÓÓ:PP) is megjelenik a Verziótörténetben és a főoldali frissítési jelvényen',
      'Admin verziórögzítő űrlap bővítése: új verzió közzétételekor az aktuális dátum mellett az aktuális időpont is automatikusan kitöltődik és szabadon szerkeszthető'
    ]
  },
  {
    version: 'v3.11.1',
    date: '2026. 12. 01.',
    changes: [
      'Hiányzó ZH-pontok egyértelmű kijelzése a dashboard kártyákon: ha egy tantárgyból az összpontszámod már elérte a megajánlott jegy határát (pl. 60 pontot), de a ZH-kból még nem teljesült a ZH-minimum, a kártyán külön kiemelt sor mutatja pontosan hány pont kell még a ZH-kból',
      'Egyszerű nézet és tantárgy részletek („Összesen” doboz) összehangolása: a rendszer nem keveri össze a hiányzó ZH-pontszámot a következő jegy összpontszám-határával, így mindkét érték külön és pontosan látható'
    ]
  },
  {
    version: 'v3.11.0',
    date: '2026. 11. 30.',
    changes: [
      'Új „Naptár” oldal az alsó navigációs sávban: heti naptár nézetben (hétfőtől vasárnapig) átláthatóan megjeleníti az összes dátummal rögzített teendőt, órát és számonkérést',
      'Típusonkénti színkódolás a heti naptárban: külön szín jelöli a Gyakorlatokat (borostyán), az Előadásokat (égkék), a ZH-kat (sárga/arany), a Joker ZH-kat (lila), a Vizsgákat (narancs), a Pluszpontokat (smaragdzöld) és az Egyéb gyűjtő tételeket (rózsaszín/indigó) — élő típus-szűrővel és heti összesítővel',
      'Kattintható eseménykártyák és heti léptetés: válthatsz az előző/következő hetek között, visszaugorhatsz az aktuális hétre, és bármelyik eseményre kattintva azonnal megnyithatod az adott tantárgy megfelelő fülét'
    ]
  },
  {
    version: 'v3.10.0',
    date: '2026. 11. 30.',
    changes: [
      'Teljes alkalmazásszintű teljes képernyős oldalak: a Joker ZH, az Átlagszámoló, az Új tantárgy felvétele / Tantárgy beállításai, a Tételszerkesztő, a Múltbéli félévek feltöltése, az Órarend import, a Faliújság, az App statisztika, a Részletes útmutató, a Verziótörténet és minden egyéb párbeszédablak felugró modális ablak helyett teljes képernyős oldalként jelenik meg',
      'Maximális sebesség és sima működés: bármelyik nézet megnyitásakor a háttérben lévő felület teljesen lecsatolódik (unmount), megszűnik a dupla backdrop-blur rétegződés és a háttérgörgetés-zárolás okozta akadás, bezáráskor pedig automatikusan visszaáll az előző görgetési pozíció'
    ]
  },
  {
    version: 'v3.9.0',
    date: '2026. 11. 30.',
    changes: [
      'Teljes képernyős tantárgy nézet: a féléves dashboardon egy tantárgyra kattintva a tantárgy adatlapja mostantól felugró modális ablak helyett különálló, teljes képernyős oldalként nyílik meg visszalépő gombbal és irányhelyes oldalszintű animációval',
      'Jelentős sebesség- és teljesítményjavulás mobilon és asztali nézetben egyaránt: tantárgynézetben a háttérben lévő dashboard teljesen tehermentesítésre kerül, megszűnik az egymásra rétegzett dupla üveghatás (backdrop-blur) és a háttérgörgetés-zárolás okozta akadás'
    ]
  },
  {
    version: 'v3.8.0',
    date: '2026. 11. 29.',
    changes: [
      'Eredményre váró ZH-k és vizsgák követése a dashboard tetején: ha egy ZH-nak vagy vizsgának van megadva időpont (dátum), az adott napot követően is egészen addig szem előtt marad a „Ma esedékes” ablakban „Eredményre vár” jelzéssel, amíg be nem írod a pontszámát',
      'Azonnali pontrögzítés közvetlenül a dashboardról: amint megérkezett a javítás eredménye, helyben beírhatod és elmentheted a pontszámot, ami után a tétel automatikusan kikerül a várakozó listából'
    ]
  },
  {
    version: 'v3.7.0',
    date: '2026. 11. 29.',
    changes: [
      'Gyakorlati jelenléti mérföldkő pipák a dashboardon: a féléves dashboard tetején lévő lenyíló „Jelenlét és ZH statisztika” panel „Gyakorlatok jelenléte” dobozában minden tantárgy neve mellett azonnal megjelenik a teljesített gyakorlati jelenléti küszöb jelzése',
      'Kék pipa jelenik meg a tárgy neve mellett, ha a rögzített jelenlétek száma elérte az aláíráshoz szükséges gyakorlati minimumot; zöld pipa jelenik meg, ha a megajánlott jegyhez előírt gyakorlati jelenléti minimum is teljesült (ha mindkettő teljesül, a magasabb szintű zöld pipa látható)'
    ]
  },
  {
    version: 'v3.6.0',
    date: '2026. 11. 27.',
    changes: [
      'Vizsga és vizsgakurzus újraírása („Újraírom” gomb): ha egy vizsgakurzus vagy automatikus vizsgaeredmény sikertelen (< 59,5 pont), a tétel mellett megjelenik az „Újraírom” gomb (kizárólag vizsgáknál, ZH-knál nem)',
      'BGE vizsgaszabályzat szerinti maximum 3 vizsgaalkalom (1. vizsga + legfeljebb 2 javítóvizsga): az „Újraírom” gombra kattintva az előző sikertelen eredmény elszürkül és megmarad előzményként, a tárgy pedig azonnal várakozó vizsga módba kerül, felette pedig megjelenik a következő vizsgaalkalom 100 pontos tételsora, ahol újra rögzíthető a dátum és az időpont is',
      'Újraírás visszavonása: amíg az új vizsgaalkalomhoz még nincs beírva pontszám, az „Újraírás visszavonása” gombbal bármikor visszaállítható az előző vizsgaállapot',
      'A 3. sikertelen vizsgaalkalom után az alkalmazás több újraírást nem engedélyez, és a tárgy véglegesen bukott állapotba kerül'
    ]
  },
  {
    version: 'v3.5.0',
    date: '2026. 11. 26.',
    changes: [
      'Interaktív „Automatikus kitöltés” megerősítő felugró sáv az alkalmazás minden táblázatos / soros felületén (Jelenlét fülön a gyakorlatoknál és az előadásoknál, a pontszám tételeknél — ZH-k, Pluszpontok, Egyéb gyűjtők — valamint a múltbéli félévek varázslójában)',
      'Intelligens várakozó működés: ha a felugró ablakban a „Nem” gombra nyomsz, az elrejtőzik és várakozik, majd automatikusan újra felugrik, amint egy újabb sort kitöltesz; ha pedig az „Igen” gombot választod, a felismert minta (lépésköz, időpont, max pontszám) alapján kitölti a többi üres sort és eltűnik'
    ]
  },
  {
    version: 'v3.4.0',
    date: '2026. 11. 26.',
    changes: [
      'Dátum és kezdési időpont megadása Joker ZH-hoz és vizsgához is: a Joker ZH kiválasztásakor és pontbeírásakor megadható az újraírás dátuma és időpontja, valamint a vizsgáknál (mind a vizsgakurzusoknál, mind az automatikus vizsgáknál) is rögzíthető a pontos vizsgaidőpont — mindkettő automatikusan megjelenik a „Ma esedékes” ablakban',
      'Intelligens Excel-szerű sorozatkitöltés (auto-fill) a Jelenlét fülön: ha a gyakorlatoknál vagy az előadásoknál kézzel beírod az első két alkalom dátumát (és opcionálisan időpontját), a rendszer felismeri a két dátum közötti lépésközt (pl. heti 7 nap vagy kétheti 14 nap), és automatikusan kitölti az összes többi üres sort a megfelelő dátumokkal és kezdési időponttal',
      'Automatikus összecsukás a „Ma esedékes” ablakban: amint a mai napra esedékes összes teendőt rögzítetted, az ablak automatikusan becsukódik (és bármikor újra lenyitható, ha visszanéznéd vagy módosítanád)',
      'Félévszintű duplikált sablon-tárgyfelvétel tiltása: a tárgyfelvétel ablak sablonlistája az adott féléven belül ellenőrzi a már felvett tantárgyakat, így ugyanabban a félévben nem engedi kétszer felvenni ugyanazt a tárgyat, de egy másik félévben (pl. tárgyismétlésnél) szabadon felvehető'
    ]
  },
  {
    version: 'v3.3.0',
    date: '2026. 11. 26.',
    changes: [
      'Push értesítések és élő emlékeztető rendszer: értesítést kapsz, ha új közérdekű közlemény kerül fel a Faliújságra (csak az érintett szaknak vagy mindenkinek), valamint emlékeztetőt a ma esedékes óráidról (előadás, gyakorlat), ZH-król, vizsgákról és pluszpontokról',
      'Új „Értesítések és emlékeztetők” kártya a Menü és beállítások oldalon: egyetlen kattintással engedélyezhetők a böngésző / mobil push értesítések (FCM + Service Worker + háttér-ütemezés szinkronizálással) és tesztértesítés is küldhető',
      'Testreszabható emlékeztető időzítések a Menüben: külön beállítható, hogy hány órakor érkezzen értesítés az időpont nélküli napi tételekről (pl. pluszpontok, határidők — alapértelmezetten 08:00), valamint hogy hány perccel korábban figyelmeztessen az időponttal rendelkező órák előtt (alapértelmezetten 20 perccel korábban)'
    ]
  },
  {
    version: 'v3.2.0',
    date: '2026. 11. 26.',
    changes: [
      'Automatikus „Órarend import” felugró gomb a féléves dashboard bal alsó sarkában: automatikusan megjelenik, amint bármelyik tárgynál hiányzik a jelenléti alkalmak dátuma, és eltűnik, amint minden alkalom ki van töltve',
      'Neptun naptár Excel (.xlsx / .xls) órarend-importáló ablak beépített lépésről lépésre útmutatóval (Menü → Naptár → Naptár kezelése → Naptár exportálása → Excel): elemzi az exportált órarendet, kinyeri a kezdési dátumot és időpontot (év, hónap, nap, óra, perc), majd automatikusan párosítja és beírja minden tárgy előadásaihoz és gyakorlataihoz a meglévő jelenlétek megőrzésével',
      'Kezdési időpont (óra:perc) mező hozzáadása a Jelenlét fül gyakorlat és előadás soraihoz, valamint az időpontok megjelenítése és időrendi rendezése a „Ma esedékes” ablakban'
    ]
  },
  {
    version: 'v3.1.0',
    date: '2026. 11. 26.',
    changes: [
      'Új „Ma esedékes” Frosted Glass ablak a féléves dashboard tetején: automatikusan összegyűjti és rendszerezi az adott napra dátummal rögzített összes gyakorlatot, előadást, ZH-t, vizsgát, pluszpontot és egyéni gyűjtő tételt',
      'Azonnali, helyben történő értékadás a napi teendőkhöz: jelenléteknél egyetlen kattintással jelölhető az „Ott voltam” (pipa) vagy „Hiányzás” (X) állapot, ZH-knál, vizsgáknál, pluszpontoknál és egyéb tételeknél pedig közvetlenül beírható és menthető az elért pontszám (Szimulátor és várakozó Joker ZH támogatással)',
      'Élő napi teljesítési számláló („X / Y rögzítve” / „Minden rögzítve”), összecsukható nézet és egykattintásos ugrás bármelyik sorról az adott tantárgy megfelelő fülére'
    ]
  },
  {
    version: 'v3.0.0',
    date: '2026. 11. 23.',
    changes: [
      'Teljes alkalmazásszintű, letisztult Frosted Glass megjelenés: minden kártya, gomb, grafika, ragadós (sticky) felső fejléc, modális ablak és háttérréteg áttetsző, elmosott üveghatást kapott világos és sötét módban egyaránt',
      'Új alsó Frosted Glass navigációs kapszula (Főoldal • Jelenlegi félév • Menü): telefonon és asztali nézetben is mindig látható az oldal alján, rugalmasan csúszó aktív fülkiemeléssel és irányhelyes (slide) nézetváltással',
      'Teljesen új, különálló „Menü és beállítások” oldal: a régi felugró menü helyett átlátható, animált szekciókártyákba rendezve érhető el a Hallgatói profil (egyéni becenévvel és szakváltással), a Megjelenés és nézet (Világos/Sötét, Színes/Monokróm, Egyszerű/Részletes), a Tanulmányi beállítások (Átsorolási küszöb, Képzési kreditek, Szimulátor mód), az Információk & Eszközök és a Kijelentkezés',
      'Dinamikus, napszakhoz igazodó személyes köszönés a főoldalon (Jó reggelt / Szia / Szép estét) a profilban beállított beceneveddel, a felső sávban pedig a Visszajelzés és a Faliújság (csengő) gomb minden nézetben közvetlenül elérhető',
      'Lenyitható „Jelenlét és ZH statisztika” blokk a féléves dashboardon: külön kártyákon láthatók a gyakorlatok és előadások jelenlétei, hiányzásai és hátralévő alkalmai, mellette pedig részletes táblázatos ZH statisztika mutatja a tárgyankénti és ZH-nkénti pontokat és százalékos arányt',
      'Előadás jelenlét adminisztráció minden tárgynál: a Jelenlét fülön külön-külön felületen követhető a gyakorlatokon és az előadásokon való részvétel (az előadásoknál nincs kötelező minimum, így nem veszélyezteti az aláírást)',
      'Új iOS Liquid Glass lebegő gyűjtő kapszula a féléves dashboardon (JOKER ZH, Átlagszámoló, Új tantárgy +) és a főoldalon (Múltbéli félévek feltöltése, Új félév létrehozása), rugalmas nyitás- és becsukásanimációval, valamint élő JOKER ZH kijelzéssel',
      'Alkalmazásszintű fluid animációk minden megnyitáskor, becsukáskor, fül- és oldalváltáskor, valamint új, hullámos „fill-up” effektussal feltöltődő logós betöltőképernyő'
    ]
  },
  {
    version: 'v2.5.5',
    date: '2026. 11. 23.',
    changes: [
      'A féléves dashboard felső sávjából eltávolítva a külön Főoldal (házikó) gomb, mivel ezt már az alsó navigációs sáv Főoldal gombja látja el',
      'A Visszajelzés gomb felkerült a felső sávba, így a főoldalon és a féléves dashboardon is mindig közvetlenül elérhető a csengő gomb mellett'
    ]
  },
  {
    version: 'v2.5.4',
    date: '2026. 11. 23.',
    changes: [
      'Alsó Menü megnyitásakor lágy elmosódott háttér (backdrop-blur) jelenik meg az oldal felett, amelyre koppintva a menü azonnal bezárható',
      'Háttérgörgetés teljes tiltása nyitott alsó Menü esetén (overscroll-behavior: contain + body scroll lock), így a menü aljára görgetve sem mozdul el a háttérben lévő dashboard'
    ]
  },
  {
    version: 'v2.5.3',
    date: '2026. 11. 23.',
    changes: [
      'Mobil vízszintes túlcsordulás (overflow-x: clip) és iOS Safari viewport-szélesedés javítása: a „Jelenlegi félév” nézetre váltáskor az alsó navigációs kapszula és a jobb oldali lebegő gyűjtő gomb többé nem nagyítódik/csúszik ki oldalra, és pontosan ugyanúgy viselkedik, mint a Főoldal gomb'
    ]
  },
  {
    version: 'v2.5.2',
    date: '2026. 11. 23.',
    changes: [
      'A lebegő (floating) gyűjtő gomb és a főoldali „+” gomb kikerült a slide-animált nézetkonténeren kívülre, így valódi, stabil viewport-rögzített (fixed) pozícióban, közvetlenül az alsó navigációs sáv felett helyezkedik el elcsúszás nélkül',
      'Az alsó navigációs sáv gombjai mentesülnek a globális gombnyomás-skálázástól (active:scale), így a nézetek közötti váltás teljesen stabil és sima marad'
    ]
  },
  {
    version: 'v2.5.1',
    date: '2026. 11. 23.',
    changes: [
      'Alsó navigációs sáv „Jelenlegi félév” gombjának villogás-/elcsúszásmentesítése: az aktív gomb-állapot mostantól nem módosítja a méretet/elrendezést váltáskor, és a nézetváltás (slide) nem indítja újra a belső kártya-animációkat',
      'Felső „Menü” gomb eltávolítása a főoldal és a féléves dashboard felső sávjából, mivel a teljes menü az alsó frosted glass navigációs sávban érhető el'
    ]
  },
  {
    version: 'v2.5.0',
    date: '2026. 11. 23.',
    changes: [
      'Új alsó navigációs sáv (Főoldal, Jelenlegi félév, Menü): hosszúkás, frosted glass kapszula kialakítású lebegő sáv az oldal alján, amely telefonon a teljes szélességet lefedi és görgetés közben is mindig látható marad',
      'Fluid slide animáció a nézetek és a menü közötti gyors váltáskor, valamint rugalmas aktív fülkiemelés az alsó navigációs sávban'
    ]
  },
  {
    version: 'v2.4.5',
    date: '2026. 11. 23.',
    changes: [
      'Dinamikus, napszakhoz igazodó személyes köszönés a főoldalon a belépést követően (pl. Jó reggelt / Szia / Szép estét, [Becenév]!), amely a profilban beállított beceneveden szólít'
    ]
  },
  {
    version: 'v2.4.4',
    date: '2026. 11. 23.',
    changes: [
      'Bővített Hallgatói profil a Menüben: megjelenik a bejelentkezett e-mail cím és a Teljes név (Google-fiókból), valamint szabadon beállítható vagy törölhető egyéni becenév is',
      'Az elmentett becenév megjelenik a hallgatói profilban és a felső sávban is, és felhőben szinkronizálódik a fiókodhoz'
    ]
  },
  {
    version: 'v2.4.3',
    date: '2026. 11. 23.',
    changes: [
      'Minden gomb a felső sávban bekerült a menű gomb alá',
      'A Faliújság értesítési csengő gombja már a főoldal felső sávjában is közvetlenül elérhető a Menü gomb mellett',
      'Féléves dashboard felső sáv finomhangolása: külön Főoldal (ház) ikon gomb a gyors visszalépéshez',
      'Jelenlét statisztikák bővítése: a Gyakorlatok és Előadások kártyákon a jelenlétek mellett külön jelvény mutatja a hiányzások és a még hátralévő alkalmak számát is',
      'ZH statisztika táblázat átalakítása: tárgyankénti és ZH-nkénti részletes sorok pontszámokkal és százalékos aránnyal'
    ]
  },
  {
    version: 'v2.4.2',
    date: '2026. 11. 23.',
    changes: [
      'iOS Liquid Glass animáció a dashboard alsó gyűjtő kapszulájához: rugalmas (spring) kibontás, finom üveges fénytörés/blur és lépcsőzetes (staggered) gombmegjelenés nyitáskor és becsukáskor',
      'Minden megnyitásra és becsukásra kiterjedő animáció: modális ablakok, legördülő menük, lenyitható szekciók és gombnyomások sima, fluid átmenettel'
    ]
  },
  {
    version: 'v2.4.1',
    date: '2026. 11. 23.',
    changes: [
      'ZH statisztika táblázat margó és oszlopigazítás: a Pont és Arány oszlopok közelebb kerültek az első oszlophoz, jobb oldali margóval, hogy ne fussanak ki a kártyából / scrollbar alá',
      'Alkalmazásszintű fluid animációk: sima átmenetek gombnyomásra (active press), kártyákra és lenyitható szekciókra (tiszteletben tartva a prefers-reduced-motion beállítást)'
    ]
  },
  {
    version: 'v2.4.0',
    date: '2026. 11. 23.',
    changes: [
      'Lenyitható „Jelenlét és ZH statisztika” blokk a féléves dashboardon (alapértelmezettként becsukva a mobil helytakarékosság érdekében)',
      '3., táblázatos ZH statisztika nézet tárgyankénti és ZH-nkénti pontokkal, valamint a teljes ZH-teljesítés %-os arányával'
    ]
  },
  {
    version: 'v2.3.1',
    date: '2026. 11. 23.',
    changes: [
      'Lenyitható részletes jelenlét statisztika a féléves dashboardon alapértelmezetten becsukott állapotban'
    ]
  },
  {
    version: 'v2.3.0',
    date: '2026. 11. 23.',
    changes: [
      'Előadás jelenlét adminisztráció minden tárgynál: a Jelenlét fülön külön-külön felületen követhető a gyakorlati jelenlét és az előadásokon való részvétel (az előadásoknál nincs kötelező minimum, így nem veszélyezteti az aláírást)',
      'Új lebegő menügomb, ami csoportosítja a gombokat a féléves dashboard jobb alsó sarkában: megnyitásakor előugrik a JOKER ZH, az Átlagszámoló és az Új tantárgy (+) gomb',
      'Frissített Adatvédelmi tájékoztató (GDPR v2.3.0) és 9 lépéses interaktív Bemutató az új funkciókkal'
    ]
  },
 {
 version: 'v2.2.4',
 date: '2026. 11. 20.',
 changes: [
 'App statisztika szakbontás visszamenőleges szinkronizáció: az app statisztika mostantól a már korábban szakot választott hallgatók mentett profilbeállításaiból (preferences) is beolvassa és automatikusan összesíti a szakokat'
 ]
 },
 {
 version: 'v2.2.3',
 date: '2026. 11. 20.',
 changes: [
 'App statisztika mobil elrendezés javítása: a lenyitható „Szakok szerinti bontás” mostantól telefonon és asztali nézetben is közvetlenül a „Regisztráltak” kártya alatt (az élő munkamenet / „Jelenleg aktív” blokk felett) nyílik le',
 'Kötelező szakválasztás és visszamenőleges szinkronizáció: minden felhasználónak egyszer kötelezően ki kell választania a szakját belépéskor (ha még nincs rögzítve), a korábban választott szakok pedig automatikusan rögzítésre kerülnek a profilban, a személyre szabott hirdetményeknél és az app statisztikában'
 ]
 },
 {
 version: 'v2.2.2',
 date: '2026. 11. 20.',
 changes: [
 'Bővített App statisztika: az összes regisztrált felhasználó száma alatt lenyitható nézetben megtekinthető, hogy melyik BGE szakról hány hallgató regisztrált az alkalmazásba'
 ]
 },
 {
 version: 'v2.2.1',
 date: '2026. 11. 20.',
 changes: [
 'JOKER ZH menü finomhangolása: közérthető magyarázó tájékoztató került a ZH-összefoglaló táblázat fölé, amely bemutatja, hogyan választható ki kattintással az újraírandó ZH, és hogyan rögzíthető később az elért eredmény'
 ]
 },
 {
 version: 'v2.2.0',
 date: '2026. 11. 20.',
 changes: [
 'Megújult JOKER ZH menü összefoglaló táblázattal: áttekinthető táblázatban mutatja minden ZH-val rendelkező tárgy 1. ZH, 2. ZH és 3. ZH eredményét (hiányzó eredménynél „?”, nem létező ZH oszlopnál szürke „—”)',
 'Top 3 legalacsonyabb pontszámú ZH automatikus kiemelése a táblázatban (tárgyanként legfeljebb 1 ZH kiemelésével), alatta pedig megjelenik, hány ponttal kell jobbnak lennie a kiemelt ZH-nak a megajánlott jegyhez vagy a következő jobb jegyhez',
 'Kétlépcsős Joker ZH folyamat és élő várakozó jelzés a lebegő gombon: miután kiválasztottad és elmentetted, melyik tárgy melyik ZH-ját írod újra, a JOKER ZH lebegő gomb jelzi, hogy eredményre vár, újranyitáskor pedig közvetlenül a pontszám-beíró párbeszédablak nyílik meg'
 ]
 },
 {
 version: 'v2.1.3',
 date: '2026. 11. 20.',
 changes: [
 'Egyszerűsített megajánlott jegy ponthatár-kijelzés a kártyákon és az „Összesen” rubrikában: két külön szám helyett kizárólag a nagyobbik (ténylegesen szükséges) hiányzó pontszámot mutatja (a ZH-minimum és az összpontszám-hiány közül a nagyobbat)',
 'Aláírás feltételeinek pontosítása: aláírás akkor is jár a megfelelő gyakorlati jelenlét mellett, ha az 1. ZH eredménye legalább 50%-os VAGY az összpontszám eléri az aláírási minimumot (pl. 40 pontot)'
 ]
 },
 {
 version: 'v2.1.2',
 date: '2026. 11. 20.',
 changes: [
 'Neptun Excel import javítása múltbéli féléveknél: ha egy adott tantárgynál üres az érdemjegy / eredmény cella (nincs beírva teljesítés), az alkalmazás mostantól 5-ös helyett automatikusan 1-esként (bukott tárgyként) olvassa be'
 ]
 },
 {
 version: 'v2.1.1',
 date: '2026. 11. 19.',
 changes: [
 'ZH-kból még szükséges pontok kijelzése az „Összesen” pontszám kártyán: minden tárgy részletes nézetében az összpontszám és a megajánlott jegyhez hiányzó pontok mellett egyből látszik, hány ZH pont kell még a megajánlott jegy ZH-minimumához'
 ]
 },
 {
 version: 'v2.1.0',
 date: '2026. 11. 19.',
 changes: [
 'Új Maintenance (karbantartás) mód kapcsoló az admin számára a főoldalon: bekapcsoláskor kizárólag az admin férhet hozzá az alkalmazáshoz, minden más látogató pedig egy egyedi karbantartási grafikát és tájékoztató üzenetet lát',
 'Beépített klasszikus Chrome No-Internet Dino minijáték a karbantartási képernyőn: billentyűzettel (Szóköz / Fel nyíl) vagy érintéssel játszható, élő pontszámmal és rekordmentéssel, amíg tart a frissítés',
 'Automatikus „Oldal frissítése” gomb: amint véget ér a karbantartás és kikapcsolásra kerül a Maintenance mód, a várakozó felhasználóknak azonnal megjelenik a frissítés gomb, amellyel egy kattintással folytathatják az app használatát'
 ]
 },
 {
 version: 'v2.0.3.1',
 date: '2026. 11. 19.',
 changes: [
 'Kötelező szakválasztás bejelentkezés után (új és korábbi felhasználóknak egyaránt): a BGE alapszakjai közül kiválasztott szakod elmentődik a profilodba, megjelenik a jobb felső Menüben, és szakváltás esetén ott bármikor módosítható',
 'Célzott Faliújság közlemények: adminként minden új közleménynél kiválasztható, hogy az csak a Gazdaságinformatikus hallgatóknak vagy szaktól függetlenül minden felhasználónak jelenjen meg',
 'Frissített adatvédelmi tájékoztató (GDPR): átláthatóan rögzíti, hogy a kiválasztott szakadatot sem gyűjti vagy adja tovább a rendszer, kizárólag a személyre szabott funkciók (pl. szakspecifikus hirdetmények) működtetéséhez tárolja biztonságosan'
 ]
 },
 {
 version: 'v2.0.3',
 date: '2026. 11. 19.',
 changes: [
 'Pontszám tételek szerkesztésének és törlésének összevonása: a két külön ceruza és kuka ikon helyett egyetlen szélesebb gomb (ceruza / kuka) nyitja meg a tétel szerkesztőablakát, amelynek alján kétlépcsős megerősítéssel biztonságosan törölhető az adott tétel',
 'Új Faliújság funkció a felső sávban (kis csengő ikon a Menü gomb mellett): az admin által közzétett közérdekű közlemények belépéskor nagy felugró ablakban is megjelennek „Elolvasva / Bezárás” gombbal, később pedig dátummal ellátva bármikor visszanézhetők a faliújságon'
 ]
 },
 {
 version: 'v2.0.2',
 date: '2026. 11. 19.',
 changes: [
 'Adatvédelmi tájékoztató (GDPR) bevezetése: bejelentkezés után minden új és korábbi felhasználónak egyszer el kell fogadnia az adatkezelési tájékoztatót, amely átláthatóan leírja a Firebase-alapú adattárolást és azt, hogy az adatok semmilyen más célra nem kerülnek felhasználásra',
 'Az adatvédelmi tájékoztató bármikor újra megnyitható az oldal alján található „Adatvédelem (GDPR)” gombbal'
 ]
 },
 {
 version: 'v2.0.1',
 date: '2026. 11. 19.',
 changes: [
 'Jelenlét fül görgetésének javítása: a tantárgy részletei ablakban a Jelenlét fülre váltáskor mostantól mindig a lista legtetejéről indul a nézet',
 'Új tárgy felvétele / beállítások szövegezésének pontosítása: a „Pontszámítás kikapcsolása (csak jegy)” kapcsoló helyett az „Intenzív heti kurzus?” opció jelenik meg egyértelmű magyarázattal'
 ]
 },
 {
 version: 'v2.0.0',
 date: '2026. 11. 18.',
 changes: [
 'Publikálás előtti nagy frissítés & mobil nézet finomhangolása: a főoldali „Összes teljesített kredit” kártyán telefonon is minden esetben a kártya jobb felső sarkában jelenik meg a százalékos jelvény (nem csúszik át balra), a kártyák elrendezése és a felső sáv gombjai pedig még letisztultabb mobil megjelenést kaptak',
 'Közvetlenebb, barátságosabb bemutatkozás a Köszöntő ablakban'
 ]
 },
 {
 version: 'v1.37.0',
 date: '2026. 11. 18.',
 changes: [
 'Részletes szürke számláló kártyák a tantárgy Jelenlét fülén: egyetlen pillantással látható az eddigi jelenlétek és hiányzások száma, valamint pontosan hány alkalommal kell még jelen lenni az aláíráshoz és a megajánlott jegyhez'
 ]
 },
 {
 version: 'v1.36.0',
 date: '2026. 11. 18.',
 changes: [
 'Megajánlott jegyhez (és vizsgajegyhez) hiányzó pontok jelzése a tantárgy részletei nézet „Összesen” rubrikájában: a százalékos érték alatt kicsiben azonnal látható, hány pont hiányzik még a megajánlott 2-eshez (vagy a következő jegyhez / már megvan-e)'
 ]
 },
 {
 version: 'v1.35.0',
 date: '2026. 11. 18.',
 changes: [
 'ZH minimum pontszámláló a tantárgy részletei nézetben: a „ZH-k (Zárthelyi dolgozatok)” gyűjtő tetején, az összesített ZH pontszám mellett kicsiben megjelenik, hogy hány ZH pont hiányzik még a megajánlott jegyhez előírt ZH minimumponthoz (vagy hogy a ZH minimum már teljesült)'
 ]
 },
 {
 version: 'v1.34.0',
 date: '2026. 11. 18.',
 changes: [
 'Testreszabható képzési kreditszámok a főoldalon: mostantól külön szerkesztheted a szakon előírt kötelező kreditek és a szabadon választott kreditek számát, amelyek összegéből az alkalmazás automatikusan kiszámolja a teljes diplomakreditszámot (pl. 180 vagy 210 kredit)'
 ]
 },
 {
 version: 'v1.33.0',
 date: '2026. 11. 17.',
 changes: [
 'Összesítő pontszámláló jelvények minden tantárgy gyűjtő szekciójának tetején: a ZH-k (Zárthelyi dolgozatok), a Pluszpontok, valamint az Egyéb számonkérések / Gyűjtők főcíme mellett is azonnal látszik az elért / maximum pontszám és a százalékos teljesítés'
 ]
 },
 {
 version: 'v1.32.0',
 date: '2026. 11. 16.',
 changes: [
 'Sikeres vizsga felülírja a manuálisan vagy korábban beállított „Megbuktam☹️” állapotot: ha egy vizsgás tárgyból a vizsgapontszám eléri az 59,5%-ot (59,5 pontot), a kártya nem lesz kipirosozva a dashboardon, a félévközi ZH-k/pontgyűjtők szürkén maradnak, és a kártya jobb felső sarkába felkerül a nagy „Vizsgajegy” jelvény',
 'Vizsgaeredmény rögzítésekor automatikus bukott-jelölés törlés az adatbázisban is, hogy a kártya állapota mindig összhangban maradjon a vizsgaeredménnyel'
 ]
 },
 {
 version: 'v1.31.0',
 date: '2026. 11. 16.',
 changes: [
 'Vizsgás tárgyak érdemjegyeinek egységesítése: ha egy sima kurzus automatikus vizsgamódba kerül, és a vizsgapontszám eléri az 59,5%-ot (59,5 pontot), a rendszer ugyanúgy „Vizsgajegy: 2” (és 69,5-től 3, 79,5-től 4, 89,5-től 5) minősítést és nagy vizsgajegy jelvényt ad, mint a vizsgakurzusoknál',
 'Konzisztens kártyanézet vizsgás tárgyaknál: vizsgás állapotban a dashboard kártya tetején már nem csak a megajánlott jegynél ugrik be a nagy jegyjelvény, hanem sikeres (≥ 59,5%) vizsgaeredménynél is „Vizsgajegy” felirattal jelenik meg, alatta pedig a vizsga 100 pontos sávjával'
 ]
 },
 {
 version: 'v1.30.0',
 date: '2026. 11. 16.',
 changes: [
 'Aláírás hiányának (39,5 pont / aláírási küszöb alatti félévközi eredmény) pontos kezelése: ha minden ZH eredmény rögzítve lett, de nem érted el az aláírási ponthatárt (pl. 39,5 pontot 40 helyett) vagy elfogytak a hiányzásaid, a tárgy automatikusan „Megbuktam☹️” állapotba vált',
 'Vizsga tételsor elrejtése aláírás nélkül: aláírás hiányában nem jelenik meg a vizsga pontbeíró tételsor, helyette egyértelmű figyelmeztetés jelzi, hogy nincs aláírásod, ezért vizsgázni sem mehetsz el, és a tárgyat egy évvel később újra fel kell venned'
 ]
 },
 {
 version: 'v1.29.0',
 date: '2026. 11. 16.',
 changes: [
 'Mobil parancsikon (PWA) letöltés ikon a felső menüsávban: ha telefonról nyitod meg a webalkalmazást, egyetlen koppintással telepítheted / kirakhatod a főképernyőre (Androidon közvetlen telepítéssel, iOS-en lépésről lépésre útmutatóval)',
 'Kicsi felugró emlékeztető ablak mobilon, amely figyelmeztet a parancsikonként való letöltés lehetőségére',
 'Automatikus elrejtés telepítés után: amint parancsikonként telepítetted vagy főképernyőről nyitod meg az appot, a letöltés ikon és az emlékeztető ablak többé nem jelenik meg'
 ]
 },
 {
 version: 'v1.28.0',
 date: '2026. 11. 16.',
 changes: [
 'Új megajánlott jegy jelvény: ha a pontok alapján megszerzed a megajánlott jegyet, a kártya jobb felső sarkában ugyanúgy nagyban jelenik meg, mint a kézi jegybeírásnál',
 'Jegyhatárok szövegezésének javítása a kártyák alján (pl. 3-ashoz)',
 'Vizsgakurzusoknál a jegyek elnevezése mostantól „Vizsgajegy” a „Megajánlott jegy” helyett'
 ]
 },
 {
 version: 'v1.27.0',
 date: '2026. 11. 16.',
 changes: [
 'Neptun Excel fájl (.xlsx / .xls) automatikus importálása a „Múltbéli félévek feltöltése” varázslóban: egyetlen kattintással beolvassa a tárgyak nevét, kreditszámát, besorolását és a szöveges érdemjegyekből kinyert 1–5-ös számértéket',
 'Beépített Neptun exportálási útmutató ablak: pontos lépésről lépésre leírással, hol találod a Törzslap exportálási gombot a Neptunban'
 ]
 },
 {
 version: 'v1.26.0',
 date: '2026. 11. 16.',
 changes: [
 'Új „Múltbéli félévek feltöltése” gomb a főoldali „+” menüben: a jelenlegi féléved sorszámából és a mai dátumból automatikusan visszaszámolja és csoportosítja a korábbi féléveidet',
 'Félévenkénti gyors tárgy- és jegyrögzítő varázsló: add meg a tárgy nevét, kreditszámát és az 1–5-ös jegyet, az app pedig azonnal pontosan számolja a kreditindexet és a súlyozott átlagot'
 ]
 },
 {
 version: 'v1.25.0',
 date: '2026. 11. 16.',
 changes: [
 'Pontszámítás nélküli (csak jegy alapú) mód: a tárgy beállításaiban kikapcsolható a pontszámítás, és közvetlenül beállítható a megajánlott / végleges jegy (2–5)',
 'Letisztult jegykártya a féléves dashboardon: kikapcsolt pontszámításnál vagy kézi jegy beállításánál a kártyán nem jelenik meg progress bar, csak nagyban a jegy a jobb felső sarokból lenyúlva'
 ]
 },
 {
 version: 'v1.24.0',
 date: '2026. 11. 16.',
 changes: [
 'Valós regisztrált és élő aktív felhasználók számlálása: az App statisztika mostantól az összes valaha belépett egyedi fiókot és az éppen aktív hallgatókat mutatja',
 'Kényelmes ablakkezelés minden párbeszédablakban: az ablakon kívülre kattintás és az Esc billentyű bezárja az aktív ablakot, az Enter pedig jóváhagyja / menti a bevitelt',
 'Tétel hozzáadása és szerkesztése ablak mezősorrendjének cseréje: Elért pont → Max pont → Többletpont sorrendben jelenik meg',
 'Megújult Átlagszámoló (számológép menü): a csúszkák helyett közvetlen, színes jegygombok (1 – piros, 2 – narancs, 3 – citrom, 4 – világoszöld, 5 – zöld) segítik a gyors tervezést',
 'Bővített szakválasztó új tárgy felvételekor: a Gazdaságinformatikus sablonok mellett elérhető a BGE összes többi alapszakának 2026 novemberében rögzített mintatanterve is'
 ]
 },
 {
 version: 'v1.23.0',
 date: '2026. 11. 16.',
 changes: [
 'Új „App statisztika” gomb a felső menüsávban: valós időben megmutatja a regisztrált felhasználók összesített számát, valamint azt, hogy jelenleg hányan használják egyszerre az alkalmazást'
 ]
 },
 {
 version: 'v1.22.0',
 date: '2026. 11. 16.',
 changes: [
 'Szimulátor mód bővítése: bekapcsolt szimulátor módban a tárgyak beállításaiban kézzel kiválasztható egy előre meghatározott végleges jegy (2–5) is, ami az adatbázis módosítása nélkül azonnal frissíti az átlagokat és a kreditindexet',
 'Teljes visszaállítás a szimulátor sávból: a felső sárga sáv „Visszaállítás” gombja mostantól minden szimulált pontszámot és jegyet visszaállít a szimulátor bekapcsolása előtti állapotra, és automatikusan ki is kapcsolja a szimulátor módot',
 'Új lebegő Átlagszámoló gomb a JOKER ZH és a „+” gomb között: megnyit egy külön tervezőfelületet, ahol a félév tárgyaihoz 1–5-ös skálán állítgatva élőben számolhatod a súlyozott átlagot és a kreditindexet'
 ]
 },
 {
 version: 'v1.21.2',
 date: '2026. 11. 16.',
 changes: [
 'Tárgysablonok bővítése: adminként történő sablon-közzétételkor a ZH-k maximum pontszámai is mentésre és betöltésre kerülnek a sablonban (az elért pontok továbbra is üresen maradnak)'
 ]
 },
 {
 version: 'v1.20.1',
 date: '2026. 11. 16.',
 changes: [
 'Mobilos görgetési pozíció javítása: egy adott félév megnyitásakor az oldal mostantól mindig a dashboard legtetejére ugrik'
 ]
 },
 {
 version: 'v1.20.0',
 date: '2026. 11. 14.',
 changes: [
 'Új Rendezés menü a féléves dashboard tetején: A → Z, Z → A, Összesített pontszám (csökkenő / növekvő) és Egyéni sorrend opciókkal',
 'Egyéni tárgyrendező párbeszédablak: a tantárgyak neveit egérrel vagy érintéssel szabadon húzogathatod (vagy nyilakkal léptetheted), és a Mentés gombbal rögzítheted a sorrendet',
 'Intelligens kredit- és gyakorlatkitöltés új tárgy létrehozásakor: a kredit és a gyakorlati mezők alapértelmezetten üresek; 3 kreditnél automatikusan 6 gyakorlat (3 aláírás min., 4 megajánlott min.), 6 kreditnél pedig 12 gyakorlat (6 aláírás min., 9 megajánlott min.) töltődik ki'
 ]
 },
 {
 version: 'v1.19.0',
 date: '2026. 11. 13.',
 changes: [
 'Biztonságos tételszerkesztés: a pontszámokat ezentúl kizárólag a ceruza ikonra kattintva, a felugró szerkesztőablak Mentés gombjával lehet módosítani — a párbeszédablak bezárása (X / Mégse) elveti a változtatásokat, így nem történik véletlen elhalványítás gépelés közben',
 'Automatikus vizsgaállapotnál a félévközi tételek elszürkítése mellett a szerkesztés (ceruza) és törlés (kuka) ikonok élénkek maradnak, jelezve, hogy a tételek továbbra is szerkeszthetők'
 ]
 },
 {
 version: 'v1.18.0',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus kártya letisztítása: a dashboardon lévő kártyán kizárólag a bekeretezett összpontszám jelenik meg (ZH pontok és pluszpontok nélkül)',
 'Automatikus vizsgaállapot vizuális kiemelése a dashboard kártyákon: ha minden ZH ki van töltve, de nem teljesült a megajánlott jegy, a félévközi pontsáv halvány szürkévé válik, és megjelenik egy kiemelt narancssárgás-barna VIZSGA rubrika a max (100 p) és elért pontszámmal'
 ]
 },
 {
 version: 'v1.17.0',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus állapotkezelés: üres pontszámnál nem jelenik meg progress jelvény; ha a beírt pontszám eléri a 2-est, kiírja a jegyet, ha viszont a 2-es küszöb alatt van, automatikusan aktiválódik a piros „Megbuktam☹️” mód',
 'Automatikus vizsga mód sima kurzusnál: ha minden ZH ki van töltve, de nem teljesült a ZH minimum vagy a megajánlott ponthatár, a lista tetején megjelenik egy narancssárgás-barna VIZSGA (max 100 p) tétel, a korábbi ZH-k és pluszpontok pedig elhalványulnak',
 'Az új vizsgakurzus és automatikus vizsga szabályok kiemelve a 9 lépéses Bemutatóban is'
 ]
 },
 {
 version: 'v1.16.1',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus egyszerűsítése: létrehozáskor automatikusan egyetlen „Vizsga” tétel készül 100 max ponttal és üres elért pontszámmal, minden más kategória, gyűjtő és hozzáadó gomb nélkül'
 ]
 },
 {
 version: 'v1.16.0',
 date: '2026. 11. 13.',
 changes: [
 'Új Sima kurzus / Vizsgakurzus választó tárgyfelvételkor: Vizsgakurzus esetén csak a tantárgy nevét és kreditjét kell megadni',
 'Következő megajánlott jegy (2-es, 3-as, 4-es, 5-ös) ponthatárának és a hiányzó pontoknak a folyamatos kijelzése minden tárgykártyán',
 'Új Egyszerű / Részletes kártyanézet kapcsoló a Menüben: Egyszerű módban kompakt kártyák jelennek meg csak a tárgy nevével, kreditjével, besorolásával, az összpontszámmal és az állapottal'
 ]
 },
 {
 version: 'v1.15.0',
 date: '2026. 11. 13.',
 changes: [
 'Automatikus frissítésfigyelő: ha új verzió jelenik meg miközben meg van nyitva vagy a gyorsítótárban van az app, bármilyen aktivitás észlelésekor figyelmeztet és egy kattintással frissíthető az oldal'
 ]
 },
 {
 version: 'v1.14.0',
 date: '2026. 11. 13.',
 changes: [
 'Új „Gazdinfós vagy?” felugró ablak az új felhasználóknak: Igen válasz esetén automatikusan felveszi az aktuális félévet és annak kötelező tárgyait',
 'Féléven belüli új tárgy felvételekor is megkérdezi a rendszer, hogy gazdinfós vagy-e: Igen esetén a sablonok listája és a kézi tárgyfelvétel is elérhető, Nem esetén pedig csak a kézi tárgyfelvétel'
 ]
 },
 {
 version: 'v1.13.0',
 date: '2026. 11. 13.',
 changes: [
 'Nagy forgalomra optimalizált adatkezelés (500–700 egyidejű felhasználóra tervezve): helyi gyorsítótárazás a tárgysablonokhoz és verziólistához, valamint késleltetett (debounced) pontszámmentés',
 'Részletes, 9 lépéses interaktív Bemutató (oktató mód) közvetlen témaválasztóval, lépésről lépésre útmutatókkal és tippekkel'
 ]
 },
 {
 version: 'v1.12.1',
 date: '2026. 11. 13.',
 changes: [
 'Háttérgörgetés teljes tiltása nyitott párbeszédablakoknál: bármelyik ablak megnyitásakor mobilon és gépen is kizárólag az aktív ablak görgethető, a háttérben lévő dashboard nem mozdul el'
 ]
 },
 {
 version: 'v1.12.0',
 date: '2026. 11. 13.',
 changes: [
 'Mobil menü javítása a féléves dashboardon: a Menü lenyíló gomb opciói (Világos/Sötét mód, Színes/Monokróm, Átsorolási küszöb, Szimulátor, Kijelentkezés) mostantól telefonon is hibátlanul kattinthatók',
 'Tágasabb elrendezés minden tantárgy részletes ablakában: a pontszámmezők, százalékok, szerkesztőgombok és a gyakorlati jelenlét („Jelen” / „Hiányzás”) kapcsolói nagyobb helyet és mobilbarát elrendezést kaptak'
 ]
 },
 {
 version: 'v1.11.1',
 date: '2026. 11. 13.',
 changes: [
 'Új „Támogasd munkásságom” Revolut (@cserkeszcsongi) gomb az oldal alján található láblécben'
 ]
 },
 {
 version: 'v1.11.0',
 date: '2026. 11. 13.',
 changes: [
 'Minden szak számára elérhetővé téve: eltávolítva a „Jelenleg csak: Gazdinfósoknak” felirat',
 'Beállítható átsorolási súlyozott átlagküszöb: a főoldalon és a Menüben is szabadon megadható, milyen súlyozott átlag után történik az átsorolás',
 'A tanéves összesítő sáv, a státuszjelvények és a tavaszi félévre szükséges minimum átlag automatikusan a beállított küszöbhöz igazodik'
 ]
 },
 {
 version: 'v1.10.0',
 date: '2026. 11. 13.',
 changes: [
 'Új „Menü” lenyíló gomb a felső sávban: ide kerültek a Világos/Sötét mód, a Színes/Monokróm színpaletta-választó, a Szimulátor mód és a Kijelentkezés',
 'Lebegő (floating) nagy glowing „+” gomb a jobb alsó sarokban (főoldalon új félév, féléven belül új tárgy felvételéhez), felette pedig a lila JOKER ZH gomb',
 'Áttervezett kreditelőrehaladás a főoldalon: felül teljes szélességben zöld 210 kredites kártya, alatta elfelezve szürkéskék Kötelező (186) és Szab. választott (12)',
 'Tanévek sorszámozása zárójelben a súlyozott átlagos tanéves kártyákon (pl. 1. tanév, 2. tanév)'
 ]
 },
 {
 version: 'v1.9.1',
 date: '2026. 11. 13.',
 changes: [
 'Az átsorolási figyelő mostantól a Súlyozott átlagot számolja és figyeli (a bukott tárgyak kizárásával)',
 'A főoldali félévkártyákon a Korrigált kreditindex (KKI) jelenik meg nagy kiemeléssel'
 ]
 },
 {
 version: 'v1.9.0',
 date: '2026. 11. 13.',
 changes: [
 'Félévre csoportosított tárgysablonok és automatikus ZH-elnevezés (1. ZH, 2. ZH, 3. ZH)',
 'Félévek sorszámozása (1–7. félév) zárójelben minden félév neve után',
 'Képzési kreditelőrehaladás és „Megbuktam☹️” gomb a tárgy részletei ablak alján'
 ]
 },
 {
 version: 'v1.8.0',
 date: '2026. 11. 13.',
 changes: [
 'Félévek évszámának és időszakának (Ősz / Tavasz) utólagos módosítása ceruza ikonnal',
 'Aktuális félév automatikus kiemelése és egységes magyar tizedesvessző (,) megjelenítés'
 ]
 },
 {
 version: 'v1.7.0',
 date: '2026. 11. 13.',
 changes: [
 'Intelligens félév-létrehozás kezdési év és Ősz / Tavasz választóval, élő előnézettel'
 ]
 },
 {
 version: 'v1.6.0',
 date: '2026. 11. 13.',
 changes: [
 'Új Köszöntő ablak és közvetlen Visszajelzés küldési lehetőség a láblécben'
 ]
 },
 {
 version: 'v1.4.0',
 date: '2026. 11. 12.',
 changes: [
 'Verziókövető ablak és JOKER ZH funkció a féléves dashboardon'
 ]
 },
 {
 version: 'v1.1.0',
 date: '2026. 11. 12.',
 changes: [
 'Mérföldköves pontszám-sáv, egyéni pontgyűjtők, 10 pontos pluszpont-sapka, gyakorlati jelenlét és „Mi lenne, ha?” szimulátor mód'
 ]
 }
];

const TUTORIAL_SLIDES = [
 {
 id: 'degree_credits',
 shortLabel: '1. Kreditek',
 badge: '1 / 9 • Főoldal & Képzési kreditkövetés',
 title: 'Személyes főoldal és képzési kreditek követése',
 description:
 'A főoldalon napszakhoz igazodó személyes köszönés fogad, alatta pedig a képzési kreditblokk folyamatosan összesíti a teljesített kreditjeidet — a szakodhoz igazítható célokkal.',
 steps: [
 'A „Kreditek: 198 + 12” gombbal (vagy a kártyákra koppintva, illetve a Menü oldal Tanulmányi beállítások kártyáján) szabadon beállíthatod a kötelező és szabadon választott kreditszámot, a teljes diplomakreditet pedig automatikusan számolja az app.',
 'A nagy, zöld kártyán látod az összes megszerzett kreditet százalékos jelvénnyel, alatta két szürkéskék kártyán pedig külön követheted a kötelező és a szabadon választott kreditek állását.',
 'Bármelyik tárgykártyán a „Kötelező” vagy „Szabadon választott” címkére koppintva egyetlen mozdulattal átválthatod a besorolását.'
 ],
 tip: 'Csak azok a tárgyak növelik a teljesített krediteket, amelyeknél már elérted a megajánlott / vizsgajegyet vagy kézi jegyet adtál meg, és nincsenek „Megbuktam☹️” állapotban.'
 },
 {
 id: 'semesters_kki',
 shortLabel: '2. Félévek & Excel',
 badge: '2 / 9 • Félévek & Neptun Excel import',
 title: 'Félévek (1–7.) kezelése és Neptun Excel importálás',
 description:
 'A főoldalon félévenként külön Frosted Glass kártyán látod a teljesített/felvett krediteket, a Korrigált kreditindexet (KKI) és a súlyozott átlagot.',
 steps: [
 'Új félévhez vagy a korábbi féléveid gyors feltöltéséhez koppints az alsó navigációs sáv felett lebegő „+” gombra, ahol a Liquid Glass menüből választhatsz.',
 'A „Múltbéli félévek feltöltése” varázslóban feltöltheted a Neptun Törzslapból kiexportált Excel fájlt (.xlsx), és az app automatikusan beolvassa a tárgyak nevét, kreditjét és érdemjegyét (1–5).',
 'Az alsó navigációs sáv „Jelenlegi félév” gombjával bármikor egyetlen koppintással az aktuális féléved dashboardjára ugorhatsz.'
 ],
 tip: 'A félévkártya jobb felső sarkában a ceruza ikonnal bármikor átírhatod az évszámot vagy az időszakot, a kukával pedig törölheted a félévet.'
 },
 {
 id: 'threshold_avg',
 shortLabel: '3. Átsorolás',
 badge: '3 / 9 • Tanéves súlyozott átlag & Küszöb',
 title: 'Testreszabható átsorolási átlagküszöb minden szakhoz',
 description:
 'A tanéves összesítő kártyák az őszi (/1) és tavaszi (/2) félévek súlyozott átlagát vetik össze a szakodra vonatkozó ösztöndíjas határral.',
 steps: [
 'Kattints a főoldali „Küszöb: 2,75” gombra (vagy nyisd meg az alsó sávban a Menü oldalt → Tanulmányi beállítások → Átsorolási küszöb), és állítsd be a saját szakodra vonatkozó átlaghatárt.',
 'Ha még csak az őszi féléved van meg, a kártya alján az app automatikusan kiszámolja, minimum mekkora súlyozott átlag kell tavasszal a bennmaradáshoz.',
 'A „Megbuktam☹️” jelölésű tárgyakat az átlagszámítás automatikusan figyelmen kívül hagyja.'
 ],
 tip: 'A beállított küszöb elmentődik a felhőbe a fiókodhoz, így telefonon és laptopon is ugyanazt a határt látod.'
 },
 {
 id: 'templates',
 shortLabel: '4. Új tárgy & Rendezés',
 badge: '4 / 9 • Szakválasztó & Rendezés',
 title: 'Szak szerinti tárgysablonok, Vizsgakurzus és Rendezés',
 description:
 'A féléves dashboard jobb alsó sarkában lévő lebegő gyűjtő kapszulából nyithatod meg az „Új tantárgy (+)” ablakot, ahol bármelyik BGE alapszak tárgyait betöltheted.',
 steps: [
 'Új tárgy felvételekor válaszd ki a szakodat: Gazdaságinformatikus esetén az ellenőrzött sablonok, a többi szakon a BGE mintatanterv szerinti tárgyak tölthetők be.',
 'Üres tárgy létrehozásánál 3 kredit megadásakor automatikusan 6 gyakorlat (3 aláírás min., 4 megajánlott min.), 6 kreditnél 12 gyakorlat (6 aláírás min., 9 megajánlott min.) töltődik ki — és Vizsgakurzus vagy Intenzív heti kurzus is választható.',
 'A tantárgyak fölötti „Rendezés” gombbal választhatsz A→Z, Z→A, Összesített pontszám vagy húzogatós Egyéni sorrend között.'
 ],
 tip: 'Több sablont is felvehetsz egymás után anélkül, hogy bezárnád az ablakot — a „Felvétel” gomb zöld „Hozzáadva” állapotra vált.'
 },
 {
 id: 'progress_bar',
 shortLabel: '5. Pontsáv & Vizsga',
 badge: '5 / 9 • Jegyhatárok & Automatikus Vizsga mód',
 title: 'Következő jegyhatár és automatikus VIZSGA kártya',
 description:
 'Minden tantárgykártya mutatja, hány pont kell még a következő jegyhez, és automatikusan vizsgaállapotba lép, ha a ZH-kból nem lett megajánlott jegy.',
 steps: [
 'A kártyán mindig egyetlen, ténylegesen szükséges pontszám mutatja, hány pont kell még a megajánlott 2-eshez — ha ez megvan, automatikusan mutatja a 3-ashoz, 4-eshez, majd az 5-öshöz szükséges pontot.',
 'Ha egy sima kurzusban minden ZH pontszáma ki van töltve, de nem teljesült a ZH minimum vagy a megajánlott küszöb, a kártyán elszürkül a félévközi pontrész, és megjelenik egy kiemelt narancssárgás-barna VIZSGA rubrika a max (100 p) és elért pontszámmal.',
 'A Menü oldal → Megjelenés és nézet → Tárgykártyák nézete kapcsolóval bármikor válthatsz Egyszerű (kompakt) és Részletes nézet között.'
 ],
 tip: 'Az automatikusan megjelenő VIZSGA tétel pontosan úgy működik, mint egy vizsgakurzus: 59,5 ponttól ad jegyet, alatta pedig automatikusan bukottnak jelöli a tárgyat.'
 },
 {
 id: 'assessments_buckets',
 shortLabel: '6. ZH-k & Limit',
 badge: '6 / 9 • Biztonságos tételszerkesztés & Gyűjtők',
 title: 'Tételek szerkesztése, 10 p sapka és egyéni gyűjtők',
 description:
 'Bármelyik tantárgykártyára koppintva megnyílik a részletes adatlap, ahol rögzítheted a ZH-kat, pluszpontokat és egyéni feladatokat.',
 steps: [
 'Bármelyik felvett tétel (ZH, Pluszpont, Gyűjtő tétel vagy VIZSGA) pontszámát a sor végén található szerkesztés/törlés gombbal módosíthatod — a változtatások csak a Mentés gombra kattintva lépnek életbe, a törlés pedig kétlépcsős megerősítéssel védett.',
 'Új ZH hozzáadásakor a megnevezést üresen is hagyhatod: az app automatikusan tudja, hogy ez az 1. ZH, 2. ZH vagy 3. ZH.',
 'A Pluszpontok kategóriában automatikusan érvényesül a 10 pontos limit, az „+ Új gyűjtő létrehozása” gombbal pedig saját pontgyűjtőket vehetsz fel.'
 ],
 tip: 'Bármelyik párbeszédablakot bezárhatod az ablakon kívülre kattintva vagy az Esc billentyűvel, az Enterrel pedig azonnal menthetsz.'
 },
 {
 id: 'joker_simulator',
 shortLabel: '7. Gyűjtő & Stat.',
 badge: '7 / 9 • Liquid Glass kapszula, Joker ZH & ZH statisztika',
 title: 'Lebegő Gyűjtő kapszula, Joker ZH, Átlagszámoló és Statisztikák',
 description:
 'A féléves dashboard jobb alsó sarkában lebegő kapszula egyetlen érintésre nyitja meg a legfontosabb tervezőeszközöket, felül pedig részletes jelenlét és ZH statisztika segít.',
 steps: [
 'Lebegő Liquid Glass kapszula: megnyomásával előugrik a JOKER ZH, az Átlagszámoló és az Új tantárgy (+) gomb. Kijelölt Joker ZH esetén a gomb alján látszik, melyik tárgy melyik ZH-ja vár eredményre.',
 'JOKER ZH összefoglaló táblázat: automatikusan kiemeli a 3 legalacsonyabb pontszámú ZH-t, és megmutatja, hány pont javítás kell a megajánlott vagy következő jobb jegyhez.',
 'Lenyitható „Jelenlét és ZH statisztika” blokk a dashboard tetején: egy kattintással megnyílnak a Gyakorlatok, az Előadások és a tárgyankénti/ZH-nkénti részletes ZH statisztika táblázat kártyái.'
 ],
 tip: 'Az Átlagszámolóban 1–5-ös színes jegygombokkal élőben szimulálhatod a féléved súlyozott átlagát és korrigált kreditindexét!'
 },
 {
 id: 'failed_attendance_pwa',
 shortLabel: '8. Jelenlét',
 badge: '8 / 9 • Gyakorlati & Előadás jelenlét, „Megbuktam☹️”',
 title: 'Gyakorlati és előadás jelenlétek külön követése',
 description:
 'A tantárgy részletei ablak „Jelenlét” fülén külön-külön felületen adminisztrálhatod a gyakorlatokat és az előadásokat is.',
 steps: [
 'A „Jelenlét” fülön válthatsz a Gyakorlatok és az Előadások külön felülete között: minden alkalomnál rögzítheted a dátumot, és egy gombnyomással jelölheted a Jelenlétet vagy Hiányzást.',
 'Gyakorlatoknál a rendszer figyeli az aláíráshoz és megajánlott jegyhez szükséges minimumot, míg az előadásoknál nincs kötelező minimum (nem veszélyezteti az aláírást).',
 'Ha egy tárgyból nem sikerült a vizsga vagy az aláírás, nyomd meg az ablak alján a „Megbuktam☹️” gombot: a kártya halvány piros lesz, és nem rontja a súlyozott átlagodat.'
 ],
 tip: 'A dashboard tetején lévő lenyitható „Jelenlét és ZH statisztika” kártyákon a jelenlétek mellett a hiányzások és a még hátralévő alkalmak száma is azonnal látható.'
 },
 {
 id: 'menu_pwa',
 shortLabel: '9. Navigáció & Menü',
 badge: '9 / 9 • Alsó navigáció, Menü oldal & Mobil app',
 title: 'Alsó navigációs sáv, különálló Menü oldal és mobil parancsikon',
 description:
 'Az oldal alján lebegő Frosted Glass navigációs sávval egyetlen koppintással válthatsz a Főoldal, a Jelenlegi félév és a teljes képernyős Menü oldal között.',
 steps: [
 'Menü és beállítások oldal: itt kezelheted a Hallgatói profilodat (saját becenév, szakváltás), a Megjelenést (Világos/Sötét, Színes/Monokróm, Egyszerű/Részletes kártyák), a Tanulmányi beállításokat (Átsorolási küszöb, Képzési kreditek, Szimulátor mód) és az Eszközöket (App statisztika, Verziótörténet, GDPR).',
 'Felső Frosted Glass sáv: a Visszajelzés és a Faliújság (csengő) gomb minden nézetben közvetlenül elérhető a képernyő tetején.',
 'Telefonos parancsikon (PWA): iPhone-on (Safari) a Megosztás → „Főképernyőhöz adás”, Androidon (Chrome) pedig a Menü oldal „Letöltés parancsikonként” gombjával vagy a böngésző ⋮ menüjéből rakhatod ki a főképernyőre.'
 ],
 tip: 'Ha a Hallgatói profilban megadsz egy becenevet, a főoldal személyes köszönése és a felső sáv is ezen fog szólítani!'
 }
];

function readLocalCache(key, ttlMs) {
 try {
 const raw = localStorage.getItem(key);
 if (!raw) return null;
 const parsed = JSON.parse(raw);
 if (!parsed || typeof parsed.ts !== 'number' || !Array.isArray(parsed.data)) return null;
 if (Date.now() - parsed.ts > ttlMs) return null;
 return parsed.data;
 } catch {
 return null;
 }
}

function readLocalCacheAny(key, ttlMs) {
 try {
 const raw = localStorage.getItem(key);
 if (!raw) return null;
 const parsed = JSON.parse(raw);
 if (!parsed || typeof parsed.ts !== 'number' || !('data' in parsed)) return null;
 if (typeof ttlMs === 'number' && Date.now() - parsed.ts > ttlMs) return null;
 return parsed.data;
 } catch {
 return null;
 }
}

function writeLocalCache(key, data) {
 try {
 localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
 } catch {
 try {
 localStorage.removeItem(TEMPLATES_CACHE_KEY);
 localStorage.removeItem(RELEASES_CACHE_KEY);
 localStorage.removeItem(NOTICEBOARD_CACHE_KEY);
 localStorage.removeItem(STATS_CACHE_KEY);
 localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
 } catch {
 // ignore
 }
 }
}

function clearLocalCachesByPrefix(prefix = 'bge_cache_') {
 try {
 const keysToRemove = [];
 for (let i = 0; i < localStorage.length; i++) {
 const key = localStorage.key(i);
 if (key && key.startsWith(prefix)) {
 keysToRemove.push(key);
 }
 }
 keysToRemove.forEach((key) => {
 try {
 localStorage.removeItem(key);
 } catch {
 // ignore
 }
 });
 } catch {
 // ignore
 }
}

function toArraySafe(val) {
 if (Array.isArray(val)) return val;
 if (val && typeof val === 'object') return Object.values(val);
 return [];
}

function formatHu(val, fixedDecimals = null) {
 if (val === null || val === undefined || val === '' || isNaN(Number(val))) return '0';
 const num = Number(val);
 const str = fixedDecimals !== null ? num.toFixed(fixedDecimals) : String(num);
 return str.replace('.', ',');
}

function parseNeptunGradeNumber(rawGradeVal) {
 if (rawGradeVal === null || rawGradeVal === undefined) return null;
 const str = String(rawGradeVal).trim();
 if (!str) return null;

 const parenMatch = str.match(/\((\d)\)/);
 if (parenMatch) {
 const n = parseInt(parenMatch[1], 10);
 if (n >= 1 && n <= 5) return n;
 }

 const standaloneDigit = str.match(/\b([1-5])\b/);
 if (standaloneDigit) {
 const n = parseInt(standaloneDigit[1], 10);
 if (n >= 1 && n <= 5) return n;
 }

 const lower = str.toLowerCase();
 if (lower.includes('jeles') || lower.includes('kiváló') || lower.includes('excellent')) return 5;
 if (lower.includes('jó') || lower.includes('good')) return 4;
 if (lower.includes('közepes') || lower.includes('satisfactory')) return 3;
 if (lower.includes('elégséges') || lower.includes('pass')) return 2;
 if (lower.includes('elégtelen') || lower.includes('nem teljesít') || lower.includes('fail')) return 1;

 return null;
}

async function parseNeptunExcelWorkbook(arrayBuffer) {
 const XLSX = await getXlsxLib();
 const wb = XLSX.read(arrayBuffer, { type: 'array' });
 const firstSheetName = wb.SheetNames[0];
 if (!firstSheetName) return [];

 const sheet = wb.Sheets[firstSheetName];
 const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
 const parsedItems = [];

 rows.forEach((row) => {
 const entries = Object.entries(row);

 const findColValue = (patterns) => {
 for (const pat of patterns) {
 const found = entries.find(([key]) => pat.test(String(key).trim().toLowerCase()));
 if (found && found[1] !== '' && found[1] !== null && found[1] !== undefined) {
 return found[1];
 }
 }
 return '';
 };

 const rawName = String(
 findColValue([/^tárgynév$/i, /tárgynév/i, /tantárgy/i, /^név$/i, /subject/i])
 ).trim();

 if (!rawName || rawName.toLowerCase() === 'tárgynév') return;

 const rawCredits = findColValue([/^kredit$/i, /kredit/i, /credit/i]);
 const parsedCredits = parseFloat(String(rawCredits).replace(',', '.'));
 const credits = !isNaN(parsedCredits) && parsedCredits >= 0 ? parsedCredits : 0;

 const rawGradeText = findColValue([
 /teljesítés.*érdemjegy/i,
 /érdemjegy/i,
 /jegy/i,
 /eredmény/i,
 /grade/i
 ]);
 const numericGrade = parseNeptunGradeNumber(rawGradeText);

 const rawCourseType = String(
 findColValue([/felvétel\s*típusa/i, /típus/i, /jelleg/i])
 ).toLowerCase();
 const isElective =
 rawCourseType.includes('szabadon') ||
 rawCourseType.includes('választható') ||
 rawCourseType.includes('elective');

 parsedItems.push({
 name: rawName,
 credits,
 grade: numericGrade !== null ? numericGrade : 1,
 hasParsedGrade: numericGrade !== null,
 rawGradeText: String(rawGradeText || '').trim(),
 courseType: isElective ? 'elective' : 'mandatory'
 });
 });

 return parsedItems;
}

const HU_MONTH_MAP = {
 január: 1, januar: 1, jan: 1,
 február: 2, februar: 2, feb: 2,
 március: 3, marcius: 3, mar: 3, márc: 3, marc: 3,
 április: 4, aprilis: 4, apr: 4, ápr: 4,
 május: 5, majus: 5, maj: 5, máj: 5,
 június: 6, junius: 6, jun: 6, jún: 6,
 július: 7, julius: 7, jul: 7, júl: 7,
 augusztus: 8, aug: 8,
 szeptember: 9, szep: 9, szept: 9, sep: 9, sept: 9,
 október: 10, oktober: 10, okt: 10, oct: 10,
 november: 11, nov: 11,
 december: 12, dec: 12,
 january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
 july: 7, august: 8, september: 9, october: 10
};

function normalizeCourseNameForTimetable(str) {
 return String(str || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();
}

function stripParentheticalsForTimetable(str) {
 return normalizeCourseNameForTimetable(String(str || '').replace(/\([^)]*\)/g, ' '));
}

function parseNeptunTimetableStart(rawVal) {
 if (rawVal === null || rawVal === undefined || rawVal === '') return null;

 // Excel serial date number fallback
 if (typeof rawVal === 'number' && !isNaN(rawVal) && rawVal > 20000) {
  const utcDays = Math.floor(rawVal - 25569);
  const fracDay = rawVal - Math.floor(rawVal);
  const dt = new Date(utcDays * 86400 * 1000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const totalMinutes = Math.round(fracDay * 24 * 60);
  const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return {
   date: `${y}-${m}-${d}`,
   time: `${hh}:${mm}`,
   sortKey: `${y}-${m}-${d} ${hh}:${mm}`
  };
 }

 const str = String(rawVal).trim();
 if (!str) return null;

 // Pattern 1: "2026. szeptember 1. 8:20" or "2026. szept. 01. 08:20"
 const huMatch = str.match(
  /(\d{4})\.?\s*([a-zA-ZáéíóöőúüűÁÉÍÓÖŐÚÜŰ]+)\.?\s+(\d{1,2})\.?(?:\s+(\d{1,2})[:.](\d{2}))?/i
 );
 if (huMatch) {
  const year = huMatch[1];
  const monthWord = huMatch[2].toLowerCase().replace(/\.$/, '');
  const monthNum = HU_MONTH_MAP[monthWord];
  const dayNum = parseInt(huMatch[3], 10);
  if (monthNum && dayNum >= 1 && dayNum <= 31) {
   const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
   const timeStr = (huMatch[4] !== undefined && huMatch[5] !== undefined)
    ? `${String(parseInt(huMatch[4], 10)).padStart(2, '0')}:${String(parseInt(huMatch[5], 10)).padStart(2, '0')}`
    : '';
   return {
    date: dateStr,
    time: timeStr,
    sortKey: `${dateStr} ${timeStr || '00:00'}`
   };
  }
 }

 // Pattern 2: "2026.09.01. 8:20" or "2026-09-01 08:20" or "2026/09/01 8:20"
 const numMatch = str.match(
  /(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?(?:[T\s]+(\d{1,2})[:.](\d{2}))?/
 );
 if (numMatch) {
  const year = numMatch[1];
  const monthNum = parseInt(numMatch[2], 10);
  const dayNum = parseInt(numMatch[3], 10);
  if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
   const dateStr = `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
   const timeStr = (numMatch[4] !== undefined && numMatch[5] !== undefined)
    ? `${String(parseInt(numMatch[4], 10)).padStart(2, '0')}:${String(parseInt(numMatch[5], 10)).padStart(2, '0')}`
    : '';
   return {
    date: dateStr,
    time: timeStr,
    sortKey: `${dateStr} ${timeStr || '00:00'}`
   };
  }
 }

 return null;
}

function classifyTimetableCourseType(rawType) {
 const norm = normalizeCourseNameForTimetable(rawType);
 if (!norm) return 'practice';
 if (
  norm.includes('elmelet') ||
  norm.includes('eloadas') ||
  norm.includes('lecture') ||
  norm === 'ea'
 ) {
  return 'lecture';
 }
 if (
  norm.includes('gyakorlat') ||
  norm.includes('labor') ||
  norm.includes('szeminarium') ||
  norm.includes('practice') ||
  norm.includes('gyak')
 ) {
  return 'practice';
 }
 return 'practice';
}

function getSemesterDateRange(semesterCode) {
 const canonical = getCanonicalSemesterCode(semesterCode);
 const m = canonical.match(/^(20\d{2})\/(20\d{2})\/([12])$/);
 if (!m) return null;
 const startYear = Number(m[1]);
 const endYear = Number(m[2]);
 const term = Number(m[3]);
 if (term === 1) {
  return { minDate: `${startYear}-08-15`, maxDate: `${endYear}-01-31` };
 }
 return { minDate: `${endYear}-01-20`, maxDate: `${endYear}-07-15` };
}

async function parseNeptunTimetableWorkbook(arrayBuffer, targetSemesterCode = '') {
 const XLSX = await getXlsxLib();
 const wb = XLSX.read(arrayBuffer, { type: 'array' });
 const courseMap = new Map();
 let totalEvents = 0;
 const dateRange = getSemesterDateRange(targetSemesterCode);

 const sheetsToProcess = wb.SheetNames.slice(0, 2);

 sheetsToProcess.forEach((sheetName) => {
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return;
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (!Array.isArray(rows) || rows.length === 0) return;

  let headerRowIdx = -1;
  let colStart = -1;
  let colName = -1;
  let colType = -1;
  let colEventKind = -1;

  for (let r = 0; r < Math.min(rows.length, 30); r++) {
   const row = Array.isArray(rows[r]) ? rows[r] : [];
   const normCells = row.map(c => normalizeCourseNameForTimetable(c));
   const foundStart = normCells.findIndex(c =>
    c === 'kezdes' || c === 'kezdes idopontja' || c.includes('kezdes') || c === 'start' || c === 'start date'
   );
   const foundName = normCells.findIndex(c =>
    c === 'nev' || c === 'targy neve' || c === 'targynev' || c.includes('targy nev') || c === 'name' || c === 'subject'
   );
   if (foundStart !== -1 && foundName !== -1) {
    headerRowIdx = r;
    colStart = foundStart;
    colName = foundName;
    colType = normCells.findIndex(c =>
     c.includes('kurzus tipus') || c.includes('kurzustipus') || c === 'tipus' || c === 'type'
    );
    colEventKind = normCells.findIndex(c =>
     c.includes('esemeny tipus') || c.includes('esemenytipus') || c.includes('kategoria')
    );
    break;
   }
  }

  if (headerRowIdx === -1) return;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
   const row = Array.isArray(rows[r]) ? rows[r] : [];
   const rawStart = row[colStart];
   const rawName = String(row[colName] || '').trim();
   const rawType = colType !== -1 ? String(row[colType] || '').trim() : '';
   const rawEventKind = colEventKind !== -1 ? normalizeCourseNameForTimetable(row[colEventKind]) : '';

   if (!rawName) continue;

   if (
    rawEventKind.includes('vizsga') ||
    rawEventKind.includes('exam') ||
    rawEventKind.includes('szunet') ||
    rawEventKind.includes('holiday')
   ) {
    continue;
   }

   const parsedStart = parseNeptunTimetableStart(rawStart);
   if (!parsedStart) continue;

   if (dateRange && (parsedStart.date < dateRange.minDate || parsedStart.date > dateRange.maxDate)) {
    continue;
   }

   const cleanedDisplayName = rawName.replace(/\s*\([A-Z0-9_\-\/]{4,}\)\s*$/i, '').trim() || rawName;
   const normName = normalizeCourseNameForTimetable(cleanedDisplayName);
   if (!normName) continue;

   const kind = classifyTimetableCourseType(`${rawType} ${rawEventKind}`);
   if (!courseMap.has(normName)) {
    courseMap.set(normName, {
     name: cleanedDisplayName,
     normalizedName: normName,
     strippedName: stripParentheticalsForTimetable(cleanedDisplayName),
     practice: [],
     lecture: []
    });
   }

   const entry = courseMap.get(normName);
   const list = kind === 'lecture' ? entry.lecture : entry.practice;
   if (!list.some(it => it.date === parsedStart.date && it.time === parsedStart.time)) {
    list.push({
     date: parsedStart.date,
     time: parsedStart.time,
     sortKey: parsedStart.sortKey
    });
    totalEvents += 1;
   }
  }
 });

 const courses = Array.from(courseMap.values()).map(c => ({
  ...c,
  practice: [...c.practice].sort((a, b) => a.sortKey.localeCompare(b.sortKey)),
  lecture: [...c.lecture].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
 }));

 return { courses, totalEvents };
}

function matchTimetableToSemesterSubjects(parsedTimetable, semSubjects) {
 const courses = parsedTimetable?.courses || [];
 const matched = [];
 const unmatchedSubjects = [];
 const usedCourseKeys = new Set();

 (semSubjects || []).forEach((subj) => {
  if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return;
  const subjNorm = normalizeCourseNameForTimetable(subj.name);
  const subjStripped = stripParentheticalsForTimetable(subj.name);
  if (!subjNorm) return;

  let bestCourse = courses.find(c => !usedCourseKeys.has(c.normalizedName) && c.normalizedName === subjNorm);

  if (!bestCourse && subjStripped) {
   bestCourse = courses.find(c =>
    !usedCourseKeys.has(c.normalizedName) &&
    (c.strippedName === subjStripped || c.normalizedName === subjStripped)
   );
  }

  if (!bestCourse && subjStripped.length >= 5) {
   const subjTokens = subjStripped.split(' ').filter(t => t.length >= 3);
   bestCourse = courses.find(c => {
    if (usedCourseKeys.has(c.normalizedName) || !c.strippedName) return false;
    const cTokens = c.strippedName.split(' ').filter(t => t.length >= 3);
    if (subjTokens.length === 0 || cTokens.length === 0) return false;
    const common = subjTokens.filter(t => cTokens.includes(t));
    const minLen = Math.min(subjTokens.length, cTokens.length);
    return common.length >= minLen && Math.abs(subjTokens.length - cTokens.length) <= 1;
   });
  }

  if (bestCourse) {
   usedCourseKeys.add(bestCourse.normalizedName);
   matched.push({
    subjectId: subj.id,
    subjectName: subj.name,
    excelCourseName: bestCourse.name,
    excelNormalizedName: bestCourse.normalizedName,
    practice: bestCourse.practice,
    lecture: bestCourse.lecture,
    hasLectures: subj.hasLectures !== false
   });
  } else {
   unmatchedSubjects.push({
    subjectId: subj.id,
    subjectName: subj.name,
    hasLectures: subj.hasLectures !== false
   });
  }
 });

 const unmatchedExcelCourses = courses.filter(c => !usedCourseKeys.has(c.normalizedName));
 return { matched, unmatchedSubjects, unmatchedExcelCourses, allExcelCourses: courses };
}

function buildSemesterFromStartInput(yearInput, season) {
 const year = parseInt(yearInput, 10);
 if (isNaN(year) || year < 2000 || year > 2099) {
 return null;
 }
 if (season === 'tavasz') {
 return {
 code: `${year - 1}/${year}/2`,
 description: `${year - 1}/${year}-es tanév • 2. (tavaszi) szemeszter`
 };
 }
 return {
 code: `${year}/${year + 1}/1`,
 description: `${year}/${year + 1}-es tanév • 1. (őszi) szemeszter`
 };
}

function getCanonicalSemesterCode(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = Number(yearMatch[1]);
 let term = yearMatch[3] ? Number(yearMatch[3]) : null;
 if (!term) {
 if (/tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) term = 2;
 else term = 1;
 }
 return `${startYear}/${startYear + 1}/${term}`;
 }
 return str.replace(/\s*\(\d+\.\s*félév\)\s*/gi, '').trim();
}

function getSemesterLinearIndex(semName) {
 const canonical = getCanonicalSemesterCode(semName);
 const m = canonical.match(/^(20\d{2})\/20\d{2}\/([12])$/);
 if (!m) return null;
 return Number(m[1]) * 2 + (Number(m[2]) - 1);
}

function parseExplicitSemesterOrdinal(semName) {
 const m = String(semName || '').match(/\((\d+)\.\s*félév\)/i);
 if (m) return Number(m[1]);
 const m2 = String(semName || '').match(/^(\d+)\.\s*félév$/i);
 if (m2) return Number(m2[1]);
 return null;
}

function parseAcademicYearInfo(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = yearMatch[1];
 const endShort = yearMatch[2];
 const yearKey = `${startYear}/${endShort}`;
 let term = yearMatch[3] ? Number(yearMatch[3]) : null;
 if (!term) {
 if (/őszi|1\.\s*félév|3\.\s*félév|5\.\s*félév|7\.\s*félév/i.test(str)) term = 1;
 else if (/tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) term = 2;
 }
 return {
 yearKey,
 baseLabel: `${startYear}/${endShort}-es tanév`,
 explicitYearNum: null,
 term
 };
 }
 const semNumMatch = str.match(/(\d+)\.\s*félév/i);
 if (semNumMatch) {
 const semNum = Number(semNumMatch[1]);
 const acadIdx = Math.ceil(semNum / 2);
 return {
 yearKey: `tanev_${acadIdx}`,
 baseLabel: `${acadIdx}. tanév`,
 explicitYearNum: acadIdx,
 term: semNum % 2 === 1 ? 1 : 2
 };
 }
 return {
 yearKey: 'egyeb',
 baseLabel: 'Egyéb félévek',
 explicitYearNum: null,
 term: null
 };
}

function getCurrentSemesterCode() {
 const now = new Date();
 const y = now.getFullYear();
 const m = now.getMonth() + 1;
 if (m >= 8) return `${y}/${y + 1}/1`;
 if (m === 1) return `${y - 1}/${y}/1`;
 return `${y - 1}/${y}/2`;
}

function getCurrentSemesterMeta() {
 const code = getCurrentSemesterCode();
 const m = code.match(/^(20\d{2})\/(20\d{2})\/([12])$/);
 const startYear = m ? Number(m[1]) : new Date().getFullYear();
 const endYear = m ? Number(m[2]) : startYear + 1;
 const term = m ? Number(m[3]) : 1;
 return {
 code,
 startYear,
 endYear,
 term,
 seasonLabel: term === 1 ? 'Őszi félév' : 'Tavaszi félév',
 linearIndex: startYear * 2 + (term - 1)
 };
}

function buildPastSemestersList(currentOrdinal) {
 const ord = Math.max(1, Math.min(12, parseInt(currentOrdinal, 10) || 1));
 if (ord <= 1) return [];
 const currentMeta = getCurrentSemesterMeta();
 const list = [];

 for (let pastOrd = 1; pastOrd < ord; pastOrd++) {
 const stepsBack = ord - pastOrd;
 const lin = currentMeta.linearIndex - stepsBack;
 const startYear = Math.floor(lin / 2);
 const term = (lin % 2) + 1;
 const code = `${startYear}/${startYear + 1}/${term}`;
 list.push({
 ordinal: pastOrd,
 code,
 term,
 seasonLabel: term === 1 ? 'Őszi félév' : 'Tavaszi félév',
 fullLabel: `${code} (${pastOrd}. félév)`
 });
 }

 return list;
}

function isCurrentSemester(semName) {
 const currentCode = getCurrentSemesterCode();
 if (getCanonicalSemesterCode(semName) === currentCode) return true;
 const currentInfo = parseAcademicYearInfo(currentCode);
 const targetInfo = parseAcademicYearInfo(semName);
 return (
 currentInfo.yearKey !== 'egyeb' &&
 currentInfo.yearKey === targetInfo.yearKey &&
 currentInfo.term !== null &&
 currentInfo.term === targetInfo.term
 );
}

function extractSemesterEditInputs(semName) {
 const str = String(semName || '').trim();
 const yearMatch = str.match(/(20\d{2})\s*[\/\-]\s*(?:20)?(\d{2})(?:\s*[\/\-]\s*([12]))?/);
 if (yearMatch) {
 const startYear = Number(yearMatch[1]);
 let term = yearMatch[3] ? Number(yearMatch[3]) : 1;
 if (!yearMatch[3] && /tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str)) {
 term = 2;
 }
 if (term === 2) {
 return { startYear: String(startYear + 1), season: 'tavasz' };
 }
 return { startYear: String(startYear), season: 'osz' };
 }
 return { startYear: String(new Date().getFullYear()), season: 'osz' };
}

function getNextZhTitle(assessments = []) {
 const zhList = (assessments || []).filter(a => a.category === 'ZH');
 let maxNum = 0;
 zhList.forEach(zh => {
 const m = String(zh.title || '').trim().match(/^(\d+)\.\s*zh/i);
 if (m) {
 maxNum = Math.max(maxNum, Number(m[1]));
 }
 });
 return `${Math.max(zhList.length, maxNum) + 1}. ZH`;
}
function InstagramIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
 <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
 <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
 <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
 </svg>
 );
}

function FacebookIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
 <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
 </svg>
 );
}

function RevolutIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
 <path d="M17.5 6.8c0-2.6-2-4.3-5.1-4.3H5.5v19h3.9v-7.3h2.4l3.7 7.3h4.3l-4.2-7.9c2.3-.8 3.9-2.8 3.9-5.4v-1.4zm-3.9 1.3c0 1.4-1 2.3-2.6 2.3H9.4V5.8H11c1.6 0 2.6.9 2.6 2.3z" />
 </svg>
 );
}

function JokerIcon({ className = 'w-4 h-4' }) {
 return (
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
 <path d="M4 17h16l-1.5-8.5-4.5 3.5L12 5l-2 7-4.5-3.5L4 17z" />
 <circle cx="4" cy="7" r="1.5" />
 <circle cx="12" cy="3.5" r="1.5" />
 <circle cx="20" cy="7" r="1.5" />
 <line x1="4" y1="20" x2="20" y2="20" />
 </svg>
 );
}

function TutorialSlidePreview({ slideId, darkMode }) {
 const cardBg = darkMode ? 'bg-slate-900 border-slate-700/90' : 'bg-white border-slate-200';
 const subBg = darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200/80';
 const strong = darkMode ? 'text-white' : 'text-slate-900';
 const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

 if (slideId === 'degree_credits') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className={`p-3 rounded-xl border ${darkMode ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-emerald-50/80 border-emerald-300'}`}>
 <div className="flex items-center justify-between mb-1.5">
 <span className="text-xs font-extrabold text-emerald-500">Összes teljesített kredit</span>
 <span className={`text-sm font-extrabold ${strong}`}>60 / 210 (29%)</span>
 </div>
 <div className={`h-2.5 rounded-full ${darkMode ? 'bg-slate-800' : 'bg-emerald-100'}`}>
 <div className="h-full rounded-full bg-emerald-500 w-[29%]" />
 </div>
 </div>
 <div className="grid grid-cols-2 gap-2 text-center">
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className={`text-[10px] block ${muted}`}>Kötelező</span>
 <strong className={`text-xs font-extrabold ${strong}`}>54 / 198</strong>
 <div className={`h-1.5 rounded-full mt-1.5 ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}>
 <div className="h-full rounded-full bg-[#5c7896] w-[29%]" />
 </div>
 </div>
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className={`text-[10px] block ${muted}`}>Szab. választott</span>
 <strong className={`text-xs font-extrabold ${strong}`}>6 / 12</strong>
 <div className={`h-1.5 rounded-full mt-1.5 ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}>
 <div className="h-full rounded-full bg-[#5c7896] w-[50%]" />
 </div>
 </div>
 </div>
 </div>
 );
 }

 if (slideId === 'semesters_kki') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className="flex items-center justify-between">
 <div>
 <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-400 text-slate-950 mb-1">
 Neptun Excel import támogatás
 </span>
 <p className={`text-sm font-extrabold ${strong}`}>2026/2027/1 (3. félév)</p>
 </div>
 <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
 6 tárgy
 </span>
 </div>
 <div className="grid grid-cols-2 gap-2 text-center">
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className={`text-[10px] uppercase block ${muted}`}>Teljesített / felvett</span>
 <strong className={`text-sm font-extrabold ${strong}`}>30 / 30 kr.</strong>
 </div>
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className={`text-[10px] uppercase block ${muted}`}>Korrigált kreditindex</span>
 <strong className="text-sm font-extrabold text-emerald-500">3,64</strong>
 </div>
 </div>
 </div>
 );
 }

 if (slideId === 'threshold_avg') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-3 ${cardBg}`}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <p className={`text-xs font-extrabold ${strong}`}>2026/27-es tanév (2. tanév)</p>
 <p className={`text-[11px] ${muted}`}>Beállítható súlyozott átlaghatár: 3,00</p>
 </div>
 <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
 Ösztöndíjas szint (≥ 3,00)
 </span>
 </div>
 <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${subBg}`}>
 <div>
 <span className={`text-[10px] uppercase font-semibold block ${muted}`}>2 félév súlyozott átlaga</span>
 <span className={`text-2xl font-extrabold ${strong}`}>3,42</span>
 <span className="text-xs font-bold text-emerald-500 ml-1.5">(+0,42)</span>
 </div>
 <div className="w-full sm:w-40">
 <div className={`relative h-2.5 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}>
 <div className="h-full rounded-full bg-emerald-500 w-[68%]" />
 <div className={`absolute -top-1 -bottom-1 left-[60%] -translate-x-1/2 w-[3px] rounded-full ${darkMode ? 'bg-white' : 'bg-slate-900'}`} />
 </div>
 <div className="relative h-4 mt-1 text-[9px]">
 <span className={`absolute left-0 ${muted}`}>0,00</span>
 <span className={`absolute left-[60%] -translate-x-1/2 whitespace-nowrap font-bold ${strong}`}>3,00</span>
 <span className={`absolute right-0 ${muted}`}>5,00</span>
 </div>
 </div>
 </div>
 </div>
 );
 }

 if (slideId === 'templates') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className="flex items-center justify-between gap-2 border-b pb-2 border-slate-700/30">
 <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
 <ArrowUpDown className="w-3.5 h-3.5" /> Szakválasztó & Rendezés
 </span>
 <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-500">3 kr → 6 gyak. | 6 kr → 12 gyak.</span>
 </div>
 {[
 { name: '1. Alkalmazásépítés', cred: '6 kredit • 12 gyak. (6 / 9)', info: 'Rendezhető: A→Z, Z→A, Pontszám, Egyéni sorrend' },
 { name: '2. Üzleti informatika', cred: '3 kredit • 6 gyak. (3 / 4)', info: 'Minden BGE szak mintatanterve elérhető' }
 ].map((item, i) => (
 <div key={i} className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subBg}`}>
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <p className={`text-xs font-bold truncate ${strong}`}>{item.name}</p>
 <span className="text-[11px] font-semibold text-amber-500">{item.cred}</span>
 </div>
 <p className={`text-[10px] mt-0.5 ${muted}`}>{item.info}</p>
 </div>
 <GripVertical className={`w-4 h-4 shrink-0 ${muted}`} />
 </div>
 ))}
 </div>
 );
 }

 if (slideId === 'progress_bar') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-3 ${cardBg}`}>
 <div className={`p-3 rounded-xl border-2 space-y-1.5 ${
 darkMode ? 'bg-amber-950/45 border-amber-600/80' : 'bg-amber-100/85 border-amber-600/80'
 }`}>
 <div className="flex items-center justify-between gap-2">
 <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-700 text-white">
 VIZSGA
 </span>
 <span className={`text-xs font-extrabold ${strong}`}>Max: 100 p • Elért: 64 p</span>
 </div>
 <p className={`text-[11px] ${darkMode ? 'text-amber-200' : 'text-amber-950'}`}>
 A kártyán megjelenik a narancssárgás-barna VIZSGA rubrika, alatta pedig elszürkül a félévközi pontrész.
 </p>
 </div>

 <div className={`p-2.5 rounded-xl border opacity-45 grayscale flex items-center justify-between text-xs ${subBg}`}>
 <span className={muted}>ZH pontok & Plusz + Egyéb (elszürkítve)</span>
 <span className={muted}>42 / 100</span>
 </div>
 </div>
 );
 }

 if (slideId === 'assessments_buckets') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className="flex flex-wrap items-center justify-between gap-1.5">
 <span className={`text-xs font-bold ${strong}`}>Szerkesztés kizárólag ceruza ikonnal</span>
 <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/30">
 Mentés gombbal rögzít
 </span>
 </div>
 <div className={`p-2.5 rounded-xl border flex items-center justify-between ${subBg}`}>
 <div>
 <span className={`text-xs font-bold ${strong}`}>1. ZH</span>
 <span className={`text-[10px] block ${muted}`}>Módosításhoz kattints a ceruza ikonra</span>
 </div>
 <div className="flex items-center gap-2">
 <span className={`px-2.5 py-0.5 rounded border text-xs font-bold ${cardBg} ${strong}`}>24 / 30 p</span>
 <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-500">
 <Pencil className="w-3.5 h-3.5" />
 </span>
 </div>
 </div>
 <div className={`p-2.5 rounded-xl border flex items-center justify-between ${subBg}`}>
 <span className={`text-xs font-bold ${strong}`}>2. ZH</span>
 <div className="flex items-center gap-2">
 <span className={`px-2.5 py-0.5 rounded border text-xs font-bold ${cardBg} ${strong}`}>26,5 / 30 p</span>
 <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-500">
 <Pencil className="w-3.5 h-3.5" />
 </span>
 </div>
 </div>
 </div>
 );
 }

 if (slideId === 'joker_simulator') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-3 ${cardBg}`}>
 <div className="flex flex-wrap items-center gap-2">
 <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400 text-slate-950 inline-flex items-center gap-1.5 shadow-md">
 <Plus className="w-3.5 h-3.5" /> Új tantárgy
 </span>
 <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500 text-slate-950 inline-flex items-center gap-1.5 shadow-md">
 <Calculator className="w-3.5 h-3.5" /> Átlagszámoló
 </span>
 <span className="px-3 py-1 rounded-full text-xs font-bold bg-violet-600 text-white inline-flex items-center gap-1.5 shadow-md">
 <JokerIcon className="w-3.5 h-3.5" /> JOKER ZH
 </span>
 </div>
 <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
 <div className={`p-2 rounded-xl border ${subBg}`}>
 <span className="text-[9px] sm:text-[10px] font-bold text-amber-500 uppercase block">Gyakorlatok</span>
 <strong className={`text-[11px] sm:text-xs font-extrabold ${strong}`}>83% (25/30)</strong>
 </div>
 <div className={`p-2 rounded-xl border ${subBg}`}>
 <span className="text-[9px] sm:text-[10px] font-bold text-sky-500 uppercase block">Előadások</span>
 <strong className={`text-[11px] sm:text-xs font-extrabold ${strong}`}>70% (21/30)</strong>
 </div>
 <div className={`p-2 rounded-xl border ${subBg}`}>
 <span className="text-[9px] sm:text-[10px] font-bold text-emerald-500 uppercase block">ZH arány</span>
 <strong className={`text-[11px] sm:text-xs font-extrabold ${strong}`}>78,5%</strong>
 </div>
 </div>
 </div>
 );
 }

 if (slideId === 'failed_attendance_pwa') {
 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className="grid grid-cols-2 gap-1.5">
 <div className="py-1.5 px-2.5 rounded-lg text-xs font-extrabold bg-amber-400 text-slate-950 text-center">
 Gyakorlatok (9 / 12)
 </div>
 <div className="py-1.5 px-2.5 rounded-lg text-xs font-extrabold bg-sky-500/20 text-sky-400 border border-sky-500/40 text-center">
 Előadások (10 / 12)
 </div>
 </div>
 <div className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${subBg}`}>
 <div>
 <span className={`text-xs font-bold ${strong}`}>Előadás jelenlét</span>
 <span className={`text-[11px] ml-2 text-sky-500 font-semibold`}>Nincs kötelező minimum</span>
 </div>
 <div className="flex items-center gap-1.5">
 <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-emerald-500 text-white">
 <Check className="w-3 h-3" /> Jelen
 </span>
 <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-rose-500 text-white">
 <X className="w-3 h-3" /> Hiányzás
 </span>
 </div>
 </div>
 </div>
 );
 }

 return (
 <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-md space-y-2.5 ${cardBg}`}>
 <div className="grid grid-cols-2 gap-2">
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className="text-[10px] font-bold text-amber-500 uppercase block">Hallgatói profil</span>
 <strong className={`text-xs font-extrabold block truncate ${strong}`}>Becenév & Szak</strong>
 </div>
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className="text-[10px] font-bold text-emerald-500 uppercase block">Beállítások</span>
 <strong className={`text-xs font-extrabold block truncate ${strong}`}>Téma • Nézet • App mód</strong>
 </div>
 </div>
 <div className={`rounded-full border p-1 grid grid-cols-3 gap-1 text-center text-[10px] sm:text-[11px] font-extrabold ${
 darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-100 border-slate-200'
 }`}>
 <span className={`py-1.5 rounded-full inline-flex items-center justify-center gap-1 ${muted}`}>
 <Home className="w-3 h-3" /> Főoldal
 </span>
 <span className={`py-1.5 rounded-full inline-flex items-center justify-center gap-1 ${muted}`}>
 <Calendar className="w-3 h-3" /> Félév
 </span>
 <span className="py-1.5 rounded-full bg-amber-400 text-slate-950 inline-flex items-center justify-center gap-1 shadow-xs">
 <Menu className="w-3 h-3" /> Menü
 </span>
 </div>
 </div>
 );
}

function detectInAppBrowser() {
 if (typeof navigator === 'undefined') return null;
 const ua = navigator.userAgent || navigator.vendor || window.opera || '';
 if (/Instagram/i.test(ua)) return 'Instagram';
 if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return 'Messenger / Facebook';
 if (/TikTok|BytedanceWebview|Musical_ly/i.test(ua)) return 'TikTok';
 if (/Snapchat/i.test(ua)) return 'Snapchat';
 if (/;\s*wv\)/i.test(ua)) return 'alkalmazáson belüli';
 return null;
}

function detectMobilePlatform() {
 if (typeof navigator === 'undefined') return { isMobile: false, isIOS: false, isAndroid: false };
 const ua = navigator.userAgent || navigator.vendor || window.opera || '';
 const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
 const isAndroid = /Android/i.test(ua);
 const isMobile = isIOS || isAndroid || /webOS|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
 return { isMobile, isIOS, isAndroid };
}

function checkIsInstalledPwa() {
 if (typeof window === 'undefined') return false;
 const isStandaloneMedia = window.matchMedia && (
 window.matchMedia('(display-mode: standalone)').matches ||
 window.matchMedia('(display-mode: fullscreen)').matches ||
 window.matchMedia('(display-mode: minimal-ui)').matches
 );
 const isNavigatorStandalone = window.navigator && window.navigator.standalone === true;
 const isMarkedInstalled = (() => {
 try {
 return localStorage.getItem('bge_pwa_installed') === 'true';
 } catch {
 return false;
 }
 })();
 return Boolean(isStandaloneMedia || isNavigatorStandalone || isMarkedInstalled);
}

function createDefaultSessions(count, existing = []) {
 const n = Math.max(0, Number(count) || 0);
 return Array.from({ length: n }, (_, idx) => {
 if (existing[idx]) {
 return { ...existing[idx], index: idx + 1, time: existing[idx].time || '' };
 }
 return {
 id: `att_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
 index: idx + 1,
 date: '',
 time: '',
 status: null
 };
 });
}

function calcMinAttendanceFromPct(totalClasses, pct) {
 const total = Math.max(0, Number(totalClasses) || 0);
 if (total === 0 || pct === '' || pct === null || pct === undefined) return 0;
 const p = Math.min(100, Math.max(0, Number(pct)));
 if (isNaN(p)) return 0;
 return Math.round((total * p) / 100);
}

function deriveAttendancePct(minCount, totalClasses) {
 const total = Math.max(0, Number(totalClasses) || 0);
 if (total <= 0 || minCount === '' || minCount === null || minCount === undefined) return '';
 const count = Number(minCount);
 if (isNaN(count)) return '';
 return Math.min(100, Math.max(0, Math.round((count / total) * 100)));
}

function getGradeFromScore(score) {
 if (score >= 89.5) return 5;
 if (score >= 79.5) return 4;
 if (score >= 69.5) return 3;
 if (score >= 59.5) return 2;
 return 2;
}

function getNextOfferedGradeMilestone(currentScore, baseOfferedMin = 60) {
 const min2 = Math.max(0, Number(baseOfferedMin) || 60);
 const steps = [
 { grade: 2, threshold: min2 },
 { grade: 3, threshold: Math.max(min2, 69.5) },
 { grade: 4, threshold: Math.max(min2, 79.5) },
 { grade: 5, threshold: Math.max(min2, 89.5) }
 ];

 for (const step of steps) {
 if (currentScore < step.threshold) {
 return {
 targetGrade: step.grade,
 threshold: step.threshold,
 needed: Math.max(0, +(step.threshold - currentScore).toFixed(2)),
 allMaxed: false
 };
 }
 }

 return {
 targetGrade: 5,
 threshold: steps[3].threshold,
 needed: 0,
 allMaxed: true
 };
}

function formatPct(achieved, max) {
 if (!max || Number(max) <= 0 || achieved === null || achieved === undefined || achieved === '' || isNaN(achieved)) {
 return null;
 }
 return Number(((Number(achieved) / Number(max)) * 100).toFixed(1));
}

function evaluateCappedItems(items, cap, getEffectiveScore) {
 const hasCap = cap !== null && cap !== undefined && cap !== '' && Number(cap) > 0;
 const numericCap = hasCap ? Number(cap) : Infinity;
 let runningCounted = 0;
 let rawElert = 0;
 let rawMax = 0;

 const processed = items.map(item => {
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(eff);
 const rawPts = hasScore ? Math.max(0, Number(eff)) : 0;
 const itemMax = (item.max !== null && item.max !== undefined && item.max !== '') ? (Number(item.max) || 0) : 0;

 rawElert += rawPts;
 rawMax += itemMax;

 const remaining = Math.max(0, +(numericCap - runningCounted).toFixed(4));
 let isExceedingCap = false;
 let isPartialCap = false;
 let countedPts = 0;

 if (hasCap && remaining <= 0) {
 isExceedingCap = true;
 countedPts = 0;
 } else if (hasCap && hasScore && rawPts > remaining) {
 isPartialCap = true;
 countedPts = remaining;
 runningCounted = numericCap;
 } else {
 countedPts = rawPts;
 runningCounted = +(runningCounted + rawPts).toFixed(4);
 }

 return {
 item,
 capMeta: hasCap
 ? {
 cap: numericCap,
 isExceedingCap,
 isPartialCap,
 countedPts: +countedPts.toFixed(2)
 }
 : null
 };
 });

 return {
 processed,
 countedElert: +runningCounted.toFixed(2),
 rawElert: +rawElert.toFixed(2),
 effectiveMax: hasCap ? numericCap : +rawMax.toFixed(2)
 };
}

function normalizeTemplateMatchKey(str) {
 return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasUserEnteredAssessmentData(a) {
 if (!a) return false;
 const hasAchieved = a.achieved !== null && a.achieved !== undefined && a.achieved !== '' && !isNaN(Number(a.achieved));
 const hasBonus = a.bonusPoints !== null && a.bonusPoints !== undefined && a.bonusPoints !== '' && !isNaN(Number(a.bonusPoints));
 return hasAchieved || hasBonus || Boolean(a.isJokerRewritten);
}

function sortCollectorItems(items, collectorConfig, getEffectiveScore) {
 const list = [...(items || [])];
 const mode = collectorConfig?.mode || 'custom';

 const getItemScoreForSort = (item) => {
 const eff = getEffectiveScore(item);
 const hasScore = eff !== null && eff !== undefined && eff !== '' && !isNaN(Number(eff));
 if (!hasScore) return null;
 const base = Number(eff);
 const bonus = (item.category === 'ZH' && item.bonusPoints !== null && item.bonusPoints !== undefined && item.bonusPoints !== '' && !isNaN(Number(item.bonusPoints)))
 ? Number(item.bonusPoints)
 : 0;
 return +(base + bonus).toFixed(4);
 };

 if (mode === 'az') {
 list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true }));
 } else if (mode === 'za') {
 list.sort((a, b) => (b.title || '').localeCompare(a.title || '', 'hu', { numeric: true }));
 } else if (mode === 'points_desc') {
 list.sort((a, b) => {
 const sa = getItemScoreForSort(a);
 const sb = getItemScoreForSort(b);
 if (sa === null && sb === null) return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 if (sa === null) return 1;
 if (sb === null) return -1;
 if (sb !== sa) return sb - sa;
 return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 });
 } else if (mode === 'points_asc') {
 list.sort((a, b) => {
 const sa = getItemScoreForSort(a);
 const sb = getItemScoreForSort(b);
 if (sa === null && sb === null) return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 if (sa === null) return 1;
 if (sb === null) return -1;
 if (sa !== sb) return sa - sb;
 return (a.title || '').localeCompare(b.title || '', 'hu', { numeric: true });
 });
 } else if (mode === 'custom') {
 const customOrder = Array.isArray(collectorConfig?.customOrder) ? collectorConfig.customOrder : [];
 if (customOrder.length > 0) {
 const idxMap = new Map(customOrder.map((id, idx) => [id, idx]));
 list.sort((a, b) => {
 const ia = idxMap.has(a.id) ? idxMap.get(a.id) : Number.MAX_SAFE_INTEGER;
 const ib = idxMap.has(b.id) ? idxMap.get(b.id) : Number.MAX_SAFE_INTEGER;
 if (ia !== ib) return ia - ib;
 return 0;
 });
 }
 }

 return list;
}

function mergeSubjectWithTemplate(subj, tpl, tplUpdatedMs) {
 const now = Date.now();
 const rand = () => Math.random().toString(36).slice(2, 6);

 const existingBuckets = toArraySafe(subj.customBuckets);
 const existingAssessments = toArraySafe(subj.assessments);
 const tplBuckets = toArraySafe(tpl.customBuckets);
 const tplAssessments = toArraySafe(tpl.assessments);

 const bucketIdMap = {};
 const matchedExistingBucketIds = new Set();
 const mergedBuckets = [];

 tplBuckets.forEach((tb, idx) => {
 let match = existingBuckets.find(eb => !matchedExistingBucketIds.has(eb.id) && eb.templateBucketId && eb.templateBucketId === tb.id);
 if (!match) {
 const tbKey = normalizeTemplateMatchKey(tb.title);
 match = existingBuckets.find(eb => !matchedExistingBucketIds.has(eb.id) && normalizeTemplateMatchKey(eb.title) === tbKey);
 }
 if (match) {
 matchedExistingBucketIds.add(match.id);
 bucketIdMap[tb.id] = match.id;
 mergedBuckets.push({
 ...match,
 id: match.id,
 templateBucketId: tb.id,
 title: tb.title,
 maxPoints: tb.maxPoints ?? null
 });
 } else {
 const newBId = `bucket_${now}_${idx}_${rand()}`;
 bucketIdMap[tb.id] = newBId;
 mergedBuckets.push({
 id: newBId,
 templateBucketId: tb.id,
 title: tb.title,
 maxPoints: tb.maxPoints ?? null
 });
 }
 });

 existingBuckets.forEach(eb => {
 if (matchedExistingBucketIds.has(eb.id)) return;
 const bucketItems = existingAssessments.filter(a => a.category === 'Egyeb' && a.bucketId === eb.id);
 const hasFilledData = bucketItems.some(hasUserEnteredAssessmentData);
 if (!eb.templateBucketId || hasFilledData) {
 mergedBuckets.push(eb);
 }
 });

 const keptBucketIds = new Set(mergedBuckets.map(b => b.id));

 const matchedExistingAssessmentIds = new Set();
 const mergedAssessments = [];

 tplAssessments.filter(ta => ta && ta.category !== 'Pluszpont').forEach((ta, idx) => {
 const mappedBucketId = ta.category === 'Egyeb'
 ? (ta.bucketId && bucketIdMap[ta.bucketId] ? bucketIdMap[ta.bucketId] : null)
 : undefined;

 let match = existingAssessments.find(
 ea => !matchedExistingAssessmentIds.has(ea.id) && ea.templateItemId && ea.templateItemId === ta.id
 );
 if (!match) {
 const taTitleKey = normalizeTemplateMatchKey(ta.title);
 match = existingAssessments.find(ea => {
 if (matchedExistingAssessmentIds.has(ea.id)) return false;
 if (ea.category !== ta.category) return false;
 if (ta.category === 'Egyeb' && (ea.bucketId || null) !== (mappedBucketId || null)) return false;
 return normalizeTemplateMatchKey(ea.title) === taTitleKey;
 });
 }

 const tplHasMax = ta.max !== undefined && ta.max !== null && ta.max !== '' && !isNaN(Number(ta.max));

 if (match) {
 matchedExistingAssessmentIds.add(match.id);
 const mergedItem = {
 ...match,
 id: match.id,
 templateItemId: ta.id,
 category: ta.category,
 title: ta.title,
 date: (match.date && String(match.date).trim() !== '') ? match.date : '',
 time: (match.time && String(match.time).trim() !== '') ? match.time : '',
 max: tplHasMax ? Number(ta.max) : (match.max ?? null),
 achieved: match.achieved !== undefined ? match.achieved : null
 };
 if (ta.category === 'ZH') {
 mergedItem.bonusPoints = match.bonusPoints !== undefined ? match.bonusPoints : null;
 }
 if (ta.category === 'Egyeb') {
 mergedItem.bucketId = mappedBucketId ?? null;
 }
 mergedAssessments.push(mergedItem);
 } else {
 const newItem = {
 id: `item_${now}_${idx}_${rand()}`,
 templateItemId: ta.id,
 category: ta.category,
 title: ta.title,
 date: '',
 time: '',
 max: tplHasMax ? Number(ta.max) : null,
 achieved: null
 };
 if (ta.category === 'ZH') {
 newItem.bonusPoints = null;
 }
 if (ta.category === 'Egyeb') {
 newItem.bucketId = mappedBucketId ?? null;
 }
 mergedAssessments.push(newItem);
 }
 });

 existingAssessments.forEach(ea => {
 if (matchedExistingAssessmentIds.has(ea.id)) return;
 if (hasUserEnteredAssessmentData(ea) || !ea.templateItemId) {
 const preserved = { ...ea };
 if (preserved.category === 'Egyeb' && preserved.bucketId && !keptBucketIds.has(preserved.bucketId)) {
 preserved.bucketId = null;
 }
 mergedAssessments.push(preserved);
 }
 });

 const isExam = (tpl.courseKind || 'regular') === 'exam';
 const existingSessions = toArraySafe(subj.attendanceSessions);
 let lastFilledPracIdx = -1;
 existingSessions.forEach((s, idx) => {
 if (s && ((s.status !== null && s.status !== undefined) || (s.date && String(s.date).trim() !== ''))) {
 lastFilledPracIdx = idx;
 }
 });
 const tplTotalClasses = isExam ? 0 : Math.max(0, Number(tpl.totalClasses) || 0);
 const finalTotalClasses = isExam ? 0 : Math.max(tplTotalClasses, lastFilledPracIdx + 1);
 const mergedSessions = isExam
 ? []
 : Array.from({ length: finalTotalClasses }, (_, idx) => {
 const ex = existingSessions[idx];
 return {
 id: ex?.id || `att_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: (ex?.date && String(ex.date).trim() !== '') ? ex.date : '',
 time: (ex?.time && String(ex.time).trim() !== '') ? ex.time : '',
 status: ex?.status ?? null
 };
 });

 const existingLecSessions = toArraySafe(subj.lectureAttendanceSessions);
 let lastFilledLecIdx = -1;
 existingLecSessions.forEach((s, idx) => {
 if (s && ((s.status !== null && s.status !== undefined) || (s.date && String(s.date).trim() !== ''))) {
 lastFilledLecIdx = idx;
 }
 });
 const hasLectures = !isExam && (tpl.hasLectures !== false || lastFilledLecIdx >= 0);
 const finalTotalLectures = hasLectures ? Math.max(finalTotalClasses, lastFilledLecIdx + 1) : 0;
 const mergedLectureSessions = hasLectures
 ? Array.from({ length: finalTotalLectures }, (_, idx) => {
 const ex = existingLecSessions[idx];
 return {
 id: ex?.id || `lec_${idx + 1}_${now}_${rand()}`,
 index: idx + 1,
 date: (ex?.date && String(ex.date).trim() !== '') ? ex.date : '',
 time: (ex?.time && String(ex.time).trim() !== '') ? ex.time : '',
 status: ex?.status ?? null
 };
 })
 : [];

 return {
 ...subj,
 templateId: tpl.id,
 templateSyncedAtMs: tplUpdatedMs,
 courseKind: tpl.courseKind || 'regular',
 name: tpl.name,
 credits: Number(tpl.credits) || 0,
 alairasMin: isExam ? 0 : (Number(tpl.alairasMin) || 0),
 megajanlottMin: isExam
 ? 59.5
 : (tpl.megajanlottMin !== undefined && tpl.megajanlottMin !== null && tpl.megajanlottMin !== ''
 ? Number(tpl.megajanlottMin)
 : 60),
 megajanlottMinZH: isExam ? 0 : (Number(tpl.megajanlottMinZH) || 0),
 totalClasses: finalTotalClasses,
 minAttendanceAlairas: isExam
 ? 0
 : (tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? calcMinAttendanceFromPct(finalTotalClasses, tpl.minAttendanceAlairasPct)
 : (Number(tpl.minAttendanceAlairas) || 0)),
 minAttendanceAlairasPct: isExam
 ? 0
 : (tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
 ? Number(tpl.minAttendanceAlairasPct)
 : (deriveAttendancePct(tpl.minAttendanceAlairas, finalTotalClasses) || 0)),
 minAttendanceMegajanlott: isExam
 ? 0
 : (tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? calcMinAttendanceFromPct(finalTotalClasses, tpl.minAttendanceMegajanlottPct)
 : (Number(tpl.minAttendanceMegajanlott) || 0)),
 minAttendanceMegajanlottPct: isExam
 ? 0
 : (tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
 ? Number(tpl.minAttendanceMegajanlottPct)
 : (deriveAttendancePct(tpl.minAttendanceMegajanlott, finalTotalClasses) || 0)),
 attendanceSessions: mergedSessions,
 hasLectures,
 totalLectures: finalTotalLectures,
 lectureAttendanceSessions: mergedLectureSessions,
 customBuckets: mergedBuckets,
 assessments: mergedAssessments
 };
}

function getTodayFormattedHu() {
 const now = new Date();
 const y = now.getFullYear();
 const m = String(now.getMonth() + 1).padStart(2, '0');
 const d = String(now.getDate()).padStart(2, '0');
 return `${y}. ${m}. ${d}.`;
}

function getCurrentTimeHHMM() {
 const now = new Date();
 const hh = String(now.getHours()).padStart(2, '0');
 const mm = String(now.getMinutes()).padStart(2, '0');
 return `${hh}:${mm}`;
}

function getReleaseTime(rel) {
 if (!rel) return '';
 if (rel.time && String(rel.time).trim()) {
  return String(rel.time).trim();
 }
 if (rel.createdAt) {
  const dt = new Date(rel.createdAt);
  if (!isNaN(dt.getTime())) {
   const hh = String(dt.getHours()).padStart(2, '0');
   const mm = String(dt.getMinutes()).padStart(2, '0');
   return `${hh}:${mm}`;
  }
 }
 return '';
}

function formatReleaseDateTime(rel) {
 if (!rel) return '';
 const datePart = rel.date || '';
 const timePart = getReleaseTime(rel);
 return timePart ? `${datePart} • ${timePart}` : datePart;
}

function getTodayIsoLocal() {
 const now = new Date();
 const y = now.getFullYear();
 const m = String(now.getMonth() + 1).padStart(2, '0');
 const d = String(now.getDate()).padStart(2, '0');
 return `${y}-${m}-${d}`;
}

function getTodayWeekdayHu() {
 const days = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];
 return days[new Date().getDay()] || '';
}

function normalizeDateToIso(rawDate) {
 if (!rawDate) return '';
 const str = String(rawDate).trim();
 if (!str) return '';
 if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
 const m = str.match(/^(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (m) {
  return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
 }
 return '';
}

function parseKeyboardAttendanceDate(rawInput) {
 const str = String(rawInput || '').trim();
 if (!str) return '';

 const buildValidIso = (yearNum, monthNum, dayNum) => {
  if (yearNum < 2000 || yearNum > 2099) return null;
  if (monthNum < 1 || monthNum > 12) return null;
  if (dayNum < 1 || dayNum > 31) return null;
  const dt = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  if (
   dt.getUTCFullYear() !== yearNum ||
   dt.getUTCMonth() + 1 !== monthNum ||
   dt.getUTCDate() !== dayNum
  ) {
   return null;
  }
  return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
 };

 // Compact 8 digits: 20260901
 const compact8 = str.match(/^(\d{4})(\d{2})(\d{2})$/);
 if (compact8) {
  return buildValidIso(Number(compact8[1]), Number(compact8[2]), Number(compact8[3]));
 }

 // Full date with separators: 2026-09-01, 2026.09.01., 2026. 09. 01., 2026/9/1
 const fullSep = str.match(/^(\d{4})[.\-/\s]+(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (fullSep) {
  return buildValidIso(Number(fullSep[1]), Number(fullSep[2]), Number(fullSep[3]));
 }

 // Short month+day without year: 09.01, 9.1., 09-01, 09/01 -> defaults to current year
 const shortSep = str.match(/^(\d{1,2})[.\-/\s]+(\d{1,2})\.?$/);
 if (shortSep) {
  return buildValidIso(new Date().getFullYear(), Number(shortSep[1]), Number(shortSep[2]));
 }

 // Compact 4 digits: 0901 -> defaults to current year
 const compact4 = str.match(/^(\d{2})(\d{2})$/);
 if (compact4) {
  return buildValidIso(new Date().getFullYear(), Number(compact4[1]), Number(compact4[2]));
 }

 return null;
}

function parseKeyboardAttendanceTime(rawInput) {
 const str = String(rawInput || '').trim();
 if (!str) return '';

 const buildValidHHMM = (hh, mm) => {
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
 };

 // Separated: 8:20, 08:20, 8.20, 08-20, 8 20
 const sepMatch = str.match(/^(\d{1,2})[:.\-\s]+(\d{1,2})$/);
 if (sepMatch) {
  return buildValidHHMM(Number(sepMatch[1]), Number(sepMatch[2]));
 }

 // Digits only: "8" -> 08:00, "14" -> 14:00, "820" -> 08:20, "0820" -> 08:20, "1430" -> 14:30
 if (/^\d{1,4}$/.test(str)) {
  if (str.length <= 2) {
   return buildValidHHMM(Number(str), 0);
  }
  if (str.length === 3) {
   return buildValidHHMM(Number(str.slice(0, 1)), Number(str.slice(1)));
  }
  return buildValidHHMM(Number(str.slice(0, 2)), Number(str.slice(2)));
 }

 return null;
}

function AttendanceDateInput({ value, onCommit, darkMode, inputStyle }) {
 const [draft, setDraft] = useState(value || '');
 const [isFocused, setIsFocused] = useState(false);
 const [hasError, setHasError] = useState(false);
 const nativePickerRef = useRef(null);

 useEffect(() => {
  if (!isFocused) {
   setDraft(value || '');
   setHasError(false);
  }
 }, [value, isFocused]);

 const commitDraft = (rawText) => {
  const trimmed = String(rawText ?? draft).trim();
  if (!trimmed) {
   setHasError(false);
   setDraft('');
   if ((value || '') !== '') {
    onCommit('');
   }
   return;
  }
  const parsedIso = parseKeyboardAttendanceDate(trimmed);
  if (!parsedIso) {
   setHasError(true);
   return;
  }
  setHasError(false);
  setDraft(parsedIso);
  if (parsedIso !== (value || '')) {
   onCommit(parsedIso);
  }
 };

 const openNativePicker = () => {
  const el = nativePickerRef.current;
  if (!el) return;
  try {
   if (typeof el.showPicker === 'function') {
    el.showPicker();
   } else {
    el.focus();
    el.click();
   }
  } catch {
   el.focus();
   el.click();
  }
 };

 return (
  <div className="relative inline-flex items-center">
   <input
    type="text"
    inputMode="numeric"
    autoComplete="off"
    spellCheck={false}
    value={draft}
    placeholder="ÉÉÉÉ-HH-NN"
    title="Dátum beírása billentyűzettel (pl. 2026-09-01, 2026.09.01, 09.01) vagy naptár ikon"
    onFocus={() => setIsFocused(true)}
    onChange={(e) => {
     setDraft(e.target.value);
     if (hasError) setHasError(false);
    }}
    onBlur={() => {
     setIsFocused(false);
     commitDraft(draft);
    }}
    onKeyDown={(e) => {
     if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commitDraft(draft);
      e.currentTarget.blur();
     } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setDraft(value || '');
      setHasError(false);
      e.currentTarget.blur();
     }
    }}
    className={`w-[126px] sm:w-[116px] border rounded-lg pl-2.5 pr-7 py-2 sm:py-1.5 text-sm sm:text-xs font-mono focus:outline-none transition ${inputStyle} ${
     hasError ? '!border-rose-500 ring-2 ring-rose-500/25' : ''
    }`}
   />
   <input
    ref={nativePickerRef}
    type="date"
    tabIndex={-1}
    aria-hidden="true"
    value={/^\d{4}-\d{2}-\d{2}$/.test(draft) ? draft : (value || '')}
    onChange={(e) => {
     const nextVal = e.target.value || '';
     setDraft(nextVal);
     setHasError(false);
     if (nextVal !== (value || '')) {
      onCommit(nextVal);
     }
    }}
    className="sr-only pointer-events-none"
   />
   <button
    type="button"
    data-no-glass="true"
    tabIndex={-1}
    onClick={openNativePicker}
    title="Naptár megnyitása"
    aria-label="Naptár megnyitása"
    className={`absolute right-1.5 p-1 rounded transition cursor-pointer ${
     darkMode ? 'text-slate-400 hover:text-amber-300' : 'text-slate-500 hover:text-amber-600'
    }`}
   >
    <Calendar className="w-3.5 h-3.5" />
   </button>
  </div>
 );
}

function AttendanceTimeInput({ value, onCommit, darkMode, inputStyle }) {
 const [draft, setDraft] = useState(value || '');
 const [isFocused, setIsFocused] = useState(false);
 const [hasError, setHasError] = useState(false);

 useEffect(() => {
  if (!isFocused) {
   setDraft(value || '');
   setHasError(false);
  }
 }, [value, isFocused]);

 const commitDraft = (rawText) => {
  const trimmed = String(rawText ?? draft).trim();
  if (!trimmed) {
   setHasError(false);
   setDraft('');
   if ((value || '') !== '') {
    onCommit('');
   }
   return;
  }
  const parsedTime = parseKeyboardAttendanceTime(trimmed);
  if (!parsedTime) {
   setHasError(true);
   return;
  }
  setHasError(false);
  setDraft(parsedTime);
  if (parsedTime !== (value || '')) {
   onCommit(parsedTime);
  }
 };

 return (
  <div className="relative inline-flex items-center">
   <input
    type="text"
    inputMode="numeric"
    autoComplete="off"
    spellCheck={false}
    maxLength={5}
    value={draft}
    placeholder="ÓÓ:PP"
    title="Kezdési időpont billentyűzettel (pl. 08:20, 8:20, 8.20 vagy 820)"
    onFocus={() => setIsFocused(true)}
    onChange={(e) => {
     setDraft(e.target.value);
     if (hasError) setHasError(false);
    }}
    onBlur={() => {
     setIsFocused(false);
     commitDraft(draft);
    }}
    onKeyDown={(e) => {
     if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commitDraft(draft);
      e.currentTarget.blur();
     } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setDraft(value || '');
      setHasError(false);
      e.currentTarget.blur();
     }
    }}
    className={`w-[86px] sm:w-[78px] border rounded-lg pl-2.5 pr-6 py-2 sm:py-1.5 text-sm sm:text-xs font-mono focus:outline-none transition ${inputStyle} ${
     hasError ? '!border-rose-500 ring-2 ring-rose-500/25' : ''
    }`}
   />
   {draft ? (
    <button
     type="button"
     data-no-glass="true"
     tabIndex={-1}
     onMouseDown={(e) => {
      e.preventDefault();
      setDraft('');
      setHasError(false);
      if ((value || '') !== '') {
       onCommit('');
      }
     }}
     title="Időpont törlése"
     aria-label="Időpont törlése"
     className={`absolute right-1 p-0.5 rounded transition cursor-pointer ${
      darkMode ? 'text-slate-400 hover:text-rose-400' : 'text-slate-400 hover:text-rose-500'
     }`}
    >
     <X className="w-3 h-3" />
    </button>
   ) : (
    <Clock className={`pointer-events-none absolute right-2 w-3.5 h-3.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`} />
   )}
  </div>
 );
}

function DinoRunnerGame({ darkMode, isOledMode = false }) {
 const canvasRef = useRef(null);
 const [score, setScore] = useState(0);
 const [highScore, setHighScore] = useState(() => {
 try {
 return Number(localStorage.getItem('bge_dino_highscore_v1')) || 0;
 } catch {
 return 0;
 }
 });
 const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'gameover'

 const stateRef = useRef({
 status: 'idle',
 dinoY: 0,
 dinoVy: 0,
 isDucking: false,
 obstacles: [],
 clouds: [
 { x: 140, y: 28, speed: 0.4 },
 { x: 360, y: 20, speed: 0.3 },
 { x: 540, y: 36, speed: 0.5 }
 ],
 groundOffset: 0,
 speed: 6.2,
 score: 0,
 nextSpawnIn: 65,
 frame: 0
 });

 const triggerJump = () => {
 const st = stateRef.current;
 if (st.status === 'idle' || st.status === 'gameover') {
 st.status = 'playing';
 st.dinoY = 0;
 st.dinoVy = 11.4;
 st.isDucking = false;
 st.obstacles = [];
 st.speed = 6.2;
 st.score = 0;
 st.nextSpawnIn = 60;
 st.frame = 0;
 setScore(0);
 setGameState('playing');
 return;
 }
 if (st.status === 'playing' && st.dinoY <= 0.5) {
 st.dinoVy = 11.4;
 }
 };

 useEffect(() => {
 const handleKeyDown = (e) => {
 if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
 e.preventDefault();
 triggerJump();
 } else if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
 if (stateRef.current.status === 'playing') {
 e.preventDefault();
 stateRef.current.isDucking = true;
 }
 }
 };

 const handleKeyUp = (e) => {
 if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
 stateRef.current.isDucking = false;
 }
 };

 window.addEventListener('keydown', handleKeyDown);
 window.addEventListener('keyup', handleKeyUp);
 return () => {
 window.removeEventListener('keydown', handleKeyDown);
 window.removeEventListener('keyup', handleKeyUp);
 };
 }, []);

 useEffect(() => {
 const canvas = canvasRef.current;
 if (!canvas) return;
 const ctx = canvas.getContext('2d');
 let animId;

 const W = 640;
 const H = 185;
 const GROUND_Y = 152;
 const DINO_X = 54;
 const GRAVITY = 0.58;

 const drawPixelDino = (ctx, x, yBottom, frame, isDucking, isDead, color, eyeCutoutColor) => {
 ctx.fillStyle = color;
 if (isDucking && !isDead) {
 const w = 44;
 const h = 24;
 const top = yBottom - h;
 // Body + extended head
 ctx.fillRect(x, top + 4, 30, 14);
 ctx.fillRect(x + 26, top, 18, 13);
 ctx.fillRect(x + 36, top + 11, 6, 3);
 // Tail
 ctx.fillRect(x - 6, top + 2, 6, 8);
 ctx.fillRect(x - 10, top, 4, 6);
 // Eye
 ctx.fillStyle = eyeCutoutColor;
 ctx.fillRect(x + 33, top + 3, 3, 3);
 // Legs
 ctx.fillStyle = color;
 const step = Math.floor(frame / 6) % 2;
 if (step === 0) {
 ctx.fillRect(x + 6, top + 18, 4, 6);
 ctx.fillRect(x + 18, top + 18, 4, 3);
 } else {
 ctx.fillRect(x + 6, top + 18, 4, 3);
 ctx.fillRect(x + 18, top + 18, 4, 6);
 }
 return;
 }

 const top = yBottom - 42;
 // Head
 ctx.fillRect(x + 14, top, 20, 14);
 ctx.fillRect(x + 34, top + 3, 4, 8);
 // Mouth gap
 ctx.fillStyle = eyeCutoutColor;
 ctx.fillRect(x + 25, top + 10, 13, 2);
 // Eye
 if (isDead) {
 ctx.fillRect(x + 19, top + 3, 5, 5);
 ctx.fillStyle = color;
 ctx.fillRect(x + 20, top + 4, 3, 3);
 } else {
 ctx.fillRect(x + 20, top + 3, 3, 3);
 }

 ctx.fillStyle = color;
 // Neck & torso
 ctx.fillRect(x + 12, top + 14, 14, 16);
 ctx.fillRect(x + 6, top + 18, 8, 14);
 // Tiny arm
 ctx.fillRect(x + 26, top + 18, 6, 3);
 ctx.fillRect(x + 29, top + 21, 3, 3);
 // Tail
 ctx.fillRect(x, top + 16, 6, 12);
 ctx.fillRect(x - 4, top + 12, 4, 10);
 ctx.fillRect(x - 7, top + 8, 3, 8);

 // Legs
 const step = Math.floor(frame / 6) % 2;
 if (isDead || yBottom < GROUND_Y - 1) {
 ctx.fillRect(x + 9, top + 30, 4, 12);
 ctx.fillRect(x + 19, top + 30, 4, 12);
 } else if (step === 0) {
 ctx.fillRect(x + 9, top + 30, 4, 12);
 ctx.fillRect(x + 19, top + 30, 4, 7);
 ctx.fillRect(x + 21, top + 35, 4, 2);
 } else {
 ctx.fillRect(x + 9, top + 30, 4, 7);
 ctx.fillRect(x + 11, top + 35, 4, 2);
 ctx.fillRect(x + 19, top + 30, 4, 12);
 }
 };

 const drawCactus = (ctx, obs, groundY, color) => {
 ctx.fillStyle = color;
 const drawSingle = (cx, h, w) => {
 const top = groundY - h;
 ctx.fillRect(cx + Math.floor(w * 0.3), top, Math.ceil(w * 0.4), h);
 // Left arm
 ctx.fillRect(cx, top + Math.floor(h * 0.32), Math.floor(w * 0.35), 4);
 ctx.fillRect(cx, top + Math.floor(h * 0.16), 4, Math.floor(h * 0.2));
 // Right arm
 ctx.fillRect(cx + Math.floor(w * 0.65), top + Math.floor(h * 0.42), Math.ceil(w * 0.35), 4);
 ctx.fillRect(cx + w - 4, top + Math.floor(h * 0.24), 4, Math.floor(h * 0.22));
 };

 if (obs.variant === 'double') {
 drawSingle(obs.x, obs.h, 16);
 drawSingle(obs.x + 18, Math.max(24, obs.h - 6), 14);
 } else {
 drawSingle(obs.x, obs.h, obs.w);
 }
 };

 const drawPtero = (ctx, obs, frame, color) => {
 ctx.fillStyle = color;
 const flap = Math.floor(frame / 10) % 2 === 0;
 const y = obs.y;
 // Body & beak
 ctx.fillRect(obs.x + 10, y + 8, 22, 8);
 ctx.fillRect(obs.x, y + 10, 12, 5);
 // Wings
 if (flap) {
 ctx.fillRect(obs.x + 14, y, 10, 8);
 ctx.fillRect(obs.x + 16, y - 4, 6, 4);
 } else {
 ctx.fillRect(obs.x + 14, y + 16, 10, 8);
 ctx.fillRect(obs.x + 16, y + 24, 6, 4);
 }
 };

 let lastUiSyncScore = 0;

 const loop = () => {
 const st = stateRef.current;
 const bgFill = isOledMode ? '#000000' : darkMode ? '#0f172a' : '#f8fafc';
 const fgColor = darkMode ? '#e2e8f0' : '#334155';
 const mutedColor = darkMode ? '#475569' : '#cbd5e1';
 const accentColor = '#fbbf24';

 ctx.fillStyle = bgFill;
 ctx.fillRect(0, 0, W, H);

 // Clouds
 ctx.fillStyle = mutedColor;
 st.clouds.forEach(c => {
 if (st.status === 'playing') {
 c.x -= c.speed;
 if (c.x < -50) c.x = W + 30;
 }
 ctx.fillRect(c.x, c.y, 34, 8);
 ctx.fillRect(c.x + 8, c.y - 5, 18, 6);
 });

 // Ground line & pebbles
 ctx.fillStyle = fgColor;
 ctx.fillRect(0, GROUND_Y, W, 2);
 if (st.status === 'playing') {
 st.groundOffset = (st.groundOffset + st.speed) % 48;
 }
 for (let gx = -st.groundOffset; gx < W; gx += 48) {
 ctx.fillRect(gx + 8, GROUND_Y + 6, 10, 2);
 ctx.fillRect(gx + 28, GROUND_Y + 10, 6, 2);
 }

 if (st.status === 'playing') {
 st.frame += 1;
 st.dinoY += st.dinoVy;
 if (st.dinoY > 0) {
 st.dinoVy -= st.isDucking ? GRAVITY * 1.65 : GRAVITY;
 } else {
 st.dinoY = 0;
 st.dinoVy = 0;
 }

 st.speed = Math.min(13.5, 6.2 + st.score * 0.0022);
 st.score += 0.18;
 const intScore = Math.floor(st.score);
 if (intScore !== lastUiSyncScore) {
 lastUiSyncScore = intScore;
 setScore(intScore);
 }

 st.nextSpawnIn -= 1;
 if (st.nextSpawnIn <= 0) {
 const canSpawnBird = st.score > 140 && Math.random() < 0.28;
 if (canSpawnBird) {
 const heights = [GROUND_Y - 26, GROUND_Y - 46, GROUND_Y - 64];
 st.obstacles.push({
 type: 'bird',
 x: W + 20,
 y: heights[Math.floor(Math.random() * heights.length)],
 w: 32,
 h: 22
 });
 } else {
 const isDouble = Math.random() < 0.38;
 const h = isDouble ? 34 : (Math.random() < 0.5 ? 38 : 28);
 st.obstacles.push({
 type: 'cactus',
 variant: isDouble ? 'double' : 'single',
 x: W + 20,
 y: GROUND_Y - h,
 w: isDouble ? 32 : 18,
 h
 });
 }
 const minGap = Math.max(44, Math.floor(82 - st.speed * 2.4));
 st.nextSpawnIn = minGap + Math.floor(Math.random() * 42);
 }

 // Move & check collision
 const dinoBottom = GROUND_Y - st.dinoY;
 const dinoBox = st.isDucking
 ? { x: DINO_X + 4, y: dinoBottom - 20, w: 34, h: 18 }
 : { x: DINO_X + 6, y: dinoBottom - 36, w: 22, h: 33 };

 for (let i = st.obstacles.length - 1; i >= 0; i--) {
 const obs = st.obstacles[i];
 obs.x -= st.speed;
 if (obs.x + obs.w < -20) {
 st.obstacles.splice(i, 1);
 continue;
 }

 const obsBox = {
 x: obs.x + 3,
 y: obs.y + 3,
 w: Math.max(8, obs.w - 6),
 h: Math.max(8, obs.h - 5)
 };

 const hit =
 dinoBox.x < obsBox.x + obsBox.w &&
 dinoBox.x + dinoBox.w > obsBox.x &&
 dinoBox.y < obsBox.y + obsBox.h &&
 dinoBox.y + dinoBox.h > obsBox.y;

 if (hit) {
 st.status = 'gameover';
 st.isDucking = false;
 const finalScore = Math.floor(st.score);
 setScore(finalScore);
 setGameState('gameover');
 setHighScore(prev => {
 const best = Math.max(prev, finalScore);
 try {
 localStorage.setItem('bge_dino_highscore_v1', String(best));
 } catch {
 // ignore
 }
 return best;
 });
 break;
 }
 }
 }

 // Draw obstacles
 st.obstacles.forEach(obs => {
 if (obs.type === 'bird') {
 drawPtero(ctx, obs, st.frame, accentColor);
 } else {
 drawCactus(ctx, obs, GROUND_Y, darkMode ? '#34d399' : '#059669');
 }
 });

 // Draw Dino
 const dinoBottom = GROUND_Y - st.dinoY;
 drawPixelDino(
 ctx,
 DINO_X,
 dinoBottom,
 st.frame,
 st.isDucking,
 st.status === 'gameover',
 fgColor,
 bgFill
 );

 animId = requestAnimationFrame(loop);
 };

 animId = requestAnimationFrame(loop);
 return () => cancelAnimationFrame(animId);
 }, [darkMode, isOledMode]);

 return (
 <div className={`w-full max-w-xl mx-auto rounded-2xl border p-3.5 sm:p-4 shadow-lg select-none ${
 darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200'
 }`}>
 <div className="flex items-center justify-between gap-2 mb-2 px-1">
 <div className="flex items-center gap-2">
 <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-500 border border-amber-400/30">
 Várakozó minijáték
 </span>
 <span className={`text-[11px] hidden sm:inline ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Ugrás: Szóköz / ↑ / Koppintás
 </span>
 </div>
 <div className="flex items-center gap-3 font-mono text-xs sm:text-sm font-extrabold">
 {highScore > 0 && (
 <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
 HI {String(highScore).padStart(5, '0')}
 </span>
 )}
 <span className={darkMode ? 'text-amber-400' : 'text-slate-900'}>
 {String(score).padStart(5, '0')}
 </span>
 </div>
 </div>

 <div
 onPointerDown={(e) => {
 e.preventDefault();
 triggerJump();
 }}
 className={`relative rounded-xl overflow-hidden border cursor-pointer touch-none ${
 darkMode ? 'border-slate-700/80 bg-slate-950' : 'border-slate-200 bg-slate-50'
 }`}
 >
 <canvas
 ref={canvasRef}
 width={640}
 height={185}
 className="w-full h-auto block"
 />

 {gameState === 'idle' && (
 <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 backdrop-blur-[1px] p-2 text-center">
 <span className="px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold bg-amber-400 text-slate-950 shadow-md">
 Kattints vagy nyomj Szóközt az induláshoz!
 </span>
 </div>
 )}

 {gameState === 'gameover' && (
 <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[1.5px] p-3 text-center gap-2">
 <p className="text-sm sm:text-base font-black tracking-wider uppercase text-white">
 Game Over • {score} pont
 </p>
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 triggerJump();
 }}
 className="px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1.5 shadow-md transition cursor-pointer"
 >
 <RotateCcw className="w-3.5 h-3.5" /> Újra
 </button>
 </div>
 )}
 </div>

 <p className={`text-[11px] text-center mt-2 sm:hidden ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Koppints a játéktérre az ugráshoz!
 </p>
 </div>
 );
}

function MaintenanceRepairIllustration({ darkMode }) {
 return (
 <div className="relative w-full max-w-sm mx-auto py-2 select-none">
 <div className={`relative rounded-3xl border-2 p-5 sm:p-6 overflow-hidden shadow-xl ${
 darkMode
 ? 'bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-amber-400/40'
 : 'bg-gradient-to-b from-amber-50/90 via-white to-slate-50 border-amber-300'
 }`}>
 {/* Decorative blueprint grid */}
 <svg
 viewBox="0 0 360 210"
 className="w-full h-auto mx-auto overflow-visible"
 role="img"
 aria-label="Csavarkulcs, szerelő doboz és fúrógép szerelik a BGE Progress logóját"
 >
 <defs>
 <linearGradient id="toolboxGrad" x1="0%" y1="0%" x2="0%" y2="100%">
 <stop offset="0%" stopColor="#ef4444" />
 <stop offset="100%" stopColor="#b91c1c" />
 </linearGradient>
 <linearGradient id="drillBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stopColor="#fbbf24" />
 <stop offset="100%" stopColor="#d97706" />
 </linearGradient>
 <linearGradient id="wrenchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stopColor="#cbd5e1" />
 <stop offset="100%" stopColor="#64748b" />
 </linearGradient>
 </defs>

 {/* Subtle background gears */}
 <g opacity={darkMode ? '0.16' : '0.14'} stroke="#f59e0b" strokeWidth="2.5" fill="none">
 <circle cx="62" cy="46" r="18" strokeDasharray="6 4" />
 <circle cx="62" cy="46" r="7" />
 <circle cx="304" cy="44" r="22" strokeDasharray="7 4" />
 <circle cx="304" cy="44" r="9" />
 </g>

 {/* Center glowing badge around the App Logo */}
 <circle
 cx="180"
 cy="92"
 r="56"
 fill={darkMode ? 'rgba(251, 191, 36, 0.12)' : 'rgba(251, 191, 36, 0.22)'}
 stroke="#fbbf24"
 strokeWidth="2.5"
 strokeDasharray="8 5"
 />

 {/* Sparks around the logo being repaired */}
 <g fill="#fbbf24">
 <polygon points="122,52 125,60 133,63 125,66 122,74 119,66 111,63 119,60" />
 <polygon points="238,46 240,52 246,54 240,56 238,62 236,56 230,54 236,52" />
 <circle cx="132" cy="126" r="3" />
 <circle cx="232" cy="122" r="3.5" />
 </g>

 {/* LEFT TOOL: Wrench (Csavarkulcs) tightening the logo */}
 <g transform="translate(52, 56) rotate(-24)">
 {/* Wrench shaft */}
 <rect x="24" y="20" width="66" height="14" rx="7" fill="url(#wrenchGrad)" stroke="#334155" strokeWidth="2" />
 <rect x="34" y="24" width="44" height="5" rx="2.5" fill="#475569" opacity="0.45" />
 {/* Left open jaw */}
 <path
 d="M 28 13 C 14 9, 4 16, 4 27 C 4 38, 14 45, 28 41 L 28 33 L 16 33 L 16 21 L 28 21 Z"
 fill="url(#wrenchGrad)"
 stroke="#334155"
 strokeWidth="2"
 strokeLinejoin="round"
 />
 {/* Right jaw gripping the logo */}
 <path
 d="M 84 12 C 98 8, 110 15, 110 27 C 110 39, 98 46, 84 42 L 84 34 L 97 34 L 97 20 L 84 20 Z"
 fill="url(#wrenchGrad)"
 stroke="#334155"
 strokeWidth="2"
 strokeLinejoin="round"
 />
 </g>

 {/* RIGHT TOOL: Cordless Drill (Fúrógép) working on the logo */}
 <g transform="translate(226, 58) rotate(12)">
 {/* Drill chuck & bit pointing toward the logo */}
 <rect x="-24" y="21" width="22" height="4" rx="1.5" fill="#94a3b8" stroke="#334155" strokeWidth="1.2" />
 <line x1="-22" y1="21" x2="-18" y2="25" stroke="#334155" strokeWidth="1.3" />
 <line x1="-15" y1="21" x2="-11" y2="25" stroke="#334155" strokeWidth="1.3" />
 <line x1="-8" y1="21" x2="-4" y2="25" stroke="#334155" strokeWidth="1.3" />
 {/* Chuck */}
 <rect x="-4" y="16" width="14" height="14" rx="3" fill="#334155" />
 <rect x="2" y="17" width="4" height="12" fill="#64748b" />
 {/* Motor housing */}
 <rect x="10" y="11" width="52" height="24" rx="8" fill="url(#drillBodyGrad)" stroke="#78350f" strokeWidth="2" />
 <rect x="22" y="15" width="24" height="5" rx="2" fill="#fef3c7" opacity="0.65" />
 {/* Ventilation slots */}
 <line x1="50" y1="16" x2="50" y2="30" stroke="#78350f" strokeWidth="2" />
 <line x1="55" y1="16" x2="55" y2="30" stroke="#78350f" strokeWidth="2" />
 {/* Trigger */}
 <path d="M 24 35 L 24 44 L 30 44" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
 {/* Grip handle */}
 <path d="M 32 35 L 40 64 L 54 64 L 48 35 Z" fill="#1e293b" />
 {/* Battery pack at bottom */}
 <rect x="33" y="62" width="28" height="11" rx="3" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
 </g>

 {/* BOTTOM TOOLBOX (Szerelő doboz) */}
 <g transform="translate(122, 148)">
 {/* Handle */}
 <path
 d="M 40 12 L 40 4 C 40 1, 43 0, 46 0 L 70 0 C 73 0, 76 1, 76 4 L 76 12"
 fill="none"
 stroke="#475569"
 strokeWidth="4.5"
 strokeLinecap="round"
 />
 {/* Box body */}
 <rect x="6" y="11" width="104" height="44" rx="7" fill="url(#toolboxGrad)" stroke="#7f1d1d" strokeWidth="2" />
 {/* Lid seam */}
 <line x1="6" y1="24" x2="110" y2="24" stroke="#7f1d1d" strokeWidth="2.2" />
 {/* Metallic latches */}
 <rect x="26" y="20" width="10" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
 <rect x="80" y="20" width="10" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
 {/* Center emblem */}
 <rect x="49" y="32" width="18" height="12" rx="3" fill="#fef2f2" opacity="0.9" />
 <path d="M 58 34 L 58 42 M 54 38 L 62 38" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
 </g>
 </svg>

 {/* App Logo centered over the glowing workbench circle */}
 <div className="pointer-events-none absolute inset-x-0 top-[21%] sm:top-[22%] flex justify-center">
 <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl p-2 flex items-center justify-center shadow-lg border ${
 darkMode ? 'bg-slate-900/95 border-amber-400/50' : 'bg-white/95 border-amber-300'
 }`}>
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Progress Logó"
 className="w-full h-full object-contain"
 />
 </div>
 </div>
 </div>
 </div>
 );
}


function AnimatedPresence({
 show,
 duration = 240,
 variant = 'modal',
 className = '',
 children
}) {
 const [shouldRender, setShouldRender] = useState(Boolean(show));
 const [stage, setStage] = useState(show ? 'enter' : 'exit');
 const lastChildrenRef = useRef(null);

 if (show && children) {
 lastChildrenRef.current = children;
 }

 const isReducedMotion = typeof document !== 'undefined' && document.documentElement?.dataset?.reduceAnimations === 'true';

 useEffect(() => {
 if (show) {
 setShouldRender(true);
 setStage('enter');
 return;
 }
 if (!shouldRender) return;
 if (isReducedMotion) {
 setShouldRender(false);
 return;
 }
 setStage('exit');
 const timer = setTimeout(() => {
 setShouldRender(false);
 }, duration);
 return () => clearTimeout(timer);
 }, [show, duration, shouldRender, isReducedMotion]);

 const content = show ? children : lastChildrenRef.current;
 if (!shouldRender || !content) return null;

 const isContentsVariant = variant === 'modal' || variant === 'backdrop' || variant === 'toast' || variant === 'dropdown';
 const stateClass = `bge-presence-${variant}-${stage}`;

 return (
 <div
 className={`${isContentsVariant ? 'contents ' : ''}${stateClass} ${className}`.trim()}
 aria-hidden={stage === 'exit' ? 'true' : undefined}
 >
 {content}
 </div>
 );
}

function WavyLogoSplashScreen({ darkMode, isOledMode = false, targetProgress = 0.2, isDataReady = false, reduceAnimations = false, onComplete }) {
 useEffect(() => {
 if (reduceAnimations && isDataReady && onComplete) {
 onComplete();
 }
 }, [reduceAnimations, isDataReady, onComplete]);

 const frontWaveRef = useRef(null);
 const backWaveRef = useRef(null);
 const [percent, setPercent] = useState(0);
 const [isExiting, setIsExiting] = useState(false);

 const targetRef = useRef(targetProgress);
 const readyRef = useRef(isDataReady);
 const onCompleteRef = useRef(onComplete);
 const exitTriggeredRef = useRef(false);

 useEffect(() => {
 targetRef.current = targetProgress;
 }, [targetProgress]);

 useEffect(() => {
 readyRef.current = isDataReady;
 }, [isDataReady]);

 useEffect(() => {
 onCompleteRef.current = onComplete;
 }, [onComplete]);

 useEffect(() => {
 const startTime = performance.now();
 let lastTime = startTime;
 let currentProgress = 0;
 let rafId = 0;
 let exitTimerId = null;

 const buildWavePath = (baseY, amplitude, phase, frequency) => {
 const steps = 28;
 let d = `M 0 ${baseY.toFixed(4)}`;
 for (let i = 1; i <= steps; i++) {
 const x = i / steps;
 const y = baseY + Math.sin(x * Math.PI * 2 * frequency + phase) * amplitude;
 d += ` L ${x.toFixed(4)} ${y.toFixed(4)}`;
 }
 d += ' L 1 1.25 L 0 1.25 Z';
 return d;
 };

 const tick = (now) => {
 const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
 lastTime = now;
 const elapsed = now - startTime;

 if (readyRef.current) {
 const remaining = 1 - currentProgress;
 const step = Math.max(1.85, remaining * 6.5) * dt;
 currentProgress = Math.min(1, currentProgress + step);
 } else {
 const creep = 0.88 * (1 - Math.exp(-elapsed / 1400));
 const desired = Math.min(0.9, Math.max(targetRef.current, creep));
 const diff = desired - currentProgress;
 if (diff > 0) {
 currentProgress = Math.min(desired, currentProgress + Math.max(0.28, diff * 4.2) * dt);
 }
 }

 const baseY = 1.06 - currentProgress * 1.16;
 const taper = currentProgress >= 0.94 ? Math.max(0, (1 - currentProgress) / 0.06) : 1;
 const ampFront = 0.036 * taper;
 const ampBack = 0.048 * taper;
 const phase = elapsed * 0.0052;

 if (frontWaveRef.current) {
 frontWaveRef.current.setAttribute(
 'd',
 buildWavePath(baseY, ampFront, phase, 1.35)
 );
 }
 if (backWaveRef.current) {
 backWaveRef.current.setAttribute(
 'd',
 buildWavePath(baseY - 0.015 * taper, ampBack, -phase * 0.82 + 1.6, 1.15)
 );
 }

 setPercent(Math.round(currentProgress * 100));

 if (readyRef.current && currentProgress >= 0.999) {
 if (!exitTriggeredRef.current) {
 exitTriggeredRef.current = true;
 setPercent(100);
 setIsExiting(true);
 exitTimerId = setTimeout(() => {
 if (onCompleteRef.current) onCompleteRef.current();
 }, 380);
 }
 return;
 }

 rafId = requestAnimationFrame(tick);
 };

 rafId = requestAnimationFrame(tick);
 return () => {
 cancelAnimationFrame(rafId);
 if (exitTimerId) clearTimeout(exitTimerId);
 };
 }, []);

 return (
 <div
 className={`fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 overflow-hidden transition-all duration-400 ${
 isOledMode
 ? 'bg-black text-slate-100'
 : darkMode
 ? 'bg-slate-950 text-slate-100'
 : 'bg-slate-100 text-slate-900'
 } ${isExiting ? 'opacity-0 scale-105 blur-md pointer-events-none' : 'opacity-100 scale-100'}`}
 >
 <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
 <div className={`absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl ${darkMode ? 'bg-amber-400/20' : 'bg-amber-300/40'}`} />
 <div className={`absolute -bottom-24 -right-24 w-96 h-96 rounded-full blur-3xl ${darkMode ? 'bg-sky-500/20' : 'bg-sky-300/40'}`} />
 <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full blur-3xl ${darkMode ? 'bg-emerald-500/12' : 'bg-emerald-300/30'}`} />
 </div>

 <svg width="0" height="0" className="absolute" aria-hidden="true">
 <defs>
 <clipPath id="bgeSplashWaveFront" clipPathUnits="objectBoundingBox">
 <path ref={frontWaveRef} d="M 0 1.06 L 1 1.06 L 1 1.25 L 0 1.25 Z" />
 </clipPath>
 <clipPath id="bgeSplashWaveBack" clipPathUnits="objectBoundingBox">
 <path ref={backWaveRef} d="M 0 1.06 L 1 1.06 L 1 1.25 L 0 1.25 Z" />
 </clipPath>
 </defs>
 </svg>

 <div
 className={`relative z-10 w-full max-w-xs rounded-3xl border p-8 text-center shadow-2xl backdrop-blur-2xl ${
 darkMode
 ? 'bg-slate-900/55 border-white/15 shadow-black/60'
 : 'bg-white/60 border-white/80 shadow-slate-900/15'
 }`}
 style={{
 boxShadow: darkMode
 ? 'inset 0 1px 0 rgba(255,255,255,0.16), 0 24px 60px rgba(0,0,0,0.55)'
 : 'inset 0 1px 0 rgba(255,255,255,0.85), 0 24px 60px rgba(15,23,42,0.12)'
 }}
 >
 <div className="relative w-36 h-36 sm:w-44 sm:h-44 mx-auto mb-5 select-none">
 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt="BGE Progress betöltés"
 className="w-full h-full object-contain"
 style={{
 filter: darkMode
 ? 'grayscale(100%) brightness(1.15) contrast(0.85)'
 : 'grayscale(100%) brightness(0.95) contrast(0.85)',
 opacity: darkMode ? 0.24 : 0.28
 }}
 />

 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt=""
 aria-hidden="true"
 className="absolute inset-0 w-full h-full object-contain opacity-45"
 style={{
 clipPath: 'url(#bgeSplashWaveBack)',
 WebkitClipPath: 'url(#bgeSplashWaveBack)'
 }}
 />

 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt=""
 aria-hidden="true"
 className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(251,191,36,0.3)]"
 style={{
 clipPath: 'url(#bgeSplashWaveFront)',
 WebkitClipPath: 'url(#bgeSplashWaveFront)'
 }}
 />
 </div>

 <h1 className={`text-lg font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
 BGE Progress
 </h1>
 <p className={`text-xs font-semibold mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Betöltés... {percent}%
 </p>

 <div
 className={`mt-4 h-2 w-full rounded-full overflow-hidden border backdrop-blur-md ${
 darkMode ? 'bg-slate-800/60 border-white/10' : 'bg-white/60 border-slate-300/60'
 }`}
 >
 <div
 className="h-full rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 transition-[width] duration-75"
 style={{ width: `${percent}%` }}
 />
 </div>
 </div>
 </div>
 );
}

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
 const [appUsersStats, setAppUsersStats] = useState({ totalUsers: 0, activeUsers: 0, majorCounts: {}, unknownMajorCount: 0 });
 const [statsLoading, setStatsLoading] = useState(true);
 const [isStatsMajorsExpanded, setIsStatsMajorsExpanded] = useState(false);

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

 const [reclassificationThreshold, setReclassificationThreshold] = useState(() => {
 const saved = parseFloat(localStorage.getItem('bge_reclassification_threshold'));
 return !isNaN(saved) && saved >= 1 && saved <= 5 ? saved : DEFAULT_RECLASSIFICATION_AVG_THRESHOLD;
 });
 const [isThresholdModalOpen, setIsThresholdModalOpen] = useState(false);
 const [thresholdInputText, setThresholdInputText] = useState(() => formatHu(DEFAULT_RECLASSIFICATION_AVG_THRESHOLD, 2));

 const [degreeMandatoryCredits, setDegreeMandatoryCredits] = useState(() => {
 const saved = parseInt(localStorage.getItem('bge_degree_mandatory_credits'), 10);
 return !isNaN(saved) && saved >= 0 ? saved : DEFAULT_DEGREE_MANDATORY_CREDITS;
 });
 const [degreeElectiveCredits, setDegreeElectiveCredits] = useState(() => {
 const saved = parseInt(localStorage.getItem('bge_degree_elective_credits'), 10);
 return !isNaN(saved) && saved >= 0 ? saved : DEFAULT_DEGREE_ELECTIVE_CREDITS;
 });
 const [isDegreeCreditsModalOpen, setIsDegreeCreditsModalOpen] = useState(false);
 const [mandatoryCreditsInput, setMandatoryCreditsInput] = useState(() => String(DEFAULT_DEGREE_MANDATORY_CREDITS));
 const [electiveCreditsInput, setElectiveCreditsInput] = useState(() => String(DEFAULT_DEGREE_ELECTIVE_CREDITS));

 const degreeTotalCredits = degreeMandatoryCredits + degreeElectiveCredits;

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
 const [untimedTimeDraft, setUntimedTimeDraft] = useState(DEFAULT_UNTIMED_REMINDER_TIME);
 const [leadMinutesDraft, setLeadMinutesDraft] = useState(String(DEFAULT_TIMED_LEAD_MINUTES));
 const [isSavingNotifPrefs, setIsSavingNotifPrefs] = useState(false);
 const initialNoticeIdsLoadedRef = useRef(false);
 const knownNoticeIdsRef = useRef(new Set());

 const isAdmin = useMemo(
 () => Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())),
 [user]
 );

 const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
 const [maintenanceLoaded, setMaintenanceLoaded] = useState(false);
 const [isTogglingMaintenance, setIsTogglingMaintenance] = useState(false);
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

 const [adminSemesterConfig, setAdminSemesterConfig] = useState(null);

 useEffect(() => {
 const adminSemDocRef = doc(db, 'appConfig', 'adminSemester');
 const unsubAdminSem = onSnapshot(
 adminSemDocRef,
 (snap) => {
 if (snap.exists()) {
 setAdminSemesterConfig(snap.data() || null);
 }
 },
 () => {
 // fallback to cohort calculation
 }
 );
 return () => unsubAdminSem();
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


 const MAX_ACTIVE_COUNTDOWNS = 3;
 const [countdownsList, setCountdownsList] = useState([]);
 const [countdownNowMs, setCountdownNowMs] = useState(() => Date.now());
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
 const [editingCountdownId, setEditingCountdownId] = useState(null);
 const [countdownTitleDraft, setCountdownTitleDraft] = useState('');
 const [countdownDateDraft, setCountdownDateDraft] = useState('');
 const [countdownTimeDraft, setCountdownTimeDraft] = useState('');
 const [countdownAudienceDraft, setCountdownAudienceDraft] = useState('all');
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
 const [bucketModal, setBucketModal] = useState(null);

 const [isNewVersionAvailable, setIsNewVersionAvailable] = useState(false);
 const [updateBannerDismissedAt, setUpdateBannerDismissedAt] = useState(0);
 const [isReloadingApp, setIsReloadingApp] = useState(false);
 const initialScriptSrcsRef = useRef(null);
 const initialKnownVersionRef = useRef(APP_RELEASES[0]?.version || null);
 const lastVersionCheckAtRef = useRef(0);
 const isCheckingVersionRef = useRef(false);

 const handleResetAndExitSimulator = () => {
 setSimScores({});
 setSimManualGrades({});
 setIsSim(false);
 showToast('Szimulátor visszaállítva a valós adatokra és kikapcsolva.');
 };

 useEffect(() => {
 if (typeof document === 'undefined') return;
 initialScriptSrcsRef.current = Array.from(document.querySelectorAll('script[src]'))
 .map(s => s.getAttribute('src'))
 .filter(Boolean);
 }, []);

 useEffect(() => {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 document.documentElement.scrollTop = 0;
 document.body.scrollTop = 0;
 }, [activeView, selectedSemester]);

 useEffect(() => {
 localStorage.setItem('bge_theme', themeMode);
 if (typeof document !== 'undefined') {
 document.documentElement.dataset.bgeTheme = themeMode;
 document.body.style.backgroundColor = themeMode === 'oled' ? '#000000' : themeMode === 'dark' ? '#020617' : '#f1f5f9';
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

 const updatePresence = (isOnline = true) => {
 const nowMs = Date.now();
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
 online: isOnline,
 lastSeenMs: nowMs,
 lastSeen: serverTimestamp()
 },
 { merge: true }
 ).catch((err) => {
 console.warn('Jelenlét írási hiba:', err?.code || err?.message);
 });
 };

 updatePresence(true);

 const heartbeatTimer = setInterval(() => {
 if (document.visibilityState === 'visible') {
 updatePresence(true);
 }
 }, HEARTBEAT_INTERVAL_MS);

 const handleVisibility = () => {
 if (document.visibilityState === 'visible') {
 updatePresence(true);
 }
 };

 const handleBeforeUnload = () => {
 updatePresence(false);
 };

 document.addEventListener('visibilitychange', handleVisibility);
 window.addEventListener('beforeunload', handleBeforeUnload);

 return () => {
 clearInterval(heartbeatTimer);
 document.removeEventListener('visibilitychange', handleVisibility);
 window.removeEventListener('beforeunload', handleBeforeUnload);
 updatePresence(false);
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
 let cancelled = false;

 const legacyPrefsMajorMap = new Map();
 let latestAppUsersSnapshot = null;

 const recomputeStats = (snapshot) => {
 if (!snapshot || cancelled) return;
 const now = Date.now();
 const uniqueTotalIds = new Set();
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

 if (data.online !== false && lastSeenMs > 0 && now - lastSeenMs <= ACTIVE_WINDOW_MS) {
 uniqueActiveIds.add(uidKey);
 }
 });

 uniqueTotalIds.add(user.uid);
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

 const dispatchSystemNotification = async ({ tag, title, body, url = '/' }) => {
  if (!notifEnabled) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
   const firedRaw = localStorage.getItem(FIRED_NOTIFS_STORAGE_KEY);
   const firedMap = firedRaw ? JSON.parse(firedRaw) : {};
   if (tag && firedMap[tag]) return false;
   if (tag) {
    firedMap[tag] = Date.now();
    const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
    Object.keys(firedMap).forEach(k => {
     if (firedMap[k] < cutoff) delete firedMap[k];
    });
    localStorage.setItem(FIRED_NOTIFS_STORAGE_KEY, JSON.stringify(firedMap));
   }
  } catch {
   // ignore storage error
  }

  playNotificationChime();

  const options = {
   body,
   icon: '/icon-512.png',
   badge: '/icon-512.png',
   tag: tag || `bge_notif_${Date.now()}`,
   renotify: true,
   data: { url }
  };

  try {
   if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && typeof reg.showNotification === 'function') {
     await reg.showNotification(title, options);
     return true;
    }
   }
   const n = new Notification(title, options);
   n.onclick = () => {
    window.focus();
    n.close();
   };
   return true;
  } catch (err) {
   console.warn('Értesítés megjelenítési hiba:', err);
   return false;
  }
 };

 const registerFcmPushTokenForUser = async (uid, overrideSettings = null) => {
  if (!uid || typeof window === 'undefined') return '';
  try {
   const supported = await isMessagingSupported();
   if (!supported) return '';
   if (!('serviceWorker' in navigator)) return '';

   const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => null)
    || await navigator.serviceWorker.getRegistration();
   if (!swReg) return '';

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
    const effectiveMajorObj = BGE_MAJORS.find(m => m.id === userMajorId) || null;

    await setDoc(
     doc(db, 'users', uid, 'settings', 'preferences'),
     {
      notificationsEnabled: Boolean(effectiveEnabled),
      untimedReminderTime: effectiveUntimed,
      timedLeadMinutes: effectiveLead,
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
      majorId: effectiveMajorObj?.id || userMajorId || '',
      untimedReminderTime: effectiveUntimed,
      timedLeadMinutes: effectiveLead,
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
     const tag = payload?.data?.tag || `fcm_${Date.now()}`;
     dispatchSystemNotification({ tag, title, body });
    });
   } catch {
    // ignore
   }
  })();

  return () => {
   if (typeof unsubOnMessage === 'function') unsubOnMessage();
  };
 }, [user, notifEnabled, notifPermissionState]);

 const mustAcceptGdpr = Boolean(user && userDataLoaded && !hasAcceptedGdpr);
 const mustSelectMajor = Boolean(user && userDataLoaded && hasAcceptedGdpr && !userMajorId);

 const canShowNotifPrompt = Boolean(
 user &&
 userDataLoaded &&
 !mustAcceptGdpr &&
 !mustSelectMajor &&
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
 if (isGazdinfoOnboardingOpen || isWelcomeOpen || isTutorialOpen || isChangelogOpen) return;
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

 const persistNotificationPrefs = async (nextEnabled, nextUntimedTime, nextLeadMins) => {
  const normTime = normalizeTimeHHMM(nextUntimedTime, DEFAULT_UNTIMED_REMINDER_TIME);
  const normLead = Math.min(240, Math.max(0, parseInt(nextLeadMins, 10) || 0));

  setNotifEnabled(Boolean(nextEnabled));
  setUntimedReminderTime(normTime);
  setTimedLeadMinutes(normLead);

  try {
   localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify({
    enabled: Boolean(nextEnabled),
    untimedReminderTime: normTime,
    timedLeadMinutes: normLead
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
  setIsNotifSettingsModalOpen(true);
 };

 const handleSaveNotifSettingsModal = async (e) => {
  if (e && e.preventDefault) e.preventDefault();
  if (isSavingNotifPrefs) return;
  const parsedLead = parseInt(String(leadMinutesDraft).trim(), 10);
  if (isNaN(parsedLead) || parsedLead < 0 || parsedLead > 240) return;
  const normTime = normalizeTimeHHMM(untimedTimeDraft, DEFAULT_UNTIMED_REMINDER_TIME);

  setIsSavingNotifPrefs(true);
  try {
   await persistNotificationPrefs(notifEnabled, normTime, parsedLead);
   setIsNotifSettingsModalOpen(false);
   showToast(`Értesítési időzítések mentve (${normTime} • ${parsedLead} perccel előtte).`);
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
 const checkForNewVersionOnActivity = async () => {
 if (isNewVersionAvailable || isCheckingVersionRef.current) return;
 const now = Date.now();
 if (now - lastVersionCheckAtRef.current < UPDATE_CHECK_THROTTLE_MS) return;

 lastVersionCheckAtRef.current = now;
 isCheckingVersionRef.current = true;

 try {
 const res = await fetch(`${window.location.origin}/?_v=${now}`, {
 cache: 'no-store',
 headers: { 'Cache-Control': 'no-cache' }
 });
 if (res.ok) {
 const html = await res.text();
 const scriptMatches = Array.from(html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)).map(m => m[1]);
 const initialScripts = initialScriptSrcsRef.current || [];
 if (initialScripts.length > 0 && scriptMatches.length > 0) {
 const hasNewBundle = scriptMatches.some(
 src => src.includes('/assets/') && !initialScripts.includes(src)
 );
 if (hasNewBundle) {
 setIsNewVersionAvailable(true);
 return;
 }
 }
 }

 const snap = await getDocs(collection(db, 'appReleases'));
 const list = snap.docs.map(d => ({ id: d.id, ...d.data(), isFirestore: true }));
 list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
 if (list.length > 0) {
 setFirestoreReleases(list);
 writeLocalCache(RELEASES_CACHE_KEY, list);
 if (
 list[0]?.version &&
 initialKnownVersionRef.current &&
 list[0].version !== initialKnownVersionRef.current
 ) {
 setIsNewVersionAvailable(true);
 }
 }
 } catch {
 // ignore
 } finally {
 isCheckingVersionRef.current = false;
 }
 };

 const handleVisibilityChange = () => {
 if (document.visibilityState === 'visible') {
 checkForNewVersionOnActivity();
 }
 };

 window.addEventListener('pointerdown', checkForNewVersionOnActivity, { passive: true });
 window.addEventListener('touchstart', checkForNewVersionOnActivity, { passive: true });
 window.addEventListener('keydown', checkForNewVersionOnActivity, { passive: true });
 window.addEventListener('scroll', checkForNewVersionOnActivity, { passive: true });
 window.addEventListener('focus', checkForNewVersionOnActivity, { passive: true });
 document.addEventListener('visibilitychange', handleVisibilityChange);

 return () => {
 window.removeEventListener('pointerdown', checkForNewVersionOnActivity);
 window.removeEventListener('touchstart', checkForNewVersionOnActivity);
 window.removeEventListener('keydown', checkForNewVersionOnActivity);
 window.removeEventListener('scroll', checkForNewVersionOnActivity);
 window.removeEventListener('focus', checkForNewVersionOnActivity);
 document.removeEventListener('visibilitychange', handleVisibilityChange);
 };
 }, [isNewVersionAvailable]);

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
 gdprAcceptedVersion: data.gdprAcceptedVersion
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
 if (typeof data.reduceAnimations === 'boolean') {
 setReduceAnimations(data.reduceAnimations);
 try {
 localStorage.setItem('bge_reduce_animations', data.reduceAnimations ? 'true' : 'false');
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
  setUntimedReminderTime(nextUntimed);
  setTimedLeadMinutes(nextLead);
  try {
   localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify({
    enabled: nextEn,
    untimedReminderTime: nextUntimed,
    timedLeadMinutes: nextLead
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
 setElectiveCreditsInput(String(degreeElectiveCredits));
 setIsDegreeCreditsModalOpen(true);
 };

 const handleSaveDegreeCredits = async (e) => {
 e.preventDefault();
 const parsedMand = parseInt(String(mandatoryCreditsInput).trim(), 10);
 const parsedElec = parseInt(String(electiveCreditsInput).trim(), 10);
 if (isNaN(parsedMand) || parsedMand < 0 || isNaN(parsedElec) || parsedElec < 0) return;
 if (parsedMand + parsedElec <= 0) return;

 setDegreeMandatoryCredits(parsedMand);
 setDegreeElectiveCredits(parsedElec);
 localStorage.setItem('bge_degree_mandatory_credits', String(parsedMand));
 localStorage.setItem('bge_degree_elective_credits', String(parsedElec));
 setIsDegreeCreditsModalOpen(false);
 showToast(`Kreditszámok mentve: ${parsedMand} kötelező + ${parsedElec} szab. vál. = ${parsedMand + parsedElec} teljes kredit`);

 if (user) {
 setDoc(
 doc(db, 'users', user.uid, 'settings', 'preferences'),
 {
 degreeMandatoryCredits: parsedMand,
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

 useEffect(() => {
 if (!user || !userDataLoaded || activeView !== 'home') return;
 if (mustAcceptGdpr || mustSelectMajor) return;

 const alreadySeenLocal = localStorage.getItem('bge_gazdinfo_prompt_seen') === 'true';
 const hasExistingData = subjects.length > 0 || savedSemesterDocs.length > 0;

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
 : 60,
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

 const openSubjectPage = (subjectId, targetTab = 'points', targetSubTab = null, anchorRowId = null) => {
 if (!subjectId) return;
 if (activeView === 'semester') {
 semesterScrollPosRef.current = window.scrollY || document.documentElement.scrollTop || 0;
 }
 subjectEntryAnchorRowIdRef.current = anchorRowId || null;
 closeHomePlusMenuAnimated();
 closeCollectorMenuAnimated();
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);
 setDetailTab(targetTab);
 if (targetSubTab) {
 setAttendanceSubTab(targetSubTab);
 }
 setActiveSubjectId(subjectId);
 if (!anchorRowId) {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 }
 setViewSlideDir('left');
 setActiveView('subject');
 };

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
 setActiveSubjectId(null);
 setViewSlideDir('right');
 setActiveView('semester');
 requestAnimationFrame(() => {
 window.scrollTo({ top: semesterScrollPosRef.current || 0, left: 0, behavior: 'auto' });
 });
 };

 const navigateWithSlide = (targetView, targetSem = null, options = {}) => {
 if (!options.preserveNicknameEdit) {
 setIsEditingNickname(false);
 }
 closeHomePlusMenuAnimated();
 closeCollectorMenuAnimated();
 setOpenItemSortMenuKey(null);
 setOpenItemSortMenuPos(null);

 const viewOrder = { home: 0, semester: 1, subject: 2, calendar: 3, menu: 4 };
 const currentIdx = viewOrder[activeView] ?? 0;
 const targetIdx = viewOrder[targetView] ?? 0;
 const slideDirection = targetIdx >= currentIdx ? 'left' : 'right';

 if (targetView !== 'subject' && activeSubjectId) {
 setActiveSubjectId(null);
 }

 if (targetView === 'home') {
 if (activeView !== 'home') {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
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
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 setViewSlideDir(slideDirection);
 setActiveView('semester');
 }
 return;
 }

 if (targetView === 'calendar') {
 if (activeView !== 'calendar') {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 setViewSlideDir(slideDirection);
 setActiveView('calendar');
 }
 return;
 }

 if (targetView === 'menu') {
 if (activeView !== 'menu') {
 window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
 setViewSlideDir(slideDirection);
 setActiveView('menu');
 }
 }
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

 const handleOpenPastSemestersWizard = () => {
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
 courseType: row.courseType === 'elective' ? 'elective' : 'mandatory',
 disablePointCalc: true,
 isFailed: isFailedGrade,
 name: trimmedName,
 credits: credNum,
 alairasMin: 0,
 megajanlottMin: 60,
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

 await batch.commit();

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
 : 60,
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
 : 60,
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
 const nextType = (subj.courseType || 'mandatory') === 'elective' ? 'mandatory' : 'elective';
 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
 courseType: nextType
 });
 showToast(
 `„${subj.name}” besorolása: ${nextType === 'elective' ? 'Szabadon választott' : 'Kötelező'}`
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
 ? `„${subj.name}” megjelölve bukott tárgyként (nem számít az átlagba).`
 : `„${subj.name}” bukott jelölése visszavonva.`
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
 const isExamCourse = subj.courseKind === 'exam';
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

 const noAttendance = isExamCourse || disablePointCalc;
 const hasLectures = !noAttendance && subj.hasLectures !== false;

 const sessions = noAttendance ? [] : toArraySafe(subj.attendanceSessions);
 const totalClasses = noAttendance ? 0 : (Number(subj.totalClasses ?? sessions.length) || 0);
 const presentCount = noAttendance ? 0 : sessions.filter(s => s.status === 'present').length;
 const absentCount = noAttendance ? 0 : sessions.filter(s => s.status === 'absent').length;
 const minAttAlairas = noAttendance ? 0 : (Number(subj.minAttendanceAlairas) || 0);
 const minAttMegajanlott = noAttendance ? 0 : (Number(subj.minAttendanceMegajanlott) || 0);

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

 const effectiveAlairasMin = isExamCourse ? 0 : (Number(subj.alairasMin) || 0);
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

 const megajanlottMin = isExamCourse
 ? 59.5
 : (subj.megajanlottMin !== undefined && subj.megajanlottMin !== null && subj.megajanlottMin !== ''
 ? Number(subj.megajanlottMin)
 : 60);
 const megajanlottMinZH = isExamCourse ? 0 : (Number(subj.megajanlottMinZH) || 0);

 const megajanlottPontOk = megajanlottMin > 0 && regularOsszElert >= megajanlottMin;
 const megajanlottZHOk = zhElert >= megajanlottMinZH;
 const megajanlottTeljesul = alairasTeljesul && megajanlottPontOk && megajanlottZHOk && attendanceMegajanlottPossible;

 const megajanlottHianyzik = Math.max(0, +(megajanlottMin - regularOsszElert).toFixed(2));
 const megajanlottZHHianyzik = Math.max(0, +(megajanlottMinZH - zhElert).toFixed(2));
 const megajanlottEffectiveHianyzik = (!isExamCourse && megajanlottMinZH > 0)
 ? Math.max(megajanlottHianyzik, megajanlottZHHianyzik)
 : megajanlottHianyzik;

 const allZhsFilled = !disablePointCalc && !isExamCourse && zhAssessments.length > 0 && zhAssessments.every(a => {
 const v = getEffectiveScore(a);
 return v !== null && v !== undefined && v !== '' && !isNaN(Number(v));
 });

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
 zhAssessments.some(a => a.id === pendingJokerEntry.assessmentId)
 );
 const pendingJokerZhTitle = hasPendingJokerForSubject
 ? (zhAssessments.find(a => a.id === pendingJokerEntry.assessmentId)?.title || 'ZH')
 : '';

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
 const autoExamScoreNum = hasAutoExamScore ? Number(autoExamRaw) : 0;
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
 const examScoreNum = hasExamScore ? Number(examItemRaw) : 0;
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

 const osszMax = isExamCourse
 ? 100
 : needsAutoExam
 ? 100
 : regularOsszMax;

 const effectiveOfferMin = (isExamCourse || needsAutoExam) ? 59.5 : (megajanlottMin || 60);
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
 progressLabel = 'Megbuktam☹️';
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

 return {
 isExamCourse,
 disablePointCalc,
 isGradeOnlyCard,
 hasManualGrade,
 hasPendingJokerForSubject,
 pendingJokerZhTitle,
 autoFailedByNoSignature,
 needsAutoExam,
 hasAutoExamScore,
 hasExamScore,
 autoExamHistory,
 autoExamAttemptCount,
 canRewriteAutoExam,
 canUndoAutoExamRewrite,
 examAttemptCount,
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
 let alairtDb = 0, felvettKredit = 0, teljesitettKredit = 0, sulyozottOsszeg = 0;
 let fElert = 0, fMax = 0;

 list.forEach(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const cred = Number(subj.credits) || 0;
 felvettKredit += cred;

 if (st.isFailed) {
 return;
 }

 if (st.alairasTeljesul) alairtDb++;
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
 let electiveCompleted = 0;

 subjects.forEach(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 if (!st.isFailed && st.projectedGrade && st.projectedGrade >= 2) {
 const cred = Number(subj.credits) || 0;
 totalCompleted += cred;
 if ((subj.courseType || 'mandatory') === 'elective') {
 electiveCompleted += cred;
 } else {
 mandatoryCompleted += cred;
 }
 }
 });

 return {
 totalCompleted,
 mandatoryCompleted,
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

 const handleOpenAvgCalcModal = () => {
 const initialMap = {};
 semesterSubjects.forEach(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 if (st.isFailed) {
 initialMap[subj.id] = 1;
 } else if (st.projectedGrade && st.projectedGrade >= 2 && st.projectedGrade <= 5) {
 initialMap[subj.id] = st.projectedGrade;
 } else {
 initialMap[subj.id] = 3;
 }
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
 const canonical = getCanonicalSemesterCode(selectedSemester);
 const saved = jokerPendingBySem[selectedSemester] || (canonical ? jokerPendingBySem[canonical] : null);
 if (!saved || !saved.subjectId || !saved.assessmentId) return null;
 const subj = semesterSubjects.find(s => s.id === saved.subjectId && s.courseKind !== 'exam');
 if (!subj) return null;
 const zh = (subj.assessments || []).find(a => a.id === saved.assessmentId && a.category === 'ZH');
 if (!zh) return null;
 return {
  subject: subj,
  assessment: zh,
  date: saved.date || zh.jokerDate || '',
  time: saved.time || zh.jokerTime || ''
 };
 }, [jokerPendingBySem, selectedSemester, semesterSubjects]);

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
 { merge: true }
 ).catch(() => {});
 }
 return next;
 });
 };

 const jokerOverviewData = useMemo(() => {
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
 const offerMin = Number(st.megajanlottMin) || 60;
 const zhMin = Number(st.megajanlottMinZH) || 0;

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
 }, [semesterSubjects, subjectStatsMap, isSim, simScores]);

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
 disablePointCalc: false,
 isFailed: false,
 name: '',
 credits: '',
 alairasMin: 40,
 megajanlottMin: 60,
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

 const handleSubjectCreditsChange = (rawCredits) => {
 setEditingSubject(prev => {
 if (!prev) return prev;
 if (prev.id || prev.hasPractice === false) {
 return { ...prev, credits: rawCredits };
 }
 const trimmed = String(rawCredits).trim();
 const num = Number(trimmed);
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
 totalLectures: hasLec ? 6 : 0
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
 totalLectures: hasLec ? 12 : 0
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
 totalLectures: ''
 };
 });
 };

 const handleOpenJokerModal = () => {
 if (pendingJokerInfo) {
 setJokerSubjectId(pendingJokerInfo.subject.id);
 setJokerAssessmentId(pendingJokerInfo.assessment.id);
 setJokerDate(pendingJokerInfo.date || '');
 setJokerTime(pendingJokerInfo.time || '');
 setJokerNewScore('');
 setJokerModalStep('score');
 } else if (activeJokerInfo) {
 setJokerSubjectId(activeJokerInfo.subject.id);
 setJokerAssessmentId(activeJokerInfo.assessment.id);
 setJokerDate(activeJokerInfo.assessment.jokerDate || '');
 setJokerTime(activeJokerInfo.assessment.jokerTime || '');
 setJokerNewScore(
 activeJokerInfo.assessment.achieved !== null && activeJokerInfo.assessment.achieved !== undefined
 ? String(activeJokerInfo.assessment.achieved)
 : ''
 );
 setJokerModalStep('select');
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
 setIsJokerModalOpen(true);
 };

 const handleSelectJokerTarget = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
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
 showToast(
 normDate
 ? `Joker ZH időpont mentve: ${normDate}${normTime ? ` • ${normTime}` : ''}`
 : 'Joker ZH időpont törölve.'
 );
 };

 const handleClearPendingJokerSelection = () => {
 if (user && pendingJokerInfo) {
 const targetSubj = semesterSubjects.find(s => s.id === pendingJokerInfo.subject.id);
 if (targetSubj) {
 const updatedAssessments = (targetSubj.assessments || []).map(a =>
 a.id === pendingJokerInfo.assessment.id
 ? { ...a, jokerDate: '', jokerTime: '' }
 : a
 );
 updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessments: updatedAssessments
 }).catch(() => {});
 }
 }
 persistJokerPendingForSemester(selectedSemester, null);
 setJokerDate('');
 setJokerTime('');
 setJokerNewScore('');
 setJokerModalStep('select');
 showToast('Joker ZH kijelölés törölve.');
 };

 const handleSaveJokerZh = async (e) => {
 if (e && e.preventDefault) e.preventDefault();
 if (!user || !jokerSubjectId || !jokerAssessmentId || jokerNewScore === '' || isSavingJoker) return;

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
 const batch = writeBatch(db);
 const isSwitchingFromAnotherZh =
 activeJokerInfo && activeJokerInfo.assessment.id !== targetZh.id;

 if (isSwitchingFromAnotherZh && activeJokerInfo.subject.id !== targetSubj.id) {
 const prevSubj = activeJokerInfo.subject;
 const restoredPrevAssessments = (prevSubj.assessments || []).map(a => {
 if (a.id !== activeJokerInfo.assessment.id) return a;
 const { isJokerRewritten, jokerOriginalAchieved, jokerDate: _jd, jokerTime: _jt, ...rest } = a;
 return {
 ...rest,
 achieved: jokerOriginalAchieved !== undefined ? jokerOriginalAchieved : null
 };
 });
 batch.update(doc(db, 'users', user.uid, 'subjects', prevSubj.id), {
 assessments: restoredPrevAssessments
 });
 }

 const updatedTargetAssessments = (targetSubj.assessments || []).map(a => {
 if (isSwitchingFromAnotherZh && activeJokerInfo.subject.id === targetSubj.id && a.id === activeJokerInfo.assessment.id) {
 const { isJokerRewritten, jokerOriginalAchieved, jokerDate: _jd, jokerTime: _jt, ...rest } = a;
 return {
 ...rest,
 achieved: jokerOriginalAchieved !== undefined ? jokerOriginalAchieved : null
 };
 }

 if (a.id === targetZh.id) {
 const origVal = a.isJokerRewritten
 ? (a.jokerOriginalAchieved !== undefined ? a.jokerOriginalAchieved : null)
 : (a.achieved !== undefined && a.achieved !== '' ? a.achieved : null);
 return {
 ...a,
 achieved: parsedNew,
 isJokerRewritten: true,
 jokerOriginalAchieved: origVal,
 jokerDate: normDate,
 jokerTime: normTime
 };
 }
 return a;
 });

 batch.update(doc(db, 'users', user.uid, 'subjects', targetSubj.id), {
 assessments: updatedTargetAssessments
 });

 await batch.commit();

 persistJokerPendingForSemester(selectedSemester, null);

 setSimScores(prev => {
 const copy = { ...prev };
 delete copy[targetZh.id];
 if (activeJokerInfo) delete copy[activeJokerInfo.assessment.id];
 return copy;
 });

 setIsJokerModalOpen(false);
 setJokerModalStep('select');
 showToast(`Joker ZH rögzítve: ${targetSubj.name} — ${targetZh.title} (${formatHu(parsedNew)} p)`);
 } catch (err) {
 alert('Hiba a Joker ZH mentésekor: ' + err.message);
 } finally {
 setIsSavingJoker(false);
 }
 };

 const handleRevertJokerZh = async (subj, assessmentId) => {
 if (!user || !subj || !assessmentId || isSavingJoker) return;
 setIsSavingJoker(true);
 try {
 const updatedAssessments = (subj.assessments || []).map(a => {
 if (a.id !== assessmentId) return a;
 const { isJokerRewritten, jokerOriginalAchieved, jokerDate: _jd, jokerTime: _jt, ...rest } = a;
 return {
 ...rest,
 achieved: jokerOriginalAchieved !== undefined ? jokerOriginalAchieved : null
 };
 });
 await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
 assessments: updatedAssessments
 });
 setSimScores(prev => {
 const copy = { ...prev };
 delete copy[assessmentId];
 return copy;
 });
 setIsJokerModalOpen(false);
 showToast('Joker ZH visszavonva, az eredeti pontszám visszaállítva.');
 } catch (err) {
 alert('Hiba a Joker ZH visszavonásakor: ' + err.message);
 } finally {
 setIsSavingJoker(false);
 }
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

 const isExam = editingSubject.courseKind === 'exam';
 const disablePointCalc = Boolean(editingSubject.disablePointCalc);
 const hasPractice = editingSubject.hasPractice !== false;
 const noAttendance = isExam || disablePointCalc || !hasPractice;
 const hasLectures = !noAttendance && editingSubject.hasLectures !== false;
 const totalClasses = noAttendance ? 0 : Math.max(0, Number(editingSubject.totalClasses) || 0);
 const sessions = noAttendance ? [] : createDefaultSessions(totalClasses, editingSubject.attendanceSessions || []);
 const totalLectures = hasLectures ? totalClasses : 0;
 const lectureSessions = hasLectures ? createDefaultSessions(totalLectures, editingSubject.lectureAttendanceSessions || []) : [];
 const targetSem = (editingSubject.semester || '').trim() || semesters[0] || getCurrentSemesterCode();

 let finalBuckets = editingSubject.customBuckets || [];
 let finalAssessments = editingSubject.assessments || [];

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
 title: 'Vizsga',
 date: fallbackItem?.date || '',
 time: fallbackItem?.time || '',
 max: 100,
 achieved: fallbackItem?.achieved !== undefined ? fallbackItem.achieved : null
 }
 ];
 }
 }

 const payload = {
 id,
 semester: targetSem,
 courseKind: isExam ? 'exam' : 'regular',
 courseType: editingSubject.courseType || 'mandatory',
 disablePointCalc,
 isFailed: disablePointCalc
 ? (editingSubject.manualGrade === '1' ? true : (editingSubject.manualGrade && editingSubject.manualGrade !== '1' ? false : Boolean(editingSubject.isFailed)))
 : Boolean(editingSubject.isFailed),
 name: editingSubject.name.trim(),
 credits: Number(editingSubject.credits) || 0,
 alairasMin: isExam ? 0 : (Number(editingSubject.alairasMin) || 0),
 megajanlottMin: isExam
 ? 59.5
 : (editingSubject.megajanlottMin === '' || editingSubject.megajanlottMin === undefined
 ? 60
 : Number(editingSubject.megajanlottMin)),
 megajanlottMinZH: isExam ? 0 : (Number(editingSubject.megajanlottMinZH) || 0),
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
 minAttendanceMegajanlott: noAttendance
 ? 0
 : (editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined
 ? calcMinAttendanceFromPct(totalClasses, editingSubject.minAttendanceMegajanlottPct)
 : (Number(editingSubject.minAttendanceMegajanlott) || 0)),
 minAttendanceMegajanlottPct: noAttendance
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
 bucketModal ||
 itemModal ||
 isSemesterModalOpen ||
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
 isStatsModalOpen ||
 isInstallGuideOpen ||
 mustAcceptGdpr ||
 isGdprModalOpen ||
 mustSelectMajor ||
 isMajorSelectModalOpen ||
 isNoticeboardOpen ||
 Boolean(activeNoticePopup) ||
 isCountdownModalOpen
 );

 useEffect(() => {
 if (!isAnyModalOpen && !(activeView === 'menu' && isEditingNickname) && !(activeView === 'subject' && activeSubject)) return;

 const handleModalKeyDown = (e) => {
 if (e.isComposing) return;

 if (e.key === 'Escape') {
 e.preventDefault();
 if (mustAcceptGdpr || mustSelectMajor) return;
 if (!isAnyModalOpen && activeView === 'menu' && isEditingNickname) {
 setIsEditingNickname(false);
 return;
 }
 if (isMajorSelectModalOpen && !isSavingMajor) { setIsMajorSelectModalOpen(false); return; }
 if (activeNoticePopup) { handleMarkNoticeAsRead(activeNoticePopup.id); return; }
 if (isNoticeboardOpen) { setIsNoticeboardOpen(false); setIsAddingNotice(false); return; }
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
 if (itemModal) { setItemModal(null); return; }
 if (bucketModal) { setBucketModal(null); return; }
 if (isSubjectModalOpen) {
 setIsSubjectModalOpen(false);
 setSelectedSubjectMajorId(null);
 setSubjectWizardStep(1);
 setSubjectModalMode('choice');
 return;
 }
 if (isJokerModalOpen && !isSavingJoker) { setIsJokerModalOpen(false); return; }
 if (isCustomSortModalOpen) { setIsCustomSortModalOpen(false); return; }
 if (isAvgCalcOpen) { setIsAvgCalcOpen(false); return; }
 if (isDegreeCreditsModalOpen) { setIsDegreeCreditsModalOpen(false); return; }
 if (isThresholdModalOpen) { setIsThresholdModalOpen(false); return; }
 if (isCountdownModalOpen && !isSavingCountdown) { setIsCountdownModalOpen(false); return; }
 if (isNotifSettingsModalOpen && !isSavingNotifPrefs) { setIsNotifSettingsModalOpen(false); return; }
 if (isPastSemestersWizardOpen && !isSavingPastSemesters) { setIsPastSemestersWizardOpen(false); return; }
 if (isSemesterModalOpen) { setIsSemesterModalOpen(false); return; }
 if (editingSemesterOldName && !isUpdatingSemester) { setEditingSemesterOldName(null); return; }
 if (semesterToDelete && !isDeletingSemester) { setSemesterToDelete(null); return; }
 if (isInstallGuideOpen) { setIsInstallGuideOpen(false); return; }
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
 if (isNoticeboardOpen && !isAddingNotice) {
 e.preventDefault();
 setIsNoticeboardOpen(false);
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
  if (isSubjectModalOpen) depth += 1;
  if (itemModal) depth += 1;
  if (bucketModal) depth += 1;
  if (itemCustomSortModal) depth += 1;
  if (isCustomSortModalOpen) depth += 1;
  if (isTimetableImportModalOpen) depth += 1;
  if (isPastSemestersWizardOpen) depth += 1;
  if (excelImportTargetSemCode) depth += 1;
  if (isSemesterModalOpen) depth += 1;
  if (editingSemesterOldName) depth += 1;
  if (semesterToDelete) depth += 1;
  if (isDegreeCreditsModalOpen) depth += 1;
  if (isThresholdModalOpen) depth += 1;
  if (isCountdownModalOpen) depth += 1;
  if (isNotifSettingsModalOpen) depth += 1;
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
   if (mustAcceptGdpr || mustSelectMajor) {
    window.history.pushState({ bgeNavDepth: 1 }, '');
    return;
   }

   isHandlingPopStateRef.current = true;
   historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);

   if (excelImportTargetSemCode && !isParsingExcel) { setExcelImportTargetSemCode(null); return; }
   if (itemCustomSortModal) { setItemCustomSortModal(null); return; }
   if (itemModal) { setItemModal(null); return; }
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
   if (isJokerModalOpen && !isSavingJoker) {
    if (jokerModalStep === 'score' && !pendingJokerInfo) {
     setJokerModalStep('select');
     return;
    }
    setIsJokerModalOpen(false);
    return;
   }
   if (isPastSemestersWizardOpen && !isSavingPastSemesters) {
    if (wizardStepIndex > 0) {
     setWizardStepIndex(prev => Math.max(0, prev - 1));
     return;
    }
    setIsPastSemestersWizardOpen(false);
    return;
   }
   if (isMajorSelectModalOpen && !isSavingMajor) { setIsMajorSelectModalOpen(false); return; }
   if (activeNoticePopup) { handleMarkNoticeAsRead(activeNoticePopup.id); return; }
   if (isNoticeboardOpen) { setIsNoticeboardOpen(false); setIsAddingNotice(false); return; }
   if (isGdprModalOpen) { setIsGdprModalOpen(false); return; }
   if (isCustomSortModalOpen) { setIsCustomSortModalOpen(false); return; }
   if (isAvgCalcOpen) { setIsAvgCalcOpen(false); return; }
   if (isDegreeCreditsModalOpen) { setIsDegreeCreditsModalOpen(false); return; }
   if (isThresholdModalOpen) { setIsThresholdModalOpen(false); return; }
   if (isCountdownModalOpen && !isSavingCountdown) { setIsCountdownModalOpen(false); return; }
   if (isNotifSettingsModalOpen && !isSavingNotifPrefs) { setIsNotifSettingsModalOpen(false); return; }
   if (isSemesterModalOpen) { setIsSemesterModalOpen(false); return; }
   if (editingSemesterOldName && !isUpdatingSemester) { setEditingSemesterOldName(null); return; }
   if (semesterToDelete && !isDeletingSemester) { setSemesterToDelete(null); return; }
   if (isInstallGuideOpen) { setIsInstallGuideOpen(false); return; }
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

 const openItemEditorModal = (modalState) => {
 if (!itemModal) {
 captureScrollBeforeOverlay(modalState?.id || null);
 }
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
 const updatePayload = {
 autoExamScore: parsedAchieved,
 autoExamDate: itemModal.date || '',
 autoExamTime: normalizedAutoExamTime
 };
 if (parsedAchieved !== null && parsedAchieved >= 59.5 && activeSubject.isFailed) {
 updatePayload.isFailed = false;
 }
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), updatePayload);
 }
 setItemModal(null);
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

 const parsedMax = activeSubject.courseKind === 'exam'
 ? 100
 : (itemModal.max === '' || itemModal.max === null || itemModal.max === undefined
 ? null
 : Number(itemModal.max));
 const parsedBonus = (activeSubject.courseKind !== 'exam' && itemModal.category === 'ZH' && itemModal.bonusPoints !== '' && itemModal.bonusPoints !== null && itemModal.bonusPoints !== undefined)
 ? Number(itemModal.bonusPoints)
 : null;

 if (isSim && itemModal.id) {
 setSimScores(prev => ({
 ...prev,
 [itemModal.id]: parsedAchieved === null ? undefined : parsedAchieved
 }));
 setItemModal(null);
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
 const isCompletingPendingJokerHere = Boolean(
 !isSim &&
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
 ...(itemModal.category === 'ZH' && activeSubject.courseKind !== 'exam' ? { bonusPoints: parsedBonus } : {}),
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
 if (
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
 setItemModal(null);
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
 setItemModal(null);
 showToast('Tétel törölve.');
 }
 };

 const handleRewriteExam = async (subj) => {
 if (!user || !subj) return;
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const now = Date.now();
 const rand = () => Math.random().toString(36).slice(2, 6);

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

  const nextAttemptNum = existing.length + 1;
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
   date: '',
   time: '',
   max: 100,
   achieved: null,
   attemptNumber: nextAttemptNum
  };

  const updatedAssessments = [newExamAttempt, archivedCurrent, ...existing.slice(1)];

  if (isSim) {
   setSimScores(prev => {
    const next = { ...prev };
    delete next[currentActive.id];
    delete next[newExamAttempt.id];
    return next;
   });
   showToast('Szimulátor módban a vizsga újraírása csak valós adatbázis-mentéssel rögzíthető.');
   return;
  }

  await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
   assessments: updatedAssessments,
   isFailed: false
  });

  showToast(`${nextAttemptNum}. vizsgaalkalom létrehozva! Add meg az új vizsga dátumát és időpontját.`);
  return;
 }

 // Automatic exam mode ('needsAutoExam') on regular courses
 if (!st.needsAutoExam || !st.canRewriteAutoExam) return;
 const history = Array.isArray(subj.autoExamHistory) ? subj.autoExamHistory : [];
 if (history.length >= 2) {
  showToast('A BGE szabályzata szerint maximum 3 alkalommal lehet vizsgázni.');
  return;
 }

 const currentAttemptNum = history.length + 1;
 const nextAttemptNum = currentAttemptNum + 1;
 const effAutoScore = getEffectiveScore({ id: `auto_exam_${subj.id}`, achieved: subj.autoExamScore });
 const archivedEntry = {
  id: `auto_exam_hist_${now}_${rand()}`,
  attemptNumber: currentAttemptNum,
  title: `${currentAttemptNum}. vizsga`,
  achieved: Number(effAutoScore),
  max: 100,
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
  autoExamDate: '',
  autoExamTime: '',
  isFailed: false
 });

 showToast(`${nextAttemptNum}. vizsgaalkalom létrehozva! Válaszd ki az új vizsga dátumát és időpontját.`);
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
 const updated = baseSessions.map((s, idx) =>
  idx === sessionIdx ? { ...s, ...changes } : { ...s }
 );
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
 const updated = baseLectureSessions.map((s, idx) =>
  idx === sessionIdx ? { ...s, ...changes } : { ...s }
 );
 await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
 lectureAttendanceSessions: updated
 });
 };

 const subjectsMissingAttendanceDates = useMemo(() => {
  return semesterSubjects.filter((subj) => {
   if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return false;
   const pracTotal = Math.max(Number(subj.totalClasses) || 0, toArraySafe(subj.attendanceSessions).length);
   const pracSessions = createDefaultSessions(pracTotal, toArraySafe(subj.attendanceSessions));
   const missingPractice = pracTotal > 0 && pracSessions.some(s => !s?.date || !String(s.date).trim());

   const hasLec = subj.hasLectures !== false;
   const lecTotal = hasLec ? Math.max(Number(subj.totalLectures) || 0, pracTotal, toArraySafe(subj.lectureAttendanceSessions).length) : 0;
   const lecSessions = hasLec ? createDefaultSessions(lecTotal, toArraySafe(subj.lectureAttendanceSessions)) : [];
   const missingLecture = hasLec && lecTotal > 0 && lecSessions.some(s => !s?.date || !String(s.date).trim());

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
       status: preservedStatus
      };
     }
     return {
      id: ex?.id || `${prefix}_${idx + 1}_${now}_${Math.random().toString(36).slice(2, 6)}`,
      index: idx + 1,
      date: ex?.date || '',
      time: ex?.time || '',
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

 totalPracticePresent += pPres;
 totalPracticeAbsent += pAbs;
 totalPracticeClasses += pTot;

 const minAttAlairasVal = Number(st.minAttAlairas) || 0;
 const minAttMegajanlottVal = Number(st.minAttMegajanlott) || 0;
 const hasReachedMegajanlottAttendance = pTot > 0 && minAttMegajanlottVal > 0 && pPres >= minAttMegajanlottVal;
 const hasReachedAlairasAttendance = pTot > 0 && minAttAlairasVal > 0 && pPres >= minAttAlairasVal;

 practiceRows.push({
 id: subj.id,
 name: subj.name || 'Névtelen tárgy',
 practicePresent: pPres,
 practiceAbsent: pAbs,
 practiceRemaining: pRem,
 practiceTotal: pTot,
 practicePresentPct: pTot > 0 ? Math.min(100, Math.max(0, Math.round((pPres / pTot) * 100))) : null,
 practiceAbsentPct: pTot > 0 ? Math.min(100, Math.max(0, Math.round((pAbs / pTot) * 100))) : 0,
 minAttAlairas: minAttAlairasVal,
 minAttMegajanlott: minAttMegajanlottVal,
 hasReachedAlairasAttendance,
 hasReachedMegajanlottAttendance,
 attendanceAlairasPossible: Boolean(st.attendanceAlairasPossible)
 });

 if (st.hasLectures) {
 const lPres = Number(st.lecturePresentCount) || 0;
 const lAbs = Number(st.lectureAbsentCount) || 0;
 const lTot = Math.max(Number(st.totalLectures) || 0, pTot, toArraySafe(subj.lectureAttendanceSessions).length);
 const lRem = Math.max(0, lTot - lPres - lAbs);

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
 lecturePresentPct: lTot > 0 ? Math.min(100, Math.max(0, Math.round((lPres / lTot) * 100))) : null,
 lectureAbsentPct: lTot > 0 ? Math.min(100, Math.max(0, Math.round((lAbs / lTot) * 100))) : 0
 });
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
 }, [semesterSubjects, subjectStatsMap]);

 const semesterZhSummary = useMemo(() => {
 let totalEarned = 0;
 let totalMax = 0;
 let gradedZhCount = 0;
 let totalZhCount = 0;
 const rows = [];

 semesterSubjects.forEach((subj) => {
 if (!subj || subj.courseKind === 'exam' || subj.disablePointCalc) return;
 const zhs = toArraySafe(subj.assessments).filter(a => a && a.category === 'ZH');
 if (zhs.length === 0) return;

 const items = zhs.map((zh, zIdx) => {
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

 return {
 id: zh.id || `zh_${subj.id}_${zIdx}`,
 title: zh.title || `${zIdx + 1}. ZH`,
 hasScore,
 earned,
 maxPts,
 pct
 };
 });

 const subjEarned = items.reduce((acc, it) => acc + (it.hasScore ? it.earned : 0), 0);
 const subjMax = items.reduce((acc, it) => acc + (it.maxPts && it.maxPts > 0 ? it.maxPts : 0), 0);
 const subjGradedCount = items.filter(it => it.hasScore).length;
 const subjPct = (subjMax > 0 && subjGradedCount > 0)
 ? Math.min(100, Math.max(0, +((subjEarned / subjMax) * 100).toFixed(1)))
 : null;

 rows.push({
 id: subj.id,
 name: subj.name || 'Névtelen tárgy',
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
 }, [semesterSubjects, isSim, simScores]);

 const [isTodayBoxCollapsed, setIsTodayBoxCollapsed] = useState(false);
 const [todayScoreDrafts, setTodayScoreDrafts] = useState({});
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
   .sort((a, b) => Number(a.targetAtMs) - Number(b.targetAtMs))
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

 useEffect(() => {
  if (!hasVisibleCountdowns) return;
  setCountdownNowMs(Date.now());
  const timerId = setInterval(() => {
   setCountdownNowMs(Date.now());
  }, 1000);
  return () => clearInterval(timerId);
 }, [hasVisibleCountdowns, visibleCountdowns.length]);

 const getCountdownDateAndTime = (cfg) => {
  if (!cfg) return { dateIso: '', time: '' };
  let dateIso = normalizeDateToIso(cfg.targetDate);
  let time = normalizeTimeHHMM(cfg.targetTime, '');
  if ((!dateIso || !time) && typeof cfg.targetAtMs === 'number' && !isNaN(cfg.targetAtMs)) {
   const d = new Date(cfg.targetAtMs);
   if (!dateIso) {
    dateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
   }
   if (!time) {
    time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
   }
  }
  return { dateIso, time };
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
   const { dateIso: cDateIso, time: cTime } = getCountdownDateAndTime(cfg);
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

 const todayCompletedCount = useMemo(
  () => todayDueItems.filter(it => it.isCompleted).length,
  [todayDueItems]
 );

 const prevTodayAllCompletedRef = useRef(false);
 useEffect(() => {
  const totalToday = todayDueItems.length;
  const allCompleted = totalToday > 0 && todayCompletedCount === totalToday;

  if (allCompleted && !prevTodayAllCompletedRef.current) {
   setIsTodayBoxCollapsed(true);
  } else if (!allCompleted && prevTodayAllCompletedRef.current) {
   setIsTodayBoxCollapsed(false);
  }

  prevTodayAllCompletedRef.current = allCompleted;
 }, [todayDueItems.length, todayCompletedCount]);

 // Sync today's reminder schedule to Firestore (so Firebase Cloud Functions can also send background web-push when the app is closed)
 useEffect(() => {
  if (!user || !userDataLoaded) return;
  const currentIso = getTodayIsoLocal();
  const untimedMins = parseTimeHHMMToMinutes(untimedReminderTime) ?? (8 * 60);
  const leadMins = Math.max(0, Number(timedLeadMinutes) || 0);

  const scheduledEntries = todayDueItems
   .filter((it) => it && it.kind !== 'countdown')
   .map((it) => {
   const eventDateIso = it.dateIso || currentIso;
   const isAwaiting = Boolean(
    it.isAwaitingGrading ||
    (!it.isCompleted && eventDateIso < currentIso && it.kind !== 'attendance_practice' && it.kind !== 'attendance_lecture')
   );
   const eventStartMins = (!isAwaiting && it.time) ? parseTimeHHMMToMinutes(it.time) : null;
   const triggerMins = eventStartMins !== null
    ? Math.max(0, eventStartMins - leadMins)
    : untimedMins;
   const dateStrHu = eventDateIso ? `${eventDateIso.replace(/-/g, '.')}.` : 'korábbi';
   const isJoker = it.kind === 'joker_zh';
   const isExam = it.kind === 'auto_exam' || it.badgeLabel === 'Vizsga';
   const isBonus = it.kind === 'assessment' && it.category === 'Pluszpont';
   const isZh = it.kind === 'assessment' && it.category === 'ZH';
   const notificationTitle = isAwaiting
    ? (isJoker
      ? `👑 Joker ZH eredményre vár: ${it.subjectName}`
      : isExam
       ? `🎓 Vizsga eredményre vár: ${it.subjectName}`
       : isZh
        ? `📝 ZH eredményre vár: ${it.subjectName}`
        : isBonus
         ? `⭐ Pluszpont eredményre vár: ${it.subjectName}`
         : `📌 ${it.badgeLabel || 'Tétel'} eredményre vár: ${it.subjectName}`)
    : (isJoker
      ? `👑 Ma esedékes Joker ZH: ${it.subjectName}`
      : `📅 Ma esedékes: ${it.subjectName}`);
   const notificationBody = isAwaiting
    ? `A(z) ${it.title} (${dateStrHu}) eredményét még nem rögzítetted!`
    : `${it.title} (${it.badgeLabel}) — ma esedékes!`;

   return {
    key: it.key,
    date: currentIso,
    eventDate: eventDateIso,
    subjectName: it.subjectName,
    title: it.title,
    badgeLabel: it.badgeLabel,
    eventTime: isAwaiting ? '' : (it.time || ''),
    triggerTime: formatMinutesToHHMM(triggerMins),
    triggerMinutesOfDay: triggerMins,
    isAwaitingGrading: isAwaiting,
    statusLabel: isAwaiting ? 'Eredményre vár' : 'Ma esedékes',
    notificationTitle,
    notificationBody,
    isCompleted: Boolean(it.isCompleted)
   };
  });

  // Add today's active countdown milestones (1d, 1h, 15m, 0m) so the background push worker sends them even when the app is closed
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const ONE_HOUR_MS = 60 * 60 * 1000;
  const FIFTEEN_MIN_MS = 15 * 60 * 1000;

  (visibleCountdowns || []).forEach((cfg) => {
   const targetAtMs = Number(cfg.targetAtMs);
   const startedAtMs = Number(cfg.startedAtMs) || targetAtMs;
   if (isNaN(targetAtMs)) return;

   const totalDurationMs = Math.max(0, targetAtMs - startedAtMs);
   const cId = cfg.id || String(targetAtMs);
   const title = cfg.title || 'Visszaszámláló';
   const targetLabel = formatCountdownTargetHu(cfg);
   const { dateIso: cDateIso, time: cTime } = getCountdownDateAndTime(cfg);

   const milestones = [];
   if (totalDurationMs >= ONE_DAY_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_1d_${cId}`,
     atMs: targetAtMs - ONE_DAY_MS,
     subTitle: '1 nap múlva lejár',
     notifTitle: `⏳ 1 nap múlva lejár: ${title}`,
     notifBody: `Kevesebb mint 24 óra van hátra (${targetLabel}).`
    });
   }
   if (totalDurationMs >= ONE_HOUR_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_1h_${cId}`,
     atMs: targetAtMs - ONE_HOUR_MS,
     subTitle: '1 óra múlva lejár',
     notifTitle: `⏰ 1 óra múlva lejár: ${title}`,
     notifBody: `Kevesebb mint 1 óra van hátra (${targetLabel}).`
    });
   }
   if (totalDurationMs >= FIFTEEN_MIN_MS - 60000) {
    milestones.push({
     tag: `bge_countdown_15m_${cId}`,
     atMs: targetAtMs - FIFTEEN_MIN_MS,
     subTitle: '15 perc múlva lejár',
     notifTitle: `🔔 15 perc múlva: ${title}`,
     notifBody: `Mindjárt itt az idő! Lejárat: ${targetLabel}.`
    });
   }
   milestones.push({
    tag: `bge_countdown_0m_${cId}`,
    atMs: targetAtMs,
    subTitle: 'Visszaszámláló lejárta',
    notifTitle: `🚨 Elérkezett az idő: ${title}`,
    notifBody: `A visszaszámláló lejárt (${targetLabel})!`
   });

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

  setDoc(
   doc(db, 'users', user.uid, 'settings', 'dailyReminders'),
   {
    uid: user.uid,
    date: currentIso,
    enabled: Boolean(notifEnabled),
    untimedReminderTime,
    timedLeadMinutes: leadMins,
    items: scheduledEntries,
    updatedAtMs: Date.now()
   },
   { merge: true }
  ).catch(() => {});
 }, [user, userDataLoaded, todayDueItems, visibleCountdowns, todayIso, notifEnabled, untimedReminderTime, timedLeadMinutes]);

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

   // 1) Group untimed items strictly scheduled for TODAY at untimedReminderTime (excluding awaiting items & Joker ZH)
   const untimedDueNow = todayDueItems.filter(it => {
    if (it.isCompleted || isItemAwaitingToday(it) || it.kind === 'joker_zh') return false;
    if (it.dateIso && it.dateIso !== currentIso) return false;
    const startMins = it.time ? parseTimeHHMMToMinutes(it.time) : null;
    return startMins === null;
   });

   if (untimedDueNow.length > 0 && nowMins >= untimedTargetMins && nowMins <= untimedTargetMins + 180) {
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

   // 1b) Awaiting grading reminders for ALL past ZHs, exams, Joker ZHs, Pluszponts, and Egyéb items (+ untimed today Joker ZH)
   todayDueItems.forEach((it) => {
    if (it.isCompleted) return;

    if (isItemAwaitingToday(it)) {
     if (nowMins >= untimedTargetMins) {
      const dateStrHu = it.dateIso ? `${it.dateIso.replace(/-/g, '.')}.` : 'korábbi';
      const isJoker = it.kind === 'joker_zh';
      const isExam = it.kind === 'auto_exam' || it.badgeLabel === 'Vizsga';
      const isBonus = it.kind === 'assessment' && it.category === 'Pluszpont';
      const isZh = it.kind === 'assessment' && it.category === 'ZH';
      const notifTitle = isJoker
       ? `👑 Joker ZH eredményre vár: ${it.subjectName}`
       : isExam
        ? `🎓 Vizsga eredményre vár: ${it.subjectName}`
        : isZh
         ? `📝 ZH eredményre vár: ${it.subjectName}`
         : isBonus
          ? `⭐ Pluszpont eredményre vár: ${it.subjectName}`
          : `📌 ${it.badgeLabel || 'Tétel'} eredményre vár: ${it.subjectName}`;
      dispatchSystemNotification({
       tag: isJoker
        ? `bge_joker_awaiting_${currentIso}_${it.key}`
        : `bge_awaiting_${currentIso}_${it.key}`,
       title: notifTitle,
       body: `A(z) ${it.title} (${dateStrHu}) eredményét még nem rögzítetted!`
      });
     }
     return;
    }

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

   // 2) Timed items strictly scheduled for TODAY: fire timedLeadMinutes before start time
   todayDueItems.forEach((it) => {
    if (it.isCompleted || isItemAwaitingToday(it) || !it.time) return;
    if (it.dateIso && it.dateIso !== currentIso) return;
    const startMins = parseTimeHHMMToMinutes(it.time);
    if (startMins === null) return;
    const triggerMins = Math.max(0, startMins - leadMins);

    if (nowMins >= triggerMins && nowMins <= startMins + 5) {
     const minsUntil = startMins - nowMins;
     const whenText = minsUntil > 0
      ? `${minsUntil} perc múlva (${it.time}-kor) kezdődik`
      : `Most (${it.time}-kor) kezdődik`;
     dispatchSystemNotification({
      tag: `bge_timed_${currentIso}_${it.key}_${leadMins}`,
      title: `⏰ ${it.badgeLabel}: ${it.subjectName}`,
      body: `${it.title} — ${whenText}!`
     });
    }
   });
  };

  checkDueRemindersNow();
  const intervalId = setInterval(checkDueRemindersNow, 20 * 1000);
  const onVis = () => {
   if (document.visibilityState === 'visible') checkDueRemindersNow();
  };
  document.addEventListener('visibilitychange', onVis);

  return () => {
   clearInterval(intervalId);
   document.removeEventListener('visibilitychange', onVis);
  };
 }, [user, notifEnabled, notifPermissionState, todayDueItems, todayIso, untimedReminderTime, timedLeadMinutes]);



 const formatCountdownTargetHu = (cfg) => {
  if (!cfg) return '';
  const dateIso = normalizeDateToIso(cfg.targetDate);
  const timeStr = normalizeTimeHHMM(cfg.targetTime, '');
  if (dateIso) {
   return `${dateIso.replace(/-/g, '.')}.${timeStr ? ` ${timeStr}` : ''}`;
  }
  if (typeof cfg.targetAtMs === 'number' && !isNaN(cfg.targetAtMs)) {
   const d = new Date(cfg.targetAtMs);
   const y = d.getFullYear();
   const m = String(d.getMonth() + 1).padStart(2, '0');
   const day = String(d.getDate()).padStart(2, '0');
   const hh = String(d.getHours()).padStart(2, '0');
   const mm = String(d.getMinutes()).padStart(2, '0');
   return `${y}. ${m}. ${day}. ${hh}:${mm}`;
  }
  return '';
 };

 const formatCountdownRemaining = (remainingMs) => {
  const safeMs = Math.max(0, Number(remainingMs) || 0);
  const totalSec = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return {
   days,
   hours,
   mins,
   secs,
   fullText: days > 0 ? `${days} nap ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`,
   compactText: days > 0 ? `${days}n ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`
  };
 };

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
    if (remainingMs <= 0) {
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
  setCountdownDateDraft(iso);
  setCountdownTimeDraft('12:00');
  setCountdownAudienceDraft('all');
 };

 const handleOpenCountdownModal = (targetCountdown = null) => {
  if (!isAdmin) return;
  if (targetCountdown && targetCountdown.id) {
   setEditingCountdownId(targetCountdown.id);
   setCountdownTitleDraft(targetCountdown.title || '');
   setCountdownDateDraft(normalizeDateToIso(targetCountdown.targetDate) || getTodayIsoLocal());
   setCountdownTimeDraft(normalizeTimeHHMM(targetCountdown.targetTime, '12:00'));
   setCountdownAudienceDraft(targetCountdown.targetAudience === 'gazdinfo' ? 'gazdinfo' : 'all');
  } else {
   resetCountdownFormDraft();
  }
  setIsCountdownModalOpen(true);
 };

 const handleSaveCountdown = async (e) => {
  if (e && e.preventDefault) e.preventDefault();
  if (!isAdmin || isSavingCountdown) return;
  const trimmedTitle = countdownTitleDraft.trim();
  const dateIso = normalizeDateToIso(countdownDateDraft);
  const timeNorm = normalizeTimeHHMM(countdownTimeDraft, '');
  if (!trimmedTitle || !dateIso || !timeNorm) return;

  if (!editingCountdownId && activeCountdowns.length >= MAX_ACTIVE_COUNTDOWNS) {
   alert(`Egyszerre legfeljebb ${MAX_ACTIVE_COUNTDOWNS} visszaszámláló futhat. Előbb állíts le vagy okézz le egy meglévőt!`);
   return;
  }

  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = timeNorm.split(':').map(Number);
  const targetAtMs = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
  if (isNaN(targetAtMs)) return;

  const nowMs = Date.now();
  if (targetAtMs <= nowMs) {
   alert('Kérlek, jövőbeli dátumot és időpontot adj meg a visszaszámláló lejáratához!');
   return;
  }

  setIsSavingCountdown(true);
  try {
   const audience = countdownAudienceDraft === 'gazdinfo' ? 'gazdinfo' : 'all';
   const countdownId = editingCountdownId || `countdown_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;
   const newCountdownObj = {
    id: countdownId,
    active: true,
    acknowledgedByAdmin: false,
    title: trimmedTitle,
    targetDate: dateIso,
    targetTime: timeNorm,
    targetAtMs,
    startedAtMs: nowMs,
    targetAudience: audience,
    milestonesMs: {
     before1d: targetAtMs - 24 * 60 * 60 * 1000,
     before1h: targetAtMs - 60 * 60 * 1000,
     before15m: targetAtMs - 15 * 60 * 1000,
     atEvent: targetAtMs
    },
    createdBy: user?.email || CREATOR_EMAIL,
    updatedAtMs: nowMs
   };

   const updatedItems = editingCountdownId
    ? activeCountdowns.map((item) => (item.id === editingCountdownId ? newCountdownObj : item))
    : [...activeCountdowns, newCountdownObj].slice(0, MAX_ACTIVE_COUNTDOWNS);

   await setDoc(doc(db, 'appConfig', 'countdown'), {
    items: updatedItems,
    maxCount: MAX_ACTIVE_COUNTDOWNS,
    active: updatedItems.length > 0,
    updatedAt: serverTimestamp(),
    updatedAtMs: nowMs
   });

   resetCountdownFormDraft();
   setIsCountdownModalOpen(false);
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

 const handleTodayAttendanceToggle = async (subjectId, sessionKind, sessionIdx, targetStatus) => {
  if (!user) return;
  const subj = subjects.find(s => s.id === subjectId);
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

  setSavingTodayItemKey(itemKey);
  try {
   await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), {
    [fieldName]: updated
   });
  } catch (err) {
   alert('Hiba a jelenlét mentésekor: ' + err.message);
  } finally {
   setSavingTodayItemKey(null);
  }
 };

 const handleTodayAssessmentScoreSave = async (subjectId, assessmentId, rawInput, itemKind = null, itemKeyOverride = null) => {
  if (!user) return;
  const subj = subjects.find(s => s.id === subjectId);
  if (!subj) return;

  const trimmed = String(rawInput ?? '').trim();
  const parsedVal = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
  if (trimmed !== '' && isNaN(parsedVal)) {
   showToast('Érvénytelen pontszám!');
   return;
  }

  const isAutoExamTarget = String(assessmentId || '').startsWith('auto_exam_');
  const itemKey = itemKeyOverride || (isAutoExamTarget ? `autoexam_${subjectId}` : `assess_${subjectId}_${assessmentId}`);

  if (isSim) {
   setSimScores(prev => ({
    ...prev,
    [assessmentId]: parsedVal === null ? undefined : parsedVal
   }));
   setTodayScoreDrafts(prev => {
    const next = { ...prev };
    delete next[itemKey];
    delete next[assessmentId];
    return next;
   });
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
    await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), updatePayload);
    setTodayScoreDrafts(prev => {
     const next = { ...prev };
     delete next[assessmentId];
     return next;
    });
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

   const subjSem = subj.semester || selectedSemester;
   const subjCanonSem = getCanonicalSemesterCode(subjSem);
   const pendingForSubjSem =
    (subjSem && jokerPendingBySem[subjSem]) ||
    (subjCanonSem && jokerPendingBySem[subjCanonSem]) ||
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
   const isCompletingPendingJokerHere = Boolean(isPendingJokerMatch && parsedVal !== null);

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

   await updateDoc(doc(db, 'users', user.uid, 'subjects', subj.id), updatePayload);
   if (isCompletingPendingJokerHere) {
    persistJokerPendingForSemester(subjSem, null);
   }

   setTodayScoreDrafts(prev => {
    const next = { ...prev };
    delete next[itemKey];
    delete next[assessmentId];
    return next;
   });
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
 };

 const handleReloadForUpdate = async () => {
 if (isReloadingApp) return;
 setIsReloadingApp(true);
 try {
 localStorage.removeItem(TEMPLATES_CACHE_KEY);
 localStorage.removeItem(RELEASES_CACHE_KEY);
 if ('serviceWorker' in navigator) {
 const regs = await navigator.serviceWorker.getRegistrations();
 await Promise.all(regs.map(r => r.update().catch(() => {})));
 }
 } catch {
 // ignore
 }
 window.location.reload();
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
 ? 'bg-black text-slate-100 bge-glass-dark bge-oled-mode'
 : darkMode
 ? 'bg-slate-950 text-slate-100 bge-glass-dark'
 : 'bg-slate-100 text-slate-800 bge-glass-light';
 const bgCard = isOledMode
 ? 'bg-black border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
 : darkMode
 ? 'bg-slate-900/42 border-white/16 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_rgba(0,0,0,0.38)]'
 : 'bg-white/44 border-white/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_rgba(15,23,42,0.08)]';
 const bgSubCard = isOledMode
 ? 'bg-neutral-950 border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
 : darkMode
 ? 'bg-slate-800/36 border-white/12 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
 : 'bg-white/38 border-white/70 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]';
 const modalBackdrop = isOledMode
 ? 'bg-black text-slate-100 bge-glass-dark bge-oled-mode'
 : darkMode
 ? 'bg-slate-950 text-slate-100 bge-glass-dark'
 : 'bg-slate-100 text-slate-800 bge-glass-light';
 const modalCard = isOledMode
 ? 'bg-black md:bg-black md:border-white/15 md:shadow-[0_24px_70px_rgba(0,0,0,0.95)] text-slate-100'
 : darkMode
 ? 'bg-slate-950 md:bg-slate-900/72 md:border-white/15 md:backdrop-blur-2xl md:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_24px_70px_rgba(0,0,0,0.65)] text-slate-100'
 : 'bg-slate-100 md:bg-white/78 md:border-white/85 md:backdrop-blur-2xl md:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_24px_60px_rgba(15,23,42,0.14)] text-slate-800';
 const modalHeader = isOledMode
 ? 'bg-black text-white border-b border-white/12'
 : darkMode
 ? 'bg-slate-900/58 text-white border-b border-white/12 backdrop-blur-xl'
 : 'bg-white/58 text-slate-900 border-b border-slate-200/80 backdrop-blur-xl';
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
 ? 'bg-neutral-950 border-white/15 text-white placeholder-slate-500 focus:border-amber-400 text-base sm:text-sm'
 : darkMode
 ? 'bg-slate-900/45 border-white/15 text-white placeholder-slate-400 backdrop-blur-md focus:border-amber-400 text-base sm:text-sm'
 : 'bg-white/62 border-slate-300/75 text-slate-900 placeholder-slate-400 backdrop-blur-md focus:border-amber-400 text-base sm:text-sm';


 const renderCountdownBanner = (extraMarginClass = 'mb-4 sm:mb-5') => {
  const isAllowedCountdownView =
   !isAnyModalOpen &&
   (activeView === 'home' ||
    activeView === 'calendar' ||
    (activeView === 'semester' &&
     (isCurrentSemester(selectedSemester) || selectedSemester === currentTargetSemester)));
  if (!isAllowedCountdownView || !hasVisibleCountdowns || visibleCountdowns.length === 0) return null;

  return (
   <section className={`${extraMarginClass} space-y-2.5`}>
    {visibleCountdowns.map((cfg) => {
     const cId = cfg.id;
     const targetAtMs = Number(cfg.targetAtMs);
     const startedAtMs = Number(cfg.startedAtMs) || (targetAtMs - 1000);
     const totalDurationMs = Math.max(1000, targetAtMs - startedAtMs);
     const remainingMs = Math.max(0, targetAtMs - countdownNowMs);
     const isExpired = countdownNowMs >= targetAtMs;
     const elapsedPct = isExpired
      ? 100
      : Math.min(100, Math.max(0, ((totalDurationMs - remainingMs) / totalDurationMs) * 100));
     const isUrgent = !isExpired && remainingMs <= 60 * 60 * 1000;
     const formatted = formatCountdownRemaining(remainingMs);
     const targetLabel = formatCountdownTargetHu(cfg);
     const audienceLabel = cfg.targetAudience === 'gazdinfo' ? 'Gazdinfó' : 'Mindenki';
     const collapsed = isCountdownItemCollapsed(cId);
     const isAckingThis = acknowledgingCountdownId === cId;

     const borderTone = isExpired
      ? darkMode
       ? 'border-emerald-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_rgba(16,185,129,0.22)]'
       : 'border-emerald-400/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_rgba(16,185,129,0.16)]'
      : isUrgent
       ? darkMode
        ? 'border-rose-400/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_rgba(244,63,94,0.2)]'
        : 'border-rose-400/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_rgba(244,63,94,0.14)]'
       : darkMode
        ? 'border-amber-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_rgba(0,0,0,0.38)]'
        : 'border-amber-400/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_rgba(15,23,42,0.08)]';

     const barGradient = isExpired
      ? 'bg-emerald-500'
      : isUrgent
       ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-rose-400'
       : 'bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400';

     if (collapsed) {
      return (
       <div
        key={cId}
        className={`relative rounded-2xl border overflow-hidden transition-all ${
         isOledMode ? 'bg-black' : darkMode ? 'bg-slate-900/55 backdrop-blur-xl' : 'bg-white/62 backdrop-blur-xl'
        } ${borderTone}`}
       >
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
         <button
          type="button"
          data-no-glass="true"
          onClick={() => toggleCountdownCollapsed(cId)}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer bg-transparent"
          title="Visszaszámláló kibontása"
         >
          <div
           className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
            isExpired
             ? 'bg-emerald-500 text-white'
             : isUrgent
              ? 'bg-rose-500 text-white'
              : 'bg-amber-400 text-slate-950'
           }`}
          >
           {isExpired ? <BellRing className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
          </div>
          <span className={`text-xs sm:text-sm font-extrabold truncate ${textStrong}`}>
           {cfg.title}
          </span>
          {isAdmin && (
           <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
            {audienceLabel}
           </span>
          )}
         </button>

         <div className="flex items-center gap-2 shrink-0">
          <span
           className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold font-mono tabular-nums ${
            isExpired
             ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/35'
             : isUrgent
              ? 'bg-rose-500/20 text-rose-500 border border-rose-500/35'
              : darkMode
               ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
               : 'bg-amber-100 text-amber-800 border border-amber-300'
           }`}
          >
           {isExpired ? 'Lejárt!' : formatted.compactText}
          </span>

          {isExpired && isAdmin && (
           <button
            type="button"
            disabled={isAckingThis}
            onClick={() => handleAcknowledgeCountdown(cId)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white flex items-center gap-1 shadow-xs transition cursor-pointer"
           >
            <Check className="w-3 h-3" /> Leokézás
           </button>
          )}

          <button
           type="button"
           data-no-glass="true"
           onClick={() => toggleCountdownCollapsed(cId)}
           title="Visszaszámláló kibontása"
           aria-label="Visszaszámláló kibontása"
           className={`p-1 rounded-lg transition cursor-pointer ${
            darkMode ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/5'
           }`}
          >
           <ChevronDown className="w-4 h-4" />
          </button>
         </div>
        </div>

        <div className={`h-1 w-full ${darkMode ? 'bg-slate-800/80' : 'bg-slate-200/80'}`}>
         <div
          className={`h-full transition-[width] duration-700 ${barGradient}`}
          style={{ width: `${elapsedPct}%` }}
         />
        </div>
       </div>
      );
     }

     return (
      <div
       key={cId}
       className={`rounded-2xl border p-3.5 sm:p-4 transition-all space-y-3 ${
        isOledMode ? 'bg-black' : darkMode ? 'bg-slate-900/55 backdrop-blur-xl' : 'bg-white/62 backdrop-blur-xl'
       } ${borderTone}`}
      >
       <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
         <div
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm ${
           isExpired
            ? 'bg-emerald-500 text-white'
            : isUrgent
             ? 'bg-rose-500 text-white'
             : 'bg-amber-400 text-slate-950'
          }`}
         >
          {isExpired ? <BellRing className="w-4 h-4 sm:w-5 sm:h-5" /> : <Clock className="w-4 h-4 sm:w-5 sm:h-5" />}
         </div>
         <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
           <h2 className={`text-sm sm:text-base font-extrabold leading-tight ${textStrong}`}>
            {cfg.title}
           </h2>
           {isAdmin && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
             Célközönség: {audienceLabel}
            </span>
           )}
          </div>
          <p className={`text-[11px] sm:text-xs font-semibold mt-0.5 flex items-center gap-1.5 flex-wrap ${textMuted}`}>
           <span>Lejárat: {targetLabel}</span>
           {isExpired && (
            <span className="text-emerald-500 font-extrabold">• Az esemény elérkezett!</span>
           )}
          </p>
         </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
         <span
          className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs sm:text-sm font-black font-mono tabular-nums tracking-tight ${
           isExpired
            ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/40'
            : isUrgent
             ? 'bg-rose-500/20 text-rose-500 border border-rose-500/40'
             : darkMode
              ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}
         >
          {isExpired ? '00:00:00' : formatted.fullText}
         </span>

         <button
          type="button"
          data-no-glass="true"
          onClick={() => toggleCountdownCollapsed(cId)}
          title="Összecsukás kis méretre"
          aria-label="Összecsukás kis méretre"
          className={`p-1.5 rounded-xl border transition cursor-pointer ${
           darkMode
            ? 'bg-slate-800/70 border-white/10 text-slate-300 hover:text-white'
            : 'bg-white/70 border-slate-200 text-slate-600 hover:text-slate-950'
          }`}
         >
          <ChevronDown className="w-4 h-4 rotate-180" />
         </button>
        </div>
       </div>

       <div className="space-y-1.5">
        <div
         className={`h-2.5 w-full rounded-full overflow-hidden border ${
          darkMode ? 'bg-slate-800/75 border-white/10' : 'bg-slate-200/75 border-slate-300/60'
         }`}
        >
         <div
          className={`h-full rounded-full transition-[width] duration-700 ${barGradient}`}
          style={{ width: `${elapsedPct}%` }}
         />
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-semibold">
         <span className={textMuted}>
          {isExpired ? '100% • Lejárt' : `${formatHu(elapsedPct, 0)}% eltelt`}
         </span>
         <span className={isExpired ? 'text-emerald-500 font-bold' : textMuted}>
          {isExpired
           ? (isAdmin ? 'Admin jóváhagyásra vár' : 'Elérkezett a kitűzött időpont!')
           : `${formatHu(Math.max(0, 100 - elapsedPct), 0)}% van hátra`}
         </span>
        </div>
       </div>

       {isAdmin && (
        <div className={`pt-2 border-t flex flex-wrap items-center justify-between gap-2 ${
         darkMode ? 'border-white/10' : 'border-slate-200/80'
        }`}>
         <button
          type="button"
          onClick={() => handleOpenCountdownModal(cfg)}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
           darkMode
            ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200'
            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
         >
          <Pencil className="w-3.5 h-3.5" /> Szerkesztés (Admin)
         </button>

         {isExpired ? (
          <button
           type="button"
           disabled={isAckingThis}
           onClick={() => handleAcknowledgeCountdown(cId)}
           className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-md shadow-emerald-500/25 transition cursor-pointer"
          >
           <Check className="w-4 h-4" />
           <span>{isAckingThis ? 'Mentés...' : 'Leokézás (Elrejtés mindenkinél)'}</span>
          </button>
         ) : (
          <span className={`text-[10px] sm:text-[11px] ${textMuted}`}>
           Értesítések: 1 nap • 1 óra • 15 perc • 0 perc
          </span>
         )}
        </div>
       )}
      </div>
     );
    })}
   </section>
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
      const isPendingThis = Boolean(pendingEntry && pendingEntry.subjectId === subj.id && pendingEntry.assessmentId === a.id);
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
      targetAnchorId: autoExamId,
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
   const { dateIso: cDateIso, time: cTime } = getCountdownDateAndTime(cfg);
   if (!cDateIso || !dayByIso.has(cDateIso)) return;
   dayByIso.get(cDateIso).events.push({
    id: `cal_countdown_${cfg.id || cfg.targetAtMs}`,
    typeKey: 'countdown',
    typeLabel: 'Visszaszámláló',
    subjectId: null,
    subjectName: cfg.title || 'Visszaszámláló',
    title: (cfg.targetAudience === 'gazdinfo') ? 'Csak Gazdaságinformatikusoknak' : 'Minden hallgatónak',
    time: cTime,
    scoreText: '',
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

 const renderCalendarPage = () => {
  const filterTypes = ['practice', 'lecture', 'zh', 'joker', 'exam', 'bonus', 'other'];
  const filteredTotalCount = calendarTypeFilter === 'all'
   ? weeklyCalendarData.totalEvents
   : (weeklyCalendarData.countsByType[calendarTypeFilter] || 0);

  return (
   <div
    key="view-calendar"
    className={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
   >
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
        <h1 className={`font-bold text-sm sm:text-lg leading-tight transition truncate ${
         darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
        }`}>
         Heti naptár
        </h1>
        <p className={`text-[11px] sm:text-xs font-semibold truncate max-w-[200px] sm:max-w-xs ${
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

     {/* HETI NAPTÁR RÁCS (HÉTFŐ - VASÁRNAP) */}
     <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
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
               <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border truncate ${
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

              <p className={`text-xs font-extrabold leading-snug line-clamp-2 group-hover:text-amber-500 transition ${textStrong}`}>
               {ev.subjectName}
              </p>

              <p className={`text-[11px] font-semibold mt-0.5 truncate ${
               darkMode ? 'text-slate-300' : 'text-slate-700'
              }`}>
               {ev.title}
              </p>

              {(ev.scoreText || ev.isCompleted) && (
               <div className="mt-1.5 flex items-center justify-between gap-1">
                {ev.scoreText ? (
                 <span className={`text-[10px] font-bold truncate ${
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

 if (!splashHidden) {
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
 ? 'p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700/75 text-amber-400 border border-white/15 transition cursor-pointer relative shrink-0'
 : darkMode
 ? 'p-2 sm:p-1.5 rounded-lg bg-slate-900/55 hover:bg-slate-800/75 text-amber-400 border border-white/15 transition cursor-pointer relative shrink-0'
 : 'p-2 sm:p-1.5 rounded-lg bg-white/58 hover:bg-amber-50/85 text-amber-600 border border-white/80 shadow-2xs transition cursor-pointer relative shrink-0';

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
 ? 'px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700/75 text-amber-400 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0'
 : darkMode
 ? 'px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg bg-slate-900/55 hover:bg-slate-800/75 text-amber-400 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0'
 : 'px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg bg-white/58 hover:bg-amber-50/85 text-amber-700 border border-white/80 shadow-2xs text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0';

 return (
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
 Az alkalmazás koncepcióját megalkotta:{' '}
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
 const isElective = (activeSubject.courseType || 'mandatory') === 'elective';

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
       <p className={`text-[10px] font-mono truncate pt-0.5 ${darkMode ? 'text-amber-300/90' : 'text-slate-700'}`}>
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
 const isDimmed = Boolean(capMeta?.isExceedingCap || isRewrittenExamAttempt);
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

 let rowBorderBg = '';
 if (isDimmed) {
 rowBorderBg = darkMode ? 'border-slate-800/80 bg-slate-900/40' : 'border-slate-200 bg-slate-100/80';
 } else if (item.isJokerRewritten) {
 rowBorderBg = darkMode ? 'border-violet-500/60 bg-violet-950/25' : 'border-violet-300 bg-violet-50/40';
 } else if (!hasScore) {
 rowBorderBg = darkMode ? 'border-dashed border-amber-500/40 bg-amber-500/5' : 'border-dashed border-amber-300 bg-amber-50/40';
 } else {
 rowBorderBg = darkMode ? 'border-slate-800 bg-slate-800/50' : 'border-slate-200 bg-white';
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
 <p className={`text-sm font-semibold break-words ${isDimmed ? textMuted : textStrong}`}>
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
 <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-200 text-slate-600'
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
 <button
 data-no-glass="true"
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleRevertJokerZh(activeSubject, item.id);
 }}
 title="Joker ZH visszavonása"
 className={`ml-1 underline font-bold hover:opacity-80 cursor-pointer ${
 darkMode ? 'text-violet-300' : 'text-violet-700'
 }`}
 >
 Visszavonás
 </button>
 </div>
 )}
 </div>

 <div className={`flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-2 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 ${darkMode ? 'border-slate-700/60' : 'border-slate-200/80'}`}>
 <div className={`flex items-center gap-2 transition-opacity ${
 (st.needsAutoExam || st.autoFailedByNoSignature || isDimmed) ? 'opacity-45 grayscale' : ''
 }`}>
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

 <span
 className={`min-w-[3.5rem] px-2 text-center text-xs font-bold py-1.5 rounded-lg ${
 isDimmed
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
 <h1 className={`font-bold text-sm sm:text-lg leading-tight truncate ${textStrong}`}>
 {activeSubject.name}
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold truncate ${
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
 <button
 type="button"
 onClick={() => handleToggleCourseType(activeSubject)}
 title="Kattints a besorolás váltásához (Kötelező / Szabadon választott)"
 className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border transition cursor-pointer ${
 isElective
 ? darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/30'
 : 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 hover:bg-emerald-500/25'
 : darkMode
 ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 hover:bg-sky-500/30'
 : 'bg-sky-500/15 text-sky-700 border-sky-500/35 hover:bg-sky-500/25'
 }`}
 >
 {isElective ? 'Szabadon választott' : 'Kötelező'}
 </button>
 {st.isExamCourse && (
 <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
 darkMode
 ? 'bg-violet-500/25 text-violet-200 border-violet-400/40'
 : 'bg-violet-500/15 text-violet-700 border-violet-400/40'
 }`}>
 Vizsgakurzus
 </span>
 )}
 </div>
 <p className={`text-xs mt-1.5 leading-snug ${textMuted}`}>
 {st.disablePointCalc
 ? `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Pontszámítás kikapcsolva`
 : st.isExamCourse
 ? `${formatSemesterLabel(activeSubject.semester)} • ${activeSubject.credits} kredit • Vizsgakurzus (2-es határ: 59,5 p)`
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

 {!st.isExamCourse && !st.disablePointCalc && (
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
 1
 </span>
 <p className="text-sm sm:text-base font-extrabold text-rose-500 mt-1">
 Megbuktam☹️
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
 <p className={`text-xs font-semibold uppercase ${textMuted}`}>Vizsgakurzus összpontszám</p>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 darkMode ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40' : 'bg-violet-100 text-violet-800 border border-violet-300'
 }`}>
 {Math.max(1, (activeSubject.assessments || []).filter(a => a.category === 'ZH').length)}. / 3 vizsgaalkalom
 </span>
 </div>
 <p className={`text-2xl font-extrabold mt-1 ${textStrong}`}>
 {st.hasExamScore ? formatHu(st.osszElert) : '?'}
 <span className={`text-sm font-normal ${textMuted}`}> / 100 p</span>
 </p>
 {osszSummaryPct !== null && st.hasExamScore && (
 <p className="text-xs font-bold text-amber-500 mt-1">{formatHu(osszSummaryPct)}%</p>
 )}
 </div>
 </div>

 <div>
 <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
 <h3 className={`font-bold text-sm sm:text-base ${textStrong}`}>Vizsgaeredmény</h3>
 <span className={`text-xs ${textMuted}`}>2-es határ: 59,5 pont • Max: 100 pont • Max. 3 alkalom</span>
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
 </>
 ) : detailTab === 'points' ? (
 <>
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-center">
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
 ? `ZH-kból még ${formatHu(st.megajanlottZHHianyzik)} p kell (min. ${formatHu(st.megajanlottMinZH)} p)`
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
 <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-violet-600/25 text-violet-300 border border-violet-500/40">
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
 A(z) <strong>{st.pendingJokerZhTitle}</strong> ki van választva Joker ZH újraírásra, ezért a tárgy addig várakozó állapotban marad és nem kerül automatikusan bukott vagy vizsga módba, amíg a Joker ZH eredményét nem rögzíted (vagy nem törlöd a kijelölést).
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
 Vizsgára nem bocsátható • Megbuktam☹️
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
 Automatikus vizsga mód (Max: 100 p)
 </span>
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
 darkMode ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40' : 'bg-amber-200 text-amber-950 border border-amber-500/50'
 }`}>
 {st.autoExamAttemptCount}. / 3 alkalom
 </span>
 </div>
 <span className="text-xs font-bold">
 2-es határ: 59,5 pont
 </span>
 </div>

 <p className={`text-xs leading-relaxed ${
 darkMode ? 'text-amber-200/90' : 'text-amber-950/90'
 }`}>
 Minden ZH eredményed rögzítve lett, de a ZH minimum vagy a megajánlott jegy ponthatára nem teljesült (félévközi összpont: <strong>{formatHu(st.regularOsszElert)} p</strong>). Írd be a vizsgán elért pontszámodat (és opcionálisan a dátumot/időpontot) a ceruza ikonra kattintva:
 </p>

 <div
 data-assessment-row-id={`auto_exam_${activeSubject.id}`}
 className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border ${
 darkMode
 ? 'bg-slate-900/85 border-amber-600/60'
 : 'bg-white/95 border-amber-600/60'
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
 59,5 ponttól 2-es, 69,5-től 3-as, 79,5-től 4-es, 89,5-től 5-ös • 59,5 pont alatt „Megbuktam☹️” (max. 3 vizsgaalkalom)
 </p>
 </div>

 <div className="flex items-center gap-2 ml-auto flex-wrap justify-end">
 <span className={`min-w-[4.75rem] text-right border rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-extrabold ${
 darkMode
 ? 'bg-slate-800 border-amber-500/60 text-white'
 : 'bg-amber-50 border-amber-500 text-slate-950'
 }`}>
 {st.hasAutoExamScore ? formatHu(st.osszElert) : '?'}
 <span className={`font-medium text-xs ${textMuted}`}> / 100 p</span>
 </span>

 <span
 className={`min-w-[3.5rem] px-2 text-center text-xs font-bold py-1.5 rounded-lg ${
 st.hasAutoExamScore
 ? st.osszElert >= 59.5
 ? 'bg-emerald-500 text-white'
 : 'bg-rose-500 text-white'
 : darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'
 }`}
 >
 {st.hasAutoExamScore ? `${formatHu(st.osszElert)}%` : '—'}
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
 max: 100,
 achieved: st.hasAutoExamScore ? st.osszElert : '',
 bonusPoints: ''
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
 className={`flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl border opacity-55 grayscale ${
 darkMode
 ? 'bg-slate-900/55 border-slate-700/70'
 : 'bg-white/60 border-slate-300/80'
 }`}
 >
 <div className="min-w-0">
 <div className="flex items-center gap-2 flex-wrap">
 <p className={`text-xs sm:text-sm font-semibold ${textMuted}`}>
 {prevAttempt.title || `${attemptNum}. vizsga`}
 </p>
 <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
 darkMode ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-200 text-slate-600'
 }`}>
 Korábbi sikertelen vizsga (újraírva)
 </span>
 </div>
 {(prevAttempt.date || prevAttempt.time) && (
 <p className={`text-[11px] mt-0.5 flex items-center gap-1 ${textMuted}`}>
 {prevAttempt.date || ''}{prevAttempt.date && prevAttempt.time ? ' • ' : ''}{prevAttempt.time || ''}
 </p>
 )}
 </div>

 <div className="flex items-center gap-2 ml-auto">
 <span className={`min-w-[4.5rem] text-right border rounded-lg px-2 py-1 text-xs font-bold ${
 darkMode ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
 }`}>
 {formatHu(prevAttempt.achieved)} <span className="font-normal">/ {formatHu(prevAttempt.max || 100)} p</span>
 </span>
 <span className={`min-w-[3.25rem] px-2 text-center text-xs font-bold py-1 rounded-lg ${
 darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600'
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
 ZH-k (Zárthelyi dolgozatok)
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
 : `ZH min.-hoz (${formatHu(st.megajanlottMinZH)} p) még ${formatHu(st.megajanlottZHHianyzik)} p kell`}
 </span>
 )}
 </div>
 <div className="flex items-center gap-1.5 flex-wrap shrink-0">
 {renderCollectorSortMenu('ZH', 'ZH-k (Zárthelyi dolgozatok)', zhItems)}
 <button
 onClick={() => openItemEditorModal({
 category: 'ZH',
 bucketId: '',
 title: getNextZhTitle(activeSubject.assessments),
 date: '',
 time: '',
 max: '',
 achieved: '',
 bonusPoints: ''
 })}
 className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer shrink-0 ${
 darkMode ? 'bg-slate-800 hover:bg-slate-700 text-amber-400' : 'bg-slate-900 hover:bg-slate-800 text-white'
 }`}
 >
 <Plus className="w-3.5 h-3.5" /> ZH hozzáadása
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

 {zhItems.length === 0 ? (
 <p className={`text-xs italic ${textMuted}`}>Még nincs rögzített ZH.</p>
 ) : (
 <div className="space-y-2.5">
 {zhItems.map(item => renderItemRow(item, null))}
 </div>
 )}
 </div>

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
 : darkMode ? 'border-slate-800 bg-slate-800/40' : 'border-slate-200 bg-white'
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
 : darkMode ? 'border-slate-800 bg-slate-800/40' : 'border-slate-200 bg-white'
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
 Ez a tárgy jelenleg bukottként van jelölve (nem számít az átlagba).
 </span>
 ) : st.autoFailedByNoSignature ? (
 <span className="text-rose-500 font-bold">
 Aláírás hiánya miatt automatikusan „Megbuktam☹️” állapotban van (nem számít az átlagba).
 </span>
 ) : (
 <span className={textMuted}>
 Nem sikerült a tárgy vagy az aláírás? Jelöld meg bukottként:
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
 {activeSubject.isFailed ? 'Bukott jelölés visszavonása' : 'Megbuktam☹️'}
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
 <div
 key="view-menu"
 onAnimationEnd={() => {
  if (viewSlideDir !== 'none') setViewSlideDir('none');
 }}
 className={
  viewSlideDir === 'left'
   ? 'bge-view-slide-left'
   : viewSlideDir === 'right'
   ? 'bge-view-slide-right'
   : ''
 }
 >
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
 <h1 className={`font-bold text-sm sm:text-lg leading-tight transition truncate ${
 darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
 }`}>
 Menü és beállítások
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold truncate max-w-[200px] sm:max-w-xs ${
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
 <p className={`text-base sm:text-lg font-extrabold truncate ${textStrong}`}>
 {userNickname || user.displayName || 'Hallgató'}
 </p>
 {userNickname && (
 <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/35 shrink-0">
 Becenév
 </span>
 )}
 </div>
 {user.displayName && (
 <p className={`text-xs sm:text-sm truncate mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
 <span className={textMuted}>Teljes név:</span>{' '}
 <strong className="font-semibold">{user.displayName}</strong>
 </p>
 )}
 <p className={`text-xs truncate mt-1 flex items-center gap-1.5 ${textMuted}`} title={user.email || ''}>
 <Mail className="w-3.5 h-3.5 shrink-0 text-amber-500/80" />
 <span className="truncate">{user.email}</span>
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
 <span className={`text-sm font-bold truncate block mt-0.5 ${userNickname ? textStrong : textMuted}`}>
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
 <span className="block truncate font-extrabold">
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
 <span className="truncate">Átsorolási küszöb</span>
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
 <span className="truncate">Képzési kreditek</span>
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
 <span className="block font-extrabold">Push értesítések (Faliújság & Napi órák)</span>
 <span className={`block text-[11px] font-medium mt-0.5 ${textMuted}`}>
 {notifPermissionState === 'denied'
 ? 'A böngészőben tiltva van — engedélyezd az oldal beállításaiban'
 : 'Új faliújság közlemények és ma esedékes órák / pluszpontok emlékeztetői'}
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
 <span className="block truncate">Időpont nélküli tételek</span>
 <span className={`block text-[10px] font-medium ${textMuted}`}>Pluszpontok, határidők</span>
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
 <span className="block truncate">Időpontos órák előtt</span>
 <span className={`block text-[10px] font-medium ${textMuted}`}>Előadás, gyakorlat</span>
 </span>
 </span>
 <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-sky-500/15 text-sky-500 border border-sky-500/30 shrink-0">
 {timedLeadMinutes} perccel
 </span>
 </button>
 </div>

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
 <span>Időzítések finomhangolása</span>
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
 <span className="truncate">Verziótörténet</span>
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
 <span className="block truncate">Visszaszámlálók (Admin • max {MAX_ACTIVE_COUNTDOWNS})</span>
 {hasActiveCountdowns && (
 <span className={`block text-[11px] font-semibold truncate ${textMuted}`}>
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
 const electiveCreditPct = degreeElectiveCredits > 0
 ? Math.min(100, Math.round((degreeCreditSummary.electiveCompleted / degreeElectiveCredits) * 100))
 : 100;

 const showUpdateBanner =
 isNewVersionAvailable && Date.now() - updateBannerDismissedAt > 60 * 1000;

 return (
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
 }
 @keyframes bgeFluidEnter {
 from {
 opacity: 0;
 transform: translateY(10px) scale(0.988);
 }
 to {
 opacity: 1;
 transform: translateY(0) scale(1);
 }
 }
 @keyframes bgeCollapseReveal {
 from {
 opacity: 0;
 transform: translateY(-8px) scale(0.985);
 }
 to {
 opacity: 1;
 transform: translateY(0) scale(1);
 }
 }
 @keyframes bgeLiquidGlassOpen {
 0% {
 opacity: 0;
 transform: translateY(16px) scale(0.72);
 filter: blur(10px) saturate(135%);
 }
 62% {
 opacity: 1;
 transform: translateY(-3px) scale(1.025);
 filter: blur(0px) saturate(165%);
 }
 100% {
 opacity: 1;
 transform: translateY(0) scale(1);
 filter: blur(0px) saturate(145%);
 }
 }
 @keyframes bgeLiquidGlassClose {
 0% {
 opacity: 1;
 transform: translateY(0) scale(1);
 filter: blur(0px) saturate(145%);
 }
 100% {
 opacity: 0;
 transform: translateY(12px) scale(0.78);
 filter: blur(8px) saturate(110%);
 }
 }
 @keyframes bgeLiquidItemIn {
 0% {
 opacity: 0;
 transform: translateY(8px) scale(0.94);
 }
 100% {
 opacity: 1;
 transform: translateY(0) scale(1);
 }
 }
 @keyframes bgeBackdropFadeIn {
 from {
 opacity: 0;
 backdrop-filter: blur(0px);
 }
 to {
 opacity: 1;
 backdrop-filter: blur(4px);
 }
 }
 .bge-fluid-app button:not([data-nav-pill="true"]),
 .bge-fluid-app [role="button"],
 .bge-fluid-app a[href] {
 transition: transform 220ms cubic-bezier(0.34, 1.38, 0.64, 1), background-color 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
 will-change: transform;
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
 backdrop-filter: blur(22px) saturate(175%);
 -webkit-backdrop-filter: blur(22px) saturate(175%);
 transform-origin: bottom right;
 }
 .bge-liquid-glass-panel::before {
 content: "";
 position: absolute;
 inset: 0;
 border-radius: inherit;
 pointer-events: none;
 background: linear-gradient(135deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0.08) 38%, rgba(255, 255, 255, 0.02) 70%, rgba(251, 191, 36, 0.14) 100%);
 }
 .bge-liquid-glass-open {
 animation: bgeLiquidGlassOpen 380ms cubic-bezier(0.34, 1.38, 0.64, 1) both;
 }
 .bge-liquid-glass-closing {
 animation: bgeLiquidGlassClose 210ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
 pointer-events: none;
 }
 .bge-liquid-item-1 {
 animation: bgeLiquidItemIn 300ms cubic-bezier(0.34, 1.32, 0.64, 1) 45ms both;
 }
 .bge-liquid-item-2 {
 animation: bgeLiquidItemIn 320ms cubic-bezier(0.34, 1.32, 0.64, 1) 90ms both;
 }
 .bge-liquid-item-3 {
 animation: bgeLiquidItemIn 340ms cubic-bezier(0.34, 1.32, 0.64, 1) 135ms both;
 }
 .bge-fluid-app .fixed.inset-0 {
 animation: bgeBackdropFadeIn 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
 }
 .bge-fluid-app .fixed.inset-0 > div {
 animation: bgeFluidEnter 320ms cubic-bezier(0.34, 1.24, 0.64, 1) both;
 }
 @keyframes bgeSlideFromRight {
 0% {
 opacity: 0;
 transform: translate3d(20px, 0, 0);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0);
 }
 }
 @keyframes bgeSlideFromLeft {
 0% {
 opacity: 0;
 transform: translate3d(-20px, 0, 0);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0);
 }
 }
 @keyframes bgeBottomSheetSlideUp {
 0% {
 opacity: 0;
 transform: translate3d(0, 18px, 0) scale(0.96);
 filter: blur(8px);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0) scale(1);
 filter: blur(0px);
 }
 }
 @keyframes bgeMobileSlideFromRight {
 0% {
 opacity: 0;
 transform: translate3d(24px, 0, 0);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0);
 }
 }
 @keyframes bgeMobileSlideFromLeft {
 0% {
 opacity: 0;
 transform: translate3d(-24px, 0, 0);
 }
 100% {
 opacity: 1;
 transform: translate3d(0, 0, 0);
 }
 }
 .bge-view-slide-left {
 animation: bgeSlideFromRight 300ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
 }
 .bge-view-slide-right {
 animation: bgeSlideFromLeft 300ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
 }
 @media (max-width: 767px) {
 .bge-view-slide-left {
 animation: bgeMobileSlideFromRight 280ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
 }
 .bge-view-slide-right {
 animation: bgeMobileSlideFromLeft 280ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
 }
 }
 .bge-nav-sliding-pill {
 transition: transform 340ms cubic-bezier(0.34, 1.32, 0.64, 1), box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);
 will-change: transform;
 }
 .bge-bottom-nav-capsule {
 backdrop-filter: blur(24px) saturate(185%);
 -webkit-backdrop-filter: blur(24px) saturate(185%);
 }
 .bge-bottom-nav-capsule::before {
 content: "";
 position: absolute;
 inset: 0;
 border-radius: inherit;
 pointer-events: none;
 background: linear-gradient(135deg, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.08) 45%, rgba(251, 191, 36, 0.14) 100%);
 }
 /* === TELJES APPLIKÁCIÓS FROSTED GLASS RENDSZER === */
 .bge-fluid-app header,
 .bge-fluid-app .rounded-2xl,
 .bge-fluid-app .rounded-3xl {
 backdrop-filter: blur(18px) saturate(165%);
 -webkit-backdrop-filter: blur(18px) saturate(165%);
 }
 .bge-fluid-app footer {
 background-color: transparent !important;
 backdrop-filter: none !important;
 -webkit-backdrop-filter: none !important;
 }
 .bge-fluid-app.bge-glass-dark header,
 .bge-fluid-app.bge-glass-dark header.bge-dashboard-header {
 background-color: rgba(15, 23, 42, 0.48) !important;
 backdrop-filter: blur(26px) saturate(190%) !important;
 -webkit-backdrop-filter: blur(26px) saturate(190%) !important;
 border-bottom: 1px solid rgba(255, 255, 255, 0.14) !important;
 box-shadow: 0 8px 28px rgba(2, 6, 23, 0.26), inset 0 -1px 0 rgba(255, 255, 255, 0.08) !important;
 }
 .bge-fluid-app.bge-glass-light header,
 .bge-fluid-app.bge-glass-light header.bge-dashboard-header {
 background-color: rgba(255, 255, 255, 0.44) !important;
 backdrop-filter: blur(26px) saturate(190%) !important;
 -webkit-backdrop-filter: blur(26px) saturate(190%) !important;
 border-bottom: 1px solid rgba(255, 255, 255, 0.72) !important;
 box-shadow: 0 8px 24px rgba(15, 23, 42, 0.07), inset 0 -1px 0 rgba(255, 255, 255, 0.55) !important;
 }
 html[data-bge-theme="oled"] .bge-frosted-dropdown,
 .bge-fluid-app.bge-glass-dark .bge-frosted-dropdown {
 background-color: rgba(15, 23, 42, 0.82) !important;
 backdrop-filter: blur(28px) saturate(190%) !important;
 -webkit-backdrop-filter: blur(28px) saturate(190%) !important;
 border: 1px solid rgba(255, 255, 255, 0.18) !important;
 box-shadow: 0 20px 44px rgba(2, 6, 23, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.16) !important;
 }
 .bge-fluid-app.bge-glass-light .bge-frosted-dropdown {
 background-color: rgba(255, 255, 255, 0.84) !important;
 backdrop-filter: blur(28px) saturate(190%) !important;
 -webkit-backdrop-filter: blur(28px) saturate(190%) !important;
 border: 1px solid rgba(255, 255, 255, 0.88) !important;
 box-shadow: 0 18px 40px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
 }
 .bge-fluid-app button:not([data-no-glass="true"]):not([data-no-glass="ghost"]),
 .bge-fluid-app a[href]:not([data-no-glass="true"]):not([data-no-glass="ghost"]) {
 backdrop-filter: blur(14px) saturate(160%);
 -webkit-backdrop-filter: blur(14px) saturate(160%);
 box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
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
 .bge-fluid-app svg,
 .bge-fluid-app canvas {
 filter: drop-shadow(0 4px 12px rgba(15, 23, 42, 0.12));
 }
 .bge-fluid-app .rounded-full.overflow-hidden,
 .bge-fluid-app .rounded-full.overflow-visible {
 backdrop-filter: blur(10px) saturate(150%);
 -webkit-backdrop-filter: blur(10px) saturate(150%);
 box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.14);
 }

 /* === NYITÁS, BECSUKÁS ÉS ÁLLAPOTVÁLTÁS ANIMÁCIÓK === */
 @keyframes bgeModalBackdropIn {
 from { opacity: 0; backdrop-filter: blur(0px); }
 to { opacity: 1; backdrop-filter: blur(10px); }
 }
 @keyframes bgeModalBackdropOut {
 from { opacity: 1; backdrop-filter: blur(10px); }
 to { opacity: 0; backdrop-filter: blur(0px); }
 }
 @keyframes bgeModalCardIn {
 from { opacity: 0; transform: translate3d(0, 18px, 0) scale(0.95); filter: blur(6px); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
 }
 @keyframes bgeModalCardOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
 to { opacity: 0; transform: translate3d(0, 16px, 0) scale(0.94); filter: blur(8px); }
 }
 @keyframes bgeSheetOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
 to { opacity: 0; transform: translate3d(0, 22px, 0) scale(0.95); filter: blur(10px); }
 }
 @keyframes bgeDropdownIn {
 0% { opacity: 0; transform: translate3d(0, -8px, 0) scale(0.96); }
 100% { opacity: 1; transform: none; }
 }
 @keyframes bgeDropdownOut {
 0% { opacity: 1; transform: none; }
 100% { opacity: 0; transform: translate3d(0, -8px, 0) scale(0.96); }
 }
 @keyframes bgeCollapseOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1); filter: blur(0px); }
 to { opacity: 0; transform: translate3d(0, -10px, 0) scaleY(0.96); filter: blur(4px); }
 }
 @keyframes bgeToastIn {
 from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.95); filter: blur(6px); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
 }
 @keyframes bgeToastOut {
 from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
 to { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.95); filter: blur(6px); }
 }
 @keyframes bgeStepMorph {
 from { opacity: 0; transform: translate3d(12px, 0, 0) scale(0.985); filter: blur(4px); }
 to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0px); }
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

 <AnimatedPresence show={Boolean(showUpdateBanner)} variant="toast" duration={220}>
 {showUpdateBanner && (
 <div className={`fixed top-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-lg z-[70] rounded-2xl border-2 border-amber-400 backdrop-blur-2xl shadow-2xl px-4 py-3 flex items-center justify-between gap-3 ${
 darkMode ? 'bg-slate-900/72 text-white' : 'bg-white/75 text-slate-900'
 }`}>
 <div className="flex items-start sm:items-center gap-2.5 min-w-0">
 <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
 <RefreshCw className={`w-4 h-4 ${isReloadingApp ? 'animate-spin' : ''}`} />
 </div>
 <div className="min-w-0">
 <p className={`text-xs sm:text-sm font-extrabold leading-tight ${darkMode ? 'text-amber-400' : 'text-amber-600'}`}>
 Új verzió érhető el!
 </p>
 <p className={`text-[11px] sm:text-xs leading-snug mt-0.5 ${darkMode ? 'text-slate-200' : 'text-slate-600'}`}>
 Frissítsd az oldalt a legújabb funkciók és javítások betöltéséhez.
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 <button
 type="button"
 disabled={isReloadingApp}
 onClick={handleReloadForUpdate}
 className="px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
 >
 {isReloadingApp ? 'Frissítés...' : 'Oldal frissítése'}
 </button>
 <button
  data-no-glass="true"
 type="button"
 onClick={() => setUpdateBannerDismissedAt(Date.now())}
 title="Emlékeztessen később"
 className={`p-1.5 cursor-pointer ${modalCloseBtn}`}
 >
 <X className="w-4 h-4" />
 </button>
 </div>
 </div>
 )}
 </AnimatedPresence>

 {/* ALSÓ FROSTED GLASS NAVIGÁCIÓS KAPSZULA + KÜLÖNÁLLÓ KÖR alakú MENÜ GOMB */}
 {!isAnyModalOpen && (
 <nav
 data-bottom-nav-root="true"
 aria-label="Alsó navigációs sáv"
 className="fixed bottom-3 left-3 right-3 max-w-[calc(100vw-24px)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-40 pointer-events-none"
 >
 {(() => {
 const isMenuActive = activeView === 'menu';
 const activeCapsuleIndex =
  activeView === 'calendar' ? 2
  : (activeView === 'semester' || activeView === 'subject') ? 1
  : activeView === 'home' ? 0
  : -1;
 const glassSurface = darkMode
  ? 'bg-slate-900/54 border-white/16 ring-1 ring-white/10 shadow-black/70'
  : 'bg-white/50 border-white/85 ring-1 ring-slate-900/10 shadow-slate-900/12';

 return (
 <div className="w-full flex items-center gap-2.5">
 <div
 className={`bge-bottom-nav-capsule pointer-events-auto relative flex-1 min-w-0 rounded-full border p-1.5 shadow-2xl grid grid-cols-3 items-center gap-1 ${glassSurface}`}
 >
 {activeCapsuleIndex >= 0 && (
 <div
 aria-hidden="true"
 className="pointer-events-none absolute inset-1.5 z-0"
 >
 <div
 className="bge-nav-sliding-pill h-full rounded-full bg-amber-400 shadow-md shadow-amber-400/35"
 style={{
 width: 'calc((100% - 0.5rem) / 3)',
 transform: `translate3d(calc(${activeCapsuleIndex * 100}% + ${activeCapsuleIndex * 0.25}rem), 0, 0)`
 }}
 />
 </div>
 )}

 <button
 type="button"
 data-no-glass="true"
 onClick={() => navigateWithSlide('home')}
 data-nav-pill="true"
 aria-current={activeView === 'home' ? 'page' : undefined}
 className={`relative z-10 w-full min-w-0 py-2 px-2 rounded-full flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap touch-manipulation select-none transition-colors duration-200 cursor-pointer bg-transparent ${
 activeCapsuleIndex === 0
 ? 'text-slate-950'
 : darkMode
 ? 'text-slate-300 hover:text-white'
 : 'text-slate-700 hover:text-slate-950'
 }`}
 >
 <Home className="w-4 h-4 shrink-0" />
 <span className="truncate">Főoldal</span>
 </button>

 {(() => {
 const displayedSem =
  (activeView === 'semester' || activeView === 'subject')
   ? (selectedSemester || currentTargetSemester)
   : currentTargetSemester;
 const navSemLabel = getShortSemesterNavLabel(displayedSem);
 return (
 <button
 type="button"
 data-no-glass="true"
 onClick={() => navigateWithSlide('semester', currentTargetSemester)}
 data-nav-pill="true"
 aria-current={activeView === 'semester' ? 'page' : undefined}
 title={`${formatSemesterLabel(displayedSem)} megnyitása`}
 className={`relative z-10 w-full min-w-0 py-2 px-2 rounded-full flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap touch-manipulation select-none transition-colors duration-200 cursor-pointer bg-transparent ${
 activeCapsuleIndex === 1
 ? 'text-slate-950'
 : darkMode
 ? 'text-slate-300 hover:text-white'
 : 'text-slate-700 hover:text-slate-950'
 }`}
 >
 <Calendar className="w-4 h-4 shrink-0" />
 <span className="truncate">{navSemLabel}</span>
 </button>
 );
 })()}

 <button
 type="button"
 data-no-glass="true"
 onClick={() => navigateWithSlide('calendar')}
 data-nav-pill="true"
 aria-current={activeView === 'calendar' ? 'page' : undefined}
 title="Heti naptár nézet megnyitása"
 className={`relative z-10 w-full min-w-0 py-2 px-2 rounded-full flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap touch-manipulation select-none transition-colors duration-200 cursor-pointer bg-transparent ${
 activeCapsuleIndex === 2
 ? 'text-slate-950'
 : darkMode
 ? 'text-slate-300 hover:text-white'
 : 'text-slate-700 hover:text-slate-950'
 }`}
 >
 <CalendarDays className="w-4 h-4 shrink-0" />
 <span className="truncate">Naptár</span>
 </button>
 </div>

 <button
 type="button"
 data-nav-pill="true"
 data-menu-active={isMenuActive ? 'true' : undefined}
 onClick={() => navigateWithSlide('menu')}
 aria-label="Menü"
 title="Menü és beállítások"
 aria-current={isMenuActive ? 'page' : undefined}
 className={`bge-bottom-nav-capsule pointer-events-auto relative w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-full border shadow-2xl flex items-center justify-center touch-manipulation select-none cursor-pointer transition-all duration-300 ${
 isMenuActive
 ? '!bg-amber-400 hover:!bg-amber-300 !border-amber-300 !text-slate-950 ring-2 ring-amber-300/75 shadow-lg shadow-amber-400/50 scale-105'
 : `${glassSurface} ${darkMode ? 'text-slate-200 hover:text-white hover:border-white/30' : 'text-slate-800 hover:text-slate-950 hover:border-white'}`
 }`}
 >
 <Menu className={`w-5 h-5 shrink-0 transition-transform duration-300 ${isMenuActive ? 'rotate-90 scale-105 text-slate-950' : ''}`} />
 </button>
 </div>
 );
 })()}
 </nav>
 )}

 <AnimatedPresence show={Boolean(templateToast)} variant="toast" duration={220}>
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>Főképernyőre helyezés mobilon</p>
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

 {!isAnyModalOpen && (activeView === 'home' ? (
 <div
 key="view-home"
 onAnimationEnd={() => {
  if (viewSlideDir !== 'none') setViewSlideDir('none');
 }}
 className={viewSlideDir === 'right' ? 'bge-view-slide-right' : viewSlideDir === 'left' ? 'bge-view-slide-left' : ''}
 >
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
 <span className={`text-xs sm:text-sm font-extrabold truncate max-w-[110px] sm:max-w-[160px] ${textStrong}`}>
 {userNickname}
 </span>
 )}
 <span className={`text-[11px] sm:text-xs truncate max-w-[155px] sm:max-w-xs ${textMuted}`}>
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
 <div className={`mb-5 sm:mb-6 rounded-2xl border px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3 shadow-xs transition-all ${
 darkMode
 ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/25 border-amber-400/35 text-slate-100'
 : 'bg-gradient-to-r from-white via-amber-50/50 to-amber-100/55 border-amber-300/80 text-slate-900'
 }`}>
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
 <p className={`text-sm sm:text-base font-extrabold tracking-tight truncate ${textStrong}`}>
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

 <div className="flex flex-col items-center text-center mb-8 sm:mb-10">
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Logó"
 className="h-28 sm:h-40 md:h-48 w-auto mx-auto object-contain"
 />
 <h1 className={`text-2xl sm:text-4xl font-extrabold tracking-tight mt-2 ${textStrong}`}>
 BGE Progress
 </h1>
 <p className={`text-xs sm:text-sm font-semibold mt-1 px-2 ${textMuted}`}>
 Féléveid, kreditjeid, ZH-id és tanulmányi átlagod egyetlen átlátható felületen
 </p>
 {latestRelease && (
 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); setIsChangelogOpen(true); }}
 className={`mt-3.5 px-3.5 py-1.5 rounded-full border text-xs flex items-center gap-2 transition cursor-pointer ${
 darkMode
 ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-300'
 : 'bg-white hover:bg-amber-50 border-slate-200 text-slate-700 shadow-2xs'
 }`}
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
 A {degreeTotalCredits} kredites oklevélhez szükséges összes ({degreeMandatoryCredits} kötelező + {degreeElectiveCredits} szab. választott) kredit állása.
 </p>
 </div>
 </div>

 <button
 type="button"
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kötelező és szabadon választott kreditek számának szerkesztése"
 className={`self-start sm:self-auto px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
 darkMode
 ? 'bg-slate-900 hover:bg-slate-800 text-emerald-400 border-slate-700 hover:border-emerald-400/50'
 : 'bg-white hover:bg-emerald-50 text-slate-800 border-slate-200 hover:border-emerald-400 shadow-2xs'
 }`}
 >
 <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-500" />
 <span>Kreditek: {degreeMandatoryCredits} + {degreeElectiveCredits}</span>
 <Pencil className="w-3 h-3 opacity-70" />
 </button>
 </div>

 <div className="space-y-3">
 <div className={`rounded-2xl border-2 p-4 sm:p-6 shadow-sm ${
 darkMode
 ? 'bg-emerald-950/25 border-emerald-500/45'
 : 'bg-emerald-50/70 border-emerald-300'
 }`}>
 <div className="flex items-start justify-between gap-3 mb-2">
 <div className="min-w-0">
 <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-emerald-500">
 Összes teljesített kredit
 </p>
 <p className={`text-3xl sm:text-4xl font-extrabold mt-0.5 leading-tight ${textStrong}`}>
 {degreeCreditSummary.totalCompleted}{' '}
 <span className={`text-base sm:text-lg font-semibold ${textMuted}`}>/ {degreeTotalCredits} kredit</span>
 </p>
 </div>
 <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold bg-emerald-500 text-white shadow-xs shrink-0">
 {totalCreditPct}%
 </span>
 </div>

 <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
 <p className={`text-[11px] ${textMuted}`}>
 Automatikusan számolva: {degreeMandatoryCredits} kötelező + {degreeElectiveCredits} szab. választott
 </p>
 <p className={`text-xs ${textMuted} ml-auto`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeTotalCredits - degreeCreditSummary.totalCompleted)}</strong> kr.
 </p>
 </div>

 <div className={`w-full h-3 sm:h-3.5 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-emerald-100'}`}>
 <div
 className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
 style={{ width: `${totalCreditPct}%` }}
 />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
 <div
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kattints a kötelező kreditszám szerkesztéséhez"
 className={`rounded-xl border p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between cursor-pointer transition group ${
 darkMode
 ? 'bg-[#1a2533]/80 border-[#4d6885]/45 hover:border-emerald-400/60'
 : 'bg-[#f1f5f9] border-[#9fb3c8]/70 hover:border-emerald-400'
 }`}
 >
 <div className="flex items-start justify-between gap-1.5 mb-2">
 <div className="min-w-0">
 <p className={`text-[10px] sm:text-[11px] font-bold uppercase truncate flex items-center gap-1 ${
 darkMode ? 'text-[#8ea9c4]' : 'text-[#486581]'
 }`}>
 <span>Kötelező</span>
 <Pencil className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100 group-hover:text-emerald-500 transition" />
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {degreeCreditSummary.mandatoryCompleted}{' '}
 <span className={`text-xs font-semibold ${textMuted}`}>/ {degreeMandatoryCredits}</span>
 </p>
 </div>
 <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold shrink-0 ${
 darkMode
 ? 'bg-[#5c7896]/25 text-[#9fb8d1] border border-[#5c7896]/40'
 : 'bg-[#5c7896]/15 text-[#334e68] border border-[#5c7896]/30'
 }`}>
 {mandatoryCreditPct}%
 </span>
 </div>
 <div>
 <div className={`w-full h-2 rounded-full overflow-hidden ${
 darkMode ? 'bg-slate-800' : 'bg-[#d9e2ec]'
 }`}>
 <div
 className="h-full bg-[#5c7896] transition-all duration-300 rounded-full"
 style={{ width: `${mandatoryCreditPct}%` }}
 />
 </div>
 <p className={`text-[10px] sm:text-[11px] mt-1 ${textMuted}`}>
 Hátralévő: <strong className={textStrong}>{Math.max(0, degreeMandatoryCredits - degreeCreditSummary.mandatoryCompleted)}</strong> kr.
 </p>
 </div>
 </div>

 <div
 onClick={() => { captureScrollBeforeOverlay(); handleOpenDegreeCreditsModal(); }}
 title="Kattints a szabadon választott kreditszám szerkesztéséhez"
 className={`rounded-xl border p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between cursor-pointer transition group ${
 darkMode
 ? 'bg-[#1a2533]/80 border-[#4d6885]/45 hover:border-emerald-400/60'
 : 'bg-[#f1f5f9] border-[#9fb3c8]/70 hover:border-emerald-400'
 }`}
 >
 <div className="flex items-start justify-between gap-1.5 mb-2">
 <div className="min-w-0">
 <p className={`text-[10px] sm:text-[11px] font-bold uppercase truncate flex items-center gap-1 ${
 darkMode ? 'text-[#8ea9c4]' : 'text-[#486581]'
 }`}>
 <span>Szab. választott</span>
 <Pencil className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100 group-hover:text-emerald-500 transition" />
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${textStrong}`}>
 {degreeCreditSummary.electiveCompleted}{' '}
 <span className={`text-xs font-semibold ${textMuted}`}>/ {degreeElectiveCredits}</span>
 </p>
 </div>
 <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold shrink-0 ${
 darkMode
 ? 'bg-[#5c7896]/25 text-[#9fb8d1] border border-[#5c7896]/40'
 : 'bg-[#5c7896]/15 text-[#334e68] border border-[#5c7896]/30'
 }`}>
 {electiveCreditPct}%
 </span>
 </div>
 <div>
 <div className={`w-full h-2 rounded-full overflow-hidden ${
 darkMode ? 'bg-slate-800' : 'bg-[#d9e2ec]'
 }`}>
 <div
 className="h-full bg-[#5c7896] transition-all duration-300 rounded-full"
 style={{ width: `${electiveCreditPct}%` }}
 />
 </div>
 <p className={`text-[10px] sm:text-[11px] mt-1 ${textMuted}`}>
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
 className={`rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col justify-between ${bgCard}`}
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
 <div className="flex items-baseline gap-2 mt-0.5">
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
 className={`w-full px-3 py-2.5 sm:py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
 item.isCurrent
 ? darkMode
 ? 'bg-amber-400/10 hover:bg-amber-400/15 border-amber-400/50'
 : 'bg-amber-50/90 hover:bg-amber-100/70 border-amber-400'
 : darkMode
 ? 'bg-slate-800/50 hover:bg-slate-800 border-slate-700/70'
 : 'bg-slate-50 hover:bg-amber-50/70 border-slate-200/80'
 }`}
 >
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 flex-wrap">
 <p className={`text-xs font-bold truncate ${textStrong}`}>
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
 <div className={`border rounded-2xl p-6 sm:p-8 text-center max-w-xl mx-auto my-8 shadow-sm space-y-3 ${bgCard}`}>
 <h3 className={`text-base font-bold ${textStrong}`}>Még nincs felvett féléved</h3>
 <p className={`text-xs sm:text-sm ${textMuted}`}>
 Kattints a jobb alsó sarokban lévő lebegő <strong>„+”</strong> gombra új félév létrehozásához vagy a korábbi féléveid gyors feltöltéséhez!
 </p>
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
 className={`rounded-2xl p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between group ${
 isCurrent
 ? isOledMode
 ? 'bg-black border-2 border-amber-400 shadow-lg shadow-amber-400/10 ring-2 ring-amber-400/20'
 : darkMode
 ? 'bg-slate-900 border-2 border-amber-400 shadow-lg shadow-amber-400/10 ring-2 ring-amber-400/20'
 : 'bg-white border-2 border-amber-400 shadow-lg shadow-amber-400/15 ring-2 ring-amber-400/25'
 : `border shadow-sm hover:shadow-lg ${bgCard} ${
 darkMode ? 'hover:border-amber-400/60' : 'hover:border-amber-400'
 }`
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

 <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-4 sm:mb-5">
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
 Korrigált kreditindex
 </p>
 <p className={`text-lg sm:text-xl font-extrabold mt-1 ${textStrong}`}>
 {semStats.kki}
 </p>
 </div>
 </div>
 </div>

 <div className={`pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
 darkMode ? 'border-slate-800' : 'border-slate-100'
 }`}>
 <span className={textMuted}>
 Súlyozott átlag: <strong className={textStrong}>{semStats.atlag}</strong> • Aláírás: <strong className={textStrong}>{semStats.alairtDb}/{semStats.osszesTargy}</strong>
 </span>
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
 ) : activeView === 'calendar' ? (
 renderCalendarPage()
 ) : activeView === 'menu' ? (
 renderMenuPage()
 ) : activeView === 'subject' && activeSubject ? (
 renderSubjectPage()
 ) : (
 <div
 key={`view-semester-${selectedSemester}`}
 onAnimationEnd={() => {
  if (viewSlideDir !== 'none') setViewSlideDir('none');
 }}
 className={viewSlideDir === 'left' ? 'bge-view-slide-left' : viewSlideDir === 'right' ? 'bge-view-slide-right' : ''}
 >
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
 <h1 className={`font-bold text-sm sm:text-lg leading-tight transition truncate ${
 darkMode ? 'text-white group-hover:text-amber-400' : 'text-slate-900 group-hover:text-amber-600'
 }`}>
 BGE Progress
 </h1>
 <p className={`text-[11px] sm:text-xs font-semibold truncate max-w-[180px] sm:max-w-xs ${
 darkMode ? 'text-slate-300' : 'text-slate-600'
 }`}>
 {formatSemesterLabel(selectedSemester)}
 </p>
 </div>
 </button>

 <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
 {(isCurrentSemester(selectedSemester) || selectedSemester === currentTargetSemester) && renderCountdownBanner()}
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
 Kattints a jobb alsó sarokban lévő lebegő <strong>„+”</strong> gombra új tantárgy felvételéhez!
 </p>
 </div>
 )}

 {semesterSubjects.length > 0 && (
 <>
 {/* MA ESEDÉKES TEENDŐK ABLAK */}
 <section className="mb-4 sm:mb-5">
  <div className={`rounded-2xl border shadow-sm overflow-hidden transition-all ${
   todayDueItems.length > 0
    ? darkMode
     ? 'bg-slate-900/55 border-amber-400/45 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_rgba(0,0,0,0.38)]'
     : 'bg-white/62 border-amber-400/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_28px_rgba(15,23,42,0.08)]'
    : bgCard
  }`}>
   <button
    data-no-glass="ghost"
    type="button"
    onClick={() => {
     if (todayDueItems.length > 0) setIsTodayBoxCollapsed(prev => !prev);
    }}
    aria-expanded={todayDueItems.length > 0 ? !isTodayBoxCollapsed : undefined}
    className={`w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5 text-left transition ${
     todayDueItems.length > 0 ? 'cursor-pointer' : 'cursor-default'
    }`}
   >
    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
     <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
      todayDueItems.length > 0
       ? todayCompletedCount === todayDueItems.length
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
       {todayDueItems.length > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold ${
         todayCompletedCount === todayDueItems.length
          ? darkMode
           ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
           : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
          : darkMode
           ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
           : 'bg-amber-100 text-amber-900 border border-amber-300'
        }`}>
         {todayCompletedCount === todayDueItems.length
          ? `Minden rögzítve (${todayCompletedCount}/${todayDueItems.length})`
          : `${todayCompletedCount} / ${todayDueItems.length} rögzítve`}
        </span>
       )}
       {todayDueItems.some(it => it.isAwaitingGrading) && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 ${
         darkMode
          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/35'
          : 'bg-orange-100 text-orange-900 border border-orange-300'
        }`}>
         <Clock className="w-3 h-3 shrink-0" />
         <span>{todayDueItems.filter(it => it.isAwaitingGrading).length} eredményre vár</span>
        </span>
       )}
      </div>
      {todayDueItems.length === 0 && (
       <p className={`text-[11px] sm:text-xs mt-0.5 ${textMuted}`}>
        Mára nincs dátummal megadott előadás, gyakorlat, ZH vagy egyéb tétel, és nincs eredményre váró ZH/vizsga sem.
       </p>
      )}
     </div>
    </div>

    {todayDueItems.length > 0 && (
     <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 shrink-0">
      <span className="hidden sm:inline">{isTodayBoxCollapsed ? 'Megnyitás' : 'Összecsukás'}</span>
      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${!isTodayBoxCollapsed ? 'rotate-180' : ''}`} />
     </span>
    )}
   </button>

   <AnimatedPresence show={Boolean(todayDueItems.length > 0 && !isTodayBoxCollapsed)} variant="collapse" duration={220}>
    {todayDueItems.length > 0 && !isTodayBoxCollapsed && (
     <div className={`px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t space-y-2 ${
      darkMode ? 'border-white/10' : 'border-slate-200/80'
     }`}>
      {todayDueItems.map((item) => {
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
        const isExpired = typeof item.targetAtMs === 'number' && countdownNowMs >= item.targetAtMs;
        return (
         <div
          key={item.key}
          className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
           isExpired
            ? darkMode ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-emerald-50/80 border-emerald-300'
            : darkMode ? 'bg-cyan-500/10 border-cyan-400/35' : 'bg-cyan-50/80 border-cyan-300'
          }`}
         >
          <div className="flex items-center gap-2 min-w-0">
           <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 ${toneClasses}`}>
            {item.badgeLabel}
           </span>
           <div className="min-w-0">
            <p className={`text-xs sm:text-sm font-bold truncate ${textStrong}`}>
             {item.subjectName}
            </p>
            <p className={`text-[11px] truncate flex items-center gap-1.5 ${textMuted}`}>
             <span>{item.title}</span>
             {item.time && (
              <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
               • <Clock className="w-3 h-3 shrink-0" /> {item.time}
              </span>
             )}
            </p>
           </div>
          </div>

          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border shrink-0 self-start sm:self-center ${
           isExpired
            ? darkMode ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            : darkMode ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' : 'bg-cyan-100 text-cyan-900 border-cyan-300'
          }`}>
           {isExpired ? 'Elérkezett' : 'Ma esedékes'}
          </span>
         </div>
        );
       }

       if (item.kind === 'attendance_practice' || item.kind === 'attendance_lecture') {
        const isLec = item.kind === 'attendance_lecture';
        return (
         <div
          key={item.key}
          className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
           item.status === 'present'
            ? isLec
             ? darkMode ? 'bg-sky-500/10 border-sky-500/35' : 'bg-sky-50/80 border-sky-300'
             : darkMode ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-emerald-50/80 border-emerald-300'
            : item.status === 'absent'
             ? darkMode ? 'bg-rose-500/10 border-rose-500/35' : 'bg-rose-50/80 border-rose-300'
             : bgSubCard
          }`}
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
            <p className={`text-xs sm:text-sm font-bold truncate group-hover:text-amber-500 transition ${textStrong}`}>
             {item.subjectName}
            </p>
            <p className={`text-[11px] truncate flex items-center gap-1.5 ${textMuted}`}>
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
             item.status === 'present'
              ? isLec
               ? 'bg-sky-500 text-white shadow-sm'
               : 'bg-emerald-500 text-white shadow-sm'
              : darkMode
               ? 'bg-slate-800/90 text-slate-300 hover:bg-slate-700 border border-white/10'
               : 'bg-white/90 text-slate-700 hover:bg-slate-100 border border-slate-200'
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
             item.status === 'absent'
              ? 'bg-rose-500 text-white shadow-sm'
              : darkMode
               ? 'bg-slate-800/90 text-slate-300 hover:bg-slate-700 border border-white/10'
               : 'bg-white/90 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
           >
            <X className="w-3.5 h-3.5" /> Hiányzás
           </button>
          </div>
         </div>
        );
       }

       // Assessment row (ZH / Joker ZH / Vizsga / Pluszpont / Egyéb)
       const draftKey = item.key;
       const hasDraft = Object.prototype.hasOwnProperty.call(todayScoreDrafts, draftKey);
       const savedStr = item.hasValue ? String(item.achieved) : '';
       const inputVal = hasDraft ? todayScoreDrafts[draftKey] : savedStr;
       const isDirty = hasDraft && String(todayScoreDrafts[draftKey]).trim() !== savedStr;

       return (
        <div
         key={item.key}
         className={`p-2.5 sm:p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
          item.isGroupedUnderAttendance ? 'ml-3 sm:ml-5 border-l-2 border-l-emerald-500/70' : ''
         } ${
          item.hasValue && !isDirty
           ? darkMode ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-emerald-50/75 border-emerald-300'
           : item.isAwaitingGrading
            ? darkMode ? 'bg-orange-500/10 border-orange-500/40' : 'bg-orange-50/80 border-orange-300'
            : item.kind === 'joker_zh'
             ? darkMode ? 'bg-violet-500/10 border-violet-500/40' : 'bg-violet-50/80 border-violet-300'
             : bgSubCard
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
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border shrink-0 max-w-[110px] truncate ${toneClasses}`}>
           {item.badgeLabel}
          </span>
          <div className="min-w-0">
           <div className="flex items-center gap-1.5 flex-wrap">
            <p className={`text-xs sm:text-sm font-bold truncate group-hover:text-amber-500 transition ${textStrong}`}>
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
           <p className={`text-[11px] truncate flex items-center gap-1.5 flex-wrap ${textMuted}`}>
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

         <form
          onSubmit={(e) => {
           e.preventDefault();
           handleTodayAssessmentScoreSave(item.subjectId, item.assessmentId, inputVal, item.kind, item.key);
          }}
          className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0"
         >
          <div className="relative flex items-center flex-1 sm:flex-initial">
           <input
            type="number"
            step="any"
            placeholder={item.kind === 'joker_zh' ? 'Joker pont' : 'Elért pont'}
            value={inputVal}
            onChange={(e) =>
             setTodayScoreDrafts(prev => ({
              ...prev,
              [draftKey]: e.target.value
             }))
            }
            className={`w-full sm:w-28 border rounded-lg px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs font-bold focus:outline-none ${inputStyle}`}
           />
           {item.max !== null && (
            <span className={`ml-1.5 text-xs font-semibold whitespace-nowrap ${textMuted}`}>
             / {formatHu(item.max)} p
            </span>
           )}
          </div>
          <button
           type="submit"
           disabled={isSavingThis}
           title="Pontszám mentése"
           className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 transition cursor-pointer shrink-0 disabled:opacity-60 ${
            isDirty
             ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
             : item.hasValue
              ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm'
              : darkMode
               ? 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-white/15'
               : 'bg-slate-900 hover:bg-slate-800 text-white'
           }`}
          >
           <Check className="w-3.5 h-3.5" />
           <span>{isSavingThis ? '...' : isDirty ? 'Mentés' : item.hasValue ? 'Rögzítve' : 'Mentés'}</span>
          </button>
         </form>
        </div>
       );
      })}
     </div>
    )}
   </AnimatedPresence>
  </div>
 </section>

 <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-2.5 sm:mb-4">
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Aláírások</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.alairtDb} / {kpis.osszesTargy}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>tárgy aláírási szinten</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Kreditek</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.teljesitettKredit} / {kpis.felvettKredit}</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>teljesített / felvett kredit</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Kreditindex (KKI)</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>
 {kpis.ki} <span className={`text-xs sm:text-sm font-medium ${textMuted}`}>({kpis.kki})</span>
 </p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>Súlyozott átlag: {kpis.atlag}</p>
 </div>
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm ${bgCard}`}>
 <p className={`text-[11px] sm:text-xs font-medium uppercase ${textMuted}`}>Féléves pontarány</p>
 <p className={`text-xl sm:text-2xl font-bold mt-1 ${textStrong}`}>{kpis.pontArany}%</p>
 <p className={`text-[11px] sm:text-xs mt-1 ${textMuted}`}>
 {kpis.fMax > 0 ? `${kpis.fElert} / ${kpis.fMax} összpont` : `${kpis.fElert} összpont`}
 </p>
 </div>
 </section>

 <div className="mb-5">
 <button
 type="button"
 onClick={() => setIsAttendanceDashboardExpanded(prev => !prev)}
 aria-expanded={isAttendanceDashboardExpanded}
 className={`w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl border shadow-sm flex items-center justify-between gap-2.5 transition cursor-pointer ${
 isAttendanceDashboardExpanded
 ? darkMode
 ? 'bg-slate-900 border-amber-400/50 text-slate-100'
 : 'bg-white border-amber-400 text-slate-900'
 : darkMode
 ? 'bg-slate-900 hover:bg-slate-800/90 border-slate-800 text-slate-100'
 : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-900'
 }`}
 >
 <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
 <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold">
 <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
 <span>Jelenlét és ZH statisztika</span>
 </span>
 {!isAttendanceDashboardExpanded && (
 <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-amber-400/15 text-amber-300' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
 Gyak.: {semesterAttendanceSummary.practicePct !== null ? `${semesterAttendanceSummary.practicePct}%` : '—'} ({semesterAttendanceSummary.totalPracticePresent}/{semesterAttendanceSummary.totalPracticeClasses})
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-sky-500/15 text-sky-300' : 'bg-sky-50 text-sky-800 border border-sky-200'}`}>
 Előad.: {semesterAttendanceSummary.lecturePct !== null ? `${semesterAttendanceSummary.lecturePct}%` : '—'} ({semesterAttendanceSummary.totalLecturePresent}/{semesterAttendanceSummary.totalLectureClasses})
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
 ZH: {semesterZhSummary.overallPct !== null ? `${formatHu(semesterZhSummary.overallPct, 1)}%` : '—'}
 </span>
 </div>
 )}
 </div>
 <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 shrink-0">
 <span>{isAttendanceDashboardExpanded ? 'Bezárás' : 'Részletek'}</span>
 <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isAttendanceDashboardExpanded ? 'rotate-180' : ''}`} />
 </span>
 </button>

 <AnimatedPresence show={Boolean(isAttendanceDashboardExpanded)} variant="collapse" duration={220}>
 {isAttendanceDashboardExpanded && (
 <section className="bge-fluid-reveal grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-4 mt-2.5 sm:mt-3">
 {/* MINI KÁRTYA 1: GYAKORLATOK JELENLÉTE */}
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm flex flex-col justify-between gap-2.5 ${bgCard}`}>
 <div className="space-y-2">
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-amber-500">
 Gyakorlatok jelenléte
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-xl sm:text-2xl font-extrabold ${textStrong}`}>
 {semesterAttendanceSummary.practicePct !== null ? `${semesterAttendanceSummary.practicePct}%` : '—'}
 </span>
 <span className={`text-[11px] sm:text-xs font-medium ${textMuted}`}>
 {semesterAttendanceSummary.totalPracticePresent} / {semesterAttendanceSummary.totalPracticeClasses} alkalom
 </span>
 </div>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] sm:text-[11px] font-bold shrink-0">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'}`}>
 Jelen: {semesterAttendanceSummary.totalPracticePresent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700'}`}>
 Hiányzás: {semesterAttendanceSummary.totalPracticeAbsent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
 Hátra: {semesterAttendanceSummary.practiceRemaining}
 </span>
 </div>
 </div>

 <div className={`w-full h-2 rounded-full overflow-hidden flex ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-emerald-500 transition-all duration-300"
 style={{ width: `${semesterAttendanceSummary.practicePct ?? 0}%` }}
 />
 <div
 className="h-full bg-rose-500 transition-all duration-300"
 style={{ width: `${semesterAttendanceSummary.practiceAbsentPct}%` }}
 />
 </div>
 </div>

 {semesterAttendanceSummary.practiceRows.length > 0 ? (
 <div className={`pt-2 border-t space-y-1.5 max-h-36 overflow-y-auto pr-0.5 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
 {semesterAttendanceSummary.practiceRows.map((row) => (
 <button
 data-no-glass="ghost"
 key={`prac_${row.id}`}
 type="button"
 onClick={() => openSubjectPage(row.id, 'attendance', 'practice')}
 title={`${row.name} — Gyakorlati jelenlét megnyitása`}
 className={`w-full text-left px-2 py-1 rounded-lg transition cursor-pointer ${
 darkMode ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50'
 }`}
 >
 <div className="flex items-center justify-between gap-2 text-[11px]">
 <span className="flex items-center gap-1.5 min-w-0">
 <span className={`font-semibold truncate ${textStrong}`}>{row.name}</span>
 {row.hasReachedMegajanlottAttendance ? (
 <span
 title={`Megajánlott jegy gyakorlati jelenléti minimuma elérve (${row.practicePresent}/${row.minAttMegajanlott} alkalom)`}
 className={`inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 ${
 darkMode
 ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/40'
 : 'bg-emerald-100 text-emerald-600 ring-1 ring-emerald-500/35'
 }`}
 >
 <Check className="w-2.5 h-2.5 stroke-[3]" />
 </span>
 ) : row.hasReachedAlairasAttendance ? (
 <span
 title={`Aláírás gyakorlati jelenléti minimuma elérve (${row.practicePresent}/${row.minAttAlairas} alkalom)`}
 className={`inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 ${
 darkMode
 ? 'bg-sky-500/20 text-sky-400 ring-1 ring-sky-400/40'
 : 'bg-sky-100 text-sky-600 ring-1 ring-sky-500/35'
 }`}
 >
 <Check className="w-2.5 h-2.5 stroke-[3]" />
 </span>
 ) : null}
 </span>
 <span className="flex items-center gap-1.5 shrink-0 font-bold">
 {row.practiceTotal > 0 ? (
 <>
 <span className={
 !row.attendanceAlairasPossible
 ? 'text-rose-500'
 : row.practicePresent >= row.minAttAlairas
 ? 'text-emerald-500'
 : textStrong
 }>
 {row.practicePresent}/{row.practiceTotal}
 </span>
 {row.practiceAbsent > 0 && (
 <span className="text-rose-500 text-[10px]">({row.practiceAbsent} h.)</span>
 )}
 <span className={`text-[10px] ${textMuted}`}>{row.practicePresentPct}%</span>
 </>
 ) : (
 <span className={`text-[10px] font-normal ${textMuted}`}>Nincs beállítva</span>
 )}
 </span>
 </div>
 {row.practiceTotal > 0 && (
 <div className={`w-full h-1.5 rounded-full overflow-hidden flex mt-1 ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-emerald-500 transition-all duration-300"
 style={{ width: `${row.practicePresentPct ?? 0}%` }}
 />
 <div
 className="h-full bg-rose-500 transition-all duration-300"
 style={{ width: `${row.practiceAbsentPct}%` }}
 />
 </div>
 )}
 </button>
 ))}
 </div>
 ) : (
 <p className={`text-[11px] italic ${textMuted}`}>Nincs gyakorlati jelenléttel rendelkező tárgy.</p>
 )}
 </div>

 {/* MINI KÁRTYA 2: ELŐADÁSOK JELENLÉTE */}
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm flex flex-col justify-between gap-2.5 ${bgCard}`}>
 <div className="space-y-2">
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-sky-500">
 Előadások jelenléte <span className={`normal-case font-medium ${textMuted}`}>(nincs min.)</span>
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-xl sm:text-2xl font-extrabold ${textStrong}`}>
 {semesterAttendanceSummary.lecturePct !== null ? `${semesterAttendanceSummary.lecturePct}%` : '—'}
 </span>
 <span className={`text-[11px] sm:text-xs font-medium ${textMuted}`}>
 {semesterAttendanceSummary.totalLecturePresent} / {semesterAttendanceSummary.totalLectureClasses} alkalom
 </span>
 </div>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] sm:text-[11px] font-bold shrink-0">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'}`}>
 Jelen: {semesterAttendanceSummary.totalLecturePresent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700'}`}>
 Hiányzás: {semesterAttendanceSummary.totalLectureAbsent}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
 Hátra: {semesterAttendanceSummary.lectureRemaining}
 </span>
 </div>
 </div>

 <div className={`w-full h-2 rounded-full overflow-hidden flex ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-sky-500 transition-all duration-300"
 style={{ width: `${semesterAttendanceSummary.lecturePct ?? 0}%` }}
 />
 <div
 className="h-full bg-rose-500 transition-all duration-300"
 style={{ width: `${semesterAttendanceSummary.lectureAbsentPct}%` }}
 />
 </div>
 </div>

 {semesterAttendanceSummary.lectureRows.length > 0 ? (
 <div className={`pt-2 border-t space-y-1.5 max-h-36 overflow-y-auto pr-0.5 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
 {semesterAttendanceSummary.lectureRows.map((row) => (
 <button
 data-no-glass="ghost"
 key={`lec_${row.id}`}
 type="button"
 onClick={() => openSubjectPage(row.id, 'attendance', 'lecture')}
 title={`${row.name} — Előadás jelenlét megnyitása`}
 className={`w-full text-left px-2 py-1 rounded-lg transition cursor-pointer ${
 darkMode ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50'
 }`}
 >
 <div className="flex items-center justify-between gap-2 text-[11px]">
 <span className={`font-semibold truncate ${textStrong}`}>{row.name}</span>
 <span className="flex items-center gap-1.5 shrink-0 font-bold">
 {row.lectureTotal > 0 ? (
 <>
 <span className={textStrong}>
 {row.lecturePresent}/{row.lectureTotal}
 </span>
 {row.lectureAbsent > 0 && (
 <span className="text-rose-500 text-[10px]">({row.lectureAbsent} h.)</span>
 )}
 <span className={`text-[10px] ${textMuted}`}>{row.lecturePresentPct}%</span>
 </>
 ) : (
 <span className={`text-[10px] font-normal ${textMuted}`}>Nincs beállítva</span>
 )}
 </span>
 </div>
 {row.lectureTotal > 0 && (
 <div className={`w-full h-1.5 rounded-full overflow-hidden flex mt-1 ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-sky-500 transition-all duration-300"
 style={{ width: `${row.lecturePresentPct ?? 0}%` }}
 />
 <div
 className="h-full bg-rose-500 transition-all duration-300"
 style={{ width: `${row.lectureAbsentPct}%` }}
 />
 </div>
 )}
 </button>
 ))}
 </div>
 ) : (
 <p className={`text-[11px] italic ${textMuted}`}>Nincs előadás jelenléttel rendelkező tárgy.</p>
 )}
 </div>

 {/* 3. TÁBLÁZATOS ZH STATISZTIKA */}
 <div className={`p-3.5 sm:p-4 rounded-xl border shadow-sm flex flex-col justify-between gap-2.5 md:col-span-2 xl:col-span-1 ${bgCard}`}>
 <div className="space-y-2">
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-emerald-500">
 ZH statisztika
 </p>
 <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
 <span className={`text-xl sm:text-2xl font-extrabold ${textStrong}`}>
 {semesterZhSummary.overallPct !== null ? `${formatHu(semesterZhSummary.overallPct, 1)}%` : '—'}
 </span>
 <span className={`text-[11px] sm:text-xs font-medium ${textMuted}`}>
 {formatHu(semesterZhSummary.totalEarned)} / {semesterZhSummary.totalMax > 0 ? formatHu(semesterZhSummary.totalMax) : '—'} p
 </span>
 </div>
 </div>
 <div className="flex items-center gap-1.5 flex-wrap justify-end text-[10px] sm:text-[11px] font-bold shrink-0">
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'}`}>
 Teljes ZH arány: {semesterZhSummary.overallPct !== null ? `${formatHu(semesterZhSummary.overallPct, 1)}%` : '—'}
 </span>
 <span className={`px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
 {semesterZhSummary.gradedZhCount}/{semesterZhSummary.totalZhCount} ZH
 </span>
 </div>
 </div>

 <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div
 className="h-full bg-emerald-500 transition-all duration-300"
 style={{ width: `${semesterZhSummary.overallPct ?? 0}%` }}
 />
 </div>
 </div>

 {semesterZhSummary.rows.length > 0 ? (
 <div className={`pt-2 mx-0.5 mr-2.5 border-t max-h-44 overflow-y-auto overflow-x-auto ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
 <table className="w-full text-left border-collapse text-[11px] tabular-nums">
 <thead>
 <tr className={`border-b text-[10px] uppercase ${darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
 <th className="py-1.5 pr-1.5 font-bold">Tárgy / ZH</th>
 <th className="py-1.5 px-1 font-bold text-right">Pont</th>
 <th className="py-1.5 pl-1.5 pr-2 font-bold text-right">Arány</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-800/20">
 {semesterZhSummary.rows.map((sRow) => (
 <React.Fragment key={`zh_grp_${sRow.id}`}>
 <tr
 onClick={() => openSubjectPage(sRow.id, 'points')}
 title={`${sRow.name} — Részletek megnyitása`}
 className={`cursor-pointer transition-colors duration-150 ${
 darkMode ? 'bg-slate-800/45 hover:bg-slate-800/80' : 'bg-slate-50/90 hover:bg-amber-50/60'
 }`}
 >
 <td className={`py-1.5 pr-1.5 font-extrabold truncate max-w-[130px] ${textStrong}`}>
 {sRow.name}
 </td>
 <td className={`py-1.5 px-1 text-right font-bold whitespace-nowrap ${textStrong}`}>
 {formatHu(sRow.subjEarned)}{sRow.subjMax > 0 ? `/${formatHu(sRow.subjMax)} p` : ' p'}
 </td>
 <td className="py-1.5 pl-1.5 pr-2 text-right font-extrabold whitespace-nowrap text-emerald-500">
 {sRow.subjPct !== null ? `${formatHu(sRow.subjPct, 1)}%` : '—'}
 </td>
 </tr>
 {sRow.items.map((zhItem) => (
 <tr
 key={zhItem.id}
 onClick={() => openSubjectPage(sRow.id, 'points')}
 className={`cursor-pointer transition-colors duration-150 ${
 darkMode ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
 }`}
 >
 <td className={`py-1 pl-2.5 pr-1.5 font-medium ${textMuted}`}>
 {zhItem.title}
 </td>
 <td className={`py-1 px-1 text-right font-semibold whitespace-nowrap ${zhItem.hasScore ? textStrong : textMuted}`}>
 {zhItem.hasScore
 ? `${formatHu(zhItem.earned)}${zhItem.maxPts && zhItem.maxPts > 0 ? ` / ${formatHu(zhItem.maxPts)} p` : ' p'}`
 : `—${zhItem.maxPts && zhItem.maxPts > 0 ? ` / ${formatHu(zhItem.maxPts)} p` : ''}`
 }
 </td>
 <td className={`py-1 pl-1.5 pr-2 text-right font-bold whitespace-nowrap ${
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
 <p className={`text-[11px] italic ${textMuted}`}>Nincs rögzített ZH ebben a félévben.</p>
 )}
 </div>
 </section>
 )}
 </AnimatedPresence>
 </div>

 <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
 <div className="flex items-center gap-2">
 <h2 className={`text-base sm:text-lg font-bold ${textStrong}`}>
 Tantárgyak ({semesterSubjects.length})
 </h2>
 </div>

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
 </>
 )}

 <section key={`cards-${simpleView ? 'simple' : 'detail'}-${sortMode}`} className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 ${simpleView ? 'gap-2.5 sm:gap-3' : 'gap-3.5 sm:gap-4'}`}>
 {semesterSubjects.map(subj => {
 const st = subjectStatsMap[subj.id] || calcStats(subj);
 const hasJokerInSubject = (subj.assessments || []).some(a => a.isJokerRewritten);
 const isElective = (subj.courseType || 'mandatory') === 'elective';
 const alairasMin = Number(subj.alairasMin) || 0;
 const megajanlottMin = st.megajanlottMin;
 const megajanlottMinZH = st.megajanlottMinZH;

 const barElert = st.osszElert;
 const barBaseMax = st.osszMax;
 const barMegajanlottMin = megajanlottMin;

 const barMax = Math.max(barBaseMax, alairasMin, barMegajanlottMin, megajanlottMinZH, 1);
 const fillPct = Math.min(100, Math.max(0, (barElert / barMax) * 100));
 const alairasMarkerPct = Math.min(100, Math.max(0, (alairasMin / barMax) * 100));
 const zhMinMarkerPct = Math.min(100, Math.max(0, (megajanlottMinZH / barMax) * 100));
 const megajanlottMarkerPct = Math.min(100, Math.max(0, (barMegajanlottMin / barMax) * 100));

 let barColorClass = 'bg-yellow-400';
 if (st.isFailed) {
 barColorClass = 'bg-rose-500';
 } else if (st.megajanlottTeljesul || st.progressStage === 'offered') {
 barColorClass = 'bg-emerald-500';
 } else if (st.alairasTeljesul) {
 barColorClass = 'bg-blue-500';
 }

 let progressBadgeClass = darkMode
 ? 'bg-yellow-400/20 text-yellow-300 border border-yellow-400/30'
 : 'bg-yellow-100 text-yellow-800 border border-yellow-300';
 if (st.progressStage === 'failed') {
 progressBadgeClass = darkMode
 ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
 : 'bg-rose-100 text-rose-800 border border-rose-300';
 } else if (st.progressStage === 'offered') {
 progressBadgeClass = darkMode
 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
 : 'bg-emerald-100 text-emerald-800 border-emerald-300';
 } else if (st.progressStage === 'joker_pending') {
 progressBadgeClass = darkMode
 ? 'bg-violet-500/25 text-violet-200 border border-violet-400/50'
 : 'bg-violet-100 text-violet-900 border border-violet-300';
 } else if (st.progressStage === 'exam') {
 progressBadgeClass = darkMode
 ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
 : 'bg-blue-100 text-blue-800 border-blue-300';
 }

 const cardSurfaceClass = st.isFailed
 ? darkMode
 ? 'bg-rose-950/30 border-rose-500/50 hover:border-rose-400'
 : 'bg-rose-50/90 border-rose-300 hover:border-rose-400'
 : bgCard;

 const gradeColors = {
 5: 'bg-emerald-500 text-white shadow-emerald-500/30',
 4: 'bg-lime-400 text-slate-950 shadow-lime-400/30',
 3: 'bg-amber-400 text-slate-950 shadow-amber-400/30',
 2: 'bg-orange-500 text-white shadow-orange-500/30',
 1: 'bg-rose-600 text-white shadow-rose-600/35'
 };

 const ms = st.nextOfferedMilestone;
 const gradeLabelPrefix = (st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy' : 'Megajánlott';
 const showLargeBadge = st.isGradeOnlyCard || st.progressStage === 'offered';
 const needsMoreZhPointsAfterTotalMet = Boolean(
 !st.isFailed &&
 !st.isGradeOnlyCard &&
 !st.isExamCourse &&
 !st.needsAutoExam &&
 st.megajanlottPontOk &&
 megajanlottMinZH > 0 &&
 !st.megajanlottZHOk &&
 st.megajanlottZHHianyzik > 0
 );
 let nextGradeText = '';
 if (!st.isFailed && !st.isGradeOnlyCard) {
 const gradeSuffix = { 2: '2-eshez', 3: '3-ashoz', 4: '4-eshez', 5: '5-öshöz' };
 if (needsMoreZhPointsAfterTotalMet) {
 nextGradeText = ms.allMaxed
 ? `${gradeLabelPrefix} 5-ös összpontszám megvan`
 : `${gradeLabelPrefix} ${gradeSuffix[ms.targetGrade]} összpontszámból még ${formatHu(ms.needed)} p kell`;
 } else if (ms.allMaxed && (st.isExamCourse || st.needsAutoExam || st.megajanlottZHOk)) {
 nextGradeText = `${gradeLabelPrefix} 5-ös elérve!`;
 } else if (ms.targetGrade === 2) {
 const effectiveNeeded2 = (!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0)
 ? Math.max(ms.needed, st.megajanlottZHHianyzik)
 : ms.needed;
 nextGradeText = `${gradeLabelPrefix} 2-eshez még ${formatHu(effectiveNeeded2)} p kell`;
 } else {
 const effectiveNeededHigher = (!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0)
 ? Math.max(ms.needed, st.megajanlottZHHianyzik)
 : ms.needed;
 nextGradeText = `${gradeLabelPrefix} ${gradeSuffix[ms.targetGrade]} még ${formatHu(effectiveNeededHigher)} p kell`;
 }
 }

 if (simpleView) {
 return (
 <div
 key={subj.id}
 onClick={() => openSubjectPage(subj.id, 'points')}
 className={`min-w-0 rounded-2xl border p-3.5 sm:p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
 >
 <div className="flex items-start justify-between gap-2.5">
 <div className="min-w-0">
 <div className="flex items-center gap-1.5 flex-wrap mb-1">
 <span className="text-xs font-semibold text-amber-500">{subj.credits} kredit</span>
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleToggleCourseType(subj);
 }}
 title="Kattints a besorolás váltásához (Kötelező / Szabadon választott)"
 className={`px-2 py-0.5 text-[10px] font-bold rounded-full border transition cursor-pointer ${
 isElective
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
 : darkMode
 ? 'bg-sky-500/15 text-sky-300 border-sky-500/35 hover:bg-sky-500/25'
 : 'bg-sky-50 text-sky-700 border-sky-300 hover:bg-sky-100'
 }`}
 >
 {isElective ? 'Szabadon választott' : 'Kötelező'}
 </button>
 {st.isExamCourse && !st.isGradeOnlyCard && (
 <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
 darkMode
 ? 'bg-violet-500/15 text-violet-300 border-violet-500/35'
 : 'bg-violet-50 text-violet-700 border-violet-300'
 }`}>
 Vizsgakurzus{st.examAttemptCount > 1 ? ` (${st.examAttemptCount}./3)` : ''}
 </span>
 )}
 </div>
 <h3 className={`font-bold text-base leading-snug break-words ${textStrong}`}>{subj.name}</h3>
 </div>

 {showLargeBadge ? (
 <div
 className={`-mt-3.5 sm:-mt-4 -mr-1 px-3.5 sm:px-4 pt-3.5 sm:pt-4 pb-2.5 rounded-b-2xl shadow-md flex flex-col items-center justify-center shrink-0 select-none ${
 st.isFailed
 ? gradeColors[1]
 : st.projectedGrade
 ? gradeColors[st.projectedGrade] || 'bg-emerald-500 text-white'
 : darkMode
 ? 'bg-slate-800 text-slate-400 border-x border-b border-slate-700'
 : 'bg-slate-200 text-slate-500'
 }`}
 >
 <span className="text-[8px] font-extrabold uppercase tracking-wider opacity-85 leading-none mb-1">
 {st.isFailed ? 'Megbuktam' : (st.isSimulatedGrade ? 'Szim.' : (st.isExamCourse || st.needsAutoExam ? 'Vizsgajegy' : (st.hasManualGrade ? 'Jegy' : 'Megajánlott')))}
 </span>
 <span className="text-2xl sm:text-3xl font-black leading-none tracking-tight">
 {st.isFailed ? '1' : (st.projectedGrade ?? '—')}
 </span>
 </div>
 ) : (
 <div className="text-right shrink-0">
 <span className={`text-base sm:text-lg font-extrabold block leading-tight ${textStrong}`}>
 {st.needsAutoExam && !st.hasAutoExamScore ? '?' : formatHu(st.osszElert)} p
 {st.osszMax > 0 && (
 <span className={`text-xs font-medium ${textMuted}`}> / {formatHu(st.osszMax)}</span>
 )}
 </span>
 </div>
 )}
 </div>

 {!st.isGradeOnlyCard && st.needsAutoExam && (
 <div className={`mt-2.5 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
 darkMode
 ? 'bg-amber-950/45 border-amber-600/75 text-amber-100'
 : 'bg-amber-100/85 border-amber-600/75 text-amber-950'
 }`}>
 <span className="font-extrabold uppercase tracking-wider text-[11px] px-2 py-0.5 rounded bg-amber-700 text-white">
 VIZSGA
 </span>
 <span className="font-bold">
 Max: 100 p • Elért: {st.hasAutoExamScore ? `${formatHu(st.osszElert)} p` : '—'}
 </span>
 </div>
 )}

 {!st.isGradeOnlyCard && (
 <div className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 ${darkMode ? 'border-slate-800/80' : 'border-slate-100'}`}>
 {st.progressLabel ? (
 <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full whitespace-nowrap ${progressBadgeClass}`}>
 {st.progressLabel}
 </span>
 ) : (
 <span />
 )}
 {!st.isFailed && (
 <span className={`text-[11px] font-medium truncate ${
 needsMoreZhPointsAfterTotalMet
 ? (darkMode ? 'text-amber-400 font-semibold' : 'text-amber-600 font-semibold')
 : (ms.allMaxed && st.megajanlottTeljesul ? 'text-emerald-500 font-semibold' : textMuted)
 }`}>
 {needsMoreZhPointsAfterTotalMet
 ? `ZH-kból még ${formatHu(st.megajanlottZHHianyzik)} p kell`
 : nextGradeText}
 </span>
 )}
 </div>
 )}
 </div>
 );
 }

 return (
 <div
 key={subj.id}
 onClick={() => openSubjectPage(subj.id, 'points')}
 className={`min-w-0 rounded-2xl border p-4 sm:p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${cardSurfaceClass}`}
 >
 <div>
 <div className="flex justify-between items-start gap-3 mb-3">
 <div className="min-w-0 pt-0.5">
 <div className="flex items-center gap-1.5 flex-wrap mb-1">
 <span className="text-xs font-semibold text-amber-500">{subj.credits} kredit</span>
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleToggleCourseType(subj);
 }}
 title="Kattints a besorolás váltásához (Kötelező / Szabadon választott)"
 className={`px-2 py-0.5 text-[10px] font-bold rounded-full border transition cursor-pointer ${
 isElective
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
 : darkMode
 ? 'bg-sky-500/15 text-sky-300 border-sky-500/35 hover:bg-sky-500/25'
 : 'bg-sky-50 text-sky-700 border-sky-300 hover:bg-sky-100'
 }`}
 >
 {isElective ? 'Szabadon választott' : 'Kötelező'}
 </button>
 {st.isExamCourse && !st.isGradeOnlyCard && (
 <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
 darkMode
 ? 'bg-violet-500/15 text-violet-300 border-violet-500/35'
 : 'bg-violet-50 text-violet-700 border-violet-300'
 }`}>
 Vizsgakurzus{st.examAttemptCount > 1 ? ` (${st.examAttemptCount}./3)` : ''}
 </span>
 )}
 {hasJokerInSubject && !st.isGradeOnlyCard && (
 <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-violet-600/20 text-violet-400 border border-violet-500/30">
 <JokerIcon className="w-3 h-3" /> Joker ZH
 </span>
 )}
 </div>
 <h3 className={`font-bold text-base sm:text-lg leading-snug break-words ${textStrong}`}>{subj.name}</h3>
 </div>

 {showLargeBadge ? (
 <div
 className={`-mt-4 sm:-mt-5 -mr-1 px-4 sm:px-5 pt-4 sm:pt-5 pb-3 rounded-b-2xl shadow-lg flex flex-col items-center justify-center shrink-0 select-none ${
 st.isFailed
 ? gradeColors[1]
 : st.projectedGrade
 ? gradeColors[st.projectedGrade] || 'bg-emerald-500 text-white'
 : darkMode
 ? 'bg-slate-800 text-slate-400 border-x border-b border-slate-700'
 : 'bg-slate-200 text-slate-500'
 }`}
 >
 <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-85 leading-none mb-1">
 {st.isFailed ? 'Megbuktam' : (st.isSimulatedGrade ? 'Szim. jegy' : (st.isExamCourse || st.needsAutoExam ? 'Vizsgajegy' : (st.hasManualGrade ? 'Jegy' : 'Megajánlott')))}
 </span>
 <span className="text-3xl sm:text-4xl font-black leading-none tracking-tight">
 {st.isFailed ? '1' : (st.projectedGrade ?? '—')}
 </span>
 </div>
 ) : (
 st.progressLabel && (
 <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full shrink-0 whitespace-nowrap ${progressBadgeClass}`}>
 {st.progressLabel}
 </span>
 )
 )}
 </div>

 {!st.isGradeOnlyCard && (
 <>
 {st.needsAutoExam && (
 <div className={`mb-3.5 p-3 rounded-xl border-2 flex items-center justify-between gap-2 ${
 darkMode
 ? 'bg-amber-950/45 border-amber-600/80 text-amber-100'
 : 'bg-amber-100/85 border-amber-600/80 text-amber-950'
 }`}>
 <div className="flex items-center gap-2">
 <span className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase tracking-wider bg-amber-700 text-white">
 VIZSGA{st.autoExamAttemptCount > 1 ? ` (${st.autoExamAttemptCount}./3)` : ''}
 </span>
 <span className="text-xs font-bold">
 Max: 100 p
 </span>
 </div>
 <div className="text-right">
 <span className="text-xs font-extrabold">
 Elért: {st.hasAutoExamScore ? `${formatHu(st.osszElert)} / 100 p` : '? / 100 p'}
 </span>
 {!st.isFailed && (
 <span className="block text-[10px] font-semibold opacity-85">
 {nextGradeText}
 </span>
 )}
 </div>
 </div>
 )}

 {st.isExamCourse ? (
 <div className="mb-4 flex justify-center">
 <div className={`w-full py-2.5 px-3 rounded-xl border-2 text-center ${
 darkMode ? 'border-slate-200 bg-slate-800' : 'border-slate-900 bg-white'
 }`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide ${
 darkMode ? 'text-slate-300' : 'text-slate-700'
 }`}>
 Összesen
 </p>
 <p className={`text-base sm:text-lg font-extrabold mt-0.5 ${
 darkMode ? 'text-white' : 'text-slate-950'
 }`}>
 {st.hasExamScore ? formatHu(st.osszElert) : '?'}
 <span className={`text-xs sm:text-sm font-medium ${
 darkMode ? 'text-slate-400' : 'text-slate-600'
 }`}>
 {' '}/ 100 p
 </span>
 </p>
 </div>
 </div>
 ) : (
 <div className={`grid grid-cols-3 gap-1.5 sm:gap-2 items-center text-center rounded-xl p-2 mb-4 border transition-opacity ${bgSubCard} ${
 st.needsAutoExam ? 'opacity-40 grayscale' : ''
 }`}>
 <div className="py-1">
 <p className={`text-[10px] sm:text-[11px] ${textMuted}`}>ZH pontok</p>
 <p className={`text-xs sm:text-sm font-bold ${textStrong}`}>
 {formatHu(st.zhElert)}
 {st.zhMax > 0 && <span className={`text-[11px] sm:text-xs font-normal ${textMuted}`}> / {formatHu(st.zhMax)}</span>}
 </p>
 </div>
 <div className="py-1">
 <p className={`text-[10px] sm:text-[11px] ${textMuted}`}>Plusz + Egyéb</p>
 <p className="text-xs sm:text-sm font-bold text-emerald-500">
 +{formatHu(+(st.pluszElert + st.egyebElert).toFixed(2), 2)}
 </p>
 </div>
 <div className={`py-1 px-1 sm:px-1.5 rounded-lg border-2 ${darkMode ? 'border-slate-200 bg-slate-800' : 'border-slate-900 bg-white'}`}>
 <p className={`text-[10px] sm:text-[11px] font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Összesen</p>
 <p className={`text-xs sm:text-sm font-extrabold ${darkMode ? 'text-white' : 'text-slate-950'}`}>
 {formatHu(st.regularOsszElert)}
 {st.regularOsszMax > 0 && <span className={`text-[11px] sm:text-xs font-medium ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}> / {formatHu(st.regularOsszMax)}</span>}
 </p>
 </div>
 </div>
 )}

 <div className="mb-4">
 <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] mb-1.5">
 {st.isExamCourse ? (
 <span className="text-violet-400 font-semibold">Vizsgakurzus (aláírás nem szükséges)</span>
 ) : st.needsAutoExam ? (
 <span className="text-amber-500 font-semibold">Vizsgára bocsátva (aláírás megvan)</span>
 ) : (
 <span className={`flex items-center gap-1 ${textMuted}`}>
 <span className={`inline-block w-2 h-2 rounded-full ${darkMode ? 'bg-white' : 'bg-slate-900'}`} />
 Aláírás: <strong className={textStrong}>{formatHu(alairasMin)} p</strong>
 </span>
 )}

 <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
 {!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0 && (
 <span className={`flex items-center gap-1 ${textMuted}`}>
 <span
 className={`inline-block w-2 h-2 rounded-full bg-white ${
 darkMode ? '' : 'border border-slate-400'
 }`}
 />
 ZH min: <strong className={textStrong}>{formatHu(megajanlottMinZH)} p</strong>
 </span>
 )}
 {barMegajanlottMin > 0 && (
 <span className={`flex items-center gap-1 ${textMuted}`}>
 <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
 {(st.isExamCourse || st.needsAutoExam) ? '2-es határ:' : 'Megajánlott:'}{' '}
 <strong className="text-emerald-500">{formatHu(barMegajanlottMin)} p</strong>
 </span>
 )}
 </div>
 </div>

 <div className={`relative isolate w-full h-3.5 rounded-full overflow-visible ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
 <div className="w-full h-full rounded-full overflow-hidden">
 <div
 className={`h-full transition-all duration-300 ${barColorClass}`}
 style={{ width: `${fillPct}%` }}
 />
 </div>

 {!st.isExamCourse && !st.needsAutoExam && alairasMin > 0 && (
 <div
 title={`Aláírás minimum: ${formatHu(alairasMin)} pont`}
 style={{ left: `${alairasMarkerPct}%` }}
 className={`absolute -top-1 -bottom-1 w-[3px] rounded-full z-10 ${darkMode ? 'bg-white' : 'bg-slate-900'}`}
 />
 )}

 {!st.isExamCourse && !st.needsAutoExam && megajanlottMinZH > 0 && (
 <div
 title={`ZH összpontszám minimum (megajánlotthoz): ${formatHu(megajanlottMinZH)} pont`}
 style={{ left: `${zhMinMarkerPct}%` }}
 className={`absolute -top-1.5 -bottom-1.5 w-[3.5px] rounded-full z-20 bg-white ring-1 ${
 darkMode ? 'ring-slate-950' : 'ring-slate-900/50'
 } ${megajanlottMinZH === alairasMin ? 'translate-x-[4px]' : ''}`}
 />
 )}

 {barMegajanlottMin > 0 && (
 <div
 title={`${(st.isExamCourse || st.needsAutoExam) ? 'Vizsgajegy 2-es' : 'Megajánlott jegy'} minimum: ${formatHu(barMegajanlottMin)} pont`}
 style={{ left: `${megajanlottMarkerPct}%` }}
 className={`absolute -top-1.5 -bottom-1.5 w-[3.5px] rounded-full z-30 bg-emerald-500 ring-1 ${
 darkMode ? 'ring-slate-950' : 'ring-white'
 } ${!st.isExamCourse && !st.needsAutoExam && (barMegajanlottMin === megajanlottMinZH || barMegajanlottMin === alairasMin) ? 'translate-x-[4px]' : ''}`}
 />
 )}
 </div>

 <div className="flex flex-col gap-0.5 text-[11px] mt-1.5">
 {st.isFailed ? (
 <span className="text-rose-500 font-semibold">
 {st.autoFailedByNoSignature
 ? 'Nincs aláírás • Vizsgára nem bocsátható (újrafelvétel 1 év múlva)'
 : 'Nem teljesített tárgy • Nem számít az átlagba'}
 </span>
 ) : (
 <>
 {!st.isExamCourse && !st.needsAutoExam && (
 <span className={st.alairasTeljesul ? 'text-emerald-500 font-semibold' : textMuted}>
 {st.alairasTeljesul
 ? 'Aláírás pontszám megvan'
 : `Aláíráshoz még ${formatHu(st.alairasHianyzik)} p kell`}
 </span>
 )}
 {needsMoreZhPointsAfterTotalMet && (
 <span className={darkMode ? 'text-amber-400 font-semibold' : 'text-amber-600 font-semibold'}>
 ZH-kból még {formatHu(st.megajanlottZHHianyzik)} p kell a megajánlott jegyhez (min. {formatHu(megajanlottMinZH)} p)
 </span>
 )}
 <span className={!needsMoreZhPointsAfterTotalMet && (ms.allMaxed || ms.targetGrade > 2) ? 'text-emerald-500 font-semibold' : textMuted}>
 {nextGradeText}
 </span>
 </>
 )}
 </div>
 </div>
 </>
 )}
 </div>

 <div className={`pt-3 mt-2 border-t flex items-center justify-between gap-2 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
 <div className="text-xs">
 {st.isGradeOnlyCard ? (
 <span className={`text-xs font-medium ${st.isFailed ? 'text-rose-500 font-semibold' : textMuted}`}>
 {st.isFailed
 ? 'Megbuktam☹️ • Pontszámítás kikapcsolva'
 : st.disablePointCalc
 ? 'Pontszámítás kikapcsolva'
 : 'Kézzel rögzített jegy'}
 </span>
 ) : st.isExamCourse ? (
 <span className={`px-2.5 py-1 rounded-lg font-medium ${
 darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-700'
 }`}>
 Vizsgakurzus (nincs jelenlét)
 </span>
 ) : st.totalClasses > 0 ? (
 <span className={`px-2.5 py-1 rounded-lg font-medium ${
 !st.attendanceAlairasPossible
 ? 'bg-rose-500/20 text-rose-400 font-bold'
 : st.presentCount >= st.minAttAlairas
 ? 'bg-emerald-500/15 text-emerald-500'
 : darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
 }`}>
 Jelenlét: <strong>{st.presentCount}</strong> / {st.totalClasses} (min. {st.minAttAlairas})
 </span>
 ) : (
 <span className={`text-xs ${textMuted}`}>Nincs gyakorlati jelenlét</span>
 )}
 </div>
 <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition shrink-0 ${
 darkMode ? 'bg-slate-800 text-amber-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-900 hover:bg-amber-400'
 }`}>
 Megnyitás →
 </span>
 </div>
 </div>
 );
 })}
 </section>

 {appFooter}
 </main>

 </div>
 ))}

 {/* FIX POZÍCIÓJÚ LEBEGŐ GYŰJTŐ GOMBOK AZ ALSÓ NAVIGÁCIÓS SÁV FELETT */}
 {!isAnyModalOpen && (activeView === 'home' ? (
 <div data-home-plus-menu="true" className="fixed bottom-[82px] right-4 sm:bottom-[86px] sm:right-7 z-30 flex flex-col items-end gap-3">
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
 ) : activeView === 'semester' ? (
 <>
 {hasMissingAttendanceDates && (
 <div className="fixed bottom-[82px] left-4 sm:bottom-[86px] sm:left-7 z-30">
 <button
 type="button"
 onClick={handleOpenTimetableImportModal}
 title="Neptun órarend Excel importálása a hiányzó jelenléti dátumok és időpontok kitöltéséhez"
 className={`bge-fluid-reveal px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full border-2 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-2xl transition transform hover:scale-105 active:scale-95 cursor-pointer relative ${
 darkMode
 ? 'bg-slate-900/78 hover:bg-slate-800/90 text-amber-300 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
 : 'bg-white/85 hover:bg-amber-50 text-slate-900 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
 }`}
 >
 <span className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
 <FileSpreadsheet className="w-4 h-4" />
 </span>
 <span className="whitespace-nowrap">Órarend import</span>
 <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white leading-none">
 {subjectsMissingAttendanceDates.length}
 </span>
 </button>
 </div>
 )}
 <div data-collector-menu="true" className="fixed bottom-[82px] right-4 sm:bottom-[86px] sm:right-7 z-30 flex flex-col items-end gap-3">
 {(isCollectorMenuOpen || isCollectorClosing) && (() => {
 const selectedJokerForCapsule = pendingJokerInfo || activeJokerInfo;
 return (
 <div className={`bge-liquid-glass-panel ${isCollectorClosing ? 'bge-liquid-glass-closing' : 'bge-liquid-glass-open'} rounded-3xl border p-2.5 sm:p-3 shadow-2xl flex flex-col items-stretch gap-2 min-w-[225px] max-w-[280px] sm:min-w-[245px] ${
 darkMode
 ? 'bg-slate-900/52 border-white/20 ring-1 ring-amber-400/35 text-slate-100 shadow-black/75'
 : 'bg-white/50 border-white/80 ring-1 ring-amber-400/40 text-slate-900 shadow-slate-900/18'
 }`}>
 <button
 type="button"
 onClick={() => {
 closeCollectorMenuAnimated(() => handleOpenJokerModal());
 }}
 disabled={semesterSubjects.length === 0}
 title={
 selectedJokerForCapsule
 ? `Kiválasztott Joker ZH: ${selectedJokerForCapsule.subject.name} — ${selectedJokerForCapsule.assessment.title}`
 : 'Tetszőleges tantárgy egyik ZH-jának javítása Joker ZH-val'
 }
 className={`bge-liquid-item-1 w-full px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold disabled:opacity-45 disabled:cursor-not-allowed text-white flex flex-col items-stretch gap-1.5 cursor-pointer ${
 pendingJokerInfo
 ? 'bg-gradient-to-r from-violet-600/90 via-fuchsia-600/90 to-amber-500/90 ring-2 ring-amber-300/80 shadow-md'
 : 'bg-violet-600/88 hover:bg-violet-500/95 shadow-md'
 }`}
 >
 <span className="flex items-center justify-between gap-2 w-full">
 <span className="flex items-center gap-2 min-w-0">
 <JokerIcon className="w-4 h-4 shrink-0" />
 <span className="truncate">JOKER ZH</span>
 </span>
 {selectedJokerForCapsule && (
 <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
 )}
 </span>
 {selectedJokerForCapsule && (
 <span className="w-full pt-1.5 border-t border-white/25 text-[10px] sm:text-[11px] font-semibold text-white/95 leading-snug text-left truncate block">
 {selectedJokerForCapsule.subject.name} — {selectedJokerForCapsule.assessment.title}
 {pendingJokerInfo ? ' (várakozik)' : ''}
 </span>
 )}
 </button>

 <button
 type="button"
 onClick={() => {
 closeCollectorMenuAnimated(() => handleOpenAvgCalcModal());
 }}
 disabled={semesterSubjects.length === 0}
 title="Átlagszámoló (1–5 skálás tervező a félév tárgyaival)"
 className="bge-liquid-item-2 w-full px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold bg-cyan-400/88 hover:bg-cyan-300/95 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 shadow-md flex items-center justify-between gap-2 cursor-pointer"
 >
 <span className="flex items-center gap-2">
 <Calculator className="w-4 h-4 shrink-0" />
 <span>Átlagszámoló</span>
 </span>
 </button>

 <button
 type="button"
 onClick={() => {
 closeCollectorMenuAnimated(() => handleOpenCreateNewSubjectModal());
 }}
 title="Új tantárgy felvétele"
 className="bge-liquid-item-3 w-full px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold bg-amber-400/90 hover:bg-amber-300/95 text-slate-950 shadow-md flex items-center justify-between gap-2 cursor-pointer"
 >
 <span className="flex items-center gap-2">
 <Plus className="w-4 h-4 stroke-[2.75] shrink-0" />
 <span>Új tantárgy (+)</span>
 </span>
 </button>
 </div>
 );
 })()}

 <button
 type="button"
 onClick={toggleCollectorMenu}
 aria-expanded={isCollectorMenuOpen && !isCollectorClosing}
 title="Új tantárgy, Átlagszámoló, Joker ZH"
 aria-label="Eszközök kapszula"
 className={`w-12 sm:w-14 py-2.5 sm:py-3 rounded-full flex flex-col items-center justify-center gap-1.5 transition transform hover:scale-105 active:scale-95 cursor-pointer relative ${
 isCollectorMenuOpen
 ? 'bg-slate-900 text-amber-400 border-2 border-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.75)]'
 : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.75)] hover:shadow-[0_0_34px_rgba(251,191,36,0.95)]'
 }`}
 >
 {isCollectorMenuOpen ? (
 <X className="w-6 h-6 stroke-[2.75] my-2" />
 ) : (
 <>
 <span className="w-6 h-6 rounded-full bg-black/15 text-slate-950 flex items-center justify-center">
 <JokerIcon className="w-3.5 h-3.5 text-slate-950" />
 </span>
 <span className="w-6 h-6 rounded-full bg-black/15 text-slate-950 flex items-center justify-center">
 <Calculator className="w-3.5 h-3.5 stroke-[2.3] text-slate-950" />
 </span>
 <span className="w-6 h-6 rounded-full bg-black/15 text-slate-950 flex items-center justify-center">
 <Plus className="w-3.5 h-3.5 stroke-[2.75] text-slate-950" />
 </span>
 </>
 )}
 {!isCollectorMenuOpen && pendingJokerInfo && (
 <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-85" />
 <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-violet-600 border-2 border-white" />
 </span>
 )}
 </button>
 </div>
 </>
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
 onClick={() => !isSavingPastSemesters && setIsPastSemestersWizardOpen(false)}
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
 <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">
 Múltbéli félévek gyors feltöltése
 </h2>
 <p className={`text-[11px] font-semibold truncate ${modalHeaderEmerald}`}>
 {wizardStepIndex === 0
 ? `Aktuális időszak: ${currentSemesterMeta.code} (${currentSemesterMeta.seasonLabel})`
 : `${wizardStepIndex} / ${totalPastSteps}. múltbéli félév • ${activePastSem?.fullLabel}`}
 </p>
 </div>
 </div>
 <button
  data-no-glass="true"
 type="button"
 disabled={isSavingPastSemesters}
 onClick={() => setIsPastSemestersWizardOpen(false)}
 className={`p-1.5 cursor-pointer shrink-0 disabled:opacity-50 ${modalCloseBtn}`}
 >
 <X className="w-5 h-5" />
 </button>
 </div>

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
 row.courseType === 'elective' ? 'mandatory' : 'elective'
 )
 }
 className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
 row.courseType === 'elective'
 ? darkMode
 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
 : 'bg-emerald-50 text-emerald-700 border-emerald-300'
 : darkMode
 ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
 : 'bg-sky-50 text-sky-700 border-sky-300'
 }`}
 >
 {row.courseType === 'elective' ? 'Szab. választott' : 'Kötelező'}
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
 Elért jegy (1–5)
 </label>
 {isFail && (
 <span className="text-[11px] font-bold text-rose-500">
 1-es = Bukott tárgy (nem számít az átlagba)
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
 {g}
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
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsPastSemestersWizardOpen(false)}
 className={`px-4 py-2 text-xs sm:text-sm rounded-xl cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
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
 disabled={isSavingPastSemesters}
 onClick={handleSavePastSemestersWizard}
 className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-md transition cursor-pointer"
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
 <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">
 Neptun Excel fájl feltöltése
 </h2>
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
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
        <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">
         {isReviewStep ? 'Tárgyak párosítása és megerősítés' : 'Neptun órarend importálása (Excel)'}
        </h2>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400/20 text-amber-500 border border-amber-400/40 shrink-0">
         {isReviewStep ? '2 / 2. lépés' : '1 / 2. lépés'}
        </span>
       </div>
       <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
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
              <span className={`text-xs sm:text-sm font-extrabold truncate ${textStrong}`}>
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
           <p className={`text-xs sm:text-sm font-extrabold truncate ${textStrong}`}>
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
             <p className={`font-bold truncate ${textStrong}`}>{m.subjectName}</p>
             {m.excelCourseName && normalizeCourseNameForTimetable(m.excelCourseName) !== normalizeCourseNameForTimetable(m.subjectName) && (
              <span className={`text-[10px] truncate max-w-[160px] ${textMuted}`}>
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>BGE Progress élő használati adatok</p>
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
 <span className="flex items-center gap-1.5 truncate">
 <GraduationCap className="w-4 h-4 shrink-0" />
 <span className="truncate">Szakok szerinti bontás</span>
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

 {/* 2. JELENLEG AKTÍV (ÉLŐ MUNKAMENET) */}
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
 A regisztráltak száma minden egyedi belépett Google-fiókot számol, az élő aktív számláló pedig az elmúlt 3 percben aktív munkameneteket mutatja.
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

 {/* ÁTLAGSZÁMOLÓ MODAL */}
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderCyan}`}>{formatSemesterLabel(selectedSemester)}</p>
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
 <div className="grid grid-cols-3 gap-2 text-center">
 <div className={`p-2.5 rounded-xl border ${bgCard}`}>
 <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>Súlyozott átlag</span>
 <strong className={`text-lg sm:text-xl font-extrabold ${
 avgCalcSummary.weightedAvg >= reclassificationThreshold ? 'text-emerald-500' : 'text-amber-500'
 }`}>
 {formatHu(avgCalcSummary.weightedAvg, 2)}
 </strong>
 </div>
 <div className={`p-2.5 rounded-xl border ${bgCard}`}>
 <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>KI / KKI</span>
 <strong className={`text-lg sm:text-xl font-extrabold ${textStrong}`}>
 {formatHu(avgCalcSummary.ki, 2)}{' '}
 <span className={`text-xs font-semibold ${textMuted}`}>({formatHu(avgCalcSummary.kki, 2)})</span>
 </strong>
 </div>
 <div className={`p-2.5 rounded-xl border ${bgCard}`}>
 <span className={`text-[10px] uppercase font-bold block ${textMuted}`}>Teljesített kr.</span>
 <strong className={`text-lg sm:text-xl font-extrabold ${textStrong}`}>
 {avgCalcSummary.completedCredits}{' '}
 <span className={`text-xs font-semibold ${textMuted}`}>/ {avgCalcSummary.totalTakenCredits}</span>
 </strong>
 </div>
 </div>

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
 allSet[s.id] = presetGrade;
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
 const currentVal = avgCalcGrades[subj.id] ?? 3;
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
 {(subj.courseType || 'mandatory') === 'elective' ? 'Szab. vál.' : 'Kötelező'}
 </span>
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
 [subj.id]: isExcluded ? 3 : 0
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>{formatSemesterLabel(selectedSemester)}</p>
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
 <p className={`text-xs sm:text-sm font-bold truncate ${textStrong}`}>
 {subj.name}
 </p>
 <p className={`text-[10px] ${textMuted}`}>
 {subj.credits} kredit • {subj.courseKind === 'exam' ? 'Vizsgakurzus' : (subj.courseType === 'elective' ? 'Szabadon választott' : 'Kötelező')}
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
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
 <p className={`text-xs sm:text-sm font-bold truncate ${textStrong}`}>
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderEmerald}`}>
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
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
 const draftElec = parseInt(String(electiveCreditsInput).trim(), 10);
 const isDraftValid =
 !isNaN(draftMand) && draftMand >= 0 &&
 !isNaN(draftElec) && draftElec >= 0 &&
 draftMand + draftElec > 0;
 const previewTotal = (!isNaN(draftMand) && draftMand >= 0 ? draftMand : 0) +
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
 Kötelező + szabadon választott kreditek a szakod szerint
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
 Add meg a szakod mintatantervében előírt <strong>kötelező</strong> és <strong>szabadon választott</strong> kreditek számát — a teljes oklevélkreditet ezek összegéből automatikusan számoljuk ki:
 </p>

 <div className="grid grid-cols-2 gap-3">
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
 {!isNaN(draftMand) && draftMand >= 0 ? draftMand : 0} kötelező + {!isNaN(draftElec) && draftElec >= 0 ? draftElec : 0} szab. választott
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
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
 <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">Üdvözöllek a BGE Progress-ben!</h2>
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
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
 Sziasztok! <strong>Cserkész Csongor</strong> vagyok, jelenleg a <strong>3. félévemet</strong> csinálom a <strong>BGE</strong> gazdinfó szakán.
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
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
 <h2 className="font-extrabold text-sm sm:text-base leading-tight truncate">Verziókövetés & Újdonságok</h2>
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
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

 <div key={`joker-step-${jokerModalStep}`} className="bge-step-enter p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-4 sm:space-y-5 flex-1 min-h-0">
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
 data-top-modal="true"
 onClick={() => !isSavingJoker && setIsJokerModalOpen(false)}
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
 <p className="text-[11px] text-violet-100 truncate">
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
 onClick={() => setIsJokerModalOpen(false)}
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
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={() => setJokerModalStep('select')}
 className={`text-[11px] font-bold underline hover:opacity-80 cursor-pointer ${
 darkMode ? 'text-violet-300' : 'text-violet-700'
 }`}
 >
 Másik ZH választása / Táblázat
 </button>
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
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={handleClearPendingJokerSelection}
 className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
 >
 Kijelölés törlése
 </button>
 <div className="flex items-center gap-2 ml-auto">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingJoker}
 onClick={() => setIsJokerModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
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
 <button
 type="button"
 disabled={isSavingJoker}
 onClick={() => handleRevertJokerZh(activeJokerInfo.subject, activeJokerInfo.assessment.id)}
 title="Joker ZH visszavonása"
 className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-violet-600 hover:bg-violet-500 text-white inline-flex items-center gap-1 transition cursor-pointer shrink-0 self-start"
 >
 <RotateCcw className="w-3 h-3" /> Visszavonás
 </button>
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
 <strong>Hogyan működik?</strong> A táblázatban lévő pontszámok <strong>kattinthatók</strong>: válassz ki egy ZH-t a táblázatból (vagy az alatta lévő listából) a <strong>Joker ZH</strong> megírásához, majd mentsd el a kijelölést. Ezután nyugodtan bezárhatod a menüt, és később — miután megírtad a Joker ZH-t és megvan az eredményed — visszalépve már közvetlenül beírhatod az új pontszámot.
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
 onClick={() => setIsJokerModalOpen(false)}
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
 data-top-modal="true"
 onClick={() => setItemModal(null)}
 className={`fixed inset-0 ${modalBackdrop} z-50 flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 className={`w-full h-[100dvh] md:h-auto md:max-h-[90dvh] md:max-w-xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
 >
 <div className={`px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center shrink-0 ${modalHeader}`}>
 <h2 className="font-bold text-sm sm:text-base">
 {itemModal.isAutoExam
 ? 'Vizsgapontszám rögzítése (Max: 100 p)'
 : activeSubject?.courseKind === 'exam'
 ? 'Vizsgapontszám rögzítése (Max: 100 p)'
 : `${itemModal.id ? 'Tétel szerkesztése' : 'Új tétel'} (${itemModal.category === 'Egyeb' ? 'Egyéb gyűjtő' : itemModal.category})`}
 </h2>
 <button data-no-glass="true" onClick={() => setItemModal(null)} className={`p-1 cursor-pointer ${modalCloseBtn}`}><X className="w-5 h-5" /></button>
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

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>Elért pont</label>
 <input
 type="number"
 step="1"
 autoFocus
 placeholder="Üresen hagyható"
 value={itemModal.achieved}
 onChange={e => setItemModal({ ...itemModal, achieved: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 font-bold focus:outline-none ${inputStyle}`}
 />
 </div>
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 Max pont {(itemModal.isAutoExam || activeSubject?.courseKind === 'exam') ? '(fix)' : '(opcionális)'}
 </label>
 <input
 type="number"
 step="1"
 disabled={Boolean(itemModal.isAutoExam || activeSubject?.courseKind === 'exam')}
 placeholder="Üresen hagyható"
 value={(itemModal.isAutoExam || activeSubject?.courseKind === 'exam') ? 100 : itemModal.max}
 onChange={e => setItemModal({ ...itemModal, max: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none disabled:opacity-60 ${inputStyle}`}
 />
 </div>
 </div>

 {!itemModal.isAutoExam && itemModal.category === 'ZH' && activeSubject?.courseKind !== 'exam' && (
 <div>
 <label className={`block text-xs font-semibold mb-1 ${textMuted}`}>
 ZH-hoz kapcsolódó többletpont (opcionális)
 </label>
 <input
 type="number"
 step="1"
 placeholder="Pl. 2 (szabadon megadható, korlátlan)"
 value={itemModal.bonusPoints ?? ''}
 onChange={e => setItemModal({ ...itemModal, bonusPoints: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2.5 sm:py-2 focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[11px] mt-1 ${textMuted}`}>
 Közvetlenül a ZH pontszámához adódik hozzá (a ZH százalékába és a ZH-minimumba is beleszámít).
 </p>
 </div>
 )}

 <div className="flex justify-end gap-2 pt-2">
 <button data-no-glass="true" type="button" onClick={() => setItemModal(null)} className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}>Mégse</button>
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>Jelenlegi: {formatSemesterLabel(editingSemesterOldName)}</p>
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
 <h2 className="font-bold text-sm sm:text-base truncate">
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
 Szak: {activeMajorObject.label}
 </p>
 )}
 {!editingSubject.id && subjectModalMode === 'wizard' && editingSubject.name.trim() && (
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
 {editingSubject.name.trim()}{editingSubject.credits !== '' ? ` • ${editingSubject.credits} kredit` : ''}
 </p>
 )}
 {editingSubject.id && editingSubject.name.trim() && (
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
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
 <span className={`text-xs font-semibold truncate ${textMuted}`}>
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
 className={`py-2 px-2 rounded-lg transition cursor-pointer truncate ${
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
 className={`py-2 px-2 rounded-lg transition cursor-pointer truncate ${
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

 const handleWizardSubmitOrNext = (e) => {
 e.preventDefault();
 if (subjectWizardStep === 1 && !canGoStep1Next) return;
 if (!isLastWizardStep) {
 setSubjectWizardStep(prev => Math.min(totalWizardSteps, prev + 1));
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
 <div className="flex items-center gap-1.5">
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
 <span className={`text-[10px] font-bold truncate text-center ${
 isActive
 ? 'text-amber-500'
 : isDone
 ? 'text-emerald-500'
 : textMuted
 }`}>
 {stepNum}. {lbl}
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
 3 kr → automatikusan 6 gyak. (3 / 4) • 6 kr → 12 gyak. (6 / 9) előtöltés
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
 2. Kötelező vagy szabadon választott / intenzív heti tárgy?
 </h3>
 <p className={`text-xs mt-0.5 ${textMuted}`}>
 Válaszd ki a tantárgy besorolását a képzési kreditjeid pontos követéséhez!
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory' })}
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
 A mintatanterv szerinti kötelező vagy kötelezően választott szakmai tantárgy.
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
 <span className="text-sm font-extrabold">Szabadon választott / Intenzív heti</span>
 {editingSubject.courseType === 'elective' && <CheckCircle2 className="w-5 h-5 shrink-0" />}
 </div>
 <p className={`text-xs leading-relaxed ${editingSubject.courseType === 'elective' ? 'text-emerald-100' : textMuted}`}>
 Szabadon választott kurzus vagy intenzív heti tantárgy (a szabadon választott keretbe számít).
 </p>
 </button>
 </div>

 <div className={`p-3.5 rounded-xl border space-y-2 ${bgSubCard}`}>
 <label className={`block text-xs font-bold ${textStrong}`}>Kurzus típusa</label>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'regular' })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 (editingSubject.courseKind || 'regular') === 'regular'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Sima kurzus
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'exam' })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'exam'
 ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Vizsgakurzus
 </button>
 </div>
 {editingSubject.courseKind === 'exam' && (
 <p className={`text-[11px] ${textMuted}`}>
 Vizsgakurzusnál egyetlen 100 pontos Vizsga tétel jön létre (2-es határ: 59,5 pont), jelenlét nélkül.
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
 { val: '1', label: '1' },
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
 step="1"
 min="0"
 value={editingSubject.alairasMin}
 onChange={e => setEditingSubject({ ...editingSubject, alairasMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 40 pont</p>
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
 step="1"
 min="0"
 value={editingSubject.megajanlottMin ?? 60}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 60 pont</p>
 </div>

 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 ZH pontok minimum
 </label>
 <input
 type="number"
 step="1"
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
 setSubjectWizardStep(prev => Math.max(1, prev - 1));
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

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseType: 'mandatory' })}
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
 <span className="text-xs sm:text-sm font-extrabold">Szabadon választott / Intenzív heti</span>
 {editingSubject.courseType === 'elective' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
 </div>
 <p className={`text-[11px] leading-snug ${editingSubject.courseType === 'elective' ? 'text-emerald-100' : textMuted}`}>
 A szabadon választott keretbe számít.
 </p>
 </button>
 </div>

 <div className="space-y-1.5">
 <label className={`block text-xs font-bold ${textMuted}`}>Kurzus típusa</label>
 <div className="grid grid-cols-2 gap-2">
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'regular' })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 (editingSubject.courseKind || 'regular') === 'regular'
 ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Sima kurzus
 </button>
 <button
 type="button"
 onClick={() => setEditingSubject({ ...editingSubject, courseKind: 'exam' })}
 className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
 editingSubject.courseKind === 'exam'
 ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
 : darkMode
 ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
 : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
 }`}
 >
 Vizsgakurzus
 </button>
 </div>
 {editingSubject.courseKind === 'exam' && (
 <p className={`text-[11px] ${textMuted}`}>
 Vizsgakurzusnál egyetlen 100 pontos Vizsga tétel szerepel (2-es határ: 59,5 pont), jelenlét nélkül.
 </p>
 )}
 </div>
 </div>

 {/* 3. PONTSZÁMÍTÁS KI / BE */}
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
 { val: '1', label: '1' },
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

 {editingSubject.courseKind !== 'exam' && !editingSubject.disablePointCalc && (
 <>
 {/* 4. GYAKORLAT ÉS ELŐADÁS */}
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
 step="1"
 min="0"
 value={editingSubject.alairasMin}
 onChange={e => setEditingSubject({ ...editingSubject, alairasMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 40 pont</p>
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
 step="1"
 min="0"
 value={editingSubject.megajanlottMin ?? 60}
 onChange={e => setEditingSubject({ ...editingSubject, megajanlottMin: e.target.value })}
 className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none ${inputStyle}`}
 />
 <p className={`text-[10px] mt-1 ${textMuted}`}>Alapértelmezett: 60 pont</p>
 </div>

 <div className={`p-3 rounded-xl border ${bgSubCard}`}>
 <label className={`block text-xs font-bold mb-1.5 ${textStrong}`}>
 ZH pontok minimum
 </label>
 <input
 type="number"
 step="1"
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
 setIsNoticeboardOpen(false);
 setIsAddingNotice(false);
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
 <p className={`text-[11px] font-semibold truncate ${modalHeaderAmber}`}>
 Közérdekű információk és közlemények
 </p>
 </div>
 </div>

 <div className="flex items-center gap-1.5 shrink-0">
 {isAdmin && (
 <button
 type="button"
 onClick={() => {
 setNewNoticeTitle('');
 setNewNoticeBody('');
 setNewNoticeAudience('all');
 setIsAddingNotice(prev => !prev);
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
 setIsNoticeboardOpen(false);
 setIsAddingNotice(false);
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
 onClick={() => setIsAddingNotice(false)}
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

 <div className="flex justify-end gap-2 pt-1">
 <button
 data-no-glass="true"
 type="button"
 onClick={() => setIsAddingNotice(false)}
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
 </form>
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
 <p className={`text-[11px] truncate ${modalHeaderSubtext}`}>
 Ma esedékes órák, ZH-k és pluszpontok emlékeztetői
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
 1. Időpont nélküli napi tételek értesítési ideje
 </label>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Ha egy mai tételhez (pl. pluszpont, ZH vagy határidő) nincs megadva pontos óra:perc kezdés, hány órakor küldjön emlékeztetőt?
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
 2. Időponttal rendelkező tételek előtti értesítés (perc)
 </label>
 <p className={`text-[11px] leading-relaxed ${textMuted}`}>
 Minden időponttal rendelkező óra (előadás, gyakorlat) előtt hány perccel küldjön emlékeztetőt (alapértelmezett: 20 perc)?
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


 {/* ADMIN VISSZASZÁMLÁLÓ KONFIGURÁCIÓ ABLAK (MAX 3) */}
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
 <h2 className="font-extrabold text-base sm:text-lg leading-tight truncate">
 Visszaszámlálók kezelése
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
 {hasActiveCountdowns && (
 <div className="space-y-2.5">
 <div className="flex items-center justify-between gap-2">
 <span className={`text-xs font-extrabold uppercase tracking-wider ${textMuted}`}>
 Futó visszaszámlálók ({activeCountdowns.length} / {MAX_ACTIVE_COUNTDOWNS})
 </span>
 {editingCountdownId && activeCountdowns.length < MAX_ACTIVE_COUNTDOWNS && (
 <button
 type="button"
 onClick={resetCountdownFormDraft}
 className="text-[11px] font-extrabold text-amber-500 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5" /> Új hozzáadása
 </button>
 )}
 </div>

 {activeCountdowns.map((cfg) => {
 const itemExpired = countdownNowMs >= Number(cfg.targetAtMs);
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
 <p className={`text-xs sm:text-sm font-extrabold truncate ${textStrong}`}>
 {cfg.title}
 </p>
 <p className={`text-[11px] mt-0.5 ${textMuted}`}>
 Lejárat: {formatCountdownTargetHu(cfg)} • <strong>{cfg.targetAudience === 'gazdinfo' ? 'Gazdinfó' : 'Mindenki'}</strong>
 </p>
 </div>
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
 itemExpired
 ? 'bg-emerald-500 text-white'
 : 'bg-amber-400 text-slate-950'
 }`}>
 {itemExpired ? 'Lejárt' : formatCountdownRemaining(Number(cfg.targetAtMs) - countdownNowMs).compactText}
 </span>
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
 )}

 {(editingCountdownId || activeCountdowns.length < MAX_ACTIVE_COUNTDOWNS) ? (
 <form onSubmit={handleSaveCountdown} className={`space-y-4 ${hasActiveCountdowns ? `pt-3 border-t ${darkMode ? 'border-white/10' : 'border-slate-200/80'}` : ''}`}>
 <div className="flex items-center justify-between gap-2">
 <span className={`text-xs font-extrabold uppercase tracking-wider ${textStrong}`}>
 {editingCountdownId ? 'Kiválasztott visszaszámláló szerkesztése' : `Új visszaszámláló indítása (${activeCountdowns.length + 1}. / ${MAX_ACTIVE_COUNTDOWNS})`}
 </span>
 {editingCountdownId && (
 <button
 type="button"
 onClick={resetCountdownFormDraft}
 className={`text-[11px] font-bold underline cursor-pointer ${textMuted}`}
 >
 Mégse a szerkesztéshez
 </button>
 )}
 </div>

 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Cím *
 </label>
 <input
 type="text"
 required
 maxLength={100}
 placeholder="Pl. Tárgyfelvétel kezdete / ZH határidő"
 value={countdownTitleDraft}
 onChange={(e) => setCountdownTitleDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Lejárat dátuma *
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
 <label className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 ${textMuted}`}>
 Lejárat ideje *
 </label>
 <input
 type="time"
 required
 value={countdownTimeDraft}
 onChange={(e) => setCountdownTimeDraft(e.target.value)}
 className={`w-full border rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none ${inputStyle}`}
 />
 </div>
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

 <div className={`p-3.5 rounded-2xl border text-[11px] sm:text-xs leading-relaxed space-y-1 ${bgSubCard} ${textMuted}`}>
 <p className={`font-bold flex items-center gap-1.5 ${textStrong}`}>
 <BellRing className="w-3.5 h-3.5 text-amber-500 shrink-0" /> Automatikus értesítések
 </p>
 <p>
 Elindításkor az érintett célközönség értesítést kap, majd a lejárat előtt <strong>1 nappal</strong>, <strong>1 órával</strong>, <strong>15 perccel</strong> és <strong>0 perccel (az esemény idején)</strong> is értesítést küld a rendszer.
 </p>
 <p>
 Egyszerre legfeljebb <strong>{MAX_ACTIVE_COUNTDOWNS} visszaszámláló</strong> futhat, és mindegyik a leokézásodig látható marad.
 </p>
 </div>

 <div className="flex justify-end gap-2 pt-2">
 <button
 data-no-glass="true"
 type="button"
 disabled={isSavingCountdown}
 onClick={() => setIsCountdownModalOpen(false)}
 className={`px-4 py-2 text-sm rounded-lg cursor-pointer ${textMuted}`}
 >
 Mégse
 </button>
 <button
 type="submit"
 disabled={isSavingCountdown || !countdownTitleDraft.trim() || !countdownDateDraft || !countdownTimeDraft}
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
 ) : (
 <div className={`p-3.5 rounded-2xl border text-xs leading-relaxed ${
 darkMode ? 'bg-amber-950/25 border-amber-400/40 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-950'
 }`}>
 <p className="font-extrabold">Elérted a maximumot ({MAX_ACTIVE_COUNTDOWNS} / {MAX_ACTIVE_COUNTDOWNS} aktív visszaszámláló).</p>
 <p className="mt-1 opacity-90">
 Új indításához válassz egy meglévőt a fenti listából szerkesztésre, vagy állíts le / okézz le egyet.
 </p>
 </div>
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
 <h2 className="font-extrabold text-base sm:text-lg leading-tight truncate">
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
 </div>
 );
}
