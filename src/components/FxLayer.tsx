// Global feedback: XP pop-ups, toasts, level-up and achievement celebrations.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { bus, type BusEvent } from '../lib/bus';
import { sfx } from '../lib/sfx';
import { useProfile } from '../store/app';

const EFFECT_COLORS: Record<string, string[] | undefined> = {
  classic: undefined,
  lunar: ['#dc2626', '#f59e0b', '#fde68a', '#b91c1c'],
  jade: ['#10b981', '#34d399', '#a7f3d0', '#fbbf24'],
  stars: ['#fde047', '#facc15', '#ffffff', '#a78bfa'],
};

export function celebrate(effect: string, reduce: boolean, big = false) {
  if (reduce) return;
  const colors = EFFECT_COLORS[effect];
  const opts = { particleCount: big ? 140 : 70, spread: big ? 100 : 70, origin: { y: 0.6 }, colors, shapes: effect === 'stars' ? (['star'] as confetti.Shape[]) : undefined, disableForReducedMotion: true };
  confetti(opts);
  if (big) setTimeout(() => confetti({ ...opts, particleCount: 80, origin: { x: 0.2, y: 0.7 } }), 200);
}

interface Item {
  id: number;
  text: string;
  sub?: string;
  icon?: string;
  tone: 'good' | 'bad' | 'info' | 'gold';
}

let n = 0;

export function FxLayer() {
  const profile = useProfile();
  const [items, setItems] = useState<Item[]>([]);
  const [xpPops, setXpPops] = useState<{ id: number; amount: number }[]>([]);
  const effect = profile.equipped.effect;
  const reduce = profile.settings.reduceMotion;

  useEffect(() => {
    const push = (it: Omit<Item, 'id'>, ms = 3200) => {
      const id = ++n;
      setItems((l) => [...l.slice(-3), { ...it, id }]);
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), ms);
    };
    return bus.on((e: BusEvent) => {
      switch (e.type) {
        case 'xp': {
          const id = ++n;
          setXpPops((l) => [...l.slice(-2), { id, amount: e.amount }]);
          setTimeout(() => setXpPops((l) => l.filter((x) => x.id !== id)), 1100);
          break;
        }
        case 'levelup':
          sfx('level');
          celebrate(effect, reduce, true);
          push({ text: `Level ${e.level}!`, sub: 'Keep going, you are levelling up.', icon: '⬆️', tone: 'gold' }, 4000);
          break;
        case 'mastered':
          push({ text: `Mastered ${e.hanzi}`, sub: '+50 XP for long-term mastery', icon: '🏆', tone: 'good' });
          break;
        case 'goal':
          sfx('reward');
          celebrate(effect, reduce);
          push({ text: 'Daily goal complete!', sub: '+100 XP bonus', icon: '🎯', tone: 'gold' }, 4000);
          break;
        case 'achievement':
          sfx('reward');
          celebrate(effect, reduce, true);
          push({ text: `Achievement: ${e.name}`, sub: '+25 coins', icon: e.icon, tone: 'gold' }, 4500);
          break;
        case 'toast':
          push({ text: e.text, tone: e.tone ?? 'info' });
          break;
      }
    });
  }, [effect, reduce]);

  return (
    <>
      <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(92vw,340px)] flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className={`card flex items-start gap-3 px-4 py-3 shadow-xl ${t.tone === 'gold' ? 'border-warn/50' : t.tone === 'good' ? 'border-good/50' : t.tone === 'bad' ? 'border-bad/50' : ''}`}
            >
              {t.icon && <span className="text-xl">{t.icon}</span>}
              <div>
                <div className="text-sm font-semibold">{t.text}</div>
                {t.sub && <div className="text-xs text-muted">{t.sub}</div>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 lg:bottom-10">
        <AnimatePresence>
          {xpPops.map((p) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: -20, scale: 1 }} exit={{ opacity: 0, y: -50 }} transition={{ duration: 0.5 }} className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-accent to-accent2 px-3 py-1 text-sm font-bold text-white shadow-lg">
              +{p.amount} XP
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
