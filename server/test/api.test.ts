import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;
let cookie = '';

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object, useCookie = true) {
  const res = await app.inject({ method, url, payload, headers: useCookie && cookie ? { cookie } : {} });
  const set = res.headers['set-cookie'];
  if (set) {
    const first = Array.isArray(set) ? set[0] : set;
    cookie = first.split(';')[0];
  }
  return res;
}

const setup = () => call('POST', '/api/auth/setup', { password: 'correct horse', pin: '1234' });

beforeEach(async () => {
  cookie = '';
  app = await buildApp({ dbPath: ':memory:', webDist: '/nonexistent' });
});
afterEach(async () => app.close());

describe('auth', () => {
  it('health', async () => {
    const res = await call('GET', '/api/health');
    expect(res.json()).toEqual({ ok: true });
  });

  it('reports setup state and logs in on setup', async () => {
    expect((await call('GET', '/api/auth/status')).json()).toEqual({
      setupRequired: true,
      loggedIn: false,
      parentUnlocked: false,
      tts: false,
      voice: 'device',
      voices: [],
    });
    expect((await setup()).statusCode).toBe(200);
    expect((await call('GET', '/api/auth/status')).json()).toMatchObject({ setupRequired: false, loggedIn: true });
  });

  it('rejects second setup and invalid inputs', async () => {
    expect((await call('POST', '/api/auth/setup', { password: 'short', pin: '1234' })).statusCode).toBe(400);
    expect((await call('POST', '/api/auth/setup', { password: 'longenough', pin: '12a4' })).statusCode).toBe(400);
    await setup();
    expect((await setup()).statusCode).toBe(409);
  });

  it('login wrong / right, logout invalidates', async () => {
    await setup();
    cookie = '';
    expect((await call('POST', '/api/auth/login', { password: 'nope' })).statusCode).toBe(401);
    expect((await call('GET', '/api/children')).statusCode).toBe(401);
    expect((await call('POST', '/api/auth/login', { password: 'correct horse' })).statusCode).toBe(200);
    expect((await call('GET', '/api/children')).statusCode).toBe(200);
    const old = cookie;
    await call('POST', '/api/auth/logout');
    cookie = old;
    expect((await call('GET', '/api/children')).statusCode).toBe(401);
  });
});

describe('children and progress', () => {
  it('requires parent unlock to manage children', async () => {
    await setup();
    expect((await call('POST', '/api/children', { name: 'Ana', avatar: '🦊' })).statusCode).toBe(403);
    expect((await call('POST', '/api/parent/verify', { pin: '0000' })).statusCode).toBe(401);
    expect((await call('POST', '/api/parent/verify', { pin: '1234' })).statusCode).toBe(200);
    expect((await call('GET', '/api/auth/status')).json().parentUnlocked).toBe(true);
    const res = await call('POST', '/api/children', { name: '  Ana ', avatar: '🦊' });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ name: 'Ana', avatar: '🦊' });
    const patched = await call('PATCH', `/api/children/${res.json().id}`, { avatar: '🐱' });
    expect(patched.json()).toMatchObject({ name: 'Ana', avatar: '🐱' });
    await call('POST', '/api/parent/lock');
    expect((await call('DELETE', `/api/children/${res.json().id}`)).statusCode).toBe(403);
  });

  it('records attempts and summarises progress; delete cascades', async () => {
    await setup();
    await call('POST', '/api/parent/verify', { pin: '1234' });
    const { id } = (await call('POST', '/api/children', { name: 'Bia', avatar: '🦄' })).json();

    const post = (body: object) => call('POST', '/api/attempts', { childId: id, ...body });
    expect((await post({ activity: 'syllables', item: 'BA', correct: true })).statusCode).toBe(201);
    await post({ activity: 'syllables', item: 'BA', correct: false });
    await post({ activity: 'syllables', item: 'BE', correct: true });
    await post({ activity: 'tracing', item: 'A', score: 0.8 });
    await post({ activity: 'tracing', item: 'A', score: 0.4 });
    await post({ activity: 'letters', item: 'B' });
    expect((await post({ activity: 'gender', item: 'A MOTO', correct: true })).statusCode).toBe(201);
    expect((await post({ activity: 'bogus', item: 'X' })).statusCode).toBe(400);
    expect((await post({ activity: 'tracing', item: 'A', score: 2 })).statusCode).toBe(400);
    expect((await call('POST', '/api/attempts', { childId: 999, activity: 'letters', item: 'A' })).statusCode).toBe(404);

    const p = (await call('GET', `/api/children/${id}/progress`)).json();
    expect(p.child).toEqual({ id, name: 'Bia', avatar: '🦄' });
    expect(p.totals.syllables).toEqual({ attempts: 3, correct: 2, avgScore: null });
    expect(p.totals.tracing.attempts).toBe(2);
    expect(p.totals.tracing.avgScore).toBeCloseTo(0.6);
    expect(p.totals.words).toEqual({ attempts: 0, correct: 0, avgScore: null });
    expect(p.recent).toHaveLength(7);
    expect(p.totals.gender).toEqual({ attempts: 1, correct: 1, avgScore: null });
    expect(p.totals.spelling.attempts).toBe(0);
    expect(p.items[0]).toMatchObject({ activity: 'syllables', item: 'BA', attempts: 2, correctRate: 0.5 });

    expect((await call('DELETE', `/api/children/${id}`)).statusCode).toBe(200);
    expect((await call('GET', `/api/children/${id}/progress`)).statusCode).toBe(404);
  });

  it('unknown api routes are JSON 404', async () => {
    const res = await call('GET', '/api/nope');
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'not_found' });
  });
});

describe('migrations', () => {
  it('upgrades a v1 database preserving attempts', async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const Database = (await import('better-sqlite3')).default;
    const path = join(mkdtempSync(join(tmpdir(), 'll-')), 'app.db');
    const v1 = new Database(path);
    v1.exec(`CREATE TABLE children (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, avatar TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT 'x');
      CREATE TABLE attempts (id INTEGER PRIMARY KEY, child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
        activity TEXT NOT NULL CHECK (activity IN ('letters','syllables','tracing','words')), item TEXT NOT NULL,
        correct INTEGER, score REAL, created_at TEXT NOT NULL DEFAULT 'x');
      INSERT INTO children (name, avatar) VALUES ('A', '🦊');
      INSERT INTO attempts (child_id, activity, item) VALUES (1, 'letters', 'B');
      PRAGMA user_version = 1;`);
    v1.close();
    const { openDb } = await import('../src/db.js');
    const db = openDb(path);
    expect(db.pragma('user_version', { simple: true })).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS n FROM attempts').get()).toEqual({ n: 1 });
    db.prepare("INSERT INTO attempts (child_id, activity, item) VALUES (1, 'gender', 'O GATO')").run();
    db.close();
  });
});
