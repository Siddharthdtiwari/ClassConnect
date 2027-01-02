import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { isOnline } from './network';
import { enqueue, registerSender, editPending } from './outbox';
import { applyOptimistic, flatBody } from './optimistic';
import { toast } from '../utils/toast';

// Tuition Hub backend (auth, students, fees, attendance, etc.).
// EXPO_PUBLIC_SOLUTIONS_API_URL points to the separate Solutions Hub backend — see solutions.tsx.
const API_URL = process.env.EXPO_PUBLIC_TUITIONHUB_API_URL || 'https://tuitionhub.vercel.app/api/v1';

/** The site the API belongs to (for public document links such as receipts). */
export const WEB_URL = API_URL.replace(/\/api\/v1\/?$/, '');

// Called when the server says the login is no longer valid (expired, password changed, account removed).
let onUnauthorized: ((sentToken: string | null) => void) | null = null;
export const setUnauthorizedHandler = (fn: ((sentToken: string | null) => void) | null) => { onUnauthorized = fn; };

const client = axios.create({
  baseURL: API_URL,
  timeout: 30000,
});

// Add a request interceptor to attach the JWT token
client.interceptors.request.use(
  async (config) => {
    let token = null;
    if (Platform.OS === 'web') {
      token = localStorage.getItem('userToken');
    } else {
      token = await SecureStore.getItemAsync('userToken');
    }
    // A check for another child on this phone names its own token; everything else uses the active account's.
    if ((config as any).__useToken) token = (config as any).__useToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    (config as any).__tok = token; // remembered so a late 401 for a previous account is not held against the current one
    return config;
  },
  (error) => Promise.reject(error)
);

// Batches always read in class order (Pre Primary, 1st, 2nd ... 10th), whatever order the server sends them in.
const batchRank = (n: string) => { const l = String(n || '').toLowerCase(); if (/pre|kg|nursery/.test(l)) return 0; const m = l.match(/\d+/); return m ? parseInt(m[0], 10) : 100; };
const sortBatchList = (a: any[]) => a.length > 1 && a.every((b) => b && typeof b === 'object' && 'name' in b)
  ? [...a].sort((x, y) => (batchRank(x.name) - batchRank(y.name)) || String(x.name).localeCompare(String(y.name), undefined, { numeric: true })) : a;
client.interceptors.response.use((res) => {
  const d = res?.data;
  // Some staff actions answer "200 OK" with { success: false, message } (the website's "redirect with an error").
  // Treat that as a failure, or the screen would say "Saved" when nothing was saved.
  if (d && typeof d === 'object' && d.success === false && !d.queued && String(res.config?.method || 'get').toLowerCase() !== 'get' && /^\/staff\//.test(String(res.config?.url || ''))) {
    const err: any = new Error(d.message || 'Could not save. Please try again.');
    err.response = { ...res, data: { ...d, error: d.error || d.message } };
    err.config = res.config;
    return Promise.reject(err);
  }
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    for (const k of ['batches', 'activeBatches']) if (Array.isArray(d[k])) d[k] = sortBatchList(d[k]);
  }
  return res;
}, (err) => {
  const url = String(err?.config?.url || '');
  if (err?.response?.status === 401 && !/^\/auth\//.test(url) && onUnauthorized) onUnauthorized((err.config as any)?.__tok || null);
  // The centre has switched this account off: say so once in plain words instead of a string of "could not load" errors.
  if (err?.response?.status === 403 && /deactivated/i.test(String(err?.response?.data?.error || err?.response?.data?.message || '')) && Date.now() - lastDeactivatedToast > 30000) {
    lastDeactivatedToast = Date.now();
    toast.show({ kind: 'error', title: 'This account is switched off', message: 'Please contact the centre.', duration: 6000 });
  }
  return Promise.reject(err);
});
let lastDeactivatedToast = 0;

// ── Offline + no-duplicates layer ──
// 1. The same save sent twice within a moment (a double tap) is sent once, and both taps get the same answer.
// 2. Offline: safe actions (attendance, marks, syllabus) are saved on the phone and sent later; everything else says it needs internet.
const baseAdapter = axios.getAdapter(client.defaults.adapter as any);
const inflight = new Map<string, Promise<any>>();
// Everything a teacher changes can wait for the internet, except things that only make sense live:
// signing in, online fee payment, AI paper generation, the Solutions service and the hand-over link to the website.
// Money, notices and bulk creates are live-only as well: a request that times out after the server already processed it would be
// sent a second time from the queue, and there is no guard against a double fee, salary entry or notice.
const LIVE_ONLY = [/^\/staff\/(finance|notices|fees|tests\/bulk-create)/, /^\/teacher\/(fees|bulk_save$|students\/bulk)/, /^\/auth\//, /^\/student\//, /^\/student-web\//, /^\/teacher\/ai\//, /^\/staff\/web-link/, /^\/app-version/, /^\/teacher\/(sso|logout)/, /^\/staff\/(attendance\/send-emails|scores\/notify|students\/[^/]+\/remark|fees\/delete|fees\/month-na|tests\/bulk-delete|materials\/repost-multiple|syllabus\/update-count)/];
// ^ emails and deletes with confirmation dialogs always run live, never queued for later
const canQueue = (url: string) => (/^\/(teacher|staff)\//.test(url) || /^\/student\/syllabus\/update$/.test(url)) && !LIVE_ONLY.some((r) => r.test(url) && !/^\/student\/syllabus\/update$/.test(url));
const isPending = (url: string) => /\/pending-/.test(url);

client.defaults.adapter = async (config: any) => {
  const method = String(config.method || 'get').toLowerCase();
  const url = String(config.url || '');
  if (config.__flush) return baseAdapter(config);

  // Reads: online answers are remembered; offline (or unreachable) the remembered answer is used, so every screen opens without internet.
  if (method === 'get') {
    const cache = require('./cache');
    const key = url + (config.params ? '?' + new URLSearchParams(config.params as any).toString() : '');
    const cacheable = !/pdf|download|ocr|sso/i.test(url) && (!config.responseType || config.responseType === 'json');
    const fromCache = async () => { const c = cacheable ? await cache.readCache(key) : null; return c ? ({ data: c.data, status: 200, statusText: 'OK (saved copy)', headers: {}, config, fromCache: true } as any) : null; };
    if (!isOnline()) {
      const c = await fromCache();
      if (c) return c;
      const err: any = new Error("You're offline and this has not been opened before.");
      err.offline = true; err.response = { status: 0, data: { error: "You're offline and this has not been opened before. Open it once with internet and it will work offline." } };
      throw err;
    }
    try {
      const res = await baseAdapter(config);
      if (cacheable && res?.status === 200) cache.writeCache(key, res.data);
      return res;
    } catch (e: any) {
      if (!e?.response) { const c = await fromCache(); if (c) return c; }
      throw e;
    }
  }

  if (!isOnline()) {
    if (canQueue(url)) {
      const isForm = typeof FormData !== 'undefined' && config.data instanceof FormData;
      const form: [string, any][] | undefined = isForm ? ((config.data as any)._parts || []).map(([k, v]: [string, any]) => [k, v]) : undefined;
      const body = isForm ? '{}' : config.data;
      const b = flatBody(body, form);
      // A change to something that was itself only created offline edits the waiting "create" instead.
      if (isPending(url)) {
        const tempId = (url.match(/pending-[\w-]+/) || [''])[0];
        const isDelete = method === 'delete' || /\/delete\//.test(url);
        await editPending(tempId, (it) => {
          if (isDelete) return null;
          const merged = { ...flatBody(it.body, it.form), ...b };
          return it.form ? { ...it, form: Object.entries(merged).map(([k, v]) => [k, v] as [string, any]) } : { ...it, body: JSON.stringify(merged) };
        });
        await applyOptimistic(isDelete ? 'delete' : method, url.replace(/\/(delete|lock)\/?.*$/, ''), b);
      } else {
        const tempId = await applyOptimistic(method, url, b);
        await enqueue(method, url, body, { form, tempId });
      }
      toast.show({ kind: 'info', title: 'Saved on this phone', message: 'It will be sent when you are back online.', duration: 3500 });
      return { data: { success: true, queued: true, message: 'Saved on this phone. It will be sent when you are back online.' }, status: 200, statusText: 'Queued', headers: {}, config } as any;
    }
    const err: any = new Error("You're offline. This needs an internet connection.");
    err.offline = true;
    err.response = { status: 0, data: { error: "You're offline. This needs an internet connection." } };
    throw err;
  }

  const isForm = typeof FormData !== 'undefined' && config.data instanceof FormData;
  const key = `${method} ${url} ${isForm ? '' : String(config.data)}`;
  const hit = inflight.get(key);
  if (hit) return hit;
  const p = baseAdapter(config);
  inflight.set(key, p);
  const clear = () => setTimeout(() => inflight.delete(key), 1500);
  p.then(clear, clear);
  return p;
};

registerSender(async (it) => {
  if (it.form) {
    const fd = new FormData();
    it.form.forEach(([k, v]) => fd.append(k, v as any));
    return client.request({ method: it.method as any, url: it.url, data: fd, __flush: true } as any);
  }
  return client.request({ method: it.method as any, url: it.url, data: it.body, headers: { 'Content-Type': 'application/json' }, __flush: true } as any);
});

export default client;
