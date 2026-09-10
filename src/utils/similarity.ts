import { ItemGroup } from '../types';

// Common English stopwords and generic complaint filler words to ignore during text clustering
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall',
  'should', 'may', 'might', 'must', 'can', 'could', 'of', 'for', 'in', 'to', 'on',
  'with', 'at', 'by', 'from', 'up', 'about', 'into', 'over', 'after', 'this', 'that',
  'these', 'those', 'it', 'its', 'they', 'them', 'their', 'we', 'us', 'our', 'you',
  'your', 'he', 'him', 'his', 'she', 'her', 'i', 'me', 'my', 'please', 'need', 'needs',
  'want', 'wants', 'there', 'here', 'very', 'too', 'also', 'not', 'no', 'so', 'if',
  'when', 'where', 'more', 'less', 'many', 'some', 'any', 'all', 'make', 'makes',
  'give', 'gives', 'get', 'gets', 'add', 'adds', 'provide', 'provides', 'providing',
  'improve', 'improves', 'improvement', 'improvements', 'issue', 'issues', 'problem',
  'problems', 'complaint', 'complaints', 'suggestion', 'suggestions', 'request',
  'requests', 'regarding', 'related', 'facing', 'bad', 'good', 'poor', 'proper',
  'properly', 'kindly', 'dept', 'department', 'college', 'campus', 'student',
  'students', 'sir', 'maam', 'madam', 'etc', 'working', 'fixed', 'repair'
]);

/**
 * Normalizes English words to their base stem (stripping plurals and common suffixes)
 * and mapping common domain synonyms.
 */
export function stemWord(word: string): string {
  if (!word || word.length <= 2) return word;
  const w = word.toLowerCase();

  // Common Synonym & Abbreviation Normalization
  if (/^(labs?|laborator(y|ies))$/.test(w)) return 'lab';
  if (/^(facilities|facility)$/.test(w)) return 'facility';
  if (/^(equipments?|hardware)$/.test(w)) return 'equipment';
  if (/^(wi-?fi|internet|network|connection)$/.test(w)) return 'wifi';
  if (/^(washrooms?|toilets?|bathrooms?|restrooms?)$/.test(w)) return 'toilet';
  if (/^(classrooms?|classes|rooms?)$/.test(w)) return 'classroom';
  if (/^(projectors?|displays?|monitors?|screens?)$/.test(w)) return 'projector';
  if (/^(benches|bench|chairs?|desks?|seating|seats?)$/.test(w)) return 'bench';
  if (/^(buses|bus|transport|vehicle)$/.test(w)) return 'bus';
  if (/^(canteens?|cafeteria|food|mess)$/.test(w)) return 'canteen';
  if (/^(water|drinkingwater|coolers?)$/.test(w)) return 'water';
  if (/^(aircon|ac|fans?|coolings?)$/.test(w)) return 'ac';
  if (/^(teachers?|staffs?|facult(y|ies)|professors?|lecturers?)$/.test(w)) return 'faculty';
  if (/^(exams?|examinations?|tests?|marks?|grades?)$/.test(w)) return 'exam';
  if (/^(libraries|library|books?)$/.test(w)) return 'library';
  if (/^(hostels?|dorms?|dormitories)$/.test(w)) return 'hostel';

  // Rule-based suffix stripping for plurals & verbs
  if (w.endsWith('ies') && w.length > 4) {
    return w.slice(0, -3) + 'y';
  }
  if (w.endsWith('es') && w.length > 4 && !w.endsWith('ses') && !w.endsWith('zes')) {
    return w.slice(0, -2);
  }
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) {
    return w.slice(0, -1);
  }
  if (w.endsWith('ing') && w.length > 5) {
    return w.slice(0, -3);
  }
  if (w.endsWith('ed') && w.length > 4) {
    return w.slice(0, -2);
  }

  return w;
}

/**
 * Tokenizes text into normalized stemmed word tokens with stopwords removed.
 */
export function tokenizeText(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/wi-fi|wi\s+fi/gi, 'wifi')
    .replace(/air-?con(ditioner)?|air\s+con(ditioning)?/gi, 'ac')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1 && !STOP_WORDS.has(word))
    .map(word => stemWord(word))
    .filter(word => word.length > 1 && !STOP_WORDS.has(word));
}

/**
 * Calculates hybrid similarity score (Overlap + Dice + Jaccard) between two texts (0.0 to 1.0).
 */
export function calculateTextSimilarity(text1: string, text2: string): number {
  const tokens1 = tokenizeText(text1);
  const tokens2 = tokenizeText(text2);

  if (tokens1.length === 0 || tokens2.length === 0) return 0;

  const set1 = new Set(tokens1);
  const set2 = new Set(tokens2);

  let intersectionCount = 0;
  for (const token of set1) {
    if (set2.has(token)) {
      intersectionCount++;
    }
  }

  if (intersectionCount === 0) return 0;

  const minSize = Math.min(set1.size, set2.size);
  const unionCount = new Set([...tokens1, ...tokens2]).size;

  // 1. Overlap Coefficient (size independent: set1 ∩ set2 / min(|set1|, |set2|))
  const overlap = intersectionCount / minSize;

  // 2. Dice Coefficient (2 * |set1 ∩ set2| / (|set1| + |set2|))
  const dice = (2 * intersectionCount) / (set1.size + set2.size);

  // 3. Jaccard Index (|set1 ∩ set2| / |set1 ∪ set2|)
  const jaccard = intersectionCount / unionCount;

  // Additional weight if exact bigrams match
  let phraseBonus = 0;
  const str2 = tokens2.join(' ');
  for (let i = 0; i < tokens1.length - 1; i++) {
    const bigram = `${tokens1[i]} ${tokens1[i + 1]}`;
    if (str2.includes(bigram)) {
      phraseBonus += 0.1;
    }
  }

  // Weight overlap heavily to allow short and long complaints to group together reliably
  const combinedScore = (0.5 * overlap) + (0.3 * dice) + (0.2 * jaccard);
  return Math.min(1.0, combinedScore + phraseBonus);
}

/**
 * Formats ISO timestamp or date string into human-readable date & time.
 */
export function formatTimestamp(dateStr?: string, isoTimestamp?: string): string {
  if (isoTimestamp) {
    try {
      const d = new Date(isoTimestamp);
      if (!isNaN(d.getTime())) {
        return d.toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      }
    } catch {
      // Fallback
    }
  }

  if (dateStr) {
    return dateStr;
  }

  return 'Recently';
}

/**
 * Formats remaining rate limit milliseconds into human-readable string e.g., "14 hours 22 minutes".
 */
export function formatCooldownTime(remainingMs: number): string {
  if (remainingMs <= 0) return '0 minutes';
  const totalMinutes = Math.ceil(remainingMs / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return `${hours} hour${hours > 1 ? 's' : ''} ${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
  return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
}

function formatKeyword(word: string): string {
  if (word === 'wifi') return 'Wi-Fi';
  if (word === 'ac') return 'AC';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Groups items into clusters based on category and text similarity using transitive connected matching.
 */
export function groupSimilarItems<T extends { id: string; status: 'pending' | 'reviewed' | 'resolved'; date: string; createdAt?: string }>(
  items: T[],
  textExtractor: (item: T) => string,
  categoryExtractor?: (item: T) => string | undefined,
  similarityThreshold = 0.25
): ItemGroup<T>[] {
  if (!items || items.length === 0) return [];

  const groups: ItemGroup<T>[] = [];
  const assigned = new Set<string>();

  for (let i = 0; i < items.length; i++) {
    const currentItem = items[i];
    if (assigned.has(currentItem.id)) continue;

    const currentCategory = categoryExtractor ? categoryExtractor(currentItem) : undefined;
    const clusterItems: T[] = [currentItem];
    assigned.add(currentItem.id);

    // Iteratively expand cluster using transitive connected component matching
    let addedNew = true;
    while (addedNew) {
      addedNew = false;
      for (let j = 0; j < items.length; j++) {
        const candidateItem = items[j];
        if (assigned.has(candidateItem.id)) continue;

        const candidateCategory = categoryExtractor ? categoryExtractor(candidateItem) : undefined;
        // Must belong to same category if categories are specified
        if (currentCategory && candidateCategory && currentCategory !== candidateCategory) {
          continue;
        }

        const candidateText = textExtractor(candidateItem);

        // Compare candidate against ALL items currently in the cluster
        let maxSim = 0;
        for (const member of clusterItems) {
          const sim = calculateTextSimilarity(textExtractor(member), candidateText);
          if (sim > maxSim) maxSim = sim;
          if (maxSim >= similarityThreshold) break;
        }

        if (maxSim >= similarityThreshold) {
          clusterItems.push(candidateItem);
          assigned.add(candidateItem.id);
          addedNew = true;
        }
      }
    }

    // Generate cluster representative title from top frequency stemmed tokens
    const allTokens = clusterItems.flatMap(item => tokenizeText(textExtractor(item)));
    const tokenFreq: Record<string, number> = {};
    for (const token of allTokens) {
      tokenFreq[token] = (tokenFreq[token] || 0) + 1;
    }

    // Capitalize & format top keywords
    const topKeywords = Object.entries(tokenFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([word]) => formatKeyword(word));

    let title = '';
    if (topKeywords.length > 0) {
      title = `${topKeywords.join(' & ')} Issues`;
    } else {
      title = textExtractor(currentItem).slice(0, 40) + '...';
    }

    // Status summary
    const statusSummary = {
      pending: clusterItems.filter(item => item.status === 'pending').length,
      reviewed: clusterItems.filter(item => item.status === 'reviewed').length,
      resolved: clusterItems.filter(item => item.status === 'resolved').length,
    };

    const latestItem = [...clusterItems].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    })[0];

    groups.push({
      id: `group_${i}_${currentItem.id}`,
      title,
      category: currentCategory,
      items: clusterItems,
      count: clusterItems.length,
      latestDate: formatTimestamp(latestItem.date, latestItem.createdAt),
      hasPending: statusSummary.pending > 0,
      statusSummary,
    });
  }

  // Sort groups by count descending, then by pending status
  return groups.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (a.hasPending !== b.hasPending) return a.hasPending ? -1 : 1;
    return 0;
  });
}

