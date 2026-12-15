import { describe, expect, it } from 'vitest';
import { pickVoice, toSpeakable, ttsUrl } from './speech';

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

describe('ttsUrl', () => {
  it('lowercases, joins parts with pauses and encodes', () => {
    expect(ttsUrl(['BÊ', 'BA, BE', 'A BOLA'], false, '')).toBe('/api/tts?text=' + encodeURIComponent('bê | ba, be | a bola'));
    expect(ttsUrl(['BA'], false, 'Leo')).toBe('/api/tts?text=ba&voice=Leo');
    expect(ttsUrl(['BO', 'LA'], true)).toMatch(/&slow=1$/);
  });
});
