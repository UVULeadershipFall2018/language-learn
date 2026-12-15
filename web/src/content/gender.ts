export type Gender = 'm' | 'f';

export const definite = (g: Gender) => (g === 'm' ? 'O' : 'A');
export const indefinite = (g: Gender) => (g === 'm' ? 'UM' : 'UMA');

/** "O GATO" / "A BOLA" */
export const withArticle = (word: string, g: Gender, indef = false) =>
  `${indef ? indefinite(g) : definite(g)} ${word}`;

/** True when the ending misleads: masculine word ending in A, or feminine ending in O. */
export function isException(word: string, g: Gender): boolean {
  const last = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(-1);
  return (g === 'm' && last === 'A') || (g === 'f' && last === 'O');
}

export interface Noun {
  word: string;
  gender: Gender;
  emoji: string;
}

/** Extra nouns for the "O ou A?" game: common words that don't follow the -O/-A pattern. */
export const EXTRA_NOUNS: Noun[] = [
  { word: 'MAPA', gender: 'm', emoji: '🗺️' },
  { word: 'SOFÁ', gender: 'm', emoji: '🛋️' },
  { word: 'MÃO', gender: 'f', emoji: '✋' },
  { word: 'FLOR', gender: 'f', emoji: '🌸' },
  { word: 'SOL', gender: 'm', emoji: '☀️' },
  { word: 'PÉ', gender: 'm', emoji: '🦶' },
  { word: 'LÁPIS', gender: 'm', emoji: '✏️' },
  { word: 'NUVEM', gender: 'f', emoji: '☁️' },
  { word: 'TREM', gender: 'm', emoji: '🚂' },
  { word: 'CHAVE', gender: 'f', emoji: '🔑' },
  { word: 'PEIXE', gender: 'm', emoji: '🐟' },
  { word: 'LEITE', gender: 'm', emoji: '🥛' },
  { word: 'ÁRVORE', gender: 'f', emoji: '🌳' },
  { word: 'CORAÇÃO', gender: 'm', emoji: '❤️' },
  { word: 'BANANA', gender: 'f', emoji: '🍌' },
  { word: 'CACHORRO', gender: 'm', emoji: '🐶' },
];
