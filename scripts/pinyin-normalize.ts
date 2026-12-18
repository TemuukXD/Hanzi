const TONE_MARKS: Record<string, readonly [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
  A: ['Ā', 'Á', 'Ǎ', 'À'],
  E: ['Ē', 'É', 'Ě', 'È'],
  I: ['Ī', 'Í', 'Ǐ', 'Ì'],
  O: ['Ō', 'Ó', 'Ǒ', 'Ò'],
  U: ['Ū', 'Ú', 'Ǔ', 'Ù'],
  Ü: ['Ǖ', 'Ǘ', 'Ǚ', 'Ǜ'],
};

function applyToneToSyllable(rawSyllable: string, toneDigit: number): string {
  // Replace u: / U: / v / V with ü / Ü first
  const syllable = rawSyllable
    .replace(/u:/g, 'ü')
    .replace(/U:/g, 'Ü')
    .replace(/v/g, 'ü')
    .replace(/V/g, 'Ü');

  if (toneDigit < 1 || toneDigit > 4) {
    // Neutral tone (5 or 0): no tone mark, keep ü
    return syllable;
  }

  const toneIndex = toneDigit - 1;
  const lower = syllable.toLowerCase();

  let targetIdx = -1;
  const aIdx = lower.indexOf('a');
  const eIdx = lower.indexOf('e');
  const ouIdx = lower.indexOf('ou');

  if (aIdx !== -1) {
    targetIdx = aIdx;
  } else if (eIdx !== -1) {
    targetIdx = eIdx;
  } else if (ouIdx !== -1) {
    targetIdx = ouIdx;
  } else {
    for (let i = lower.length - 1; i >= 0; i -= 1) {
      if ('iouü'.includes(lower[i])) {
        targetIdx = i;
        break;
      }
    }
  }

  if (targetIdx === -1) return syllable;

  const ch = syllable[targetIdx];
  const marks = TONE_MARKS[ch];
  if (!marks) return syllable;

  return syllable.slice(0, targetIdx) + marks[toneIndex] + syllable.slice(targetIdx + 1);
}

/**
 * Converts numbered pinyin (e.g. "zhong1 guo2", "lv3", "nv3", "ma5", "u:4")
 * into Unicode tone-marked pinyin. Already-marked pinyin is preserved.
 */
export function normalizeNumberedPinyin(input: string): string {
  if (!input) return '';
  return input
    .trim()
    .replace(/([a-zA-ZüÜ:]+)([1-5])/g, (_match, syllable: string, tone: string) =>
      applyToneToSyllable(syllable, Number(tone))
    )
    .replace(/u:/g, 'ü')
    .replace(/U:/g, 'Ü')
    .replace(/v/g, 'ü')
    .replace(/V/g, 'Ü')
    .replace(/\s+/g, ' ');
}

/**
 * Cleans CC-CEDICT slash-delimited meanings by removing verbose CL: classifier tags,
 * variant cross-references, and keeping concise primary definitions.
 */
export function cleanCedictMeaning(rawMeanings: string[]): string {
  const cleaned = rawMeanings
    .map((m) => m.trim())
    .filter((m) => {
      if (!m) return false;
      if (m.startsWith('CL:')) return false;
      if (/^(variant|old variant|also written|see also|abbr\. for|surname )/i.test(m)) {
        return false;
      }
      return true;
    })
    .map((m) => m.replace(/\s*\(CL:[^)]*\)/g, '').trim())
    .filter(Boolean);

  const fallback = cleaned.length > 0 ? cleaned : rawMeanings.map((m) => m.trim()).filter(Boolean);
  return fallback.slice(0, 3).join('; ');
}
