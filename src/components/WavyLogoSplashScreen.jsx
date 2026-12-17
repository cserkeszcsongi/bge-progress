import React, { useState, useEffect, useRef } from 'react';

export function WavyLogoSplashScreen({ darkMode, isOledMode = false, targetProgress = 0.2, isDataReady = false, reduceAnimations = false, onComplete }) {
 useEffect(() => {
 if (reduceAnimations && isDataReady && onComplete) {
 onComplete();
 }
 }, [reduceAnimations, isDataReady, onComplete]);

 const frontWaveRef = useRef(null);
 const backWaveRef = useRef(null);
 const [percent, setPercent] = useState(0);
 const [isExiting, setIsExiting] = useState(false);

 const targetRef = useRef(targetProgress);
 const readyRef = useRef(isDataReady);
 const onCompleteRef = useRef(onComplete);
 const exitTriggeredRef = useRef(false);

 useEffect(() => {
 targetRef.current = targetProgress;
 }, [targetProgress]);

 useEffect(() => {
 readyRef.current = isDataReady;
 }, [isDataReady]);

 useEffect(() => {
 onCompleteRef.current = onComplete;
 }, [onComplete]);

 useEffect(() => {
 const startTime = performance.now();
 let lastTime = startTime;
 let currentProgress = 0;
 let rafId = 0;
 let exitTimerId = null;

 const buildWavePath = (baseY, amplitude, phase, frequency) => {
 const steps = 28;
 let d = `M 0 ${baseY.toFixed(4)}`;
 for (let i = 1; i <= steps; i++) {
 const x = i / steps;
 const y = baseY + Math.sin(x * Math.PI * 2 * frequency + phase) * amplitude;
 d += ` L ${x.toFixed(4)} ${y.toFixed(4)}`;
 }
 d += ' L 1 1.25 L 0 1.25 Z';
 return d;
 };

 const tick = (now) => {
 const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
 lastTime = now;
 const elapsed = now - startTime;

 if (readyRef.current) {
 const remaining = 1 - currentProgress;
 const step = Math.max(1.85, remaining * 6.5) * dt;
 currentProgress = Math.min(1, currentProgress + step);
 } else {
 const creep = 0.88 * (1 - Math.exp(-elapsed / 1400));
 const desired = Math.min(0.9, Math.max(targetRef.current, creep));
 const diff = desired - currentProgress;
 if (diff > 0) {
 currentProgress = Math.min(desired, currentProgress + Math.max(0.28, diff * 4.2) * dt);
 }
 }

 const baseY = 1.06 - currentProgress * 1.16;
 const taper = currentProgress >= 0.94 ? Math.max(0, (1 - currentProgress) / 0.06) : 1;
 const ampFront = 0.036 * taper;
 const ampBack = 0.048 * taper;
 const phase = elapsed * 0.0052;

 if (frontWaveRef.current) {
 frontWaveRef.current.setAttribute(
 'd',
 buildWavePath(baseY, ampFront, phase, 1.35)
 );
 }
 if (backWaveRef.current) {
 backWaveRef.current.setAttribute(
 'd',
 buildWavePath(baseY - 0.015 * taper, ampBack, -phase * 0.82 + 1.6, 1.15)
 );
 }

 setPercent(Math.round(currentProgress * 100));

 if (readyRef.current && currentProgress >= 0.999) {
 if (!exitTriggeredRef.current) {
 exitTriggeredRef.current = true;
 setPercent(100);
 setIsExiting(true);
 exitTimerId = setTimeout(() => {
 if (onCompleteRef.current) onCompleteRef.current();
 }, 380);
 }
 return;
 }

 rafId = requestAnimationFrame(tick);
 };

 rafId = requestAnimationFrame(tick);
 return () => {
 cancelAnimationFrame(rafId);
 if (exitTimerId) clearTimeout(exitTimerId);
 };
 }, []);

 return (
 <div
 className={`fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 overflow-hidden transition-all duration-400 ${
 isOledMode
 ? 'bg-black text-slate-100'
 : darkMode
 ? 'bg-slate-950 text-slate-100'
 : 'bg-slate-100 text-slate-900'
 } ${isExiting ? 'opacity-0 scale-105 blur-md pointer-events-none' : 'opacity-100 scale-100'}`}
 >
 <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
 <div className={`absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl ${darkMode ? 'bg-amber-400/20' : 'bg-amber-300/40'}`} />
 <div className={`absolute -bottom-24 -right-24 w-96 h-96 rounded-full blur-3xl ${darkMode ? 'bg-sky-500/20' : 'bg-sky-300/40'}`} />
 <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full blur-3xl ${darkMode ? 'bg-emerald-500/12' : 'bg-emerald-300/30'}`} />
 </div>

 <svg width="0" height="0" className="absolute" aria-hidden="true">
 <defs>
 <clipPath id="bgeSplashWaveFront" clipPathUnits="objectBoundingBox">
 <path ref={frontWaveRef} d="M 0 1.06 L 1 1.06 L 1 1.25 L 0 1.25 Z" />
 </clipPath>
 <clipPath id="bgeSplashWaveBack" clipPathUnits="objectBoundingBox">
 <path ref={backWaveRef} d="M 0 1.06 L 1 1.06 L 1 1.25 L 0 1.25 Z" />
 </clipPath>
 </defs>
 </svg>

 <div
 className={`relative z-10 w-full max-w-xs rounded-3xl border p-8 text-center shadow-2xl backdrop-blur-2xl ${
 darkMode
 ? 'bg-slate-900/55 border-white/15 shadow-black/60'
 : 'bg-white/60 border-white/80 shadow-slate-900/15'
 }`}
 style={{
 boxShadow: darkMode
 ? 'inset 0 1px 0 rgba(255,255,255,0.16), 0 24px 60px rgba(0,0,0,0.55)'
 : 'inset 0 1px 0 rgba(255,255,255,0.85), 0 24px 60px rgba(15,23,42,0.12)'
 }}
 >
 <div className="relative w-36 h-36 sm:w-44 sm:h-44 mx-auto mb-5 select-none">
 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt="BGE Progress betöltés"
 className="w-full h-full object-contain"
 style={{
 filter: darkMode
 ? 'grayscale(100%) brightness(1.15) contrast(0.85)'
 : 'grayscale(100%) brightness(0.95) contrast(0.85)',
 opacity: darkMode ? 0.24 : 0.28
 }}
 />

 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt=""
 aria-hidden="true"
 className="absolute inset-0 w-full h-full object-contain opacity-45"
 style={{
 clipPath: 'url(#bgeSplashWaveBack)',
 WebkitClipPath: 'url(#bgeSplashWaveBack)'
 }}
 />

 <img
 src="/logo.png"
 onError={(e) => {
 e.currentTarget.onerror = null;
 e.currentTarget.src = 'https://tudasterkep.uni-bge.hu/images/logo.png';
 }}
 alt=""
 aria-hidden="true"
 className="absolute inset-0 w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(251,191,36,0.3)]"
 style={{
 clipPath: 'url(#bgeSplashWaveFront)',
 WebkitClipPath: 'url(#bgeSplashWaveFront)'
 }}
 />
 </div>

 <h1 className={`text-lg font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
 BGE Progress
 </h1>
 <p className={`text-xs font-semibold mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Betöltés... {percent}%
 </p>

 <div
 className={`mt-4 h-2 w-full rounded-full overflow-hidden border backdrop-blur-md ${
 darkMode ? 'bg-slate-800/60 border-white/10' : 'bg-white/60 border-slate-300/60'
 }`}
 >
 <div
 className="h-full rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 transition-[width] duration-75"
 style={{ width: `${percent}%` }}
 />
 </div>
 </div>
 </div>
 );
}
