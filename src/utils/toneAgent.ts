/**
 * 🤖 Tone Correction Agent — Jigsaw Toxic Comment Dataset Inspired
 * ---------------------------------------------------------------
 * Detects and auto-corrects toxic, vulgar, aggressive, or rude words/phrases
 * in English, Tamil script, and Tanglish into polite, constructive counterparts.
 *
 * Word list curated from the Jigsaw Toxic Comment Classification Challenge
 * categories: toxic, severe_toxic, obscene, threat, insult, identity_hate.
 *
 * Auto-corrects instead of blocking — turns negativity into constructive feedback.
 */

interface ToneRule {
  pattern: RegExp;
  replacement: string;
  label: string;
  category: 'obscene' | 'toxic' | 'insult' | 'threat' | 'identity_hate' | 'severe_toxic' | 'tanglish' | 'tamil';
}

// ============================================================
// JIGSAW-INSPIRED COMPREHENSIVE WORD LIST
// ============================================================
const TONE_RULES: ToneRule[] = [

  // ==================== SEVERE TOXIC / OBSCENE ====================
  { pattern: /\bf+u+c+k+(ing|er|s|ed|face|head|wit|tard|stick|wad|nut|hole)?\b/gi, replacement: 'extremely', label: 'f-word -> extremely', category: 'severe_toxic' },
  { pattern: /\bs+h+i+t+(ty|s|ting|ted|face|head|hole|storm|show|bag)?\b/gi, replacement: 'issues', label: 'sh-word -> issues', category: 'severe_toxic' },
  { pattern: /\ba+s+s+(hole|wipe|hat|clown|face|head|bag|licker|kisser)?\b/gi, replacement: 'individual', label: 'a-word -> individual', category: 'obscene' },
  { pattern: /\bb+i+t+c+h+(es|y|ing|ed)?\b/gi, replacement: 'person', label: 'b-word -> person', category: 'obscene' },
  { pattern: /\bc+u+n+t+(s|ing)?\b/gi, replacement: 'person', label: 'c-word -> person', category: 'severe_toxic' },
  { pattern: /\bd+i+c+k+(s|head|face|weed|bag)?\b/gi, replacement: 'individual', label: 'd-word -> individual', category: 'obscene' },
  { pattern: /\bc+o+c+k+(s|sucker|head)?\b/gi, replacement: 'individual', label: 'cock -> individual', category: 'obscene' },
  { pattern: /\bp+u+s+s+y+(s|ies)?\b/gi, replacement: 'cowardly person', label: 'p-word -> cowardly person', category: 'obscene' },
  { pattern: /\bm+o+t+h+e+r+f+u+c+k+(er|ing|s)?\b/gi, replacement: 'highly irresponsible', label: 'mf-word -> highly irresponsible', category: 'severe_toxic' },
  { pattern: /\bb+a+s+t+a+r+d+(s)?\b/gi, replacement: 'individual', label: 'bastard -> individual', category: 'toxic' },
  { pattern: /\bwh+o+r+e+(s|d|monger)?\b/gi, replacement: 'person', label: 'wh-word -> person', category: 'obscene' },
  { pattern: /\bs+l+u+t+(s|ty)?\b/gi, replacement: 'person', label: 'slut -> person', category: 'obscene' },
  { pattern: /\bj+e+r+k+(off|s)?\b/gi, replacement: 'irresponsible person', label: 'jerk -> irresponsible person', category: 'insult' },
  { pattern: /\bd+i+p+s+h+i+t\b/gi, replacement: 'uninformed individual', label: 'dipshit -> uninformed individual', category: 'severe_toxic' },
  { pattern: /\bb+u+l+l+s+h+i+t\b/gi, replacement: 'incorrect statement', label: 'bs -> incorrect statement', category: 'toxic' },
  { pattern: /\bb+o+l+l+o+c+k+s\b/gi, replacement: 'nonsense', label: 'bollocks -> nonsense', category: 'obscene' },
  { pattern: /\bt+w+a+t+(s)?\b/gi, replacement: 'person', label: 'twat -> person', category: 'obscene' },
  { pattern: /\bw+a+n+k+(er|s|ing|ed|off)?\b/gi, replacement: 'irresponsible person', label: 'wanker -> irresponsible person', category: 'obscene' },
  { pattern: /\bp+r+i+c+k+(s|ly)?\b/gi, replacement: 'individual', label: 'prick -> individual', category: 'obscene' },
  { pattern: /\ba+r+s+e+(hole|wipe|face)?\b/gi, replacement: 'individual', label: 'arse -> individual', category: 'obscene' },
  { pattern: /\bb+l+o+o+d+y+\b/gi, replacement: 'very', label: 'bloody -> very', category: 'toxic' },
  { pattern: /\bc+r+a+p+(py|s)?\b/gi, replacement: 'substandard quality', label: 'crap -> substandard quality', category: 'toxic' },
  { pattern: /\bd+a+m+n+(ed|it)?\b/gi, replacement: 'very', label: 'damn -> very', category: 'toxic' },
  { pattern: /\bh+e+l+l\b/gi, replacement: 'difficult situation', label: 'hell -> difficult situation', category: 'toxic' },
  { pattern: /\bcrap\b/gi, replacement: 'substandard quality', label: 'crap -> substandard quality', category: 'toxic' },

  // ==================== INSULTS ====================
  { pattern: /\bi+d+i+o+t+(ic|s)?\b/gi, replacement: 'uninformed', label: 'idiot -> uninformed', category: 'insult' },
  { pattern: /\bs+t+u+p+i+d+(ity|ly)?\b/gi, replacement: 'illogical', label: 'stupid -> illogical', category: 'insult' },
  { pattern: /\bd+u+m+b+(ass|head|bell)?\b/gi, replacement: 'inaccurate', label: 'dumb -> inaccurate', category: 'insult' },
  { pattern: /\bm+o+r+o+n+(ic|s)?\b/gi, replacement: 'poorly informed', label: 'moron -> poorly informed', category: 'insult' },
  { pattern: /\bi+m+b+e+c+i+l+e+(s)?\b/gi, replacement: 'uninformed individual', label: 'imbecile -> uninformed individual', category: 'insult' },
  { pattern: /\bi+d+i+o+t\b/gi, replacement: 'uninformed person', label: 'idiot -> uninformed person', category: 'insult' },
  { pattern: /\br+e+t+a+r+d+(ed|s)?\b/gi, replacement: 'differently capable', label: 'retard -> differently capable', category: 'identity_hate' },
  { pattern: /\bl+o+s+e+r+(s)?\b/gi, replacement: 'underperforming individual', label: 'loser -> underperforming individual', category: 'insult' },
  { pattern: /\bl+o+o+s+e+r+(s)?\b/gi, replacement: 'underperforming individual', label: 'looser -> underperforming individual', category: 'insult' },
  { pattern: /\bt+w+i+t+(s)?\b/gi, replacement: 'uninformed person', label: 'twit -> uninformed person', category: 'insult' },
  { pattern: /\bn+i+t+w+i+t\b/gi, replacement: 'less experienced person', label: 'nitwit -> less experienced person', category: 'insult' },
  { pattern: /\bn+u+m+s+k+u+l+l\b/gi, replacement: 'less informed person', label: 'numskull -> less informed person', category: 'insult' },
  { pattern: /\bb+l+o+c+k+h+e+a+d\b/gi, replacement: 'uninformed individual', label: 'blockhead -> uninformed individual', category: 'insult' },
  { pattern: /\bn+i+n+c+o+m+p+o+o+p\b/gi, replacement: 'less skilled individual', label: 'nincompoop -> less skilled individual', category: 'insult' },
  { pattern: /\bb+u+f+f+o+o+n+(s)?\b/gi, replacement: 'careless individual', label: 'buffoon -> careless individual', category: 'insult' },
  { pattern: /\bc+l+o+w+n+(s)?\b/gi, replacement: 'careless person', label: 'clown -> careless person', category: 'insult' },
  { pattern: /\bw+o+r+t+h+l+e+s+s\b/gi, replacement: 'requiring significant improvement', label: 'worthless -> requiring improvement', category: 'insult' },
  { pattern: /\b(useless|pointless)\b/gi, replacement: 'requiring improvement', label: 'useless -> requiring improvement', category: 'insult' },
  { pattern: /\b(terrible|horrible|dreadful)\b/gi, replacement: 'highly unsatisfactory', label: 'terrible -> highly unsatisfactory', category: 'toxic' },
  { pattern: /\b(worst|awful|atrocious)\b/gi, replacement: 'most unsatisfactory', label: 'worst -> most unsatisfactory', category: 'toxic' },
  { pattern: /\bpathetic\b/gi, replacement: 'inadequate', label: 'pathetic -> inadequate', category: 'insult' },
  { pattern: /\bpitiful\b/gi, replacement: 'concerning', label: 'pitiful -> concerning', category: 'insult' },
  { pattern: /\bdespicable\b/gi, replacement: 'highly inappropriate', label: 'despicable -> highly inappropriate', category: 'insult' },
  { pattern: /\bdisgraceful\b/gi, replacement: 'inappropriate', label: 'disgraceful -> inappropriate', category: 'insult' },
  { pattern: /\brepulsive\b/gi, replacement: 'highly objectionable', label: 'repulsive -> highly objectionable', category: 'insult' },
  { pattern: /\bnonsense\b/gi, replacement: 'illogical statement', label: 'nonsense -> illogical statement', category: 'insult' },
  { pattern: /\bclueless\b/gi, replacement: 'uninformed', label: 'clueless -> uninformed', category: 'insult' },
  { pattern: /\bincompetent\b/gi, replacement: 'needs further training', label: 'incompetent -> needs further training', category: 'insult' },
  { pattern: /\bnegligent\b/gi, replacement: 'requiring more attention', label: 'negligent -> requiring more attention', category: 'insult' },
  { pattern: /\bcoward(ly|s)?\b/gi, replacement: 'risk-averse', label: 'coward -> risk-averse', category: 'insult' },

  // ==================== TOXIC / AGGRESSIVE ====================
  { pattern: /\bshut up\b/gi, replacement: 'please listen to my concerns', label: 'shut up -> please listen', category: 'toxic' },
  { pattern: /\bget lost\b/gi, replacement: 'please reconsider', label: 'get lost -> please reconsider', category: 'toxic' },
  { pattern: /\bgo to hell\b/gi, replacement: 'I strongly disagree', label: 'go to hell -> I strongly disagree', category: 'toxic' },
  { pattern: /\bgo away\b/gi, replacement: 'please address this', label: 'go away -> please address this', category: 'toxic' },
  { pattern: /\bget out\b/gi, replacement: 'please reconsider this approach', label: 'get out -> please reconsider', category: 'toxic' },
  { pattern: /\bcrazy\b/gi, replacement: 'irrational', label: 'crazy -> irrational', category: 'insult' },
  { pattern: /\bnuts\b/gi, replacement: 'unreasonable', label: 'nuts -> unreasonable', category: 'insult' },
  { pattern: /\binsane\b/gi, replacement: 'unreasonable', label: 'insane -> unreasonable', category: 'insult' },
  { pattern: /\bmaniac\b/gi, replacement: 'extreme individual', label: 'maniac -> extreme individual', category: 'insult' },
  { pattern: /\bfreak(ing|y|s)?\b/gi, replacement: 'extremely', label: 'freaking -> extremely', category: 'toxic' },
  { pattern: /\brunning\s+this\s+like\s+a\s+joke\b/gi, replacement: 'not managing this professionally', label: 'running like a joke -> not managing professionally', category: 'toxic' },
  { pattern: /\badministration is blind\b/gi, replacement: 'administration needs to pay attention to', label: 'admin blind -> admin inattentive', category: 'toxic' },
  { pattern: /\bstaff is blind\b/gi, replacement: 'staff needs to pay attention to', label: 'staff blind -> staff inattentive', category: 'toxic' },
  { pattern: /\bteachers? (are|is) (useless|worthless|lazy)\b/gi, replacement: 'teaching approach requires improvement', label: 'teacher useless -> needs improvement', category: 'toxic' },
  { pattern: /\bdo(es)?n'?t care\b/gi, replacement: 'needs to pay more attention', label: "don't care -> needs attention", category: 'toxic' },
  { pattern: /\bscam\b/gi, replacement: 'questionable practice', label: 'scam -> questionable practice', category: 'toxic' },
  { pattern: /\bcorrupt(ion)?\b/gi, replacement: 'ethically questionable', label: 'corrupt -> ethically questionable', category: 'toxic' },

  // ==================== IDENTITY HATE ====================
  { pattern: /\bfag(got|s)?\b/gi, replacement: 'person', label: 'fag -> person', category: 'identity_hate' },

  // ==================== TAMIL SCRIPT RULES ====================
  { pattern: /மூதேவி/g, replacement: 'நபர்', label: 'மூதேவி -> நபர்', category: 'tamil' },
  { pattern: /அயோக்கிய(ன்|ர்|வி)?/g, replacement: 'முறையற்றவர்', label: 'அயோக்கியன் -> முறையற்றவர்', category: 'tamil' },
  { pattern: /முட்டாள்(தனம்)?/g, replacement: 'விவரமற்ற செயல்', label: 'முட்டாள் -> விவரமற்ற செயல்', category: 'tamil' },
  { pattern: /நாயே/g, replacement: 'நண்பரே', label: 'நாயே -> நண்பரே', category: 'tamil' },
  { pattern: /நாய்/g, replacement: 'நபர்', label: 'நாய் -> நபர்', category: 'tamil' },
  { pattern: /குப்பை/g, replacement: 'திருப்தியற்றது', label: 'குப்பை -> திருப்தியற்றது', category: 'tamil' },
  { pattern: /தண்டம்/g, replacement: 'பயனற்றது', label: 'தண்டம் -> பயனற்றது', category: 'tamil' },
  { pattern: /கடுப்பா(க|து)?/g, replacement: 'வருத்தமாக', label: 'கடுப்பாக -> வருத்தமாக', category: 'tamil' },
  { pattern: /வேஸ்ட்/g, replacement: 'மேம்படுத்த வேண்டும்', label: 'வேஸ்ட் -> மேம்படுத்த வேண்டும்', category: 'tamil' },
  { pattern: /சனிய(ன்|னே)/g, replacement: 'நண்பரே', label: 'சனியனே -> நண்பரே', category: 'tamil' },
  { pattern: /அசிங்க(மாக|ம்)?/g, replacement: 'வருந்தத்தக்கது', label: 'அசிங்கம் -> வருந்தத்தக்கது', category: 'tamil' },
  { pattern: /போடா|போடி/g, replacement: 'தயவுசெய்து கவனியுங்கள்', label: 'போடா -> தயவுசெய்து கவனியுங்கள்', category: 'tamil' },
  { pattern: /யோவ்/g, replacement: 'ஐயா', label: 'யோவ் -> ஐயா', category: 'tamil' },
  { pattern: /கோபம்/g, replacement: 'வருத்தம்', label: 'கோபம் -> வருத்தம்', category: 'tamil' },
  { pattern: /மோசமான/g, replacement: 'மேம்படுத்தப்பட வேண்டிய', label: 'மோசமான -> மேம்படுத்தப்பட வேண்டிய', category: 'tamil' },
  { pattern: /லூசு/g, replacement: 'விவரமற்ற', label: 'லூசு -> விவரமற்ற', category: 'tamil' },
  { pattern: /ஏமாற்று/g, replacement: 'முரண்பாடு', label: 'ஏமாற்று -> முரண்பாடு', category: 'tamil' },
  { pattern: /படுமோசம்/g, replacement: 'மிகவும் திருப்தியற்றது', label: 'படுமோசம் -> மிகவும் திருப்தியற்றது', category: 'tamil' },
  { pattern: /வெட்கக்கேடு/g, replacement: 'வருந்தத்தக்க நிலை', label: 'வெட்கக்கேடு -> வருந்தத்தக்க நிலை', category: 'tamil' },
  { pattern: /திமிர்/g, replacement: 'தன்னம்பிக்கை மிகுந்த', label: 'திமிர் -> தன்னம்பிக்கை மிகுந்த', category: 'tamil' },
  { pattern: /சோம்பேறி/g, replacement: 'குறைந்த செயல்திறன்', label: 'சோம்பேறி -> குறைந்த செயல்திறன்', category: 'tamil' },

  // ==================== TANGLISH (TAMIL IN ENGLISH SCRIPT) ====================
  { pattern: /\bmudevi\b/gi, replacement: 'person', label: 'mudevi -> person', category: 'tanglish' },
  { pattern: /\bayokkiya(n|r)?\b/gi, replacement: 'unprofessional', label: 'ayokkiyan -> unprofessional', category: 'tanglish' },
  { pattern: /\bmuttal\b/gi, replacement: 'uninformed action', label: 'muttal -> uninformed action', category: 'tanglish' },
  { pattern: /\b(naye|naaye|nai)\b/gi, replacement: 'friend', label: 'naye -> friend', category: 'tanglish' },
  { pattern: /\bkuppai\b/gi, replacement: 'unsatisfactory', label: 'kuppai -> unsatisfactory', category: 'tanglish' },
  { pattern: /\bthand(h)?am\b/gi, replacement: 'ineffective', label: 'thandham -> ineffective', category: 'tanglish' },
  { pattern: /\b(kaduppu|kaduppaga|kadupu)\b/gi, replacement: 'concerned', label: 'kaduppu -> concerned', category: 'tanglish' },
  { pattern: /\b(waste|vestu|vaestu)\b/gi, replacement: 'should be improved', label: 'waste -> should be improved', category: 'tanglish' },
  { pattern: /\bsaniyane?\b/gi, replacement: 'friend', label: 'saniyane -> friend', category: 'tanglish' },
  { pattern: /\basingam\b/gi, replacement: 'regrettable', label: 'asingam -> regrettable', category: 'tanglish' },
  { pattern: /\b(poda|podi)\b/gi, replacement: 'please check', label: 'poda -> please check', category: 'tanglish' },
  { pattern: /\b(yow|yov|yova)\b/gi, replacement: 'sir', label: 'yow -> sir', category: 'tanglish' },
  { pattern: /\b(kopam|kobam)\b/gi, replacement: 'concern', label: 'kopam -> concern', category: 'tanglish' },
  { pattern: /\bmosamana\b/gi, replacement: 'needing improvement', label: 'mosamana -> needing improvement', category: 'tanglish' },
  { pattern: /\bloosu\b/gi, replacement: 'uninformed', label: 'loosu -> uninformed', category: 'tanglish' },
  { pattern: /\bpaavam\b/gi, replacement: 'concerning situation', label: 'paavam -> concerning situation', category: 'tanglish' },
  { pattern: /\bthimiru\b/gi, replacement: 'overconfident', label: 'thimiru -> overconfident', category: 'tanglish' },
  { pattern: /\bsomberi\b/gi, replacement: 'less productive', label: 'somberi -> less productive', category: 'tanglish' },
  { pattern: /\bvettikku\b/gi, replacement: 'without purpose', label: 'vettikku -> without purpose', category: 'tanglish' },
  { pattern: /\bpaithiyam\b/gi, replacement: 'unreasonable behavior', label: 'paithiyam -> unreasonable behavior', category: 'tanglish' },
  { pattern: /\b(emaatru|emaatram)\b/gi, replacement: 'discrepancy', label: 'emaatru -> discrepancy', category: 'tanglish' },
  { pattern: /\bvettavam\b/gi, replacement: 'shameful situation', label: 'vettavam -> shameful situation', category: 'tanglish' },
];

// ============================================================
// TYPES
// ============================================================
export interface ToneCorrectionResult {
  correctedText: string;
  originalText: string;
  hasCorrections: boolean;
  corrections: { ruleLabel: string; match: string; replacement: string; category: string }[];
  toxicityScore: number; // 0-100
}

// ============================================================
// TOXICITY SEVERITY SCORE
// ============================================================
const CATEGORY_WEIGHTS: Record<string, number> = {
  severe_toxic: 100,
  threat: 90,
  identity_hate: 85,
  obscene: 75,
  toxic: 60,
  insult: 50,
  tamil: 60,
  tanglish: 60,
};

function computeToxicityScore(corrections: { category: string }[]): number {
  if (corrections.length === 0) return 0;
  const maxScore = Math.max(...corrections.map(c => CATEGORY_WEIGHTS[c.category] ?? 50));
  return Math.min(100, maxScore);
}

// ============================================================
// MAIN CORRECTION FUNCTION
// ============================================================
/**
 * Analyzes the tone of the text and corrects vulgar, toxic, or rude words
 * into polite, constructive counterparts — inspired by the Jigsaw Toxic
 * Comment Classification Challenge dataset categories.
 *
 * @param text The input text to check and correct
 * @returns ToneCorrectionResult with corrected text and details
 */
export function correctTone(text: string): ToneCorrectionResult {
  if (!text) {
    return { correctedText: '', originalText: '', hasCorrections: false, corrections: [], toxicityScore: 0 };
  }

  let resultText = text;
  const corrections: { ruleLabel: string; match: string; replacement: string; category: string }[] = [];

  for (const rule of TONE_RULES) {
    const matches = resultText.match(rule.pattern);
    if (matches) {
      matches.forEach(m => {
        if (!corrections.some(c => c.match.toLowerCase() === m.toLowerCase())) {
          corrections.push({
            ruleLabel: rule.label,
            match: m,
            replacement: rule.replacement,
            category: rule.category,
          });
        }
      });
      resultText = resultText.replace(rule.pattern, rule.replacement);
    }
  }

  const hasCorrections = corrections.length > 0;
  const toxicityScore = computeToxicityScore(corrections);

  // Developer console trail (development only)
  if (hasCorrections && import.meta.env?.DEV) {
    console.groupCollapsed(
      `%c🤖 [Tone Agent — Jigsaw Model] Sanitized ${corrections.length} term(s) | Toxicity Score: ${toxicityScore}/100`,
      'color: #ef4444; font-weight: bold;'
    );
    console.log('%cOriginal:', 'color: #9ca3af; font-weight: bold;', text);
    console.log('%cCorrected:', 'color: #10b981; font-weight: bold;', resultText);
    console.table(corrections);
    console.groupEnd();
  }

  return {
    correctedText: resultText,
    originalText: text,
    hasCorrections,
    corrections,
    toxicityScore,
  };
}

/**
 * Quick check: returns true if the text contains any toxic content.
 * Use this for lightweight pre-checks without applying correction.
 */
export function isToxic(text: string): boolean {
  if (!text) return false;
  return TONE_RULES.some(rule => rule.pattern.test(text));
}

/**
 * Returns only the toxicity score (0–100) for the given text.
 */
export function getToxicityScore(text: string): number {
  return correctTone(text).toxicityScore;
}
