// Decides when to sync, and holds the status shown in Settings.
import { useSyncExternalStore } from 'react';

export interface SyncStatus {
  email?: string;
  busy: boolean;
  last?: number;
  error?: string;
}

let status: SyncStatus = { busy: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch };
  listeners.forEach((f) => f());
};

export const useSyncStatus = () =>
  useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => status);

const load = () => import('./cloud');
const signedIn = () => {
  try {
    return !!localStorage.getItem('cq-auth');
  } catch {
    return false;
  }
};

/** Show who is signed in even when offline, where no sync runs. */
export async function showAccount() {
  if (!signedIn()) return;
  try {
    set({ email: await (await load()).currentEmail() });
  } catch {
    /* the next sync reports errors */
  }
}

export async function runSync() {
  set({ busy: true });
  try {
    const cloud = await load();
    const email = await cloud.currentEmail();
    set({ email });
    if (email) {
      await cloud.syncNow();
      set({ last: Date.now(), error: undefined });
    }
  } catch (e) {
    set({ error: e instanceof Error ? e.message : String(e) });
  } finally {
    set({ busy: false });
  }
}

export async function signInAndSync(email: string, password: string, create: boolean): Promise<boolean> {
  const cloud = await load();
  if (create) {
    if (!(await cloud.signUp(email, password))) return false;
  } else await cloud.signIn(email, password);
  await runSync();
  return true;
}

export async function signOutOfSync() {
  await (await load()).signOut();
  set({ email: undefined, last: undefined, error: undefined });
}

/** Sync on open, every 30s while visible, when leaving the tab and when back online. */
export function startAutoSync(): () => void {
  const go = () => {
    if (signedIn() && navigator.onLine) void runSync();
  };
  const timer = setInterval(() => document.visibilityState === 'visible' && go(), 30_000);
  document.addEventListener('visibilitychange', go);
  window.addEventListener('online', go);
  go();
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', go);
    window.removeEventListener('online', go);
  };
}
