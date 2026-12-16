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

const recentNotifTags = new Map();
const DEDUP_CACHE_NAME = 'bge-notif-dedup-v2';
const DEDUP_TTL_MS = 2 * 60 * 1000;

function computeContentHash(title, body) {
  const raw = `${String(title || '').trim()}__${String(body || '').trim()}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function computeFallbackTag(title, body, messageId) {
  const h = computeContentHash(title, body);
  if (messageId) return `bge_msg_${String(messageId).trim()}_${h}`;
  return `bge_hash_${h}`;
}

async function claimNotificationTagOnce(dedupKey) {
  if (!dedupKey) return true;
  const now = Date.now();
  const prevMemTs = recentNotifTags.get(dedupKey);
  if (typeof prevMemTs === 'number' && now - prevMemTs < DEDUP_TTL_MS) {
    return false;
  }

  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(DEDUP_CACHE_NAME);
      const req = new Request(`https://bge-progress.local/__notif_dedup/${encodeURIComponent(dedupKey)}`);
      const existing = await cache.match(req);
      if (existing) {
        const txt = await existing.text();
        const ts = Number(txt) || 0;
        if (now - ts < DEDUP_TTL_MS) {
          recentNotifTags.set(dedupKey, ts);
          return false;
        }
      }
      await cache.put(req, new Response(String(now), {
        headers: { 'Content-Type': 'text/plain' }
      }));
    }
  } catch {
    // ignore cache errors
  }

  recentNotifTags.set(dedupKey, now);
  return true;
}

async function showUniqueBackgroundNotification(title, body, rawTag, targetUrl, messageId) {
  const cleanTitle = String(title || 'BGE Progress');
  const cleanBody = String(body || '');
  const tag = String(rawTag || '').trim() || computeFallbackTag(cleanTitle, cleanBody, messageId);
  const dedupKey = `${tag}__${computeContentHash(cleanTitle, cleanBody)}`;
  const url = String(targetUrl || '/');

  const canShow = await claimNotificationTagOnce(dedupKey);
  if (!canShow) {
    return;
  }

  const notificationOptions = {
    body: cleanBody,
    icon: '/icon-512.png',
    badge: '/icon-512.png',
    tag,
    renotify: true,
    requireInteraction: false,
    vibrate: [200, 100, 200],
    data: { url, tag }
  };

  try {
    return await self.registration.showNotification(cleanTitle, notificationOptions);
  } catch {
    recentNotifTags.delete(dedupKey);
  }
}

messaging.onBackgroundMessage((payload) => {
  const data = payload?.data || {};
  const notif = payload?.notification || {};

  const title = data.title || notif.title || 'BGE Progress';
  const body = data.body || notif.body || '';
  const tag = data.tag || payload?.fcmMessageId || payload?.messageId || '';
  const targetUrl = data.url || '/';

  return showUniqueBackgroundNotification(title, body, tag, targetUrl, payload?.fcmMessageId || payload?.messageId);
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let parsed = null;
  try {
    parsed = event.data.json();
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object') return;
  if (parsed.fcmMessageId || parsed.notification || parsed.data) return;

  const title = parsed.title || 'BGE Progress';
  const body = parsed.body || '';
  const tag = parsed.tag || '';
  const targetUrl = parsed.url || '/';

  event.waitUntil(
    showUniqueBackgroundNotification(title, body, tag, targetUrl, parsed.messageId)
  );
});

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
