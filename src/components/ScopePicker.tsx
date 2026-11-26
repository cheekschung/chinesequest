// Choose which vocabulary a game uses (all words, a custom set, a lesson, topic, HSK level, favorites).
import { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { useApp, useRoute, navigate } from '../store/app';
import { updateSettings } from '../lib/db';
import { filterWords } from '../lib/scope';

export function useScopeOptions() {
  const { words, sets } = useApp();
  return useMemo(() => {
    const opts: { value: string; label: string; group: string }[] = [{ value: 'all', label: `All words (${words.length})`, group: '' }];
    const fav = words.filter((w) => w.favorite).length;
    if (fav) opts.push({ value: 'fav', label: `★ Favorites (${fav})`, group: '' });
    for (const s of sets) opts.push({ value: `set:${s.id}`, label: `${s.name} (${s.wordIds.length})`, group: 'My sets' });
    const lessons = [...new Set(words.map((w) => w.lesson).filter(Boolean))] as string[];
    for (const l of lessons.sort()) opts.push({ value: `lesson:${l}`, label: `${l} (${words.filter((w) => w.lesson === l).length})`, group: 'Lessons / chapters' });
    const topics = [...new Set(words.map((w) => w.topic).filter(Boolean))] as string[];
    for (const t of topics.sort()) opts.push({ value: `topic:${t}`, label: `${t} (${words.filter((w) => w.topic === t).length})`, group: 'Topics' });
    return opts;
  }, [words, sets]);
}

export function ScopePicker({ compact }: { compact?: boolean }) {
  const { profile, words, sets } = useApp();
  const { path, query } = useRoute();
  const opts = useScopeOptions();
  const routeScope = query.get('scope');
  const value = routeScope || profile.settings.activeScope || 'all';
  const groups = [...new Set(opts.map((o) => o.group))];
  const count = filterWords(words, sets, value).length;
  const known = opts.some((o) => o.value === value);

  return (
    <label className="flex items-center gap-2 text-sm">
      <Layers size={16} className="shrink-0 text-muted" />
      {!compact && <span className="hidden text-muted sm:inline">Studying</span>}
      <select
        className="input !w-auto !py-1.5 max-w-[220px]"
        value={value}
        aria-label="Vocabulary set to study"
        onChange={(e) => {
          void updateSettings({ activeScope: e.target.value });
          if (routeScope) {
            query.delete('scope');
            const qs = query.toString();
            navigate(path + (qs ? `?${qs}` : ''));
          }
        }}
      >
        {!known && <option value={value}>Current selection ({count})</option>}
        {groups.map((g) =>
          g ? (
            <optgroup key={g} label={g}>
              {opts.filter((o) => o.group === g).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ) : (
            opts.filter((o) => o.group === g).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))
          ),
        )}
      </select>
    </label>
  );
}
