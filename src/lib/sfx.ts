// Optional sound effects, synthesised with WebAudio (no audio files needed).
let ctx: AudioContext | null = null;
let enabled = true;
export const setSfxEnabled = (on: boolean) => (enabled = on);

type Kind = 'correct' | 'wrong' | 'combo' | 'reward' | 'flip' | 'level' | 'hit';

const NOTES: Record<Kind, [number, number, number][]> = {
  // [frequency, start offset s, duration s]
  correct: [[660, 0, 0.09], [990, 0.07, 0.12]],
  wrong: [[220, 0, 0.16], [180, 0.1, 0.18]],
  combo: [[660, 0, 0.07], [880, 0.06, 0.07], [1320, 0.12, 0.14]],
  reward: [[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.1], [1047, 0.24, 0.2]],
  flip: [[440, 0, 0.04]],
  level: [[392, 0, 0.12], [523, 0.1, 0.12], [659, 0.2, 0.12], [784, 0.3, 0.3]],
  hit: [[140, 0, 0.12], [90, 0.05, 0.16]],
};

export function sfx(kind: Kind) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t0 = ctx.currentTime;
    for (const [f, off, dur] of NOTES[kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'wrong' || kind === 'hit' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t0 + off);
      o.stop(t0 + off + dur + 0.02);
    }
  } catch {
    /* audio not allowed: ignore */
  }
}
