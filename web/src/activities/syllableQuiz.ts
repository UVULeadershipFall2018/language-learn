import { COMPLEX_FAMILIES, type SyllableFamily } from '../content/syllables';
import { shuffle } from './wordTiles';

const CLUSTER = /^([BCDFGPT])([RL])([AEIOU])$/;
const DIGRAPH = /^([CLN])H([AEIOU])$/;

/**
 * Syllables that sound close enough to confuse: BRA → BA (drop the R) and BLA (R↔L swap);
 * CHA → CA, LHA → LA, NHA → NA (drop the H).
 */
export function confusablesOf(s: string): string[] {
  const c = CLUSTER.exec(s);
  if (c) {
    const [, first, liquid, vowel] = c;
    return [first + vowel, first + (liquid === 'R' ? 'L' : 'R') + vowel];
  }
  const d = DIGRAPH.exec(s);
  if (d) return [d[1] + d[2]];
  return [];
}

const pick = <T,>(arr: T[], rand: () => number): T => arr[Math.floor(rand() * arr.length)];

export interface SyllableRound {
  target: string;
  options: string[];
}

/**
 * One quiz round of 3 options.
 * Level 1: target + 2 from the same family. Levels 2-4: target + 1 from the family + 1 confusable.
 * Level 5: target from any complex family + 1 confusable + 1 other complex syllable.
 */
export function buildSyllableRound(
  level: number,
  family: SyllableFamily | null,
  rand: () => number = Math.random,
): SyllableRound {
  const complex = COMPLEX_FAMILIES.flatMap((f) => f.syllables);
  if (level >= 5 || !family) {
    const target = pick(complex, rand);
    const conf = pick(confusablesOf(target), rand);
    const other = pick(
      complex.filter((s) => s !== target && s !== conf),
      rand,
    );
    return { target, options: shuffle([target, conf, other], rand) };
  }
  const target = pick(family.syllables, rand);
  const sameFamily = shuffle(
    family.syllables.filter((s) => s !== target),
    rand,
  );
  if (level === 1) return { target, options: shuffle([target, ...sameFamily.slice(0, 2)], rand) };
  const conf = confusablesOf(target);
  const trap = conf.length ? pick(conf, rand) : sameFamily[1];
  return { target, options: shuffle([target, sameFamily[0], trap], rand) };
}
