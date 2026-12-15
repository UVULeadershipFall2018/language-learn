import { shuffle, type Tile } from './wordTiles';

const LETTERS = 'ABCDEFGHIJLMNOPRSTUVXZ'.split('');

/** One tile per letter of the word plus `distractors` letters not in the word, shuffled. */
export function buildLetterTiles(word: string, distractors = 3, rand: () => number = Math.random): Tile[] {
  const inWord = new Set(word.split(''));
  const extra = shuffle(LETTERS.filter((l) => !inWord.has(l)), rand).slice(0, distractors);
  return shuffle([...word.split(''), ...extra], rand).map((text, id) => ({ id, text }));
}

/** Index of the syllable completed by placing letter number `placedCount` (1-based), or -1. */
export function completedSyllable(syllables: string[], placedCount: number): number {
  let end = 0;
  for (let i = 0; i < syllables.length; i++) {
    end += syllables[i].length;
    if (end === placedCount) return i;
  }
  return -1;
}
