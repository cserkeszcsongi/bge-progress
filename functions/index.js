const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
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

  return { dateIso, minutesOfDay, nowMs: now.getTime() };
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

function parseTimeHHMMToMinutes(rawTime) {
  const str = String(rawTime || '').trim();
  const m = str.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  if (isNaN(hh) || isNaN(mm)) return null;
  return hh * 60 + mm;
}

function buildItemsSignature(items = []) {
  const parts = (items || [])
    .filter(Boolean)
    .map((it) => {
      const k = String(it.key || '');
      const t = String(it.eventTime || it.triggerTime || '');
      const trig = String(it.triggerMinutesOfDay ?? '');
      const comp = it.isCompleted ? '1' : '0';
      return `${k}@${t}#${trig}:${comp}`;
    })
    .sort();
  return parts.join('|');
}

function shortHash(str) {
  const s = String(str || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function toArraySafe(val) {
  if (Array.isArray(val)) return val;
  if (val && typeof val === 'object') return Object.values(val);
  return [];
}

function getCountdownNotifyFlags(cfg) {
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
}

function formatCountdownTargetHu(cfg) {
  if (!cfg) return '';
  const dateIso = normalizeDateToIso(cfg.targetDate);
  const isAllDay = Boolean(cfg.isAllDay === true || cfg.targetTime === '');
  const timeStr = isAllDay ? '' : String(cfg.targetTime || '').trim();
  if (dateIso) {
    return isAllDay
      ? `${dateIso.replace(/-/g, '.')}. (egész napos)`
      : `${dateIso.replace(/-/g, '.')}.${timeStr ? ` ${timeStr}` : ''}`;
  }
  if (typeof cfg.targetAtMs === 'number' && !isNaN(cfg.targetAtMs)) {
    const d = new Date(cfg.targetAtMs);
    const fmt = new Intl.DateTimeFormat('hu-HU', {
      timeZone: 'Europe/Budapest',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    return fmt.format(d);
  }
  return '';
}

function extractActiveCountdownsFromDoc(cData) {
  if (!cData || typeof cData !== 'object') return [];
  if (Array.isArray(cData.items)) {
    return cData.items.filter(
      (c) => c && c.active !== false && !c.acknowledgedByAdmin && typeof Number(c.targetAtMs) === 'number' && !isNaN(Number(c.targetAtMs))
    );
  }
  if (cData.active === true && !cData.acknowledgedByAdmin && typeof Number(cData.targetAtMs) === 'number' && !isNaN(Number(cData.targetAtMs))) {
    return [cData];
  }
  return [];
}

function buildDailyItemsForUser(subjects, prefs, todayIso) {
  const untimedReminderTime = prefs.untimedReminderTime || '08:00';
  const untimedMins = parseTimeHHMMToMinutes(untimedReminderTime) ?? 8 * 60;
  const leadMins = Math.max(0, Number(prefs.timedLeadMinutes ?? 20) || 0);
  const morningExamReminderTime = prefs.morningExamReminderTime || '06:00';
  const morningExamMins = parseTimeHHMMToMinutes(morningExamReminderTime) ?? 6 * 60;
  const jokerPendingBySem = prefs.jokerPendingBySem || {};

  const items = [];

  subjects.forEach((subj) => {
    if (!subj || subj.disablePointCalc) return;
    const isExamCourse = subj.courseKind === 'exam';
    const customBuckets = toArraySafe(subj.customBuckets);
    const bucketTitleMap = new Map(customBuckets.map((b) => [b.id, b.title]));

    const pendingJoker = Object.values(jokerPendingBySem).find(
      (p) => p && p.subjectId === subj.id && p.assessmentId
    );
    const pendingJokerDateIso = pendingJoker ? normalizeDateToIso(pendingJoker.date) : '';
    const pendingJokerActive = Boolean(
      pendingJoker && pendingJokerDateIso && pendingJokerDateIso <= todayIso
    );

    // 1. ZH-k, Vizsgák, Pluszpontok, Egyéb gyűjtők
    toArraySafe(subj.assessments).forEach((a, aIdx) => {
      if (!a) return;
      if (isExamCourse && (aIdx > 0 || a.isRewrittenExamAttempt)) return;
      if (pendingJokerActive && a.id === pendingJoker.assessmentId) return;

      const itemDateIso = normalizeDateToIso(a.date);
      if (!itemDateIso) return;

      const hasValue =
        a.achieved !== null &&
        a.achieved !== undefined &&
        a.achieved !== '' &&
        !isNaN(Number(a.achieved));

      const isAwaitingGrading = itemDateIso < todayIso && !hasValue;
      if (itemDateIso !== todayIso && !isAwaitingGrading) return;

      let badgeLabel = 'Egyéb';
      if (isExamCourse) badgeLabel = 'Vizsga';
      else if (a.category === 'ZH') badgeLabel = 'ZH';
      else if (a.category === 'Pluszpont') badgeLabel = 'Pluszpont';
      else if (a.bucketId && bucketTitleMap.has(a.bucketId)) {
        badgeLabel = bucketTitleMap.get(a.bucketId);
      }

      const eventTime = !isAwaitingGrading && a.time ? String(a.time).trim() : '';
      const startMins = eventTime ? parseTimeHHMMToMinutes(eventTime) : null;
      const triggerMinutesOfDay =
        startMins !== null ? Math.max(0, startMins - leadMins) : untimedMins;

      items.push({
        key: `assess_${subj.id}_${a.id}`,
        kind: 'assessment',
        category: a.category || '',
        eventDate: itemDateIso,
        subjectName: subj.name || 'Névtelen tárgy',
        title: a.title || (a.category === 'ZH' ? 'ZH' : 'Tétel'),
        badgeLabel,
        eventTime,
        triggerMinutesOfDay,
        isCompleted: hasValue,
        isAwaitingGrading
      });
    });

    // 2. Várakozó Joker ZH
    if (pendingJokerActive) {
      const pZh = toArraySafe(subj.assessments).find((a) => a && a.id === pendingJoker.assessmentId);
      if (pZh) {
        const isAwaiting = pendingJokerDateIso < todayIso;
        const eventTime =
          !isAwaiting && (pendingJoker.time || pZh.jokerTime)
            ? String(pendingJoker.time || pZh.jokerTime).trim()
            : '';
        const startMins = eventTime ? parseTimeHHMMToMinutes(eventTime) : null;
        const triggerMinutesOfDay =
          startMins !== null ? Math.max(0, startMins - leadMins) : untimedMins;

        items.push({
          key: `joker_${subj.id}_${pZh.id}`,
          kind: 'joker_zh',
          eventDate: pendingJokerDateIso,
          subjectName: subj.name || 'Névtelen tárgy',
          title: pZh.title || 'Joker ZH',
          badgeLabel: 'Joker ZH',
          eventTime,
          triggerMinutesOfDay,
          isCompleted: false,
          isAwaitingGrading: isAwaiting
        });
      }
    }

    // 3. Automatikus vizsga (sima kurzusnál)
    const autoExamDateIso = normalizeDateToIso(subj.autoExamDate);
    if (!isExamCourse && autoExamDateIso) {
      const hasAutoVal =
        subj.autoExamScore !== null &&
        subj.autoExamScore !== undefined &&
        subj.autoExamScore !== '' &&
        !isNaN(Number(subj.autoExamScore));
      const isAwaiting = autoExamDateIso < todayIso && !hasAutoVal;

      if (autoExamDateIso === todayIso || isAwaiting) {
        const eventTime =
          !isAwaiting && subj.autoExamTime ? String(subj.autoExamTime).trim() : '';
        const startMins = eventTime ? parseTimeHHMMToMinutes(eventTime) : null;
        const triggerMinutesOfDay =
          startMins !== null ? Math.max(0, startMins - leadMins) : untimedMins;

        items.push({
          key: `autoexam_${subj.id}`,
          kind: 'auto_exam',
          eventDate: autoExamDateIso,
          subjectName: subj.name || 'Névtelen tárgy',
          title: 'Vizsga',
          badgeLabel: 'Vizsga',
          eventTime,
          triggerMinutesOfDay,
          isCompleted: hasAutoVal,
          isAwaitingGrading: isAwaiting
        });
      }
    }

    // 4. Gyakorlatok és Előadások jelenléte
    if (!isExamCourse) {
      toArraySafe(subj.attendanceSessions).forEach((sess, idx) => {
        if (!sess || normalizeDateToIso(sess.date) !== todayIso) return;
        const isCompleted = sess.status === 'present' || sess.status === 'absent';
        const eventTime = sess.time ? String(sess.time).trim() : '';
        const startMins = eventTime ? parseTimeHHMMToMinutes(eventTime) : null;
        const triggerMinutesOfDay =
          startMins !== null ? Math.max(0, startMins - leadMins) : untimedMins;

        items.push({
          key: `prac_${subj.id}_${idx}`,
          kind: 'attendance_practice',
          eventDate: todayIso,
          subjectName: subj.name || 'Névtelen tárgy',
          title: `${sess.index || idx + 1}. gyakorlat`,
          badgeLabel: 'Gyakorlat',
          eventTime,
          triggerMinutesOfDay,
          isCompleted,
          isAwaitingGrading: false
        });
      });

      if (subj.hasLectures !== false) {
        toArraySafe(subj.lectureAttendanceSessions).forEach((sess, idx) => {
          if (!sess || normalizeDateToIso(sess.date) !== todayIso) return;
          const isCompleted = sess.status === 'present' || sess.status === 'absent';
          const eventTime = sess.time ? String(sess.time).trim() : '';
          const startMins = eventTime ? parseTimeHHMMToMinutes(eventTime) : null;
          const triggerMinutesOfDay =
            startMins !== null ? Math.max(0, startMins - leadMins) : untimedMins;

          items.push({
            key: `lec_${subj.id}_${idx}`,
            kind: 'attendance_lecture',
            eventDate: todayIso,
            subjectName: subj.name || 'Névtelen tárgy',
            title: `${sess.index || idx + 1}. előadás`,
            badgeLabel: 'Előadás',
            eventTime,
            triggerMinutesOfDay,
            isCompleted,
            isAwaitingGrading: false
          });
        });
      }
    }
  });

  // 5. Reggeli 06:00-s ZH / Vizsga / Joker ZH emlékeztető összefoglaló (bezárt appnál is!)
  const morningExamItems = items.filter((it) => {
    if (!it || it.isCompleted || it.isAwaitingGrading) return false;
    return (
      it.kind === 'joker_zh' ||
      it.kind === 'auto_exam' ||
      it.badgeLabel === 'Vizsga' ||
      (it.kind === 'assessment' && it.category === 'ZH')
    );
  });

  if (morningExamItems.length > 0) {
    let morningTitle = '';
    let morningBody = '';

    if (morningExamItems.length === 1) {
      const single = morningExamItems[0];
      const isJoker = single.kind === 'joker_zh';
      const isExam = single.kind === 'auto_exam' || single.badgeLabel === 'Vizsga';
      morningTitle = isJoker
        ? `👑 Ma esedékes Joker ZH: ${single.subjectName}`
        : isExam
        ? `🎓 Ma esedékes vizsga: ${single.subjectName}`
        : `📝 Ma esedékes ZH: ${single.subjectName}`;
      morningBody = `${single.title}${single.eventTime ? ` (${single.eventTime}-kor)` : ''} — ma írod, sok sikert!`;
    } else {
      const typeSet = [];
      if (morningExamItems.some((it) => it.kind === 'assessment' && it.category === 'ZH' && it.badgeLabel !== 'Vizsga')) {
        typeSet.push('ZH');
      }
      if (morningExamItems.some((it) => it.kind === 'auto_exam' || it.badgeLabel === 'Vizsga')) {
        typeSet.push('vizsga');
      }
      if (morningExamItems.some((it) => it.kind === 'joker_zh')) {
        typeSet.push('Joker ZH');
      }
      const typeLabelJoined = typeSet.length > 0 ? typeSet.join(' / ') : 'ZH / vizsga';
      const summaryParts = morningExamItems
        .slice(0, 4)
        .map((it) => `${it.subjectName}: ${it.title}${it.eventTime ? ` (${it.eventTime})` : ''}`)
        .join(' • ');
      const extraTxt = morningExamItems.length > 4 ? ` (+${morningExamItems.length - 4} további)` : '';
      morningTitle = `📝 Ma esedékes ${typeLabelJoined} (${morningExamItems.length} db)`;
      morningBody = `${summaryParts}${extraTxt}`;
    }

    items.unshift({
      key: `bge_morning_exam_zh_${todayIso}_${morningExamReminderTime}`,
      kind: 'morning_exam_zh',
      eventDate: todayIso,
      subjectName: morningExamItems.length === 1 ? morningExamItems[0].subjectName : 'Mai számonkérések',
      title: morningExamItems.map((it) => it.title).join(', '),
      badgeLabel: 'Reggeli ZH / Vizsga',
      eventTime: morningExamItems[0].eventTime || morningExamReminderTime,
      triggerMinutesOfDay: morningExamMins,
      isCompleted: false,
      isAwaitingGrading: false,
      notificationTitle: morningTitle,
      notificationBody: morningBody
    });
  }

  return items;
}

// 0. Naponta 00:05-kor futó építő: bezárt app esetén is legenerálja az aznapi összes értesítést
exports.buildDailyRemindersForAllUsers = onSchedule(
  {
    schedule: '5 0 * * *',
    timeZone: 'Europe/Budapest',
    region: 'europe-west1'
  },
  async () => {
    const { dateIso } = getBudapestTimeParts();

    const prefsSnap = await db
      .collectionGroup('settings')
      .where('notificationsEnabled', '==', true)
      .get();

    if (prefsSnap.empty) return;

    const tasks = prefsSnap.docs.map(async (prefDoc) => {
      if (prefDoc.id !== 'preferences') return;
      const uid = prefDoc.ref.parent.parent?.id;
      if (!uid) return;

      const prefs = prefDoc.data() || {};
      const subjectsSnap = await db.collection('users').doc(uid).collection('subjects').get();
      const subjects = subjectsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const items = buildDailyItemsForUser(subjects, prefs, dateIso);

      await db
        .collection('users')
        .doc(uid)
        .collection('settings')
        .doc('dailyReminders')
        .set(
          {
            uid,
            enabled: true,
            date: dateIso,
            untimedReminderTime: prefs.untimedReminderTime || '08:00',
            timedLeadMinutes: Number(prefs.timedLeadMinutes ?? 20) || 0,
            morningExamReminderTime: prefs.morningExamReminderTime || '06:00',
            items,
            sentKeys: {},
            updatedAtMs: Date.now()
          },
          { merge: false }
        );
    });

    await Promise.all(tasks);
  }
);

// 1. Percenként futó ütemező: napi teendők + külön „Eredményre vár” + lejáró visszaszámlálók kiküldése
exports.sendScheduledDailyReminders = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeZone: 'Europe/Budapest',
    region: 'europe-west1'
  },
  async () => {
    const { dateIso, minutesOfDay, nowMs } = getBudapestTimeParts();
    const sendTasks = [];

    // --- A0) Biztonsági napi pótlás: ha valakinek aktív FCM tokenje van, de még nincs mai dailyReminders doksija ---
    try {
      const activeTokensSnap = await db.collection('fcmTokens').where('enabled', '==', true).get();
      const activeUids = Array.from(new Set(activeTokensSnap.docs.map((d) => d.data()?.uid).filter(Boolean)));
      await Promise.all(
        activeUids.map(async (uid) => {
          const dailyRef = db.collection('users').doc(uid).collection('settings').doc('dailyReminders');
          const dailySnap = await dailyRef.get();
          if (dailySnap.exists && dailySnap.data()?.date === dateIso) return;
          const prefSnap = await db.collection('users').doc(uid).collection('settings').doc('preferences').get();
          const prefs = prefSnap.exists ? (prefSnap.data() || {}) : {};
          if (prefs.notificationsEnabled === false) return;
          const subjectsSnap = await db.collection('users').doc(uid).collection('subjects').get();
          const subjects = subjectsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const rebuiltItems = buildDailyItemsForUser(subjects, prefs, dateIso);
          await dailyRef.set(
            {
              uid,
              enabled: true,
              date: dateIso,
              untimedReminderTime: prefs.untimedReminderTime || '08:00',
              timedLeadMinutes: Number(prefs.timedLeadMinutes ?? 20) || 0,
              morningExamReminderTime: prefs.morningExamReminderTime || '06:00',
              items: rebuiltItems,
              sentKeys: {},
              updatedAtMs: nowMs
            },
            { merge: false }
          );
        })
      );
    } catch (rebuildErr) {
      console.warn('Napi emlékeztető biztonsági pótlás hiba:', rebuildErr?.message || rebuildErr);
    }

    // --- A) Napi órák, ZH-k, vizsgák, pluszpontok és külön az eredményre váró tételek ---
    const remindersSnap = await db
      .collectionGroup('settings')
      .where('enabled', '==', true)
      .where('date', '==', dateIso)
      .get();

    for (const docSnap of remindersSnap.docs) {
      if (docSnap.id !== 'dailyReminders') continue;
      const data = docSnap.data() || {};
      const uid = data.uid || docSnap.ref.parent.parent?.id;
      if (!uid) continue;

      const items = Array.isArray(data.items) ? data.items : [];
      const sentKeys = data.sentKeys || {};
      const newSentKeys = { ...sentKeys };
      let hasNewSent = false;

      const untimedTimeKey = data.untimedReminderTime || '08:00';
      const untimedTargetMins = parseTimeHHMMToMinutes(untimedTimeKey) ?? 8 * 60;
      const leadMins = Math.max(0, Number(data.timedLeadMinutes ?? 20) || 0);
      const morningTimeKey = data.morningExamReminderTime || '06:00';
      const morningTargetMins = parseTimeHHMMToMinutes(morningTimeKey) ?? 6 * 60;

      const activeItems = items.filter((item) => {
        if (!item || item.isCompleted) return false;
        const keyStr = String(item.key || '');
        return !keyStr.startsWith('bge_countdown_');
      });

      const morningAllItems = activeItems.filter((item) => {
        const keyStr = String(item.key || '');
        return keyStr.startsWith('bge_morning_exam_zh_') || item.kind === 'morning_exam_zh';
      });
      const awaitingAllItems = activeItems.filter((item) => {
        const keyStr = String(item.key || '');
        return Boolean(
          item.isAwaitingGrading ||
            item.statusLabel === 'Eredményre vár' ||
            keyStr.startsWith('bge_awaiting_grading_')
        );
      });
      const untimedAllItems = activeItems.filter((item) => {
        const keyStr = String(item.key || '');
        const isMorningZh = keyStr.startsWith('bge_morning_exam_zh_') || item.kind === 'morning_exam_zh';
        const isAwaiting = Boolean(
          item.isAwaitingGrading ||
            item.statusLabel === 'Eredményre vár' ||
            keyStr.startsWith('bge_awaiting_grading_')
        );
        return !isMorningZh && !isAwaiting && !String(item.eventTime || '').trim();
      });

      const untimedSigHash = shortHash(`${untimedTimeKey}|${buildItemsSignature(untimedAllItems)}`);
      const awaitingSigHash = shortHash(`${untimedTimeKey}|${buildItemsSignature(awaitingAllItems)}`);
      const morningSigHash = shortHash(`${morningTimeKey}|${buildItemsSignature(morningAllItems)}`);

      const untimedTag = `bge_untimed_${dateIso}_${untimedTimeKey}_${untimedSigHash}`;
      const awaitingTag = `bge_awaiting_grading_${dateIso}_${untimedTimeKey}_${awaitingSigHash}`;
      const morningTag = `bge_morning_exam_zh_${dateIso}_${morningTimeKey}_${morningSigHash}`;

      const dueUntimed = [];
      const dueAwaiting = [];
      const dueTimed = [];

      activeItems.forEach((item) => {
        const keyStr = String(item.key || '');
        const isMorningZh = keyStr.startsWith('bge_morning_exam_zh_') || item.kind === 'morning_exam_zh';
        const isAwaiting = Boolean(
          item.isAwaitingGrading ||
            item.statusLabel === 'Eredményre vár' ||
            keyStr.startsWith('bge_awaiting_grading_')
        );

        let triggerMin = Number(item.triggerMinutesOfDay);
        if (isAwaiting) {
          triggerMin = untimedTargetMins;
        } else if (isMorningZh) {
          triggerMin = morningTargetMins;
        } else if (!item.eventTime) {
          triggerMin = untimedTargetMins;
        } else {
          const evStartMins = parseTimeHHMMToMinutes(item.eventTime);
          if (evStartMins !== null) {
            triggerMin = Math.max(0, evStartMins - leadMins);
          }
        }

        if (isNaN(triggerMin)) return;

        const isDueWindow = minutesOfDay >= triggerMin && minutesOfDay <= triggerMin + 15;
        if (!isDueWindow) return;

        if (isAwaiting) {
          if (!sentKeys[awaitingTag] && !dueAwaiting.some((x) => x.key === item.key)) {
            dueAwaiting.push(item);
          }
          return;
        }

        if (isMorningZh) {
          if (!sentKeys[morningTag] && !dueTimed.some((x) => x.tag === morningTag)) {
            dueTimed.push({ item, tag: morningTag });
          }
          return;
        }

        if (!item.eventTime) {
          if (!sentKeys[untimedTag] && !dueUntimed.some((x) => x.key === item.key)) {
            dueUntimed.push(item);
          }
        } else {
          const timeKeyPart = String(item.eventTime || '').trim();
          const baseKeyPart = String(item.key || '').replace(/__\d{1,2}:\d{2}$/, '');
          const timedTag = `bge_timed_${dateIso}_${baseKeyPart}_${timeKeyPart}_lead${leadMins}_trig${triggerMin}`;
          if (!sentKeys[timedTag] && !dueTimed.some((x) => x.tag === timedTag)) {
            dueTimed.push({ item, tag: timedTag });
          }
        }
      });

      if (dueUntimed.length === 0 && dueAwaiting.length === 0 && dueTimed.length === 0) continue;

      const tokensSnap = await db
        .collection('fcmTokens')
        .where('uid', '==', uid)
        .where('enabled', '==', true)
        .get();

      const tokens = tokensSnap.docs.map((d) => d.data()?.token).filter(Boolean);
      if (tokens.length === 0) continue;

      // 1) Szigorúan a MAI időpont nélküli teendők ("Ma esedékes")
      if (dueUntimed.length > 0) {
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

        newSentKeys[untimedTag] = nowMs;
        hasNewSent = true;
      }

      // 2) Különálló értesítés az eredményre váró tételekről ("Eredményre vár" címmel)
      if (dueAwaiting.length > 0) {
        const prebuiltAwaiting = dueAwaiting.find(
          (it) => String(it.key || '').startsWith('bge_awaiting_grading_') && it.notificationBody
        );

        let awaitingBody = '';
        if (prebuiltAwaiting) {
          awaitingBody = prebuiltAwaiting.notificationBody;
        } else if (dueAwaiting.length === 1) {
          const single = dueAwaiting[0];
          const dateStrHu = single.eventDate
            ? `${String(single.eventDate).replace(/-/g, '.')}.`
            : '';
          awaitingBody = `${single.subjectName}: ${single.title}${dateStrHu ? ` (${dateStrHu})` : ''} — még nem rögzítetted az eredményt!`;
        } else {
          const lines = dueAwaiting
            .slice(0, 4)
            .map((it) => {
              const dateStrHu = it.eventDate ? `${String(it.eventDate).replace(/-/g, '.')}.` : '';
              return `${it.subjectName}: ${it.title}${dateStrHu ? ` (${dateStrHu})` : ''}`;
            })
            .join(' • ');
          const extra = dueAwaiting.length > 4 ? ` (+${dueAwaiting.length - 4} további)` : '';
          awaitingBody = `${lines}${extra}`;
        }

        sendTasks.push(
          sendMulticastWithCleanup(tokens, {
            tag: awaitingTag,
            title: 'Eredményre vár',
            body: awaitingBody,
            url: '/'
          })
        );

        newSentKeys[awaitingTag] = nowMs;
        hasNewSent = true;
      }

      // 3) Időponthoz kötött mai tételek (órák, ZH-k, vizsgák, reggeli 06:00 összefoglaló)
      for (const { item, tag } of dueTimed) {
        const leadMins = Number(data.timedLeadMinutes) || 0;
        const whenText =
          leadMins > 0
            ? `${leadMins} perc múlva (${item.eventTime}-kor) kezdődik`
            : `Most (${item.eventTime}-kor) kezdődik`;

        const isPrebuiltSummary =
          String(item.key || '').startsWith('bge_morning_exam_zh_') ||
          String(item.key || '').startsWith('bge_countdown_');

        const title =
          isPrebuiltSummary && item.notificationTitle
            ? item.notificationTitle
            : `⏰ ${item.badgeLabel}: ${item.subjectName}`;
        const body =
          isPrebuiltSummary && item.notificationBody
            ? item.notificationBody
            : `${item.title} — ${whenText}!`;

        sendTasks.push(
          sendMulticastWithCleanup(tokens, {
            tag,
            title,
            body,
            url: '/'
          })
        );

        newSentKeys[tag] = nowMs;
        hasNewSent = true;
      }

      if (hasNewSent) {
        sendTasks.push(docSnap.ref.set({ sentKeys: newSentKeys }, { merge: true }));
      }
    }

    // --- B) Admin visszaszámlálók mérföldkő-értesítései (1 nap, 1 óra, 15 perc, 0 perc) bezárt appnál is ---
    const countdownRef = db.collection('appConfig').doc('countdown');
    const countdownSnap = await countdownRef.get();
    if (countdownSnap.exists) {
      const cData = countdownSnap.data() || {};
      const sentCountdowns = cData.sentCountdownIds || {};
      const sentMilestones = cData.sentCountdownMilestones || {};
      const newSentMilestones = { ...sentMilestones };
      let hasNewMilestoneSent = false;

      const ONE_DAY_MS = 24 * 60 * 60 * 1000;
      const ONE_HOUR_MS = 60 * 60 * 1000;
      const FIFTEEN_MIN_MS = 15 * 60 * 1000;
      const DUE_WINDOW_MS = 15 * 60 * 1000;

      const list = extractActiveCountdownsFromDoc(cData);

      for (const item of list) {
        const targetMs = Number(item.targetAtMs);
        const startedMs = Number(item.startedAtMs) || targetMs;
        if (isNaN(targetMs)) continue;

        const nf = getCountdownNotifyFlags(item);
        if (!nf.hasAny) continue;

        const cId = String(item.id || targetMs);
        const title = item.title || 'Visszaszámláló';
        const targetLabel = formatCountdownTargetHu(item);
        const isDurationMode = item.mode === 'duration';
        const totalDurationMs = Math.max(0, targetMs - startedMs);
        const audience = item.targetAudience || item.audience || 'all';

        const milestones = [];
        if (nf.before1d && totalDurationMs >= ONE_DAY_MS - 60000) {
          milestones.push({
            tag: `bge_countdown_1d_${cId}`,
            atMs: targetMs - ONE_DAY_MS,
            notifTitle: `⏳ 1 nap múlva ${isDurationMode ? 'véget ér' : 'lejár'}: ${title}`,
            notifBody: `Kevesebb mint 24 óra van hátra (${targetLabel}).`
          });
        }
        if (nf.before1h && totalDurationMs >= ONE_HOUR_MS - 60000) {
          milestones.push({
            tag: `bge_countdown_1h_${cId}`,
            atMs: targetMs - ONE_HOUR_MS,
            notifTitle: `⏰ 1 óra múlva ${isDurationMode ? 'véget ér' : 'lejár'}: ${title}`,
            notifBody: `Kevesebb mint 1 óra van hátra (${targetLabel}).`
          });
        }
        if (nf.before15m && totalDurationMs >= FIFTEEN_MIN_MS - 60000) {
          milestones.push({
            tag: `bge_countdown_15m_${cId}`,
            atMs: targetMs - FIFTEEN_MIN_MS,
            notifTitle: `🔔 15 perc múlva: ${title}`,
            notifBody: `Mindjárt itt az idő! ${isDurationMode ? 'Vége' : 'Lejárat'}: ${targetLabel}.`
          });
        }
        if (nf.atEvent) {
          milestones.push({
            tag: `bge_countdown_0m_${cId}`,
            atMs: targetMs,
            notifTitle: isDurationMode ? `🏁 Véget ért: ${title}` : `🚨 Elérkezett az idő: ${title}`,
            notifBody: isDurationMode
              ? `Az időszak véget ért (${targetLabel})!`
              : `A visszaszámláló lejárt (${targetLabel})!`
          });
        }

        for (const ms of milestones) {
          if (sentMilestones[ms.tag]) continue;
          if (ms.tag === `bge_countdown_0m_${cId}` && sentCountdowns[cId]) continue;

          if (nowMs >= ms.atMs && nowMs <= ms.atMs + DUE_WINDOW_MS) {
            const tokens = await getTokensForAudience(audience);
            if (tokens.length > 0) {
              sendTasks.push(
                sendMulticastWithCleanup(tokens, {
                  tag: ms.tag,
                  title: ms.notifTitle,
                  body: ms.notifBody,
                  url: '/'
                })
              );
            }
            newSentMilestones[ms.tag] = nowMs;
            hasNewMilestoneSent = true;
          }
        }
      }

      if (hasNewMilestoneSent) {
        sendTasks.push(
          countdownRef.set({ sentCountdownMilestones: newSentMilestones }, { merge: true })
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

    const tokens = await getTokensForAudience(audience);
    if (tokens.length === 0) return;

    await sendMulticastWithCleanup(tokens, {
      tag: `bge_notice_${noticeId}`,
      title: `📢 Új faliújság: ${notice.title || 'Közérdekű információ'}`,
      body: String(notice.message || '').slice(0, 180),
      url: '/'
    });
  }
);

// 3. Új alkalmazásverzió (appReleases) azonnali kiküldése
exports.onNewAppRelease = onDocumentCreated(
  {
    document: 'appReleases/{releaseId}',
    region: 'europe-west1'
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const release = snap.data() || {};
    const releaseId = event.params.releaseId;
    const tokens = await getTokensForAudience('all');
    if (tokens.length === 0) return;

    const firstChange = Array.isArray(release.changes) && release.changes[0]
      ? String(release.changes[0])
      : 'Új frissítés érhető el a BGE Progress alkalmazásban!';

    await sendMulticastWithCleanup(tokens, {
      tag: `bge_release_${releaseId}`,
      title: `✨ Új verzió: BGE Progress ${release.version || ''}`.trim(),
      body: firstChange.slice(0, 180),
      url: '/'
    });
  }
);

// 4. Új admin visszaszámláló létrehozásakor azonnali push értesítés az érintett hallgatóknak (ha az értesítés be van kapcsolva)
exports.onCountdownConfigWritten = onDocumentWritten(
  {
    document: 'appConfig/countdown',
    region: 'europe-west1'
  },
  async (event) => {
    const afterSnap = event.data?.after;
    if (!afterSnap || !afterSnap.exists) return;

    const beforeData = event.data?.before?.exists ? (event.data.before.data() || {}) : {};
    const afterData = afterSnap.data() || {};

    const beforeIds = new Set(
      extractActiveCountdownsFromDoc(beforeData).map((c) => String(c.id || c.targetAtMs))
    );
    const afterList = extractActiveCountdownsFromDoc(afterData);
    const sentCreatedIds = afterData.sentCreatedIds || {};
    const newSentCreatedIds = { ...sentCreatedIds };
    let hasNewCreated = false;

    const nowMs = Date.now();
    const sendTasks = [];

    for (const item of afterList) {
      const cId = String(item.id || item.targetAtMs);
      if (beforeIds.has(cId) || sentCreatedIds[cId]) continue;
      // Ha az onSchedule már elküldte bármelyik mérföldkövet (pl. 0m/15m/1h/1d), ne küldjük ki „Új visszaszámláló”-ként utólag
      const alreadySentMilestone = Object.keys(afterData.sentCountdownMilestones || {}).some(
        (k) => k.endsWith(`_${cId}`)
      );
      if (alreadySentMilestone) {
        newSentCreatedIds[cId] = nowMs;
        hasNewCreated = true;
        continue;
      }

      // Csak akkor küldjük ki, ha a visszaszámlálónál nincs teljesen kikapcsolva az értesítés
      const nf = getCountdownNotifyFlags(item);
      if (!nf.hasAny) {
        newSentCreatedIds[cId] = nowMs;
        hasNewCreated = true;
        continue;
      }

      const audience = item.targetAudience || item.audience || 'all';
      const tokens = await getTokensForAudience(audience);
      if (tokens.length > 0) {
        const targetLabel = formatCountdownTargetHu(item);
        const isDurationMode = item.mode === 'duration';
        sendTasks.push(
          sendMulticastWithCleanup(tokens, {
            tag: `bge_countdown_created_${cId}`,
            title: `⏳ Új visszaszámláló: ${item.title || 'Fontos határidő'}`,
            body: `${isDurationMode ? 'Vége' : 'Lejárat'}: ${targetLabel}`,
            url: '/'
          })
        );
      }

      newSentCreatedIds[cId] = nowMs;
      hasNewCreated = true;
    }

    if (hasNewCreated) {
      sendTasks.push(
        afterSnap.ref.set({ sentCreatedIds: newSentCreatedIds }, { merge: true })
      );
    }

    await Promise.all(sendTasks);
  }
);

// 5. Új vagy aktivált kérdőív (appSurveys) azonnali push értesítés kiküldése minden felhasználónak (bezárt és nyitott appnál is)
exports.onSurveyPublished = onDocumentWritten(
  {
    document: 'appSurveys/{surveyId}',
    region: 'europe-west1'
  },
  async (event) => {
    const afterSnap = event.data?.after;
    if (!afterSnap || !afterSnap.exists) return;

    const beforeData = event.data?.before?.exists ? (event.data.before.data() || {}) : {};
    const afterData = afterSnap.data() || {};
    const surveyId = event.params.surveyId;

    // Csak akkor küldünk értesítést, ha a kérdőív most lett aktív (újként vagy aktiválással), és még nem ment ki rá push
    const becameActive = afterData.active === true && beforeData.active !== true;
    if (!becameActive || afterData.pushSentAtMs) return;

    const tokens = await getTokensForAudience('all');
    const nowMs = Date.now();

    const tasks = [
      afterSnap.ref.set({ pushSentAtMs: nowMs }, { merge: true })
    ];

    if (tokens.length > 0) {
      const titleText = afterData.title ? `📋 Új kérdőív: ${afterData.title}` : '📋 Új kérdőív érkezett!';
      const bodyText = String(
        afterData.description ||
        'Osztályozd a BGE Progress alkalmazást 1–5 skálán és írd meg a véleményed!'
      ).slice(0, 180);

      tasks.push(
        sendMulticastWithCleanup(tokens, {
          tag: `bge_survey_${surveyId}`,
          title: titleText,
          body: bodyText,
          url: '/'
        })
      );
    }

    await Promise.all(tasks);
  }
);

// Segédfüggvény: aktív tokenek lekérése célközönség ('all' | 'gazdinfo') alapján
async function getTokensForAudience(audience = 'all') {
  let tokensQuery = db.collection('fcmTokens').where('enabled', '==', true);
  if (audience === 'gazdinfo') {
    tokensQuery = tokensQuery.where('majorId', '==', 'gazdasaginformatikus');
  }
  const tokensSnap = await tokensQuery.get();
  if (tokensSnap.empty) return [];
  return Array.from(
    new Set(tokensSnap.docs.map((d) => d.data()?.token).filter(Boolean))
  );
}

// Segédfüggvény: WebPush + Android + APNs (iOS) natív notification + data magas prioritással,
// hogy bezárt / memóriából kilőtt app mellett is garantáltan megérkezzen minden értesítés,
// 500-as chunkolással és érvénytelen/lejárt tokenek automatikus törlésével.
async function sendMulticastWithCleanup(tokens, payloadData) {
  const uniqueTokens = Array.from(new Set((tokens || []).filter(Boolean)));
  if (uniqueTokens.length === 0) return;

  const notifTitle = String(payloadData.title || 'BGE Progress');
  const notifBody = String(payloadData.body || '');
  const notifTag = String(payloadData.tag || `bge_${Date.now()}`);
  const notifUrl = String(payloadData.url || '/');

  const CHUNK_SIZE = 500;
  const invalidTokens = [];

  for (let i = 0; i < uniqueTokens.length; i += CHUNK_SIZE) {
    const chunk = uniqueTokens.slice(i, i + CHUNK_SIZE);
    const message = {
      tokens: chunk,
      data: {
        title: notifTitle,
        body: notifBody,
        tag: notifTag,
        url: notifUrl
      },
      android: {
        priority: 'high',
        ttl: 3600 * 1000,
        notification: {
          title: notifTitle,
          body: notifBody,
          tag: notifTag,
          sound: 'default',
          defaultSound: true,
          clickAction: notifUrl
        }
      },
      apns: {
        headers: {
          'apns-priority': '10',
          'apns-push-type': 'alert'
        },
        payload: {
          aps: {
            alert: {
              title: notifTitle,
              body: notifBody
            },
            sound: 'default',
            'content-available': 1
          }
        }
      },
      webpush: {
        headers: {
          Urgency: 'high',
          TTL: '3600'
        },
        notification: {
          title: notifTitle,
          body: notifBody,
          icon: 'https://bge-progress.web.app/icon-512.png',
          badge: 'https://bge-progress.web.app/icon-512.png',
          tag: notifTag,
          renotify: true,
          requireInteraction: false,
          data: {
            url: notifUrl,
            tag: notifTag
          }
        },
        fcmOptions: {
          link: notifUrl.startsWith('http') ? notifUrl : `https://bge-progress.web.app${notifUrl.startsWith('/') ? notifUrl : `/${notifUrl}`}`
        }
      }
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const code = resp.error?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(chunk[idx]);
        }
      }
    });
  }

  if (invalidTokens.length > 0) {
    const cleanupBatch = db.batch();
    for (const badToken of invalidTokens) {
      const qSnap = await db.collection('fcmTokens').where('token', '==', badToken).get();
      qSnap.forEach((doc) => cleanupBatch.delete(doc.ref));
    }
    await cleanupBatch.commit();
  }
}
