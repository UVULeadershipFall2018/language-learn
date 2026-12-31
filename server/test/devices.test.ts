import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;
let cookie = '';

async function call(method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) {
  const res = await app.inject({ method, url, payload, headers: cookie ? { cookie } : {} });
  const set = res.headers['set-cookie'];
  if (set) cookie = (Array.isArray(set) ? set[0] : set).split(';')[0];
  return res;
}
const voice = (key: string, text: string) =>
  app.inject({ method: 'POST', url: '/api/voice', payload: { text }, headers: { authorization: `Bearer ${key}` } });

async function family() {
  await call('POST', '/api/auth/setup', { password: 'correct horse', pin: '1234' });
  await call('POST', '/api/parent/verify', { pin: '1234' });
  const sofia = (await call('POST', '/api/children', { name: 'Sofia', avatar: '🦊' })).json().id as number;
  const luiza = (await call('POST', '/api/children', { name: 'Luiza', avatar: '🦄' })).json().id as number;
  await call('POST', '/api/money-items', { name: 'Make bed', amountCents: 100 });
  await call('POST', '/api/money-items', { name: 'Ice cream', amountCents: -300 });
  const device = (await call('POST', '/api/devices', { name: "TJ's Android" })).json();
  return { sofia, luiza, device };
}

beforeEach(async () => {
  cookie = '';
  app = await buildApp({ dbPath: ':memory:', webDist: '/nonexistent' });
});
afterEach(async () => app.close());

describe('device keys', () => {
  it('are created by a parent, shown once, listed without the key, and revocable', async () => {
    const { device } = await family();
    expect(device.key).toMatch(/^ll_[A-Za-z0-9_-]{32}$/);
    const list = (await call('GET', '/api/devices')).json();
    expect(list).toEqual([{ id: device.id, name: "TJ's Android", createdAt: expect.any(String), lastUsedAt: null }]);
    expect(JSON.stringify(list)).not.toContain(device.key);

    expect((await voice(device.key, 'balance')).statusCode).toBe(200);
    expect((await call('GET', '/api/devices')).json()[0].lastUsedAt).not.toBeNull();

    expect((await call('DELETE', `/api/devices/${device.id}`)).statusCode).toBe(200);
    expect((await voice(device.key, 'balance')).statusCode).toBe(401);
  });

  it('managing keys needs the parent PIN', async () => {
    await family();
    await call('POST', '/api/parent/lock');
    expect((await call('GET', '/api/devices')).statusCode).toBe(403);
    expect((await call('POST', '/api/devices', { name: 'x' })).statusCode).toBe(403);
  });

  it('rejects missing or wrong keys', async () => {
    await family();
    expect((await app.inject({ method: 'POST', url: '/api/voice', payload: { text: 'balance' } })).statusCode).toBe(401);
    expect((await voice('ll_not_a_real_key_0000000000', 'balance')).statusCode).toBe(401);
  });

  it('a device key cannot use the normal parent API', async () => {
    const { device, sofia } = await family();
    const res = await app.inject({
      method: 'POST',
      url: `/api/children/${sofia}/money`,
      payload: { amountCents: 100, note: 'x' },
      headers: { authorization: `Bearer ${device.key}` },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('/api/voice', () => {
  it('adds a list item, answers balances, handles both girls and undo', async () => {
    const { device, sofia, luiza } = await family();
    const r1 = (await voice(device.key, 'Sofia made her bed')).json();
    expect(r1).toEqual({ ok: true, speech: 'Added $1.00 for Make bed to Sofia. Sofia has $1.00.' });

    const r2 = (await voice(device.key, 'Luiza ice cream')).json();
    expect(r2.speech).toBe('Took $3.00 for Ice cream from Luiza. Luiza has -$3.00.');

    const both = (await voice(device.key, 'both girls made their beds')).json();
    expect(both.speech).toContain('Sofia has $2.00');
    expect(both.speech).toContain('Luiza has -$2.00');

    expect((await voice(device.key, 'how much does Sofia have')).json().speech).toBe('Sofia has $2.00.');

    const undo = (await voice(device.key, 'undo')).json();
    expect(undo.ok).toBe(true);
    expect(undo.speech).toContain('Undone');
    const kids = (await call('GET', '/api/children')).json();
    expect(kids.map((k: { id: number; balanceCents: number }) => [k.id, k.balanceCents])).toEqual([
      [sofia, 100],
      [luiza, -300],
    ]);

    // entries appear in the normal history with the spoken note
    const money = (await call('GET', `/api/children/${sofia}/money`)).json();
    expect(money.transactions[0]).toMatchObject({ note: 'Make bed', amountCents: 100 });
  });

  it('undo only touches this phone and only within 10 minutes', async () => {
    const { device } = await family();
    const other = (await call('POST', '/api/devices', { name: 'Wife iPhone' })).json();
    await voice(device.key, 'Sofia made her bed');
    expect((await voice(other.key, 'undo')).json()).toMatchObject({ ok: false });
    expect((await voice(device.key, 'undo')).json()).toMatchObject({ ok: true });
    expect((await voice(device.key, 'undo')).json()).toMatchObject({ ok: false });
  });

  it('explains what it did not understand', async () => {
    const { device } = await family();
    const r = (await voice(device.key, 'made her bed')).json();
    expect(r).toMatchObject({ ok: false, speech: expect.stringContaining('Which girl') });
  });
});

describe('/api/voice form posts', () => {
  it('accepts application/x-www-form-urlencoded text', async () => {
    const { device } = await family();
    const res = await app.inject({
      method: 'POST',
      url: '/api/voice',
      payload: 'text=Sofia+made+her+bed',
      headers: { authorization: `Bearer ${device.key}`, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(res.json()).toMatchObject({ ok: true, speech: expect.stringContaining('Make bed to Sofia') });
  });
});

describe('form posts are limited to /api/voice', () => {
  it('other routes reject form-encoded bodies', async () => {
    const { sofia } = await family();
    const res = await app.inject({
      method: 'POST',
      url: `/api/children/${sofia}/money`,
      payload: 'amountCents=100&note=x',
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(res.statusCode).toBe(415);
  });
});

describe('/api/voice rate limit', () => {
  it('allows 30 commands a minute, then 429', async () => {
    const { device } = await family();
    const codes: number[] = [];
    for (let i = 0; i < 31; i++) codes.push((await voice(device.key, 'balance')).statusCode);
    expect(codes.slice(0, 30).every((c) => c === 200)).toBe(true);
    expect(codes[30]).toBe(429);
  });
});
