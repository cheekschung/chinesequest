// Three-way sync: this device, the cloud, and what both looked like after the last sync ("base").
// Comparing against base finds every local change (including clear() and bulk edits)
// without touching any of the app's write paths.
import Dexie, { type Table } from 'dexie';
import type { QuestDB } from '../db';
import type { Attempt, Profile, Session, VocabSet, Word } from '../../types';
import { mergeProfile, mergeWord, stable } from './merge';

export type Kind = 'words' | 'sets' | 'attempts' | 'sessions' | 'snapshots' | 'profile';
const KINDS: Kind[] = ['words', 'sets', 'attempts', 'sessions', 'snapshots', 'profile'];

export interface Item {
  kind: Kind;
  key: string;
  data: any;
  deleted: boolean;
}
export interface Remote {
  /** Rows changed since the cursor (everything when undefined), plus the next cursor. */
  pull(since?: string): Promise<{ items: Item[]; cursor?: string }>;
  push(items: Item[]): Promise<void>;
}

export class SyncState extends Dexie {
  base!: Table<{ id: string; hash: string }, string>;
  meta!: Table<{ id: 'me'; userId: string; cursor?: string }, string>;
  constructor(name = 'chinesequest-sync') {
    super(name);
    this.version(1).stores({ base: 'id', meta: 'id' });
  }
}

// attempts and sessions use per-device auto-increment ids, so they are keyed by content instead.
function keyOf(kind: Kind, r: any): string {
  if (kind === 'attempts') {
    const a = r as Attempt;
    return [a.ts, a.mode, a.wordId ?? a.sentenceId ?? a.tone ?? '', a.skill ?? ''].join(':');
  }
  if (kind === 'sessions') return `${(r as Session).start}:${(r as Session).mode}`;
  if (kind === 'snapshots') return r.day;
  return r.id;
}

const autoId = (kind: Kind) => kind === 'attempts' || kind === 'sessions';
const idOf = (kind: Kind, key: string) => `${kind}/${key}`;

/** localId is the Dexie primary key; data is what goes to the cloud. */
type Local = { kind: Kind; key: string; data: any; localId: any };

async function readLocal(db: QuestDB): Promise<Map<string, Local>> {
  const out = new Map<string, Local>();
  await db.transaction('r', KINDS.map((k) => db.table(k)), async () => {
    for (const kind of KINDS) {
      for (const row of await db.table(kind).toArray()) {
        let data = row;
        if (autoId(kind)) {
          const { id: _drop, ...rest } = row;
          data = rest;
        }
        const key = keyOf(kind, data);
        out.set(idOf(kind, key), { kind, key, data, localId: autoId(kind) ? row.id : key });
      }
    }
  });
  return out;
}

/** A device nobody has studied on: only the seeded sample words and a default profile. */
function isPristine(local: Map<string, Local>): boolean {
  for (const l of local.values()) {
    if (l.kind === 'attempts' || l.kind === 'sessions' || l.kind === 'sets') return false;
    if (l.kind === 'words' && (!(l.data as Word).isSample || (l.data as Word).progress.lastStudied || (l.data as Word).favorite)) return false;
    if (l.kind === 'profile' && (l.data as Profile).xp > 0) return false;
  }
  return true;
}

/** Each device seeds its sample words with random ids. Fold local copies into the cloud ones. */
async function adoptRemoteSampleIds(db: QuestDB, items: Item[]) {
  const sig = (w: Word) => `${w.hanzi}|${w.pinyin}`;
  const cloud = new Map<string, Word>();
  for (const i of items) if (i.kind === 'words' && !i.deleted && i.data.isSample) cloud.set(sig(i.data), i.data);
  if (!cloud.size) return;
  await db.transaction('rw', [db.words, db.attempts, db.sets], async () => {
    const ids = new Map<string, string>();
    for (const w of await db.words.toArray()) {
      const twin = w.isSample ? cloud.get(sig(w)) : undefined;
      if (!twin || twin.id === w.id) continue;
      ids.set(w.id, twin.id);
      await db.words.delete(w.id);
      await db.words.put({ ...mergeWord(w, twin), id: twin.id });
    }
    await db.attempts.toCollection().modify((a) => {
      if (a.wordId && ids.has(a.wordId)) a.wordId = ids.get(a.wordId);
    });
    await db.sets.toCollection().modify((s: VocabSet) => {
      s.wordIds = s.wordIds.map((x) => ids.get(x) ?? x);
    });
  });
}

function merge(kind: Kind, local: any, remote: any): any {
  if (kind === 'profile') return { ...mergeProfile(local, remote), seeded: true };
  if (kind === 'words') return mergeWord(local, remote);
  if (kind === 'sets') return { ...local, wordIds: Array.from(new Set([...local.wordIds, ...remote.wordIds])) };
  return local;
}

export async function syncOnce(db: QuestDB, state: SyncState, remote: Remote, userId: string): Promise<{ pushed: number; pulled: number }> {
  let meta = await state.meta.get('me');
  if (meta && meta.userId !== userId) {
    await state.base.clear();
    meta = undefined;
  }
  const { items, cursor } = await remote.pull(meta?.cursor);
  const cloud = new Map(items.map((i) => [idOf(i.kind, i.key), i]));
  const base = new Map((await state.base.toArray()).map((b) => [b.id, b.hash]));

  let local = await readLocal(db);
  let replace = false;
  if (!meta && items.some((i) => i.kind === 'profile' && !i.deleted)) {
    // First sync on this device with progress already in the cloud.
    if (isPristine(local)) replace = true;
    else {
      await adoptRemoteSampleIds(db, items);
      local = await readLocal(db);
    }
  }

  const apply: { id: string; kind: Kind; key: string; before?: Local; data?: any }[] = [];
  const push: Item[] = [];
  const nextBase = new Map<string, string | undefined>(); // undefined = forget

  for (const id of new Set([...local.keys(), ...base.keys(), ...cloud.keys()])) {
    const l = local.get(id);
    const r = cloud.get(id);
    const b = base.get(id);
    const lh = l && stable(l.data);
    const rh = r ? (r.deleted ? undefined : stable(r.data)) : b;
    const kind = (l ?? r)?.kind ?? (id.slice(0, id.indexOf('/')) as Kind);
    const key = (l ?? r)?.key ?? id.slice(id.indexOf('/') + 1);
    const take = () => {
      apply.push({ id, kind, key, before: l, data: r && !r.deleted ? r.data : undefined });
      nextBase.set(id, rh);
    };
    const send = (data: any) => {
      push.push({ kind, key, data: data ?? null, deleted: data === undefined });
      nextBase.set(id, data === undefined ? undefined : stable(data));
    };

    if (replace) {
      if (lh !== rh) take();
      else nextBase.set(id, rh);
    } else if (!r || rh === b) {
      if (lh !== b) send(l?.data);
    } else if (lh === b) take();
    else if (lh === rh) nextBase.set(id, rh);
    else if (!l) take(); // deleted here, edited elsewhere: keep the edit
    else if (r.deleted) send(l.data); // edited here, deleted elsewhere: keep the edit
    else {
      const m = merge(kind, l.data, r.data);
      if (stable(m) !== lh) apply.push({ id, kind, key, before: l, data: m });
      if (stable(m) !== rh) send(m);
      else nextBase.set(id, rh);
    }
  }

  // Write cloud changes locally, skipping anything the learner changed while we were syncing.
  const skipped = new Set<string>();
  if (apply.length) {
    await db.transaction('rw', KINDS.map((k) => db.table(k)), async () => {
      const now = await readLocal(db);
      for (const a of apply) {
        const current = now.get(a.id);
        if ((current && stable(current.data)) !== (a.before && stable(a.before.data))) {
          skipped.add(a.id);
          continue;
        }
        const table = db.table(a.kind);
        if (a.data === undefined) {
          if (current) await table.delete(current.localId);
        } else await table.put(autoId(a.kind) && current ? { ...a.data, id: current.localId } : a.data);
      }
    });
  }

  const outgoing = push.filter((i) => !skipped.has(idOf(i.kind, i.key)));
  if (outgoing.length) await remote.push(outgoing); // throws: base and cursor stay put, so we retry

  await state.transaction('rw', state.base, state.meta, async () => {
    for (const [id, hash] of nextBase) {
      if (skipped.has(id)) continue;
      if (hash === undefined) await state.base.delete(id);
      else await state.base.put({ id, hash });
    }
    // Keep the old cursor if anything was skipped, so it is pulled and merged again.
    await state.meta.put({ id: 'me', userId, cursor: skipped.size ? meta?.cursor : cursor });
  });
  return { pushed: outgoing.length, pulled: apply.length - skipped.size };
}
