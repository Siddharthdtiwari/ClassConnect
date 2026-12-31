import React, { createContext, useContext, useState, useEffect } from 'react';
import { startUpdates, stopUpdates } from '../utils/push';
import { resetStaffRole } from '../hooks/useStaffRole';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { setCacheScope, prefetchFor, clearCache } from '../api/cache';

type UserRole = 'student' | 'teacher';

type User = {
  id: string;
  name: string;
  role: UserRole;
  [key: string]: any;
};

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  /** Every account signed in on this phone (a parent with 2-3 children keeps them all here). */
  accounts: User[];
  /** True while the login screen is open to add one more account. */
  adding: boolean;
  login: (token: string, userData: User) => Promise<void>;
  /** Signs out of the current account only. If others are saved, one of them opens next. */
  logout: () => Promise<void>;
  switchAccount: (id: string) => Promise<void>;
  startAdding: () => void;
  cancelAdding: () => void;
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Storage. "userToken"/"userData" always hold the ACTIVE account (the API client reads the token from there).
// Every account is also kept as its own entry ("acct_<id>"), with a list of ids in "acctIds".
// One small entry per account stays under the secure store's size limit.
const IDS = 'acctIds';
const store = {
  get: async (k: string): Promise<string | null> => (Platform.OS === 'web' ? localStorage.getItem(k) : SecureStore.getItemAsync(k).catch(() => null)),
  set: async (k: string, v: string) => { if (Platform.OS === 'web') localStorage.setItem(k, v); else await SecureStore.setItemAsync(k, v); },
  del: async (k: string) => { if (Platform.OS === 'web') localStorage.removeItem(k); else await SecureStore.deleteItemAsync(k).catch(() => {}); },
};
const readIds = async (): Promise<string[]> => { try { const v = JSON.parse((await store.get(IDS)) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const readAccount = async (id: string): Promise<{ token: string; user: User } | null> => { try { const v = JSON.parse((await store.get('acct_' + id)) || 'null'); return v?.token && v?.user ? v : null; } catch { return null; } };
const saveAccount = async (token: string, user: User) => {
  const id = String(user.id);
  await store.set('acct_' + id, JSON.stringify({ token, user }));
  const ids = await readIds();
  if (!ids.includes(id)) await store.set(IDS, JSON.stringify([...ids, id]));
};
const writeActive = async (token: string, user: User) => { await store.set('userToken', token); await store.set('userData', JSON.stringify(user)); };

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accounts, setAccounts] = useState<User[]>([]);
  const [adding, setAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadAccounts = async () => {
    const list: User[] = [];
    for (const id of await readIds()) { const a = await readAccount(id); if (a) list.push(a.user); }
    setAccounts(list);
    return list;
  };

  const activate = async (token: string, u: User) => {
    await stopUpdates(); // the "what is new" markers belong to one child; the next child starts fresh
    await writeActive(token, u);
    resetStaffRole();
    setCacheScope(String(u.id || ''));
    setUser(u);
    prefetchFor(u.role);
    startUpdates(u.role);
  };

  useEffect(() => {
    // Check for saved token and user on startup
    const bootstrapAsync = async () => {
      try {
        const token = await store.get('userToken');
        const userDataStr = await store.get('userData');

        if (token && userDataStr) {
          const u = JSON.parse(userDataStr);
          await saveAccount(token, u); // phones that were already signed in before this feature keep their account
          setCacheScope(String(u.id || ''));
          setUser(u);
          prefetchFor(u.role);
        }
        await loadAccounts();
      } catch (e) {
        console.error('Failed to load auth state', e);
      }
      setIsLoading(false);
    };

    bootstrapAsync();
  }, []);

  const login = async (token: string, userData: User) => {
    await saveAccount(token, userData);
    await activate(token, userData);
    setAdding(false);
    await loadAccounts();
  };

  const switchAccount = async (id: string) => {
    if (user && String(user.id) === String(id)) return;
    const a = await readAccount(String(id));
    if (a) await activate(a.token, a.user);
  };

  const logout = async () => {
    const leaving = user ? String(user.id) : '';
    if (leaving) {
      await store.del('acct_' + leaving);
      await store.set(IDS, JSON.stringify((await readIds()).filter((x) => x !== leaving)));
      clearCache(leaving);
    }
    const rest = await loadAccounts();
    if (rest.length) {
      const next = await readAccount(String(rest[0].id));
      if (next) { await activate(next.token, next.user); return; }
    }
    await stopUpdates();
    await store.del('userToken');
    await store.del('userData');
    resetStaffRole();
    setUser(null);
    setCacheScope('');
    clearCache();
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, accounts, adding, login, logout, switchAccount, startAdding: () => setAdding(true), cancelAdding: () => setAdding(false) }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
