import type { Gender } from './gender';

export interface LetterInfo {
  letter: string;
  /** Spoken pt-BR name of the letter. */
  name: string;
  word: string;
  emoji: string;
  isVowel: boolean;
  gender: Gender;
  /** Syllables that show the sounds the letter makes (empty for vowels and letters used only in foreign words). */
  sounds: string[];
  /** Extra spoken note, e.g. H is silent. */
  note?: string;
}

const raw: [string, string, string, string, Gender][] = [
  ['A', 'á', 'ABELHA', '🐝', 'f'],
  ['B', 'bê', 'BOLA', '⚽', 'f'],
  ['C', 'cê', 'CASA', '🏠', 'f'],
  ['D', 'dê', 'DADO', '🎲', 'm'],
  ['E', 'é', 'ESTRELA', '⭐', 'f'],
  ['F', 'éfe', 'FOCA', '🦭', 'f'],
  ['G', 'gê', 'GATO', '🐱', 'm'],
  ['H', 'agá', 'HIPOPÓTAMO', '🦛', 'm'],
  ['I', 'i', 'IGREJA', '⛪', 'f'],
  ['J', 'jota', 'JACARÉ', '🐊', 'm'],
  ['K', 'cá', 'KIWI', '🥝', 'm'],
  ['L', 'éle', 'LUA', '🌙', 'f'],
  ['M', 'ême', 'MACACO', '🐒', 'm'],
  ['N', 'êne', 'NAVIO', '🚢', 'm'],
  ['O', 'ó', 'OVO', '🥚', 'm'],
  ['P', 'pê', 'PATO', '🦆', 'm'],
  ['Q', 'quê', 'QUEIJO', '🧀', 'm'],
  ['R', 'érre', 'RATO', '🐭', 'm'],
  ['S', 'ésse', 'SAPO', '🐸', 'm'],
  ['T', 'tê', 'TOMATE', '🍅', 'm'],
  ['U', 'u', 'UVA', '🍇', 'f'],
  ['V', 'vê', 'VACA', '🐄', 'f'],
  ['W', 'dáblio', 'WAFFLE', '🧇', 'm'],
  ['X', 'xis', 'XÍCARA', '☕', 'f'],
  ['Y', 'ípsilon', 'YAKISOBA', '🍜', 'm'],
  ['Z', 'zê', 'ZEBRA', '🦓', 'f'],
];

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const NO_SOUNDS = new Set(['H', 'K', 'W', 'Y']);
const SPECIAL_SOUNDS: Record<string, string[]> = { Q: ['QUA', 'QUE', 'QUI', 'QUO'] };
const NOTES: Record<string, string> = {
  H: 'O H não tem som.',
  K: 'O K aparece em palavras de outras línguas.',
  W: 'O W aparece em palavras de outras línguas.',
  Y: 'O Y aparece em palavras de outras línguas.',
};

export const ALPHABET: LetterInfo[] = raw.map(([letter, name, word, emoji, gender]) => ({
  letter,
  name,
  word,
  emoji,
  gender,
  isVowel: VOWELS.has(letter),
  sounds:
    SPECIAL_SOUNDS[letter] ??
    (VOWELS.has(letter) || NO_SOUNDS.has(letter) ? [] : ['A', 'E', 'I', 'O', 'U'].map((v) => letter + v)),
  note: NOTES[letter],
}));
