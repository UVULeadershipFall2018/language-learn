import { shuffle, type Tile } from './wordTiles';

/** Shuffled word tiles, never in the original order (when the sentence has 2+ distinct words). */
export function buildSentenceTiles(words: string[], rand: () => number = Math.random): Tile[] {
  const tiles = words.map((text, id) => ({ id, text }));
  if (new Set(words).size < 2) return tiles;
  for (let i = 0; i < 20; i++) {
    const s = shuffle(tiles, rand);
    if (s.some((t, idx) => t.text !== words[idx])) return s;
  }
  return [...tiles].reverse();
}
