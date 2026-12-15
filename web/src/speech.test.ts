import { describe, expect, it } from 'vitest';
import { pickVoice, toSpeakable } from './speech';

const v = (lang: string, name = lang) => ({ lang, name });

describe('pickVoice', () => {
  it('prefers pt-BR', () => {
    expect(pickVoice([v('en-US'), v('pt-PT'), v('pt_BR', 'Luciana')])?.name).toBe('Luciana');
  });
  it('falls back to other pt, then pt-PT', () => {
    expect(pickVoice([v('en-US'), v('pt-PT'), v('pt')])?.lang).toBe('pt');
    expect(pickVoice([v('en-US'), v('pt-PT')])?.lang).toBe('pt-PT');
  });
  it('returns null without Portuguese', () => {
    expect(pickVoice([v('en-US')])).toBeNull();
  });
});

describe('toSpeakable', () => {
  it('lowercases including accents', () => {
    expect(toSpeakable('BA')).toBe('ba');
    expect(toSpeakable('JACARÉ')).toBe('jacaré');
  });
});
