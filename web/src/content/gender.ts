export type Gender = 'm' | 'f';

export const definite = (g: Gender) => (g === 'm' ? 'O' : 'A');
export const indefinite = (g: Gender) => (g === 'm' ? 'UM' : 'UMA');

/** Words that must agree with the noun's gender: articles and possessives. */
export type Determiner = 'o' | 'um' | 'meu' | 'seu' | 'nosso';

export const DETERMINERS: { key: Determiner; m: string; f: string }[] = [
  { key: 'o', m: 'O', f: 'A' },
  { key: 'um', m: 'UM', f: 'UMA' },
  { key: 'meu', m: 'MEU', f: 'MINHA' },
  { key: 'seu', m: 'SEU', f: 'SUA' },
  { key: 'nosso', m: 'NOSSO', f: 'NOSSA' },
];

const detInfo = (d: Determiner) => DETERMINERS.find((x) => x.key === d) ?? DETERMINERS[0];
export const determiner = (g: Gender, d: Determiner) => (g === 'm' ? detInfo(d).m : detInfo(d).f);
/** "MEU GATO" / "MINHA BOLA" */
export const withDeterminer = (word: string, g: Gender, d: Determiner) => `${determiner(g, d)} ${word}`;
/** "MEU / MINHA" */
export const determinerLabel = (d: Determiner) => `${detInfo(d).m} / ${detInfo(d).f}`;
export const isDeterminer = (v: unknown): v is Determiner => DETERMINERS.some((x) => x.key === v);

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
