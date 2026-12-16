import { describe, expect, it } from 'vitest';
import { ALL_FAMILIES, COMPLEX_FAMILIES, SYLLABLE_FAMILIES, familiesForLevel } from '../content/syllables';
import { buildSyllableRound, confusablesOf } from './syllableQuiz';

describe('confusablesOf', () => {
  it('drops or swaps the second consonant, or drops the H', () => {
    expect(confusablesOf('BRA')).toEqual(['BA', 'BLA']);
    expect(confusablesOf('PLU')).toEqual(['PU', 'PRU']);
    expect(confusablesOf('CHA')).toEqual(['CA']);
    expect(confusablesOf('NHO')).toEqual(['NO']);
    expect(confusablesOf('BA')).toEqual([]);
  });
});

describe('buildSyllableRound', () => {
  const complex = new Set(COMPLEX_FAMILIES.flatMap((f) => f.syllables));
  it('always 3 unique options including the target, at every level', () => {
    for (let level = 1; level <= 5; level++) {
      for (const family of level === 5 ? [null] : familiesForLevel(level)) {
        for (let i = 0; i < 30; i++) {
          const r = buildSyllableRound(level, family);
          expect(r.options).toHaveLength(3);
          expect(new Set(r.options).size).toBe(3);
          expect(r.options).toContain(r.target);
          if (family) expect(family.syllables).toContain(r.target);
        }
      }
    }
  });
  it('levels 2-4 include a similar-sounding trap', () => {
    const br = COMPLEX_FAMILIES.find((f) => f.key === 'BR')!;
    for (let i = 0; i < 30; i++) {
      const r = buildSyllableRound(2, br);
      expect(r.options.some((o) => confusablesOf(r.target).includes(o))).toBe(true);
    }
  });
  it('level 1 stays within the simple family', () => {
    const b = SYLLABLE_FAMILIES.find((f) => f.key === 'B')!;
    for (let i = 0; i < 30; i++) for (const o of buildSyllableRound(1, b).options) expect(b.syllables).toContain(o);
  });
  it('level 5 targets come only from complex families', () => {
    for (let i = 0; i < 100; i++) expect(complex.has(buildSyllableRound(5, null).target)).toBe(true);
  });
});

describe('complex syllable content', () => {
  it('has levels 2-4 with 5 syllables each and examples that contain the syllable', () => {
    expect(familiesForLevel(2).map((f) => f.key)).toEqual(['BR', 'CR', 'DR', 'FR', 'GR', 'PR', 'TR']);
    expect(familiesForLevel(3).map((f) => f.key)).toEqual(['BL', 'CL', 'FL', 'GL', 'PL']);
    expect(familiesForLevel(4).map((f) => f.key)).toEqual(['CH', 'LH', 'NH']);
    expect(familiesForLevel(5)).toHaveLength(15);
    for (const f of ALL_FAMILIES) {
      expect(f.syllables).toHaveLength(5);
      for (const [syl, ex] of Object.entries(f.examples ?? {})) {
        expect(f.syllables).toContain(syl);
        expect(ex.word).toContain(syl);
      }
    }
    const br = COMPLEX_FAMILIES.find((f) => f.key === 'BR')!;
    expect(Object.values(br.examples!).map((e) => e.word)).toEqual(['BRASIL', 'CABRESTO', 'BRISA', 'OMBRO', 'BRUXA']);
  });
});
