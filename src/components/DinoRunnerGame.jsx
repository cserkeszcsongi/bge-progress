import React, { useState, useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';

export function DinoRunnerGame({ darkMode, isOledMode = false }) {
 const canvasRef = useRef(null);
 const [score, setScore] = useState(0);
 const [highScore, setHighScore] = useState(() => {
 try {
 return Number(localStorage.getItem('bge_dino_highscore_v1')) || 0;
 } catch {
 return 0;
 }
 });
 const [gameState, setGameState] = useState('idle'); // 'idle' | 'playing' | 'gameover'

 const stateRef = useRef({
 status: 'idle',
 dinoY: 0,
 dinoVy: 0,
 isDucking: false,
 obstacles: [],
 clouds: [
 { x: 140, y: 28, speed: 0.4 },
 { x: 360, y: 20, speed: 0.3 },
 { x: 540, y: 36, speed: 0.5 }
 ],
 groundOffset: 0,
 speed: 6.2,
 score: 0,
 nextSpawnIn: 65,
 frame: 0
 });

 const triggerJump = () => {
 const st = stateRef.current;
 if (st.status === 'idle' || st.status === 'gameover') {
 st.status = 'playing';
 st.dinoY = 0;
 st.dinoVy = 11.4;
 st.isDucking = false;
 st.obstacles = [];
 st.speed = 6.2;
 st.score = 0;
 st.nextSpawnIn = 60;
 st.frame = 0;
 setScore(0);
 setGameState('playing');
 return;
 }
 if (st.status === 'playing' && st.dinoY <= 0.5) {
 st.dinoVy = 11.4;
 }
 };

 useEffect(() => {
 const handleKeyDown = (e) => {
 if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
 e.preventDefault();
 triggerJump();
 } else if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
 if (stateRef.current.status === 'playing') {
 e.preventDefault();
 stateRef.current.isDucking = true;
 }
 }
 };

 const handleKeyUp = (e) => {
 if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
 stateRef.current.isDucking = false;
 }
 };

 window.addEventListener('keydown', handleKeyDown);
 window.addEventListener('keyup', handleKeyUp);
 return () => {
 window.removeEventListener('keydown', handleKeyDown);
 window.removeEventListener('keyup', handleKeyUp);
 };
 }, []);

 useEffect(() => {
 const canvas = canvasRef.current;
 if (!canvas) return;
 const ctx = canvas.getContext('2d');
 let animId;

 const W = 640;
 const H = 185;
 const GROUND_Y = 152;
 const DINO_X = 54;
 const GRAVITY = 0.58;

 const drawPixelDino = (ctx, x, yBottom, frame, isDucking, isDead, color, eyeCutoutColor) => {
 ctx.fillStyle = color;
 if (isDucking && !isDead) {
 const w = 44;
 const h = 24;
 const top = yBottom - h;
 // Body + extended head
 ctx.fillRect(x, top + 4, 30, 14);
 ctx.fillRect(x + 26, top, 18, 13);
 ctx.fillRect(x + 36, top + 11, 6, 3);
 // Tail
 ctx.fillRect(x - 6, top + 2, 6, 8);
 ctx.fillRect(x - 10, top, 4, 6);
 // Eye
 ctx.fillStyle = eyeCutoutColor;
 ctx.fillRect(x + 33, top + 3, 3, 3);
 // Legs
 ctx.fillStyle = color;
 const step = Math.floor(frame / 6) % 2;
 if (step === 0) {
 ctx.fillRect(x + 6, top + 18, 4, 6);
 ctx.fillRect(x + 18, top + 18, 4, 3);
 } else {
 ctx.fillRect(x + 6, top + 18, 4, 3);
 ctx.fillRect(x + 18, top + 18, 4, 6);
 }
 return;
 }

 const top = yBottom - 42;
 // Head
 ctx.fillRect(x + 14, top, 20, 14);
 ctx.fillRect(x + 34, top + 3, 4, 8);
 // Mouth gap
 ctx.fillStyle = eyeCutoutColor;
 ctx.fillRect(x + 25, top + 10, 13, 2);
 // Eye
 if (isDead) {
 ctx.fillRect(x + 19, top + 3, 5, 5);
 ctx.fillStyle = color;
 ctx.fillRect(x + 20, top + 4, 3, 3);
 } else {
 ctx.fillRect(x + 20, top + 3, 3, 3);
 }

 ctx.fillStyle = color;
 // Neck & torso
 ctx.fillRect(x + 12, top + 14, 14, 16);
 ctx.fillRect(x + 6, top + 18, 8, 14);
 // Tiny arm
 ctx.fillRect(x + 26, top + 18, 6, 3);
 ctx.fillRect(x + 29, top + 21, 3, 3);
 // Tail
 ctx.fillRect(x, top + 16, 6, 12);
 ctx.fillRect(x - 4, top + 12, 4, 10);
 ctx.fillRect(x - 7, top + 8, 3, 8);

 // Legs
 const step = Math.floor(frame / 6) % 2;
 if (isDead || yBottom < GROUND_Y - 1) {
 ctx.fillRect(x + 9, top + 30, 4, 12);
 ctx.fillRect(x + 19, top + 30, 4, 12);
 } else if (step === 0) {
 ctx.fillRect(x + 9, top + 30, 4, 12);
 ctx.fillRect(x + 19, top + 30, 4, 7);
 ctx.fillRect(x + 21, top + 35, 4, 2);
 } else {
 ctx.fillRect(x + 9, top + 30, 4, 7);
 ctx.fillRect(x + 11, top + 35, 4, 2);
 ctx.fillRect(x + 19, top + 30, 4, 12);
 }
 };

 const drawCactus = (ctx, obs, groundY, color) => {
 ctx.fillStyle = color;
 const drawSingle = (cx, h, w) => {
 const top = groundY - h;
 ctx.fillRect(cx + Math.floor(w * 0.3), top, Math.ceil(w * 0.4), h);
 // Left arm
 ctx.fillRect(cx, top + Math.floor(h * 0.32), Math.floor(w * 0.35), 4);
 ctx.fillRect(cx, top + Math.floor(h * 0.16), 4, Math.floor(h * 0.2));
 // Right arm
 ctx.fillRect(cx + Math.floor(w * 0.65), top + Math.floor(h * 0.42), Math.ceil(w * 0.35), 4);
 ctx.fillRect(cx + w - 4, top + Math.floor(h * 0.24), 4, Math.floor(h * 0.22));
 };

 if (obs.variant === 'double') {
 drawSingle(obs.x, obs.h, 16);
 drawSingle(obs.x + 18, Math.max(24, obs.h - 6), 14);
 } else {
 drawSingle(obs.x, obs.h, obs.w);
 }
 };

 const drawPtero = (ctx, obs, frame, color) => {
 ctx.fillStyle = color;
 const flap = Math.floor(frame / 10) % 2 === 0;
 const y = obs.y;
 // Body & beak
 ctx.fillRect(obs.x + 10, y + 8, 22, 8);
 ctx.fillRect(obs.x, y + 10, 12, 5);
 // Wings
 if (flap) {
 ctx.fillRect(obs.x + 14, y, 10, 8);
 ctx.fillRect(obs.x + 16, y - 4, 6, 4);
 } else {
 ctx.fillRect(obs.x + 14, y + 16, 10, 8);
 ctx.fillRect(obs.x + 16, y + 24, 6, 4);
 }
 };

 let lastUiSyncScore = 0;

 const loop = () => {
 const st = stateRef.current;
 const bgFill = isOledMode ? '#000000' : darkMode ? '#0f172a' : '#f8fafc';
 const fgColor = darkMode ? '#e2e8f0' : '#334155';
 const mutedColor = darkMode ? '#475569' : '#cbd5e1';
 const accentColor = '#fbbf24';

 ctx.fillStyle = bgFill;
 ctx.fillRect(0, 0, W, H);

 // Clouds
 ctx.fillStyle = mutedColor;
 st.clouds.forEach(c => {
 if (st.status === 'playing') {
 c.x -= c.speed;
 if (c.x < -50) c.x = W + 30;
 }
 ctx.fillRect(c.x, c.y, 34, 8);
 ctx.fillRect(c.x + 8, c.y - 5, 18, 6);
 });

 // Ground line & pebbles
 ctx.fillStyle = fgColor;
 ctx.fillRect(0, GROUND_Y, W, 2);
 if (st.status === 'playing') {
 st.groundOffset = (st.groundOffset + st.speed) % 48;
 }
 for (let gx = -st.groundOffset; gx < W; gx += 48) {
 ctx.fillRect(gx + 8, GROUND_Y + 6, 10, 2);
 ctx.fillRect(gx + 28, GROUND_Y + 10, 6, 2);
 }

 if (st.status === 'playing') {
 st.frame += 1;
 st.dinoY += st.dinoVy;
 if (st.dinoY > 0) {
 st.dinoVy -= st.isDucking ? GRAVITY * 1.65 : GRAVITY;
 } else {
 st.dinoY = 0;
 st.dinoVy = 0;
 }

 st.speed = Math.min(13.5, 6.2 + st.score * 0.0022);
 st.score += 0.18;
 const intScore = Math.floor(st.score);
 if (intScore !== lastUiSyncScore) {
 lastUiSyncScore = intScore;
 setScore(intScore);
 }

 st.nextSpawnIn -= 1;
 if (st.nextSpawnIn <= 0) {
 const canSpawnBird = st.score > 140 && Math.random() < 0.28;
 if (canSpawnBird) {
 const heights = [GROUND_Y - 26, GROUND_Y - 46, GROUND_Y - 64];
 st.obstacles.push({
 type: 'bird',
 x: W + 20,
 y: heights[Math.floor(Math.random() * heights.length)],
 w: 32,
 h: 22
 });
 } else {
 const isDouble = Math.random() < 0.38;
 const h = isDouble ? 34 : (Math.random() < 0.5 ? 38 : 28);
 st.obstacles.push({
 type: 'cactus',
 variant: isDouble ? 'double' : 'single',
 x: W + 20,
 y: GROUND_Y - h,
 w: isDouble ? 32 : 18,
 h
 });
 }
 const minGap = Math.max(44, Math.floor(82 - st.speed * 2.4));
 st.nextSpawnIn = minGap + Math.floor(Math.random() * 42);
 }

 // Move & check collision
 const dinoBottom = GROUND_Y - st.dinoY;
 const dinoBox = st.isDucking
 ? { x: DINO_X + 4, y: dinoBottom - 20, w: 34, h: 18 }
 : { x: DINO_X + 6, y: dinoBottom - 36, w: 22, h: 33 };

 for (let i = st.obstacles.length - 1; i >= 0; i--) {
 const obs = st.obstacles[i];
 obs.x -= st.speed;
 if (obs.x + obs.w < -20) {
 st.obstacles.splice(i, 1);
 continue;
 }

 const obsBox = {
 x: obs.x + 3,
 y: obs.y + 3,
 w: Math.max(8, obs.w - 6),
 h: Math.max(8, obs.h - 5)
 };

 const hit =
 dinoBox.x < obsBox.x + obsBox.w &&
 dinoBox.x + dinoBox.w > obsBox.x &&
 dinoBox.y < obsBox.y + obsBox.h &&
 dinoBox.y + dinoBox.h > obsBox.y;

 if (hit) {
 st.status = 'gameover';
 st.isDucking = false;
 const finalScore = Math.floor(st.score);
 setScore(finalScore);
 setGameState('gameover');
 setHighScore(prev => {
 const best = Math.max(prev, finalScore);
 try {
 localStorage.setItem('bge_dino_highscore_v1', String(best));
 } catch {
 // ignore
 }
 return best;
 });
 break;
 }
 }
 }

 // Draw obstacles
 st.obstacles.forEach(obs => {
 if (obs.type === 'bird') {
 drawPtero(ctx, obs, st.frame, accentColor);
 } else {
 drawCactus(ctx, obs, GROUND_Y, darkMode ? '#34d399' : '#059669');
 }
 });

 // Draw Dino
 const dinoBottom = GROUND_Y - st.dinoY;
 drawPixelDino(
 ctx,
 DINO_X,
 dinoBottom,
 st.frame,
 st.isDucking,
 st.status === 'gameover',
 fgColor,
 bgFill
 );

 animId = requestAnimationFrame(loop);
 };

 animId = requestAnimationFrame(loop);
 return () => cancelAnimationFrame(animId);
 }, [darkMode, isOledMode]);

 return (
 <div className={`w-full max-w-xl mx-auto rounded-2xl border p-3.5 sm:p-4 shadow-lg select-none ${
 darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200'
 }`}>
 <div className="flex items-center justify-between gap-2 mb-2 px-1">
 <div className="flex items-center gap-2">
 <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-amber-400/20 text-amber-500 border border-amber-400/30">
 Várakozó minijáték
 </span>
 <span className={`text-[11px] hidden sm:inline ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Ugrás: Szóköz / ↑ / Koppintás
 </span>
 </div>
 <div className="flex items-center gap-3 font-mono text-xs sm:text-sm font-extrabold">
 {highScore > 0 && (
 <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
 HI {String(highScore).padStart(5, '0')}
 </span>
 )}
 <span className={darkMode ? 'text-amber-400' : 'text-slate-900'}>
 {String(score).padStart(5, '0')}
 </span>
 </div>
 </div>

 <div
 onPointerDown={(e) => {
 e.preventDefault();
 triggerJump();
 }}
 className={`relative rounded-xl overflow-hidden border cursor-pointer touch-none ${
 darkMode ? 'border-slate-700/80 bg-slate-950' : 'border-slate-200 bg-slate-50'
 }`}
 >
 <canvas
 ref={canvasRef}
 width={640}
 height={185}
 className="w-full h-auto block"
 />

 {gameState === 'idle' && (
 <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 backdrop-blur-[1px] p-2 text-center">
 <span className="px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold bg-amber-400 text-slate-950 shadow-md">
 Kattints vagy nyomj Szóközt az induláshoz!
 </span>
 </div>
 )}

 {gameState === 'gameover' && (
 <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[1.5px] p-3 text-center gap-2">
 <p className="text-sm sm:text-base font-black tracking-wider uppercase text-white">
 Game Over • {score} pont
 </p>
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 triggerJump();
 }}
 className="px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center gap-1.5 shadow-md transition cursor-pointer"
 >
 <RotateCcw className="w-3.5 h-3.5" /> Újra
 </button>
 </div>
 )}
 </div>

 <p className={`text-[11px] text-center mt-2 sm:hidden ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
 Koppints a játéktérre az ugráshoz!
 </p>
 </div>
 );
}
