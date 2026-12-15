export interface Sentence {
  words: string[];
  end: '.' | '!' | '?';
  emoji: string;
  /** Reading level 1..5, easiest first. */
  level: number;
}

export interface Level {
  level: number;
  /** Show the "Ver primeiro"  option: read the sentence before building it. */
  preview: boolean;
  /** Wrong word tiles mixed into the selection. */
  distractors: number;
}

export const LEVELS: Level[] = [
  { level: 1, preview: true, distractors: 0 },
  { level: 2, preview: true, distractors: 1 },
  { level: 3, preview: false, distractors: 1 },
  { level: 4, preview: false, distractors: 2 },
  { level: 5, preview: false, distractors: 3 },
];

const raw: [string, string, number][] = [
  // Level 1: article + noun + verb, three words.
  ['O SAPO PULA.', '🐸', 1],
  ['O PATO NADA.', '🦆', 1],
  ['O CAVALO CORRE.', '🐴', 1],
  ['A FOCA NADA.', '🦭', 1],
  ['O GATO MIA.', '🐱', 1],
  ['A ABELHA VOA.', '🐝', 1],
  ['O MACACO PULA.', '🐒', 1],
  ['A BOLA ROLA.', '⚽', 1],
  // Level 2: "é" descriptions, four words.
  ['A BOLA É MINHA.', '⚽', 2],
  ['O DADO É MEU.', '🎲', 2],
  ['A LUA É BONITA.', '🌙', 2],
  ['O BOLO É GOSTOSO.', '🎂', 2],
  ['A CASA É AMARELA.', '🏠', 2],
  ['A BONECA É LINDA.', '🪆', 2],
  ['A VACA É GRANDE.', '🐄', 2],
  ['EU GOSTO DE UVA.', '🍇', 2],
  ['O SAPO É VERDE.', '🐸', 2],
  // Level 3: subject + verb + object, five words.
  ['O GATO BEBE O LEITE.', '🐱🥛', 3],
  ['O PATO NADA NO LAGO.', '🦆', 3],
  ['A FOCA PEGA A BOLA.', '🦭⚽', 3],
  ['O MACACO COME A BANANA.', '🐒🍌', 3],
  ['O SAPO PULA NA ÁGUA.', '🐸💧', 3],
  ['O GATO DORME NA CAMA.', '🐱🛏️', 3],
  ['O MENINO CHUTA A BOLA.', '👦⚽', 3],
  ['O CAVALO É MUITO BONITO.', '🐴', 3],
  // Level 4: longer descriptions, six words.
  ['A ZEBRA É PRETA E BRANCA.', '🦓', 4],
  ['A MENINA BRINCA COM A BONECA.', '👧🪆', 4],
  ['A ABELHA VOA PERTO DA FLOR.', '🐝🌸', 4],
  ['O PATO E A PATA NADAM.', '🦆🦆', 4],
  ['EU VEJO A LUA NO CÉU.', '🌙', 4],
  ['O MACACO COME UMA BANANA AMARELA.', '🐒🍌', 4],
  ['A MENINA COME PIPOCA NO CINEMA.', '👧🍿', 4],
  ['O CAVALO BRANCO CORRE NO CAMPO.', '🐴', 4],
  ['A MAMÃE FAZ UM BOLO GOSTOSO.', '👩🎂', 4],
  ['MEU GATO GOSTA DE BEBER LEITE.', '🐱🥛', 4],
  // Level 5: 7-8 words.
  ['EU GOSTO DE BRINCAR COM A MINHA BONECA.', '🪆', 5],
  ['O PAPAI LÊ UM LIVRO PARA MIM.', '👨📖', 5],
  ['A ESTRELA BRILHA NO CÉU À NOITE.', '⭐🌙', 5],
  ['EU TENHO UM CACHORRO E UMA GATA.', '🐶🐱', 5],
  ['O SAPO VERDE PULA PARA DENTRO DA ÁGUA.', '🐸💧', 5],
  ['A MINHA CASA TEM UMA JANELA AZUL.', '🏠🪟', 5],
  ['O MACACO SOBE NA ÁRVORE PARA COMER BANANA.', '🐒🌳', 5],
];

export const SENTENCES: Sentence[] = raw.map(([text, emoji, level]) => ({
  words: text.slice(0, -1).split(' '),
  end: text.slice(-1) as Sentence['end'],
  emoji,
  level,
}));

export const sentenceText = (s: Sentence) => s.words.join(' ') + s.end;

/** The sentences of one level, in content order. */
export const sentencesForLevel = (level: number): Sentence[] => SENTENCES.filter((s) => s.level === level);

/** Every word used in any sentence: the fallback pool for wrong tiles. */
export const ALL_WORDS = [...new Set(SENTENCES.flatMap((s) => s.words))];

/** Masculine/feminine pairs used to build convincing wrong words, in both directions. */
export const GENDER_SWAPS: [string, string][] = [
  ['O', 'A'],
  ['UM', 'UMA'],
  ['MEU', 'MINHA'],
  ['DO', 'DA'],
  ['NO', 'NA'],
  ['BONITO', 'BONITA'],
  ['GOSTOSO', 'GOSTOSA'],
  ['AMARELO', 'AMARELA'],
  ['BRANCO', 'BRANCA'],
  ['PRETO', 'PRETA'],
  ['LINDO', 'LINDA'],
  ['MENINO', 'MENINA'],
  ['PAPAI', 'MAMÃE'],
  ['ELE', 'ELA'],
  ['PATO', 'PATA'],
];
