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

async function family() {
  await call('POST', '/api/auth/setup', { password: 'correct horse', pin: '1234' });
  await call('POST', '/api/parent/verify', { pin: '1234' });
  const a = (await call('POST', '/api/children', { name: 'Ana', avatar: '🦊' })).json().id as number;
  const b = (await call('POST', '/api/children', { name: 'Bia', avatar: '🦄' })).json().id as number;
  return { a, b };
}

beforeEach(async () => {
  cookie = '';
  app = await buildApp({ dbPath: ':memory:', webDist: '/nonexistent' });
});
afterEach(async () => app.close());

describe('money', () => {
  it('adds and deducts with notes, keeps per-child balances, lists newest first', async () => {
    const { a, b } = await family();
    const add = (id: number, amountCents: number, note: string) => call('POST', `/api/children/${id}/money`, { amountCents, note });

    const r1 = await add(a, 1250, '  Chores  ');
    expect(r1.statusCode).toBe(201);
    expect(r1.json()).toMatchObject({ transaction: { amountCents: 1250, note: 'Chores' }, balanceCents: 1250 });
    expect((await add(a, -300, 'Ice cream')).json().balanceCents).toBe(950);
    await add(b, 500, 'Birthday');

    const kids = (await call('GET', '/api/children')).json();
    expect(kids.map((k: { name: string; balanceCents: number }) => [k.name, k.balanceCents])).toEqual([
      ['Ana', 950],
      ['Bia', 500],
    ]);

    const money = (await call('GET', `/api/children/${a}/money`)).json();
    expect(money.balanceCents).toBe(950);
    expect(money.transactions.map((t: { note: string }) => t.note)).toEqual(['Ice cream', 'Chores']);
  });

  it('allows a negative balance (parent decision)', async () => {
    const { a } = await family();
    expect((await call('POST', `/api/children/${a}/money`, { amountCents: -200, note: 'Advance' })).json().balanceCents).toBe(-200);
  });

  it('validates amount and note', async () => {
    const { a } = await family();
    const post = (body: object) => call('POST', `/api/children/${a}/money`, body);
    expect((await post({ amountCents: 0, note: 'x' })).statusCode).toBe(400);
    expect((await post({ amountCents: 1.5, note: 'x' })).statusCode).toBe(400);
    expect((await post({ amountCents: 100, note: '   ' })).statusCode).toBe(400);
    expect((await post({ amountCents: 100 })).statusCode).toBe(400);
    expect((await post({ amountCents: 10_000_001, note: 'typo' })).statusCode).toBe(400);
    expect((await call('POST', '/api/children/999/money', { amountCents: 100, note: 'x' })).statusCode).toBe(404);
  });

  it('only parents can change money; anyone logged in can view', async () => {
    const { a } = await family();
    await call('POST', '/api/parent/lock');
    expect((await call('POST', `/api/children/${a}/money`, { amountCents: 100, note: 'x' })).statusCode).toBe(403);
    expect((await call('GET', `/api/children/${a}/money`)).statusCode).toBe(200);
    cookie = '';
    expect((await call('GET', `/api/children/${a}/money`)).statusCode).toBe(401);
  });

  it('deletes an entry only through its own child', async () => {
    const { a, b } = await family();
    const tx = (await call('POST', `/api/children/${a}/money`, { amountCents: 700, note: 'Allowance' })).json().transaction;
    expect((await call('DELETE', `/api/children/${b}/money/${tx.id}`)).statusCode).toBe(404);
    const del = await call('DELETE', `/api/children/${a}/money/${tx.id}`);
    expect(del.json()).toEqual({ ok: true, balanceCents: 0 });
    expect((await call('DELETE', `/api/children/${a}/money/${tx.id}`)).statusCode).toBe(404);
    // ids are never reused after a delete
    const next = (await call('POST', `/api/children/${a}/money`, { amountCents: 100, note: 'Next' })).json().transaction;
    expect(next.id).toBeGreaterThan(tx.id);
  });

  it('deleting a child removes its money history', async () => {
    const { a } = await family();
    await call('POST', `/api/children/${a}/money`, { amountCents: 100, note: 'x' });
    await call('DELETE', `/api/children/${a}`);
    expect((await call('GET', `/api/children/${a}/money`)).statusCode).toBe(404);
  });
});

describe('money list', () => {
  it('parents manage a list of things that pay or cost; everyone logged in can read it', async () => {
    await family();
    const add = (name: string, amountCents: number) => call('POST', '/api/money-items', { name, amountCents });
    const bed = (await add(' Make bed ', 100)).json();
    expect(bed).toMatchObject({ name: 'Make bed', amountCents: 100, sortOrder: 1 });
    const ice = (await add('Ice cream', -300)).json();
    expect(ice.sortOrder).toBe(2);
    expect((await add('', 100)).statusCode).toBe(400);
    expect((await add('Zero', 0)).statusCode).toBe(400);

    const list = (await call('GET', '/api/money-items')).json();
    expect(list.map((i: { name: string }) => i.name)).toEqual(['Make bed', 'Ice cream']);

    const edited = await app.inject({ method: 'PATCH', url: `/api/money-items/${bed.id}`, payload: { amountCents: 150 }, headers: { cookie } });
    expect(edited.json()).toMatchObject({ name: 'Make bed', amountCents: 150 });

    const reordered = await app.inject({ method: 'PUT', url: '/api/money-items/order', payload: { ids: [ice.id, bed.id] }, headers: { cookie } });
    expect(reordered.json().map((i: { name: string }) => i.name)).toEqual(['Ice cream', 'Make bed']);
    const bad = await app.inject({ method: 'PUT', url: '/api/money-items/order', payload: { ids: [ice.id] }, headers: { cookie } });
    expect(bad.statusCode).toBe(400);

    expect((await call('DELETE', `/api/money-items/${ice.id}`)).statusCode).toBe(200);
    expect((await call('DELETE', `/api/money-items/${ice.id}`)).statusCode).toBe(404);
  });

  it('changing the list requires the parent PIN', async () => {
    await family();
    const item = (await call('POST', '/api/money-items', { name: 'Dishes', amountCents: 200 })).json();
    await call('POST', '/api/parent/lock');
    expect((await call('POST', '/api/money-items', { name: 'X', amountCents: 1 })).statusCode).toBe(403);
    expect((await call('DELETE', `/api/money-items/${item.id}`)).statusCode).toBe(403);
    expect((await call('GET', '/api/money-items')).statusCode).toBe(200);
  });

  it('history keeps its own copy when an item is renamed or deleted', async () => {
    const { a } = await family();
    const item = (await call('POST', '/api/money-items', { name: 'Dishes', amountCents: 200 })).json();
    await call('POST', `/api/children/${a}/money`, { amountCents: item.amountCents, note: item.name });
    await app.inject({ method: 'PATCH', url: `/api/money-items/${item.id}`, payload: { name: 'Wash dishes', amountCents: 500 }, headers: { cookie } });
    await call('DELETE', `/api/money-items/${item.id}`);
    const money = (await call('GET', `/api/children/${a}/money`)).json();
    expect(money.transactions[0]).toMatchObject({ note: 'Dishes', amountCents: 200 });
    expect(money.balanceCents).toBe(200);
  });
});

describe('backdated money', () => {
  it('stores the chosen date and sorts history by it', async () => {
    const { a } = await family();
    const post = (body: object) => call('POST', `/api/children/${a}/money`, body);
    await post({ amountCents: 100, note: 'Today' });
    const old = await post({ amountCents: 200, note: 'Last week', occurredAt: '2026-01-05T19:00:00.000Z' });
    expect(old.statusCode).toBe(201);
    expect(old.json().transaction.createdAt).toBe('2026-01-05T19:00:00.000Z');
    const money = (await call('GET', `/api/children/${a}/money`)).json();
    expect(money.transactions.map((t: { note: string }) => t.note)).toEqual(['Today', 'Last week']);
    expect(money.balanceCents).toBe(300);
  });

  it('rejects bad or future dates', async () => {
    const { a } = await family();
    const post = (occurredAt: string) => call('POST', `/api/children/${a}/money`, { amountCents: 100, note: 'x', occurredAt });
    expect((await post('yesterday')).statusCode).toBe(400);
    expect((await post('2026-13-45T12:00:00Z')).statusCode).toBe(400);
    expect((await post(new Date(Date.now() + 5 * 864e5).toISOString())).statusCode).toBe(400);
    expect((await post('1999-12-31T12:00:00Z')).statusCode).toBe(400);
  });
});
