// Changes made while offline are kept on the phone and sent, in order, as soon as the internet is back.
// Only safe, repeatable actions are queued (attendance, marks, syllabus). Money and account actions need to be online.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { onNetwork, isOnline } from './network';
import { toast } from '../utils/toast';

export interface OutboxItem { userId?: string; id: string; method: string; url: string; body: string; at: number; label: string; form?: [string, any][]; tempId?: string }
const KEY = 'outbox:v1';
let items: OutboxItem[] = [];
let loaded = false;
let flushing = false;
let activeUser = '';
let sender: ((it: OutboxItem) => Promise<any>) | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const registerSender = (fn: (it: OutboxItem) => Promise<any>) => { sender = fn; };
export const subscribeOutbox = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Who is signed in. Waiting changes belong to the person who made them and are only ever sent while that person is signed in. */
export const setOutboxUser = (id: string) => { activeUser = id || ''; emit(); };
const mine = (it: OutboxItem) => !!activeUser && (!it.userId || it.userId === activeUser);
export const pendingCount = () => items.filter(mine).length;
export const isSyncing = () => flushing;

async function load() {
  if (loaded) return;
  try { items = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]'); } catch { items = []; }
  loaded = true; emit();
}
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});

const labelFor = (url: string, method = '') => {
  const act = /^post$/i.test(method) && !/\/[0-9a-f]{24}/.test(url) ? 'New ' : /^delete$/i.test(method) ? 'Delete ' : 'Edit ';
  const what = /attendance/.test(url) ? 'attendance' : /scores/.test(url) ? 'marks' : /syllabus/.test(url) ? 'syllabus' : /fees|bulk_fees/.test(url) ? 'fee payment' : /students/.test(url) ? 'student' : /tests/.test(url) ? 'test' : /materials/.test(url) ? 'study material' : /timetable/.test(url) ? 'exam' : /teachers/.test(url) ? 'teacher' : /batches/.test(url) ? 'batch' : 'change';
  return /attendance|marks|syllabus|fee payment/.test(what) ? what.charAt(0).toUpperCase() + what.slice(1) : act + what;
};

export async function enqueue(method: string, url: string, body: any, extra: { form?: [string, any][]; tempId?: string } = {}) {
  await load();
  items.push({ userId: activeUser, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, method, url, body: typeof body === 'string' ? body : JSON.stringify(body ?? {}), at: Date.now(), label: labelFor(url, method), ...extra });
  await save(); emit();
}

export async function listOutbox() { await load(); return items.filter(mine); }
export async function discardOutboxItem(id: string) { await load(); items = items.filter((i) => i.id !== id); await save(); emit(); }

/** Changing or deleting something that was only created offline: change the waiting "create" instead of asking the server about an id it has never seen. */
export async function editPending(tempId: string, apply: (it: OutboxItem) => OutboxItem | null) {
  await load();
  const i = items.findIndex((x) => x.tempId === tempId);
  if (i < 0) return false;
  const next = apply(items[i]);
  if (next) items[i] = next; else items.splice(i, 1);
  await save(); emit();
  return true;
}

function findId(d: any): string | undefined {
  if (!d || typeof d !== 'object') return undefined;
  if (typeof d._id === 'string') return d._id;
  for (const k of Object.keys(d)) { const v = d[k]; if (v && typeof v === 'object' && !Array.isArray(v) && typeof v._id === 'string') return v._id; }
  return undefined;
}

export async function flushOutbox() {
  await load();
  if (flushing || !sender || !items.some(mine) || !isOnline()) return;
  flushing = true; emit();
  let sent = 0;
  try {
    while (items.some(mine)) {
      const it = items.find(mine)!;
      try {
        const res = await sender(it);
        items = items.filter((x) => x !== it); sent++;
        // The server gave the new item its real id: use it in the changes still waiting that mention the temporary one.
        if (it.tempId) {
          const real = findId(res?.data);
          if (real) items = items.map((x) => ({ ...x, url: x.url.split(it.tempId!).join(real), body: x.body.split(it.tempId!).join(real), form: x.form?.map(([k, v]) => [k, typeof v === 'string' ? v.split(it.tempId!).join(real) : v] as [string, any]) }));
        }
        await save(); emit();
      }
      catch (e: any) {
        if (!e?.response || e.response.status === 401) break;      // no connection, or signed out: keep it and try again later
        items = items.filter((x) => x !== it); await save(); emit(); // the server refused it: drop it and say so
        toast.show({ kind: 'error', title: `${it.label} could not be saved`, message: e.response?.data?.error || e.response?.data?.message || 'The server refused this change.' });
      }
    }
  } finally { flushing = false; emit(); }
  if (sent) toast.show({ kind: 'success', title: `${sent} change${sent === 1 ? '' : 's'} synced`, message: 'Everything saved offline is now on the server.' });
}

export function initOutbox() {
  load().then(() => flushOutbox());
  const off = onNetwork((o) => { if (o) flushOutbox(); });
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') flushOutbox(); });
  return () => { off(); sub.remove(); };
}
