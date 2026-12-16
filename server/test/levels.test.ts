import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { applyResult } from '../src/levels.js';

const cfg = { max: 5, toAdvance: 5 };

describe('applyResult', () => {
  it('ignores wrong, null and off-level attempts', () => {
    expect(applyResult({ level: 1, progress: 0 }, cfg, 1, false)).toEqual({ level: 1, progress: 0, leveledUp: false });
    expect(applyResult({ level: 1, progress: 0 }, cfg, 1, null)).toEqual({ level: 1, progress: 0, leveledUp: false });
    expect(applyResult({ level: 2, progress: 1 }, cfg, 1, true)).toEqual({ level: 2, progress: 1, leveledUp: false });
    expect(applyResult({ level: 2, progress: 1 }, cfg, 3, true)).toEqual({ level: 2, progress: 1, leveledUp: false });
  });

  it('counts correct attempts at the current level', () => {
    expect(applyResult({ level: 1, progress: 0 }, cfg, 1, true)).toEqual({ level: 1, progress: 1, leveledUp: false });
    expect(applyResult({ level: 1, progress: 4 }, cfg, 1, true)).toEqual({ level: 2, progress: 0, leveledUp: true });
  });

  it('caps progress at max level', () => {
    expect(applyResult({ level: 5, progress: 4 }, cfg, 5, true)).toEqual({ level: 5, progress: 5, leveledUp: false });
    expect(applyResult({ level: 5, progress: 5 }, cfg, 5, true)).toEqual({ level: 5, progress: 5, leveledUp: false });
  });
});

let app: FastifyInstance;
let cookie = '';

async function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object, useCookie = true) {
  const res = await app.inject({ method, url, payload, headers: useCookie && cookie ? { cookie } : {} });
  const set = res.headers['set-cookie'];
  if (set) cookie = (Array.isArray(set) ? set[0] : set).split(';')[0];
  return res;
}

async function family() {
  await call('POST', '/api/auth/setup', { password: 'correct horse', pin: '1234' });
  await call('POST', '/api/parent/verify', { pin: '1234' });
  return (await call('POST', '/api/children', { name: 'Ana', avatar: '🦊' })).json().id as number;
}

beforeEach(async () => {
  cookie = '';
  app = await buildApp({ dbPath: ':memory:', webDist: '/nonexistent' });
});
afterEach(async () => app.close());

describe('levels api', () => {
  it('defaults to level 1 and levels up after 5 correct attempts', async () => {
    const id = await family();
    expect((await call('GET', `/api/children/${id}/levels`)).json()).toEqual({
      sentences: { level: 1, progress: 0, toAdvance: 5, max: 5 },
      gender: { level: 1, progress: 0, toAdvance: 15, max: 5 },
      syllables: { level: 1, progress: 0, toAdvance: 15, max: 5 },
    });
    expect((await call('GET', '/api/children/999/levels')).statusCode).toBe(404);

    const post = (body: object) => call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', level: 1, ...body });
    for (let i = 1; i <= 4; i++) {
      const res = await post({ correct: true });
      expect(res.statusCode).toBe(201);
      expect(res.json().level).toEqual({ level: 1, progress: i, toAdvance: 5, max: 5, leveledUp: false });
    }
    const fifth = await post({ correct: true });
    expect(fifth.json().level).toEqual({ level: 2, progress: 0, toAdvance: 5, max: 5, leveledUp: true });

    // attempt at the old level no longer counts
    expect((await post({ correct: true })).json().level).toEqual({ level: 2, progress: 0, toAdvance: 5, max: 5, leveledUp: false });
    // wrong attempt at the current level does not count
    expect((await post({ correct: false, level: 2 })).json().level).toEqual({ level: 2, progress: 0, toAdvance: 5, max: 5, leveledUp: false });
    // attempt without a level is untouched by level logic
    const plain = await call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', correct: true });
    expect(plain.statusCode).toBe(201);
    expect(plain.json()).not.toHaveProperty('level');

    expect((await call('GET', `/api/children/${id}/levels`)).json()).toEqual({
      sentences: { level: 2, progress: 0, toAdvance: 5, max: 5 },
      gender: { level: 1, progress: 0, toAdvance: 15, max: 5 },
      syllables: { level: 1, progress: 0, toAdvance: 15, max: 5 },
    });

    const p = (await call('GET', `/api/children/${id}/progress`)).json();
    expect(p.levels.sentences.level).toBe(2);
    expect(p.byLevel).toEqual([
      { activity: 'sentences', level: 1, attempts: 6, correct: 6 },
      { activity: 'sentences', level: 2, attempts: 1, correct: 0 },
    ]);
  });

  it('levels up gender after 15 correct attempts', async () => {
    const id = await family();
    const post = (body: object) =>
      call('POST', '/api/attempts', { childId: id, activity: 'gender', item: 'o gato', level: 1, ...body });

    for (let i = 1; i <= 14; i++) {
      const res = await post({ correct: true });
      expect(res.statusCode).toBe(201);
      expect(res.json().level).toEqual({ level: 1, progress: i, toAdvance: 15, max: 5, leveledUp: false });
    }
    const fifteenth = await post({ correct: true });
    expect(fifteenth.statusCode).toBe(201);
    expect(fifteenth.json().level).toEqual({ level: 2, progress: 0, toAdvance: 15, max: 5, leveledUp: true });

    expect((await call('GET', `/api/children/${id}/levels`)).json().gender).toEqual({
      level: 2,
      progress: 0,
      toAdvance: 15,
      max: 5,
    });
  });

  it('leaves gender level state untouched for attempts without a level', async () => {
    const id = await family();
    for (let i = 0; i < 3; i++) {
      const res = await call('POST', '/api/attempts', { childId: id, activity: 'gender', item: 'o gato', correct: true });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toEqual({ id: expect.any(Number) });
      expect(Object.keys(res.json())).toEqual(['id']);
    }
    expect((await call('GET', `/api/children/${id}/levels`)).json().gender).toEqual({
      level: 1,
      progress: 0,
      toAdvance: 15,
      max: 5,
    });
  });

  it('keeps sentences and gender levels independent', async () => {
    const id = await family();
    for (let i = 0; i < 15; i++) {
      await call('POST', '/api/attempts', { childId: id, activity: 'gender', item: 'o gato', level: 1, correct: true });
    }
    const levels = (await call('GET', `/api/children/${id}/levels`)).json();
    expect(levels.gender).toEqual({ level: 2, progress: 0, toAdvance: 15, max: 5 });
    expect(levels.sentences).toEqual({ level: 1, progress: 0, toAdvance: 5, max: 5 });

    for (let i = 0; i < 5; i++) {
      await call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', level: 1, correct: true });
    }
    const after = (await call('GET', `/api/children/${id}/levels`)).json();
    expect(after.sentences).toEqual({ level: 2, progress: 0, toAdvance: 5, max: 5 });
    expect(after.gender).toEqual({ level: 2, progress: 0, toAdvance: 15, max: 5 });
  });

  it('caps progress at the max level', async () => {
    const id = await family();
    await call('PUT', `/api/children/${id}/levels/sentences`, { level: 5 });
    for (let i = 1; i <= 5; i++) {
      const res = await call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', level: 5, correct: true });
      expect(res.json().level).toEqual({ level: 5, progress: i, toAdvance: 5, max: 5, leveledUp: false });
    }
    for (let i = 0; i < 2; i++) {
      const res = await call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', level: 5, correct: true });
      expect(res.json().level).toEqual({ level: 5, progress: 5, toAdvance: 5, max: 5, leveledUp: false });
    }
  });
});

describe('levels admin', () => {
  it('requires parent, validates activity and level', async () => {
    const id = await family();
    await call('POST', '/api/parent/lock');
    expect((await call('PUT', `/api/children/${id}/levels/sentences`, { level: 2 })).statusCode).toBe(403);

    await call('POST', '/api/parent/verify', { pin: '1234' });
    expect((await call('PUT', `/api/children/${id}/levels/letters`, { level: 2 })).json()).toEqual({ error: 'invalid_activity' });
    expect((await call('PUT', `/api/children/${id}/levels/sentences`, { level: 0 })).json()).toEqual({ error: 'invalid_level' });
    expect((await call('PUT', `/api/children/${id}/levels/sentences`, { level: 6 })).json()).toEqual({ error: 'invalid_level' });
    expect((await call('PUT', '/api/children/999/levels/sentences', { level: 2 })).statusCode).toBe(404);

    const put = await call('PUT', `/api/children/${id}/levels/sentences`, { level: 3 });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toEqual({ level: 3, progress: 0, toAdvance: 5, max: 5 });
    expect((await call('GET', `/api/children/${id}/levels`)).json().sentences).toEqual({
      level: 3,
      progress: 0,
      toAdvance: 5,
      max: 5,
    });
  });

  it('sets a gender level for a parent-unlocked session', async () => {
    const id = await family();
    await call('POST', '/api/parent/lock');
    expect((await call('PUT', `/api/children/${id}/levels/gender`, { level: 3 })).statusCode).toBe(403);

    await call('POST', '/api/parent/verify', { pin: '1234' });
    expect((await call('PUT', `/api/children/${id}/levels/gender`, { level: 6 })).json()).toEqual({ error: 'invalid_level' });

    const put = await call('PUT', `/api/children/${id}/levels/gender`, { level: 3 });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toEqual({ level: 3, progress: 0, toAdvance: 15, max: 5 });
    expect((await call('GET', `/api/children/${id}/levels`)).json().gender).toEqual({
      level: 3,
      progress: 0,
      toAdvance: 15,
      max: 5,
    });
  });

  it('resets progress when setting a level and cascades on child delete', async () => {
    const id = await family();
    await call('POST', '/api/attempts', { childId: id, activity: 'sentences', item: 'O gato', level: 1, correct: true });
    expect((await call('GET', `/api/children/${id}/levels`)).json().sentences.progress).toBe(1);
    expect((await call('PUT', `/api/children/${id}/levels/sentences`, { level: 2 })).json().progress).toBe(0);

    expect((await call('DELETE', `/api/children/${id}`)).statusCode).toBe(200);
    expect((await call('GET', `/api/children/${id}/levels`)).statusCode).toBe(404);
  });
});

describe('syllable levels', () => {
  it('15 first-try correct syllable answers at level 1 unlock level 2', async () => {
    const id = await family();
    let last;
    for (let i = 1; i <= 15; i++) {
      last = (await call('POST', '/api/attempts', { childId: id, activity: 'syllables', item: 'BA', correct: true, level: 1 })).json();
      if (i === 14) expect(last.level).toMatchObject({ level: 1, progress: 14 });
    }
    expect(last.level).toEqual({ level: 2, progress: 0, toAdvance: 15, max: 5, leveledUp: true });
    const levels = (await call('GET', `/api/children/${id}/levels`)).json();
    expect(levels.syllables.level).toBe(2);
    expect(levels.gender.level).toBe(1);
  });
});
