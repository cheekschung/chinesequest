// Part-of-speech display info. Imported lists spell types many ways (n., adj, 动词…), so normalise before styling.
export type PosTone = 'noun' | 'verb' | 'adj' | 'adv' | 'other';

const TYPES: [label: string, zh: string, tone: PosTone, aliases: string[]][] = [
  ['Noun', '名词', 'noun', ['n']],
  ['Verb', '动词', 'verb', ['v', 'vt', 'vi', 'vo']],
  ['Adjective', '形容词', 'adj', ['adj', 'sv']],
  ['Adverb', '副词', 'adv', ['adv']],
  ['Pronoun', '代词', 'other', ['pron']],
  ['Measure word', '量词', 'other', ['m', 'mw', 'measure', 'classifier']],
  ['Preposition', '介词', 'other', ['prep']],
  ['Conjunction', '连词', 'other', ['conj']],
  ['Particle', '助词', 'other', ['part']],
  ['Number', '数词', 'other', ['num', 'numeral']],
  ['Phrase', '短语', 'other', ['phr']],
  ['Interjection', '叹词', 'other', ['interj', 'int']],
];

export function posInfo(raw: string): { label: string; zh?: string; tone: PosTone } {
  const key = raw.trim().toLowerCase().replace(/\./g, '');
  const hit = TYPES.find(([label, zh, , aliases]) => key === label.toLowerCase() || key === zh || aliases.includes(key));
  return hit ? { label: hit[0], zh: hit[1], tone: hit[2] } : { label: raw.trim(), tone: 'other' };
}

// Built-in words that are commonly used as a second type: [stored type, also used as].
const ALSO: Record<string, [string, string]> = {
  考试: ['Noun', 'Verb'],
  工作: ['Verb', 'Noun'],
  练习: ['Verb', 'Noun'],
  生气: ['Adjective', 'Verb'],
  感动: ['Adjective', 'Verb'],
  满意: ['Adjective', 'Verb'],
  明白: ['Verb', 'Adjective'],
  还是: ['Conjunction', 'Adverb'],
};

/** All types of a word. The second one is looked up, so words already saved on a device get it too. */
export function posList(w: { hanzi: string; pos?: string }): string[] {
  if (!w.pos?.trim()) return [];
  const { label } = posInfo(w.pos);
  const also = ALSO[w.hanzi];
  return also?.[0] === label ? [...also] : [label];
}
