/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyBZDyo1uyVP2S9BZFu8t12roH3iPdU-TZY",
  authDomain: "bge-progress.firebaseapp.com",
  projectId: "bge-progress",
  storageBucket: "bge-progress.firebasestorage.app",
  messagingSenderId: "29876816244",
  appId: "1:29876816244:web:827e8bf74e8bb977830421",
  measurementId: "G-6P9FMZ4KR9"
});

const messaging = firebase.messaging();

// Emlékezetbeli + Cache Storage alapú deduplikálás a Service Workerben is,
// hogy ugyanaz a push üzenet/tag bezárt vagy kilőtt app mellett se jelenjen meg többször.
const recentNotifTags = new Set();
const DEDUP_CACHE_NAME = 'bge-notif-dedup-v1';
const DEDUP_TTL_MS = 12 * 60 * 60 * 1000;

function computeFallbackTag(title, body, messageId) {
  if (messageId) return `bge_msg_${String(messageId).trim()}`;
  const raw = `${String(title || '').trim()}__${String(body || '').trim()}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `bge_hash_${(hash >>> 0).toString(36)}`;
}

async function claimNotificationTagOnce(tag) {
  if (!tag) return true;
  if (recentNotifTags.has(tag)) {
    return false;
  }
  recentNotifTags.add(tag);

  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(DEDUP_CACHE_NAME);
      const req = new Request(`https://bge-progress.local/__notif_dedup/${encodeURIComponent(tag)}`);
      const existing = await cache.match(req);
      if (existing) {
        const txt = await existing.text();
        const ts = Number(txt) || 0;
        if (Date.now() - ts < DEDUP_TTL_MS) {
          return false;
        }
      }
      await cache.put(req, new Response(String(Date.now()), {
        headers: { 'Content-Type': 'text/plain' }
      }));
    }
  } catch {
    // ignore cache errors; in-memory Set still guards
  }

  return true;
}

async function showUniqueBackgroundNotification(title, body, rawTag, targetUrl, messageId) {
  const cleanTitle = String(title || 'BGE Progress');
  const cleanBody = String(body || '');
  const tag = String(rawTag || '').trim() || computeFallbackTag(cleanTitle, cleanBody, messageId);
  const url = String(targetUrl || '/');

  // 1) Ellenőrizzük, hogy fut-e már aktív értesítés ugyanazzal a tag-gel
  if (typeof self.registration?.getNotifications === 'function') {
    const active = await self.registration.getNotifications({ tag }).catch(() => []);
    if (Array.isArray(active) && active.length > 0) {
      return;
    }
  }

  // 2) Atomi egyszeri igénylés (memória + Cache Storage)
  const canShow = await claimNotificationTagOnce(tag);
  if (!canShow) {
    return;
  }

  const notificationOptions = {
    body: cleanBody,
    icon: '/icon-512.png',
    badge: '/icon-512.png',
    tag,
    renotify: false,
    requireInteraction: false,
    vibrate: [200, 100, 200],
    data: { url, tag }
  };

  return self.registration.showNotification(cleanTitle, notificationOptions);
}

// Háttérben vagy lezárt képernyőnél érkező FCM push üzenetek kezelése
messaging.onBackgroundMessage((payload) => {
  const data = payload?.data || {};
  const notif = payload?.notification || {};

  const title = data.title || notif.title || 'BGE Progress';
  const body = data.body || notif.body || '';
  const tag = data.tag || payload?.fcmMessageId || payload?.messageId || '';
  const targetUrl = data.url || '/';

  return showUniqueBackgroundNotification(title, body, tag, targetUrl, payload?.fcmMessageId || payload?.messageId);
});

// Nyers WebPush események (pl. iOS Safari / APNs / WebPush), ha az FCM SDK nem előzte meg
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let parsed = null;
  try {
    parsed = event.data.json();
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object') return;
  // Ha az FCM saját payloadja (fcmMessageId vagy notification/data), az onBackgroundMessage kezeli
  if (parsed.fcmMessageId || parsed.notification || parsed.data) return;

  const title = parsed.title || 'BGE Progress';
  const body = parsed.body || '';
  const tag = parsed.tag || '';
  const targetUrl = parsed.url || '/';

  event.waitUntil(
    showUniqueBackgroundNotification(title, body, tag, targetUrl, parsed.messageId)
  );
});

// Értesítésre koppintáskor megnyitja vagy fókuszba hozza a BGE Progress ablakát
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
