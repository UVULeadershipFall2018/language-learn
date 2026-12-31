import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import formbody from '@fastify/formbody';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, type DB } from './db.js';
import { hashSecret, newDeviceKey, newSessionId, sha256, verifySecret } from './crypto.js';
import { interpret } from './voice.js';
import { DEVICE_VOICE, VOICES, buildSsml, cachedTts, findVoice, normalizeTtsText, type Synthesizer } from './tts.js';
import { LEVELED, applyResult, type LevelState } from './levels.js';

export const ACTIVITIES = ['letters', 'syllables', 'tracing', 'words', 'spelling', 'sentences', 'gender'] as const;
type Activity = (typeof ACTIVITIES)[number];

const SESSION_DAYS = 30;
const PARENT_UNLOCK_MINUTES = 15;
const COOKIE = 'sid';

export interface AppOptions {
  dbPath: string;
  webDist?: string;
  production?: boolean;
  logger?: boolean;
  /** Text-to-speech backend (Amazon Polly in production). Omit to disable /api/tts. */
  tts?: { synth: Synthesizer; cacheDir: string | null; defaultVoice?: string };
}

interface SessionRow {
  id: string;
  expires_at: string;
  parent_unlocked_until: string | null;
}

interface ChildRow {
  id: number;
  name: string;
  avatar: string;
  created_at: string;
}

const toChild = (r: ChildRow) => ({ id: r.id, name: r.name, avatar: r.avatar, createdAt: r.created_at });
const nowIso = () => new Date().toISOString();
const addMs = (ms: number) => new Date(Date.now() + ms).toISOString();

declare module 'fastify' {
  interface FastifyRequest {
    session: SessionRow | null;
  }
}

export async function buildApp(opts: AppOptions) {
  const db: DB = openDb(opts.dbPath);
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: true });
  app.addHook('onClose', async () => db.close());

  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  const strictLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } };

  app.decorateRequest('session', null);
  app.addHook('onRequest', async (req) => {
    const sid = req.cookies[COOKIE];
    if (!sid) return;
    const row = db
      .prepare('SELECT id, expires_at, parent_unlocked_until FROM sessions WHERE id = ?')
      .get(sid) as SessionRow | undefined;
    if (row && row.expires_at > nowIso()) req.session = row;
  });

  const parentUnlocked = (req: FastifyRequest) =>
    !!req.session?.parent_unlocked_until && req.session.parent_unlocked_until > nowIso();

  const requireLogin = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.session) return reply.code(401).send({ error: 'unauthorized' });
  };
  const requireParent = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.session) return reply.code(401).send({ error: 'unauthorized' });
    if (!parentUnlocked(req)) return reply.code(403).send({ error: 'parent_locked' });
  };

  const startSession = (reply: FastifyReply) => {
    const id = newSessionId();
    db.prepare('INSERT INTO sessions (id, expires_at) VALUES (?, ?)').run(id, addMs(SESSION_DAYS * 864e5));
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso());
    reply.setCookie(COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: !!opts.production,
      maxAge: SESSION_DAYS * 86400,
    });
  };

  const family = () =>
    db.prepare('SELECT password_hash, pin_hash FROM family WHERE id = 1').get() as
      | { password_hash: string; pin_hash: string }
      | undefined;

  // ---- health & auth ----
  app.get('/api/health', async () => ({ ok: true }));

  // ---- voice setting ----
  const defaultVoice = findVoice(opts.tts?.defaultVoice)?.id ?? VOICES[0].id;
  const currentVoice = (): string => {
    if (!opts.tts) return DEVICE_VOICE;
    const row = db.prepare("SELECT value FROM settings WHERE key = 'voice'").get() as { value: string } | undefined;
    return row && (row.value === DEVICE_VOICE || findVoice(row.value)) ? row.value : defaultVoice;
  };

  app.get('/api/auth/status', async (req) => ({
    setupRequired: !family(),
    loggedIn: !!req.session,
    parentUnlocked: parentUnlocked(req),
    tts: !!opts.tts,
    voice: currentVoice(),
    voices: opts.tts ? VOICES.map(({ id, label, gender }) => ({ id, label, gender })) : [],
  }));

  app.put<{ Body: { voice: string } }>(
    '/api/settings/voice',
    {
      preHandler: requireParent,
      schema: { body: { type: 'object', required: ['voice'], properties: { voice: { type: 'string', maxLength: 20 } } } },
    },
    async (req, reply) => {
      const { voice } = req.body;
      if (voice !== DEVICE_VOICE && !(opts.tts && findVoice(voice))) {
        return reply.code(400).send({ error: 'invalid_voice' });
      }
      db.prepare("INSERT INTO settings (key, value) VALUES ('voice', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(voice);
      return { voice };
    },
  );

  // ---- text to speech ----
  const tts = opts.tts ? cachedTts(opts.tts.cacheDir, opts.tts.synth) : null;
  app.get<{ Querystring: { text: string; slow?: string; voice?: string } }>(
    '/api/tts',
    {
      preHandler: requireLogin,
      config: { rateLimit: { max: 240, timeWindow: '1 minute' } },
      schema: {
        querystring: {
          type: 'object',
          required: ['text'],
          properties: {
            text: { type: 'string' },
            slow: { type: 'string', enum: ['0', '1'] },
            voice: { type: 'string', maxLength: 20 },
          },
        },
      },
    },
    async (req, reply) => {
      if (!tts) return reply.code(503).send({ error: 'tts_disabled' });
      const text = normalizeTtsText(req.query.text);
      if (!text) return reply.code(400).send({ error: 'invalid_text' });
      // An explicit voice (used for parent previews and cache-busting URLs) or the family's setting.
      const voice = req.query.voice ? findVoice(req.query.voice) : findVoice(currentVoice()) ?? findVoice(defaultVoice);
      if (!voice) return reply.code(400).send({ error: 'invalid_voice' });
      try {
        const { audio, etag } = await tts(buildSsml(text, req.query.slow === '1'), voice);
        if (req.headers['if-none-match'] === etag) return reply.code(304).send();
        return reply
          .header('Content-Type', 'audio/mpeg')
          .header('Cache-Control', 'private, max-age=31536000, immutable')
          .header('ETag', etag)
          .send(audio);
      } catch (err) {
        req.log.error({ err }, 'tts failed');
        return reply.code(502).send({ error: 'tts_failed' });
      }
    },
  );

  app.post<{ Body: { password: string; pin: string } }>(
    '/api/auth/setup',
    {
      config: strictLimit,
      schema: {
        body: {
          type: 'object',
          required: ['password', 'pin'],
          additionalProperties: false,
          properties: {
            password: { type: 'string', minLength: 8, maxLength: 200 },
            pin: { type: 'string', pattern: '^[0-9]{4,6}$' },
          },
        },
      },
    },
    async (req, reply) => {
      if (family()) return reply.code(409).send({ error: 'already_setup' });
      db.prepare('INSERT INTO family (id, password_hash, pin_hash) VALUES (1, ?, ?)').run(
        hashSecret(req.body.password),
        hashSecret(req.body.pin),
      );
      startSession(reply);
      return { ok: true };
    },
  );

  app.post<{ Body: { password: string } }>(
    '/api/auth/login',
    {
      config: strictLimit,
      schema: {
        body: {
          type: 'object',
          required: ['password'],
          properties: { password: { type: 'string', maxLength: 200 } },
        },
      },
    },
    async (req, reply) => {
      const f = family();
      if (!f || !verifySecret(req.body.password, f.password_hash)) {
        return reply.code(401).send({ error: 'invalid_password' });
      }
      startSession(reply);
      return { ok: true };
    },
  );

  app.post('/api/auth/logout', async (req, reply) => {
    if (req.session) db.prepare('DELETE FROM sessions WHERE id = ?').run(req.session.id);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.post<{ Body: { pin: string } }>(
    '/api/parent/verify',
    {
      config: strictLimit,
      preHandler: requireLogin,
      schema: {
        body: { type: 'object', required: ['pin'], properties: { pin: { type: 'string', maxLength: 10 } } },
      },
    },
    async (req, reply) => {
      const f = family();
      if (!f || !verifySecret(req.body.pin, f.pin_hash)) return reply.code(401).send({ error: 'invalid_pin' });
      db.prepare('UPDATE sessions SET parent_unlocked_until = ? WHERE id = ?').run(
        addMs(PARENT_UNLOCK_MINUTES * 60e3),
        req.session!.id,
      );
      return { ok: true };
    },
  );

  app.post('/api/parent/lock', { preHandler: requireLogin }, async (req) => {
    db.prepare('UPDATE sessions SET parent_unlocked_until = NULL WHERE id = ?').run(req.session!.id);
    return { ok: true };
  });

  // ---- children ----
  const childBody = {
    type: 'object',
    additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 40 },
      avatar: { type: 'string', minLength: 1, maxLength: 16 },
    },
  } as const;
  const idParams = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer', minimum: 1 } },
  } as const;

  const getChild = (id: number) =>
    db.prepare('SELECT id, name, avatar, created_at FROM children WHERE id = ?').get(id) as ChildRow | undefined;

  const balanceOf = (childId: number): number =>
    (db.prepare('SELECT COALESCE(SUM(amount_cents), 0) AS b FROM money_transactions WHERE child_id = ?').get(childId) as { b: number }).b;

  app.get('/api/children', { preHandler: requireLogin }, async () =>
    (db.prepare('SELECT id, name, avatar, created_at FROM children ORDER BY id').all() as ChildRow[]).map((c) => ({
      ...toChild(c),
      balanceCents: balanceOf(c.id),
    })),
  );

  app.post<{ Body: { name: string; avatar: string } }>(
    '/api/children',
    { preHandler: requireParent, schema: { body: { ...childBody, required: ['name', 'avatar'] } } },
    async (req, reply) => {
      const name = req.body.name.trim();
      if (!name) return reply.code(400).send({ error: 'invalid_name' });
      const info = db.prepare('INSERT INTO children (name, avatar) VALUES (?, ?)').run(name, req.body.avatar);
      return reply.code(201).send(toChild(getChild(Number(info.lastInsertRowid))!));
    },
  );

  app.patch<{ Params: { id: number }; Body: { name?: string; avatar?: string } }>(
    '/api/children/:id',
    { preHandler: requireParent, schema: { params: idParams, body: childBody } },
    async (req, reply) => {
      const existing = getChild(req.params.id);
      if (!existing) return reply.code(404).send({ error: 'not_found' });
      const name = req.body.name?.trim() || existing.name;
      const avatar = req.body.avatar ?? existing.avatar;
      db.prepare('UPDATE children SET name = ?, avatar = ? WHERE id = ?').run(name, avatar, existing.id);
      return toChild(getChild(existing.id)!);
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/api/children/:id',
    { preHandler: requireParent, schema: { params: idParams } },
    async (req, reply) => {
      const info = db.prepare('DELETE FROM children WHERE id = ?').run(req.params.id);
      if (!info.changes) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  // ---- attempts & progress ----
  const levelState = (row: { level: number; progress: number } | undefined, cfg: { max: number; toAdvance: number }): LevelState =>
    row ? { level: row.level, progress: row.progress, toAdvance: cfg.toAdvance, max: cfg.max } : { level: 1, progress: 0, toAdvance: cfg.toAdvance, max: cfg.max };

  const getLevels = (childId: number): Record<string, LevelState> => {
    const rows = db
      .prepare('SELECT activity, level, progress FROM child_levels WHERE child_id = ?')
      .all(childId) as { activity: string; level: number; progress: number }[];
    const byActivity = new Map(rows.map((r) => [r.activity, r]));
    const out: Record<string, LevelState> = {};
    for (const [activity, cfg] of Object.entries(LEVELED)) {
      const row = byActivity.get(activity);
      out[activity] = levelState(row && { level: row.level, progress: row.progress }, cfg);
    }
    return out;
  };

  app.post<{
    Body: { childId: number; activity: Activity; item: string; correct?: boolean | null; score?: number | null; level?: number };
  }>(
    '/api/attempts',
    {
      preHandler: requireLogin,
      schema: {
        body: {
          type: 'object',
          required: ['childId', 'activity', 'item'],
          additionalProperties: false,
          properties: {
            childId: { type: 'integer', minimum: 1 },
            activity: { type: 'string', enum: [...ACTIVITIES] },
            item: { type: 'string', minLength: 1, maxLength: 80 },
            correct: { type: ['boolean', 'null'] },
            score: { type: ['number', 'null'], minimum: 0, maximum: 1 },
            level: { type: 'integer', minimum: 1, maximum: 20 },
          },
        },
      },
    },
    async (req, reply) => {
      const b = req.body;
      if (!getChild(b.childId)) return reply.code(404).send({ error: 'not_found' });
      const correct = b.correct === undefined || b.correct === null ? null : b.correct ? 1 : 0;
      const attemptLevel = b.level ?? null;
      const cfg = attemptLevel === null ? undefined : LEVELED[b.activity];

      const result = db.transaction(() => {
        const info = db
          .prepare('INSERT INTO attempts (child_id, activity, item, correct, score, level) VALUES (?, ?, ?, ?, ?, ?)')
          .run(b.childId, b.activity, b.item, correct, b.score ?? null, attemptLevel);
        const id = Number(info.lastInsertRowid);
        if (!cfg || attemptLevel === null) return { id, level: undefined };
        const row = db
          .prepare('SELECT level, progress FROM child_levels WHERE child_id = ? AND activity = ?')
          .get(b.childId, b.activity) as { level: number; progress: number } | undefined;
        const current = levelState(row, cfg);
        const next = applyResult(current, cfg, attemptLevel, correct === null ? null : correct === 1);
        db.prepare(
          `INSERT INTO child_levels (child_id, activity, level, progress) VALUES (?, ?, ?, ?)
           ON CONFLICT(child_id, activity) DO UPDATE SET level = excluded.level, progress = excluded.progress, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
        ).run(b.childId, b.activity, next.level, next.progress);
        return {
          id,
          level: { level: next.level, progress: next.progress, toAdvance: cfg.toAdvance, max: cfg.max, leveledUp: next.leveledUp },
        };
      })();

      return reply.code(201).send(result.level ? { id: result.id, level: result.level } : { id: result.id });
    },
  );

  // ---- money ----
  interface MoneyRow {
    id: number;
    amount_cents: number;
    note: string;
    created_at: string;
  }
  const toTx = (r: MoneyRow) => ({ id: r.id, amountCents: r.amount_cents, note: r.note, createdAt: r.created_at });
  const MAX_CENTS = 100_000_00;
  /** Spoken money: -350 → "-$3.50". */
  const dollars = (cents: number) => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2); // $100,000 per entry: guards against typos like 50000 for 50.00

  app.get<{ Params: { id: number } }>(
    '/api/children/:id/money',
    { preHandler: requireLogin, schema: { params: idParams } },
    async (req, reply) => {
      if (!getChild(req.params.id)) return reply.code(404).send({ error: 'not_found' });
      const transactions = (
        db
          .prepare(
            'SELECT id, amount_cents, note, created_at FROM money_transactions WHERE child_id = ? ORDER BY created_at DESC, id DESC LIMIT 200',
          )
          .all(req.params.id) as MoneyRow[]
      ).map(toTx);
      return { balanceCents: balanceOf(req.params.id), transactions };
    },
  );

  /**
   * Optional backdating: the client sends the chosen day as a full ISO time (local noon), because only the
   * device knows its timezone. Not in the future (36h slack for timezones) and not absurdly old.
   */
  const parseOccurredAt = (v: string | undefined): string | null | undefined => {
    if (v === undefined) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}T/.test(v)) return null;
    const t = Date.parse(v);
    if (Number.isNaN(t) || t > Date.now() + 36 * 3600e3 || t < Date.parse('2000-01-01T00:00:00Z')) return null;
    return new Date(t).toISOString();
  };

  app.post<{ Params: { id: number }; Body: { amountCents: number; note: string; occurredAt?: string } }>(
    '/api/children/:id/money',
    {
      preHandler: requireParent,
      schema: {
        params: idParams,
        body: {
          type: 'object',
          required: ['amountCents', 'note'],
          additionalProperties: false,
          properties: {
            amountCents: { type: 'integer', minimum: -MAX_CENTS, maximum: MAX_CENTS },
            note: { type: 'string', maxLength: 200 },
            occurredAt: { type: 'string', maxLength: 40 },
          },
        },
      },
    },
    async (req, reply) => {
      if (!getChild(req.params.id)) return reply.code(404).send({ error: 'not_found' });
      const note = req.body.note.trim();
      if (req.body.amountCents === 0) return reply.code(400).send({ error: 'invalid_amount' });
      if (!note) return reply.code(400).send({ error: 'note_required' });
      const occurredAt = parseOccurredAt(req.body.occurredAt);
      if (occurredAt === null) return reply.code(400).send({ error: 'invalid_date' });
      const info = occurredAt
        ? db
            .prepare('INSERT INTO money_transactions (child_id, amount_cents, note, created_at) VALUES (?, ?, ?, ?)')
            .run(req.params.id, req.body.amountCents, note, occurredAt)
        : db
            .prepare('INSERT INTO money_transactions (child_id, amount_cents, note) VALUES (?, ?, ?)')
            .run(req.params.id, req.body.amountCents, note);
      const row = db
        .prepare('SELECT id, amount_cents, note, created_at FROM money_transactions WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as MoneyRow;
      return reply.code(201).send({ transaction: toTx(row), balanceCents: balanceOf(req.params.id) });
    },
  );

  app.delete<{ Params: { id: number; txId: number } }>(
    '/api/children/:id/money/:txId',
    {
      preHandler: requireParent,
      schema: {
        params: {
          type: 'object',
          required: ['id', 'txId'],
          properties: { id: { type: 'integer', minimum: 1 }, txId: { type: 'integer', minimum: 1 } },
        },
      },
    },
    async (req, reply) => {
      // Scoped to the child so one child's entry can't be deleted through another child's URL.
      const info = db.prepare('DELETE FROM money_transactions WHERE id = ? AND child_id = ?').run(req.params.txId, req.params.id);
      if (!info.changes) return reply.code(404).send({ error: 'not_found' });
      return { ok: true, balanceCents: balanceOf(req.params.id) };
    },
  );

  // ---- money list (things that pay or cost) ----
  interface ItemRow {
    id: number;
    name: string;
    amount_cents: number;
    sort_order: number;
  }
  const toItem = (r: ItemRow) => ({ id: r.id, name: r.name, amountCents: r.amount_cents, sortOrder: r.sort_order });
  const listItems = () =>
    (db.prepare('SELECT id, name, amount_cents, sort_order FROM money_items ORDER BY sort_order, id').all() as ItemRow[]).map(toItem);
  const itemBody = {
    type: 'object',
    additionalProperties: false,
    properties: {
      name: { type: 'string', maxLength: 60 },
      amountCents: { type: 'integer', minimum: -MAX_CENTS, maximum: MAX_CENTS },
    },
  } as const;
  const itemParams = {
    type: 'object',
    required: ['itemId'],
    properties: { itemId: { type: 'integer', minimum: 1 } },
  } as const;

  app.get('/api/money-items', { preHandler: requireLogin }, async () => listItems());

  app.post<{ Body: { name: string; amountCents: number } }>(
    '/api/money-items',
    { preHandler: requireParent, schema: { body: { ...itemBody, required: ['name', 'amountCents'] } } },
    async (req, reply) => {
      const name = req.body.name.trim();
      if (!name) return reply.code(400).send({ error: 'name_required' });
      if (req.body.amountCents === 0) return reply.code(400).send({ error: 'invalid_amount' });
      const next = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM money_items').get() as { n: number }).n;
      const info = db
        .prepare('INSERT INTO money_items (name, amount_cents, sort_order) VALUES (?, ?, ?)')
        .run(name, req.body.amountCents, next);
      const row = db.prepare('SELECT id, name, amount_cents, sort_order FROM money_items WHERE id = ?').get(Number(info.lastInsertRowid)) as ItemRow;
      return reply.code(201).send(toItem(row));
    },
  );

  app.patch<{ Params: { itemId: number }; Body: { name?: string; amountCents?: number } }>(
    '/api/money-items/:itemId',
    { preHandler: requireParent, schema: { params: itemParams, body: itemBody } },
    async (req, reply) => {
      const row = db.prepare('SELECT id, name, amount_cents, sort_order FROM money_items WHERE id = ?').get(req.params.itemId) as
        | ItemRow
        | undefined;
      if (!row) return reply.code(404).send({ error: 'not_found' });
      const name = req.body.name === undefined ? row.name : req.body.name.trim();
      const amount = req.body.amountCents ?? row.amount_cents;
      if (!name) return reply.code(400).send({ error: 'name_required' });
      if (amount === 0) return reply.code(400).send({ error: 'invalid_amount' });
      db.prepare('UPDATE money_items SET name = ?, amount_cents = ? WHERE id = ?').run(name, amount, row.id);
      return toItem({ ...row, name, amount_cents: amount });
    },
  );

  app.delete<{ Params: { itemId: number } }>(
    '/api/money-items/:itemId',
    { preHandler: requireParent, schema: { params: itemParams } },
    async (req, reply) => {
      // Past transactions keep their own copy of the name and amount, so history is unaffected.
      const info = db.prepare('DELETE FROM money_items WHERE id = ?').run(req.params.itemId);
      if (!info.changes) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  app.put<{ Body: { ids: number[] } }>(
    '/api/money-items/order',
    {
      preHandler: requireParent,
      schema: {
        body: {
          type: 'object',
          required: ['ids'],
          additionalProperties: false,
          properties: { ids: { type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: 500 } },
        },
      },
    },
    async (req, reply) => {
      const existing = listItems().map((i) => i.id);
      const ids = req.body.ids;
      const same = ids.length === existing.length && new Set(ids).size === ids.length && ids.every((id) => existing.includes(id));
      if (!same) return reply.code(400).send({ error: 'invalid_order' });
      const set = db.prepare('UPDATE money_items SET sort_order = ? WHERE id = ?');
      db.transaction(() => ids.forEach((id, i) => set.run(i + 1, id)))();
      return listItems();
    },
  );

  // ---- phones & voice assistants (Siri Shortcuts, Android HTTP Shortcuts, Alexa) ----
  interface DeviceRow {
    id: number;
    name: string;
    created_at: string;
    last_used_at: string | null;
  }
  const toDevice = (r: DeviceRow) => ({ id: r.id, name: r.name, createdAt: r.created_at, lastUsedAt: r.last_used_at });

  app.get('/api/devices', { preHandler: requireParent }, async () =>
    (db.prepare('SELECT id, name, created_at, last_used_at FROM device_keys ORDER BY id').all() as DeviceRow[]).map(toDevice),
  );

  app.post<{ Body: { name: string } }>(
    '/api/devices',
    {
      preHandler: requireParent,
      schema: {
        body: { type: 'object', required: ['name'], additionalProperties: false, properties: { name: { type: 'string', maxLength: 60 } } },
      },
    },
    async (req, reply) => {
      const name = req.body.name.trim();
      if (!name) return reply.code(400).send({ error: 'name_required' });
      const key = newDeviceKey();
      const info = db.prepare('INSERT INTO device_keys (name, key_hash) VALUES (?, ?)').run(name, sha256(key));
      const row = db.prepare('SELECT id, name, created_at, last_used_at FROM device_keys WHERE id = ?').get(Number(info.lastInsertRowid)) as DeviceRow;
      // The key is returned exactly once; only its hash is stored.
      return reply.code(201).send({ ...toDevice(row), key });
    },
  );

  app.delete<{ Params: { deviceId: number } }>(
    '/api/devices/:deviceId',
    {
      preHandler: requireParent,
      schema: { params: { type: 'object', required: ['deviceId'], properties: { deviceId: { type: 'integer', minimum: 1 } } } },
    },
    async (req, reply) => {
      const info = db.prepare('DELETE FROM device_keys WHERE id = ?').run(req.params.deviceId);
      if (!info.changes) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  const UNDO_WINDOW_MS = 10 * 60e3;

  /**
   * One endpoint for every assistant: send what was said, get back a sentence to speak.
   * Auth is a device key (Authorization: Bearer ll_...), which can only do money commands.
   */
  // Scoped plugin: only /api/voice accepts simple form posts (text=...), which Android's HTTP Shortcuts sends
  // easily. Every other route stays JSON-only (cross-site forms can't send JSON).
  await app.register(async (voiceApp) => {
    await voiceApp.register(formbody);
    voiceApp.post<{ Body: { text: string } }>(
      '/api/voice',
      {
        config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
        schema: {
          body: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 300 } } },
        },
      },
      async (req, reply) => {
        const auth = req.headers.authorization ?? '';
        const key = /^Bearer\s+(ll_[A-Za-z0-9_-]{20,})$/.exec(auth)?.[1];
        const device = key
          ? (db.prepare('SELECT id, name FROM device_keys WHERE key_hash = ?').get(sha256(key)) as { id: number; name: string } | undefined)
          : undefined;
        if (!device) return reply.code(401).send({ ok: false, speech: 'This phone is not connected. Create a key in the parent area.' });
        db.prepare("UPDATE device_keys SET last_used_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(device.id);

        const kids = db.prepare('SELECT id, name FROM children ORDER BY id').all() as { id: number; name: string }[];
        const items = listItems().map((i) => ({ name: i.name, amountCents: i.amountCents }));
        const cmd = interpret(req.body.text, kids, items);
        const nameOf = (id: number) => kids.find((k) => k.id === id)?.name ?? 'someone';
        const has = (id: number) => `${nameOf(id)} has ${dollars(balanceOf(id))}`;

        if (cmd.kind === 'error') return { ok: false, speech: cmd.speech };
        if (cmd.kind === 'balance') return { ok: true, speech: cmd.childIds.map(has).join('. ') + '.' };

        if (cmd.kind === 'undo') {
          const last = db
            .prepare('SELECT voice_batch, created_at FROM money_transactions WHERE device_key_id = ? AND voice_batch IS NOT NULL ORDER BY id DESC LIMIT 1')
            .get(device.id) as { voice_batch: string; created_at: string } | undefined;
          if (!last || Date.now() - Date.parse(last.created_at) > UNDO_WINDOW_MS) {
            return { ok: false, speech: 'There is nothing from this phone in the last 10 minutes to undo.' };
          }
          const rows = db
            .prepare('SELECT child_id, amount_cents, note FROM money_transactions WHERE voice_batch = ?')
            .all(last.voice_batch) as { child_id: number; amount_cents: number; note: string }[];
          db.prepare('DELETE FROM money_transactions WHERE voice_batch = ?').run(last.voice_batch);
          const parts = rows.map((r) => `${r.note} ${dollars(Math.abs(r.amount_cents))} for ${nameOf(r.child_id)}`);
          return { ok: true, speech: `Undone: ${parts.join(', ')}. ` + [...new Set(rows.map((r) => r.child_id))].map(has).join('. ') + '.' };
        }

        const batch = newSessionId();
        const insert = db.prepare(
          'INSERT INTO money_transactions (child_id, amount_cents, note, device_key_id, voice_batch) VALUES (?, ?, ?, ?, ?)',
        );
        db.transaction(() => cmd.childIds.forEach((id) => insert.run(id, cmd.amountCents, cmd.note, device.id, batch)))();
        const verb = cmd.amountCents > 0 ? 'Added' : 'Took';
        const prep = cmd.amountCents > 0 ? 'to' : 'from';
        const speech = cmd.childIds
          .map((id) => `${verb} ${dollars(Math.abs(cmd.amountCents))} for ${cmd.note} ${prep} ${nameOf(id)}. ${has(id)}`)
          .join('. ');
        return { ok: true, speech: speech + '.' };
      },
    );
  });

  // ---- levels ----
  app.get<{ Params: { id: number } }>(
    '/api/children/:id/levels',
    { preHandler: requireLogin, schema: { params: idParams } },
    async (req, reply) => {
      if (!getChild(req.params.id)) return reply.code(404).send({ error: 'not_found' });
      return getLevels(req.params.id);
    },
  );

  app.put<{ Params: { id: number; activity: string }; Body: { level: number } }>(
    '/api/children/:id/levels/:activity',
    {
      preHandler: requireParent,
      schema: {
        params: { type: 'object', required: ['id', 'activity'], properties: { id: { type: 'integer', minimum: 1 }, activity: { type: 'string' } } },
        body: { type: 'object', required: ['level'], additionalProperties: false, properties: { level: { type: 'integer' } } },
      },
    },
    async (req, reply) => {
      const cfg = Object.hasOwn(LEVELED, req.params.activity) ? LEVELED[req.params.activity] : undefined;
      if (!cfg) return reply.code(400).send({ error: 'invalid_activity' });
      const level = req.body.level;
      if (level < 1 || level > cfg.max) return reply.code(400).send({ error: 'invalid_level' });
      const child = getChild(req.params.id);
      if (!child) return reply.code(404).send({ error: 'not_found' });
      db.prepare(
        `INSERT INTO child_levels (child_id, activity, level, progress) VALUES (?, ?, ?, 0)
         ON CONFLICT(child_id, activity) DO UPDATE SET level = excluded.level, progress = excluded.progress, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      ).run(child.id, req.params.activity, level);
      return getLevels(child.id)[req.params.activity];
    },
  );

  app.get<{ Params: { id: number } }>(
    '/api/children/:id/progress',
    { preHandler: requireLogin, schema: { params: idParams } },
    async (req, reply) => {
      const child = getChild(req.params.id);
      if (!child) return reply.code(404).send({ error: 'not_found' });

      const totals: Record<string, { attempts: number; correct: number; avgScore: number | null }> = {};
      for (const a of ACTIVITIES) totals[a] = { attempts: 0, correct: 0, avgScore: null };
      const totalRows = db
        .prepare(
          `SELECT activity, COUNT(*) AS attempts, COALESCE(SUM(correct), 0) AS correct, AVG(score) AS avgScore
           FROM attempts WHERE child_id = ? GROUP BY activity`,
        )
        .all(child.id) as { activity: Activity; attempts: number; correct: number; avgScore: number | null }[];
      for (const r of totalRows) totals[r.activity] = { attempts: r.attempts, correct: r.correct, avgScore: r.avgScore };

      const recent = (
        db
          .prepare(
            `SELECT activity, item, correct, score, created_at FROM attempts
             WHERE child_id = ? ORDER BY created_at DESC, id DESC LIMIT 20`,
          )
          .all(child.id) as { activity: string; item: string; correct: number | null; score: number | null; created_at: string }[]
      ).map((r) => ({
        activity: r.activity,
        item: r.item,
        correct: r.correct === null ? null : r.correct === 1,
        score: r.score,
        createdAt: r.created_at,
      }));

      const items = db
        .prepare(
          `SELECT activity, item, COUNT(*) AS attempts,
                  AVG(correct * 1.0) AS correctRate, AVG(score) AS avgScore
           FROM attempts WHERE child_id = ?
           GROUP BY activity, item
           ORDER BY correctRate IS NULL, correctRate ASC, attempts DESC
           LIMIT 50`,
        )
        .all(child.id);

      const byLevel = db
        .prepare(
          `SELECT activity, level, COUNT(*) AS attempts, COALESCE(SUM(correct), 0) AS correct
           FROM attempts WHERE child_id = ? AND level IS NOT NULL
           GROUP BY activity, level ORDER BY activity, level`,
        )
        .all(child.id);

      return {
        child: { id: child.id, name: child.name, avatar: child.avatar },
        totals,
        recent,
        items,
        levels: getLevels(child.id),
        byLevel,
      };
    },
  );

  // ---- static web app ----
  const webDist = opts.webDist ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  const hasWeb = existsSync(resolve(webDist, 'index.html'));
  if (hasWeb) await app.register(fastifyStatic, { root: webDist, wildcard: false });

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api') || req.method !== 'GET' || !hasWeb) {
      return reply.code(404).send({ error: 'not_found' });
    }
    return reply.sendFile('index.html');
  });

  return app;
}
