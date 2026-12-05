import type { useT } from '@/src/i18n';

export { StepThrough } from './StepThrough';
export { answerLabel } from './steps';
export type { QuizAnswers, QuizStep, QuizOption } from './steps';

/** The walk-through's own words, in the staff language. */
export function quizLabels(tr: ReturnType<typeof useT>) {
  return {
    back: tr('quiz.back'), next: tr('quiz.next'), skip: tr('quiz.skip'), close: tr('quiz.close'), several: tr('quiz.several'),
    of: (i: number, n: number) => tr('quiz.of', { i, n }),
  };
}
