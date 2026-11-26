export const DAY_MS = 86_400_000;

/** Local calendar day as YYYY-MM-DD */
export function dayKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

export function startOfDay(ts: number = Date.now()): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfDay(ts: number = Date.now()): number {
  return startOfDay(ts) + DAY_MS - 1;
}

export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function dayFromKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function lastNDays(n: number, end: number = Date.now()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(dayKey(addDays(startOfDay(end), -i)));
  return out;
}

/** ISO-like week key, Monday based: YYYY-Www */
export function weekKey(ts: number = Date.now()): string {
  const d = new Date(startOfDay(ts));
  const day = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - day);
  return `W${dayKey(d.getTime())}`;
}

export function weekDays(ts: number = Date.now()): string[] {
  const d = new Date(startOfDay(ts));
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(d.getTime(), i)));
}

export function formatDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function relativeDay(ts?: number): string {
  if (!ts) return 'Never';
  const diff = Math.round((startOfDay(ts) - startOfDay()) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  if (diff < 0) return `${-diff} days ago`;
  return `In ${diff} days`;
}

export function shortDate(key: string): string {
  const d = new Date(dayFromKey(key));
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
