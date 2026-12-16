/**
 * Normalize text for vocabulary typing checks:
 * - Strip invisible zero-width / BOM characters (common when copy-pasting from web/YouTube)
 * - Normalize Unicode NFKC, smart quotes, hyphens, and collapse whitespace
 */
export const normalizeWordInput = (text = '') =>
  String(text)
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const WORD_PAIR_MAP = {
  grey: 'gray',
  tyre: 'tire',
  cheque: 'check',
  programme: 'program',
  travelling: 'traveling',
  cancelled: 'canceled',
  cancelling: 'canceling',
  labelled: 'labeled',
  labelling: 'labeling',
  jewellery: 'jewelry',
  plough: 'plow',
  pyjamas: 'pajamas',
  defence: 'defense',
  offence: 'offense',
  licence: 'license',
  practise: 'practice',
};

const toCanonicalEnglish = (word) => {
  if (WORD_PAIR_MAP[word]) return WORD_PAIR_MAP[word];
  return word
    .replace(/([a-z]{2,})our(s?|ed|ing|able|ite|hood|ly)$/i, '$1or$2')
    .replace(/([a-z]{3,})ise(s?|d|r?)$/i, '$1ize$2')
    .replace(/([a-z]{3,})ising$/i, '$1izing')
    .replace(/([a-z]{3,})isation$/i, '$1ization')
    .replace(/([a-z]{2,})tre(s?)$/i, '$1ter$2')
    .replace(/([a-z]{2,})logue(s?)$/i, '$1log$2');
};

/**
 * Compare typed English answer against target word:
 * - Exact normalized match
 * - Accepts valid UK <-> US spelling equivalents (e.g. neighbour <-> neighbor)
 */
export const isTypedWordMatch = (typed, target) => {
  const cleanTyped = normalizeWordInput(typed);
  const cleanTarget = normalizeWordInput(target);
  if (!cleanTyped || !cleanTarget) return false;
  if (cleanTyped === cleanTarget) return true;

  const typedTokens = cleanTyped.split(' ').map(toCanonicalEnglish).join(' ');
  const targetTokens = cleanTarget.split(' ').map(toCanonicalEnglish).join(' ');
  return typedTokens === targetTokens;
};
