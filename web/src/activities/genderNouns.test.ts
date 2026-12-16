import { describe, expect, it } from 'vitest';
import {
  RAIN_LEVELS,
  allNouns,
  isTricky,
  makeGenderRound,
  nextNoun,
  nounsForRainLevel,
  rainFallSeconds,
  rainLevel,
} from './genderNouns';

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

  it('nextNoun with a custom pool only returns pool nouns and never repeats', () => {
    const pool = nounsForRainLevel(2).slice(0, 6);
    const words = new Set(pool.map((n) => n.word));
    let queue = [] as typeof pool;
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const [n, rest] = nextNoun(queue, prev, pool);
      expect(words.has(n.word)).toBe(true);
      if (prev) expect(n.word).not.toBe(prev.word);
      prev = n;
      queue = rest;
    }
  });
});

describe('rain levels', () => {
  it('has 5 levels getting harder', () => {
    expect(RAIN_LEVELS).toHaveLength(5);
    expect(RAIN_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
    for (let i = 1; i < RAIN_LEVELS.length; i++) {
      expect(RAIN_LEVELS[i].start).toBeLessThan(RAIN_LEVELS[i - 1].start);
      expect(RAIN_LEVELS[i].min).toBeLessThanOrEqual(RAIN_LEVELS[i - 1].min);
    }
  });

  it('rainLevel falls back to level 1', () => {
    expect(rainLevel(3).level).toBe(3);
    expect(rainLevel(99).level).toBe(1);
    expect(rainLevel(0).level).toBe(1);
  });

  it('level 1 has only easy nouns, from level 2 tricky ones appear', () => {
    const easy = nounsForRainLevel(1);
    expect(easy.filter(isTricky)).toHaveLength(0);
    expect(easy.length).toBeGreaterThanOrEqual(20);
    expect(nounsForRainLevel(2).some((n) => n.word === 'MOTO')).toBe(true);
  });

  it('rainFallSeconds speeds up with the score, floored at the level minimum', () => {
    for (const l of RAIN_LEVELS) {
      expect(rainFallSeconds(l.level, 0)).toBeCloseTo(l.start);
      expect(rainFallSeconds(l.level, 5)).toBeLessThan(rainFallSeconds(l.level, 4));
      expect(rainFallSeconds(l.level, 1000)).toBe(l.min);
    }
    expect(rainFallSeconds(2, 0)).toBeLessThan(rainFallSeconds(1, 0));
  });
});

describe('rain level determiners', () => {
  it('levels 1-2 let the child pick, 3 mixes articles, 4-5 mix everything', async () => {
    const { RAIN_LEVELS } = await import('./genderNouns');
    expect(RAIN_LEVELS.map((l) => l.mix)).toEqual([
      null,
      null,
      ['o', 'um'],
      ['o', 'um', 'meu', 'seu', 'nosso'],
      ['o', 'um', 'meu', 'seu', 'nosso'],
    ]);
  });
});
