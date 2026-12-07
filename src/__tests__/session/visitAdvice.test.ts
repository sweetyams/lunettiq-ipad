import { describe, it, expect } from 'vitest';
import { visitAdvice } from '@/src/features/visit/advice';

const keys = (a: ReturnType<typeof visitAdvice>) => a.map((x) => x.key);

describe('visit advice', () => {
  it('suggests two pairs with blue light on the everyday pair for glasses + sun + screens', () => {
    const a = visitAdvice(['glasses', 'sunglasses'], { screenTime: 'extreme' }, false);
    expect(keys(a)).toEqual(['twoPairs', 'screens']);
    expect(a[0]!.why).toMatch(/Blue light on the everyday pair/);
  });

  it('offers nothing before there is anything to go on', () => {
    expect(visitAdvice([], null, false)).toEqual([]);
    expect(visitAdvice(['glasses'], null, false)).toEqual([]);
  });

  it('reads the lifestyle answers', () => {
    const a = visitAdvice(['glasses'], { driving: 'daily', outdoorHours: 'heavy', sports: ['Cycling'], hobbies: ['Reading'], existingPairs: '0' }, false);
    expect(keys(a)).toEqual(['night', 'sun', 'sport', 'near', 'first']);
  });

  it('does not offer sunglasses to someone already buying them', () => {
    expect(keys(visitAdvice(['sunglasses'], { outdoorHours: 'heavy' }, false))).not.toContain('sun');
  });

  it('speaks French', () => {
    expect(visitAdvice(['glasses', 'sunglasses'], null, true)[0]!.title).toMatch(/Deux paires/);
  });
});
