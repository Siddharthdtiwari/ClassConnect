// Phone notifications for student logins (fees received, marked present/absent today, new test, new study material).
// No Firebase: the phone itself asks the server "anything new for me?" twice a day (first background wake-up after
// each time below) and whenever the app is opened, then shows normal phone notifications.
import { Platform, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as SecureStore from 'expo-secure-store';
import client from '../api/client';

const TASK = 'tuition-hub-check-updates';
export const DEFAULT_HOURS = [12, 21]; // 12 noon and 9 pm, phone's local time; the student can change them in More > Notifications
const OPEN_THROTTLE_MS = 15 * 60 * 1000; // opening the app checks too, but not more than every 15 minutes

const K = { since: 'upd_since', slot: 'upd_slot', last: 'upd_last', ids: 'upd_ids', hours: 'upd_hours' };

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

async function isStudent() {
  try {
    const raw = await get('userData');
    return !!raw && JSON.parse(raw).role === 'student';
  } catch { return false; }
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

export async function checkUpdates(reason: 'background' | 'open' | 'now') {
  try {
    if (Platform.OS === 'web' || !(await isStudent())) return;
    const now = Date.now();
    const slot = currentSlot(await getHours());
    if (reason === 'background') {
      if (!slot || (await get(K.slot)) === slot) return; // nothing due: no network call at all
    } else if (reason === 'open') {
      const last = Number((await get(K.last)) || 0);
      if (now - last < OPEN_THROTTLE_MS) return;
    }
    const since = await get(K.since);
    const res = await client.get('/student/updates', { params: since ? { since } : {}, timeout: 20000 });
    await set(K.last, String(now));
    if (slot) await set(K.slot, slot);
    if (res.data?.now) await set(K.since, String(res.data.now));

    let seen: string[] = [];
    try { seen = JSON.parse((await get(K.ids)) || '[]'); } catch { /* ignore */ }
    const fresh = (res.data?.items || []).filter((i: any) => !seen.includes(i.id));
    if (!fresh.length) return;
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status === 'granted') {
      for (const i of fresh) {
        await Notifications.scheduleNotificationAsync({ content: { title: i.title, body: i.body, data: { screen: i.screen } }, trigger: null });
      }
    }
    await set(K.ids, JSON.stringify([...fresh.map((i: any) => i.id), ...seen].slice(0, 40)));
  } catch {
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
    if (Platform.OS === 'web' || role !== 'student') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Updates', importance: Notifications.AndroidImportance.HIGH, lightColor: '#7c3aed' });
    }
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') await Notifications.requestPermissionsAsync();
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
    checkUpdates('open');
  } catch { /* background tasks unavailable: opening the app still checks */ }
}

export async function stopUpdates() {
  try {
    if (Platform.OS === 'web') return;
    await BackgroundTask.unregisterTaskAsync(TASK).catch(() => {});
    for (const k of Object.values(K)) await SecureStore.deleteItemAsync(k).catch(() => {});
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
