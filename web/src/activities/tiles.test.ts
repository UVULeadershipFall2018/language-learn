import { describe, expect, it } from 'vitest';
import { WORDS } from '../content/words';
import { ALL_WORDS, SENTENCES } from '../content/sentences';
import { buildLetterTiles, completedSyllable } from './spellTiles';
import { buildSentenceTiles, pickDistractors } from './sentenceTiles';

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

  it('adds distractor tiles after the correct ones', () => {
    for (const s of SENTENCES) {
      const distractors = pickDistractors(s.words, 2, ALL_WORDS);
      const tiles = buildSentenceTiles(s.words, distractors);
      expect(tiles).toHaveLength(s.words.length + distractors.length);
      expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
      const n = s.words.length;
      const correct = tiles.filter((t) => t.id < n).sort((a, b) => a.id - b.id);
      expect(correct.map((t) => t.text)).toEqual(s.words);
      for (const t of tiles.filter((x) => x.id >= n)) expect(distractors).toContain(t.text);
      expect(tiles.map((t) => t.text)).not.toEqual(s.words);
    }
  });
});

describe('pickDistractors', () => {
  const seq = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

  it('never returns a sentence word, and returns exactly count unique words', () => {
    for (const s of SENTENCES) {
      for (const count of [0, 1, 2, 3]) {
        const d = pickDistractors(s.words, count, ALL_WORDS);
        expect(d).toHaveLength(count);
        expect(new Set(d).size).toBe(d.length);
        for (const w of d) expect(s.words).not.toContain(w);
      }
    }
  });

  it('prefers gender swaps', () => {
    const words = ['A', 'LUA', 'É', 'BONITA'];
    expect(['O', 'BONITO']).toContain(pickDistractors(words, 1, ALL_WORDS, seq([0.1]))[0]);
    const one = pickDistractors(words, 1, ALL_WORDS, seq([0.42, 0.9, 0.3]));
    expect(['O', 'BONITO']).toContain(one[0]);
    const two = pickDistractors(words, 2, ALL_WORDS, seq([0.42, 0.9, 0.3]));
    expect(two.sort()).toEqual(['BONITO', 'O']);
  });

  it('falls back to the pool and stops when it runs out', () => {
    // A → O is a gender swap, so only one pool word is needed.
    const d = pickDistractors(['A', 'LUA'], 2, ['A', 'LUA', 'SOL', 'MAR']);
    expect(d).toHaveLength(2);
    expect(d).toContain('O');
    const poolWord = d.find((w) => w !== 'O');
    expect(['SOL', 'MAR']).toContain(poolWord);
    expect(pickDistractors(['A'], 5, ['A', 'X']).sort()).toEqual(['O', 'X']);
  });
});
