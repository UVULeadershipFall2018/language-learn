import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type DB = Database.Database;

const migrations: string[] = [
  `
  CREATE TABLE family (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_hash TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    expires_at TEXT NOT NULL,
    parent_unlocked_until TEXT
  );
  CREATE TABLE children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE TABLE attempts (
    id INTEGER PRIMARY KEY,
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    activity TEXT NOT NULL CHECK (activity IN ('letters','syllables','tracing','words')),
    item TEXT NOT NULL,
    correct INTEGER,
    score REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX attempts_child_created ON attempts(child_id, created_at);
  `,
  // 2: allow new activities (spelling, sentences, gender). SQLite cannot alter a CHECK, so rebuild.
  `
  CREATE TABLE attempts_new (
    id INTEGER PRIMARY KEY,
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    activity TEXT NOT NULL CHECK (activity IN ('letters','syllables','tracing','words','spelling','sentences','gender')),
    item TEXT NOT NULL,
    correct INTEGER,
    score REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  INSERT INTO attempts_new SELECT * FROM attempts;
  DROP TABLE attempts;
  ALTER TABLE attempts_new RENAME TO attempts;
  CREATE INDEX attempts_child_created ON attempts(child_id, created_at);
  `,
  // 3: family-wide settings (e.g. chosen voice)
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // 4: per-child levels for leveled activities (e.g. sentences)
  `
  ALTER TABLE attempts ADD COLUMN level INTEGER;
  CREATE TABLE child_levels (
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    activity TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    progress INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY (child_id, activity)
  );
  `,
  // 5: per-child money ledger (signed amounts in cents; balance = SUM)
  `
  CREATE TABLE money_transactions (
    -- AUTOINCREMENT: ids are never reused, so a stale screen can't delete a newer entry
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL CHECK (amount_cents <> 0),
    note TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX money_child_created ON money_transactions(child_id, created_at);
  `,
  // 6: family-wide list of things that pay (+) or cost (−), picked when recording money
  `
  CREATE TABLE money_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents <> 0),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  `,
  // 7: phone/voice access keys (only a SHA-256 of the key is stored) and which command made each money entry
  `
  CREATE TABLE device_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    last_used_at TEXT
  );
  ALTER TABLE money_transactions ADD COLUMN device_key_id INTEGER;
  ALTER TABLE money_transactions ADD COLUMN voice_batch TEXT;
  `,
];

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const version = db.pragma('user_version', { simple: true }) as number;
  for (let i = version; i < migrations.length; i++) {
    db.transaction(() => {
      db.exec(migrations[i]);
      db.pragma(`user_version = ${i + 1}`);
    })();
  }
  return db;
}
