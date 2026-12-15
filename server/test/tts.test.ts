import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { buildSsml, normalizeTtsText } from '../src/tts.js';

describe('tts helpers', () => {
  it('normalizes and validates text', () => {
    expect(normalizeTtsText('  a   bola ')).toBe('a bola');
    expect(normalizeTtsText('jacaré | xícara!')).toBe('jacaré | xícara!');
    expect(normalizeTtsText('<speak>')).toBeNull();
    expect(normalizeTtsText('')).toBeNull();
    expect(normalizeTtsText('a'.repeat(301))).toBeNull();
  });
  it('builds SSML with pauses and rate', () => {
    expect(buildSsml('bê|ba, be|a bola', false)).toBe(
      '<speak><prosody rate="90%">bê<break time="450ms"/>ba, be<break time="450ms"/>a bola</prosody></speak>',
    );
    expect(buildSsml("d'água", true)).toBe('<speak><prosody rate="70%">d&apos;água</prosody></speak>');
  });
});

async function loggedIn(opts: Parameters<typeof buildApp>[0]) {
  const app = await buildApp(opts);
  const res = await app.inject({ method: 'POST', url: '/api/auth/setup', payload: { password: 'correct horse', pin: '1234' } });
  const cookie = String(res.headers['set-cookie']).split(';')[0];
  return { app, cookie };
}

describe('/api/tts', () => {
  it('is disabled without a provider', async () => {
    const { app, cookie } = await loggedIn({ dbPath: ':memory:' });
    expect((await app.inject({ url: '/api/auth/status', headers: { cookie } })).json().tts).toBe(false);
    expect((await app.inject({ url: '/api/tts?text=ba', headers: { cookie } })).statusCode).toBe(503);
    await app.close();
  });

  it('requires login, validates, synthesizes once and caches on disk', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tts-'));
    const synth = vi.fn(async (ssml: string) => Buffer.from(`mp3:${ssml}`));
    const { app, cookie } = await loggedIn({ dbPath: ':memory:', tts: { synth, cacheDir: dir } });

    expect((await app.inject({ url: '/api/tts?text=ba' })).statusCode).toBe(401);
    expect((await app.inject({ url: '/api/tts?text=%3Cx%3E', headers: { cookie } })).statusCode).toBe(400);

    const url = `/api/tts?text=${encodeURIComponent('o gato')}&slow=1`;
    const [a, b] = await Promise.all([
      app.inject({ url, headers: { cookie } }),
      app.inject({ url, headers: { cookie } }),
    ]);
    expect(a.statusCode).toBe(200);
    expect(a.headers['content-type']).toBe('audio/mpeg');
    expect(a.body).toBe(b.body);
    expect(a.body).toContain('rate="70%"');
    expect(synth).toHaveBeenCalledTimes(1);
    expect(readdirSync(dir).filter((f) => f.endsWith('.mp3'))).toHaveLength(1);

    const again = await app.inject({ url, headers: { cookie, 'if-none-match': String(a.headers.etag) } });
    expect(again.statusCode).toBe(304);
    expect(synth).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('returns 502 when synthesis fails', async () => {
    const synth = vi.fn(async () => {
      throw new Error('boom');
    });
    const { app, cookie } = await loggedIn({ dbPath: ':memory:', tts: { synth, cacheDir: null } });
    expect((await app.inject({ url: '/api/tts?text=ba', headers: { cookie } })).statusCode).toBe(502);
    await app.close();
  });
});

describe('voice setting', () => {
  it('defaults, validates, is parent-only, and drives synthesis', async () => {
    const synth = vi.fn(async (ssml: string, voice: { id: string }) => Buffer.from(`${voice.id}:${ssml}`));
    const { app, cookie } = await loggedIn({ dbPath: ':memory:', tts: { synth, cacheDir: null, defaultVoice: 'Leo' } });
    const status = () => app.inject({ url: '/api/auth/status', headers: { cookie } }).then((r) => r.json());
    const put = (voice: string) => app.inject({ method: 'PUT', url: '/api/settings/voice', payload: { voice }, headers: { cookie } });

    expect((await status()).voice).toBe('Leo');
    expect((await status()).voices.map((v: { id: string }) => v.id)).toEqual(['Camila', 'Carolina', 'Leo', 'Vitoria', 'Thiago']);
    expect((await put('Thiago')).statusCode).toBe(403);

    await app.inject({ method: 'POST', url: '/api/parent/verify', payload: { pin: '1234' }, headers: { cookie } });
    expect((await put('Nobody')).statusCode).toBe(400);
    expect((await put('Thiago')).json()).toEqual({ voice: 'Thiago' });
    expect((await status()).voice).toBe('Thiago');

    expect((await app.inject({ url: '/api/tts?text=ba', headers: { cookie } })).body).toMatch(/^Thiago:/);
    expect((await app.inject({ url: '/api/tts?text=ba&voice=Camila', headers: { cookie } })).body).toMatch(/^Camila:/);
    expect((await app.inject({ url: '/api/tts?text=ba&voice=Bogus', headers: { cookie } })).statusCode).toBe(400);

    expect((await put('device')).statusCode).toBe(200);
    expect((await status()).voice).toBe('device');
    await app.close();
  });

  it('without a provider only the device voice exists', async () => {
    const { app, cookie } = await loggedIn({ dbPath: ':memory:' });
    await app.inject({ method: 'POST', url: '/api/parent/verify', payload: { pin: '1234' }, headers: { cookie } });
    const r = await app.inject({ method: 'PUT', url: '/api/settings/voice', payload: { voice: 'Camila' }, headers: { cookie } });
    expect(r.statusCode).toBe(400);
    expect((await app.inject({ url: '/api/auth/status', headers: { cookie } })).json()).toMatchObject({ voice: 'device', voices: [] });
    await app.close();
  });
});
