# ChineseQuest 你的中文学习之旅

A gamified Mandarin learning app: vocabulary library, spaced repetition, an intelligent six-skill mastery engine, ten study modes, boss battles, achievements and analytics. Everything runs in the browser and is saved locally in IndexedDB.

## Quick start

Requires Node.js 18 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Type-checks and builds a static site into `dist/` (deploy anywhere: Vercel, Netlify, GitHub Pages) |
| `npm run build:single` | Builds one self-contained `dist-single/index.html` you can open or host on its own |
| `npm run preview` | Serves the production build locally |
| `npx vitest run` | Runs the engine tests (pinyin, spaced repetition, mastery, XP, importers, and checks on every seed word and sentence) |

## Using it

- **Your progress is saved automatically** in this browser. Refreshing or closing the tab never resets it.
- **Moving devices or browsers:** Settings → Export full backup, then Restore on the other device.
- **Your school vocabulary:** Library → Paste list or Import (CSV, Excel, JSON). Columns are detected automatically, missing pinyin is generated, tone numbers (`ren4zhen1`) are converted, and duplicates are flagged. Remove the 130 sample words with one click.
- **Study a specific list:** create a set in Library → Sets (or tag words with a lesson/topic) and pick it in the "Studying" selector at the top of any game.
- **Audio** uses your browser's Mandarin voice (Web Speech API). Chrome, Edge and Safari normally include one. If none is found, the app says so and shows pinyin instead.

## How learning is measured

Each word tracks six skills separately: character recognition, English meaning recall, Chinese recall, pinyin & tones, listening, and sentence usage. Overall mastery is a weighted blend where producing an answer (typing, building sentences) counts more than recognising one (multiple choice).

| Mastery | Level |
|---|---|
| 0% | Not studied |
| 1–39% | Needs practice |
| 40–69% | Learning |
| 70–89% | Familiar (needs correct recall on 2+ different days) |
| 90–100% | Mastered (needs correct recall on 3+ different days and a review interval of a week or more) |

Multiple choice alone cannot push a word past "Learning". Mastery decays when reviews are badly overdue.

**Spaced repetition:** Again repeats the card later in the same session; Hard = 1 day, Good = 3 days, Easy = 7 days; continued success climbs 14 → 30 → 60 → 120 days. Answers in games only move the schedule when a word is actually due, so grinding a game can't fast-forward a word.

**XP** is kept separate from mastery: multiple choice / flashcard +5, matching pair +10, listening +15, typed answer +20, sentence +25, newly mastered word +50, daily goal +100, boss +200. Combos multiply XP (5 → 1.25×, 10 → 1.5×, 20 → 2×). Repeating the same word in the same mode on one day gives diminishing XP, hints halve it, and easy questions on mastered words give less.

## Modes

Dashboard (every stat clickable), Vocabulary Library, Flashcards (5 directions + adaptive), Matching (4 pair types, adaptive difficulty, high scores), Sentence Builder (36 curated sentences across 9 grammar points, every valid word order listed), Multiple Choice, Typing (hanzi, English, pinyin, audio, missing word), Listening (normal + slow, sentence rebuild), Pinyin & Tones (animated contours, three drills, separate tone accuracy), Speed (30/60/120 s, survival, endless; wrong answers cost points so guessing doesn't pay), Daily Review, targeted Practice, five Boss Battles that unlock with real progress, Achievements, daily quests, weekly challenges, a coin shop for cosmetics, and Statistics.

The Sentence Builder only uses the curated, hand-checked sentences, because a sentence pulled from your own examples could have valid word orders the app doesn't know about. Your own example sentences are used for the Missing-word typing exercise instead, which trains the same sentence-usage skill.

## Architecture

```
src/
  types.ts            data model (Word, progress, attempts, profile)
  lib/db.ts           Dexie/IndexedDB schema, seeding, daily decay + snapshots
  lib/record.ts       the only place study activity is written (answers, XP, quests, boss wins)
  lib/mastery.ts      six-skill mastery engine and decay
  lib/srs.ts          spaced-repetition scheduler
  lib/xp.ts           XP, levels, combos, anti-farming
  lib/pinyin.ts       tone marks ↔ numbers, syllable segmentation, answer comparison
  lib/questions.ts    question generation shared by all quiz-style modes
  lib/importers.ts    paste / CSV / Excel / JSON import, CSV export
  lib/stats.ts, progress.ts, plan.ts   analytics, achievements/quests, study plan + boss unlocks
  data/               seed vocabulary, curated sentences, bosses and shop items
  components/         UI kit, QuestionView, QuizRunner, FlashcardSession, SentenceTiles…
  pages/              one file per sidebar tab
tests/engine.test.ts
```

Stack: React 18, TypeScript, Tailwind CSS, Framer Motion, Recharts, Lucide icons, Dexie (IndexedDB), Web Speech API, pinyin-pro (auto pinyin), PapaParse and SheetJS (imports).

### Adding cloud sync later (e.g. Supabase)

All reads go through Dexie live queries and all writes go through `lib/db.ts` and `lib/record.ts`. To add sync: create matching tables (`words`, `sets`, `attempts`, `sessions`, `snapshots`, `profile`) keyed by user id, add Supabase Auth, and push/pull changes in those two modules (or use Dexie's sync add-ons). The backup JSON format (`lib/backup.ts`) is a ready-made migration path for existing local data.

For debugging, `__cq.db` is available in the browser console (e.g. `await __cq.db.words.toArray()`).
