import { useMemo } from 'react';
import { StepThrough, quizLabels, type QuizAnswers, type QuizStep } from '@/src/features/quiz';
import { useT } from '@/src/i18n';
import { useMultiPairQuestionnaire, useSaveQuestionnaire } from '@/src/api/useMultiPair';
import { toast } from '@/src/ui/useToastStore';
import type { LifestyleResponses, MultiPairQuestionnaire } from '@/src/api/multi-pair.types';

interface LifestyleQuestionnaireSheetProps {
  clientId: string;
  visible: boolean;
  onClose: () => void;
  /** Open on one question to fix it (from the review); saving is offered on every step. */
  startAt?: number;
}

type Opt<K extends string> = Array<{ key: K; label: string }>;

const WORK: Opt<NonNullable<LifestyleResponses['workEnvironment']>> = [
  { key: 'office', label: 'Office' }, { key: 'mixed', label: 'Mixed' }, { key: 'outdoor', label: 'Outdoors' }, { key: 'industrial', label: 'Workshop / site' },
];
const SCREENS: Opt<NonNullable<LifestyleResponses['screenTime']>> = [
  { key: 'minimal', label: 'Under 2h' }, { key: 'moderate', label: '2–5h' }, { key: 'heavy', label: '5–8h' }, { key: 'extreme', label: 'Over 8h' },
];
const OUTDOORS: Opt<NonNullable<LifestyleResponses['outdoorHours']>> = [
  { key: 'minimal', label: 'Rarely' }, { key: 'moderate', label: 'Weekends' }, { key: 'heavy', label: 'Every day' },
];
const DRIVING: Opt<NonNullable<LifestyleResponses['driving']>> = [
  { key: 'none', label: 'Rarely' }, { key: 'occasional', label: 'Sometimes' }, { key: 'daily', label: 'Every day' }, { key: 'professional', label: 'For work' },
];
const GLARE: Opt<NonNullable<LifestyleResponses['glareSensitivity']>> = [
  { key: 'none', label: 'Not at all' }, { key: 'mild', label: 'A little' }, { key: 'moderate', label: 'Somewhat' }, { key: 'severe', label: 'Very' },
];
const CONCERN: Opt<NonNullable<LifestyleResponses['primaryConcern']>> = [
  { key: 'vision', label: 'Seeing clearly' }, { key: 'style', label: 'Style' }, { key: 'protection', label: 'Protecting my eyes' }, { key: 'convenience', label: 'Convenience' },
];
const SPORTS = ['Running', 'Cycling', 'Skiing', 'Golf', 'Racquet sports', 'Water sports', 'Gym'];
const HOBBIES = ['Reading', 'Crafts', 'Music', 'Gaming', 'Photography', 'Travel'];
const PAIRS = [{ key: '0', label: 'None' }, { key: '1', label: '1' }, { key: '2', label: '2' }, { key: '3', label: '3 or more' }];

const opts = (list: string[]) => list.map((k) => ({ key: k, label: k }));

/** Saved answers → the walk-through's answers (pairs as a key, lists as lists). */
function toAnswers(r: LifestyleResponses): QuizAnswers {
  return {
    workEnvironment: r.workEnvironment, screenTime: r.screenTime, outdoorHours: r.outdoorHours, driving: r.driving,
    glareSensitivity: r.glareSensitivity, primaryConcern: r.primaryConcern,
    sports: r.sports?.length ? r.sports : undefined, hobbies: r.hobbies?.length ? r.hobbies : undefined,
    existingPairs: r.existingPairs == null ? undefined : String(Math.min(3, r.existingPairs)),
  };
}

function toResponses(a: QuizAnswers): LifestyleResponses {
  const one = (k: string) => (typeof a[k] === 'string' ? (a[k] as string) : undefined);
  const many = (k: string) => (Array.isArray(a[k]) ? (a[k] as string[]) : undefined);
  return {
    workEnvironment: one('workEnvironment'), screenTime: one('screenTime'), outdoorHours: one('outdoorHours'), driving: one('driving'),
    glareSensitivity: one('glareSensitivity'), primaryConcern: one('primaryConcern'),
    sports: many('sports'), hobbies: many('hobbies'),
    existingPairs: one('existingPairs') == null ? undefined : Number(one('existingPairs')),
  } as LifestyleResponses;
}

/** The lifestyle questions and what this client already answered. Shared by the walk-through and its review. */
export function useLifestyleQuiz(clientId: string) {
  const tr = useT();
  const { data: existing, isLoading } = useMultiPairQuestionnaire(clientId);
  // Foundry answers with one record or a list; take the most recent.
  const rows = (Array.isArray(existing) ? existing : existing ? [existing] : []) as MultiPairQuestionnaire[];
  const when = (q: MultiPairQuestionnaire) => q.updatedAt ?? q.completedAt ?? '';
  const saved = rows.length ? [...rows].sort((a, b) => when(b).localeCompare(when(a)))[0]?.responses : undefined;
  const steps: QuizStep[] = useMemo(() => [
    { key: 'workEnvironment', question: tr('quiz.work'), options: WORK },
    { key: 'screenTime', question: tr('quiz.screens'), options: SCREENS },
    { key: 'outdoorHours', question: tr('quiz.outdoors'), options: OUTDOORS },
    { key: 'driving', question: tr('quiz.driving'), options: DRIVING },
    { key: 'glareSensitivity', question: tr('quiz.glare'), options: GLARE },
    { key: 'sports', question: tr('quiz.sports'), multiple: true, options: opts([...new Set([...SPORTS, ...(saved?.sports ?? [])])]) },
    { key: 'hobbies', question: tr('quiz.hobbies'), multiple: true, options: opts([...new Set([...HOBBIES, ...(saved?.hobbies ?? [])])]) },
    { key: 'primaryConcern', question: tr('quiz.concern'), options: CONCERN },
    { key: 'existingPairs', question: tr('quiz.pairs'), options: PAIRS },
  ], [tr, saved]);
  const answers = useMemo(() => (saved ? toAnswers(saved) : {}), [saved]);
  return { steps, answers, isLoading };
}

/** Lifestyle as a walk-through: one question a screen, answers as cards (doc 11). */
export function LifestyleQuestionnaireSheet({ clientId, visible, onClose, startAt }: LifestyleQuestionnaireSheetProps) {
  const tr = useT();
  const { steps, answers, isLoading } = useLifestyleQuiz(clientId);
  const save = useSaveQuestionnaire();

  const submit = async (a: QuizAnswers) => {
    try {
      await save.mutateAsync({ customerId: clientId, responses: toResponses(a) });
      toast.success(tr('quiz.lifeSaved'));
      onClose();
    } catch {
      toast.error(tr('quiz.lifeFailTitle'), tr('quiz.lifeFailBody'));
    }
  };

  // Wait for what was saved before, so the walk-through opens on the first open question.
  if (isLoading) return null;
  return (
    <StepThrough visible={visible} onClose={onClose} title={tr('quiz.lifeTitle')} steps={steps}
      initial={answers} startAt={startAt} edit={startAt != null} doneLabel={tr('quiz.lifeDone')} busy={save.isPending}
      onDone={submit} onExit={submit} labels={quizLabels(tr)} />
  );
}
