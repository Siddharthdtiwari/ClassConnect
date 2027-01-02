// Stale-while-revalidate for GET requests.
// The last answer for each address is kept on the phone (and in memory), so a screen can paint instantly
// and then quietly swap in the fresh answer. Cached data is scoped to the signed-in user and wiped on logout.
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from './client';

const PREFIX = 'c1:';
const mem = new Map<string, { at: number; data: any }>();
let scope = '';

export function setCacheScope(userId: string) { scope = userId || ''; }

const k = (url: string) => `${PREFIX}${scope}:${url}`;

export async function readCache(url: string): Promise<{ at: number; data: any } | null> {
  const key = k(url);
  const m = mem.get(key);
  if (m) return m;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    mem.set(key, v);
    return v;
  } catch { return null; }
}

export function writeCache(url: string, data: any) {
  const entry = { at: Date.now(), data };
  const key = k(url);
  mem.set(key, entry);
  AsyncStorage.setItem(key, JSON.stringify(entry)).catch(() => {});
}

/** Rewrites every remembered answer (this user's) through fn(url, data); fn returns new data, or undefined to leave it alone. */
export async function patchAll(fn: (url: string, data: any) => any) {
  try {
    const prefix = `${PREFIX}${scope}:`;
    const keys = (await AsyncStorage.getAllKeys()).filter((x) => x.startsWith(prefix));
    for (const key of keys) {
      const entry = await readCacheKey(key);
      if (!entry) continue;
      const next = fn(key.slice(prefix.length), JSON.parse(JSON.stringify(entry.data)));
      if (next === undefined) continue;
      const v = { at: entry.at, data: next };
      mem.set(key, v);
      AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});
    }
  } catch { /* best effort */ }
}
async function readCacheKey(key: string) {
  const m = mem.get(key);
  if (m) return m;
  try { const raw = await AsyncStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

// With a user id, clears only that person's saved copies (one child leaving the phone); without, everything.
export async function clearCache(userId?: string) {
  const prefix = userId ? `${PREFIX}${userId}:` : PREFIX;
  for (const key of [...mem.keys()]) if (key.startsWith(prefix)) mem.delete(key);
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((x) => x.startsWith(prefix)));
  } catch {}
}

/**
 * Calls onData with the cached answer straight away (if there is one), then again with the fresh answer.
 * Resolves when the network request finishes. If the network fails but we had a cached answer, it stays silent.
 * `maxAge` (ms): if the cached answer is younger than that, the network request is skipped.
 */
export async function swrGet<T = any>(url: string, onData: (data: T, fromCache: boolean) => void, maxAge = 0): Promise<void> {
  const cached = await readCache(url);
  if (cached) {
    onData(cached.data, true);
    if (maxAge && Date.now() - cached.at < maxAge) return;
  }
  try {
    const res = await client.get(url);
    writeCache(url, res.data);
    onData(res.data, false);
  } catch (e: any) {
    if (!cached || e?.response?.status === 401) throw e; // a dead login is reported, not hidden behind the saved copy
  }
}

/** Fire-and-forget: warm the cache for the screens a user lands on first. */
export function prefetchFor(role: 'student' | 'teacher') {
  // Everything a person can open from the menu, so the whole app is usable later without internet.
  const urls = role === 'student'
    ? ['/student/dashboard', '/student/attendance', '/student/scores', '/student/fees', '/student/content', '/student/timetable', '/student/syllabus', '/student/leaderboard', '/student/profile', '/student-web/take-test']
    : ['/staff/me', '/teacher/dashboard', '/teacher/attendance', '/teacher/tests', '/teacher/fees', '/teacher/batches', '/teacher/students', '/teacher/materials', '/teacher/timetable', '/teacher/syllabus', '/teacher/teachers', '/teacher/profile', '/staff/leaderboard'];
  urls.forEach((u, i) => { setTimeout(() => { client.get(u).then((r) => writeCache(u, r.data)).catch(() => {}); }, i * 250); });
}

/**
 * Like client.get, but works offline: a good answer is remembered, and if the phone is offline (or the server cannot be reached)
 * the last remembered answer is returned instead. Use it where a screen only needs the data once.
 */
export async function cget(url: string): Promise<{ data: any; stale?: boolean }> {
  const { isOnline } = require('./network');
  if (!isOnline()) {
    const c = await readCache(url);
    if (c) return { data: c.data, stale: true };
    const e: any = new Error("You're offline and this has not been opened before.");
    e.response = { status: 0, data: { error: "You're offline and this has not been opened before." } };
    throw e;
  }
  try {
    const res = await client.get(url);
    writeCache(url, res.data);
    return { data: res.data };
  } catch (e: any) {
    if (e?.response) throw e;
    const c = await readCache(url);
    if (c) return { data: c.data, stale: true };
    throw e;
  }
}
