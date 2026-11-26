// Mandarin text-to-speech via the Web Speech API, with graceful fallback.
let voices: SpeechSynthesisVoice[] = [];
const listeners = new Set<() => void>();
let preferredURI = '';
let baseRate = 0.9;

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function load() {
  if (!speechSupported()) return;
  voices = window.speechSynthesis.getVoices();
  listeners.forEach((l) => l());
}
if (speechSupported()) {
  load();
  window.speechSynthesis.addEventListener?.('voiceschanged', load);
  // some browsers populate late
  setTimeout(load, 500);
  setTimeout(load, 2000);
}

export function onVoicesChanged(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function configureSpeech(opts: { voiceURI?: string; rate?: number }) {
  if (opts.voiceURI !== undefined) preferredURI = opts.voiceURI;
  if (opts.rate !== undefined) baseRate = opts.rate;
}

const isZh = (v: SpeechSynthesisVoice) => /^(zh|cmn)/i.test(v.lang);

export function chineseVoices(): SpeechSynthesisVoice[] {
  return voices.filter(isZh).sort((a, b) => scoreVoice(b) - scoreVoice(a));
}

function scoreVoice(v: SpeechSynthesisVoice): number {
  let s = 0;
  const lang = v.lang.toLowerCase().replace('_', '-');
  if (lang === 'zh-cn' || lang.startsWith('cmn')) s += 50;
  else if (lang === 'zh-tw') s += 25;
  else if (lang.includes('hk') || lang.includes('yue')) s -= 40; // Cantonese
  if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 20;
  if (/xiaoxiao|yunxi|tingting|meijia|google|普通话|mandarin/i.test(v.name)) s += 10;
  if (v.localService) s += 2;
  return s;
}

export function bestVoice(): SpeechSynthesisVoice | undefined {
  const zh = chineseVoices();
  return zh.find((v) => v.voiceURI === preferredURI) ?? zh[0];
}

export function audioAvailable(): boolean {
  return speechSupported() && chineseVoices().length > 0;
}

/** Speak Chinese text. Resolves true when it finished (or false if audio is unavailable). */
export function speak(text: string, opts: { slow?: boolean; rate?: number } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!speechSupported() || !text) return resolve(false);
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = bestVoice();
    if (v) u.voice = v;
    u.lang = v?.lang ?? 'zh-CN';
    const rate = opts.rate ?? baseRate;
    u.rate = opts.slow ? Math.max(0.4, rate * 0.6) : rate;
    let done = false;
    const finish = (ok: boolean) => {
      if (!done) {
        done = true;
        resolve(ok);
      }
    };
    u.onend = () => finish(true);
    u.onerror = () => finish(false);
    // safety net: some engines never fire onend
    setTimeout(() => finish(true), 1500 + text.length * 450);
    synth.speak(u);
    if (!v && !chineseVoices().length) {
      // no Chinese voice: browser may still try with a default voice
      setTimeout(() => finish(false), 50);
    }
  });
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
