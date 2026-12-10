import { describe, expect, it } from 'vitest';
import { posInfo, posList } from '../src/lib/pos';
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

describe('posList', () => {
  it('adds the second type only while the stored type is the built-in one', () => {
    expect(posList({ hanzi: '考试', pos: 'Noun' })).toEqual(['Noun', 'Verb']);
    expect(posList({ hanzi: '考试', pos: 'Phrase' })).toEqual(['Phrase']);
    expect(posList({ hanzi: '朋友', pos: 'Noun' })).toEqual(['Noun']);
    expect(posList({ hanzi: '考试', pos: '' })).toEqual([]);
  });
});
