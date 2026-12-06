import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { QuestDB, defaultProfile, makeWord } from '../src/lib/db';
import { syncOnce, SyncState, type Item, type Remote } from '../src/lib/sync/engine';

function cloud() {
  let clock = 0;
  const rows = new Map<string, Item & { at: number }>();
  const remote: Remote & { fail?: boolean } = {
    async pull(since) {
      const items = [...rows.values()].filter((r) => r.at > Number(since ?? 0)).map((r) => structuredClone(r));
      return { items, cursor: String(clock) };
    },
    async push(items) {
      if (remote.fail) throw new Error('offline');
      for (const i of items) rows.set(`${i.kind}/${i.key}`, { ...JSON.parse(JSON.stringify(i)), at: ++clock });
    },
  };
  return remote;
}

let n = 0;
async function device(remote: Remote) {
  const db = new QuestDB(`d${++n}`);
  const state = new SyncState(`s${n}`);
  await db.profile.put({ ...defaultProfile(), seeded: true });
  await db.words.add(makeWord({ hanzi: '你好', pinyin: 'nǐ hǎo', definition: 'hello', isSample: true }));
  return { db, sync: () => syncOnce(db, state, remote, 'u1') };
}
const xp = async (db: QuestDB, v: number) => db.profile.update('me', { xp: v });
const attempt = (ts: number) => ({ ts, day: '2026-12-05', mode: 'typing' as const, correct: true, xp: 1 });
const study = async (db: QuestDB, at: number) => {
  const w = (await db.words.toArray())[0];
  await db.words.put({ ...w, progress: { ...w.progress, lastStudied: at } });
};

describe('sync', () => {
  it('gives a fresh device the cloud progress without duplicating samples or overwriting it', async () => {
    const c = cloud();
    const a = await device(c);
    await study(a.db, 5);
    await xp(a.db, 100);
    await a.sync();
    const b = await device(c);
    await b.sync();
    await a.sync();
    for (const d of [a, b]) {
      expect(await d.db.words.count()).toBe(1);
      expect((await d.db.profile.get('me'))!.xp).toBe(100);
    }
  });

  it('combines two devices that already had progress', async () => {
    const c = cloud();
    const a = await device(c);
    const b = await device(c);
    await study(a.db, 5);
    await study(b.db, 9);
    await xp(a.db, 100);
    await xp(b.db, 40);
    await a.db.attempts.add(attempt(1));
    await b.db.attempts.add({ ...attempt(2), wordId: (await b.db.words.toArray())[0].id });
    await a.sync();
    await b.sync();
    await a.sync();
    for (const d of [a, b]) {
      const words = await d.db.words.toArray();
      expect(words).toHaveLength(1);
      expect(words[0].progress.lastStudied).toBe(9);
      expect(await d.db.attempts.count()).toBe(2);
      expect((await d.db.profile.get('me'))!.xp).toBe(100);
      expect((await d.db.attempts.where('ts').equals(2).first())!.wordId).toBe(words[0].id);
    }
  });

  it('carries edits, deletes, clear() and lowered values across', async () => {
    const c = cloud();
    const a = await device(c);
    await xp(a.db, 50);
    await a.db.attempts.add(attempt(1));
    await a.db.sets.add({ id: 'x', name: 'one', wordIds: [], createdAt: 1 });
    await a.sync();
    const b = await device(c);
    await b.sync();
    await a.db.sets.update('x', { name: 'two' });
    await a.sync();
    await b.sync();
    expect((await b.db.sets.get('x'))!.name).toBe('two');
    await a.db.attempts.clear();
    await a.db.sets.delete('x');
    await xp(a.db, 0); // reset progress must not be undone by "keep the larger"
    await a.sync();
    await b.sync();
    await a.sync();
    for (const d of [a, b]) {
      expect(await d.db.attempts.count()).toBe(0);
      expect(await d.db.sets.count()).toBe(0);
      expect((await d.db.profile.get('me'))!.xp).toBe(0);
    }
  });

  it('retries after a failed upload and settles to no further changes', async () => {
    const c = cloud();
    const a = await device(c);
    await a.sync();
    await a.db.attempts.add(attempt(1));
    c.fail = true;
    await expect(a.sync()).rejects.toThrow('offline');
    c.fail = false;
    expect((await a.sync()).pushed).toBe(1);
    expect(await a.sync()).toEqual({ pushed: 0, pulled: 0 });
    expect(await a.db.attempts.count()).toBe(1);
  });

  it('keeps a change made while the sync was running', async () => {
    const c = cloud();
    const a = await device(c);
    await a.sync();
    const b = await device(c);
    await b.sync();
    await xp(a.db, 10);
    await a.sync();
    const pull = c.pull.bind(c);
    const state = new SyncState(`s${n}`);
    // b studies after its local data has been read but before cloud rows are written
    const realTx = b.db.transaction.bind(b.db) as any;
    let reads = 0;
    (b.db as any).transaction = async (mode: string, ...rest: any[]) => {
      if (mode === 'rw' && reads++ === 0) await xp(b.db, 25);
      return realTx(mode, ...rest);
    };
    await syncOnce(b.db, state, { pull, push: c.push }, 'u1');
    (b.db as any).transaction = realTx;
    expect((await b.db.profile.get('me'))!.xp).toBe(25);
    await b.sync();
    await a.sync();
    expect((await a.db.profile.get('me'))!.xp).toBe(25);
  });
});
