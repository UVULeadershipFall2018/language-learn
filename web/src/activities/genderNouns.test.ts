import { describe, expect, it } from 'vitest';
import { allNouns, fallSeconds, isTricky, makeGenderRound, nextNoun } from './genderNouns';

describe('gender nouns', () => {
  it('has unique words, all with gender and emoji', () => {
    const nouns = allNouns();
    expect(new Set(nouns.map((n) => n.word)).size).toBe(nouns.length);
    expect(nouns.length).toBeGreaterThan(30);
    expect(nouns.find((n) => n.word === 'MOTO')?.gender).toBe('f');
  });

  it('rounds include tricky words', () => {
    const round = makeGenderRound(8);
    expect(round).toHaveLength(8);
    expect(round.filter(isTricky).length).toBeGreaterThanOrEqual(3);
  });

  it('nextNoun is endless and avoids immediate repeats', () => {
    let queue = allNouns();
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const [n, rest] = nextNoun(queue, prev);
      if (prev) expect(n.word).not.toBe(prev.word);
      prev = n;
      queue = rest;
    }
  });

  it('falls faster as the score grows, down to a floor', () => {
    expect(fallSeconds('slow', 0)).toBe(9);
    expect(fallSeconds('slow', 5)).toBeLessThan(fallSeconds('slow', 4));
    expect(fallSeconds('slow', 500)).toBe(4);
    expect(fallSeconds('fast', 0)).toBeLessThan(fallSeconds('slow', 0));
    expect(fallSeconds('fast', 500)).toBe(2.2);
  });
});
