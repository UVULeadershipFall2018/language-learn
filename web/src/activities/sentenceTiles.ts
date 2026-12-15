import { GENDER_SWAPS } from '../content/sentences';
import { shuffle, type Tile } from './wordTiles';

const swapOf = (w: string) => {
  for (const [m, f] of GENDER_SWAPS) {
    if (w === m) return f;
    if (w === f) return m;
  }
  return null;
};

/**
 * Wrong words to mix into the selection: never a word of the sentence, never repeated.
 * Gender-swapped partners of the sentence's words come first, then the pool fills up.
 */
export function pickDistractors(
  words: string[],
  count: number,
  pool: string[],
  rand: () => number = Math.random,
): string[] {
  if (count <= 0) return [];
  const used = new Set(words);
  const out: string[] = [];
  const take = (candidates: string[]) => {
    for (const w of candidates) {
      if (out.length >= count) return;
      if (used.has(w)) continue;
      used.add(w);
      out.push(w);
    }
  };
  take(shuffle(words.map(swapOf).filter((w): w is string => w !== null), rand));
  take(shuffle(pool, rand));
  return out;
}

/**
 * The sentence's word tiles plus wrong-word distractors, shuffled.
 * Correct tiles keep ids 0..words.length-1 (the position in the sentence); distractors come after.
 * Never in the original order (when the sentence has 2+ distinct words).
 */
export function buildSentenceTiles(
  words: string[],
  distractors: string[] = [],
  rand: () => number = Math.random,
): Tile[] {
  const tiles: Tile[] = [
    ...words.map((text, id) => ({ id, text })),
    ...distractors.map((text, i) => ({ id: words.length + i, text })),
  ];
  if (new Set(words).size < 2) return tiles;
  // Only the correct tiles have to leave their sentence position; a distractor may sit anywhere.
  const inOrder = (s: Tile[]) => words.every((w, i) => s[i].text === w);
  for (let i = 0; i < 20; i++) {
    const s = shuffle(tiles, rand);
    if (!inOrder(s)) return s;
  }
  return [...tiles].reverse();
}
