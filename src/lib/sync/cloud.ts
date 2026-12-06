// Supabase connection. Loaded on demand so people who never sign in don't download it,
// and so a cloud problem can never stop the app from rendering.
import { createClient } from '@supabase/supabase-js';
import { db } from '../db';
import { syncOnce, SyncState, type Item, type Remote } from './engine';

// The publishable key is meant to be public; row level security protects the data.
const client = createClient('https://mualvjwwmmklhkvqxwcb.supabase.co', 'sb_publishable_bRxu1GbBsvOY_3YZFEb_NQ_7tQg-Jxe', {
  auth: { storageKey: 'cq-auth', detectSessionInUrl: false }, // the URL hash belongs to the app router
});

const PAGE = 1000;

function remoteFor(userId: string): Remote {
  return {
    async pull(since) {
      // Look back a little so a write that committed late is not missed; repeats are harmless.
      const from = since ? new Date(Date.parse(since) - 30_000).toISOString() : undefined;
      const items: Item[] = [];
      let cursor = since;
      for (let at = 0; ; at += PAGE) {
        let q = client.from('cq_items').select('kind,key,data,deleted,updated_at').eq('user_id', userId);
        if (from) q = q.gt('updated_at', from);
        const { data, error } = await q.order('updated_at').order('kind').order('key').range(at, at + PAGE - 1);
        if (error) throw new Error(error.message);
        for (const { updated_at, ...item } of data) {
          items.push(item as Item);
          if (!cursor || Date.parse(updated_at) > Date.parse(cursor)) cursor = updated_at;
        }
        if (data.length < PAGE) return { items, cursor };
      }
    },
    async push(items) {
      for (let i = 0; i < items.length; i += 500) {
        const rows = items.slice(i, i + 500).map((x) => ({ ...x, user_id: userId }));
        const { error } = await client.from('cq_items').upsert(rows, { onConflict: 'user_id,kind,key' });
        if (error) throw new Error(error.message);
      }
    },
  };
}

const state = new SyncState();
let running: Promise<void> | null = null;

export async function currentEmail(): Promise<string | undefined> {
  return (await client.auth.getSession()).data.session?.user.email;
}

export function syncNow(): Promise<void> {
  running ??= (async () => {
    const user = (await client.auth.getSession()).data.session?.user;
    if (!user) return;
    const run = () => syncOnce(db, state, remoteFor(user.id), user.id);
    // one tab at a time
    if (navigator.locks) await navigator.locks.request('cq-sync', run);
    else await run();
  })().finally(() => (running = null));
  return running;
}

export async function signIn(email: string, password: string) {
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

/** Returns true if signed in straight away, false if an email confirmation is needed first. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
  if (error) throw new Error(error.message);
  return !!data.session;
}

export async function signOut() {
  await client.auth.signOut({ scope: 'local' });
}
