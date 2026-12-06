import { describe, it, expect } from 'vitest';
import { VISIT_STEPS, nextStep, prevStep, stepDone, firstStepFor, type StepFacts } from '@/src/features/visit/steps';

const facts = (over: Partial<StepFacts> = {}): StepFacts => ({
  purposes: [], hasContact: false, hasRx: false, hasFit: false, hasLifestyle: false, framesTried: 0, loved: 0, ...over,
});

describe('visit spine', () => {
  it('walks Welcome → Lifestyle → Frames → File → Quote → Close', () => {
    expect(VISIT_STEPS).toEqual(['welcome', 'lifestyle', 'frames', 'file', 'quote', 'close']);
    expect(nextStep('frames')).toBe('file');
    expect(nextStep('file')).toBe('quote');
    expect(nextStep('close')).toBeNull();
    expect(prevStep('welcome')).toBeNull();
    expect(prevStep('file')).toBe('frames');
    expect(prevStep('lifestyle')).toBe('welcome');
  });

  it('marks steps done from what is on file, never Close', () => {
    expect(stepDone('welcome', facts({ purposes: ['glasses'] }))).toBe(true);
    expect(stepDone('file', facts({ hasContact: true }))).toBe(false);
    expect(stepDone('file', facts({ hasContact: true, hasRx: true }))).toBe(true);
    expect(stepDone('frames', facts({ framesTried: 2 }))).toBe(true);
    expect(stepDone('quote', facts({ framesTried: 2, loved: 0 }))).toBe(false);
    expect(stepDone('close', facts({ purposes: ['glasses'], framesTried: 9, loved: 9 }))).toBe(false);
  });

  it('pickups and adjustments skip to Close', () => {
    expect(firstStepFor(['pickup'])).toBe('close');
    expect(firstStepFor(['adjustment', 'pickup'])).toBe('close');
    expect(firstStepFor(['pickup', 'glasses'])).toBe('welcome');
    expect(firstStepFor([])).toBe('welcome');
  });
});

import { isSunPath as _isSunPath, stepDone as _stepDone } from '@/src/features/visit/steps';
describe('sun path', () => {
  const base = { purposes: [] as never[], hasContact: true, hasRx: false, hasFit: false, hasLifestyle: false, framesTried: 0, loved: 0 };
  it('sunglasses-only visits do not need a prescription on file', () => {
    expect(_isSunPath(['sunglasses'])).toBe(true);
    expect(_isSunPath(['sunglasses', 'glasses'])).toBe(false);
    expect(_stepDone('file', { ...base, purposes: ['sunglasses'] })).toBe(true);
    expect(_stepDone('file', { ...base, purposes: ['glasses'] })).toBe(false);
  });
});
