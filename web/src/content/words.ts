import type { Gender } from './gender';

export interface WordInfo {
  word: string;
  syllables: string[];
  emoji: string;
  gender: Gender;
}

const raw: [string, string, string, Gender][] = [
  ['BOLA', 'BO-LA', '⚽', 'f'],
  ['CASA', 'CA-SA', '🏠', 'f'],
  ['GATO', 'GA-TO', '🐱', 'm'],
  ['PATO', 'PA-TO', '🦆', 'm'],
  ['DADO', 'DA-DO', '🎲', 'm'],
  ['SAPO', 'SA-PO', '🐸', 'm'],
  ['VACA', 'VA-CA', '🐄', 'f'],
  ['MALA', 'MA-LA', '🧳', 'f'],
  ['FOCA', 'FO-CA', '🦭', 'f'],
  ['LUA', 'LU-A', '🌙', 'f'],
  ['UVA', 'U-VA', '🍇', 'f'],
  ['BOLO', 'BO-LO', '🎂', 'm'],
  ['MOTO', 'MO-TO', '🏍️', 'f'],
  ['PIPA', 'PI-PA', '🪁', 'f'],
  ['MACACO', 'MA-CA-CO', '🐒', 'm'],
  ['BONECA', 'BO-NE-CA', '🪆', 'f'],
  ['CAVALO', 'CA-VA-LO', '🐴', 'm'],
  ['JANELA', 'JA-NE-LA', '🪟', 'f'],
  ['TOMATE', 'TO-MA-TE', '🍅', 'm'],
  ['PIPOCA', 'PI-PO-CA', '🍿', 'f'],
  ['SAPATO', 'SA-PA-TO', '👞', 'm'],
];

/** Ordered easiest (2 syllables) first. */
export const WORDS: WordInfo[] = raw
  .map(([word, syl, emoji, gender]) => ({ word, syllables: syl.split('-'), emoji, gender }))
  .sort((a, b) => a.syllables.length - b.syllables.length);
