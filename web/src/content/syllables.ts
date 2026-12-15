export interface SyllableFamily {
  key: string;
  label: string;
  syllables: string[];
}

const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const CONSONANTS = ['B', 'C', 'D', 'F', 'G', 'J', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'V', 'X', 'Z'];

/** Families in teaching order: vowels first, then consonant + vowel families. */
export const SYLLABLE_FAMILIES: SyllableFamily[] = [
  { key: 'VOGAIS', label: 'Vogais', syllables: [...VOWELS] },
  ...CONSONANTS.map((c) => ({ key: c, label: c, syllables: VOWELS.map((v) => c + v) })),
];
