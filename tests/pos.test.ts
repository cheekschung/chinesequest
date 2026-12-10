import { describe, expect, it } from 'vitest';
import { posInfo } from '../src/lib/pos';
import { parsePasted } from '../src/lib/importers';

describe('posInfo', () => {
  it('normalises abbreviations and Chinese terms', () => {
    for (const raw of ['Noun', 'noun', 'n.', '名词']) expect(posInfo(raw)).toMatchObject({ label: 'Noun', tone: 'noun' });
    expect(posInfo('adj.').label).toBe('Adjective');
    expect(posInfo('MW').label).toBe('Measure word');
  });
  it('keeps unknown types as written', () => {
    expect(posInfo(' Idiom ')).toEqual({ label: 'Idiom', tone: 'other' });
  });
});

describe('import', () => {
  it('stores the canonical word type, so filters do not split n. and Noun', () => {
    const rows = parsePasted('chinese,english,type\n朋友,friend,n.\n学习,to study,动词');
    expect(rows.map((r) => r.pos)).toEqual(['Noun', 'Verb']);
  });
});
