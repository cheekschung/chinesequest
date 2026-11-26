// Bosses, shop items, achievements and quest templates.
import type { QKind } from '../lib/questions';

export interface BossDef {
  id: string;
  name: string;
  zh: string;
  emoji: string;
  hp: number;
  hit: number; // damage to the player on a wrong answer
  timePerQ: number; // seconds, 0 = untimed
  kinds: QKind[];
  unlockText: string;
  coins: number;
  reward: string; // shop item id granted on first win
  color: string;
}

export const BOSSES: BossDef[] = [
  {
    id: 'guardian', name: 'Vocabulary Guardian', zh: '词汇守护者', emoji: '🛡️', hp: 100, hit: 20, timePerQ: 0,
    kinds: ['mc_meaning', 'mc_hanzi', 'type_english', 'listen_meaning'],
    unlockText: 'Study at least 15 words', coins: 80, reward: 'avatar-guardian', color: '#38bdf8',
  },
  {
    id: 'tone', name: 'Tone Master', zh: '声调大师', emoji: '🎼', hp: 120, hit: 22, timePerQ: 20,
    kinds: ['tone_pick', 'mc_pinyin', 'listen_hanzi', 'type_pinyin'],
    unlockText: 'Defeat the Vocabulary Guardian and answer 40 tone questions', coins: 120, reward: 'frame-tonal', color: '#a78bfa',
  },
  {
    id: 'dragon', name: 'Grammar Dragon', zh: '语法龙', emoji: '🐉', hp: 150, hit: 25, timePerQ: 30,
    kinds: ['sentence_order', 'missing_word', 'mc_meaning', 'sentence_order'],
    unlockText: 'Defeat the Tone Master and build 10 correct sentences', coins: 160, reward: 'theme-dragon', color: '#f43f5e',
  },
  {
    id: 'samurai', name: 'Sentence Samurai', zh: '句子武士', emoji: '⚔️', hp: 180, hit: 28, timePerQ: 25,
    kinds: ['sentence_order', 'listen_sentence', 'type_hanzi', 'missing_word', 'listen_type'],
    unlockText: 'Defeat the Grammar Dragon, build 25 sentences and get 30 words to Familiar', coins: 220, reward: 'avatar-samurai', color: '#f59e0b',
  },
  {
    id: 'overlord', name: 'Mandarin Overlord', zh: '普通话霸主', emoji: '👑', hp: 240, hit: 30, timePerQ: 20,
    kinds: ['type_hanzi', 'type_pinyin', 'listen_type', 'sentence_order', 'tone_pick', 'missing_word', 'listen_sentence', 'type_english'],
    unlockText: 'Defeat the Samurai, get 80 words to Familiar and reach 85% tone accuracy', coins: 400, reward: 'frame-imperial', color: '#10b981',
  },
];

export type ShopKind = 'theme' | 'avatar' | 'frame' | 'effect';
export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  price: number; // 0 = free / boss reward only when bossOnly
  value: string; // css class key, emoji, etc.
  bossOnly?: boolean;
  preview?: string[]; // colors
}

export const SHOP: ShopItem[] = [
  { id: 'theme-violet', kind: 'theme', name: 'Violet Night', price: 0, value: 'violet', preview: ['#7c5cff', '#3b82f6'] },
  { id: 'theme-ocean', kind: 'theme', name: 'Ocean', price: 150, value: 'ocean', preview: ['#0ea5e9', '#14b8a6'] },
  { id: 'theme-jade', kind: 'theme', name: 'Jade', price: 150, value: 'jade', preview: ['#10b981', '#84cc16'] },
  { id: 'theme-sunset', kind: 'theme', name: 'Sunset', price: 200, value: 'sunset', preview: ['#f97316', '#ec4899'] },
  { id: 'theme-sakura', kind: 'theme', name: 'Sakura', price: 200, value: 'sakura', preview: ['#f472b6', '#c084fc'] },
  { id: 'theme-dragon', kind: 'theme', name: 'Dragon Red', price: 0, value: 'dragon', bossOnly: true, preview: ['#ef4444', '#f59e0b'] },
  { id: 'avatar-panda', kind: 'avatar', name: 'Panda', price: 0, value: '🐼' },
  { id: 'avatar-fox', kind: 'avatar', name: 'Fox', price: 60, value: '🦊' },
  { id: 'avatar-tiger', kind: 'avatar', name: 'Tiger', price: 100, value: '🐯' },
  { id: 'avatar-dumpling', kind: 'avatar', name: 'Dumpling', price: 80, value: '🥟' },
  { id: 'avatar-lantern', kind: 'avatar', name: 'Lantern', price: 120, value: '🏮' },
  { id: 'avatar-dragon', kind: 'avatar', name: 'Dragon', price: 250, value: '🐲' },
  { id: 'avatar-guardian', kind: 'avatar', name: 'Guardian', price: 0, value: '🛡️', bossOnly: true },
  { id: 'avatar-samurai', kind: 'avatar', name: 'Samurai', price: 0, value: '⚔️', bossOnly: true },
  { id: 'frame-none', kind: 'frame', name: 'Plain', price: 0, value: 'none' },
  { id: 'frame-glow', kind: 'frame', name: 'Glow ring', price: 120, value: 'glow' },
  { id: 'frame-jade', kind: 'frame', name: 'Jade ring', price: 200, value: 'jade' },
  { id: 'frame-gold', kind: 'frame', name: 'Gold ring', price: 350, value: 'gold' },
  { id: 'frame-tonal', kind: 'frame', name: 'Tonal rainbow', price: 0, value: 'tonal', bossOnly: true },
  { id: 'frame-imperial', kind: 'frame', name: 'Imperial', price: 0, value: 'imperial', bossOnly: true },
  { id: 'effect-classic', kind: 'effect', name: 'Classic confetti', price: 0, value: 'classic' },
  { id: 'effect-lunar', kind: 'effect', name: 'Red & gold', price: 100, value: 'lunar' },
  { id: 'effect-jade', kind: 'effect', name: 'Jade burst', price: 100, value: 'jade' },
  { id: 'effect-stars', kind: 'effect', name: 'Starfall', price: 180, value: 'stars' },
];

export const FREE_ITEMS = SHOP.filter((i) => i.price === 0 && !i.bossOnly).map((i) => i.id);
