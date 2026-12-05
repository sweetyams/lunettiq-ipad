/**
 * A quiz as a walk-through (doc 11): one question a screen, answers as cards. Pure, tested.
 * An answer is one option key, or a list of them when the step takes several.
 */
export interface QuizOption { key: string; label: string; sub?: string }
export interface QuizStep {
  key: string;
  question: string;
  hint?: string;
  options: QuizOption[];
  /** Several answers allowed; the walk-through then waits for Next instead of moving on by itself. */
  multiple?: boolean;
}
export type QuizAnswers = Record<string, string | string[] | undefined>;

export function isChosen(answers: QuizAnswers, step: QuizStep, option: string): boolean {
  const v = answers[step.key];
  return Array.isArray(v) ? v.includes(option) : v === option;
}

/** Tapping a card: single steps swap (tapping the chosen one clears it), multiple steps toggle. */
export function choose(answers: QuizAnswers, step: QuizStep, option: string): QuizAnswers {
  if (step.multiple) {
    const cur = Array.isArray(answers[step.key]) ? (answers[step.key] as string[]) : [];
    const next = cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option];
    return { ...answers, [step.key]: next.length ? next : undefined };
  }
  return { ...answers, [step.key]: answers[step.key] === option ? undefined : option };
}

export function isAnswered(answers: QuizAnswers, step: QuizStep): boolean {
  const v = answers[step.key];
  return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
}

export function answeredCount(answers: QuizAnswers, steps: QuizStep[]): number {
  return steps.filter((s) => isAnswered(answers, s)).length;
}

/** Where to open: the first question without an answer, else the first. */
export function firstOpen(answers: QuizAnswers, steps: QuizStep[]): number {
  const i = steps.findIndex((s) => !isAnswered(answers, s));
  return i < 0 ? 0 : i;
}

/** Cards per row for a step: few answers get tall cards, many get a tighter grid. */
export function columnsFor(count: number, wide: boolean): number {
  if (count <= 2) return 2;
  if (count === 3) return 3;
  if (count <= 4) return wide ? count : 2;
  return wide ? 4 : 3;
}

/** What was answered, in the answers' own words ("Crafts, Music"); null when nothing was. */
export function answerLabel(answers: QuizAnswers, step: QuizStep): string | null {
  const labels = step.options.filter((o) => isChosen(answers, step, o.key)).map((o) => o.label);
  return labels.length ? labels.join(', ') : null;
}
