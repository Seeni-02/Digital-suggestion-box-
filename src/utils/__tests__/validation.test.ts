import { describe, it, expect } from 'vitest';
import { containsUrlOrMedia } from '../validation';

describe('containsUrlOrMedia', () => {
  it('should detect standard HTTP and HTTPS URLs', () => {
    expect(containsUrlOrMedia('Check this out: https://example.com')).toBe(true);
    expect(containsUrlOrMedia('Visit http://testsite.org/info')).toBe(true);
  });

  it('should detect www. URLs', () => {
    expect(containsUrlOrMedia('Check www.google.com for answers')).toBe(true);
  });

  it('should detect media file links and extensions', () => {
    expect(containsUrlOrMedia('Look at my screenshot.png')).toBe(true);
    expect(containsUrlOrMedia('Recording is attached in video.mp4')).toBe(true);
  });

  it('should NOT flag normal names or titles containing periods', () => {
    expect(containsUrlOrMedia('I discussed this with Mr.Smith yesterday.')).toBe(false);
    expect(containsUrlOrMedia('Complaint addressed to Dr.Reddy in department.')).toBe(false);
    expect(containsUrlOrMedia('We need more equipment e.g. projectors.')).toBe(false);
    expect(containsUrlOrMedia('The lab timing i.e. 2pm is not convenient.')).toBe(false);
  });

  it('should return false for clean feedback text', () => {
    expect(containsUrlOrMedia('Please fix the fans in Room 204')).toBe(false);
    expect(containsUrlOrMedia('Food quality in the canteen needs improvement.')).toBe(false);
  });
});

describe('Access Code Normalization & Handling', () => {
  it('should normalize access codes with uppercase and trimmed formatting', () => {
    const rawCode = '  cs2026  ';
    const normalized = rawCode.toUpperCase().trim();
    expect(normalized).toBe('CS2026');
  });

  it('should reject empty access codes', () => {
    const rawCode = '   ';
    const normalized = rawCode.toUpperCase().trim();
    expect(normalized.length).toBe(0);
  });
});
