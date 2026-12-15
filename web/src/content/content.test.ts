import { describe, expect, it } from 'vitest';
import { ALPHABET } from './alphabet';
import { SYLLABLE_FAMILIES } from './syllables';
import { WORDS } from './words';
import { EXTRA_NOUNS, isException, withArticle } from './gender';
import { LEVELS, SENTENCES, sentenceText, sentencesForLevel } from './sentences';

describe('content', () => {
  it('has 26 unique letters A-Z with words starting with the letter', () => {
    expect(ALPHABET.map((l) => l.letter).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (const l of ALPHABET) {
      expect(l.word.startsWith(l.letter)).toBe(true);
      expect(l.emoji).not.toBe('');
      expect(l.name).not.toBe('');
    }
    expect(ALPHABET.filter((l) => l.isVowel).map((l) => l.letter)).toEqual(['A', 'E', 'I', 'O', 'U']);
  });

  it('syllable families have 5 items and vowels come first', () => {
    expect(SYLLABLE_FAMILIES[0].syllables).toEqual(['A', 'E', 'I', 'O', 'U']);
    for (const f of SYLLABLE_FAMILIES) expect(f.syllables).toHaveLength(5);
    expect(SYLLABLE_FAMILIES.find((f) => f.key === 'B')!.syllables).toEqual(['BA', 'BE', 'BI', 'BO', 'BU']);
  });

  it('words join their syllables and are sorted by length', () => {
    for (const w of WORDS) {
      expect(w.syllables.join('')).toBe(w.word);
      expect(w.emoji).not.toBe('');
    }
    const lengths = WORDS.map((w) => w.syllables.length);
    expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
  });
});

describe('gender', () => {
  it('every noun has a gender', () => {
    for (const n of [...ALPHABET, ...WORDS, ...EXTRA_NOUNS]) expect(['m', 'f']).toContain(n.gender);
  });
  it('articles and exceptions', () => {
    expect(withArticle('GATO', 'm')).toBe('O GATO');
    expect(withArticle('BOLA', 'f', true)).toBe('UMA BOLA');
    expect(isException('MOTO', 'f')).toBe(true);
    expect(isException('MAPA', 'm')).toBe(true);
    expect(isException('SOFÁ', 'm')).toBe(true);
    expect(isException('GATO', 'm')).toBe(false);
    expect(isException('FLOR', 'f')).toBe(false);
  });
  it('words with the same spelling never disagree on gender', () => {
    const seen = new Map<string, string>();
    for (const n of [...ALPHABET, ...WORDS, ...EXTRA_NOUNS]) {
      if (seen.has(n.word)) expect(seen.get(n.word)).toBe(n.gender);
      seen.set(n.word, n.gender);
    }
  });
});

describe('alphabet sounds', () => {
  it('consonants show syllable sounds; vowels and H/K/W/Y do not', () => {
    const by = Object.fromEntries(ALPHABET.map((l) => [l.letter, l]));
    expect(by.B.sounds).toEqual(['BA', 'BE', 'BI', 'BO', 'BU']);
    expect(by.Q.sounds).toEqual(['QUA', 'QUE', 'QUI', 'QUO']);
    for (const l of ['A', 'E', 'H', 'K', 'W', 'Y']) expect(by[l].sounds).toEqual([]);
    expect(by.H.note).toBeTruthy();
  });
});

describe('sentences', () => {
  it('are uppercase, end with punctuation, have 2+ words', () => {
    for (const s of SENTENCES) {
      expect(s.words.length).toBeGreaterThanOrEqual(2);
      expect(sentenceText(s)).toMatch(/^[A-ZÀ-Ú ]+[.!?]$/);
    }
  });

  it('fills every level 1..5 with at least 7 sentences of the right length', () => {
    expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
    const sizes: Record<number, [number, number]> = {
      1: [2, 3],
      2: [4, 4],
      3: [5, 5],
      4: [6, 6],
      5: [7, 8],
    };
    for (const l of LEVELS) {
      const sentences = sentencesForLevel(l.level);
      expect(sentences.length).toBeGreaterThanOrEqual(7);
      const [min, max] = sizes[l.level];
      for (const s of sentences) {
        expect(s.level).toBe(l.level);
        expect(s.words.length).toBeGreaterThanOrEqual(min);
        expect(s.words.length).toBeLessThanOrEqual(max);
      }
    }
    expect(SENTENCES).toHaveLength(LEVELS.reduce((n, l) => n + sentencesForLevel(l.level).length, 0));
  });
});
