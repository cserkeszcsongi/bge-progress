import React from 'react';

export function MaintenanceRepairIllustration({ darkMode }) {
 return (
 <div className="relative w-full max-w-sm mx-auto py-2 select-none">
 <div className={`relative rounded-3xl border-2 p-5 sm:p-6 overflow-hidden shadow-xl ${
 darkMode
 ? 'bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-amber-400/40'
 : 'bg-gradient-to-b from-amber-50/90 via-white to-slate-50 border-amber-300'
 }`}>
 {/* Decorative blueprint grid */}
 <svg
 viewBox="0 0 360 210"
 className="w-full h-auto mx-auto overflow-visible"
 role="img"
 aria-label="Csavarkulcs, szerelő doboz és fúrógép szerelik a BGE Progress logóját"
 >
 <defs>
 <linearGradient id="toolboxGrad" x1="0%" y1="0%" x2="0%" y2="100%">
 <stop offset="0%" stopColor="#ef4444" />
 <stop offset="100%" stopColor="#b91c1c" />
 </linearGradient>
 <linearGradient id="drillBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stopColor="#fbbf24" />
 <stop offset="100%" stopColor="#d97706" />
 </linearGradient>
 <linearGradient id="wrenchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stopColor="#cbd5e1" />
 <stop offset="100%" stopColor="#64748b" />
 </linearGradient>
 </defs>

 {/* Subtle background gears */}
 <g opacity={darkMode ? '0.16' : '0.14'} stroke="#f59e0b" strokeWidth="2.5" fill="none">
 <circle cx="62" cy="46" r="18" strokeDasharray="6 4" />
 <circle cx="62" cy="46" r="7" />
 <circle cx="304" cy="44" r="22" strokeDasharray="7 4" />
 <circle cx="304" cy="44" r="9" />
 </g>

 {/* Center glowing badge around the App Logo */}
 <circle
 cx="180"
 cy="92"
 r="56"
 fill={darkMode ? 'rgba(251, 191, 36, 0.12)' : 'rgba(251, 191, 36, 0.22)'}
 stroke="#fbbf24"
 strokeWidth="2.5"
 strokeDasharray="8 5"
 />

 {/* Sparks around the logo being repaired */}
 <g fill="#fbbf24">
 <polygon points="122,52 125,60 133,63 125,66 122,74 119,66 111,63 119,60" />
 <polygon points="238,46 240,52 246,54 240,56 238,62 236,56 230,54 236,52" />
 <circle cx="132" cy="126" r="3" />
 <circle cx="232" cy="122" r="3.5" />
 </g>

 {/* LEFT TOOL: Wrench (Csavarkulcs) tightening the logo */}
 <g transform="translate(52, 56) rotate(-24)">
 {/* Wrench shaft */}
 <rect x="24" y="20" width="66" height="14" rx="7" fill="url(#wrenchGrad)" stroke="#334155" strokeWidth="2" />
 <rect x="34" y="24" width="44" height="5" rx="2.5" fill="#475569" opacity="0.45" />
 {/* Left open jaw */}
 <path
 d="M 28 13 C 14 9, 4 16, 4 27 C 4 38, 14 45, 28 41 L 28 33 L 16 33 L 16 21 L 28 21 Z"
 fill="url(#wrenchGrad)"
 stroke="#334155"
 strokeWidth="2"
 strokeLinejoin="round"
 />
 {/* Right jaw gripping the logo */}
 <path
 d="M 84 12 C 98 8, 110 15, 110 27 C 110 39, 98 46, 84 42 L 84 34 L 97 34 L 97 20 L 84 20 Z"
 fill="url(#wrenchGrad)"
 stroke="#334155"
 strokeWidth="2"
 strokeLinejoin="round"
 />
 </g>

 {/* RIGHT TOOL: Cordless Drill (Fúrógép) working on the logo */}
 <g transform="translate(226, 58) rotate(12)">
 {/* Drill chuck & bit pointing toward the logo */}
 <rect x="-24" y="21" width="22" height="4" rx="1.5" fill="#94a3b8" stroke="#334155" strokeWidth="1.2" />
 <line x1="-22" y1="21" x2="-18" y2="25" stroke="#334155" strokeWidth="1.3" />
 <line x1="-15" y1="21" x2="-11" y2="25" stroke="#334155" strokeWidth="1.3" />
 <line x1="-8" y1="21" x2="-4" y2="25" stroke="#334155" strokeWidth="1.3" />
 {/* Chuck */}
 <rect x="-4" y="16" width="14" height="14" rx="3" fill="#334155" />
 <rect x="2" y="17" width="4" height="12" fill="#64748b" />
 {/* Motor housing */}
 <rect x="10" y="11" width="52" height="24" rx="8" fill="url(#drillBodyGrad)" stroke="#78350f" strokeWidth="2" />
 <rect x="22" y="15" width="24" height="5" rx="2" fill="#fef3c7" opacity="0.65" />
 {/* Ventilation slots */}
 <line x1="50" y1="16" x2="50" y2="30" stroke="#78350f" strokeWidth="2" />
 <line x1="55" y1="16" x2="55" y2="30" stroke="#78350f" strokeWidth="2" />
 {/* Trigger */}
 <path d="M 24 35 L 24 44 L 30 44" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
 {/* Grip handle */}
 <path d="M 32 35 L 40 64 L 54 64 L 48 35 Z" fill="#1e293b" />
 {/* Battery pack at bottom */}
 <rect x="33" y="62" width="28" height="11" rx="3" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
 </g>

 {/* BOTTOM TOOLBOX (Szerelő doboz) */}
 <g transform="translate(122, 148)">
 {/* Handle */}
 <path
 d="M 40 12 L 40 4 C 40 1, 43 0, 46 0 L 70 0 C 73 0, 76 1, 76 4 L 76 12"
 fill="none"
 stroke="#475569"
 strokeWidth="4.5"
 strokeLinecap="round"
 />
 {/* Box body */}
 <rect x="6" y="11" width="104" height="44" rx="7" fill="url(#toolboxGrad)" stroke="#7f1d1d" strokeWidth="2" />
 {/* Lid seam */}
 <line x1="6" y1="24" x2="110" y2="24" stroke="#7f1d1d" strokeWidth="2.2" />
 {/* Metallic latches */}
 <rect x="26" y="20" width="10" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
 <rect x="80" y="20" width="10" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
 {/* Center emblem */}
 <rect x="49" y="32" width="18" height="12" rx="3" fill="#fef2f2" opacity="0.9" />
 <path d="M 58 34 L 58 42 M 54 38 L 62 38" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
 </g>
 </svg>

 {/* App Logo centered over the glowing workbench circle */}
 <div className="pointer-events-none absolute inset-x-0 top-[21%] sm:top-[22%] flex justify-center">
 <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl p-2 flex items-center justify-center shadow-lg border ${
 darkMode ? 'bg-slate-900/95 border-amber-400/50' : 'bg-white/95 border-amber-300'
 }`}>
 <img
 src="/logo.png"
 onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png'; }}
 alt="BGE Progress Logó"
 className="w-full h-full object-contain"
 />
 </div>
 </div>
 </div>
 </div>
 );
}
