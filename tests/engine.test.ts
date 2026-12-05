import { describe, it, expect } from 'vitest';
import { stripTones, segment, tonesOf, comparePinyin, numberedToMarked, markedToNumbered, toneVariants } from '../src/lib/pinyin';
import { schedule, newSrs, isDue } from '../src/lib/srs';
import { newProgress, applyAnswer, masteryOf, bandOf, decayProgress } from '../src/lib/mastery';
import { levelInfo, comboMultiplier, farmFactor } from '../src/lib/xp';
import { SEED_WORDS } from '../src/data/seedWords';
import { SENTENCES, checkOrder } from '../src/data/sentences';
import { checkEnglish, checkChinese } from '../src/lib/answer';
import { parsePasted, parseCSV } from '../src/lib/importers';
import { streaks, dailyQuests } from '../src/lib/progress';
import { tonePick } from '../src/lib/questions';
import { dayKey, addDays, DAY_MS } from '../src/lib/date';

describe('pinyin', () => {
  it('segments words', () => {
    expect(segment('rènzhēn')).toEqual(['rèn', 'zhēn']);
    expect(segment('fangan')).toEqual(['fan', 'gan']);
    expect(segment('kěnéng')).toEqual(['kě', 'néng']);
    expect(segment("nǚ'ér")).toEqual(['nǚ', 'ér']);
    expect(segment('xièxie')).toEqual(['xiè', 'xie']);
    expect(segment('zhèr')).toEqual(['zhèr']);
    expect(segment('Zhōngguó')).toEqual(['Zhōng', 'guó']);
  });
  it('reads tones', () => {
    expect(tonesOf('xièxie')).toEqual([4, 5]);
    expect(tonesOf('nǐhǎo')).toEqual([3, 3]);
  });
  it('converts numbers and marks', () => {
    expect(numberedToMarked('ren4zhen1')).toBe('rènzhēn');
    expect(numberedToMarked('xie4xie')).toBe('xièxie');
    expect(numberedToMarked('lv3you2')).toBe('lǚyóu');
    expect(numberedToMarked('gou3')).toBe('gǒu');
    expect(numberedToMarked('liu2')).toBe('liú');
    expect(markedToNumbered('rènzhēn')).toBe('ren4 zhen1');
  });
  it('compares answers', () => {
    expect(comparePinyin('ren4 zhen1', 'rènzhēn')).toBe('exact');
    expect(comparePinyin('rènzhēn', 'rènzhēn')).toBe('exact');
    expect(comparePinyin('ren2zhen1', 'rènzhēn')).toBe('tones');
    expect(comparePinyin('renzhen', 'rènzhēn')).toBe('tones');
    expect(comparePinyin('renshi', 'rènzhēn')).toBe('wrong');
    expect(comparePinyin('Ni3 hao3', 'nǐhǎo')).toBe('exact');
    expect(comparePinyin('lv3you2', 'lǚyóu')).toBe('exact');
  });
  it('tone variants differ from target', () => {
    const v = toneVariants('rènzhēn', 3);
    expect(v.length).toBe(3);
    expect(v).not.toContain('rènzhēn');
  });
});

describe('seed data', () => {
  it('has 100+ unique words', () => {
    expect(SEED_WORDS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(SEED_WORDS.map((w) => w.hanzi)).size).toBe(SEED_WORDS.length);
  });
  it('pinyin syllables match characters', () => {
    for (const w of SEED_WORDS) {
      const segs = segment(w.pinyin);
      expect(segs, w.hanzi).not.toBeNull();
      expect(segs!.length, `${w.hanzi} ${w.pinyin}`).toBe(Array.from(w.hanzi).length);
    }
  });
  it('examples contain the word and have parseable pinyin', () => {
    for (const w of SEED_WORDS) {
      expect(w.exampleZh.includes(w.hanzi), w.hanzi).toBe(true);
      const cjk = Array.from(w.exampleZh).filter((c) => /[㐀-鿿]/.test(c)).length;
      const py = w.examplePinyin.replace(/[.,!?:"“”]/g, ' ').trim().split(/\s+/).flatMap((t) => segment(t) ?? ['??']);
      const erhua = py.filter((x) => { const b = stripTones(x).toLowerCase(); return b !== 'er' && b.endsWith('r'); }).length;
      expect(py.length + erhua, `${w.exampleZh} | ${w.examplePinyin}`).toBe(cjk);
    }
  });
  it('every tone pick question is answerable', () => {
    for (const w of SEED_WORDS) {
      const q = tonePick({ ...w, id: 'x', createdAt: 0, progress: newProgress() } as never);
      if (!q) continue;
      expect(q.options!.filter((o) => o.correct).length, w.hanzi).toBe(1);
    }
  });
});

describe('sentences', () => {
  it('tokens join to the display text', () => {
    for (const s of SENTENCES) {
      const plain = s.display.replace(/[，。？！：“”]/g, '');
      expect(s.tokens.join(''), s.id).toBe(plain);
      for (const alt of s.alternatives ?? []) expect([...alt].sort(), s.id).toEqual([...s.tokens].sort());
      const cjk = Array.from(plain).length;
      const py = s.pinyin.replace(/[.,!?:"“”]/g, ' ').trim().split(/\s+/).flatMap((t) => segment(t) ?? ['??']);
      const erhua = py.filter((x) => { const b = stripTones(x).toLowerCase(); return b !== 'er' && b.endsWith('r'); }).length;
      expect(py.length + erhua, `${s.display} | ${s.pinyin}`).toBe(cjk);
    }
  });
  it('accepts alternatives and flags wrong ones', () => {
    const s = SENTENCES.find((x) => x.id === 'tp1')!;
    expect(checkOrder(s, ['我', '昨天', '去了', '学校']).correct).toBe(true);
    expect(checkOrder(s, ['昨天', '我', '去了', '学校']).correct).toBe(true);
    const bad = checkOrder(s, ['我', '去了', '学校', '昨天']);
    expect(bad.correct).toBe(false);
    expect(bad.wrongIdx.length).toBeGreaterThan(0);
  });
});

describe('srs', () => {
  const now = new Date(2026, 0, 10, 12).getTime();
  it('follows the interval ladder', () => {
    let s = newSrs(now);
    s = schedule(s, 'good', now);
    expect(s.interval).toBe(3);
    s = schedule(s, 'good', now);
    expect(s.interval).toBe(7);
    s = schedule(s, 'good', now);
    expect(s.interval).toBe(14);
    s = schedule(s, 'good', now);
    expect(s.interval).toBe(30);
    s = schedule(s, 'good', now);
    expect(s.interval).toBe(60);
    expect(schedule(newSrs(now), 'hard', now).interval).toBe(1);
    expect(schedule(newSrs(now), 'easy', now).interval).toBe(7);
    const again = schedule(s, 'again', now);
    expect(again.due).toBe(now);
    expect(isDue(again, now)).toBe(true);
  });
});

describe('mastery', () => {
  it('cannot be mastered in one day', () => {
    let p = newProgress();
    const now = Date.now();
    for (let i = 0; i < 30; i++) {
      for (const skill of ['recognition', 'meaning', 'recall', 'pinyin', 'listening', 'sentence'] as const) {
        p = applyAnswer(p, { skill, correct: true, strength: 'active', now }).progress;
      }
    }
    expect(masteryOf(p)).toBeLessThanOrEqual(69);
  });
  it('reaches mastered over several days', () => {
    let p = newProgress();
    let t = new Date(2026, 0, 1, 9).getTime();
    let newly = false;
    for (let d = 0; d < 6; d++) {
      for (const skill of ['recognition', 'meaning', 'recall', 'pinyin', 'listening', 'sentence'] as const) {
        const o = applyAnswer(p, { skill, correct: true, strength: 'active', now: t, rating: skill === 'recall' ? 'good' : undefined });
        p = o.progress;
        newly ||= o.newlyMastered;
      }
      t += 8 * DAY_MS;
    }
    expect(bandOf(masteryOf(p))).toBe('mastered');
    expect(newly).toBe(true);
  });
  it('multiple choice alone cannot reach familiar', () => {
    let p = newProgress();
    let t = Date.now();
    for (let d = 0; d < 10; d++) {
      for (let i = 0; i < 5; i++) for (const skill of ['recognition', 'meaning', 'recall', 'pinyin', 'listening', 'sentence'] as const) p = applyAnswer(p, { skill, correct: true, strength: 'passive', now: t }).progress;
      t += DAY_MS;
    }
    expect(masteryOf(p)).toBeLessThan(70);
  });
  it('decays when badly overdue', () => {
    let p = newProgress();
    const t = Date.now() - 40 * DAY_MS;
    p = applyAnswer(p, { skill: 'recall', correct: true, strength: 'active', now: t, rating: 'good' }).progress;
    const d = decayProgress(p, 10);
    expect(d).not.toBeNull();
    expect(d!.skills.recall.score).toBeLessThan(p.skills.recall.score);
  });
});

describe('xp', () => {
  it('levels and combos', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(100).level).toBe(2);
    expect(comboMultiplier(5)).toBe(1.25);
    expect(comboMultiplier(10)).toBe(1.5);
    expect(comboMultiplier(20)).toBe(2);
    expect(farmFactor(4, 50, false)).toBeLessThan(0.5);
  });
  it('streaks', () => {
    const today = Date.now();
    const rec: Record<string, number> = {};
    for (let i = 0; i < 5; i++) rec[dayKey(addDays(today, -i))] = 3;
    rec[dayKey(addDays(today, -10))] = 1;
    expect(streaks(rec, today)).toEqual({ current: 5, longest: 5 });
  });
});

describe('answers', () => {
  it('english', () => {
    expect(checkEnglish('serious', 'serious; conscientious')).toBe(true);
    expect(checkEnglish('think', 'to think; to feel')).toBe(true);
    expect(checkEnglish('to feel', 'to think; to feel')).toBe(true);
    expect(checkEnglish('conscientous', 'serious; conscientious')).toBe(true);
    expect(checkEnglish('happy', 'serious; conscientious')).toBe(false);
  });
  it('chinese via hanzi or pinyin', () => {
    const w = { hanzi: '认真', traditional: '認真', pinyin: 'rènzhēn' };
    expect(checkChinese('认真', w).verdict).toBe('exact');
    expect(checkChinese('認真', w).verdict).toBe('exact');
    expect(checkChinese('ren4zhen1', w).verdict).toBe('exact');
    expect(checkChinese('renzhen', w).verdict).toBe('tones');
    expect(checkChinese('认识', w).verdict).toBe('wrong');
  });
});

describe('import', () => {
  it('parses pasted lines in several formats', () => {
    const rows = parsePasted('认真 rènzhēn serious; conscientious\n学习 xue2xi2 to study\n朋友 friend');
    expect(rows[0]).toMatchObject({ hanzi: '认真', pinyin: 'rènzhēn', definition: 'serious; conscientious' });
    expect(rows[1]).toMatchObject({ hanzi: '学习', pinyin: 'xuéxí', definition: 'to study' });
    expect(rows[2].hanzi).toBe('朋友');
    expect(rows[2].autoPinyin).toBe(true);
    expect(rows[2].pinyin.startsWith('péngy')).toBe(true);
  });
  it('parses tab separated and csv with headers', () => {
    const tab = parsePasted('认真\trènzhēn\tserious\n明白\tmíngbai\tto understand');
    expect(tab.length).toBe(2);
    expect(tab[1].definition).toBe('to understand');
    const csv = parseCSV('Chinese,Pinyin,English,Lesson\n认真,rènzhēn,serious,Unit 3\n饿,,hungry,Unit 3');
    expect(csv[0]).toMatchObject({ hanzi: '认真', lesson: 'Unit 3' });
    expect(csv[1].pinyin).toBe('è');
  });
  it('flags invalid lines', () => {
    const rows = parsePasted('hello world');
    expect(rows[0].error).toBeTruthy();
  });
});

describe('daily quests', () => {
  it('returns four distinct quests for every day over ten years', () => {
    for (let i = 0; i < 3653; i++) {
      const day = dayKey(addDays(new Date(2026, 0, 1).getTime(), i));
      const ids = dailyQuests(day).map((q) => q?.id);
      expect(ids, day).not.toContain(undefined);
      expect(new Set(ids).size, day).toBe(4);
    }
  });
});
