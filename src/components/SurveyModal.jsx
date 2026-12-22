import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  BarChart3,
  MessageSquare,
  Sparkles,
  Power,
  Send,
  ArrowLeft,
  Star
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { AnimatedPresence } from './AnimatedPresence';

const SCALE_VALUES = [1, 2, 3, 4, 5];

const DEFAULT_STARTER_QUESTIONS = [
  'Mennyire találod hasznosnak a BGE Progress alkalmazást a féléved követéséhez?',
  'Mennyire átlátható és könnyen kezelhető az alkalmazás felülete?',
  'Mennyire vagy elégedett az alkalmazás sebességével és megbízhatóságával?'
];

function formatAvgHu(num) {
  if (num === null || num === undefined || isNaN(num)) return '—';
  return Number(num).toFixed(2).replace('.', ',');
}

export function SurveyModal({
  isOpen,
  mode, // 'admin' | 'fill'
  onClose,
  onDismissForSession,
  user,
  isAdmin,
  userMajorLabel,
  surveys,
  activeSurvey,
  completedSurveyIds,
  onSurveySubmitted,
  showToast,
  darkMode,
  isOledMode,
  modalBackdrop,
  modalCard,
  modalHeader,
  modalCloseBtn,
  modalHeaderSubtext,
  textStrong,
  textMuted,
  inputStyle
}) {
  // === USER FILL STATE ===
  const [ratings, setRatings] = useState({});
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);

  // === ADMIN MANAGER STATE ===
  const [adminTab, setAdminTab] = useState('list'); // 'list' | 'create' | 'results'
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [openLabelDraft, setOpenLabelDraft] = useState(
    'Építő jellegű kritika, ötletek, észrevételek a februári félévre (opcionális)'
  );
  const [questionsDraft, setQuestionsDraft] = useState(() =>
    DEFAULT_STARTER_QUESTIONS.map((text, idx) => ({
      id: `q_${idx + 1}`,
      text
    }))
  );
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [isSavingSurvey, setIsSavingSurvey] = useState(false);

  // === ADMIN RESULTS STATE ===
  const [selectedResultsSurvey, setSelectedResultsSurvey] = useState(null);
  const [responsesList, setResponsesList] = useState([]);
  const [loadingResponses, setLoadingResponses] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'fill') {
      setRatings({});
      setComment('');
      setJustSubmitted(false);
    } else if (mode === 'admin') {
      setAdminTab('list');
      setSelectedResultsSurvey(null);
    }
  }, [isOpen, mode, activeSurvey?.id]);

  const loadSurveyResponses = async (surveyObj) => {
    if (!surveyObj?.id) return;
    setSelectedResultsSurvey(surveyObj);
    setAdminTab('results');
    setLoadingResponses(true);
    try {
      const snap = await getDocs(collection(db, 'appSurveys', surveyObj.id, 'responses'));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.submittedAtMs || 0) - (a.submittedAtMs || 0));
      setResponsesList(list);
    } catch (err) {
      console.error('Survey válaszok betöltési hiba:', err);
      showToast?.('Hiba a válaszok betöltésekor.');
      setResponsesList([]);
    } finally {
      setLoadingResponses(false);
    }
  };

  const handleAddQuestionRow = () => {
    setQuestionsDraft((prev) => [
      ...prev,
      { id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, text: '' }
    ]);
  };

  const handleUpdateQuestionRow = (id, text) => {
    setQuestionsDraft((prev) => prev.map((q) => (q.id === id ? { ...q, text } : q)));
  };

  const handleRemoveQuestionRow = (id) => {
    setQuestionsDraft((prev) => (prev.length > 1 ? prev.filter((q) => q.id !== id) : prev));
  };

  const handleCreateSurvey = async (e) => {
    e.preventDefault();
    if (!isAdmin || isSavingSurvey) return;
    const cleanTitle = titleDraft.trim();
    const cleanQuestions = questionsDraft
      .map((q, idx) => ({
        id: q.id || `q_${idx + 1}`,
        text: String(q.text || '').trim()
      }))
      .filter((q) => q.text.length > 0);

    if (!cleanTitle) {
      showToast?.('Add meg a kérdőív címét!');
      return;
    }
    if (cleanQuestions.length === 0) {
      showToast?.('Legalább 1 értékelendő kérdést/állítást adj meg!');
      return;
    }

    setIsSavingSurvey(true);
    try {
      const nowMs = Date.now();
      const surveyId = `survey_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;

      // If activating immediately, deactivate previously active surveys so only one is active at a time
      if (activateImmediately && Array.isArray(surveys)) {
        const activeOthers = surveys.filter((s) => s.active);
        await Promise.all(
          activeOthers.map((s) =>
            updateDoc(doc(db, 'appSurveys', s.id), { active: false }).catch(() => {})
          )
        );
      }

      const payload = {
        id: surveyId,
        title: cleanTitle,
        description: descDraft.trim(),
        questions: cleanQuestions,
        openQuestionLabel:
          openLabelDraft.trim() ||
          'Építő jellegű kritika, ötletek, észrevételek (opcionális)',
        active: Boolean(activateImmediately),
        createdAt: serverTimestamp(),
        createdAtMs: nowMs,
        createdBy: user?.email || ''
      };

      await setDoc(doc(db, 'appSurveys', surveyId), payload);

      setTitleDraft('');
      setDescDraft('');
      setQuestionsDraft(
        DEFAULT_STARTER_QUESTIONS.map((text, idx) => ({
          id: `q_${Date.now()}_${idx + 1}`,
          text
        }))
      );
      setAdminTab('list');
      showToast?.(
        activateImmediately
          ? 'Kérdőív létrehozva és aktiválva minden felhasználó számára!'
          : 'Kérdőív elmentve (inaktív állapotban).'
      );
    } catch (err) {
      alert('Hiba a kérdőív mentésekor: ' + err.message);
    } finally {
      setIsSavingSurvey(false);
    }
  };

  const handleToggleSurveyActive = async (surveyObj) => {
    if (!isAdmin || !surveyObj?.id) return;
    const nextActive = !surveyObj.active;
    try {
      if (nextActive && Array.isArray(surveys)) {
        const activeOthers = surveys.filter((s) => s.active && s.id !== surveyObj.id);
        await Promise.all(
          activeOthers.map((s) =>
            updateDoc(doc(db, 'appSurveys', s.id), { active: false }).catch(() => {})
          )
        );
      }
      await updateDoc(doc(db, 'appSurveys', surveyObj.id), { active: nextActive });
      showToast?.(
        nextActive
          ? `„${surveyObj.title}” aktiválva!`
          : `„${surveyObj.title}” leállítva.`
      );
    } catch (err) {
      alert('Hiba az állapot váltásakor: ' + err.message);
    }
  };

  const handleDeleteSurvey = async (surveyObj) => {
    if (!isAdmin || !surveyObj?.id) return;
    if (!confirm(`Biztosan törlöd a(z) „${surveyObj.title}” kérdőívet?`)) return;
    try {
      await deleteDoc(doc(db, 'appSurveys', surveyObj.id));
      if (selectedResultsSurvey?.id === surveyObj.id) {
        setSelectedResultsSurvey(null);
        setAdminTab('list');
      }
      showToast?.('Kérdőív törölve.');
    } catch (err) {
      alert('Hiba a kérdőív törlésekor: ' + err.message);
    }
  };

  const handleSubmitUserSurvey = async (e) => {
    e.preventDefault();
    if (!user || !activeSurvey?.id || isSubmitting) return;
    const qList = Array.isArray(activeSurvey.questions) ? activeSurvey.questions : [];
    const allRated = qList.every((q) => {
      const val = ratings[q.id];
      return typeof val === 'number' && val >= 1 && val <= 5;
    });

    if (!allRated) {
      showToast?.('Kérlek, minden kérdést értékelj 1 és 5 között!');
      return;
    }

    setIsSubmitting(true);
    try {
      const nowMs = Date.now();
      await setDoc(doc(db, 'appSurveys', activeSurvey.id, 'responses', user.uid), {
        uid: user.uid,
        userEmail: user.email || '',
        userName: user.displayName || '',
        userMajor: userMajorLabel || '',
        ratings,
        comment: comment.trim(),
        submittedAt: serverTimestamp(),
        submittedAtMs: nowMs
      });

      onSurveySubmitted?.(activeSurvey.id);
      setJustSubmitted(true);
      showToast?.('Köszönjük az értékelést! Nagyon sokat segít a fejlesztésben.');
    } catch (err) {
      alert('Hiba az értékelés beküldésekor: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resultsStats = useMemo(() => {
    if (!selectedResultsSurvey) return null;
    const qList = Array.isArray(selectedResultsSurvey.questions) ? selectedResultsSurvey.questions : [];
    const totalResponses = responsesList.length;

    let overallSum = 0;
    let overallCount = 0;

    const perQuestion = qList.map((q) => {
      const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let sum = 0;
      let cnt = 0;
      responsesList.forEach((r) => {
        const val = Number(r.ratings?.[q.id]);
        if (val >= 1 && val <= 5) {
          counts[val] += 1;
          sum += val;
          cnt += 1;
          overallSum += val;
          overallCount += 1;
        }
      });
      return {
        ...q,
        counts,
        count: cnt,
        avg: cnt > 0 ? sum / cnt : null
      };
    });

    const comments = responsesList
      .filter((r) => String(r.comment || '').trim().length > 0)
      .map((r) => ({
        id: r.id,
        comment: String(r.comment || '').trim(),
        userMajor: r.userMajor || '',
        submittedAtMs: r.submittedAtMs || 0
      }));

    return {
      totalResponses,
      overallAvg: overallCount > 0 ? overallSum / overallCount : null,
      perQuestion,
      comments
    };
  }, [selectedResultsSurvey, responsesList]);

  const cardSurface = isOledMode
    ? 'bg-neutral-950 border-white/12'
    : darkMode
    ? 'bg-slate-800/60 border-white/10'
    : 'bg-slate-50/90 border-slate-200/80';

  const alreadyCompletedActive = Boolean(
    activeSurvey?.id && Array.isArray(completedSurveyIds) && completedSurveyIds.includes(activeSurvey.id)
  );

  return (
    <AnimatedPresence show={Boolean(isOpen)} variant="modal" duration={220}>
      {isOpen && (
        <div
          data-top-modal="true"
          onClick={() => {
            if (mode === 'fill' && !justSubmitted && onDismissForSession) {
              onDismissForSession();
            } else {
              onClose();
            }
          }}
          className={`fixed inset-0 ${modalBackdrop} z-[85] flex flex-col md:items-center md:justify-center md:p-6 lg:p-8 overflow-hidden bge-step-enter`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full h-full md:h-auto md:max-h-[90vh] md:max-w-2xl md:rounded-3xl md:border flex flex-col overflow-hidden ${modalCard}`}
          >
            {/* Header */}
            <div className={`px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0 ${modalHeader}`}>
              <div className="flex items-center gap-3 min-w-0">
                {mode === 'admin' && adminTab !== 'list' ? (
                  <button
                    type="button"
                    onClick={() => setAdminTab('list')}
                    className={`p-2 rounded-xl border transition cursor-pointer shrink-0 ${
                      darkMode
                        ? 'bg-slate-800/80 hover:bg-slate-700 border-white/12 text-slate-200'
                        : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-500 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold truncate">
                    {mode === 'admin'
                      ? adminTab === 'create'
                        ? 'Új kérdőív létrehozása'
                        : adminTab === 'results'
                        ? 'Kérdőív eredményei'
                        : 'Kérdőívek / Survey (Admin)'
                      : activeSurvey?.title || 'App értékelése'}
                  </h2>
                  <p className={`text-xs truncate ${modalHeaderSubtext}`}>
                    {mode === 'admin'
                      ? adminTab === 'results'
                        ? selectedResultsSurvey?.title || ''
                        : '1–5 skálás értékelések és kifejtős visszajelzések kezelése'
                      : '1–5 skálás értékelés • A válaszaid segítenek a továbbfejlesztésben'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (mode === 'fill' && !justSubmitted && onDismissForSession) {
                    onDismissForSession();
                  } else {
                    onClose();
                  }
                }}
                aria-label="Bezárás"
                className={`p-2 rounded-xl transition cursor-pointer shrink-0 ${modalCloseBtn}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {/* ================= ADMIN MODE ================= */}
              {mode === 'admin' && isAdmin && (
                <>
                  {adminTab === 'list' && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => setAdminTab('create')}
                        className="w-full py-3.5 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-400/20 transition cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Új Survey létrehozása</span>
                      </button>

                      {(!surveys || surveys.length === 0) ? (
                        <div className={`rounded-2xl border p-8 text-center space-y-2 ${cardSurface}`}>
                          <ClipboardList className={`w-8 h-8 mx-auto ${textMuted}`} />
                          <p className={`text-sm font-bold ${textStrong}`}>Még nincs létrehozott kérdőív</p>
                          <p className={`text-xs ${textMuted}`}>
                            Kattints a fenti gombra az első 1–5 skálás + kifejtős értékelő kérdőív elkészítéséhez.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {surveys.map((s) => (
                            <div
                              key={s.id}
                              className={`rounded-2xl border p-4 space-y-3 ${cardSurface} ${
                                s.active ? 'ring-2 ring-emerald-500/50' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                        s.active
                                          ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/40'
                                          : darkMode
                                          ? 'bg-slate-700/70 text-slate-300'
                                          : 'bg-slate-200 text-slate-600'
                                      }`}
                                    >
                                      {s.active ? 'Aktív' : 'Inaktív'}
                                    </span>
                                    <span className={`text-[11px] font-semibold ${textMuted}`}>
                                      {(s.questions || []).length} skálás kérdés + kifejtős mező
                                    </span>
                                  </div>
                                  <h3 className={`text-sm sm:text-base font-extrabold mt-1 ${textStrong}`}>
                                    {s.title}
                                  </h3>
                                  {s.description && (
                                    <p className={`text-xs mt-0.5 ${textMuted}`}>{s.description}</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => loadSurveyResponses(s)}
                                  className="px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-500 border border-amber-400/40 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                                >
                                  <BarChart3 className="w-3.5 h-3.5" />
                                  <span>Eredmények</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleSurveyActive(s)}
                                  className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                    s.active
                                      ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border-rose-500/35'
                                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 border-emerald-500/35'
                                  }`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                  <span>{s.active ? 'Leállítás' : 'Aktiválás'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteSurvey(s)}
                                  className={`ml-auto p-2 rounded-xl border text-rose-500 transition cursor-pointer ${
                                    darkMode
                                      ? 'bg-slate-900/80 hover:bg-rose-500/20 border-white/10'
                                      : 'bg-white hover:bg-rose-50 border-slate-200'
                                  }`}
                                  title="Kérdőív törlése"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === 'create' && (
                    <form onSubmit={handleCreateSurvey} className="space-y-4">
                      <div>
                        <label className={`block text-xs font-extrabold mb-1.5 ${textStrong}`}>
                          Kérdőív címe *
                        </label>
                        <input
                          type="text"
                          required
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          placeholder="pl. BGE Progress — Félév végi értékelés"
                          className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className={`block text-xs font-extrabold mb-1.5 ${textStrong}`}>
                          Rövid leírás / üzenet a kitöltőknek (opcionális)
                        </label>
                        <textarea
                          rows={2}
                          value={descDraft}
                          onChange={(e) => setDescDraft(e.target.value)}
                          placeholder="pl. Osztályozd az appot 1-től 5-ig, és írd meg, miben javulhatunk februárra!"
                          className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none resize-none ${inputStyle}`}
                        />
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className={`text-xs font-extrabold ${textStrong}`}>
                            1–5 skálán értékelendő kérdések / állítások *
                          </label>
                          <button
                            type="button"
                            onClick={handleAddQuestionRow}
                            className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-500 text-xs font-extrabold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Új kérdés
                          </button>
                        </div>

                        {questionsDraft.map((q, idx) => (
                          <div key={q.id} className="flex items-start gap-2">
                            <span
                              className={`mt-2.5 w-6 h-6 rounded-lg text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                                darkMode ? 'bg-slate-800 text-amber-400' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={q.text}
                              onChange={(e) => handleUpdateQuestionRow(q.id, e.target.value)}
                              placeholder={`${idx + 1}. kérdés vagy állítás...`}
                              className={`flex-1 px-3 py-2 rounded-xl border focus:outline-none ${inputStyle}`}
                            />
                            <button
                              type="button"
                              disabled={questionsDraft.length <= 1}
                              onClick={() => handleRemoveQuestionRow(q.id)}
                              className="mt-1 p-2 rounded-xl text-rose-500 hover:bg-rose-500/15 disabled:opacity-30 transition cursor-pointer shrink-0"
                              title="Kérdés eltávolítása"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div>
                        <label className={`block text-xs font-extrabold mb-1.5 ${textStrong}`}>
                          Kifejtős mező címe (a kérdőív végén)
                        </label>
                        <input
                          type="text"
                          value={openLabelDraft}
                          onChange={(e) => setOpenLabelDraft(e.target.value)}
                          className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none ${inputStyle}`}
                        />
                      </div>

                      <label className={`flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer ${cardSurface}`}>
                        <input
                          type="checkbox"
                          checked={activateImmediately}
                          onChange={(e) => setActivateImmediately(e.target.checked)}
                          className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                        />
                        <div className="min-w-0">
                          <span className={`block text-xs font-extrabold ${textStrong}`}>
                            Azonnali aktiválás minden felhasználónak
                          </span>
                          <span className={`block text-[11px] ${textMuted}`}>
                            Bekapcsolva a felhasználóknak felugrik a kérdőív, amíg ki nem töltik.
                          </span>
                        </div>
                      </label>

                      <button
                        type="submit"
                        disabled={isSavingSurvey}
                        className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>{isSavingSurvey ? 'Mentés...' : 'Kérdőív közzététele'}</span>
                      </button>
                    </form>
                  )}

                  {adminTab === 'results' && selectedResultsSurvey && (
                    <div className="space-y-4">
                      {loadingResponses ? (
                        <div className="py-12 text-center text-xs font-bold text-amber-500">
                          Válaszok betöltése...
                        </div>
                      ) : !resultsStats || resultsStats.totalResponses === 0 ? (
                        <div className={`rounded-2xl border p-8 text-center space-y-2 ${cardSurface}`}>
                          <BarChart3 className={`w-8 h-8 mx-auto ${textMuted}`} />
                          <p className={`text-sm font-bold ${textStrong}`}>Még nem érkezett kitöltés</p>
                          <p className={`text-xs ${textMuted}`}>
                            Amint a hallgatók beküldik az értékeléseket, itt látod az átlagokat és a szöveges véleményeket.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* KPI summary */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className={`rounded-2xl border p-4 text-center ${cardSurface}`}>
                              <p className={`text-[11px] font-bold uppercase tracking-wider ${textMuted}`}>
                                Kitöltések száma
                              </p>
                              <p className={`text-2xl font-black mt-1 ${textStrong}`}>
                                {resultsStats.totalResponses}
                              </p>
                            </div>
                            <div className={`rounded-2xl border p-4 text-center ${cardSurface}`}>
                              <p className={`text-[11px] font-bold uppercase tracking-wider ${textMuted}`}>
                                Összesített átlag
                              </p>
                              <p className="text-2xl font-black mt-1 text-amber-500 inline-flex items-center justify-center gap-1">
                                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                                {formatAvgHu(resultsStats.overallAvg)} / 5
                              </p>
                            </div>
                          </div>

                          {/* Per-question stats */}
                          <div className="space-y-3">
                            <h3 className={`text-xs font-extrabold uppercase tracking-wider ${textMuted}`}>
                              Kérdésenkénti értékelés (1–5)
                            </h3>
                            {resultsStats.perQuestion.map((q, idx) => {
                              const pct = q.avg ? Math.round((q.avg / 5) * 100) : 0;
                              return (
                                <div key={q.id} className={`rounded-2xl border p-4 space-y-2.5 ${cardSurface}`}>
                                  <div className="flex items-start justify-between gap-3">
                                    <p className={`text-xs sm:text-sm font-bold ${textStrong}`}>
                                      {idx + 1}. {q.text}
                                    </p>
                                    <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 text-amber-500 text-xs font-black shrink-0">
                                      {formatAvgHu(q.avg)}
                                    </span>
                                  </div>
                                  <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}>
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                                    {SCALE_VALUES.map((v) => (
                                      <div
                                        key={v}
                                        className={`rounded-lg py-1 text-center text-[11px] font-bold ${
                                          darkMode ? 'bg-slate-900/70 text-slate-300' : 'bg-white text-slate-700 border border-slate-200/80'
                                        }`}
                                      >
                                        <span className="text-amber-500">{v}:</span> {q.counts[v]} db
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Open-ended comments */}
                          <div className="space-y-2.5">
                            <h3 className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${textMuted}`}>
                              <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                              Kifejtős vélemények ({resultsStats.comments.length} db)
                            </h3>
                            {resultsStats.comments.length === 0 ? (
                              <p className={`text-xs italic ${textMuted}`}>
                                Még nem érkezett szöveges megjegyzés.
                              </p>
                            ) : (
                              <div className="space-y-2.5">
                                {resultsStats.comments.map((c) => (
                                  <div key={c.id} className={`rounded-2xl border p-3.5 space-y-1.5 ${cardSurface}`}>
                                    <p className={`text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${textStrong}`}>
                                      {c.comment}
                                    </p>
                                    <div className={`flex items-center justify-between text-[10px] font-semibold ${textMuted}`}>
                                      <span>{c.userMajor || 'Hallgató'}</span>
                                      {c.submittedAtMs > 0 && (
                                        <span>{new Date(c.submittedAtMs).toLocaleDateString('hu-HU')}</span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ================= USER FILL MODE ================= */}
              {mode === 'fill' && activeSurvey && (
                <>
                  {justSubmitted || alreadyCompletedActive ? (
                    <div className="py-8 text-center space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 text-emerald-500 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-8 h-8" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className={`text-xl font-black ${textStrong}`}>Köszönjük a visszajelzésed!</h3>
                        <p className={`text-xs sm:text-sm max-w-md mx-auto ${textMuted}`}>
                          A válaszaidat sikeresen rögzítettük. Az építő jellegű kritikák alapján februártól még jobbá tesszük a BGE Progress alkalmazást!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm transition cursor-pointer"
                      >
                        Bezárás
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitUserSurvey} className="space-y-5">
                      {activeSurvey.description && (
                        <div className={`rounded-2xl border p-4 flex items-start gap-3 ${cardSurface}`}>
                          <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                          <p className={`text-xs sm:text-sm leading-relaxed ${textStrong}`}>
                            {activeSurvey.description}
                          </p>
                        </div>
                      )}

                      <div className="space-y-3.5">
                        {(activeSurvey.questions || []).map((q, idx) => {
                          const selectedVal = ratings[q.id] || 0;
                          return (
                            <div key={q.id} className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
                              <p className={`text-xs sm:text-sm font-bold leading-snug ${textStrong}`}>
                                {idx + 1}. {q.text}
                              </p>
                              <div className="grid grid-cols-5 gap-2">
                                {SCALE_VALUES.map((val) => {
                                  const isChosen = selectedVal === val;
                                  return (
                                    <button
                                      key={val}
                                      type="button"
                                      onClick={() =>
                                        setRatings((prev) => ({
                                          ...prev,
                                          [q.id]: val
                                        }))
                                      }
                                      className={`py-2.5 rounded-xl border text-sm font-black transition cursor-pointer ${
                                        isChosen
                                          ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-md shadow-amber-400/25 scale-[1.03]'
                                          : darkMode
                                          ? 'bg-slate-900/75 hover:bg-slate-800 text-slate-200 border-white/12'
                                          : 'bg-white hover:bg-amber-50 text-slate-800 border-slate-200'
                                      }`}
                                    >
                                      {val}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className={`flex items-center justify-between text-[10px] font-semibold px-0.5 ${textMuted}`}>
                                <span>1 — Nagyon gyenge</span>
                                <span>5 — Kiváló</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5">
                        <label className={`block text-xs sm:text-sm font-extrabold ${textStrong}`}>
                          {activeSurvey.openQuestionLabel ||
                            'Építő jellegű kritika, ötletek, észrevételek (opcionális)'}
                        </label>
                        <textarea
                          rows={4}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Írd le bátran, mi tetszett, mi hiányzik, vagy min javítsunk a következő félévre..."
                          className={`w-full px-3.5 py-3 rounded-2xl border focus:outline-none resize-y ${inputStyle}`}
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="flex-1 py-3.5 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-400/20 transition cursor-pointer disabled:opacity-60"
                        >
                          <Send className="w-4 h-4" />
                          <span>{isSubmitting ? 'Beküldés...' : 'Értékelés beküldése'}</span>
                        </button>
                        {onDismissForSession && (
                          <button
                            type="button"
                            onClick={onDismissForSession}
                            className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                              darkMode
                                ? 'bg-slate-800/80 hover:bg-slate-700 border-white/10 text-slate-300'
                                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                            }`}
                          >
                            Később
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AnimatedPresence>
  );
}
