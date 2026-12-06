import { lazy, Suspense, useEffect, useState } from 'react';
import { startAutoSync } from './lib/sync/auto';
import { AppDataProvider, useRoute } from './store/app';
import { Layout } from './components/Layout';
import { FxLayer } from './components/FxLayer';
import { initDb } from './lib/db';
import Dashboard from './pages/Dashboard';

const Library = lazy(() => import('./pages/Library'));
const Flashcards = lazy(() => import('./pages/Flashcards'));
const Matching = lazy(() => import('./pages/Matching'));
const SentenceBuilder = lazy(() => import('./pages/SentenceBuilder'));
const MultipleChoice = lazy(() => import('./pages/MultipleChoice'));
const Typing = lazy(() => import('./pages/Typing'));
const Listening = lazy(() => import('./pages/Listening'));
const Tones = lazy(() => import('./pages/Tones'));
const Speed = lazy(() => import('./pages/Speed'));
const DailyReview = lazy(() => import('./pages/DailyReview'));
const Boss = lazy(() => import('./pages/Boss'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Statistics = lazy(() => import('./pages/Statistics'));
const Settings = lazy(() => import('./pages/Settings'));
const Practice = lazy(() => import('./pages/Practice'));

const ROUTES: Record<string, React.ComponentType> = {
  '/': Dashboard,
  '/library': Library,
  '/flashcards': Flashcards,
  '/matching': Matching,
  '/sentence': SentenceBuilder,
  '/multiple': MultipleChoice,
  '/typing': Typing,
  '/listening': Listening,
  '/tones': Tones,
  '/speed': Speed,
  '/review': DailyReview,
  '/boss': Boss,
  '/achievements': Achievements,
  '/stats': Statistics,
  '/settings': Settings,
  '/practice': Practice,
};

function Splash({ error }: { error?: string }) {
  return (
    <div className="flex h-full items-center justify-center p-6 text-center">
      <div>
        <div className="font-han mx-auto mb-3 flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent2 text-2xl font-bold text-white">学</div>
        {error ? (
          <div className="max-w-md text-sm text-bad">
            ChineseQuest couldn't open its local database: {error}. Private browsing modes sometimes block storage; try a normal window.
          </div>
        ) : (
          <div className="text-sm text-muted">Loading ChineseQuest…</div>
        )}
      </div>
    </div>
  );
}

function Pages() {
  const { path, query } = useRoute();
  const Page = ROUTES[path] ?? Dashboard;
  // remount games when their query changes (e.g. a new practice scope)
  return (
    <Layout>
      <Suspense fallback={<div className="py-20 text-center text-muted">Loading…</div>}>
        <Page key={path + '?' + query.toString()} />
      </Suspense>
      <FxLayer />
    </Layout>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    initDb()
      .then(() => setReady(true))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);
  // only after the local database is ready; sync never blocks rendering
  useEffect(() => (ready ? startAutoSync() : undefined), [ready]);
  if (!ready) return <Splash error={error} />;
  return (
    <AppDataProvider fallback={<Splash />}>
      <Pages />
    </AppDataProvider>
  );
}
