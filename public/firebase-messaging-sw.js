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

// Háttérben vagy lezárt képernyőnél érkező push üzenetek kezelése
messaging.onBackgroundMessage((payload) => {
  const data = payload?.data || {};
  const notif = payload?.notification || {};

  const title = data.title || notif.title || 'BGE Progress';
  const body = data.body || notif.body || '';
  const tag = data.tag || `bge_bg_${Date.now()}`;
  const targetUrl = data.url || '/';

  const notificationOptions = {
    body,
    icon: '/logo.png',
    badge: '/logo.png',
    tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    data: { url: targetUrl, tag }
  };

  return self.registration.showNotification(title, notificationOptions);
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
