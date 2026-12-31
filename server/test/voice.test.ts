import { describe, expect, it } from 'vitest';
import { interpret, normalize } from '../src/voice.js';

const kids = [
  { id: 1, name: 'Sofia' },
  { id: 2, name: 'Luiza' },
];
const items = [
  { name: 'Make bed', amountCents: 100 },
  { name: 'Read a book', amountCents: 250 },
  { name: 'Ice cream', amountCents: -300 },
  { name: 'Clean room', amountCents: 200 },
  { name: 'Feed the dog', amountCents: 150 },
];
const run = (t: string) => interpret(t, kids, items);

describe('normalize', () => {
  it('lowercases, strips accents and punctuation, keeps decimals', () => {
    expect(normalize('Sofía made her bed!')).toBe('sofia made her bed');
    expect(normalize('Luiza, minus $3.50.')).toBe('luiza minus $3.50');
  });
});

describe('interpret: list items', () => {
  it('matches items from natural phrasing', () => {
    expect(run('Sofia made her bed')).toEqual({ kind: 'add', childIds: [1], amountCents: 100, note: 'Make bed' });
    expect(run('Luiza read a book')).toEqual({ kind: 'add', childIds: [2], amountCents: 250, note: 'Read a book' });
    expect(run('Sofia cleaned her room')).toEqual({ kind: 'add', childIds: [1], amountCents: 200, note: 'Clean room' });
    expect(run('luiza fed the dog')).toEqual({ kind: 'add', childIds: [2], amountCents: 150, note: 'Feed the dog' });
  });
  it('uses the item sign for costs', () => {
    expect(run('Luiza ice cream')).toEqual({ kind: 'add', childIds: [2], amountCents: -300, note: 'Ice cream' });
  });
  it('explicit amount overrides the item amount', () => {
    expect(run('Sofia 5 dollars clean room')).toEqual({ kind: 'add', childIds: [1], amountCents: 500, note: 'Clean room' });
    expect(run('Luiza $2 ice cream')).toEqual({ kind: 'add', childIds: [2], amountCents: -200, note: 'Ice cream' });
  });
  it('applies to both girls', () => {
    expect(run('Sofia and Luiza read a book')).toMatchObject({ childIds: [1, 2], amountCents: 250 });
    expect(run('both girls made their beds')).toMatchObject({ childIds: [1, 2], amountCents: 100, note: 'Make bed' });
  });
});

describe('interpret: free amounts', () => {
  it('adds and deducts with a note from the leftover words', () => {
    expect(run('Luiza minus 3 dollars toy store')).toEqual({ kind: 'add', childIds: [2], amountCents: -300, note: 'Toy store' });
    expect(run('add $20 to Sofia birthday from grandma')).toEqual({
      kind: 'add',
      childIds: [1],
      amountCents: 2000,
      note: 'Birthday grandma',
    });
    expect(run('Sofia 50 cents')).toEqual({ kind: 'add', childIds: [1], amountCents: 50, note: 'Voice entry' });
    expect(run('give Luiza five dollars')).toMatchObject({ childIds: [2], amountCents: 500 });
    expect(run('Sofia spent $2.50 on candy')).toEqual({ kind: 'add', childIds: [1], amountCents: -250, note: 'Candy' });
  });
});

describe('interpret: other commands and errors', () => {
  it('balance and undo', () => {
    expect(run('how much does Sofia have')).toEqual({ kind: 'balance', childIds: [1] });
    expect(run('balance')).toEqual({ kind: 'balance', childIds: [1, 2] });
    expect(run('undo')).toEqual({ kind: 'undo' });
  });
  it('asks for the missing piece', () => {
    expect(run('made her bed')).toMatchObject({ kind: 'error', speech: expect.stringContaining('Which girl') });
    expect(run('Sofia did something nice')).toMatchObject({ kind: 'error', speech: expect.stringContaining('amount') });
    expect(run('')).toMatchObject({ kind: 'error' });
  });
  it('does not guess between equally good items', () => {
    const r = interpret('Sofia room', kids, [
      { name: 'Clean room', amountCents: 100 },
      { name: 'Tidy room', amountCents: 200 },
    ]);
    expect(r.kind).toBe('error');
  });
  it('one child family needs no name', () => {
    expect(interpret('made bed', [{ id: 7, name: 'Ana' }], items)).toMatchObject({ childIds: [7], amountCents: 100 });
  });
});

describe('interpret: dictated name spellings', () => {
  const family = [
    { id: 1, name: 'Sophia' },
    { id: 2, name: 'Luiza' },
  ];
  it('matches English respellings of the names', () => {
    for (const [said, id] of [['Sofia made her bed', 1], ['Louisa made her bed', 2], ['Luisa made her bed', 2], ['Lisa made her bed', 2], ['sophia made her bed', 1]] as const) {
      expect(interpret(said, family, items)).toMatchObject({ kind: 'add', childIds: [id] });
    }
  });
  it('does not match unrelated words', () => {
    const two = [
      { id: 9, name: 'Bruna' },
      { id: 3, name: 'Ana' },
    ];
    expect(interpret('Sofa made her bed', two, items)).toMatchObject({ kind: 'error' });
    expect(interpret('Louise made her bed', two, items)).toMatchObject({ kind: 'error' });
    expect(interpret('Anna made her bed', two, items)).toMatchObject({ kind: 'add', childIds: [3] });
  });
});

describe('interpret: the real family (Sophia and Zoe)', () => {
  const real = [
    { id: 1, name: 'Sophia' },
    { id: 2, name: 'Zoe' },
  ];
  it('matches dictated spellings', () => {
    for (const [said, id] of [['Sofia made her bed', 1], ['Sophia made her bed', 1], ['Zoe made her bed', 2], ['Zoey made her bed', 2], ['Zoë made her bed', 2]] as const) {
      expect(interpret(said, real, items)).toMatchObject({ kind: 'add', childIds: [id] });
    }
    expect(interpret('Sophia and Zoey read a book', real, items)).toMatchObject({ childIds: [1, 2] });
  });
  it('"and" does not match a short name', () => {
    expect(interpret('Sophia and dad made bed', [{ id: 1, name: 'Sophia' }, { id: 5, name: 'Ana' }], items)).toMatchObject({ childIds: [1] });
  });
});
