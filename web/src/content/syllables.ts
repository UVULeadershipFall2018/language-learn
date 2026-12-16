export interface SyllableExample {
  word: string;
  emoji?: string;
}

export interface SyllableFamily {
  key: string;
  label: string;
  syllables: string[];
  /** Level of the Sílabas activity this family belongs to (1 = simple). */
  level: number;
  /** Example word containing each syllable (complex families only). */
  examples?: Record<string, SyllableExample>;
}

const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const CONSONANTS = ['B', 'C', 'D', 'F', 'G', 'J', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'V', 'X', 'Z'];

/** Simple families in teaching order: vowels first, then consonant + vowel families. */
export const SYLLABLE_FAMILIES: SyllableFamily[] = [
  { key: 'VOGAIS', label: 'Vogais', syllables: [...VOWELS], level: 1 },
  ...CONSONANTS.map((c) => ({ key: c, label: c, syllables: VOWELS.map((v) => c + v), level: 1 })),
];

export const SYLLABLE_LEVELS = [
  { level: 1, title: 'Sílabas simples' },
  { level: 2, title: 'Encontros com R' },
  { level: 3, title: 'Encontros com L' },
  { level: 4, title: 'CH, LH, NH' },
  { level: 5, title: 'Desafio' },
];

/** [onset, level, examples for onset+A, E, I, O, U as "WORD emoji" or "WORD" or "-" for none]. */
const COMPLEX: [string, number, string[]][] = [
  ['BR', 2, ['BRASIL 🇧🇷', 'CABRESTO', 'BRISA 🌬️', 'OMBRO 💪', 'BRUXA 🧙‍♀️']],
  ['CR', 2, ['CRAVO', 'CREME', 'CRIANÇA 🧒', 'CROCODILO 🐊', 'CRUZ ✝️']],
  ['DR', 2, ['DRAGÃO 🐉', 'PADRE', 'DRIBLE ⚽', 'DROMEDÁRIO 🐪', 'MADRUGADA 🌙']],
  ['FR', 2, ['FRALDA', 'FREVO', 'FRIO 🥶', 'FROTA', 'FRUTA 🍓']],
  ['GR', 2, ['GRAMA 🌱', 'TIGRE 🐯', 'GRILO 🦗', 'GROSSO', 'GRUPO']],
  ['PR', 2, ['PRATO 🍽️', 'PRESENTE 🎁', 'PRINCESA 👸', 'PROFESSORA 👩‍🏫', 'PRUDENTE']],
  ['TR', 2, ['TRATOR 🚜', 'TREM 🚂', 'TRIGO 🌾', 'TROFÉU 🏆', 'TRUTA 🐟']],
  ['BL', 3, ['BLABLABLÁ', 'PROBLEMA', 'BIBLIOTECA 📚', 'BLOCO 🧱', 'BLUSA 👚']],
  ['CL', 3, ['CLASSE 🏫', 'BICICLETA 🚲', 'CLIPE 📎', 'CICLOVIA', 'CLUBE']],
  ['FL', 3, ['FLAUTA 🪈', 'FLECHA 🏹', 'FLIPERAMA 🕹️', 'FLOR 🌸', 'FLUTUAR']],
  ['GL', 3, ['GLADIADOR', 'INGLESA', 'GLICOSE', 'GLOBO 🌍', 'IGLU']],
  ['PL', 3, ['PLANETA 🪐', 'COMPLETO', 'EXPLICAR', 'EXPLOSÃO 💥', 'PLUMA 🪶']],
  ['CH', 4, ['CHAVE 🔑', 'CHEIRO 👃', 'CHINELO 🩴', 'CHOCOLATE 🍫', 'CHUVA 🌧️']],
  ['LH', 4, ['PALHAÇO 🤡', 'COLHER 🥄', 'FOLHINHA 🍃', 'MILHO 🌽', '-']],
  ['NH', 4, ['GALINHA 🐔', 'BANHEIRO 🚽', 'GALINHINHA', 'NINHO 🪺', 'NENHUM']],
];

const parseExample = (s: string): SyllableExample | null => {
  if (s === '-') return null;
  const [word, ...rest] = s.split(' ');
  return rest.length ? { word, emoji: rest.join(' ') } : { word };
};

export const COMPLEX_FAMILIES: SyllableFamily[] = COMPLEX.map(([onset, level, ex]) => {
  const syllables = VOWELS.map((v) => onset + v);
  const examples: Record<string, SyllableExample> = {};
  syllables.forEach((s, i) => {
    const e = parseExample(ex[i]);
    if (e) examples[s] = e;
  });
  return { key: onset, label: onset, syllables, level, examples };
});

/** Every family of levels 1-4. */
export const ALL_FAMILIES: SyllableFamily[] = [...SYLLABLE_FAMILIES, ...COMPLEX_FAMILIES];

/** Families played at a level; level 5 ("Desafio") mixes all complex families (levels 2-4). */
export function familiesForLevel(level: number): SyllableFamily[] {
  if (level >= 5) return COMPLEX_FAMILIES;
  return ALL_FAMILIES.filter((f) => f.level === level);
}
