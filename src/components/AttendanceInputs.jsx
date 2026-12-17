import React, { useState, useEffect, useRef } from 'react';
import { Calendar, Clock, X } from 'lucide-react';
import { parseKeyboardAttendanceDate, parseKeyboardAttendanceTime } from '../utils/time';

export function AttendanceDateInput({ value, onCommit, darkMode, inputStyle }) {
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

export function AttendanceTimeInput({ value, onCommit, darkMode, inputStyle }) {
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
