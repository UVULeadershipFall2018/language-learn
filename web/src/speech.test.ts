import { describe, expect, it } from 'vitest';
import { pickVoice, syllableSpeech, toSpeakable, ttsUrl } from './speech';
import { ALPHABET } from './content/alphabet';
import { SYLLABLE_FAMILIES } from './content/syllables';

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

describe('syllableSpeech', () => {
  it('respells syllables spoken in isolation', () => {
    expect(syllableSpeech('XO')).toBe('xó');
    expect(syllableSpeech('TO')).toBe('tó');
    expect(syllableSpeech('BO')).toBe('bó');
    expect(syllableSpeech('GO')).toBe('gó');
    expect(syllableSpeech('BA')).toBe('bá');
    expect(syllableSpeech('CE')).toBe('cé');
    expect(syllableSpeech('TI')).toBe('tí');
    expect(syllableSpeech('BU')).toBe('bu');
    expect(syllableSpeech('MU')).toBe('muu');
    expect(syllableSpeech('MA')).toBe('má');
    expect(syllableSpeech('QUA')).toBe('quá');
    expect(syllableSpeech('QUI')).toBe('quí');
  });

  it('handles single vowels', () => {
    expect(syllableSpeech('A')).toBe('a');
    expect(syllableSpeech('E')).toBe('é');
    expect(syllableSpeech('I')).toBe('i');
    expect(syllableSpeech('O')).toBe('ó');
    expect(syllableSpeech('U')).toBe('u');
  });

  it('leaves whole words unchanged apart from lowercasing', () => {
    expect(syllableSpeech('BOLA')).toBe('bola');
    expect(syllableSpeech('JACARÉ')).toBe('jacaré');
  });

  it('never produces ú or lone í, and stresses every consonant syllable', () => {
    const sounds = [...SYLLABLE_FAMILIES.flatMap((f) => f.syllables), ...ALPHABET.flatMap((l) => l.sounds)];
    for (const s of sounds) {
      const out = syllableSpeech(s);
      expect(out).not.toContain('ú');
      expect(out).not.toBe('í');
      if (!/^[aeiou]$/i.test(s)) {
        expect(/[áéíóu]$/.test(out) || out === 'muu').toBe(true);
      }
    }
  });
});

describe('ttsUrl', () => {
  it('lowercases, joins parts with pauses and encodes', () => {
    expect(ttsUrl(['BÊ', 'BA, BE', 'A BOLA'], false, '')).toBe('/api/tts?text=' + encodeURIComponent('bê | ba, be | a bola'));
    expect(ttsUrl(['BA'], false, 'Leo')).toBe('/api/tts?text=ba&voice=Leo');
    expect(ttsUrl(['BO', 'LA'], true)).toMatch(/&slow=1$/);
  });
});

describe('syllableSpeech for complex syllables', () => {
  it('accents clusters and digraphs, keeps -u plain', () => {
    const cases: [string, string][] = [
      ['BRO', 'bró'], ['DRA', 'drá'], ['CLI', 'clí'], ['GLA', 'glá'], ['FRE', 'fré'], ['BRU', 'bru'],
      ['CHA', 'chá'], ['LHE', 'lhé'], ['NHO', 'nhó'], ['LHU', 'lhu'], ['PLA', 'plá'], ['TRI', 'trí'],
    ];
    for (const [input, out] of cases) expect(syllableSpeech(input)).toBe(out);
    expect(syllableSpeech('BRASIL')).toBe('brasil');
    expect(syllableSpeech('BRISA')).toBe('brisa');
  });
});
