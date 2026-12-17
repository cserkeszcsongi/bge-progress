import React from 'react';
import {
  ArrowUpDown,
  GripVertical,
  Pencil,
  Plus,
  Calculator,
  Check,
  X,
  Home,
  Calendar,
  Menu
} from 'lucide-react';
import { JokerIcon } from './Icons';

export function TutorialSlidePreview({ slideId, darkMode }) {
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
 <p className={`text-xs font-bold whitespace-normal break-words ${strong}`}>{item.name}</p>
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
 <strong className={`text-xs font-extrabold block whitespace-normal break-words ${strong}`}>Becenév & Szak</strong>
 </div>
 <div className={`p-2.5 rounded-xl border ${subBg}`}>
 <span className="text-[10px] font-bold text-emerald-500 uppercase block">Beállítások</span>
 <strong className={`text-xs font-extrabold block whitespace-normal break-words ${strong}`}>Téma • Nézet • App mód</strong>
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
