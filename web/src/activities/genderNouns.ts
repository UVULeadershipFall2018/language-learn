import { ALPHABET } from '../content/alphabet';
import { EXTRA_NOUNS, isException, type Noun } from '../content/gender';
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

/** Endless queue for the falling game: reshuffles when exhausted and never repeats the same word twice in a row. */
export function nextNoun(queue: Noun[], previous: Noun | null, rand: () => number = Math.random): [Noun, Noun[]] {
  let q = queue.length ? queue : shuffle(allNouns(), rand);
  if (previous && q[0].word === previous.word && q.length > 1) q = [...q.slice(1), q[0]];
  return [q[0], q.slice(1)];
}

export type RainSpeed = 'slow' | 'fast';
const START = { slow: 9, fast: 5.5 };
const MIN = { slow: 4, fast: 2.2 };

/** Seconds for a word to fall: starts gentle and speeds up 5% per correct answer, down to a floor. */
export function fallSeconds(speed: RainSpeed, correctSoFar: number): number {
  return Math.max(MIN[speed], START[speed] * Math.pow(0.95, correctSoFar));
}
