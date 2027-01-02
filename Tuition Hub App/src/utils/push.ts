// Phone notifications for student logins (fees received, marked present/absent today, new test, new study material).
// No Firebase: the phone itself asks the server "anything new for me?" twice a day (first background wake-up after
// each time below) and whenever the app is opened, then shows normal phone notifications.
import { Platform, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import client from '../api/client';

const TASK = 'tuition-hub-check-updates';
export const DEFAULT_HOURS = [12, 21]; // 12 noon and 9 pm, phone's local time; the student can change them in More > Notifications
const OPEN_THROTTLE_MS = 15 * 60 * 1000; // opening the app checks too, but not more than every 15 minutes

const K = { diag: 'upd_diag', since: 'upd_since', slot: 'upd_slot', last: 'upd_last', ids: 'upd_ids', hours: 'upd_hours' };
// "What is new" markers are kept per child, so each child on the phone is checked (and notified) on their own.
const sinceKey = (id: string) => `${K.since}_${id}`;
const idsKey = (id: string) => `${K.ids}_${id}`;

// Every account signed in on this phone (the active one is always included).
async function savedAccounts(): Promise<{ id: string; token: string; role: 'student' | 'teacher'; name: string }[]> {
  const out: { id: string; token: string; role: 'student' | 'teacher'; name: string }[] = [];
  try {
    const ids: string[] = JSON.parse((await get('acctIds')) || '[]');
    for (const id of Array.isArray(ids) ? ids : []) {
      const a = JSON.parse((await get('acct_' + id)) || 'null');
      const r = a?.user?.role;
      if (a?.token && (r === 'student' || r === 'teacher')) out.push({ id: String(id), token: a.token, role: r, name: String(a.user?.name || '') });
    }
  } catch { /* fall back to the active account below */ }
  if (!out.length) {
    try {
      const token = await get('userToken'); const u = JSON.parse((await get('userData')) || 'null');
      if (token && (u?.role === 'student' || u?.role === 'teacher')) out.push({ id: String(u.id || 'active'), token, role: u.role, name: String(u.name || '') });
    } catch { /* nobody signed in */ }
  }
  return out;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const get = (k: string) => SecureStore.getItemAsync(k).catch(() => null);
const set = (k: string, v: string) => SecureStore.setItemAsync(k, v).catch(() => {});

// The slot we are "in": e.g. after 6 pm it is today's 18:00 slot, between 10 am and 6 pm it is today's 10:00 slot.
function currentSlot(hours: number[], now = new Date()): string | null {
  const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const passed = hours.filter((h) => now.getHours() >= h);
  return passed.length ? `${day}@${passed[passed.length - 1]}` : null;
}

async function roleOf(): Promise<'student' | 'teacher' | null> {
  try {
    const raw = await get('userData');
    const r = raw ? JSON.parse(raw).role : null;
    return r === 'student' || r === 'teacher' ? r : null;
  } catch { return null; }
}

// "1.0.1" is newer than "1.0.0"
const parts = (v: string) => String(v || '0').split('.').map((n) => parseInt(n, 10) || 0);
const isOlder = (a: string, b: string) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };

// Is a newer app waiting on the website? Announced once per version, in the same twice-a-day check as everything else.
async function appUpdateItem() {
  try {
    const { data } = await client.get('/app-version', { timeout: 15000 });
    const mine = Constants.expoConfig?.version || '1.0.0';
    if (!data?.url || !data?.latest || !isOlder(mine, data.latest)) return null;
    // Let the in-app update popup run at the next start instead of waiting for its own timer.
    await SecureStore.deleteItemAsync('upd_version_check').catch(() => {});
    return { id: 'appupd-' + data.latest, title: 'App update available', body: `Version ${data.latest} is ready. Open the app to update.`, screen: 'update' };
  } catch { return null; }
}

export async function getHours(): Promise<number[]> {
  try {
    const h = JSON.parse((await get(K.hours)) || 'null');
    if (Array.isArray(h) && h.length === 2 && h.every((x) => Number.isInteger(x) && x >= 0 && x <= 23)) return [...h].sort((a, b) => a - b);
  } catch { /* fall through */ }
  return DEFAULT_HOURS;
}

export async function setHours(first: number, second: number) {
  await set(K.hours, JSON.stringify([first, second].sort((a, b) => a - b)));
  await SecureStore.deleteItemAsync(K.slot).catch(() => {}); // new times start fresh
}

export function formatHour(h: number) {
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
}

// What the last check did, shown in More > Notifications, so a quiet background run can be explained.
async function diag(reason: string, outcome: string) {
  console.log('[updates]', reason, outcome);
  let list: any[] = [];
  try { const old = JSON.parse((await get(K.diag)) || '[]'); list = Array.isArray(old) ? old : [old]; } catch { /* start fresh */ }
  await set(K.diag, JSON.stringify([{ at: Date.now(), reason, outcome }, ...list].slice(0, 8)));
}
export async function getDiag(): Promise<{ at: number; reason: string; outcome: string }[]> {
  try { const d = JSON.parse((await get(K.diag)) || '[]'); return Array.isArray(d) ? d : [d]; } catch { return []; }
}

export async function checkUpdates(reason: 'background' | 'open' | 'now') {
  if (reason !== 'background') await diag(reason, 'started');
  try {
    const role = await roleOf();
    if (Platform.OS === 'web' || !role) { if (reason !== 'background') await diag(reason, 'skipped: not signed in'); return; }
    const now = Date.now();
    const slot = currentSlot(await getHours());
    if (reason === 'background') {
      if (!slot || (await get(K.slot)) === slot) { return; } // nothing due: no network call at all
    } else if (reason === 'open') {
      const last = Number((await get(K.last)) || 0);
      if (now - last < OPEN_THROTTLE_MS) { await diag(reason, 'skipped: checked less than 15 minutes ago'); return; }
    }
    // Students: fees received, attendance, new tests and materials, notices. Staff: fees paid online and the attendance reminder.
    // Every account on the phone is asked, so a parent with two children hears about both.
    const accts = await savedAccounts();
    const perAccount: { acct: { id: string; name: string }; items: any[]; nowStamp: string | null }[] = [];
    for (const a of accts) {
      try {
        // Phones updated from an older version keep their old markers for the account that was active then.
        const active = (await get('userToken')) === a.token;
        const since = (await get(sinceKey(a.id))) || (active ? await get(K.since) : null);
        const res = await client.get(a.role === 'student' ? '/student/updates' : '/teacher/updates', { params: since ? { since } : {}, timeout: 20000, __useToken: a.token } as any);
        perAccount.push({ acct: a, items: res.data?.items || [], nowStamp: res.data?.now ? String(res.data.now) : null });
      } catch (e: any) {
        if (!accts.length || accts.length === 1) throw e; // a single account behaves as before; with several, one failing child must not hide the others
      }
    }
    await set(K.last, String(now));
    if (slot) await set(K.slot, slot);
    const upd = await appUpdateItem();

    const perm = await Notifications.getPermissionsAsync();
    let activeId = '';
    try { activeId = String(JSON.parse((await get('userData')) || 'null')?.id || ''); } catch { /* none */ }
    let shown = 0, found = 0;
    for (let n = 0; n < perAccount.length; n++) {
      const { acct, items, nowStamp } = perAccount[n];
      let apiItems = items;
      if (upd && n === 0) apiItems = [...apiItems, upd];
      let seen: string[] = [];
      try { seen = JSON.parse((await get(idsKey(acct.id))) || (acct.id === activeId ? ((await get(K.ids)) || '[]') : '[]')); } catch { /* ignore */ }
      const fresh = apiItems.filter((i: any) => !seen.includes(i.id));
      found += fresh.length;
      // Notifications switched off: keep the items unseen so they show as soon as they are switched on again.
      if (perm.status !== 'granted') continue;
      for (const i of fresh) {
        const title = accts.length > 1 && acct.name && i.screen !== 'update' ? `${acct.name}: ${i.title}` : i.title;
        await Notifications.scheduleNotificationAsync({ content: { title, body: i.body, data: { screen: i.screen } }, trigger: null });
        shown++;
      }
      if (fresh.length) await set(idsKey(acct.id), JSON.stringify([...fresh.map((i: any) => i.id), ...seen].slice(0, 40)));
      if (nowStamp) await set(sinceKey(acct.id), nowStamp);
    }
    if (!found) { await diag(reason, 'checked: nothing new'); return; }
    if (perm.status !== 'granted') { await diag(reason, 'found ' + found + ' new, but notifications are switched off for the app'); return; }
    await diag(reason, 'showed ' + shown + ' notification' + (shown === 1 ? '' : 's'));
  } catch (e: any) {
    await diag(reason, 'error: ' + String(e?.message || e).slice(0, 120));
    // offline or server error: try again at the next wake-up
  }
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(TASK, async () => {
    await checkUpdates('background');
    return BackgroundTask.BackgroundTaskResult.Success;
  });
}

// Call when a student is signed in.
export async function startUpdates(role?: string) {
  try {
    if (Platform.OS === 'web' || (role !== 'student' && role !== 'teacher')) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Updates', importance: Notifications.AndroidImportance.HIGH, lightColor: '#7c3aed' });
    }
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') await Notifications.requestPermissionsAsync();
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
    checkUpdates('open');
  } catch { /* background tasks unavailable: opening the app still checks */ }
}

// Signing out of one child only forgets that child's markers. With nobody left, the check is switched off too.
// The chosen notification times are the person's setting and are kept.
export async function stopUpdates(leavingId?: string, everyone = true) {
  try {
    if (Platform.OS === 'web') return;
    if (leavingId) { await SecureStore.deleteItemAsync(sinceKey(leavingId)).catch(() => {}); await SecureStore.deleteItemAsync(idsKey(leavingId)).catch(() => {}); }
    if (!everyone) return;
    await BackgroundTask.unregisterTaskAsync(TASK).catch(() => {});
    for (const k of Object.values(K)) { if (k !== K.hours) await SecureStore.deleteItemAsync(k).catch(() => {}); }
  } catch { /* ignore */ }
}

// Check again whenever the app comes back to the foreground.
export function watchForeground() {
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') checkUpdates('open'); });
  return () => sub.remove();
}

// Where each notification opens when tapped.
export function routeFor(screen?: string): string | null {
  switch (screen) {
    case 'fees': return '/(tabs)/fees';
    case 'attendance': return '/(tabs)/attendance';
    case 'scores': return '/(tabs)/tests';
    case 'content': return '/(tabs)/content';
    default: return '/(tabs)/dashboard';
  }
}
