import type { WordInfo } from '../content/words';

export interface Tile {
  id: number;
  text: string;
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The word's syllables plus `distractors` syllables from other words, shuffled. */
export function buildTiles(word: WordInfo, all: WordInfo[], distractors = 2, rand: () => number = Math.random): Tile[] {
  const correct = new Set(word.syllables);
  // Single-letter decoys (A, O, U) are excluded: they look like the articles O/A shown beside the word.
  const pool = [...new Set(all.flatMap((w) => w.syllables))].filter((s) => !correct.has(s) && s.length > 1);
  const extra = shuffle(pool, rand).slice(0, distractors);
  return shuffle([...word.syllables, ...extra], rand).map((text, id) => ({ id, text }));
}

export { shuffle };
