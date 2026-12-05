import { describe, expect, it } from 'vitest';
import { answerLabel, answeredCount, choose, columnsFor, firstOpen, isChosen, type QuizStep } from './steps';

const one: QuizStep = { key: 'use', question: 'For?', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] };
const many: QuizStep = { key: 'sports', question: 'Sports?', multiple: true, options: [{ key: 'run', label: 'Run' }, { key: 'ski', label: 'Ski' }] };

describe('quiz steps', () => {
  it('swaps a single answer and clears it when tapped again', () => {
    const a = choose({}, one, 'a');
    expect(a.use).toBe('a');
    expect(choose(a, one, 'b').use).toBe('b');
    expect(choose(a, one, 'a').use).toBeUndefined();
  });

  it('toggles several answers and drops the key when none are left', () => {
    const a = choose(choose({}, many, 'run'), many, 'ski');
    expect(a.sports).toEqual(['run', 'ski']);
    expect(isChosen(a, many, 'ski')).toBe(true);
    expect(choose(choose(a, many, 'run'), many, 'ski').sports).toBeUndefined();
  });

  it('counts answers and opens at the first unanswered question', () => {
    const a = choose({}, one, 'a');
    expect(answeredCount(a, [one, many])).toBe(1);
    expect(firstOpen(a, [one, many])).toBe(1);
    expect(firstOpen(choose(a, many, 'run'), [one, many])).toBe(0);
  });

  it('lays out few answers as tall cards and many as a grid', () => {
    expect(columnsFor(2, false)).toBe(2);
    expect(columnsFor(3, false)).toBe(3);
    expect(columnsFor(4, false)).toBe(2);
    expect(columnsFor(4, true)).toBe(4);
    expect(columnsFor(7, false)).toBe(3);
  });

  it('names what was answered, or nothing', () => {
    expect(answerLabel({ sports: ['run', 'ski'] }, many)).toBe('Run, Ski');
    expect(answerLabel({ use: 'b' }, one)).toBe('B');
    expect(answerLabel({}, one)).toBeNull();
  });
});
