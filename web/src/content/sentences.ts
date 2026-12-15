export interface Sentence {
  words: string[];
  end: '.' | '!' | '?';
  emoji: string;
}

const raw: [string, string][] = [
  ['O SAPO PULA.', '🐸'],
  ['O PATO NADA.', '🦆'],
  ['O CAVALO CORRE.', '🐴'],
  ['A BOLA É MINHA.', '⚽'],
  ['O DADO É MEU.', '🎲'],
  ['A LUA É BONITA.', '🌙'],
  ['O BOLO É GOSTOSO.', '🎂'],
  ['A CASA É AMARELA.', '🏠'],
  ['A BONECA É LINDA.', '🪆'],
  ['A VACA É GRANDE.', '🐄'],
  ['EU GOSTO DE UVA.', '🍇'],
  ['O GATO BEBE LEITE.', '🐱🥛'],
  ['O MACACO COME BANANA.', '🐒🍌'],
];

export const SENTENCES: Sentence[] = raw.map(([text, emoji]) => ({
  words: text.slice(0, -1).split(' '),
  end: text.slice(-1) as Sentence['end'],
  emoji,
}));

export const sentenceText = (s: Sentence) => s.words.join(' ') + s.end;
