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
  Users, FileSpreadsheet, HelpCircle, Upload,
  Smartphone, ShieldCheck, Bell, Wrench, Home, Clock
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
const DEFAULT_UNTIMED_REMINDER_TIME = '08:00';
const DEFAULT_TIMED_LEAD_MINUTES = 20;
const FIREBASE_VAPID_KEY = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_FIREBASE_VAPID_KEY)
  ? import.meta.env.VITE_FIREBASE_VAPID_KEY
  : '';

const TEMPLATE_CONDITIONS_WARNING_TEXT =
  'Figyelem: Ha nem az adminnal megegyező jelenlegi félévben/évfolyamon jársz (akár alacsonyabb, akár magasabb évfolyamon), a tárgyteljesítési feltételek eltérhetnek vagy azóta változhattak. Sablonból felvett tárgynál mindig ellenőrizd a feltételeket a tantárgyleírás / tárgyteljesítési feltételek alapján, és szükség esetén módosítsd a tárgy beállításaiban!';

function normalizeTimeHHMM(rawTime, fallback = '08:00') {
  const str = String(rawTime || '').trim();
  const m = str.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return fallback;
  const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  if (isNaN(hh) || isNaN(mm)) return fallback;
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
    time: '17:30',
    changes: [
      'Új 5 lépéses „Új tárgy felvétele” varázsló (wizard): a tárgyfelvétel első lépésében „Tallózás a sablonok közül” és „Új tárgy felvétele” gombok közül választhatsz; az új tárgy létrehozásakor 5 áttekinthető lépés vezet végig (1. Név és kreditszám, 2. Kötelező / Szabadon választott / Intenzív heti tárgy, 3. Pontszámítás ki/be, 4. Van-e gyakorlat a tárgyhoz, 5. Tárgyteljesítési feltételek: aláírás min. összpont [40], aláírás min. gyakorlati jelenlét, megajánlott jegy min. összpont [60], min. ZH összpontszám és megajánlott jegy min. gyakorlati jelenlét)',
      'Figyelmeztető tájékoztató sablonból felvett tárgyaknál: ha alacsonyabb évfolyamon tanulsz (1 évvel később), a teljesítési feltételek változhattak, ezért sablonfelvételnél kiemelt figyelmeztetés hívja fel a figyelmet a tantárgyleírás / tárgyteljesítési feltételek ellenőrzésére és szükség szerinti módosítására a tárgy beállításaiban'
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
    version: 'v3.11.0',
    date: '2026. 11. 30.',
    changes: [
      'Új „Naptár” oldal az alsó navigációs sávban: heti naptár nézetben (hétfőtől vasárnapig) átláthatóan megjeleníti az összes dátummal rögzített teendőt, órát és számonkérést'
    ]
  },
  {
    version: 'v3.0.0',
    date: '2026. 11. 23.',
    changes: [
      'Teljes alkalmazásszintű Frosted Glass megjelenés, alsó navigációs kapszula, különálló Menü oldal és lebegő gyűjtő kapszula'
    ]
  }
];

const TUTORIAL_SLIDES = [
  {
    id: 'degree_credits',
    shortLabel: '1. Kreditek',
    badge: '1 / 5 • Főoldal & Képzési kreditek',
    title: 'Személyes főoldal és képzési kreditek követése',
    description:
      'A főoldalon napszakhoz igazodó személyes köszönés fogad, alatta pedig a képzési kreditblokk folyamatosan összesíti a teljesített kreditjeidet.',
    steps: [
      'A „Kreditek” gombra koppintva szabadon beállíthatod a kötelező és szabadon választott kreditszámot.',
      'A zöld kártyán az összes megszerzett kredit, alatta a kötelező és szabadon választott kreditek állása látható.',
      'A „Megbuktam☹️” jelölésű tárgyakat az átlagszámítás automatikusan figyelmen kívül hagyja.'
    ],
    tip: 'Sablonból felvett tárgynál mindig ellenőrizd a teljesítési feltételeket a tantárgyleírás alapján.'
  },
  {
    id: 'subject_wizard',
    shortLabel: '2. Tárgy wizard',
    badge: '2 / 5 • Lépésenkénti tárgyfelvétel',
    title: 'Sablonok vagy 5 lépéses új tárgy varázsló',
    description:
      'Tárgyfelvételnél választhatsz a sablonok böngészése vagy az 5 lépéses új tárgy varázsló között.',
    steps: [
      '1. lépés: Tárgy neve és kreditszáma.',
      '2. lépés: Kötelező vagy szabadon választott, illetve intenzív heti / vizsgakurzus jelleg.',
      '3–5. lépés: Pontszámítás ki/be kapcsoló, van-e gyakorlat a tárgyhoz, majd a tárgyteljesítési feltételek (aláírás min. 40 pont és gyakorlati jelenlét, megajánlott jegy min. 60 pont, min. ZH összpontszám és gyakorlati jelenlét).'
    ],
    tip: 'A tárgy beállításaiban bármikor módosíthatod a feltételeket.'
  },
  {
    id: 'semesters_kki',
    shortLabel: '3. Félévek',
    badge: '3 / 5 • Félévek, KKI & Excel import',
    title: 'Félévek kezelése és Neptun Excel importálás',
    description:
      'Félévenként külön kártyán látod a teljesített/felvett krediteket, a Korrigált kreditindexet (KKI) és a súlyozott átlagot.',
    steps: [
      'Új félévet vagy múltbéli féléveket a főoldali „+” menüből hozhatsz létre.',
      'A Neptunból exportált Excel fájlokkal gyorsan betölthetők a múltbéli félévek és az órarendi jelenlétek.'
    ],
    tip: 'Az alsó navigációs sávval gyorsan válthatsz a Főoldal, a Jelenlegi félév, a Naptár és a Menü között.'
  },
  {
    id: 'joker_simulator',
    shortLabel: '4. Eszközök',
    badge: '4 / 5 • Joker ZH, Átlagszámoló & Szimulátor',
    title: 'Tervezőeszközök és Szimulátor mód',
    description:
      'A féléves nézetből elérhető a Joker ZH, az Átlagszámoló és a Szimulátor mód.',
    steps: [
      'Az Átlagszámolóban 1–5-ös jegyekkel tervezheted a féléves átlagot és a KKI-t.',
      'A Szimulátor módban az adatbázis módosítása nélkül tesztelhetsz pontokat és jegyeket.'
    ],
    tip: 'A Szimulátor sáv Visszaállítás gombjával egy mozdulattal visszaállítható az eredeti állapot.'
  },
  {
    id: 'menu_themes',
    shortLabel: '5. Megjelenés',
    badge: '5 / 5 • Világos, Sötét & OLED mód',
    title: 'Testreszabható megjelenés és értesítések',
    description:
      'A Menü oldalon beállíthatod a Világos, Sötét vagy teljes fekete OLED témát, a kártyanézetet és az értesítéseket.',
    steps: [
      'Az OLED mód #000000 tiszta fekete felületekkel kíméli az OLED kijelzőt.',
      'A hallgatói profilban saját becenevet és szakot állíthatsz be.'
    ],
    tip: 'A beállítások automatikusan mentődnek.'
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
    // ignore storage quota errors
  }
}

function clearLocalCachesByPrefix(prefix = 'bge_cache_') {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) keysToRemove.push(key);
    }
    keysToRemove.forEach((key) => {
      try { localStorage.removeItem(key); } catch { /* ignore */ }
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

function buildSemesterFromStartInput(yearInput, season) {
  const year = parseInt(yearInput, 10);
  if (isNaN(year) || year < 2000 || year > 2099) return null;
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
      term = /tavaszi|2\.\s*félév|4\.\s*félév|6\.\s*félév|8\.\s*félév/i.test(str) ? 2 : 1;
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

function getNextZhTitle(assessments = []) {
  const zhList = (assessments || []).filter(a => a.category === 'ZH');
  let maxNum = 0;
  zhList.forEach(zh => {
    const m = String(zh.title || '').trim().match(/^(\d+)\.\s*zh/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  });
  return `${Math.max(zhList.length, maxNum) + 1}. ZH`;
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

function getGradeFromScore(score) {
  if (score >= 89.5) return 5;
  if (score >= 79.5) return 4;
  if (score >= 69.5) return 3;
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
        ? { cap: numericCap, isExceedingCap, isPartialCap, countedPts: +countedPts.toFixed(2) }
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

function WavyLogoSplashScreen({ darkMode, isOledMode = false, targetProgress = 0.2, isDataReady = false, reduceAnimations = false, onComplete }) {
  useEffect(() => {
    if (reduceAnimations && isDataReady && onComplete) {
      onComplete();
    }
  }, [reduceAnimations, isDataReady, onComplete]);

  const [percent, setPercent] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const readyRef = useRef(isDataReady);
  const onCompleteRef = useRef(onComplete);
  const exitTriggeredRef = useRef(false);

  useEffect(() => { readyRef.current = isDataReady; }, [isDataReady]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    const startTime = performance.now();
    let currentProgress = 0;
    let rafId = 0;
    let exitTimerId = null;

    const tick = (now) => {
      const elapsed = now - startTime;
      if (readyRef.current) {
        currentProgress = Math.min(1, currentProgress + 0.08);
      } else {
        const creep = 0.85 * (1 - Math.exp(-elapsed / 1200));
        currentProgress = Math.min(0.9, Math.max(targetProgress, creep));
      }

      setPercent(Math.round(currentProgress * 100));

      if (readyRef.current && currentProgress >= 0.99) {
        if (!exitTriggeredRef.current) {
          exitTriggeredRef.current = true;
          setPercent(100);
          setIsExiting(true);
          exitTimerId = setTimeout(() => {
            if (onCompleteRef.current) onCompleteRef.current();
          }, 260);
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
  }, [targetProgress]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 transition-all duration-300 ${
        isOledMode ? 'bg-black text-slate-100' : darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      } ${isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <div className={`w-full max-w-xs rounded-3xl border p-8 text-center shadow-2xl ${
        isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="w-24 h-24 mx-auto mb-4 flex items-center justify-center">
          <img
            src="/logo.png"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
            alt="BGE Progress"
            className="w-full h-full object-contain"
          />
        </div>
        <h1 className="text-lg font-extrabold">BGE Progress</h1>
        <p className={`text-xs font-semibold mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          Betöltés... {percent}%
        </p>
        <div className={`mt-4 h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
          <div
            className="h-full rounded-full bg-amber-400 transition-[width] duration-75"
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
    return saved === 'oled' || saved === 'dark' || saved === 'light' ? saved : 'light';
  });
  const darkMode = themeMode === 'dark' || themeMode === 'oled';
  const isOledMode = themeMode === 'oled';

  const [monochrome, setMonochrome] = useState(() => localStorage.getItem('bge_palette') === 'monochrome');
  const [simpleView, setSimpleView] = useState(() => localStorage.getItem('bge_card_view') === 'simple');
  const [reduceAnimations, setReduceAnimations] = useState(() => localStorage.getItem('bge_reduce_animations') === 'true');

  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const [appUsersStats, setAppUsersStats] = useState({ totalUsers: 0, activeUsers: 0, majorCounts: {}, unknownMajorCount: 0 });
  const [statsLoading, setStatsLoading] = useState(true);

  const [sortMode, setSortMode] = useState(() => localStorage.getItem('bge_subject_sort_mode') || 'custom');
  const [customOrderMap, setCustomOrderMap] = useState(() => {
    try {
      const raw = localStorage.getItem('bge_subject_custom_order_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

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

  const [userMajorId, setUserMajorId] = useState('');
  const [isMajorSelectModalOpen, setIsMajorSelectModalOpen] = useState(false);
  const [majorDraftId, setMajorDraftId] = useState('');
  const [isSavingMajor, setIsSavingMajor] = useState(false);

  const [userNickname, setUserNickname] = useState('');
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [isSavingNickname, setIsSavingNickname] = useState(false);

  const isAdmin = useMemo(
    () => Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase())),
    [user]
  );

  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
  const [isTogglingMaintenance, setIsTogglingMaintenance] = useState(false);

  const [activeView, setActiveView] = useState('home');
  const [subjects, setSubjects] = useState([]);
  const [savedSemesterDocs, setSavedSemesterDocs] = useState([]);
  const [templates, setTemplates] = useState(() => readLocalCache(TEMPLATES_CACHE_KEY, TEMPLATES_CACHE_TTL_MS) || []);
  const [isRefreshingTemplates, setIsRefreshingTemplates] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState(() => getCurrentSemesterCode());

  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('Új funkció ötlet');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackEmailCopied, setFeedbackEmailCopied] = useState(false);

  const [isChangelogOpen, setIsChangelogOpen] = useState(false);

  const [isSim, setIsSim] = useState(false);
  const [simScores, setSimScores] = useState({});
  const [simManualGrades, setSimManualGrades] = useState({});

  const [isAvgCalcOpen, setIsAvgCalcOpen] = useState(false);
  const [avgCalcGrades, setAvgCalcGrades] = useState({});

  const [activeSubjectId, setActiveSubjectId] = useState(null);
  const [detailTab, setDetailTab] = useState('points');
  const [attendanceSubTab, setAttendanceSubTab] = useState('practice');

  // --- TÁRGYFELVÉTEL WIZARD & SABLON TALLÓZÓ ÁLLAPOTOK ---
  const [editingSubject, setEditingSubject] = useState(null);
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  // 'choose' | 'template' | 'manual'
  const [subjectModalMode, setSubjectModalMode] = useState('choose');
  // 1..5 lépés
  const [manualWizardStep, setManualWizardStep] = useState(1);
  // 'yes' | 'no'
  const [hasPracticeChoice, setHasPracticeChoice] = useState('yes');

  const [selectedSubjectMajorId, setSelectedSubjectMajorId] = useState(null);
  const [templateSemesterScope, setTemplateSemesterScope] = useState('current');
  const [templateSearch, setTemplateSearch] = useState('');
  const [addedTemplateIds, setAddedTemplateIds] = useState({});
  const [templateToast, setTemplateToast] = useState('');
  const [templateConditionsWarning, setTemplateConditionsWarning] = useState('');

  const [isSemesterModalOpen, setIsSemesterModalOpen] = useState(false);
  const [newSemesterStartYear, setNewSemesterStartYear] = useState(() => String(new Date().getFullYear()));
  const [newSemesterSeason, setNewSemesterSeason] = useState('osz');

  const [isJokerModalOpen, setIsJokerModalOpen] = useState(false);
  const [jokerSubjectId, setJokerSubjectId] = useState('');
  const [jokerAssessmentId, setJokerAssessmentId] = useState('');
  const [jokerNewScore, setJokerNewScore] = useState('');
  const [isSavingJoker, setIsSavingJoker] = useState(false);

  const [itemModal, setItemModal] = useState(null);
  const [bucketModal, setBucketModal] = useState(null);

  const showToast = (msg) => {
    setTemplateToast(msg);
    setTimeout(() => {
      setTemplateToast(prev => (prev === msg ? '' : prev));
    }, 4500);
  };

  useEffect(() => {
    localStorage.setItem('bge_theme', themeMode);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.bgeTheme = themeMode;
      document.body.style.backgroundColor = themeMode === 'oled' ? '#000000' : themeMode === 'dark' ? '#020617' : '#f1f5f9';
    }
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('bge_palette', monochrome ? 'monochrome' : 'colorful');
    document.documentElement.style.filter = monochrome ? 'grayscale(100%)' : '';
    return () => { document.documentElement.style.filter = ''; };
  }, [monochrome]);

  useEffect(() => {
    localStorage.setItem('bge_card_view', simpleView ? 'simple' : 'detailed');
  }, [simpleView]);

  useEffect(() => {
    localStorage.setItem('bge_reduce_animations', reduceAnimations ? 'true' : 'false');
    document.documentElement.dataset.reduceAnimations = reduceAnimations ? 'true' : 'false';
  }, [reduceAnimations]);

  useEffect(() => {
    localStorage.setItem('bge_subject_sort_mode', sortMode);
  }, [sortMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubMaint = onSnapshot(
      doc(db, 'appConfig', 'maintenance'),
      (snap) => setIsMaintenanceMode(snap.exists() ? Boolean(snap.data()?.enabled) : false),
      () => {}
    );
    return () => unsubMaint();
  }, []);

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
    } catch {
      return null;
    } finally {
      setIsRefreshingTemplates(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setSubjects([]);
      setSavedSemesterDocs([]);
      setUserDataLoaded(false);
      setUserMajorId('');
      setUserNickname('');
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
      if (subjReady && semReady && prefsReady) setUserDataLoaded(true);
    };

    if (Array.isArray(cachedSubjects)) { setSubjects(cachedSubjects); subjReady = true; }
    if (Array.isArray(cachedSemesters)) { setSavedSemesterDocs(cachedSemesters); semReady = true; }
    if (cachedPrefs && typeof cachedPrefs === 'object') {
      if (typeof cachedPrefs.majorId === 'string' && BGE_MAJORS.some(m => m.id === cachedPrefs.majorId)) {
        setUserMajorId(cachedPrefs.majorId);
      }
      if (typeof cachedPrefs.nickname === 'string') setUserNickname(cachedPrefs.nickname.trim());
      prefsReady = true;
    }
    checkAllReady();

    const unsubSubj = onSnapshot(collection(db, 'users', user.uid, 'subjects'), (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setSubjects(list);
      writeLocalCache(subjCacheKey, list);
      subjReady = true;
      checkAllReady();
    });

    const unsubSem = onSnapshot(collection(db, 'users', user.uid, 'semesters'), (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, name: d.data().name })).filter(item => Boolean(item.name));
      setSavedSemesterDocs(list);
      writeLocalCache(semCacheKey, list);
      semReady = true;
      checkAllReady();
    });

    const unsubPrefs = onSnapshot(doc(db, 'users', user.uid, 'settings', 'preferences'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        writeLocalCache(prefsCacheKey, {
          majorId: data.majorId,
          nickname: data.nickname
        });
        const thr = Number(data.reclassificationThreshold);
        if (!isNaN(thr) && thr >= 1 && thr <= 5) {
          setReclassificationThreshold(thr);
          localStorage.setItem('bge_reclassification_threshold', String(thr));
        }
        if (data.degreeMandatoryCredits !== undefined && data.degreeMandatoryCredits !== null) {
          const mand = parseInt(data.degreeMandatoryCredits, 10);
          if (!isNaN(mand) && mand >= 0) setDegreeMandatoryCredits(mand);
        }
        if (data.degreeElectiveCredits !== undefined && data.degreeElectiveCredits !== null) {
          const elec = parseInt(data.degreeElectiveCredits, 10);
          if (!isNaN(elec) && elec >= 0) setDegreeElectiveCredits(elec);
        }
        if (typeof data.majorId === 'string' && BGE_MAJORS.some(m => m.id === data.majorId)) {
          setUserMajorId(data.majorId);
        }
        if (typeof data.nickname === 'string') {
          setUserNickname(data.nickname.trim());
        }
      }
      prefsReady = true;
      checkAllReady();
    });

    const unsubTemplates = onSnapshot(collection(db, 'subjectTemplates'), (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
      setTemplates(list);
      writeLocalCache(TEMPLATES_CACHE_KEY, list);
    });

    return () => {
      unsubSubj();
      unsubSem();
      unsubPrefs();
      unsubTemplates();
    };
  }, [user]);

  useEffect(() => {
    if (!isStatsModalOpen) return;
    setStatsLoading(true);
    getDocs(collection(db, 'appUsers'))
      .then((snap) => {
        const now = Date.now();
        const uids = new Set();
        const activeUids = new Set();
        const majorCounts = {};
        BGE_MAJORS.forEach(m => { majorCounts[m.id] = 0; });
        let unknownMajorCount = 0;

        snap.forEach((d) => {
          const data = d.data() || {};
          const uid = String(data.uid || d.id).trim();
          if (!uid) return;
          uids.add(uid);
          if (data.majorId && Object.prototype.hasOwnProperty.call(majorCounts, data.majorId)) {
            majorCounts[data.majorId] += 1;
          } else {
            unknownMajorCount += 1;
          }
          const seenMs = typeof data.lastSeenMs === 'number' ? data.lastSeenMs : 0;
          if (data.online !== false && seenMs > 0 && now - seenMs <= 3 * 60 * 1000) {
            activeUids.add(uid);
          }
        });

        setAppUsersStats({
          totalUsers: uids.size,
          activeUsers: activeUids.size,
          majorCounts,
          unknownMajorCount
        });
      })
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, [isStatsModalOpen]);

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
      if (firstLin !== null) baseLinear = firstLin;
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

  const formatSemesterLabel = (semName) => {
    if (!semName) return '';
    const canonical = getCanonicalSemesterCode(semName);
    const ord = semesterOrdinalMap[semName] ?? parseExplicitSemesterOrdinal(semName);
    return ord ? `${canonical} (${ord}. félév)` : canonical || semName;
  };

  const currentTargetSemester = useMemo(() => {
    const currentMatch = semesters.find(s => isCurrentSemester(s));
    if (currentMatch) return currentMatch;
    if (selectedSemester && semesters.includes(selectedSemester)) return selectedSemester;
    if (semesters.length > 0) return semesters[semesters.length - 1];
    return getCurrentSemesterCode();
  }, [semesters, selectedSemester]);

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
    let zhElert = 0;
    let zhMax = 0;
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

    const pluszItems = assessments.filter(a => a.category === 'Pluszpont');
    const pluszEval = evaluateCappedItems(pluszItems, BONUS_POINTS_CAP, getEffectiveScore);
    const pluszElert = pluszEval.countedElert;
    const pluszMax = pluszItems.some(a => a.max !== null && a.max !== undefined && a.max !== '' && Number(a.max) > 0)
      ? BONUS_POINTS_CAP
      : 0;

    let egyebElert = 0;
    let egyebMax = 0;
    customBuckets.forEach(bucket => {
      const bItems = assessments.filter(a => a.category === 'Egyeb' && a.bucketId === bucket.id);
      const bEval = evaluateCappedItems(bItems, bucket.maxPoints, getEffectiveScore);
      egyebElert += bEval.countedElert;
      egyebMax += bEval.effectiveMax;
    });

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

    const attendanceAlairasPossible = totalClasses === 0 || absentCount <= (totalClasses - minAttAlairas);
    const attendanceMegajanlottPossible = totalClasses === 0 || absentCount <= (totalClasses - minAttMegajanlott);

    const effectiveAlairasMin = isExamCourse ? 0 : (Number(subj.alairasMin ?? 40) || 0);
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
      firstZhHasScore && firstZhMax > 0 && ((Number(firstZhEff) + firstZhBonus) / firstZhMax) >= 0.5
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

    const autoFailedByNoSignature = Boolean(
      !disablePointCalc && !isExamCourse && !hasManualGrade &&
      ((allZhsFilled && !alairasPontOk) || !attendanceAlairasPossible)
    );

    const needsAutoExam = Boolean(
      !disablePointCalc && !isExamCourse && allZhsFilled && alairasTeljesul && (!megajanlottZHOk || !megajanlottPontOk)
    );

    const autoExamScoreNum = needsAutoExam && subj.autoExamScore !== null && subj.autoExamScore !== undefined && subj.autoExamScore !== ''
      ? Number(subj.autoExamScore)
      : 0;
    const hasAutoExamScore = needsAutoExam && subj.autoExamScore !== null && subj.autoExamScore !== undefined && subj.autoExamScore !== '' && !isNaN(Number(subj.autoExamScore));

    const examItem = isExamCourse ? assessments[0] || null : null;
    const examScoreNum = examItem && examItem.achieved !== null && examItem.achieved !== undefined && examItem.achieved !== ''
      ? Number(examItem.achieved)
      : 0;
    const hasExamScore = isExamCourse && examItem && examItem.achieved !== null && examItem.achieved !== undefined && examItem.achieved !== '' && !isNaN(Number(examItem.achieved));

    const osszElert = isExamCourse ? +examScoreNum.toFixed(2) : needsAutoExam ? +autoExamScoreNum.toFixed(2) : regularOsszElert;
    const osszMax = isExamCourse || needsAutoExam ? 100 : regularOsszMax;
    const nextOfferedMilestone = getNextOfferedGradeMilestone(osszElert, (isExamCourse || needsAutoExam) ? 59.5 : megajanlottMin);

    const isManualGradeOne = hasManualGrade && parseInt(effectiveManualGrade, 10) === 1;
    const isFailed = Boolean(
      (!isSim && subj.isFailed) ||
      isManualGradeOne ||
      autoFailedByNoSignature ||
      (isExamCourse && hasExamScore && examScoreNum < 59.5) ||
      (needsAutoExam && hasAutoExamScore && autoExamScoreNum < 59.5)
    );

    const isGradeOnlyCard = disablePointCalc || (!isFailed && hasManualGrade) || (isFailed && isManualGradeOne);

    let progressLabel = null;
    let projectedGrade = null;

    if (isFailed) {
      progressLabel = 'Megbuktam☹️';
    } else if (hasManualGrade) {
      projectedGrade = parseInt(effectiveManualGrade, 10);
      progressLabel = `Jegy: ${projectedGrade}`;
    } else if (disablePointCalc) {
      progressLabel = 'Nincs jegy';
    } else if (isExamCourse && hasExamScore && examScoreNum >= 59.5) {
      projectedGrade = getGradeFromScore(examScoreNum);
      progressLabel = `Vizsgajegy: ${projectedGrade}`;
    } else if (needsAutoExam && hasAutoExamScore && autoExamScoreNum >= 59.5) {
      projectedGrade = getGradeFromScore(autoExamScoreNum);
      progressLabel = `Vizsgajegy: ${projectedGrade}`;
    } else if (megajanlottTeljesul) {
      projectedGrade = getGradeFromScore(regularOsszElert);
      progressLabel = `Megajánlott: ${projectedGrade}`;
    } else if (alairasTeljesul) {
      progressLabel = 'Vizsga';
    } else {
      progressLabel = 'Folyamatban';
    }

    return {
      isExamCourse,
      disablePointCalc,
      isGradeOnlyCard,
      hasManualGrade,
      needsAutoExam,
      isFailed,
      zhElert: +zhElert.toFixed(2),
      zhMax,
      pluszElert,
      pluszMax,
      egyebElert,
      egyebMax,
      regularOsszElert,
      regularOsszMax,
      osszElert,
      osszMax,
      hasLectures,
      totalClasses,
      presentCount,
      absentCount,
      totalLectures,
      lecturePresentCount,
      lectureAbsentCount,
      minAttAlairas,
      minAttMegajanlott,
      alairasTeljesul: isFailed ? false : (isGradeOnlyCard ? true : alairasTeljesul),
      alairasHianyzik,
      megajanlottMin: (isExamCourse || needsAutoExam) ? 59.5 : megajanlottMin,
      megajanlottMinZH,
      megajanlottTeljesul,
      megajanlottHianyzik,
      megajanlottZHHianyzik,
      megajanlottEffectiveHianyzik,
      nextOfferedMilestone,
      progressLabel,
      projectedGrade
    };
  };

  const subjectStatsMap = useMemo(() => {
    const map = {};
    subjects.forEach(subj => { map[subj.id] = calcStats(subj); });
    return map;
  }, [subjects, isSim, simScores, simManualGrades]);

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
    let alairtDb = 0;
    let felvettKredit = 0;
    let teljesitettKredit = 0;
    let sulyozottOsszeg = 0;

    list.forEach(subj => {
      const st = subjectStatsMap[subj.id] || calcStats(subj);
      const cred = Number(subj.credits) || 0;
      felvettKredit += cred;
      if (st.isFailed) return;
      if (st.alairasTeljesul) alairtDb++;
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
      atlag: formatHu(atlag, 2),
      atlagNum: atlag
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
        if ((subj.courseType || 'mandatory') === 'elective') electiveCompleted += cred;
        else mandatoryCompleted += cred;
      }
    });

    return { totalCompleted, mandatoryCompleted, electiveCompleted };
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
      const minSemOrd = group.items.map(it => it.semOrd).filter(n => typeof n === 'number').sort((a, b) => a - b)[0];
      const yearOrdinal = group.explicitYearNum ?? (minSemOrd ? Math.ceil(minSemOrd / 2) : gIdx + 1);
      const yearLabel = group.yearKey === 'egyeb'
        ? group.baseLabel
        : group.explicitYearNum ? `${group.explicitYearNum}. tanév` : `${group.baseLabel} (${yearOrdinal}. tanév)`;

      const activeItems = group.items.filter(it => it.stats.teljesitettKredit > 0);
      const avgWeighted = activeItems.length > 0
        ? activeItems.reduce((sum, it) => sum + it.stats.atlagNum, 0) / activeItems.length
        : 0;
      const totalCompletedCredits = group.items.reduce((sum, it) => sum + it.stats.teljesitettKredit, 0);
      const totalTakenCredits = group.items.reduce((sum, it) => sum + it.stats.felvettKredit, 0);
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
        isSafe,
        neededSecondSemesterAvg
      };
    });
  }, [semesters, subjectsBySemesterMap, subjectStatsMap, semesterOrdinalMap, reclassificationThreshold]);

  const semesterSubjects = useMemo(() => {
    const list = subjects.filter(s => s.semester === selectedSemester);
    if (sortMode === 'az') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'hu'));
    } else if (sortMode === 'za') {
      list.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'hu'));
    } else if (sortMode === 'points_desc') {
      list.sort((a, b) => (subjectStatsMap[b.id]?.osszElert || 0) - (subjectStatsMap[a.id]?.osszElert || 0));
    } else if (sortMode === 'points_asc') {
      list.sort((a, b) => (subjectStatsMap[a.id]?.osszElert || 0) - (subjectStatsMap[b.id]?.osszElert || 0));
    } else if (sortMode === 'custom') {
      const canonical = getCanonicalSemesterCode(selectedSemester);
      const savedOrder = customOrderMap[selectedSemester] || customOrderMap[canonical] || [];
      if (Array.isArray(savedOrder) && savedOrder.length > 0) {
        const indexMap = new Map(savedOrder.map((id, idx) => [id, idx]));
        list.sort((a, b) => {
          const idxA = indexMap.has(a.id) ? indexMap.get(a.id) : Number.MAX_SAFE_INTEGER;
          const idxB = indexMap.has(b.id) ? indexMap.get(b.id) : Number.MAX_SAFE_INTEGER;
          return idxA !== idxB ? idxA - idxB : (a.name || '').localeCompare(b.name || '', 'hu');
        });
      }
    }
    return list;
  }, [subjects, selectedSemester, sortMode, subjectStatsMap, customOrderMap]);

  const kpis = useMemo(() => calcSemesterSummary(selectedSemester), [subjectsBySemesterMap, selectedSemester, subjectStatsMap]);

  const activeSubject = useMemo(
    () => subjects.find(s => s.id === activeSubjectId) || null,
    [subjects, activeSubjectId]
  );

  // --- WIZARD & TÁRGYFELVÉTEL KEZELŐ FÜGGVÉNYEK ---
  const handleOpenCreateNewSubjectModal = () => {
    if (templates.length === 0) fetchTemplates(true);
    setTemplateConditionsWarning('');
    setAddedTemplateIds({});
    setTemplateSearch('');
    setTemplateSemesterScope('current');
    setSelectedSubjectMajorId(userMajorId || null);
    setSubjectModalMode('choose');
    setManualWizardStep(1);
    setHasPracticeChoice('yes');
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
    setIsSubjectModalOpen(true);
  };

  const handleStartManualWizard = () => {
    setSubjectModalMode('manual');
    setManualWizardStep(1);
    setHasPracticeChoice('yes');
  };

  const handleOpenSubjectSettings = (subj) => {
    const hasPrac = (Number(subj.totalClasses) || 0) > 0;
    setEditingSubject({
      ...subj,
      minAttendanceAlairasPct: subj.minAttendanceAlairasPct ?? deriveAttendancePct(subj.minAttendanceAlairas, subj.totalClasses),
      minAttendanceMegajanlottPct: subj.minAttendanceMegajanlottPct ?? deriveAttendancePct(subj.minAttendanceMegajanlott, subj.totalClasses),
      alairasMin: subj.alairasMin !== undefined && subj.alairasMin !== null ? subj.alairasMin : 40,
      megajanlottMin: subj.megajanlottMin !== undefined && subj.megajanlottMin !== null ? subj.megajanlottMin : 60,
      megajanlottMinZH: subj.megajanlottMinZH !== undefined && subj.megajanlottMinZH !== null ? subj.megajanlottMinZH : 0
    });
    setHasPracticeChoice(hasPrac ? 'yes' : 'no');
    setManualWizardStep(1);
    setSubjectModalMode('manual');
    setIsSubjectModalOpen(true);
  };

  const handleSubjectCreditsChange = (rawCredits) => {
    setEditingSubject(prev => {
      if (!prev) return prev;
      if (prev.id) return { ...prev, credits: rawCredits };
      const trimmed = String(rawCredits).trim();
      const num = Number(trimmed);
      const hasLec = prev.hasLectures !== false;
      const wantsPractice = hasPracticeChoice !== 'no';

      if (trimmed !== '' && num === 3) {
        const classes = wantsPractice ? 6 : 0;
        return {
          ...prev,
          credits: rawCredits,
          totalClasses: classes,
          minAttendanceAlairasPct: wantsPractice ? 50 : 0,
          minAttendanceAlairas: wantsPractice ? 3 : 0,
          minAttendanceMegajanlottPct: wantsPractice ? 67 : 0,
          minAttendanceMegajanlott: wantsPractice ? 4 : 0,
          totalLectures: hasLec ? 6 : 0
        };
      }
      if (trimmed !== '' && num === 6) {
        const classes = wantsPractice ? 12 : 0;
        return {
          ...prev,
          credits: rawCredits,
          totalClasses: classes,
          minAttendanceAlairasPct: wantsPractice ? 50 : 0,
          minAttendanceAlairas: wantsPractice ? 6 : 0,
          minAttendanceMegajanlottPct: wantsPractice ? 75 : 0,
          minAttendanceMegajanlott: wantsPractice ? 9 : 0,
          totalLectures: hasLec ? 12 : 0
        };
      }
      return { ...prev, credits: rawCredits };
    });
  };

  const handleHasPracticeChoiceChange = (choice) => {
    setHasPracticeChoice(choice);
    setEditingSubject(prev => {
      if (!prev) return prev;
      if (choice === 'no') {
        return {
          ...prev,
          totalClasses: 0,
          minAttendanceAlairas: 0,
          minAttendanceAlairasPct: 0,
          minAttendanceMegajanlott: 0,
          minAttendanceMegajanlottPct: 0,
          attendanceSessions: []
        };
      }
      const credNum = Number(prev.credits);
      const defaultClasses = Number(prev.totalClasses) > 0 ? Number(prev.totalClasses) : (credNum === 3 ? 6 : credNum === 6 ? 12 : 12);
      const minAl = Number(prev.minAttendanceAlairas) > 0 ? Number(prev.minAttendanceAlairas) : Math.round(defaultClasses * 0.5);
      const minMeg = Number(prev.minAttendanceMegajanlott) > 0 ? Number(prev.minAttendanceMegajanlott) : Math.round(defaultClasses * 0.75);
      return {
        ...prev,
        totalClasses: defaultClasses,
        minAttendanceAlairas: minAl,
        minAttendanceAlairasPct: deriveAttendancePct(minAl, defaultClasses),
        minAttendanceMegajanlott: minMeg,
        minAttendanceMegajanlottPct: deriveAttendancePct(minMeg, defaultClasses)
      };
    });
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
      return tplNameKey !== '' && normalizeTemplateMatchKey(s.name) === tplNameKey && (s.courseKind || 'regular') === tplCourseKind;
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
      return { id: newBId, templateBucketId: b.id, title: b.title, maxPoints: b.maxPoints ?? null };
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
        max: a.max !== undefined && a.max !== null && a.max !== '' ? Number(a.max) : null,
        achieved: null,
        ...(a.category === 'ZH' ? { bonusPoints: null } : {}),
        ...(a.category === 'Egyeb' ? { bucketId: a.bucketId && bucketIdMap[a.bucketId] ? bucketIdMap[a.bucketId] : null } : {})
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

    const payload = {
      id: newSubjId,
      ...(tpl.isWebScrapedMajor ? {} : { templateId: tpl.id }),
      semester: targetSemester,
      courseKind: tpl.courseKind || 'regular',
      courseType: tpl.courseType || 'mandatory',
      disablePointCalc: false,
      isFailed: false,
      name: tpl.name,
      credits: Number(tpl.credits) || 0,
      alairasMin: tpl.alairasMin !== undefined && tpl.alairasMin !== null && tpl.alairasMin !== '' ? Number(tpl.alairasMin) : 40,
      megajanlottMin: tpl.megajanlottMin !== undefined && tpl.megajanlottMin !== null && tpl.megajanlottMin !== '' ? Number(tpl.megajanlottMin) : 60,
      megajanlottMinZH: Number(tpl.megajanlottMinZH) || 0,
      totalClasses,
      minAttendanceAlairas: tpl.minAttendanceAlairasPct !== undefined && tpl.minAttendanceAlairasPct !== null && tpl.minAttendanceAlairasPct !== ''
        ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceAlairasPct)
        : (Number(tpl.minAttendanceAlairas) || 0),
      minAttendanceAlairasPct: Number(tpl.minAttendanceAlairasPct) || 0,
      minAttendanceMegajanlott: tpl.minAttendanceMegajanlottPct !== undefined && tpl.minAttendanceMegajanlottPct !== null && tpl.minAttendanceMegajanlottPct !== ''
        ? calcMinAttendanceFromPct(totalClasses, tpl.minAttendanceMegajanlottPct)
        : (Number(tpl.minAttendanceMegajanlott) || 0),
      minAttendanceMegajanlottPct: Number(tpl.minAttendanceMegajanlottPct) || 0,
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
    const adminCurrentSem = getCurrentSemesterCode();
    const isAdminCurrentSemester = getCanonicalSemesterCode(targetSemester) === getCanonicalSemesterCode(adminCurrentSem);
    setTemplateConditionsWarning(
      isAdminCurrentSemester
        ? `„${tpl.name}” sablonból felvéve! Ellenőrizd a tárgyteljesítési feltételeket a tantárgyleírás alapján, és ha szükséges, módosítsd a tárgy beállításaiban.`
        : `„${tpl.name}” sablonból felvéve (${formatSemesterLabel(targetSemester)} — eltér a(z) ${adminCurrentSem} admin jelenlegi félévtől)! ${TEMPLATE_CONDITIONS_WARNING_TEXT}`
    );
    showToast(`„${tpl.name}” felvéve — ellenőrizd a tárgyteljesítési feltételeket a beállításokban!`);
  };

  const handleSaveSubject = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editingSubject || !editingSubject.name.trim()) return;
    const id = editingSubject.id || `subj_${Date.now()}`;

    if (isSim && editingSubject.id) {
      setSimManualGrades(prev => ({ ...prev, [editingSubject.id]: editingSubject.manualGrade || '' }));
      setIsSubjectModalOpen(false);
      setEditingSubject(null);
      return;
    }

    const isExam = editingSubject.courseKind === 'exam';
    const disablePointCalc = Boolean(editingSubject.disablePointCalc);
    const noAttendance = isExam || disablePointCalc;
    const hasLectures = !noAttendance && editingSubject.hasLectures !== false;
    const wantsPractice = !noAttendance && hasPracticeChoice !== 'no';
    const totalClasses = wantsPractice ? Math.max(0, Number(editingSubject.totalClasses) || 0) : 0;
    const sessions = wantsPractice ? createDefaultSessions(totalClasses, editingSubject.attendanceSessions || []) : [];
    const totalLectures = hasLectures ? Math.max(totalClasses, Number(editingSubject.totalLectures) || totalClasses) : 0;
    const lectureSessions = hasLectures ? createDefaultSessions(totalLectures, editingSubject.lectureAttendanceSessions || []) : [];
    const targetSem = (editingSubject.semester || '').trim() || semesters[0] || getCurrentSemesterCode();

    let finalBuckets = editingSubject.customBuckets || [];
    let finalAssessments = editingSubject.assessments || [];

    if (isExam) {
      finalBuckets = [];
      const existingExamItems = finalAssessments.filter(a => a.category === 'ZH');
      finalAssessments = existingExamItems.length > 0
        ? existingExamItems.map((ex, idx) => ({
          ...ex,
          category: 'ZH',
          title: ex.title || (idx === 0 ? 'Vizsga' : `${idx + 1}. vizsga`),
          max: 100,
          achieved: ex.achieved ?? null
        }))
        : [{ id: `exam_${Date.now()}`, category: 'ZH', title: 'Vizsga', date: '', time: '', max: 100, achieved: null }];
    }

    const alairasMinVal = isExam
      ? 0
      : (editingSubject.alairasMin === '' || editingSubject.alairasMin === undefined ? 40 : Number(editingSubject.alairasMin) || 0);
    const megajanlottMinVal = isExam
      ? 59.5
      : (editingSubject.megajanlottMin === '' || editingSubject.megajanlottMin === undefined ? 60 : Number(editingSubject.megajanlottMin) || 0);
    const megajanlottMinZHVal = isExam ? 0 : (Number(editingSubject.megajanlottMinZH) || 0);

    const minAttAlairasVal = wantsPractice
      ? (editingSubject.minAttendanceAlairasPct !== '' && editingSubject.minAttendanceAlairasPct !== null && editingSubject.minAttendanceAlairasPct !== undefined
        ? calcMinAttendanceFromPct(totalClasses, editingSubject.minAttendanceAlairasPct)
        : (Number(editingSubject.minAttendanceAlairas) || 0))
      : 0;

    const minAttMegajanlottVal = wantsPractice
      ? (editingSubject.minAttendanceMegajanlottPct !== '' && editingSubject.minAttendanceMegajanlottPct !== null && editingSubject.minAttendanceMegajanlottPct !== undefined
        ? calcMinAttendanceFromPct(totalClasses, editingSubject.minAttendanceMegajanlottPct)
        : (Number(editingSubject.minAttendanceMegajanlott) || 0))
      : 0;

    const payload = {
      id,
      semester: targetSem,
      courseKind: isExam ? 'exam' : 'regular',
      courseType: editingSubject.courseType || 'mandatory',
      disablePointCalc,
      isFailed: disablePointCalc ? editingSubject.manualGrade === '1' : Boolean(editingSubject.isFailed),
      name: editingSubject.name.trim(),
      credits: Number(editingSubject.credits) || 0,
      alairasMin: alairasMinVal,
      megajanlottMin: megajanlottMinVal,
      megajanlottMinZH: megajanlottMinZHVal,
      totalClasses,
      minAttendanceAlairas: minAttAlairasVal,
      minAttendanceAlairasPct: wantsPractice ? (Number(editingSubject.minAttendanceAlairasPct) || deriveAttendancePct(minAttAlairasVal, totalClasses) || 0) : 0,
      minAttendanceMegajanlott: minAttMegajanlottVal,
      minAttendanceMegajanlottPct: wantsPractice ? (Number(editingSubject.minAttendanceMegajanlottPct) || deriveAttendancePct(minAttMegajanlottVal, totalClasses) || 0) : 0,
      attendanceSessions: sessions,
      hasLectures,
      totalLectures,
      lectureAttendanceSessions: lectureSessions,
      manualGrade: editingSubject.manualGrade || '',
      customBuckets: finalBuckets,
      assessments: finalAssessments
    };

    await setDoc(doc(db, 'users', user.uid, 'subjects', id), payload);
    setSelectedSemester(payload.semester);
    setIsSubjectModalOpen(false);
    setEditingSubject(null);
    setManualWizardStep(1);
    showToast(editingSubject.id ? `„${payload.name}” beállításai mentve!` : `„${payload.name}” tantárgy létrehozva!`);
  };

  const handleDeleteSubject = async (subjId) => {
    if (!confirm('Biztosan törlöd ezt a tantárgyat?')) return;
    await deleteDoc(doc(db, 'users', user.uid, 'subjects', subjId));
    setActiveSubjectId(null);
    if (activeView === 'subject') setActiveView('semester');
  };

  const handleAddSemester = async (e) => {
    e.preventDefault();
    const base = buildSemesterFromStartInput(newSemesterStartYear, newSemesterSeason);
    if (!user || !base) return;
    const semId = `sem_${Date.now()}`;
    await setDoc(doc(db, 'users', user.uid, 'semesters', semId), { name: base.code });
    setSelectedSemester(base.code);
    setIsSemesterModalOpen(false);
    showToast(`„${base.code}” félév létrehozva!`);
  };

  const handleSaveUserMajor = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!user || !majorDraftId || isSavingMajor) return;
    const chosen = BGE_MAJORS.find(m => m.id === majorDraftId);
    if (!chosen) return;
    setIsSavingMajor(true);
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), {
        majorId: chosen.id,
        majorLabel: chosen.label,
        isGazdinfo: chosen.isGazdinfo
      }, { merge: true });
      await setDoc(doc(db, 'appUsers', user.uid), {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        majorId: chosen.id,
        majorLabel: chosen.label,
        online: true,
        lastSeenMs: Date.now()
      }, { merge: true });
      setUserMajorId(chosen.id);
      setIsMajorSelectModalOpen(false);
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
      await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { nickname: cleaned }, { merge: true });
      setUserNickname(cleaned);
      setIsEditingNickname(false);
      showToast(cleaned ? `Becenév mentve: ${cleaned}` : 'Becenév törölve.');
    } finally {
      setIsSavingNickname(false);
    }
  };

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert('Bejelentkezési hiba: ' + (err?.message || 'Ismeretlen hiba'));
    }
  };

  const handleLogout = async () => {
    clearLocalCachesByPrefix('bge_cache_');
    await signOut(auth);
  };

  const handleSaveItemModal = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!activeSubject || !itemModal) return;
    const parsedAchieved = itemModal.achieved === '' || itemModal.achieved === null || itemModal.achieved === undefined
      ? null
      : Number(itemModal.achieved);

    if (itemModal.isAutoExam) {
      await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), {
        autoExamScore: parsedAchieved,
        autoExamDate: itemModal.date || '',
        autoExamTime: itemModal.time || ''
      });
      setItemModal(null);
      return;
    }

    const existing = activeSubject.assessments || [];
    const finalTitle = (itemModal.title || '').trim() || (itemModal.category === 'ZH' ? getNextZhTitle(existing) : '');
    if (!finalTitle) return;

    const itemId = itemModal.id || `item_${Date.now()}`;
    const formattedItem = {
      id: itemId,
      category: itemModal.category,
      title: finalTitle,
      date: itemModal.date || '',
      time: itemModal.time || '',
      max: activeSubject.courseKind === 'exam' ? 100 : (itemModal.max === '' ? null : Number(itemModal.max)),
      achieved: parsedAchieved,
      ...(itemModal.category === 'ZH' && itemModal.bonusPoints !== '' && itemModal.bonusPoints !== undefined
        ? { bonusPoints: Number(itemModal.bonusPoints) }
        : {}),
      ...(itemModal.category === 'Egyeb' ? { bucketId: itemModal.bucketId || null } : {})
    };

    const updated = existing.some(a => a.id === itemId)
      ? existing.map(a => (a.id === itemId ? formattedItem : a))
      : [...existing, formattedItem];

    await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), { assessments: updated });
    setItemModal(null);
  };

  const handleDeleteAssessment = async (itemId) => {
    if (!activeSubject || !itemId) return;
    const updated = (activeSubject.assessments || []).filter(a => a.id !== itemId);
    await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), { assessments: updated });
    setItemModal(null);
  };

  const handleSaveBucketModal = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!activeSubject || !bucketModal || !bucketModal.title.trim()) return;
    const existingBuckets = activeSubject.customBuckets || [];
    const formatted = {
      id: bucketModal.id || `bucket_${Date.now()}`,
      title: bucketModal.title.trim(),
      maxPoints: bucketModal.maxPoints === '' || bucketModal.maxPoints === null ? null : Number(bucketModal.maxPoints)
    };
    const updatedBuckets = bucketModal.id
      ? existingBuckets.map(b => (b.id === bucketModal.id ? formatted : b))
      : [...existingBuckets, formatted];
    await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), { customBuckets: updatedBuckets });
    setBucketModal(null);
  };

  const handleUpdateSession = async (sessionIdx, changes) => {
    if (!activeSubject || !user) return;
    const base = createDefaultSessions(activeSubject.totalClasses || 0, activeSubject.attendanceSessions || []);
    const updated = base.map((s, idx) => (idx === sessionIdx ? { ...s, ...changes } : s));
    await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), { attendanceSessions: updated });
  };

  const handleUpdateLectureSession = async (sessionIdx, changes) => {
    if (!activeSubject || !user) return;
    const base = createDefaultSessions(activeSubject.totalLectures || activeSubject.totalClasses || 0, activeSubject.lectureAttendanceSessions || []);
    const updated = base.map((s, idx) => (idx === sessionIdx ? { ...s, ...changes } : s));
    await updateDoc(doc(db, 'users', user.uid, 'subjects', activeSubject.id), { lectureAttendanceSessions: updated });
  };

  const handleSaveJokerZh = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!user || !jokerSubjectId || !jokerAssessmentId || jokerNewScore === '' || isSavingJoker) return;
    const targetSubj = semesterSubjects.find(s => s.id === jokerSubjectId);
    if (!targetSubj) return;
    setIsSavingJoker(true);
    try {
      const updated = (targetSubj.assessments || []).map(a =>
        a.id === jokerAssessmentId
          ? { ...a, achieved: Number(jokerNewScore), isJokerRewritten: true }
          : a
      );
      await updateDoc(doc(db, 'users', user.uid, 'subjects', targetSubj.id), { assessments: updated });
      setIsJokerModalOpen(false);
      showToast('Joker ZH eredmény elmentve!');
    } finally {
      setIsSavingJoker(false);
    }
  };

  const activeMajorTemplates = useMemo(() => {
    if (!selectedSubjectMajorId) return [];
    if (selectedSubjectMajorId === 'gazdasaginformatikus') return templates;
    return buildTemplatesForMajor(selectedSubjectMajorId);
  }, [selectedSubjectMajorId, templates]);

  const filteredTemplates = useMemo(() => {
    const targetSem = editingSubject?.semester || selectedSemester;
    const targetCanonical = getCanonicalSemesterCode(targetSem);
    const targetOrd = semesterOrdinalMap[targetSem] ?? parseExplicitSemesterOrdinal(targetSem);

    const baseList = templateSemesterScope === 'current'
      ? activeMajorTemplates.filter(t => {
        const tplCanonical = getCanonicalSemesterCode(t.sourceSemester);
        if (targetCanonical && tplCanonical && targetCanonical === tplCanonical) return true;
        const tplOrd = t.sourceSemesterOrdinal ?? parseExplicitSemesterOrdinal(t.sourceSemester);
        return Boolean(targetOrd && tplOrd && targetOrd === tplOrd);
      })
      : activeMajorTemplates;

    const q = templateSearch.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter(t => (t.name || '').toLowerCase().includes(q));
  }, [activeMajorTemplates, templateSemesterScope, templateSearch, editingSubject, selectedSemester, semesterOrdinalMap]);

  const shellBg = isOledMode
    ? 'bg-black text-slate-100'
    : darkMode
      ? 'bg-slate-950 text-slate-100'
      : 'bg-slate-100 text-slate-900';

  const cardSurface = isOledMode
    ? 'bg-black border-slate-800'
    : darkMode
      ? 'bg-slate-900/90 border-slate-800'
      : 'bg-white border-slate-200';

  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inputStyle = darkMode
    ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

  const isDataReady = !authLoading && (!user || userDataLoaded);
  if (!splashHidden) {
    return (
      <WavyLogoSplashScreen
        darkMode={darkMode}
        isOledMode={isOledMode}
        targetProgress={authLoading ? 0.35 : 0.75}
        isDataReady={isDataReady}
        reduceAnimations={reduceAnimations}
        onComplete={() => setSplashHidden(true)}
      />
    );
  }

  if (!user) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${shellBg}`}>
        <div className={`w-full max-w-md rounded-3xl border p-8 text-center shadow-xl ${cardSurface}`}>
          <img
            src="/logo.png"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
            alt="BGE Progress"
            className="w-20 h-20 mx-auto mb-4 object-contain"
          />
          <h1 className="text-2xl font-black">BGE Progress</h1>
          <p className={`text-sm mt-2 ${mutedText}`}>
            Kreditek, átlagok, jelenlétek és számonkérések átlátható követése egy helyen.
          </p>
          <button
            type="button"
            onClick={handleLogin}
            className="mt-6 w-full py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm transition cursor-pointer"
          >
            Belépés Google-fiókkal
          </button>
        </div>
      </div>
    );
  }

  if (isMaintenanceMode && !isAdmin) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${shellBg}`}>
        <div className={`w-full max-w-md rounded-3xl border p-8 text-center shadow-xl ${cardSurface}`}>
          <Wrench className="w-12 h-12 mx-auto text-amber-400 mb-3" />
          <h1 className="text-xl font-black">Karbantartás zajlik</h1>
          <p className={`text-sm mt-2 ${mutedText}`}>
            Az alkalmazás éppen frissül. Kérjük, térj vissza néhány perc múlva!
          </p>
        </div>
      </div>
    );
  }

  const canRenderWizardSteps = Boolean(editingSubject && subjectModalMode === 'manual');
  const isEditingExistingSubject = Boolean(editingSubject?.id);

  return (
    <div className={`min-h-screen pb-24 ${shellBg}`}>
      {templateToast && (
        <div className="fixed top-4 right-4 z-[80] max-w-md rounded-2xl border border-amber-400/50 bg-slate-900 text-white px-4 py-3 text-xs font-semibold shadow-2xl">
          {templateToast}
        </div>
      )}

      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${
        isOledMode ? 'bg-black/90 border-slate-800' : darkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-white/85 border-slate-200'
      }`}>
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeView === 'subject' && activeSubject ? (
              <button
                type="button"
                onClick={() => { setActiveSubjectId(null); setActiveView('semester'); }}
                className="p-2 rounded-xl bg-amber-400/15 text-amber-400 hover:bg-amber-400/25 transition cursor-pointer"
                title="Vissza a félévhez"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : null}
            <span className="font-black text-base truncate">
              {activeView === 'subject' && activeSubject
                ? activeSubject.name
                : activeView === 'semester'
                  ? formatSemesterLabel(selectedSemester)
                  : activeView === 'menu'
                    ? 'Menü és beállítások'
                    : `Szia${userNickname ? `, ${userNickname}` : ''}!`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isAdmin && (
              <button
                type="button"
                onClick={async () => {
                  setIsTogglingMaintenance(true);
                  try {
                    await setDoc(doc(db, 'appConfig', 'maintenance'), { enabled: !isMaintenanceMode }, { merge: true });
                  } finally {
                    setIsTogglingMaintenance(false);
                  }
                }}
                disabled={isTogglingMaintenance}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  isMaintenanceMode
                    ? 'bg-rose-500 text-white border-rose-500'
                    : 'bg-amber-400/15 text-amber-400 border-amber-400/30'
                }`}
              >
                {isMaintenanceMode ? 'Karbantartás: BE' : 'Karbantartás: KI'}
              </button>
            )}
            <button
              type="button"
              onClick={() => { setTutorialStep(0); setIsTutorialOpen(true); }}
              className={`p-2 rounded-xl border transition cursor-pointer ${cardSurface}`}
              title="Útmutató"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsChangelogOpen(true)}
              className={`p-2 rounded-xl border transition cursor-pointer ${cardSurface}`}
              title="Verziótörténet"
            >
              <History className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5 space-y-6">
        {activeView === 'home' && (
          <>
            <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold">Képzési kreditelőrehaladás</h2>
                  <p className={`text-xs ${mutedText}`}>
                    Összesen: {degreeCreditSummary.totalCompleted} / {degreeTotalCredits} kredit
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setThresholdInputText(formatHu(reclassificationThreshold, 2));
                      setIsThresholdModalOpen(true);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${cardSurface}`}
                  >
                    Küszöb: {formatHu(reclassificationThreshold, 2)}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMandatoryCreditsInput(String(degreeMandatoryCredits));
                      setElectiveCreditsInput(String(degreeElectiveCredits));
                      setIsDegreeCreditsModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                  >
                    Kreditek: {degreeMandatoryCredits} + {degreeElectiveCredits}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`rounded-xl border p-3 ${isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`text-xs block ${mutedText}`}>Kötelező kreditek</span>
                  <strong className="text-lg font-black">{degreeCreditSummary.mandatoryCompleted} / {degreeMandatoryCredits}</strong>
                </div>
                <div className={`rounded-xl border p-3 ${isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`text-xs block ${mutedText}`}>Szabadon választott kreditek</span>
                  <strong className="text-lg font-black">{degreeCreditSummary.electiveCompleted} / {degreeElectiveCredits}</strong>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">Félévek</h2>
                <button
                  type="button"
                  onClick={() => setIsSemesterModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Új félév
                </button>
              </div>

              {semesters.length === 0 ? (
                <div className={`rounded-2xl border p-6 text-center ${cardSurface}`}>
                  <p className={`text-sm ${mutedText}`}>Még nincs félév rögzítve. Hozz létre egyet az „Új félév” gombbal!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {semesters.map(sem => {
                    const sum = calcSemesterSummary(sem);
                    return (
                      <div
                        key={sem}
                        onClick={() => { setSelectedSemester(sem); setActiveView('semester'); }}
                        className={`rounded-2xl border p-4 hover:border-amber-400/70 transition cursor-pointer ${cardSurface}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-extrabold text-sm">{formatSemesterLabel(sem)}</span>
                          <span className={`text-xs font-bold ${mutedText}`}>{sum.osszesTargy} tárgy</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className={`p-2 rounded-xl border ${isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                            <span className={`block text-[10px] ${mutedText}`}>Kredit</span>
                            <strong className="font-extrabold">{sum.teljesitettKredit} / {sum.felvettKredit}</strong>
                          </div>
                          <div className={`p-2 rounded-xl border ${isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                            <span className={`block text-[10px] ${mutedText}`}>KKI</span>
                            <strong className="font-extrabold text-emerald-400">{sum.kki}</strong>
                          </div>
                          <div className={`p-2 rounded-xl border ${isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                            <span className={`block text-[10px] ${mutedText}`}>Átlag</span>
                            <strong className="font-extrabold">{sum.atlag}</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {academicYearGroups.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-extrabold">Tanéves átsorolási figyelő</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {academicYearGroups.map(grp => (
                    <div key={grp.yearKey} className={`rounded-2xl border p-4 space-y-2 ${cardSurface}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm">{grp.yearLabel}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          grp.isSafe ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                        }`}>
                          {grp.isSafe ? `Küszöb felett (≥ ${formatHu(reclassificationThreshold, 2)})` : `Küszöb alatt (< ${formatHu(reclassificationThreshold, 2)})`}
                        </span>
                      </div>
                      <p className="text-xs font-bold">
                        Tanévi súlyozott átlag: <span className="text-amber-400">{formatHu(grp.avgWeighted, 2)}</span>
                      </p>
                      {grp.neededSecondSemesterAvg !== null && (
                        <p className={`text-xs ${mutedText}`}>
                          Következő félévben szükséges minimum átlag: <strong>{formatHu(grp.neededSecondSemesterAvg, 2)}</strong>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {activeView === 'semester' && (
          <div className="space-y-4">
            {isSim && (
              <div className="rounded-2xl border border-amber-400 bg-amber-400/15 p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-300">
                  Szimulátor mód aktív — a módosítások nem írják felül a valós adatokat.
                </span>
                <button
                  type="button"
                  onClick={() => { setSimScores({}); setSimManualGrades({}); setIsSim(false); }}
                  className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Visszaállítás és kilépés
                </button>
              </div>
            )}

            {templateConditionsWarning && (
              <div className="rounded-2xl border border-amber-400/70 bg-amber-400/15 p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs font-semibold leading-relaxed">{templateConditionsWarning}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateConditionsWarning('')}
                  className="p-1 rounded-lg hover:bg-amber-400/20 cursor-pointer"
                  aria-label="Figyelmeztetés bezárása"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className={`block text-[10px] ${mutedText}`}>Kredit</span>
                  <strong className="text-sm font-black">{kpis.teljesitettKredit} / {kpis.felvettKredit}</strong>
                </div>
                <div>
                  <span className={`block text-[10px] ${mutedText}`}>KKI</span>
                  <strong className="text-sm font-black text-emerald-400">{kpis.kki}</strong>
                </div>
                <div>
                  <span className={`block text-[10px] ${mutedText}`}>Súlyozott átlag</span>
                  <strong className="text-sm font-black">{kpis.atlag}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold ${inputStyle}`}
                >
                  <option value="custom">Egyéni sorrend</option>
                  <option value="az">Név (A → Z)</option>
                  <option value="za">Név (Z → A)</option>
                  <option value="points_desc">Pontszám (csökkenő)</option>
                  <option value="points_asc">Pontszám (növekvő)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setIsJokerModalOpen(true)}
                  className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <JokerIcon className="w-3.5 h-3.5" /> Joker ZH
                </button>
                <button
                  type="button"
                  onClick={handleOpenCreateNewSubjectModal}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tárgyfelvétel
                </button>
              </div>
            </div>

            {semesterSubjects.length === 0 ? (
              <div className={`rounded-2xl border p-8 text-center space-y-3 ${cardSurface}`}>
                <p className={`text-sm ${mutedText}`}>Ebben a félévben még nincs tantárgy.</p>
                <button
                  type="button"
                  onClick={handleOpenCreateNewSubjectModal}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tantárgy felvétele
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {semesterSubjects.map(subj => {
                  const st = subjectStatsMap[subj.id] || calcStats(subj);
                  return (
                    <div
                      key={subj.id}
                      onClick={() => { setActiveSubjectId(subj.id); setDetailTab('points'); setActiveView('subject'); }}
                      className={`rounded-2xl border p-4 space-y-3 hover:border-amber-400/70 transition cursor-pointer ${
                        st.isFailed ? 'border-rose-500/60 bg-rose-500/5' : cardSurface
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-extrabold text-sm">{subj.name}</h3>
                          <p className={`text-xs ${mutedText}`}>
                            {subj.credits} kredit • {(subj.courseType || 'mandatory') === 'elective' ? 'Szabadon választott' : 'Kötelező'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleOpenSubjectSettings(subj); }}
                          className={`p-1.5 rounded-lg border ${cardSurface}`}
                          title="Tárgy beállításai"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {!simpleView && !st.isGradeOnlyCard && (
                        <div className="text-xs space-y-1">
                          <div className="flex items-center justify-between font-bold">
                            <span>Összpontszám</span>
                            <span>{formatHu(st.osszElert)} / {formatHu(st.osszMax)} p</span>
                          </div>
                          {!st.megajanlottTeljesul && st.megajanlottEffectiveHianyzik > 0 && (
                            <p className={`text-[11px] ${mutedText}`}>
                              Megajánlott jegyhez még: <strong>{formatHu(st.megajanlottEffectiveHianyzik)} p</strong>
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          st.isFailed
                            ? 'bg-rose-500/20 text-rose-400'
                            : st.projectedGrade
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-amber-400/20 text-amber-400'
                        }`}>
                          {st.progressLabel || 'Folyamatban'}
                        </span>
                        <span className={`text-[11px] font-semibold ${mutedText}`}>
                          {subj.totalClasses > 0 ? `Gyak: ${st.presentCount}/${subj.totalClasses}` : 'Nincs gyakorlat'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeView === 'subject' && activeSubject && (
          <div className="space-y-4">
            <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailTab('points')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    detailTab === 'points' ? 'bg-amber-400 text-slate-950' : cardSurface
                  }`}
                >
                  Pontszámok és jegyek
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('attendance')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    detailTab === 'attendance' ? 'bg-amber-400 text-slate-950' : cardSurface
                  }`}
                >
                  Jelenlét
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenSubjectSettings(activeSubject)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${cardSurface}`}
                >
                  <Settings className="w-3.5 h-3.5" /> Beállítások
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSubject(activeSubject.id)}
                  className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Törlés
                </button>
              </div>
            </div>

            {detailTab === 'points' ? (
              <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-sm">Számonkérések</h3>
                    <p className={`text-xs ${mutedText}`}>
                      Aláírás min.: {activeSubject.alairasMin ?? 40} p • Megajánlott min.: {activeSubject.megajanlottMin ?? 60} p
                      {(Number(activeSubject.megajanlottMinZH) || 0) > 0 ? ` • Min. ZH: ${activeSubject.megajanlottMinZH} p` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBucketModal({ title: '', maxPoints: '' })}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}
                    >
                      + Új gyűjtő
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemModal({ category: 'ZH', title: '', date: '', time: '', max: '', achieved: '', bonusPoints: '' })}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      + Új tétel
                    </button>
                  </div>
                </div>

                {(activeSubject.assessments || []).length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>Még nincs rögzített ZH vagy ponttétel.</p>
                ) : (
                  <div className="space-y-2">
                    {(activeSubject.assessments || []).map(item => (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-extrabold">{item.title}</span>
                          <span className={`text-[11px] ml-2 ${mutedText}`}>({item.category})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">
                            {item.achieved !== null && item.achieved !== undefined && item.achieved !== ''
                              ? `${formatHu(item.achieved)} / ${item.max ? `${formatHu(item.max)} p` : '—'}`
                              : 'Nincs pont'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setItemModal({ ...item })}
                            className="p-1.5 rounded-lg bg-amber-400/20 text-amber-400 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAssessment(item.id)}
                            className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAttendanceSubTab('practice')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                      attendanceSubTab === 'practice' ? 'bg-amber-400 text-slate-950' : cardSurface
                    }`}
                  >
                    Gyakorlatok ({activeSubject.totalClasses || 0})
                  </button>
                  {activeSubject.hasLectures !== false && (
                    <button
                      type="button"
                      onClick={() => setAttendanceSubTab('lecture')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                        attendanceSubTab === 'lecture' ? 'bg-sky-400 text-slate-950' : cardSurface
                      }`}
                    >
                      Előadások ({activeSubject.totalLectures || activeSubject.totalClasses || 0})
                    </button>
                  )}
                </div>

                {attendanceSubTab === 'practice' ? (
                  (activeSubject.totalClasses || 0) === 0 ? (
                    <p className={`text-xs ${mutedText}`}>Ehhez a tárgyhoz nincs gyakorlat beállítva.</p>
                  ) : (
                    <div className="space-y-2">
                      {createDefaultSessions(activeSubject.totalClasses, activeSubject.attendanceSessions || []).map((sess, idx) => (
                        <div key={sess.id || idx} className="p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold">{idx + 1}. gyakorlat</span>
                          <div className="flex items-center gap-2">
                            <input
                              type="date"
                              value={sess.date || ''}
                              onChange={(e) => handleUpdateSession(idx, { date: e.target.value })}
                              className={`px-2.5 py-1 rounded-lg border text-xs ${inputStyle}`}
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateSession(idx, { status: sess.status === 'present' ? null : 'present' })}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                sess.status === 'present' ? 'bg-emerald-500 text-white' : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              Jelen
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateSession(idx, { status: sess.status === 'absent' ? null : 'absent' })}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                sess.status === 'absent' ? 'bg-rose-500 text-white' : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              Hiányzás
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="space-y-2">
                    {createDefaultSessions(activeSubject.totalLectures || activeSubject.totalClasses || 0, activeSubject.lectureAttendanceSessions || []).map((sess, idx) => (
                      <div key={sess.id || idx} className="p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold">{idx + 1}. előadás</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={sess.date || ''}
                            onChange={(e) => handleUpdateLectureSession(idx, { date: e.target.value })}
                            className={`px-2.5 py-1 rounded-lg border text-xs ${inputStyle}`}
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateLectureSession(idx, { status: sess.status === 'present' ? null : 'present' })}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                              sess.status === 'present' ? 'bg-emerald-500 text-white' : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            Jelen
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateLectureSession(idx, { status: sess.status === 'absent' ? null : 'absent' })}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                              sess.status === 'absent' ? 'bg-rose-500 text-white' : 'bg-rose-500/15 text-rose-400'
                            }`}
                          >
                            Hiányzás
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeView === 'menu' && (
          <div className="space-y-4">
            <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
              <h2 className="text-sm font-extrabold">Hallgatói profil</h2>
              <p className={`text-xs ${mutedText}`}>E-mail: {user.email}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  Szak: {BGE_MAJORS.find(m => m.id === userMajorId)?.label || 'Nincs kiválasztva'}
                </span>
                <button
                  type="button"
                  onClick={() => { setMajorDraftId(userMajorId || ''); setIsMajorSelectModalOpen(true); }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Szak módosítása
                </button>
              </div>

              {isEditingNickname ? (
                <form onSubmit={handleSaveUserNickname} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nicknameDraft}
                    onChange={(e) => setNicknameDraft(e.target.value)}
                    placeholder="Becenév..."
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs ${inputStyle}`}
                  />
                  <button type="submit" disabled={isSavingNickname} className="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold cursor-pointer">
                    Mentés
                  </button>
                  <button type="button" onClick={() => setIsEditingNickname(false)} className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                    Mégse
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Becenév: {userNickname || 'Nincs beállítva'}</span>
                  <button
                    type="button"
                    onClick={() => { setNicknameDraft(userNickname); setIsEditingNickname(true); }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}
                  >
                    Becenév szerkesztése
                  </button>
                </div>
              )}
            </div>

            <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
              <h2 className="text-sm font-extrabold">Megjelenés és nézet</h2>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold">Téma</span>
                <div className="flex items-center gap-1.5">
                  {(['light', 'dark', 'oled']).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setThemeMode(mode)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                        themeMode === mode ? 'bg-amber-400 text-slate-950' : `border ${cardSurface}`
                      }`}
                    >
                      {mode === 'light' ? 'Világos' : mode === 'dark' ? 'Sötét' : 'OLED'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">Egyszerű kártyanézet</span>
                <button
                  type="button"
                  onClick={() => setSimpleView(v => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    simpleView ? 'bg-amber-400 text-slate-950' : `border ${cardSurface}`
                  }`}
                >
                  {simpleView ? 'Bekapcsolva' : 'Kikapcsolva'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">Szimulátor mód</span>
                <button
                  type="button"
                  onClick={() => setIsSim(v => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    isSim ? 'bg-amber-400 text-slate-950' : `border ${cardSurface}`
                  }`}
                >
                  {isSim ? 'Aktív' : 'Kikapcsolva'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsStatsModalOpen(true)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}
              >
                App statisztika
              </button>
              <button
                type="button"
                onClick={() => setIsFeedbackOpen(true)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}
              >
                Visszajelzés
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Kijelentkezés
              </button>
            </div>
          </div>
        )}
      </main>

      <nav className={`fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md ${
        isOledMode ? 'bg-black/95 border-slate-800' : darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-200'
      }`}>
        <div className="max-w-xl mx-auto px-4 h-16 grid grid-cols-3 gap-2 items-center">
          <button
            type="button"
            onClick={() => { setActiveSubjectId(null); setActiveView('home'); }}
            className={`py-2 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeView === 'home' ? 'bg-amber-400 text-slate-950' : mutedText
            }`}
          >
            <Home className="w-4 h-4" /> Főoldal
          </button>
          <button
            type="button"
            onClick={() => { setActiveSubjectId(null); setSelectedSemester(currentTargetSemester); setActiveView('semester'); }}
            className={`py-2 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeView === 'semester' || activeView === 'subject' ? 'bg-amber-400 text-slate-950' : mutedText
            }`}
          >
            <Calendar className="w-4 h-4" /> Félév
          </button>
          <button
            type="button"
            onClick={() => { setActiveSubjectId(null); setActiveView('menu'); }}
            className={`py-2 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeView === 'menu' ? 'bg-amber-400 text-slate-950' : mutedText
            }`}
          >
            <Menu className="w-4 h-4" /> Menü
          </button>
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* TÁRGYFELVÉTEL WIZARD + SABLON TALLÓZÓ + TÁRGY BEÁLLÍTÁSOK MODÁLIS     */}
      {/* ===================================================================== */}
      {isSubjectModalOpen && editingSubject && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => { setIsSubjectModalOpen(false); setEditingSubject(null); setManualWizardStep(1); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-3xl border p-5 sm:p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto ${cardSurface}`}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-700/30">
              <div>
                <h2 className="text-lg font-black">
                  {isEditingExistingSubject
                    ? `Tárgy beállításai — ${editingSubject.name}`
                    : subjectModalMode === 'choose'
                      ? 'Tárgyfelvétel'
                      : subjectModalMode === 'template'
                        ? 'Tallózás a sablonok közül'
                        : `Új tárgy varázsló (${manualWizardStep} / 5)`}
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  Félév: {formatSemesterLabel(editingSubject.semester)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setIsSubjectModalOpen(false); setEditingSubject(null); setManualWizardStep(1); }}
                className={`p-2 rounded-xl border cursor-pointer ${cardSurface}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ELSŐ LÉPÉS: 2 VÁLASZTÓGOMB (Tallózás a sablonok közül / Új tárgy felvétele) */}
            {!isEditingExistingSubject && subjectModalMode === 'choose' && (
              <div className="pt-5 space-y-4">
                <p className={`text-xs ${mutedText}`}>
                  Válaszd ki, hogyan szeretnél tantárgyat felvenni a(z) <strong>{formatSemesterLabel(editingSubject.semester)}</strong> félévbe:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setSubjectModalMode('template')}
                    className={`p-5 rounded-2xl border-2 text-left transition hover:border-amber-400 cursor-pointer space-y-2 ${
                      isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div className="font-extrabold text-sm">Tallózás a sablonok közül</div>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      Előre összeállított BGE mintatantervi / sablon tárgyak betöltése.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={handleStartManualWizard}
                    className={`p-5 rounded-2xl border-2 text-left transition hover:border-emerald-400 cursor-pointer space-y-2 ${
                      isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="font-extrabold text-sm">Új tárgy felvétele</div>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      Lépésről lépésre (5 lépés) beállíthatod a tárgy adatait és teljesítési feltételeit.
                    </p>
                  </button>
                </div>

                {/* Figyelmeztetés sablonból történő felvételhez */}
                <div className="rounded-2xl border border-amber-400/50 bg-amber-400/10 p-3.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed">{TEMPLATE_CONDITIONS_WARNING_TEXT}</p>
                </div>
              </div>
            )}

            {/* SABLON TALLÓZÓ NÉZET */}
            {!isEditingExistingSubject && subjectModalMode === 'template' && (
              <div className="pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSubjectModalMode('choose')}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${cardSurface}`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Vissza a választóhoz
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTemplateSemesterScope('current')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        templateSemesterScope === 'current' ? 'bg-amber-400 text-slate-950' : `border ${cardSurface}`
                      }`}
                    >
                      Aktuális félév
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplateSemesterScope('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        templateSemesterScope === 'all' ? 'bg-amber-400 text-slate-950' : `border ${cardSurface}`
                      }`}
                    >
                      Összes félév
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-400/60 bg-amber-400/10 p-3 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed">{TEMPLATE_CONDITIONS_WARNING_TEXT}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={selectedSubjectMajorId || ''}
                    onChange={(e) => setSelectedSubjectMajorId(e.target.value || null)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold ${inputStyle}`}
                  >
                    <option value="">Válassz szakot...</option>
                    {BGE_MAJORS.map(m => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Keresés tantárgy név alapján..."
                    className={`px-3 py-2 rounded-xl border text-xs ${inputStyle}`}
                  />
                </div>

                {!selectedSubjectMajorId ? (
                  <p className={`text-xs py-6 text-center ${mutedText}`}>
                    Válassz szakot a sablonok megtekintéséhez.
                  </p>
                ) : filteredTemplates.length === 0 ? (
                  <p className={`text-xs py-6 text-center ${mutedText}`}>
                    Nincs találat a megadott szűrőkkel.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {filteredTemplates.map(tpl => {
                      const taken = isTemplateAlreadyTaken(tpl);
                      return (
                        <div
                          key={tpl.id}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                            isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">{tpl.name}</p>
                            <p className={`text-[11px] ${mutedText}`}>
                              {tpl.credits} kredit • Aláírás: {tpl.alairasMin ?? 40} p • Megajánlott: {tpl.megajanlottMin ?? 60} p
                              {tpl.totalClasses > 0 ? ` • ${tpl.totalClasses} gyak.` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={taken}
                            onClick={() => handleCreateFromTemplate(tpl)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer ${
                              taken
                                ? 'bg-emerald-500/20 text-emerald-400 cursor-default'
                                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                            }`}
                          >
                            {taken ? 'Felvéve' : 'Felvétel'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 5 LÉPÉSES ÚJ TÁRGY WIZARD (és meglévő tárgy beállításai) */}
            {canRenderWizardSteps && (
              <form onSubmit={handleSaveSubject} className="pt-4 space-y-5">
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { step: 1, label: '1. Név & Kr.' },
                    { step: 2, label: '2. Típus' },
                    { step: 3, label: '3. Pontok' },
                    { step: 4, label: '4. Gyakorlat' },
                    { step: 5, label: '5. Feltételek' }
                  ].map(item => (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setManualWizardStep(item.step)}
                      className={`py-2 px-1.5 rounded-xl text-[11px] font-extrabold truncate transition cursor-pointer ${
                        manualWizardStep === item.step
                          ? 'bg-amber-400 text-slate-950'
                          : `border ${cardSurface} ${mutedText}`
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* 1. LÉPÉS: Név és kreditszám */}
                {manualWizardStep === 1 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black">1. lépés — Tantárgy neve és kreditszáma</h3>
                    <div>
                      <label className="block text-xs font-bold mb-1">Tantárgy neve *</label>
                      <input
                        type="text"
                        required
                        value={editingSubject.name}
                        onChange={(e) => setEditingSubject(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="pl. Alkalmazásépítés"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${inputStyle}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Kreditszám *</label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        step="1"
                        required
                        value={editingSubject.credits}
                        onChange={(e) => handleSubjectCreditsChange(e.target.value)}
                        placeholder="pl. 3 vagy 6"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${inputStyle}`}
                      />
                      <p className={`text-[11px] mt-1 ${mutedText}`}>
                        Új tárgynál 3 kredit esetén automatikusan 6 gyakorlat, 6 kredit esetén 12 gyakorlat előkészítésre kerül (ha van gyakorlat).
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. LÉPÉS: Kötelező vagy szabadon választott / intenzív heti tárgy */}
                {manualWizardStep === 2 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black">2. lépés — Kötelező vagy szabadon választott / intenzív heti tárgy</h3>

                    <div>
                      <label className="block text-xs font-bold mb-2">Kreditbesorolás</label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setEditingSubject(prev => ({ ...prev, courseType: 'mandatory' }))}
                          className={`p-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                            (editingSubject.courseType || 'mandatory') === 'mandatory'
                              ? 'border-amber-400 bg-amber-400/15'
                              : cardSurface
                          }`}
                        >
                          Kötelező tárgy
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubject(prev => ({ ...prev, courseType: 'elective' }))}
                          className={`p-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                            editingSubject.courseType === 'elective'
                              ? 'border-amber-400 bg-amber-400/15'
                              : cardSurface
                          }`}
                        >
                          Szabadon választott
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-2">Kurzus jellege</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setEditingSubject(prev => ({
                            ...prev,
                            courseKind: 'regular',
                            megajanlottMin: prev.megajanlottMin === 59.5 ? 60 : prev.megajanlottMin,
                            alairasMin: prev.alairasMin === 0 ? 40 : prev.alairasMin
                          }))}
                          className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                            editingSubject.courseKind !== 'exam'
                              ? 'border-amber-400 bg-amber-400/15'
                              : cardSurface
                          }`}
                        >
                          <div className="text-xs font-extrabold">Hagyományos / Intenzív heti tárgy</div>
                          <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                            Félévközi számonkérésekkel, ZH-kkal vagy intenzív heti bontással.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingSubject(prev => ({
                            ...prev,
                            courseKind: 'exam',
                            megajanlottMin: 59.5,
                            alairasMin: 0,
                            megajanlottMinZH: 0,
                            totalClasses: 0,
                            minAttendanceAlairas: 0,
                            minAttendanceMegajanlott: 0
                          }))}
                          className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                            editingSubject.courseKind === 'exam'
                              ? 'border-amber-400 bg-amber-400/15'
                              : cardSurface
                          }`}
                        >
                          <div className="text-xs font-extrabold">Vizsgakurzus</div>
                          <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                            A jegy közvetlenül 100 pontos vizsgateljesítmény alapján alakul ki.
                          </p>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. LÉPÉS: Pontszámítás ki/be kapcsoló gomb */}
                {manualWizardStep === 3 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black">3. lépés — Pontszámítás be- és kikapcsolása</h3>
                    <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                      isOledMode ? 'bg-black border-slate-800' : darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div>
                        <div className="text-sm font-extrabold">
                          Pontszámítás: {!editingSubject.disablePointCalc ? 'BEKAPCSOLVA' : 'KIKAPCSOLVA (csak jegy)'}
                        </div>
                        <p className={`text-xs mt-0.5 ${mutedText}`}>
                          {!editingSubject.disablePointCalc
                            ? 'ZH-k, pluszpontok és gyűjtők pontjai alapján számolja a teljesítést.'
                            : 'Pontszámítás nélkül, közvetlenül megadott érdemjeggyel (1–5) működik.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingSubject(prev => ({ ...prev, disablePointCalc: !prev.disablePointCalc }))}
                        className={`px-4 py-2.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer ${
                          !editingSubject.disablePointCalc
                            ? 'bg-emerald-500 text-white'
                            : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {!editingSubject.disablePointCalc ? 'Pontszámítás: BE' : 'Pontszámítás: KI'}
                      </button>
                    </div>

                    {editingSubject.disablePointCalc && (
                      <div>
                        <label className="block text-xs font-bold mb-1">Érdemjegy (1–5, opcionális)</label>
                        <select
                          value={editingSubject.manualGrade || ''}
                          onChange={(e) => setEditingSubject(prev => ({ ...prev, manualGrade: e.target.value }))}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold ${inputStyle}`}
                        >
                          <option value="">Még nincs megadva</option>
                          <option value="5">5 – Jeles</option>
                          <option value="4">4 – Jó</option>
                          <option value="3">3 – Közepes</option>
                          <option value="2">2 – Elégséges</option>
                          <option value="1">1 – Elégtelen</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. LÉPÉS: Van-e gyakorlat a tárgyhoz */}
                {manualWizardStep === 4 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black">4. lépés — Van-e gyakorlat a tárgyhoz?</h3>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleHasPracticeChoiceChange('yes')}
                        className={`p-3.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                          hasPracticeChoice === 'yes' ? 'border-amber-400 bg-amber-400/15' : cardSurface
                        }`}
                      >
                        Igen, van gyakorlat
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHasPracticeChoiceChange('no')}
                        className={`p-3.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                          hasPracticeChoice === 'no' ? 'border-amber-400 bg-amber-400/15' : cardSurface
                        }`}
                      >
                        Nem, nincs gyakorlat
                      </button>
                    </div>

                    {hasPracticeChoice === 'yes' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold mb-1">Gyakorlatok száma (alkalom)</label>
                          <input
                            type="number"
                            min="0"
                            max="60"
                            value={editingSubject.totalClasses}
                            onChange={(e) => setEditingSubject(prev => ({ ...prev, totalClasses: e.target.value }))}
                            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle}`}
                          />
                        </div>
                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => setEditingSubject(prev => ({ ...prev, hasLectures: prev.hasLectures === false ? true : false }))}
                            className={`w-full px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                              editingSubject.hasLectures !== false ? 'border-sky-400 bg-sky-400/15' : cardSurface
                            }`}
                          >
                            Előadás jelenlét követése: {editingSubject.hasLectures !== false ? 'IGEN' : 'NEM'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. LÉPÉS: Tárgyteljesítési feltételek */}
                {manualWizardStep === 5 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-black">5. lépés — Tárgyteljesítési feltételek</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Aláíráshoz minimum összpont (alap: 40)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={editingSubject.alairasMin ?? 40}
                          onChange={(e) => setEditingSubject(prev => ({ ...prev, alairasMin: e.target.value }))}
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Aláíráshoz minimum gyakorlati jelenlét (alkalom)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={Number(editingSubject.totalClasses) || 100}
                          disabled={hasPracticeChoice === 'no'}
                          value={hasPracticeChoice === 'no' ? 0 : (editingSubject.minAttendanceAlairas ?? 0)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingSubject(prev => ({
                              ...prev,
                              minAttendanceAlairas: val,
                              minAttendanceAlairasPct: deriveAttendancePct(val, prev.totalClasses)
                            }));
                          }}
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle} disabled:opacity-50`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Megajánlott jegyhez minimum összpont (alap: 60)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={editingSubject.megajanlottMin ?? 60}
                          onChange={(e) => setEditingSubject(prev => ({ ...prev, megajanlottMin: e.target.value }))}
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Aláíráshoz / megajánlott jegyhez minimum ZH összpontszám
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={editingSubject.megajanlottMinZH ?? 0}
                          onChange={(e) => setEditingSubject(prev => ({ ...prev, megajanlottMinZH: e.target.value }))}
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle}`}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold mb-1">
                          Megajánlott jegyhez minimum gyakorlati jelenlét (alkalom)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={Number(editingSubject.totalClasses) || 100}
                          disabled={hasPracticeChoice === 'no'}
                          value={hasPracticeChoice === 'no' ? 0 : (editingSubject.minAttendanceMegajanlott ?? 0)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingSubject(prev => ({
                              ...prev,
                              minAttendanceMegajanlott: val,
                              minAttendanceMegajanlottPct: deriveAttendancePct(val, prev.totalClasses)
                            }));
                          }}
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputStyle} disabled:opacity-50`}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-700/30 flex items-center justify-between gap-2">
                  <div>
                    {manualWizardStep > 1 ? (
                      <button
                        type="button"
                        onClick={() => setManualWizardStep(s => Math.max(1, s - 1))}
                        className={`px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${cardSurface}`}
                      >
                        <ChevronLeft className="w-4 h-4" /> Előző lépés
                      </button>
                    ) : !isEditingExistingSubject ? (
                      <button
                        type="button"
                        onClick={() => setSubjectModalMode('choose')}
                        className={`px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${cardSurface}`}
                      >
                        <ArrowLeft className="w-4 h-4" /> Választó
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    {manualWizardStep < 5 && (
                      <button
                        type="button"
                        onClick={() => setManualWizardStep(s => Math.min(5, s + 1))}
                        className={`px-4 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${cardSurface}`}
                      >
                        Következő lépés <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {isEditingExistingSubject ? 'Beállítások mentése' : 'Tantárgy létrehozása'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {isSemesterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsSemesterModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-lg font-black">Új félév létrehozása</h3>
            <form onSubmit={handleAddSemester} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Évszám</label>
                <input
                  type="number"
                  min="2000"
                  max="2099"
                  value={newSemesterStartYear}
                  onChange={(e) => setNewSemesterStartYear(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Időszak</label>
                <select
                  value={newSemesterSeason}
                  onChange={(e) => setNewSemesterSeason(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                >
                  <option value="osz">Őszi félév (/1)</option>
                  <option value="tavasz">Tavaszi félév (/2)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsSemesterModalOpen(false)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Létrehozás
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {itemModal && activeSubject && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setItemModal(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">{itemModal.id ? 'Tétel szerkesztése' : 'Új számonkérés / tétel'}</h3>
            <form onSubmit={handleSaveItemModal} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Kategória</label>
                <select
                  value={itemModal.category || 'ZH'}
                  onChange={(e) => setItemModal(prev => ({ ...prev, category: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${inputStyle}`}
                >
                  <option value="ZH">ZH</option>
                  <option value="Pluszpont">Pluszpont</option>
                  <option value="Egyeb">Egyéb</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Megnevezés</label>
                <input
                  type="text"
                  value={itemModal.title || ''}
                  onChange={(e) => setItemModal(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="pl. 1. ZH (üresen hagyva automatikus)"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">Elért pont</label>
                  <input
                    type="number"
                    step="0.5"
                    value={itemModal.achieved ?? ''}
                    onChange={(e) => setItemModal(prev => ({ ...prev, achieved: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Max pont</label>
                  <input
                    type="number"
                    step="0.5"
                    value={itemModal.max ?? ''}
                    onChange={(e) => setItemModal(prev => ({ ...prev, max: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setItemModal(null)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bucketModal && activeSubject && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setBucketModal(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">Pontgyűjtő</h3>
            <form onSubmit={handleSaveBucketModal} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Gyűjtő neve</label>
                <input
                  type="text"
                  required
                  value={bucketModal.title || ''}
                  onChange={(e) => setBucketModal(prev => ({ ...prev, title: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Maximum pontszám (opcionális)</label>
                <input
                  type="number"
                  step="0.5"
                  value={bucketModal.maxPoints ?? ''}
                  onChange={(e) => setBucketModal(prev => ({ ...prev, maxPoints: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBucketModal(null)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isJokerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsJokerModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">Joker ZH</h3>
            <form onSubmit={handleSaveJokerZh} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Tantárgy</label>
                <select
                  value={jokerSubjectId}
                  onChange={(e) => {
                    const sId = e.target.value;
                    setJokerSubjectId(sId);
                    const sObj = semesterSubjects.find(x => x.id === sId);
                    const firstZh = (sObj?.assessments || []).find(a => a.category === 'ZH');
                    setJokerAssessmentId(firstZh?.id || '');
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${inputStyle}`}
                >
                  {semesterSubjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">ZH</label>
                <select
                  value={jokerAssessmentId}
                  onChange={(e) => setJokerAssessmentId(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${inputStyle}`}
                >
                  {((semesterSubjects.find(s => s.id === jokerSubjectId)?.assessments) || [])
                    .filter(a => a.category === 'ZH')
                    .map(zh => (
                      <option key={zh.id} value={zh.id}>{zh.title}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Új pontszám</label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={jokerNewScore}
                  onChange={(e) => setJokerNewScore(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsJokerModalOpen(false)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" disabled={isSavingJoker} className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDegreeCreditsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsDegreeCreditsModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">Képzési kreditek</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const mand = Math.max(0, parseInt(mandatoryCreditsInput, 10) || 0);
                const elec = Math.max(0, parseInt(electiveCreditsInput, 10) || 0);
                setDegreeMandatoryCredits(mand);
                setDegreeElectiveCredits(elec);
                localStorage.setItem('bge_degree_mandatory_credits', String(mand));
                localStorage.setItem('bge_degree_elective_credits', String(elec));
                if (user) {
                  await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), {
                    degreeMandatoryCredits: mand,
                    degreeElectiveCredits: elec
                  }, { merge: true });
                }
                setIsDegreeCreditsModalOpen(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold mb-1">Kötelező kreditek</label>
                <input
                  type="number"
                  min="0"
                  value={mandatoryCreditsInput}
                  onChange={(e) => setMandatoryCreditsInput(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Szabadon választott kreditek</label>
                <input
                  type="number"
                  min="0"
                  value={electiveCreditsInput}
                  onChange={(e) => setElectiveCreditsInput(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsDegreeCreditsModalOpen(false)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isThresholdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsThresholdModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">Átsorolási súlyozott átlagküszöb</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const parsed = parseFloat(String(thresholdInputText).replace(',', '.'));
                if (isNaN(parsed) || parsed < 1 || parsed > 5) return;
                const rounded = +parsed.toFixed(2);
                setReclassificationThreshold(rounded);
                localStorage.setItem('bge_reclassification_threshold', String(rounded));
                if (user) {
                  await setDoc(doc(db, 'users', user.uid, 'settings', 'preferences'), { reclassificationThreshold: rounded }, { merge: true });
                }
                setIsThresholdModalOpen(false);
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={thresholdInputText}
                onChange={(e) => setThresholdInputText(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-sm ${inputStyle}`}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsThresholdModalOpen(false)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isMajorSelectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsMajorSelectModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <h3 className="text-base font-black">Szak kiválasztása</h3>
            <form onSubmit={handleSaveUserMajor} className="space-y-3">
              <select
                value={majorDraftId}
                onChange={(e) => setMajorDraftId(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-bold ${inputStyle}`}
              >
                <option value="">Válassz szakot...</option>
                {BGE_MAJORS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsMajorSelectModalOpen(false)} className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}>
                  Mégse
                </button>
                <button type="submit" disabled={isSavingMajor || !majorDraftId} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
                  Mentés
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTutorialOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsTutorialOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-3xl border p-6 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-400">{TUTORIAL_SLIDES[tutorialStep]?.badge}</span>
              <button type="button" onClick={() => setIsTutorialOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <h3 className="text-base font-black">{TUTORIAL_SLIDES[tutorialStep]?.title}</h3>
            <p className={`text-xs ${mutedText}`}>{TUTORIAL_SLIDES[tutorialStep]?.description}</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs">
              {(TUTORIAL_SLIDES[tutorialStep]?.steps || []).map((st, idx) => <li key={idx}>{st}</li>)}
            </ul>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={tutorialStep === 0}
                onClick={() => setTutorialStep(s => Math.max(0, s - 1))}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${cardSurface}`}
              >
                Előző
              </button>
              {tutorialStep < TUTORIAL_SLIDES.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTutorialStep(s => Math.min(TUTORIAL_SLIDES.length - 1, s + 1))}
                  className="px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Következő
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsTutorialOpen(false)}
                  className="px-4 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  Kész
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isChangelogOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsChangelogOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-3xl border p-6 space-y-4 max-h-[85vh] overflow-y-auto ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Verziótörténet</h3>
              <button type="button" onClick={() => setIsChangelogOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {APP_RELEASES.map(rel => (
              <div key={rel.version} className="border-b border-slate-700/30 pb-3 space-y-1">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span className="text-amber-400">{rel.version}</span>
                  <span className={mutedText}>{rel.date} {rel.time || ''}</span>
                </div>
                <ul className="list-disc pl-5 text-xs space-y-1">
                  {rel.changes.map((c, idx) => <li key={idx}>{c}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {isStatsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsStatsModalOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">App statisztika</h3>
              <button type="button" onClick={() => setIsStatsModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {statsLoading ? (
              <p className={`text-xs ${mutedText}`}>Betöltés...</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-xl border border-slate-700/30">
                  <span className={`text-xs block ${mutedText}`}>Regisztráltak</span>
                  <strong className="text-xl font-black">{appUsersStats.totalUsers}</strong>
                </div>
                <div className="p-3 rounded-xl border border-slate-700/30">
                  <span className={`text-xs block ${mutedText}`}>Jelenleg aktív</span>
                  <strong className="text-xl font-black text-emerald-400">{appUsersStats.activeUsers}</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {isFeedbackOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setIsFeedbackOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Visszajelzés</h3>
              <button type="button" onClick={() => setIsFeedbackOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea
              rows={4}
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              placeholder="Írd meg az észrevételed..."
              className={`w-full p-3 rounded-xl border text-xs ${inputStyle}`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(CREATOR_EMAIL);
                  setFeedbackEmailCopied(true);
                  setTimeout(() => setFeedbackEmailCopied(false), 2000);
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardSurface}`}
              >
                {feedbackEmailCopied ? 'E-mail másolva!' : CREATOR_EMAIL}
              </button>
              <a
                href={`mailto:${CREATOR_EMAIL}?subject=${encodeURIComponent(`BGE Progress — ${feedbackCategory}`)}&body=${encodeURIComponent(feedbackMessage)}`}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold"
              >
                Küldés
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
