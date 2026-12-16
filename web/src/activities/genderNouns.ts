import { ALPHABET } from '../content/alphabet';
import { EXTRA_NOUNS, isException, type Determiner, type Noun } from '../content/gender';
import { WORDS } from '../content/words';
import { shuffle } from './wordTiles';

/** Every picturable noun we know the gender of (K/W/Y words skipped: foreign loanwords). */
export function allNouns(): Noun[] {
  const map = new Map<string, Noun>();
  for (const n of [...WORDS, ...ALPHABET.filter((l) => !['K', 'W', 'Y'].includes(l.letter)), ...EXTRA_NOUNS]) {
    map.set(n.word, { word: n.word, gender: n.gender, emoji: n.emoji });
  }
  return [...map.values()];
}

/** Nouns whose ending doesn't give the gender away (A MOTO, O MAPA, A FLOR...). */
export const isTricky = (n: Noun) => isException(n.word, n.gender) || !/[AO]$/.test(n.word);

/** A shuffled game of `rounds` nouns that always includes a few tricky ones. */
export function makeGenderRound(rounds: number, rand: () => number = Math.random): Noun[] {
  const nouns = allNouns();
  const tricky = shuffle(nouns.filter(isTricky), rand).slice(0, Math.min(3, rounds));
  const rest = shuffle(nouns.filter((n) => !tricky.includes(n)), rand).slice(0, rounds - tricky.length);
  return shuffle([...tricky, ...rest], rand);
}

/**
 * Endless queue for the falling game: reshuffles from `pool` when exhausted and never repeats the same word
 * twice in a row.
 */
export function nextNoun(
  queue: Noun[],
  previous: Noun | null,
  pool: Noun[] = allNouns(),
  rand: () => number = Math.random,
): [Noun, Noun[]] {
  let q = queue.length ? queue : shuffle(pool, rand);
  if (previous && q[0].word === previous.word && q.length > 1) q = [...q.slice(1), q[0]];
  return [q[0], q.slice(1)];
}

/** Difficulty of one level of "Chuva de Palavras". */
export interface RainLevel {
  level: number;
  /** Seconds a word takes to fall on the first answer. */
  start: number;
  /** Fastest it ever falls. */
  min: number;
  /** Tricky nouns (A MOTO, O MAPA, A FLOR...) start at level 2. */
  tricky: boolean;
  /** Determiners mixed word by word (null = the child picks one pair in the menu). */
  mix: Determiner[] | null;
  /** Show the picture on the falling card (level 4+ is word only). */
  picture: boolean;
}

export const RAIN_LEVELS: RainLevel[] = [
  { level: 1, start: 9, min: 5, tricky: false, mix: null, picture: true },
  { level: 2, start: 8, min: 4, tricky: true, mix: null, picture: true },
  { level: 3, start: 7, min: 3.5, tricky: true, mix: ['o', 'um'], picture: true },
  { level: 4, start: 6.5, min: 3, tricky: true, mix: ['o', 'um', 'meu', 'seu', 'nosso'], picture: false },
  { level: 5, start: 5.5, min: 2.2, tricky: true, mix: ['o', 'um', 'meu', 'seu', 'nosso'], picture: false },
];

export const rainLevel = (n: number) => RAIN_LEVELS.find((l) => l.level === n) ?? RAIN_LEVELS[0];

/** Noun pool of a level: easy endings first, all nouns once tricky words are allowed. */
export function nounsForRainLevel(level: number): Noun[] {
  const nouns = allNouns();
  return rainLevel(level).tricky ? nouns : nouns.filter((n) => !isTricky(n));
}

/** Seconds for a word to fall: starts gentle and speeds up 5% per correct answer, down to a floor. */
export function rainFallSeconds(level: number, correctSoFar: number): number {
  const { start, min } = rainLevel(level);
  return Math.max(min, start * Math.pow(0.95, correctSoFar));
}
