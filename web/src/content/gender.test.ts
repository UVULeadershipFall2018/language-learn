import { describe, expect, it } from 'vitest';
import { DETERMINERS, determiner, determinerLabel, isDeterminer, withArticle, withDeterminer } from './gender';

describe('determiners', () => {
  it('have masculine and feminine forms', () => {
    expect(DETERMINERS.map((d) => [determiner('m', d.key), determiner('f', d.key)])).toEqual([
      ['O', 'A'],
      ['UM', 'UMA'],
      ['MEU', 'MINHA'],
      ['SEU', 'SUA'],
      ['NOSSO', 'NOSSA'],
    ]);
  });
  it('build phrases', () => {
    expect(withDeterminer('GATO', 'm', 'meu')).toBe('MEU GATO');
    expect(withDeterminer('BOLA', 'f', 'nosso')).toBe('NOSSA BOLA');
    expect(withDeterminer('MOTO', 'f', 'seu')).toBe('SUA MOTO');
    expect(determinerLabel('meu')).toBe('MEU / MINHA');
    expect(isDeterminer('seu')).toBe(true);
    expect(isDeterminer('xx')).toBe(false);
  });
  it('withArticle is unchanged', () => {
    expect(withArticle('GATO', 'm')).toBe('O GATO');
    expect(withArticle('BOLA', 'f', true)).toBe('UMA BOLA');
  });
});
