import React, { useState, useEffect, memo } from 'react';
import { Check } from 'lucide-react';
import { formatHu } from '../utils/formatters';

export const QuickScoreForm = memo(function QuickScoreForm({
 item,
 isSavingThis,
 darkMode,
 inputStyle,
 textMuted,
 variant = 'today',
 onSave
}) {
 const savedStr = item.hasValue && item.achieved !== null ? String(item.achieved) : '';
 const [draft, setDraft] = useState(null);

 useEffect(() => {
  setDraft(null);
 }, [savedStr]);

 const inputVal = draft !== null ? draft : savedStr;
 const isDirty = draft !== null && String(draft).trim() !== savedStr;
 const isTodayRecorded = variant === 'today' && item.hasValue && !isDirty;

 return (
  <form
   onSubmit={(e) => {
    e.preventDefault();
    onSave(item.subjectId, item.assessmentId, inputVal, item.kind, item.key);
   }}
   className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0"
  >
   <div className="relative flex items-center flex-1 sm:flex-initial">
    <input
     type="number"
     step="any"
     placeholder={
      (item.kind === 'auto_exam' || item.badgeLabel === 'Vizsga')
       ? 'Elért %'
       : item.kind === 'joker_zh'
        ? 'Joker pont'
        : 'Elért pont'
     }
     value={inputVal}
     onChange={(e) => setDraft(e.target.value)}
     className={`w-full sm:w-28 border rounded-lg px-2.5 py-2 sm:py-1.5 text-sm sm:text-xs font-bold focus:outline-none ${inputStyle}`}
    />
    {(item.kind === 'auto_exam' || item.badgeLabel === 'Vizsga') ? (
     <span className={`ml-1.5 text-xs font-extrabold whitespace-nowrap ${textMuted}`}>%</span>
    ) : item.max !== null && (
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
      : isTodayRecorded
       ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm'
       : darkMode
        ? variant === 'awaiting'
         ? 'bg-slate-800 hover:bg-slate-700 text-orange-300 border border-white/15'
         : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-white/15'
        : 'bg-slate-900 hover:bg-slate-800 text-white'
    }`}
   >
    <Check className="w-3.5 h-3.5" />
    <span>{isSavingThis ? '...' : isDirty ? 'Mentés' : isTodayRecorded ? 'Rögzítve' : 'Mentés'}</span>
   </button>
  </form>
 );
});
