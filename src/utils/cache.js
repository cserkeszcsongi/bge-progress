import {
  TEMPLATES_CACHE_KEY,
  RELEASES_CACHE_KEY,
  NOTICEBOARD_CACHE_KEY,
  STATS_CACHE_KEY
} from '../data/constants';

export function readLocalCache(key, ttlMs) {
 try {
 const raw = localStorage.getItem(key);
 if (!raw) return null;
 const parsed = JSON.parse(raw);
 if (!parsed || typeof parsed.ts !== 'number' || !Array.isArray(parsed.data)) return null;
 if (Date.now() - parsed.ts > ttlMs) return null;
 return parsed.data;
 } catch {
 return null;
 }
}

export function readLocalCacheAny(key, ttlMs) {
 try {
 const raw = localStorage.getItem(key);
 if (!raw) return null;
 const parsed = JSON.parse(raw);
 if (!parsed || typeof parsed.ts !== 'number' || !('data' in parsed)) return null;
 if (typeof ttlMs === 'number' && Date.now() - parsed.ts > ttlMs) return null;
 return parsed.data;
 } catch {
 return null;
 }
}

export function writeLocalCache(key, data) {
 try {
 localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
 } catch {
 try {
 localStorage.removeItem(TEMPLATES_CACHE_KEY);
 localStorage.removeItem(RELEASES_CACHE_KEY);
 localStorage.removeItem(NOTICEBOARD_CACHE_KEY);
 localStorage.removeItem(STATS_CACHE_KEY);
 localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
 } catch {
 // ignore
 }
 }
}

export function clearLocalCachesByPrefix(prefix = 'bge_cache_') {
 try {
 const keysToRemove = [];
 for (let i = 0; i < localStorage.length; i++) {
 const key = localStorage.key(i);
 if (key && key.startsWith(prefix)) {
 keysToRemove.push(key);
 }
 }
 keysToRemove.forEach((key) => {
 try {
 localStorage.removeItem(key);
 } catch {
 // ignore
 }
 });
 } catch {
 // ignore
 }
}
