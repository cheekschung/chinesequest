// Full backup / restore as JSON.
import { db, normalizeProfile } from './db';

export const BACKUP_APP = 'ChineseQuest';
export const BACKUP_VERSION = 1;

export async function exportBackup(): Promise<string> {
  const [words, sets, attempts, sessions, snapshots, profile] = await Promise.all([
    db.words.toArray(),
    db.sets.toArray(),
    db.attempts.toArray(),
    db.sessions.toArray(),
    db.snapshots.toArray(),
    db.profile.get('me'),
  ]);
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), words, sets, attempts, sessions, snapshots, profile }, null, 1);
}

export function isBackup(data: unknown): boolean {
  const d = data as Record<string, unknown>;
  return !!d && d.app === BACKUP_APP && Array.isArray(d.words) && typeof d.profile === 'object';
}

/** Replace everything with the backup contents. Throws with a readable message on bad input. */
export async function restoreBackup(text: string): Promise<{ words: number }> {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!isBackup(data)) throw new Error('This is not a ChineseQuest backup file.');
  const words = (data.words as unknown[]).filter((w) => {
    const x = w as Record<string, unknown>;
    return typeof x.id === 'string' && typeof x.hanzi === 'string' && typeof x.progress === 'object';
  });
  await db.transaction('rw', [db.words, db.sets, db.attempts, db.sessions, db.snapshots, db.profile], async () => {
    await Promise.all([db.words.clear(), db.sets.clear(), db.attempts.clear(), db.sessions.clear(), db.snapshots.clear(), db.profile.clear()]);
    await db.words.bulkPut(words as never[]);
    await db.sets.bulkPut(((data.sets as unknown[]) ?? []) as never[]);
    await db.attempts.bulkPut(((data.attempts as unknown[]) ?? []) as never[]);
    await db.sessions.bulkPut(((data.sessions as unknown[]) ?? []) as never[]);
    await db.snapshots.bulkPut(((data.snapshots as unknown[]) ?? []) as never[]);
    await db.profile.put({ ...normalizeProfile(data.profile as never), seeded: true } as never);
  });
  return { words: words.length };
}
