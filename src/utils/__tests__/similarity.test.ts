import { describe, it, expect } from 'vitest';
import { calculateTextSimilarity, groupSimilarItems, stemWord, tokenizeText } from '../similarity';

describe('similarity utilities', () => {
  it('should stem domain terms correctly', () => {
    expect(stemWord('laboratories')).toBe('lab');
    expect(stemWord('canteens')).toBe('canteen');
    expect(stemWord('projectors')).toBe('projector');
    expect(stemWord('washrooms')).toBe('toilet');
  });

  it('should tokenize text removing stopwords', () => {
    const tokens = tokenizeText('Please fix the broken fan in the classroom');
    expect(tokens).toContain('broken');
    expect(tokens).toContain('ac'); // 'fan' maps to 'ac'
    expect(tokens).toContain('classroom');
    expect(tokens).not.toContain('the');
    expect(tokens).not.toContain('in');
  });

  it('should calculate high similarity for related texts', () => {
    const textA = 'The AC in lab 2 is not cooling properly';
    const textB = 'Air conditioner in computer lab 2 is not working';
    const similarity = calculateTextSimilarity(textA, textB);
    expect(similarity).toBeGreaterThan(0.4);
  });

  it('should calculate zero or low similarity for unrelated texts', () => {
    const textA = 'Canteen food price is too high for meals';
    const textB = 'Bus route number 4 is arriving late';
    const similarity = calculateTextSimilarity(textA, textB);
    expect(similarity).toBeLessThan(0.3);
  });

  it('should group similar items into clusters', () => {
    const items = [
      { id: '1', text: 'Projector display is flickering in Room 101', cat: 'infrastructure', status: 'pending' as const, date: '01/09/2026' },
      { id: '2', text: 'Display monitor and projector in Room 101 need repair', cat: 'infrastructure', status: 'pending' as const, date: '01/09/2026' },
      { id: '3', text: 'Canteen meals are not hygienic', cat: 'canteen', status: 'pending' as const, date: '01/09/2026' },
    ];

    const clusters = groupSimilarItems(items, i => i.text, i => i.cat);
    expect(clusters.length).toBe(2);
    const projectorCluster = clusters.find(c => c.items.length > 1);
    expect(projectorCluster).toBeDefined();
    expect(projectorCluster?.items.length).toBe(2);
  });
});
