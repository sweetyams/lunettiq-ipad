import { describe, expect, it } from 'vitest';
import { colourFromName } from './colourNames';

describe('swatch colour from a colour name', () => {
  it('reads plain and compound names, either language', () => {
    expect(colourFromName('BLACK')?.hex).toBe('#111111');
    expect(colourFromName('Crystal blue')?.hex).toBe('#E6ECEF');
    expect(colourFromName('Bleu')?.hex).toBe('#2F5FA8');
  });
  it('gives tortoise two tones', () => {
    expect(colourFromName('Tortoise')).toEqual({ hex: '#6B4423', hex2: '#1E1410' });
  });
  it('says nothing for a name it does not know', () => {
    expect(colourFromName('MARAIS')).toBeNull();
    expect(colourFromName(null)).toBeNull();
  });
});
