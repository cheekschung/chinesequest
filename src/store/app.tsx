// App-wide data context (live from IndexedDB) and a tiny hash router.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, normalizeProfile } from '../lib/db';
import type { Profile, VocabSet, Word } from '../types';
import { filterWords } from '../lib/scope';
import { audioAvailable, configureSpeech, onVoicesChanged, speechSupported } from '../lib/speech';
import { setSfxEnabled } from '../lib/sfx';

interface AppData {
  profile: Profile;
  words: Word[];
  sets: VocabSet[];
}

const Ctx = createContext<AppData | null>(null);

export function AppDataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const profile = useLiveQuery(async () => {
    const p = await db.profile.get('me');
    return p ? normalizeProfile(p) : undefined;
  }, []);
  const words = useLiveQuery(() => db.words.orderBy('createdAt').toArray(), []);
  const sets = useLiveQuery(() => db.sets.toArray(), []);
  const value = useMemo(() => (profile && words && sets ? { profile, words, sets } : null), [profile, words, sets]);

  useEffect(() => {
    if (!profile) return;
    const s = profile.settings;
    const root = document.documentElement;
    root.classList.toggle('dark', s.theme === 'dark');
    root.classList.toggle('reduce-motion', s.reduceMotion);
    root.dataset.accent = profile.equipped.theme;
    configureSpeech({ voiceURI: s.voiceURI, rate: s.rate });
    setSfxEnabled(s.sound);
  }, [profile]);

  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}
export const useProfile = () => useApp().profile;
export const useSettings = () => useApp().profile.settings;

/** Words for the current game: route ?scope= overrides the global study set. */
export function useScopedWords(): { words: Word[]; scope: string; all: Word[] } {
  const { words, sets, profile } = useApp();
  const { query } = useRoute();
  const scope = query.get('scope') || profile.settings.activeScope || 'all';
  const scoped = useMemo(() => filterWords(words, sets, scope), [words, sets, scope]);
  return { words: scoped, scope, all: words };
}

// ---------- router ----------
// Route state lives in memory and is mirrored to location.hash when the host allows it,
// so navigation works both as a normal site and inside sandboxed frames.
type Route = { path: string; query: URLSearchParams };
function parse(raw: string): Route {
  const r = raw.replace(/^#/, '') || '/';
  const [path, qs] = r.split('?');
  return { path: path.startsWith('/') ? path : '/', query: new URLSearchParams(qs ?? '') };
}
let current: Route = parse(typeof window !== 'undefined' ? window.location.hash : '');
const routeSubs = new Set<() => void>();
function setRoute(raw: string) {
  current = parse(raw);
  routeSubs.forEach((f) => f());
}
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#/')) setRoute(window.location.hash);
  });
  // in-app links: <a href="#/library">
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    navigate(a.getAttribute('href')!);
  });
}

export function useRoute(): Route {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    routeSubs.add(f);
    return () => void routeSubs.delete(f);
  }, []);
  return current;
}

export function navigate(to: string) {
  const raw = to.startsWith('#') ? to : '#' + (to.startsWith('/') ? to : '/' + to);
  setRoute(raw);
  try {
    if (window.location.hash !== raw) history.pushState(null, '', raw);
  } catch {
    /* sandboxed: in-memory routing only */
  }
}
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => setRoute(window.location.hash));
}

// ---------- audio availability ----------
export function useAudioReady(): boolean {
  const [ok, setOk] = useState(audioAvailable());
  useEffect(() => onVoicesChanged(() => setOk(audioAvailable())), []);
  return ok;
}
export const speechApi = speechSupported;
