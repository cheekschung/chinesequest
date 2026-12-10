// Vocabulary import: pasted lists, CSV, Excel and JSON, with column auto-detection,
// automatic pinyin for words that don't have it, and duplicate detection.
import Papa from 'papaparse';
import { pinyin as toPinyin } from 'pinyin-pro';
import type { Word } from '../types';
import { numberedToMarked } from './pinyin';
import { cleanHanzi } from './answer';
import { posInfo } from './pos';

export interface ImportRow {
  hanzi: string;
  traditional?: string;
  pinyin: string;
  definition: string;
  pos?: string;
  exampleZh?: string;
  examplePinyin?: string;
  exampleEn?: string;
  hsk?: number;
  lesson?: string;
  topic?: string;
  difficulty?: number;
  // preview status
  autoPinyin?: boolean;
  duplicateOf?: string; // existing word id
  dupInBatch?: boolean;
  error?: string;
}

type Field = keyof Omit<ImportRow, 'autoPinyin' | 'duplicateOf' | 'dupInBatch' | 'error'>;

const ALIASES: Record<Field, string[]> = {
  hanzi: ['hanzi', 'chinese', 'simplified', 'character', 'characters', 'word', 'vocab', 'vocabulary', '汉字', '中文', '简体', '生词', '词语'],
  traditional: ['traditional', '繁体', '繁體'],
  pinyin: ['pinyin', '拼音', 'pronunciation', 'reading'],
  definition: ['english', 'definition', 'meaning', 'translation', 'gloss', '英文', '意思', '解释'],
  pos: ['pos', 'partofspeech', 'type', 'wordtype', '词性'],
  exampleZh: ['example', 'examplesentence', 'sentence', 'examplezh', 'examplechinese', '例句'],
  examplePinyin: ['examplepinyin', 'sentencepinyin', '例句拼音'],
  exampleEn: ['exampleen', 'exampleenglish', 'exampletranslation', 'sentenceenglish', 'sentencetranslation', '例句翻译'],
  hsk: ['hsk', 'hsklevel', 'level'],
  lesson: ['lesson', 'chapter', 'unit', '课', '课文'],
  topic: ['topic', 'category', 'tag', 'tags', 'group'],
  difficulty: ['difficulty'],
};

const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9㐀-鿿]/g, '');
const hasCJK = (s: string) => /[㐀-鿿]/.test(s);
// tone-marked or tone-numbered pinyin (plain toneless latin is treated as English)
const looksPinyinToken = (s: string) => /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(s) || /^([a-zü:v]+[1-5])+[a-zü:v]*$/i.test(s);

export function autoPinyin(hanzi: string): string {
  try {
    const arr = toPinyin(hanzi, { toneType: 'symbol', type: 'array' }) as string[];
    return arr.join('');
  } catch {
    return '';
  }
}

function mapHeaders(headers: string[]): (Field | null)[] {
  const used = new Set<Field>();
  return headers.map((h) => {
    const n = normHeader(h);
    for (const [f, al] of Object.entries(ALIASES) as [Field, string[]][]) {
      if (!used.has(f) && al.some((a) => normHeader(a) === n)) {
        used.add(f);
        return f;
      }
    }
    return null;
  });
}

function finalize(r: Partial<ImportRow>): ImportRow {
  const row: ImportRow = {
    hanzi: (r.hanzi ?? '').trim(),
    traditional: r.traditional?.trim() || undefined,
    pinyin: numberedToMarked((r.pinyin ?? '').trim()),
    definition: (r.definition ?? '').trim(),
    pos: r.pos?.trim() ? posInfo(r.pos).label : undefined,
    exampleZh: r.exampleZh?.trim() || undefined,
    examplePinyin: r.examplePinyin ? numberedToMarked(r.examplePinyin.trim()) : undefined,
    exampleEn: r.exampleEn?.trim() || undefined,
    hsk: r.hsk ? Number(String(r.hsk).replace(/\D/g, '')) || undefined : undefined,
    lesson: r.lesson ? String(r.lesson).trim() : undefined,
    topic: r.topic?.trim() || undefined,
    difficulty: r.difficulty ? Math.min(5, Math.max(1, Number(r.difficulty) || 2)) : undefined,
  };
  if (!row.hanzi || !hasCJK(row.hanzi)) row.error = 'No Chinese characters found';
  else if (!row.pinyin) {
    row.pinyin = autoPinyin(row.hanzi);
    row.autoPinyin = true;
  }
  if (!row.error && !row.definition) row.error = 'Missing English definition';
  return row;
}

function fromTable(rows: string[][]): ImportRow[] {
  const clean = rows.map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean));
  if (!clean.length) return [];
  const mapped = mapHeaders(clean[0]);
  const hasHeader = mapped.filter(Boolean).length >= 2 && mapped.includes('hanzi');
  if (hasHeader) {
    return clean.slice(1).map((r) => {
      const o: Partial<ImportRow> = {};
      mapped.forEach((f, i) => {
        if (f && r[i]) (o as Record<string, string>)[f] = r[i];
      });
      return finalize(o);
    });
  }
  return clean.map((cells) => guessRow(cells));
}

/** No header: work out which cell is Chinese, which is pinyin and which is English. */
function guessRow(cells: string[]): ImportRow {
  const o: Partial<ImportRow> = {};
  const rest: string[] = [];
  for (const c of cells) {
    if (!c) continue;
    if (!o.hanzi && hasCJK(c)) o.hanzi = c;
    else if (!o.pinyin && !hasCJK(c) && isPinyinCell(c)) o.pinyin = c;
    else if (hasCJK(c) && !o.exampleZh) o.exampleZh = c;
    else rest.push(c);
  }
  o.definition = rest.shift();
  if (rest.length && !o.pos) o.pos = rest.shift();
  return finalize(o);
}

function isPinyinCell(c: string): boolean {
  const t = c.trim();
  if (/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(t)) return true;
  if (/^([a-zü:v]+[1-5]\s*)+$/i.test(t)) return true;
  return false;
}

/** Pasted text: one word per line. Accepts tabs, commas, |, " - ", " = " or plain spaces. */
export function parsePasted(text: string): ImportRow[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const delim = ['\t', '|', ' - ', ' = ', '，', ',', ';'].find((d) => lines.filter((l) => l.includes(d)).length >= Math.ceil(lines.length * 0.6));
  if (delim) {
    // a header line is allowed too
    return fromTable(lines.map((l) => l.split(delim)));
  }
  return lines.map((l) => {
    // "认真 rènzhēn serious; conscientious" or "认真 ren4zhen1 serious"
    const tokens = l.split(/\s+/);
    const o: Partial<ImportRow> = {};
    let i = 0;
    if (tokens[i] && hasCJK(tokens[i])) o.hanzi = tokens[i++];
    const py: string[] = [];
    while (i < tokens.length && !hasCJK(tokens[i]) && looksPinyinToken(tokens[i])) py.push(tokens[i++]);
    if (py.length) o.pinyin = py.join(' ');
    o.definition = tokens.slice(i).join(' ');
    return finalize(o);
  });
}

export function parseCSV(text: string): ImportRow[] {
  const res = Papa.parse<string[]>(text.trim(), { skipEmptyLines: true });
  return fromTable(res.data);
}

export async function parseExcel(buf: ArrayBuffer): Promise<ImportRow[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '' });
  return fromTable(rows as string[][]);
}

export function parseJSON(text: string): ImportRow[] {
  const data = JSON.parse(text);
  const arr: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.words) ? data.words : [];
  return arr.map((item) => {
    const obj = item as Record<string, unknown>;
    const o: Partial<ImportRow> = {};
    for (const [k, v] of Object.entries(obj)) {
      const f = mapHeaders([k])[0];
      if (f && v != null && typeof v !== 'object') (o as Record<string, string>)[f] = String(v);
    }
    // our own export format uses these names directly
    for (const f of Object.keys(ALIASES) as Field[]) if (obj[f] != null && typeof obj[f] !== 'object') (o as Record<string, string>)[f] = String(obj[f]);
    return finalize(o);
  });
}

export async function parseFile(file: File): Promise<ImportRow[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.ods')) return parseExcel(await file.arrayBuffer());
  const text = await file.text();
  if (name.endsWith('.json')) return parseJSON(text);
  if (name.endsWith('.csv') || name.endsWith('.tsv')) return name.endsWith('.tsv') ? fromTable(text.split(/\r?\n/).map((l) => l.split('\t'))) : parseCSV(text);
  return parsePasted(text);
}

/** Flag duplicates against the library and inside the batch. */
export function markDuplicates(rows: ImportRow[], existing: Word[]): ImportRow[] {
  const byHanzi = new Map(existing.map((w) => [cleanHanzi(w.hanzi), w.id]));
  const seen = new Set<string>();
  return rows.map((r) => {
    const k = cleanHanzi(r.hanzi);
    const out = { ...r };
    if (byHanzi.has(k)) out.duplicateOf = byHanzi.get(k);
    if (seen.has(k)) out.dupInBatch = true;
    seen.add(k);
    return out;
  });
}

// ---------- export ----------
const CSV_FIELDS: Field[] = ['hanzi', 'traditional', 'pinyin', 'definition', 'pos', 'exampleZh', 'examplePinyin', 'exampleEn', 'hsk', 'lesson', 'topic', 'difficulty'];

export function wordsToCSV(words: Word[], withProgress = true): string {
  const head = [...CSV_FIELDS, ...(withProgress ? ['mastery', 'correct', 'incorrect', 'lastStudied', 'nextReview', 'favorite'] : [])];
  const rows = words.map((w) => {
    const base = CSV_FIELDS.map((f) => (w as unknown as Record<string, unknown>)[f] ?? '');
    if (!withProgress) return base;
    return [
      ...base,
      // computed lazily by caller to avoid import cycles
      (w as Word & { _mastery?: number })._mastery ?? '',
      w.progress.correct,
      w.progress.incorrect,
      w.progress.lastStudied ? new Date(w.progress.lastStudied).toISOString().slice(0, 10) : '',
      w.progress.srs.lastReview ? new Date(w.progress.srs.due).toISOString().slice(0, 10) : '',
      w.favorite ? 'yes' : '',
    ];
  });
  return Papa.unparse([head, ...rows]);
}

type DownloadsApi = { save: (o: { filename: string; data: string }) => Promise<unknown> };

/**
 * Save a text file. When hosted as a Claude artifact the page uses the host's downloads capability
 * (plain <a download> is blocked there); elsewhere it falls back to a normal browser download.
 * Returns false if the viewer declined or saving isn't possible.
 */
export async function download(filename: string, content: string, type = 'text/plain'): Promise<boolean> {
  const host = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
  if (host?.use) {
    try {
      const d = (await host.use('downloads')) as DownloadsApi | null;
      if (d) {
        await d.save({ filename, data: content });
        return true;
      }
    } catch {
      return false;
    }
  }
  try {
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
