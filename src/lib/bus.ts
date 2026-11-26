// Tiny event bus for UI feedback (toasts, confetti, level-ups).
export type BusEvent =
  | { type: 'xp'; amount: number }
  | { type: 'levelup'; level: number }
  | { type: 'mastered'; hanzi: string }
  | { type: 'goal' }
  | { type: 'achievement'; id: string; name: string; icon: string }
  | { type: 'toast'; text: string; tone?: 'good' | 'bad' | 'info' };

type Fn = (e: BusEvent) => void;
const subs = new Set<Fn>();
export const bus = {
  on(fn: Fn) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  emit(e: BusEvent) {
    subs.forEach((f) => f(e));
  },
};
export const toast = (text: string, tone: 'good' | 'bad' | 'info' = 'info') => bus.emit({ type: 'toast', text, tone });
