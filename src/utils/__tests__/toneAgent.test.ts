import { describe, it, expect } from 'vitest';
import { correctTone, isToxic } from '../toneAgent';

describe('toneAgent', () => {
  it('should not modify mundane infrastructure vocabulary like garbage or trash', () => {
    const text = 'Please clean the garbage bin near the hostel mess';
    const result = correctTone(text);
    expect(result.correctedText).toBe(text);
    expect(result.hasCorrections).toBe(false);
  });

  it('should sanitize toxic insults and vulgar language into polite terms', () => {
    const text = 'The coordinator is an idiot and stupid';
    const result = correctTone(text);
    expect(result.hasCorrections).toBe(true);
    expect(result.correctedText).toContain('uninformed');
    expect(result.correctedText).toContain('illogical');
  });

  it('should detect toxicity correctly', () => {
    expect(isToxic('This is a completely normal message')).toBe(false);
    expect(isToxic('Shut up you fool')).toBe(true);
  });
});
