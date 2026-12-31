/**
 * Turns a spoken/typed money command into an action, e.g.
 *   "Sofia made her bed"               → add the "Make bed" list item to Sofia
 *   "Luiza minus 3 dollars ice cream"  → deduct $3.00 from Luiza, note "Ice cream"
 *   "Sofia and Luiza read a book"      → add "Read a book" to both
 *   "how much does Sofia have"         → balance
 *   "undo"                             → undo this phone's last command
 * Pure (no DB) so it can be unit-tested; app.ts applies the result.
 */

export interface VoiceChild {
  id: number;
  name: string;
}
export interface VoiceItem {
  name: string;
  amountCents: number;
}

export type VoiceCommand =
  | { kind: 'undo' }
  | { kind: 'balance'; childIds: number[] }
  | { kind: 'add'; childIds: number[]; amountCents: number; note: string }
  | { kind: 'error'; speech: string };

/** Lowercase, strip accents, keep letters/digits/$/. and single spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9$.\s]/g, ' ')
    .replace(/(\D)\.|\.(\D)|\.$/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
};

const NEGATIVE = new Set(['minus', 'subtract', 'deduct', 'remove', 'spent', 'spend', 'spends', 'lost', 'lose', 'loses', 'cost', 'costs', 'owes', 'take', 'took', 'charge']);
const FILLER = new Set([
  'add', 'added', 'plus', 'give', 'gave', 'gives', 'earned', 'earns', 'earn', 'got', 'gets', 'for', 'to', 'from',
  'and', 'the', 'a', 'an', 'her', 'his', 'their', 'my', 'of', 'dollar', 'dollars', 'buck', 'bucks', 'cent', 'cents',
  'away', 'off', 'both', 'girls', 'everyone', 'all', 'please', 'record', 'log', 'on', 'with', 'did', 'has', 'have',
  'made', 'make', 'makes', 'is', 'was', 'some', 'money', 'paid', 'pay', 'pays', 'today',
]);
const IRREGULAR: Record<string, string> = { made: 'make', did: 'do', took: 'take', ate: 'eat', went: 'go', bought: 'buy', swept: 'sweep', fed: 'feed' };

/** Very small stemmer so "cleaned"/"cleans"/"cleaning" all match "clean". */
function stem(w: string): string {
  if (IRREGULAR[w]) return IRREGULAR[w];
  for (const suf of ['ing', 'ed', 'es', 's']) {
    if (w.length > suf.length + 2 && w.endsWith(suf)) return w.slice(0, -suf.length);
  }
  return w;
}
const ITEM_STOP = new Set(['a', 'an', 'the', 'her', 'his', 'my', 'of', 'to', 'and', 'for', 'with', 'on']);

/** Share of an item's meaningful words found in the command (0..1). */
function itemScore(itemName: string, words: string[]): number {
  const itemWords = normalize(itemName).split(' ').filter((w) => w && !ITEM_STOP.has(w));
  if (!itemWords.length) return 0;
  const stems = new Set(words.map(stem));
  const hit = itemWords.filter((w) => stems.has(stem(w)) || words.includes(w)).length;
  return hit / itemWords.length;
}

/** Explicit amount in cents ($3, 3.50, 3 dollars, 50 cents, "three dollars"), or null. */
function findAmount(words: string[]): { cents: number; used: Set<number> } | null {
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = words[i + 1];
    const m = /^\$?(\d+(?:\.\d{1,2})?)$/.exec(w);
    if (m) {
      const value = Number(m[1]);
      if (next === 'cents' || next === 'cent') return { cents: Math.round(value), used: new Set([i, i + 1]) };
      const used = new Set([i]);
      if (['dollar', 'dollars', 'buck', 'bucks'].includes(next ?? '')) used.add(i + 1);
      return { cents: Math.round(value * 100), used };
    }
    if (w in NUMBER_WORDS && ['dollar', 'dollars', 'buck', 'bucks', 'cents', 'cent'].includes(next ?? '')) {
      const v = NUMBER_WORDS[w];
      return { cents: next!.startsWith('cent') ? v : v * 100, used: new Set([i, i + 1]) };
    }
  }
  return null;
}

/** Edit distance, for names dictated with English spelling ("Louisa" for Luiza, "Sophia" for Sofia). */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Common English respellings, so the distance check also catches "ph"/"f", "s"/"z", "ou"/"u". */
const phonetic = (w: string) => w.replace(/ph/g, 'f').replace(/z/g, 's').replace(/ou/g, 'u').replace(/y/g, 'i').replace(/(.)\1/g, '$1');

/** True when a heard word is (close to) the child's name. */
function soundsLike(word: string, name: string): boolean {
  if (word === name) return true;
  if (word.length < 3) return false;
  if (phonetic(word) === phonetic(name)) return true; // Anna → Ana, Sophia → Sofia
  // Dictation adds an ending to short names: Zoey/Zoeh → Zoe (but "and" never becomes "Ana").
  const trimmed = word.replace(/(y|h)$/, '');
  if (trimmed !== word && phonetic(trimmed) === phonetic(name)) return true;
  if (name.length < 4) return false;
  // Tolerance is measured after respelling ("sophia" → "sofia"): 1 change for short names, 2 for long ones,
  // so "Zoey" (→ "soei") is never mistaken for Sophia.
  const target = phonetic(name);
  return editDistance(phonetic(word), target) <= (target.length >= 7 ? 2 : 1);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function interpret(text: string, children: VoiceChild[], items: VoiceItem[]): VoiceCommand {
  const norm = normalize(text);
  if (!norm) return { kind: 'error', speech: "I didn't hear anything. Try: Sofia made her bed." };
  const words = norm.split(' ');

  if (/\b(undo|desfazer|cancel that|take that back)\b/.test(norm)) return { kind: 'undo' };

  const heardNames = new Set<string>();
  const named = children.filter((c) => {
    const parts = normalize(c.name).split(' ').filter(Boolean);
    if (!parts.length) return false;
    // Whole name heard exactly, or its first name heard with a likely English respelling.
    if (new RegExp(`\\b${parts.join(' ').replace(/[.$]/g, '\\$&')}\\b`).test(norm)) {
      parts.forEach((p) => heardNames.add(p));
      return true;
    }
    const hit = words.find((w) => soundsLike(w, parts[0]));
    if (hit) heardNames.add(hit);
    return !!hit;
  });
  const everyone = /\b(both|everyone|all the girls|the girls|all of them|each)\b/.test(norm);
  const childIds = (everyone || (!named.length && children.length === 1) ? children : named).map((c) => c.id);

  if (/\b(how much|balance|balances|quanto)\b/.test(norm)) {
    return { kind: 'balance', childIds: childIds.length ? childIds : children.map((c) => c.id) };
  }
  if (!childIds.length) {
    const names = children.map((c) => c.name).join(' or ');
    return { kind: 'error', speech: names ? `Which girl? Say ${names}.` : 'There are no children set up yet.' };
  }

  const childWords = heardNames;
  const negative = words.some((w) => NEGATIVE.has(w));
  const amount = findAmount(words);

  // Best list item by word overlap; must be a clear winner with at least half its words heard.
  const scored = items.map((item) => ({ item, score: itemScore(item.name, words) })).sort((a, b) => b.score - a.score);
  const best = scored[0];
  const item = best && best.score >= 0.5 && !(scored[1] && scored[1].score === best.score) ? best.item : null;

  if (!amount && !item) {
    return {
      kind: 'error',
      speech: "I didn't catch an amount or a money-list item. Try: Sofia made her bed, or Luiza minus 3 dollars ice cream.",
    };
  }

  const itemSign = item && item.amountCents < 0 ? -1 : 1;
  const sign = negative ? -1 : itemSign;
  const cents = amount ? amount.cents : Math.abs(item!.amountCents);
  if (cents <= 0 || cents > 100_000_00) return { kind: 'error', speech: "That amount doesn't look right." };

  let note: string;
  if (item) note = item.name;
  else {
    const leftover = words.filter((w, i) => !amount!.used.has(i) && !childWords.has(w) && !FILLER.has(w) && !NEGATIVE.has(w));
    note = leftover.length ? capitalize(leftover.join(' ')) : 'Voice entry';
  }
  return { kind: 'add', childIds, amountCents: sign * cents, note: note.slice(0, 200) };
}
