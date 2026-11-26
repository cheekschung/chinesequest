import { useMemo, useState } from 'react';
import { useApp, useAudioReady, useRoute, navigate } from '../store/app';
import { filterWords, scopeLabel } from '../lib/scope';
import { buildPractice, buildQuestion, type Question } from '../lib/questions';
import { priority } from '../lib/mastery';
import { QuizRunner } from '../components/QuizRunner';
import { EmptyState, PageHeader } from '../components/ui';
import type { SkillKey } from '../types';
import { KIND_META, type QKind } from '../lib/questions';

/** Targeted practice for any selection: each word is asked in the form that trains its weakest skill. */
export default function Practice() {
  const { words, sets } = useApp();
  const { query } = useRoute();
  const scope = query.get('scope') || 'struggling';
  const audioOk = useAudioReady();
  const [round, setRound] = useState(0);

  const questions = useMemo<Question[]>(() => {
    const list = filterWords(words, sets, scope);
    if (!list.length) return [];
    const ordered = scope.startsWith('skill:') || scope === 'missed' || scope === 'struggling' ? list : list.slice().sort((a, b) => priority(b) - priority(a));
    if (scope.startsWith('skill:')) {
      const skill = scope.slice(6) as SkillKey;
      const kinds = (Object.keys(KIND_META) as QKind[]).filter((k) => KIND_META[k].skill === skill && (audioOk || !KIND_META[k].audio) && k !== 'sentence_order' && k !== 'listen_sentence');
      const out: Question[] = [];
      for (const w of ordered.slice(0, 15)) {
        for (const k of kinds.sort(() => Math.random() - 0.5)) {
          const q = buildQuestion(k, w, words);
          if (q) {
            out.push(q);
            break;
          }
        }
      }
      return out;
    }
    // single word: drill it a few different ways
    if (ordered.length === 1) {
      const w = ordered[0];
      return (['mc_meaning', 'type_pinyin', 'type_hanzi', 'listen_hanzi', 'missing_word', 'type_english'] as QKind[])
        .filter((k) => audioOk || !KIND_META[k].audio)
        .map((k) => buildQuestion(k, w, words))
        .filter((q): q is Question => !!q);
    }
    return buildPractice(ordered, words, audioOk, Math.min(15, ordered.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, round]);

  const label = scopeLabel(scope, sets);
  if (!questions.length)
    return (
      <div>
        <PageHeader title="Practice" zh="练习" subtitle={label} />
        <EmptyState icon="✨" title="Nothing to practise here" body={`There are no words in "${label}" right now. That's usually good news!`} action={<button className="btn-primary" onClick={() => navigate('/')}>Back to dashboard</button>} />
      </div>
    );
  return (
    <div>
      <PageHeader title="Targeted practice" zh="针对练习" subtitle={`${label} · each word is asked in the way that trains its weakest skill`} />
      <QuizRunner key={round} mode="practice" questions={questions} label={label} onExit={() => navigate('/')} onAgain={() => setRound((r) => r + 1)} />
    </div>
  );
}
