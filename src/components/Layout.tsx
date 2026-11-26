import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, BookOpen, Layers3, Puzzle, Blocks, ListChecks, Keyboard, Headphones, Music2, Timer, RotateCcw, Swords, Trophy, BarChart3, Settings as SettingsIcon, PanelLeftClose, PanelLeftOpen, Menu, Flame, Coins, X,
} from 'lucide-react';
import { useApp, useRoute, navigate } from '../store/app';
import { updateSettings } from '../lib/db';
import { levelInfo } from '../lib/xp';
import { streaks } from '../lib/progress';
import { cx } from './ui';
import { isDue } from '../lib/srs';

export const NAV = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/library', label: 'Vocabulary Library', icon: BookOpen },
  { path: '/flashcards', label: 'Flashcards', icon: Layers3 },
  { path: '/matching', label: 'Matching Game', icon: Puzzle },
  { path: '/sentence', label: 'Sentence Builder', icon: Blocks },
  { path: '/multiple', label: 'Multiple Choice', icon: ListChecks },
  { path: '/typing', label: 'Typing Challenge', icon: Keyboard },
  { path: '/listening', label: 'Listening Challenge', icon: Headphones },
  { path: '/tones', label: 'Pinyin & Tones', icon: Music2 },
  { path: '/speed', label: 'Speed Challenge', icon: Timer },
  { path: '/review', label: 'Daily Review', icon: RotateCcw },
  { path: '/boss', label: 'Boss Battle', icon: Swords },
  { path: '/achievements', label: 'Achievements', icon: Trophy },
  { path: '/stats', label: 'Statistics', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: SettingsIcon },
];

export function Avatar({ size = 36 }: { size?: number }) {
  const { profile } = useApp();
  const f = profile.equipped.frame;
  return (
    <span className={cx('inline-flex items-center justify-center rounded-full bg-surface2', f !== 'none' && `frame-${f}`)} style={{ width: size, height: size, fontSize: size * 0.55 }} aria-hidden>
      {profile.equipped.avatar}
    </span>
  );
}

function NavList({ collapsed, onPick }: { collapsed: boolean; onPick?: () => void }) {
  const { path } = useRoute();
  const { words } = useApp();
  const due = words.filter((w) => isDue(w.progress.srs)).length;
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map((n) => {
        const active = path === n.path;
        const Icon = n.icon;
        return (
          <a
            key={n.path}
            href={`#${n.path}`}
            onClick={onPick}
            title={collapsed ? n.label : undefined}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'focus-ring group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
              active ? 'bg-accent/15 text-ink' : 'text-muted hover:bg-surface2 hover:text-ink',
              collapsed && 'justify-center px-2',
            )}
          >
            {active && <motion.span layoutId="nav-active" className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-full bg-accent" />}
            <Icon size={18} className={cx('shrink-0', active && 'text-accent')} />
            {!collapsed && <span className="truncate">{n.label}</span>}
            {n.path === '/review' && due > 0 && (
              <span className={cx('rounded-full bg-accent px-1.5 text-[10px] font-bold text-white', collapsed ? 'absolute right-1 top-1' : 'ml-auto')}>{due}</span>
            )}
          </a>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <a href="#/" className="focus-ring flex items-center gap-2.5 rounded-xl px-2 py-1">
      <span className="font-han flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent2 text-lg font-bold text-white shadow-lg shadow-accent/30">学</span>
      {!collapsed && (
        <span>
          <span className="block text-base font-bold leading-tight">ChineseQuest</span>
          <span className="font-han block text-[11px] text-muted">你的中文学习之旅</span>
        </span>
      )}
    </a>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { profile } = useApp();
  const { path } = useRoute();
  const collapsed = profile.settings.sidebarCollapsed;
  const [drawer, setDrawer] = useState(false);
  const lvl = levelInfo(profile.xp);
  const st = streaks(profile.activeDays);

  useEffect(() => {
    setDrawer(false);
    window.scrollTo({ top: 0 });
  }, [path]);

  return (
    <div className="flex min-h-full">
      {/* desktop sidebar */}
      <aside className={cx('sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface/70 p-3 backdrop-blur lg:flex', collapsed ? 'w-[72px]' : 'w-64')}>
        <div className={cx('mb-4 flex items-center', collapsed ? 'flex-col gap-2' : 'justify-between')}>
          <Brand collapsed={collapsed} />
          <button className="btn-ghost !p-2" onClick={() => updateSettings({ sidebarCollapsed: !collapsed })} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>
        <div className="scrollbar-thin -mx-1 flex-1 overflow-y-auto px-1">
          <NavList collapsed={collapsed} />
        </div>
        {!collapsed && (
          <a href="#/settings" className="focus-ring mt-3 flex items-center gap-3 rounded-xl bg-surface2 p-2.5">
            <Avatar />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{profile.settings.name || 'Learner'}</div>
              <div className="text-xs text-muted">Level {lvl.level}</div>
            </div>
          </a>
        )}
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)}>
            <motion.aside className="h-full w-72 overflow-y-auto border-r border-line bg-surface p-3" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'tween', duration: 0.2 }} onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between">
                <Brand collapsed={false} />
                <button className="btn-ghost !p-2" onClick={() => setDrawer(false)} aria-label="Close menu">
                  <X size={16} />
                </button>
              </div>
              <NavList collapsed={false} onPick={() => setDrawer(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/80 px-4 py-2.5 backdrop-blur sm:px-6">
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <div className="lg:hidden">
            <span className="font-bold">ChineseQuest</span>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <a href="#/stats" className="chip bg-warn/15 text-warn focus-ring" title="Daily streak">
              <Flame size={14} /> <span className="sm:hidden">{st.current}</span>
              <span className="hidden sm:inline">{st.current}-day streak</span>
            </a>
            <a href="#/achievements?tab=shop" className="chip bg-surface2 text-ink focus-ring" title="Coins">
              <Coins size={14} className="text-warn" /> {profile.coins}
            </a>
            <a href="#/stats" className="hidden items-center gap-2 sm:flex focus-ring rounded-lg" title={`${lvl.into} / ${lvl.need} XP to level ${lvl.level + 1}`}>
              <span className="text-xs font-semibold text-muted">Lv {lvl.level}</span>
              <span className="h-2 w-24 overflow-hidden rounded-full bg-surface2">
                <motion.span className="block h-full rounded-full bg-gradient-to-r from-accent to-accent2" initial={{ width: 0 }} animate={{ width: `${lvl.pct * 100}%` }} transition={{ duration: 0.6 }} />
              </span>
            </a>
            <a href="#/settings" className="focus-ring rounded-full lg:hidden" aria-label="Profile and settings">
              <Avatar size={32} />
            </a>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: profile.settings.reduceMotion ? 0 : 0.18 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export { navigate };
