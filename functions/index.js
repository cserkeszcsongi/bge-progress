const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// Aktuális magyar (Europe/Budapest) dátum és perc-alapú időpont lekérdezése
function getBudapestTimeParts() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Budapest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const parts = formatter.formatToParts(now);
  const map = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });

  const dateIso = `${map.year}-${map.month}-${map.day}`;
  const hour = parseInt(map.hour, 10) % 24;
  const minute = parseInt(map.minute, 10);
  const minutesOfDay = hour * 60 + minute;

  return { dateIso, minutesOfDay };
}

// 1. Percenként futó ütemező: napi órák, ZH-k, vizsgák és időpont nélküli tételek kiküldése
exports.sendScheduledDailyReminders = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeZone: 'Europe/Budapest',
    region: 'europe-west1'
  },
  async () => {
    const { dateIso, minutesOfDay } = getBudapestTimeParts();

    // Lekérjük az összes aktív napi emlékeztető beállítást
    const remindersSnap = await db
      .collectionGroup('settings')
      .where('enabled', '==', true)
      .where('date', '==', dateIso)
      .get();

    if (remindersSnap.empty) return;

    const sendTasks = [];

    for (const docSnap of remindersSnap.docs) {
      if (docSnap.id !== 'dailyReminders') continue;
      const data = docSnap.data() || {};
      const uid = data.uid || docSnap.ref.parent.parent?.id;
      if (!uid) continue;

      const items = Array.isArray(data.items) ? data.items : [];
      const sentKeys = data.sentKeys || {};
      const newSentKeys = { ...sentKeys };
      let hasNewSent = false;

      // Csak azok a tételek, amelyek még nincsenek teljesítve és most esedékesek (max 2 perces csúszással)
      const dueUntimed = [];
      const dueTimed = [];

      items.forEach((item) => {
        if (!item || item.isCompleted) return;
        const triggerMin = Number(item.triggerMinutesOfDay);
        if (isNaN(triggerMin)) return;

        const isDueWindow = minutesOfDay >= triggerMin && minutesOfDay <= triggerMin + 2;
        if (!isDueWindow) return;

        if (!item.eventTime) {
          const untimedTag = `bge_untimed_${dateIso}_${data.untimedReminderTime || '08:00'}`;
          if (!sentKeys[untimedTag]) {
            dueUntimed.push(item);
          }
        } else {
          const timedTag = `bge_timed_${dateIso}_${item.key}_${data.timedLeadMinutes ?? 20}`;
          if (!sentKeys[timedTag]) {
            dueTimed.push({ item, tag: timedTag });
          }
        }
      });

      if (dueUntimed.length === 0 && dueTimed.length === 0) continue;

      // Felhasználó aktív FCM tokenjeinek lekérése
      const tokensSnap = await db
        .collection('fcmTokens')
        .where('uid', '==', uid)
        .where('enabled', '==', true)
        .get();

      const tokens = tokensSnap.docs
        .map((d) => d.data()?.token)
        .filter(Boolean);

      if (tokens.length === 0) continue;

      // A) Időpont nélküli napi teendők csoportosított értesítése
      if (dueUntimed.length > 0) {
        const untimedTag = `bge_untimed_${dateIso}_${data.untimedReminderTime || '08:00'}`;
        const summaryLines = dueUntimed
          .slice(0, 4)
          .map((it) => `${it.subjectName}: ${it.title} (${it.badgeLabel})`)
          .join(' • ');
        const extra = dueUntimed.length > 4 ? ` (+${dueUntimed.length - 4} további)` : '';

        sendTasks.push(
          sendMulticastWithCleanup(tokens, {
            tag: untimedTag,
            title: `📅 Ma esedékes teendők (${dueUntimed.length} db)`,
            body: `${summaryLines}${extra}`,
            url: '/'
          })
        );

        newSentKeys[untimedTag] = Date.now();
        hasNewSent = true;
      }

      // B) Időponttal rendelkező órák, ZH-k, vizsgák értesítése
      for (const { item, tag } of dueTimed) {
        const leadMins = Number(data.timedLeadMinutes) || 0;
        const whenText =
          leadMins > 0
            ? `${leadMins} perc múlva (${item.eventTime}-kor) kezdődik`
            : `Most (${item.eventTime}-kor) kezdődik`;

        sendTasks.push(
          sendMulticastWithCleanup(tokens, {
            tag,
            title: `⏰ ${item.badgeLabel}: ${item.subjectName}`,
            body: `${item.title} — ${whenText}!`,
            url: '/'
          })
        );

        newSentKeys[tag] = Date.now();
        hasNewSent = true;
      }

      if (hasNewSent) {
        sendTasks.push(
          docSnap.ref.set({ sentKeys: newSentKeys }, { merge: true })
        );
      }
    }

    await Promise.all(sendTasks);
  }
);

// 2. Új Faliújság bejegyzés azonnali kiküldése minden érintett felhasználónak
exports.onNewNoticeboardPost = onDocumentCreated(
  {
    document: 'appNoticeboard/{noticeId}',
    region: 'europe-west1'
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const notice = snap.data() || {};
    const noticeId = event.params.noticeId;
    const audience = notice.targetAudience || 'all';

    let tokensQuery = db.collection('fcmTokens').where('enabled', '==', true);
    if (audience === 'gazdinfo') {
      tokensQuery = tokensQuery.where('majorId', '==', 'gazdasaginformatikus');
    }

    const tokensSnap = await tokensQuery.get();
    if (tokensSnap.empty) return;

    const tokens = Array.from(
      new Set(tokensSnap.docs.map((d) => d.data()?.token).filter(Boolean))
    );
    if (tokens.length === 0) return;

    await sendMulticastWithCleanup(tokens, {
      tag: `bge_notice_${noticeId}`,
      title: `📢 Új faliújság: ${notice.title || 'Közérdekű információ'}`,
      body: String(notice.message || '').slice(0, 180),
      url: '/'
    });
  }
);

// Segédfüggvény: WebPush magas prioritással + érvénytelen/lejárt tokenek automatikus törlése
async function sendMulticastWithCleanup(tokens, payloadData) {
  const message = {
    tokens,
    data: {
      title: String(payloadData.title || 'BGE Progress'),
      body: String(payloadData.body || ''),
      tag: String(payloadData.tag || `bge_${Date.now()}`),
      url: String(payloadData.url || '/')
    },
    android: {
      priority: 'high'
    },
    webpush: {
      headers: {
        Urgency: 'high',
        TTL: '3600'
      }
    }
  };

  const response = await admin.messaging().sendEachForMulticast(message);

  // Érvénytelen/törölt böngésző tokenek kitakarítása az adatbázisból
  const invalidTokens = [];
  response.responses.forEach((resp, idx) => {
    if (!resp.success) {
      const code = resp.error?.code || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(tokens[idx]);
      }
    }
  });

  if (invalidTokens.length > 0) {
    const cleanupBatch = db.batch();
    for (const badToken of invalidTokens) {
      const qSnap = await db.collection('fcmTokens').where('token', '==', badToken).get();
      qSnap.forEach((doc) => cleanupBatch.delete(doc.ref));
    }
    await cleanupBatch.commit();
  }
}
