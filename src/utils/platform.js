export function playNotificationChime() {
 try {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(659.25, now);
  osc.frequency.setValueAtTime(880, now + 0.11);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
 } catch {
  // ignore audio autoplay restrictions
 }
}

export function detectInAppBrowser() {
 if (typeof navigator === 'undefined') return null;
 const ua = navigator.userAgent || navigator.vendor || window.opera || '';
 if (/Instagram/i.test(ua)) return 'Instagram';
 if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return 'Messenger / Facebook';
 if (/TikTok|BytedanceWebview|Musical_ly/i.test(ua)) return 'TikTok';
 if (/Snapchat/i.test(ua)) return 'Snapchat';
 if (/;\s*wv\)/i.test(ua)) return 'alkalmazáson belüli';
 return null;
}

export function detectMobilePlatform() {
 if (typeof navigator === 'undefined') return { isMobile: false, isIOS: false, isAndroid: false };
 const ua = navigator.userAgent || navigator.vendor || window.opera || '';
 const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
 const isAndroid = /Android/i.test(ua);
 const isMobile = isIOS || isAndroid || /webOS|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
 return { isMobile, isIOS, isAndroid };
}

export function checkIsInstalledPwa() {
 if (typeof window === 'undefined') return false;
 const isStandaloneMedia = window.matchMedia && (
 window.matchMedia('(display-mode: standalone)').matches ||
 window.matchMedia('(display-mode: fullscreen)').matches ||
 window.matchMedia('(display-mode: minimal-ui)').matches
 );
 const isNavigatorStandalone = window.navigator && window.navigator.standalone === true;
 const isMarkedInstalled = (() => {
 try {
 return localStorage.getItem('bge_pwa_installed') === 'true';
 } catch {
 return false;
 }
 })();
 return Boolean(isStandaloneMedia || isNavigatorStandalone || isMarkedInstalled);
}
