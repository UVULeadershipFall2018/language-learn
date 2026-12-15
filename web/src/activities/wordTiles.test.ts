import { describe, expect, it } from 'vitest';
import { WORDS } from '../content/words';
import { buildTiles } from './wordTiles';

describe('buildTiles', () => {
  it('contains all syllables plus exactly 2 distractors', () => {
    for (const w of WORDS) {
      const tiles = buildTiles(w, WORDS);
      const texts = tiles.map((t) => t.text);
      expect(tiles).toHaveLength(w.syllables.length + 2);
      for (const s of w.syllables) expect(texts).toContain(s);
      const extras = texts.filter((t) => !w.syllables.includes(t));
      expect(extras).toHaveLength(2);
      for (const e of extras) expect(e.length).toBeGreaterThan(1);
      expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
    }
  });
});
