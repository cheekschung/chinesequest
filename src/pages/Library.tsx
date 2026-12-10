import { useMemo, useState } from 'react';
import { Plus, Search, Star, Trash2, Pencil, Upload, Download, FolderPlus, ClipboardPaste, Wand2, Play, Filter, X, CheckSquare, Square } from 'lucide-react';
import { db, makeWord, uid, updateProfile } from '../lib/db';
import { useApp, navigate } from '../store/app';
import { wordMastery, bandOf, BAND_META } from '../lib/mastery';
import { SKILLS, type MasteryBand, type VocabSet, type Word } from '../types';
import { searchKey, numberedToMarked } from '../lib/pinyin';
import { relativeDay } from '../lib/date';
import { autoPinyin, markDuplicates, parseFile, parsePasted, wordsToCSV, download, copyText, type ImportRow } from '../lib/importers';
import { exportBackup } from '../lib/backup';
import { cleanHanzi } from '../lib/answer';
import { newProgress } from '../lib/mastery';
import { toast } from '../lib/bus';
import { checkAchievements } from '../lib/record';
import { AudioButton, Hanzi, Pinyin } from '../components/Hanzi';
import { PosBadge } from '../components/PosBadge';
import { posList } from '../lib/pos';
import { Card, Confirm, EmptyState, Modal, PageHeader, ProgressBar, Segmented, cx } from '../components/ui';
import { isDue } from '../lib/srs';

const POS_LIST = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Pronoun', 'Measure word', 'Preposition', 'Conjunction', 'Particle', 'Number', 'Phrase', 'Interjection'];

export default function Library() {
  const { words, sets } = useApp();
  const [q, setQ] = useState('');
  const [band, setBand] = useState<'all' | MasteryBand>('all');
  const [group, setGroup] = useState('all'); // set:/lesson:/topic:/hsk:/pos:
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState('added');
  const [limit, setLimit] = useState(60);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Word | 'new' | null>(null);
  const [importing, setImporting] = useState<false | 'paste' | 'file'>(false);
  const [setsOpen, setSetsOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | { title: string; body: string; run: () => void }>(null);
  const [showFilters, setShowFilters] = useState(false);

  const groups = useMemo(() => {
    const lessons = [...new Set(words.map((w) => w.lesson).filter(Boolean))].sort() as string[];
    const topics = [...new Set(words.map((w) => w.topic).filter(Boolean))].sort() as string[];
    const hsks = [...new Set(words.map((w) => w.hsk).filter(Boolean))].sort() as number[];
    const poss = [...new Set(words.flatMap(posList))].sort();
    return { lessons, topics, hsks, poss };
  }, [words]);

  const filtered = useMemo(() => {
    const key = searchKey(q);
    const raw = q.trim().toLowerCase();
    let list = words.filter((w) => {
      if (favOnly && !w.favorite) return false;
      if (band !== 'all' && bandOf(wordMastery(w)) !== band) return false;
      if (group !== 'all') {
        const [k, ...r] = group.split(':');
        const v = r.join(':');
        if (k === 'set' && !sets.find((s) => s.id === v)?.wordIds.includes(w.id)) return false;
        if (k === 'lesson' && w.lesson !== v) return false;
        if (k === 'topic' && w.topic !== v) return false;
        if (k === 'hsk' && String(w.hsk) !== v) return false;
        if (k === 'pos' && !posList(w).includes(v)) return false;
      }
      if (!raw) return true;
      return (
        w.hanzi.includes(q.trim()) ||
        (w.traditional ?? '').includes(q.trim()) ||
        w.definition.toLowerCase().includes(raw) ||
        (key && searchKey(w.pinyin).includes(key)) ||
        (w.pinyin.toLowerCase().includes(raw))
      );
    });
    const m = (w: Word) => wordMastery(w);
    if (sort === 'mastery-asc') list = list.sort((a, b) => m(a) - m(b));
    else if (sort === 'mastery-desc') list = list.sort((a, b) => m(b) - m(a));
    else if (sort === 'pinyin') list = list.sort((a, b) => searchKey(a.pinyin).localeCompare(searchKey(b.pinyin)));
    else if (sort === 'missed') list = list.sort((a, b) => b.progress.incorrect - a.progress.incorrect);
    else if (sort === 'due') list = list.sort((a, b) => (a.progress.srs.lastReview ? a.progress.srs.due : Infinity) - (b.progress.srs.lastReview ? b.progress.srs.due : Infinity));
    else if (sort === 'recent') list = list.sort((a, b) => (b.progress.lastStudied ?? 0) - (a.progress.lastStudied ?? 0));
    else list = list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }, [words, sets, q, band, group, favOnly, sort]);

  const samples = words.filter((w) => w.isSample).length;
  const allSelected = filtered.length > 0 && filtered.every((w) => selected.has(w.id));
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const deleteWords = async (ids: string[]) => {
    await db.transaction('rw', db.words, db.sets, async () => {
      await db.words.bulkDelete(ids);
      const all = await db.sets.toArray();
      await db.sets.bulkPut(all.map((s) => ({ ...s, wordIds: s.wordIds.filter((x) => !ids.includes(x)) })));
    });
    setSelected(new Set());
    toast(`Deleted ${ids.length} word${ids.length === 1 ? '' : 's'}`);
  };

  const exportVocab = async (fmt: 'csv' | 'json' | 'copy') => {
    if (fmt === 'copy') {
      const ok = await copyText(wordsToCSV((selected.size ? words.filter((w) => selected.has(w.id)) : words).map((w) => ({ ...w, _mastery: wordMastery(w) }))));
      toast(ok ? 'Vocabulary copied as CSV (paste into Excel or Google Sheets)' : 'Copy was blocked by the browser', ok ? 'good' : 'bad');
      return true;
    }
    const list = (selected.size ? words.filter((w) => selected.has(w.id)) : words).map((w) => ({ ...w, _mastery: wordMastery(w) }));
    if (fmt === 'csv') return download('chinesequest-vocabulary.csv', wordsToCSV(list), 'text/csv');
    return download('chinesequest-vocabulary.json', JSON.stringify(list.map(({ _mastery, progress, ...rest }) => ({ ...rest, mastery: _mastery, correct: progress.correct, incorrect: progress.incorrect, lastStudied: progress.lastStudied, nextReview: progress.srs.lastReview ? progress.srs.due : null })), null, 1), 'application/json');
  };

  return (
    <div>
      <PageHeader
        title="Vocabulary Library"
        zh="词汇库"
        subtitle={`${words.length} words · ${sets.length} custom set${sets.length === 1 ? '' : 's'}`}
        right={
          <>
            <button className="btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add word
            </button>
            <button className="btn-ghost" onClick={() => setImporting('paste')}>
              <ClipboardPaste size={16} /> Paste list
            </button>
            <button className="btn-ghost" onClick={() => setImporting('file')}>
              <Upload size={16} /> Import
            </button>
            <ExportMenu onVocab={exportVocab} />
            <button className="btn-ghost" onClick={() => setSetsOpen(true)}>
              <FolderPlus size={16} /> Sets
            </button>
          </>
        }
      />

      {samples > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface2/60 px-4 py-3 text-sm">
          <span>
            {samples} sample words are loaded. Replace them with your own school vocabulary whenever you like.
          </span>
          <button
            className="btn-outline !py-1.5 text-xs"
            onClick={() =>
              setConfirm({
                title: 'Remove sample words?',
                body: `This deletes the ${samples} built-in sample words and their progress. Your own words are kept.`,
                run: () => deleteWords(words.filter((w) => w.isSample).map((w) => w.id)),
              })
            }
          >
            Remove sample words
          </button>
        </div>
      )}

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" placeholder="Search 汉字, pinyin (with or without tones) or English" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search vocabulary" />
          </div>
          <button className={cx('btn-ghost', showFilters && 'text-accent')} onClick={() => setShowFilters((v) => !v)}>
            <Filter size={16} /> Filters
          </button>
          <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="added">Newest first</option>
            <option value="mastery-asc">Weakest first</option>
            <option value="mastery-desc">Strongest first</option>
            <option value="missed">Most missed</option>
            <option value="due">Next review</option>
            <option value="recent">Recently studied</option>
            <option value="pinyin">Pinyin A–Z</option>
          </select>
        </div>
        {showFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <Segmented
              size="sm"
              value={band}
              onChange={setBand}
              options={[{ value: 'all', label: 'All' }, ...(['notStudied', 'needs', 'learning', 'familiar', 'mastered'] as MasteryBand[]).map((b) => ({ value: b, label: BAND_META[b].label }))]}
            />
            <select className="input !w-auto !py-1.5 text-xs" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group filter">
              <option value="all">All sets, lessons & topics</option>
              {sets.length > 0 && (
                <optgroup label="My sets">
                  {sets.map((s) => (
                    <option key={s.id} value={`set:${s.id}`}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {groups.lessons.length > 0 && (
                <optgroup label="Lesson / chapter">
                  {groups.lessons.map((l) => (
                    <option key={l} value={`lesson:${l}`}>
                      {l}
                    </option>
                  ))}
                </optgroup>
              )}
              {groups.topics.length > 0 && (
                <optgroup label="Topic">
                  {groups.topics.map((l) => (
                    <option key={l} value={`topic:${l}`}>
                      {l}
                    </option>
                  ))}
                </optgroup>
              )}
              {groups.hsks.length > 0 && (
                <optgroup label="HSK level">
                  {groups.hsks.map((l) => (
                    <option key={l} value={`hsk:${l}`}>
                      HSK {l}
                    </option>
                  ))}
                </optgroup>
              )}
              {groups.poss.length > 0 && (
                <optgroup label="Part of speech">
                  {groups.poss.map((l) => (
                    <option key={l} value={`pos:${l}`}>
                      {l}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <button className={cx('btn-ghost !py-1.5 text-xs', favOnly && '!text-warn')} onClick={() => setFavOnly((v) => !v)}>
              <Star size={14} fill={favOnly ? 'currentColor' : 'none'} /> Favorites
            </button>
            {(band !== 'all' || group !== 'all' || favOnly) && (
              <button className="text-xs text-muted hover:text-ink" onClick={() => { setBand('all'); setGroup('all'); setFavOnly(false); }}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </Card>

      {selected.size > 0 && (
        <BulkBar
          ids={[...selected]}
          sets={sets}
          onClear={() => setSelected(new Set())}
          onDelete={() => setConfirm({ title: `Delete ${selected.size} words?`, body: 'Their learning progress will be deleted too.', run: () => deleteWords([...selected]) })}
        />
      )}

      {words.length === 0 ? (
        <EmptyState icon="📚" title="Your library is empty" body="Add words one by one, paste a whole list, or import a CSV, Excel or JSON file from your class." action={<button className="btn-primary" onClick={() => setImporting('paste')}><ClipboardPaste size={16} /> Paste a word list</button>} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="🔍" title="No words match" body="Try a different search or clear the filters." />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-4 py-2 text-xs text-muted">
            <button className="focus-ring rounded" onClick={() => setSelected(allSelected ? new Set() : new Set(filtered.map((w) => w.id)))} aria-label="Select all">
              {allSelected ? <CheckSquare size={16} className="text-accent" /> : <Square size={16} />}
            </button>
            <span>{filtered.length} words</span>
            <button className="ml-auto inline-flex items-center gap-1 text-accent hover:underline" onClick={() => navigate(`/practice?scope=ids:${filtered.slice(0, 40).map((w) => w.id).join(',')}`)}>
              <Play size={12} /> Practice these
            </button>
          </div>
          <ul className="divide-y divide-line/70">
            {filtered.slice(0, limit).map((w) => (
              <WordRow key={w.id} w={w} selected={selected.has(w.id)} onSelect={() => toggle(w.id)} onEdit={() => setEditing(w)} onDelete={() => setConfirm({ title: `Delete ${w.hanzi}?`, body: 'This removes the word and its progress.', run: () => deleteWords([w.id]) })} />
            ))}
          </ul>
          {filtered.length > limit && (
            <div className="border-t border-line p-3 text-center">
              <button className="btn-ghost" onClick={() => setLimit((l) => l + 100)}>
                Show more ({filtered.length - limit} left)
              </button>
            </div>
          )}
        </Card>
      )}

      {editing && <WordEditor key={editing === 'new' ? 'new' : editing.id} word={editing} onClose={() => setEditing(null)} />}
      <ImportDialog mode={importing} onClose={() => setImporting(false)} />
      <SetsDialog open={setsOpen} onClose={() => setSetsOpen(false)} />
      <Confirm open={!!confirm} title={confirm?.title ?? ''} body={confirm?.body} danger confirmText="Delete" onConfirm={() => confirm?.run()} onClose={() => setConfirm(null)} />
    </div>
  );
}

function ExportMenu({ onVocab }: { onVocab: (f: 'csv' | 'json' | 'copy') => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button className="btn-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Download size={16} /> Export
      </button>
      {open && (
        <div className="card absolute right-0 z-20 mt-2 w-60 p-1.5 shadow-xl" onMouseLeave={() => setOpen(false)}>
          {[
            ['Vocabulary + progress (CSV)', () => onVocab('csv')],
            ['Vocabulary + progress (JSON)', () => onVocab('json')],
            ['Copy vocabulary as CSV', () => onVocab('copy')],
            ['Full backup (JSON)', async () => download(`chinesequest-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup(), 'application/json')],
          ].map(([label, fn]) => (
            <button key={label as string} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface2" onClick={async () => { setOpen(false); const ok = await (fn as () => Promise<boolean>)(); if (ok === false) toast('Download was blocked or declined. Try "Copy vocabulary as CSV".', 'bad'); }}>
              {label as string}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function WordRow({ w, selected, onSelect, onEdit, onDelete }: { w: Word; selected: boolean; onSelect: () => void; onEdit: () => void; onDelete: () => void }) {
  const m = wordMastery(w);
  const b = bandOf(m);
  const due = isDue(w.progress.srs);
  return (
    <li className={cx('flex items-center gap-3 px-4 py-3 transition hover:bg-surface2/50', selected && 'bg-accent/5')}>
      <button className="focus-ring rounded" onClick={onSelect} aria-label={`Select ${w.hanzi}`}>
        {selected ? <CheckSquare size={16} className="text-accent" /> : <Square size={16} className="text-muted" />}
      </button>
      <button className="focus-ring min-w-0 flex-1 text-left" onClick={onEdit}>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <Hanzi text={w.hanzi} traditional={w.traditional} size="sm" />
          <PosBadge word={w} className="self-center" />
          <Pinyin text={w.pinyin} className="text-sm" force />
          <span className="text-sm text-ink/90">{w.definition}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          {w.lesson && <span className="chip bg-surface2 !py-0.5">{w.lesson}</span>}
          {w.topic && <span className="chip bg-surface2 !py-0.5">{w.topic}</span>}
          {due && <span className="chip bg-accent/15 !py-0.5 text-accent">Due</span>}
          <span>
            ✓{w.progress.correct} ✗{w.progress.incorrect} · studied {relativeDay(w.progress.lastStudied).toLowerCase()}
            {w.progress.srs.lastReview ? ` · next ${relativeDay(w.progress.srs.due).toLowerCase()}` : ''}
          </span>
        </div>
      </button>
      <div className="hidden w-28 shrink-0 sm:block">
        <div className="mb-1 flex justify-between text-[11px]">
          <span style={{ color: BAND_META[b].color }}>{BAND_META[b].label}</span>
          <span className="tabular-nums text-muted">{m}%</span>
        </div>
        <ProgressBar value={m / 100} height={5} color={BAND_META[b].color} animated={false} />
      </div>
      <div className="flex shrink-0 items-center">
        <button className={cx('btn-ghost !bg-transparent !p-2', w.favorite ? 'text-warn' : 'text-muted')} onClick={() => db.words.update(w.id, { favorite: !w.favorite })} aria-label={w.favorite ? 'Unfavorite' : 'Favorite'} title="Favorite (difficult word)">
          <Star size={16} fill={w.favorite ? 'currentColor' : 'none'} />
        </button>
        <AudioButton text={w.hanzi} size={16} className="!bg-transparent" />
        <button className="btn-ghost hidden !bg-transparent !p-2 text-muted sm:inline-flex" onClick={onEdit} aria-label="Edit">
          <Pencil size={16} />
        </button>
        <button className="btn-ghost hidden !bg-transparent !p-2 text-muted hover:!text-bad sm:inline-flex" onClick={onDelete} aria-label="Delete">
          <Trash2 size={16} />
        </button>
      </div>
    </li>
  );
}

function BulkBar({ ids, sets, onClear, onDelete }: { ids: string[]; sets: VocabSet[]; onClear: () => void; onDelete: () => void }) {
  const [target, setTarget] = useState('');
  const addToSet = async () => {
    if (!target) return;
    if (target === 'new') {
      const name = `My set ${sets.length + 1}`;
      await db.sets.add({ id: uid(), name, wordIds: ids, createdAt: Date.now() });
      toast(`Created "${name}" with ${ids.length} words`, 'good');
    } else {
      const s = sets.find((x) => x.id === target)!;
      await db.sets.update(s.id, { wordIds: Array.from(new Set([...s.wordIds, ...ids])) });
      toast(`Added ${ids.length} words to ${s.name}`, 'good');
    }
    setTarget('');
  };
  return (
    <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-surface p-2.5 shadow-lg">
      <span className="px-2 text-sm font-semibold">{ids.length} selected</span>
      <select className="input !w-auto !py-1.5 text-xs" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Add to set">
        <option value="">Add to set…</option>
        {sets.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
        <option value="new">+ New set</option>
      </select>
      <button className="btn-ghost !py-1.5 text-xs" disabled={!target} onClick={addToSet}>
        Add
      </button>
      <button className="btn-ghost !py-1.5 text-xs" onClick={async () => { await db.words.where('id').anyOf(ids).modify({ favorite: true }); toast('Marked as favorites', 'good'); }}>
        <Star size={14} /> Favorite
      </button>
      <button className="btn-ghost !py-1.5 text-xs" onClick={() => navigate(`/practice?scope=ids:${ids.slice(0, 60).join(',')}`)}>
        <Play size={14} /> Practice
      </button>
      <button className="btn-danger !py-1.5 text-xs" onClick={onDelete}>
        <Trash2 size={14} /> Delete
      </button>
      <button className="ml-auto btn-ghost !p-1.5" onClick={onClear} aria-label="Clear selection">
        <X size={14} />
      </button>
    </div>
  );
}

const EMPTY = { hanzi: '', traditional: '', pinyin: '', definition: '', pos: '', exampleZh: '', examplePinyin: '', exampleEn: '', difficulty: 2, hsk: '', lesson: '', topic: '' };

function WordEditor({ word, onClose }: { word: Word | 'new' | null; onClose: () => void }) {
  const { words } = useApp();
  const isNew = word === 'new';
  const w = word && word !== 'new' ? word : null;
  const [form, setForm] = useState<typeof EMPTY>(() =>
    w
      ? { hanzi: w.hanzi, traditional: w.traditional ?? '', pinyin: w.pinyin, definition: w.definition, pos: w.pos ?? '', exampleZh: w.exampleZh ?? '', examplePinyin: w.examplePinyin ?? '', exampleEn: w.exampleEn ?? '', difficulty: w.difficulty ?? 2, hsk: w.hsk ? String(w.hsk) : '', lesson: w.lesson ?? '', topic: w.topic ?? '' }
      : EMPTY,
  );
  const [err, setErr] = useState('');
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const dup = form.hanzi && words.find((x) => cleanHanzi(x.hanzi) === cleanHanzi(form.hanzi) && x.id !== w?.id);

  const save = async () => {
    if (!/[㐀-鿿]/.test(form.hanzi)) return setErr('Enter the word in Chinese characters.');
    if (!form.definition.trim()) return setErr('Enter an English definition.');
    if (dup) return setErr(`${form.hanzi} is already in your library.`);
    const pinyin = numberedToMarked(form.pinyin.trim()) || autoPinyin(form.hanzi.trim());
    const data = {
      hanzi: form.hanzi.trim(),
      traditional: form.traditional.trim() || undefined,
      pinyin,
      definition: form.definition.trim(),
      pos: form.pos,
      exampleZh: form.exampleZh.trim() || undefined,
      examplePinyin: numberedToMarked(form.examplePinyin.trim()) || (form.exampleZh.trim() ? autoPinyin(form.exampleZh.trim()) : undefined),
      exampleEn: form.exampleEn.trim() || undefined,
      difficulty: Number(form.difficulty) || 2,
      hsk: form.hsk ? Number(form.hsk) : undefined,
      lesson: form.lesson.trim() || undefined,
      topic: form.topic.trim() || undefined,
    };
    if (w) {
      await db.words.update(w.id, data);
      toast('Saved', 'good');
    } else {
      await db.words.add(makeWord({ ...data, createdAt: Date.now() }));
      await updateProfile((p) => void p.counters.wordsAdded++);
      await checkAchievements();
      toast(`Added ${data.hanzi}`, 'good');
    }
    onClose();
  };

  return (
    <Modal open={!!word} onClose={onClose} title={isNew ? 'Add a word' : `Edit ${w?.hanzi}`} wide>
      {w && (
        <div className="mb-5 rounded-xl bg-surface2 p-4">
          <div className="mb-3 flex items-center gap-3">
            <Hanzi text={w.hanzi} size="md" />
            <div>
              <Pinyin text={w.pinyin} force />
              <div className="text-sm text-muted">
                Mastery {wordMastery(w)}% · {BAND_META[bandOf(wordMastery(w))].label} · recalled correctly on {w.progress.correctDays.length} day{w.progress.correctDays.length === 1 ? '' : 's'}
              </div>
            </div>
            <AudioButton text={w.hanzi} className="ml-auto" />
            <button className="btn-primary !py-1.5 text-xs" onClick={() => { onClose(); navigate(`/practice?scope=word:${w.id}`); }}>
              <Play size={14} /> Practice
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {SKILLS.map((s) => (
              <div key={s.key}>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">{s.label}</span>
                  <span className="tabular-nums">{Math.round(w.progress.skills[s.key].score * 100)}%</span>
                </div>
                <ProgressBar value={w.progress.skills[s.key].score} height={5} animated={false} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>Correct {w.progress.correct} · Incorrect {w.progress.incorrect}</span>
            <span>Last studied: {relativeDay(w.progress.lastStudied)}</span>
            <span>Next review: {w.progress.srs.lastReview ? relativeDay(w.progress.srs.due) : 'not scheduled yet'}</span>
            <button className="text-accent hover:underline" onClick={async () => { await db.words.update(w.id, { progress: newProgress() }); toast('Progress reset for this word'); onClose(); }}>
              Reset this word's progress
            </button>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Chinese (simplified) *">
          <input className="input font-han text-lg" value={form.hanzi} onChange={set('hanzi')} placeholder="认真" autoFocus />
        </Field>
        <Field label="Traditional">
          <input className="input font-han text-lg" value={form.traditional} onChange={set('traditional')} placeholder="認真" />
        </Field>
        <Field label="Pinyin (tone marks or numbers)" hint="Leave empty to fill automatically">
          <div className="flex gap-2">
            <input className="input" value={form.pinyin} onChange={set('pinyin')} placeholder="rènzhēn or ren4zhen1" />
            <button type="button" className="btn-ghost !px-3" title="Generate pinyin from characters" onClick={() => setForm((f) => ({ ...f, pinyin: autoPinyin(f.hanzi) }))} disabled={!form.hanzi}>
              <Wand2 size={16} />
            </button>
          </div>
        </Field>
        <Field label="English definition *">
          <input className="input" value={form.definition} onChange={set('definition')} placeholder="serious; conscientious" />
        </Field>
        <Field label="Part of speech">
          <select className="input" value={form.pos} onChange={set('pos')}>
            <option value="">–</option>
            {POS_LIST.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Difficulty">
            <select className="input" value={form.difficulty} onChange={set('difficulty')}>
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label="HSK">
            <select className="input" value={form.hsk} onChange={set('hsk')}>
              <option value="">–</option>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label="Topic">
            <input className="input" value={form.topic} onChange={set('topic')} placeholder="Food" />
          </Field>
        </div>
        <Field label="Lesson / chapter">
          <input className="input" value={form.lesson} onChange={set('lesson')} placeholder="Chapter 5" list="lessons" />
          <datalist id="lessons">
            {[...new Set(words.map((x) => x.lesson).filter(Boolean))].map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>
        <Field label="Example sentence (Chinese)">
          <input className="input font-han" value={form.exampleZh} onChange={set('exampleZh')} placeholder="他学习很认真。" />
        </Field>
        <Field label="Example pinyin" hint="Leave empty to fill automatically">
          <input className="input" value={form.examplePinyin} onChange={set('examplePinyin')} placeholder="Tā xuéxí hěn rènzhēn." />
        </Field>
        <Field label="Example translation">
          <input className="input" value={form.exampleEn} onChange={set('exampleEn')} placeholder="He studies very seriously." />
        </Field>
      </div>
      {dup && <div className="mt-3 text-sm text-warn">⚠ {form.hanzi} is already in your library.</div>}
      {err && <div className="mt-3 text-sm text-bad">{err}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn-primary" onClick={save}>
          {isNew ? 'Add word' : 'Save changes'}
        </button>
      </div>
    </Modal>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">
        {label} {hint && <span className="font-normal opacity-70">· {hint}</span>}
      </span>
      {children}
    </label>
  );
}

function ImportDialog({ mode, onClose }: { mode: false | 'paste' | 'file'; onClose: () => void }) {
  const { words, sets } = useApp();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [dupMode, setDupMode] = useState<'skip' | 'update'>('skip');
  const [lesson, setLesson] = useState('');
  const [topic, setTopic] = useState('');
  const [setTarget, setSetTarget] = useState('');
  const [newSetName, setNewSetName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setText('');
    setRows(null);
    setError('');
    setLesson('');
    setTopic('');
    setSetTarget('');
    setNewSetName('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const preview = (r: ImportRow[]) => {
    if (!r.length) return setError('Nothing to import was found.');
    setError('');
    setRows(markDuplicates(r, words));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      preview(await parseFile(f));
    } catch (e) {
      setError(`Could not read that file: ${(e as Error).message}`);
    }
  };

  const valid = rows?.filter((r) => !r.error && !r.dupInBatch) ?? [];
  const toAdd = valid.filter((r) => !r.duplicateOf);
  const toUpdate = valid.filter((r) => r.duplicateOf);

  const run = async () => {
    if (!rows) return;
    setBusy(true);
    const now = Date.now();
    const added: Word[] = toAdd.map((r, i) =>
      makeWord({
        hanzi: r.hanzi,
        traditional: r.traditional,
        pinyin: r.pinyin,
        definition: r.definition,
        pos: r.pos ?? '',
        exampleZh: r.exampleZh,
        examplePinyin: r.examplePinyin || (r.exampleZh ? autoPinyin(r.exampleZh) : undefined),
        exampleEn: r.exampleEn,
        hsk: r.hsk,
        lesson: lesson || r.lesson,
        topic: topic || r.topic,
        difficulty: r.difficulty ?? (r.hsk ? Math.min(5, r.hsk) : 2),
        createdAt: now + i,
      }),
    );
    const touched: string[] = added.map((w) => w.id);
    await db.transaction('rw', db.words, db.sets, async () => {
      await db.words.bulkAdd(added);
      if (dupMode === 'update') {
        for (const r of toUpdate) {
          const patch: Partial<Word> = { definition: r.definition };
          if (!r.autoPinyin) patch.pinyin = r.pinyin;
          for (const k of ['traditional', 'pos', 'exampleZh', 'examplePinyin', 'exampleEn', 'hsk', 'topic', 'lesson', 'difficulty'] as const) if (r[k] !== undefined) (patch as Record<string, unknown>)[k] = r[k];
          if (lesson) patch.lesson = lesson;
          if (topic) patch.topic = topic;
          await db.words.update(r.duplicateOf!, patch);
        }
      }
      // duplicates still join the chosen set
      touched.push(...toUpdate.map((r) => r.duplicateOf!));
      if (setTarget === 'new' && newSetName.trim()) await db.sets.add({ id: uid(), name: newSetName.trim(), wordIds: touched, createdAt: now });
      else if (setTarget && setTarget !== 'new') {
        const s = await db.sets.get(setTarget);
        if (s) await db.sets.update(s.id, { wordIds: Array.from(new Set([...s.wordIds, ...touched])) });
      }
    });
    await updateProfile((p) => void (p.counters.wordsAdded += added.length));
    await checkAchievements();
    toast(`Imported ${added.length} new word${added.length === 1 ? '' : 's'}${dupMode === 'update' && toUpdate.length ? `, updated ${toUpdate.length}` : ''}`, 'good');
    setBusy(false);
    close();
  };

  return (
    <Modal open={!!mode} onClose={close} title={mode === 'file' ? 'Import vocabulary file' : 'Paste a word list'} wide>
      {!rows ? (
        mode === 'file' ? (
          <div>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-10 text-center hover:border-accent/60" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}>
              <Upload className="mb-2 text-muted" />
              <span className="font-medium">Choose or drop a CSV, Excel (.xlsx) or JSON file</span>
              <span className="mt-1 text-xs text-muted">Columns are detected automatically: Chinese, Pinyin, English, Part of speech, Example, Lesson, Topic, HSK…</span>
              <input type="file" accept=".csv,.tsv,.xlsx,.xls,.ods,.json,.txt" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          </div>
        ) : (
          <div>
            <p className="mb-2 text-sm text-muted">One word per line. Pinyin is optional (it's generated if missing) and tone numbers are fine. Any of these work:</p>
            <pre className="mb-3 overflow-x-auto rounded-xl bg-surface2 p-3 font-han text-xs text-muted">{`认真 rènzhēn serious; conscientious
学习	xue2xi2	to study
朋友, péngyou, friend
饿 | hungry`}</pre>
            <textarea className="input h-48 font-han" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your vocabulary here…" autoFocus />
            <div className="mt-3 flex justify-end">
              <button className="btn-primary" disabled={!text.trim()} onClick={() => preview(parsePasted(text))}>
                Preview
              </button>
            </div>
          </div>
        )
      ) : (
        <div>
          <div className="mb-3 flex flex-wrap gap-2 text-sm">
            <span className="chip bg-good/15 text-good">{toAdd.length} new</span>
            {toUpdate.length > 0 && <span className="chip bg-warn/15 text-warn">{toUpdate.length} already in library</span>}
            {rows.filter((r) => r.error).length > 0 && <span className="chip bg-bad/15 text-bad">{rows.filter((r) => r.error).length} with problems (skipped)</span>}
            {rows.filter((r) => r.dupInBatch).length > 0 && <span className="chip bg-surface2 text-muted">{rows.filter((r) => r.dupInBatch).length} repeated in list (skipped)</span>}
            {rows.some((r) => r.autoPinyin) && <span className="chip bg-accent/15 text-accent">✨ pinyin auto-filled, please check</span>}
          </div>
          <div className="scrollbar-thin max-h-72 overflow-auto rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface2 text-left text-xs text-muted">
                <tr>
                  <th className="px-3 py-2">Chinese</th>
                  <th className="px-3 py-2">Pinyin</th>
                  <th className="px-3 py-2">English</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={cx('border-t border-line/60', (r.error || r.dupInBatch) && 'opacity-50')}>
                    <td className="font-han px-3 py-1.5 text-base">{r.hanzi || '–'}</td>
                    <td className="px-3 py-1.5">
                      {r.pinyin} {r.autoPinyin && <span title="Generated automatically">✨</span>}
                    </td>
                    <td className="px-3 py-1.5">{r.definition || '–'}</td>
                    <td className="px-3 py-1.5 text-xs">{r.error ? <span className="text-bad">{r.error}</span> : r.dupInBatch ? 'Repeated' : r.duplicateOf ? <span className="text-warn">Duplicate</span> : <span className="text-good">New</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-muted">
              Lesson / chapter for these words
              <input className="input mt-1" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="e.g. Chapter 6 (optional)" />
            </label>
            <label className="block text-xs text-muted">
              Topic
              <input className="input mt-1" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Shopping (optional)" />
            </label>
            <label className="block text-xs text-muted">
              Add to a custom set
              <select className="input mt-1" value={setTarget} onChange={(e) => setSetTarget(e.target.value)}>
                <option value="">Don't add to a set</option>
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value="new">+ Create a new set…</option>
              </select>
              {setTarget === 'new' && <input className="input mt-2" value={newSetName} onChange={(e) => setNewSetName(e.target.value)} placeholder="Set name" />}
            </label>
            {toUpdate.length > 0 && (
              <div className="text-xs text-muted">
                Duplicates
                <div className="mt-1">
                  <Segmented size="sm" value={dupMode} onChange={setDupMode} options={[{ value: 'skip', label: 'Keep existing' }, { value: 'update', label: 'Update details' }]} />
                </div>
                <div className="mt-1">Progress is always kept.</div>
              </div>
            )}
          </div>
          <div className="mt-5 flex justify-between gap-2">
            <button className="btn-ghost" onClick={() => setRows(null)}>
              Back
            </button>
            <button className="btn-primary" disabled={busy || (!toAdd.length && !(dupMode === 'update' && toUpdate.length)) || (setTarget === 'new' && !newSetName.trim())} onClick={run}>
              Import {toAdd.length} word{toAdd.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
      {error && <div className="mt-3 text-sm text-bad">{error}</div>}
    </Modal>
  );
}

function SetsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { sets } = useApp();
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<VocabSet | null>(null);
  return (
    <Modal open={open} onClose={onClose} title="Custom vocabulary sets">
      <p className="mb-3 text-sm text-muted">Group words however you like (this week's quiz, a textbook unit, words you keep missing). Select words in the library and use "Add to set". Every game can study a set.</p>
      <form
        className="mb-4 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await db.sets.add({ id: uid(), name: name.trim(), wordIds: [], createdAt: Date.now() });
          setName('');
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New set name, e.g. Unit 7 quiz" />
        <button className="btn-primary" disabled={!name.trim()}>
          Create
        </button>
      </form>
      {sets.length === 0 ? (
        <div className="py-6 text-center text-sm text-muted">No sets yet.</div>
      ) : (
        <ul className="divide-y divide-line/70">
          {sets.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2">
              {renaming === s.id ? (
                <input
                  className="input !py-1.5"
                  defaultValue={s.name}
                  autoFocus
                  onBlur={async (e) => {
                    if (e.target.value.trim()) await db.sets.update(s.id, { name: e.target.value.trim() });
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <div className="flex-1">
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-muted">{s.wordIds.length} words</div>
                </div>
              )}
              <button className="btn-ghost !py-1.5 text-xs" disabled={!s.wordIds.length} onClick={async () => { await import('../lib/db').then((m) => m.updateSettings({ activeScope: `set:${s.id}` })); onClose(); navigate('/flashcards'); }}>
                <Play size={14} /> Study
              </button>
              <button className="btn-ghost !p-2" onClick={() => setRenaming(s.id)} aria-label="Rename">
                <Pencil size={14} />
              </button>
              <button className="btn-ghost !p-2 hover:!text-bad" onClick={() => setConfirmDel(s)} aria-label="Delete set">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!confirmDel} title={`Delete "${confirmDel?.name}"?`} body="The words stay in your library; only the set is removed." danger confirmText="Delete set" onConfirm={() => confirmDel && db.sets.delete(confirmDel.id)} onClose={() => setConfirmDel(null)} />
    </Modal>
  );
}
