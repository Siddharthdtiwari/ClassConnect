import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { cget } from '../api/cache';

// What kind of faculty member is signed in: owner, admin or a plain teacher. Fees, reports and teacher accounts are for owner/admin only.
// The answer is remembered on the phone so the bottom bar is right from the first frame, then re-checked with the server.
const KEY = 'staffRole';
let known: string | null = null;
let listeners = new Set<(r: string | null) => void>();
const publish = (r: string | null) => { known = r; listeners.forEach((l) => l(r)); };

async function refresh() {
  try {
    if (Platform.OS !== 'web') {
      const raw = await SecureStore.getItemAsync('userData').catch(() => null);
      if (!raw || JSON.parse(raw).role !== 'teacher') return; // students never ask: the server would refuse
    }
    const r = await cget('/staff/me');
    const role = r.data?.role || 'teacher';
    publish(role);
    if (Platform.OS !== 'web') SecureStore.setItemAsync(KEY, role).catch(() => {});
  } catch { /* offline: keep what we remembered */ }
}

export function useStaffRole() {
  const [role, setRole] = useState<string | null>(known);
  useEffect(() => {
    listeners.add(setRole);
    if (!known) {
      (Platform.OS !== 'web' ? SecureStore.getItemAsync(KEY).catch(() => null) : Promise.resolve(null)).then((saved) => { if (saved && !known) publish(saved); });
      refresh();
    }
    return () => { listeners.delete(setRole); };
  }, []);
  const manager = role === 'owner' || role === 'admin';
  // Until we know (or if it cannot be found out), show everything: the server still refuses what is not allowed.
  return { role, isManager: role === null ? true : manager, isAdmin: role === null ? true : manager, known: role !== null };
}

// Call on sign-in and sign-out so one person's role never carries over to the next.
export const resetStaffRole = () => {
  known = null;
  listeners.forEach((l) => l(null));
  if (Platform.OS !== 'web') SecureStore.deleteItemAsync(KEY).catch(() => {});
};
