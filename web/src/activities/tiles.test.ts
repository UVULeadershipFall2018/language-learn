import { describe, expect, it } from 'vitest';
import { WORDS } from '../content/words';
import { SENTENCES } from '../content/sentences';
import { buildLetterTiles, completedSyllable } from './spellTiles';
import { buildSentenceTiles } from './sentenceTiles';

describe('buildLetterTiles', () => {
  it('has every letter of the word plus 3 distractors', () => {
    for (const w of WORDS) {
      const texts = buildLetterTiles(w.word).map((t) => t.text);
      expect(texts).toHaveLength(w.word.length + 3);
      for (const l of new Set(w.word)) {
        expect(texts.filter((t) => t === l)).toHaveLength(w.word.split('').filter((c) => c === l).length);
      }
    }
  });
});

describe('completedSyllable', () => {
  it('detects syllable boundaries', () => {
    const s = ['MA', 'CA', 'CO'];
    expect([1, 2, 3, 4, 5, 6].map((n) => completedSyllable(s, n))).toEqual([-1, 0, -1, 1, -1, 2]);
    expect(completedSyllable(['U', 'VA'], 1)).toBe(0);
  });
});

describe('buildSentenceTiles', () => {
  it('keeps all words and changes the order', () => {
    for (const s of SENTENCES) {
      const tiles = buildSentenceTiles(s.words);
      expect(tiles.map((t) => t.text).sort()).toEqual([...s.words].sort());
      expect(tiles.map((t) => t.text)).not.toEqual(s.words);
    }
  });
});
