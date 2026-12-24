/**
 * Real-import tests for BM25 ordering in memory/search/engine.ts and memory/observationService.ts.
 *
 * FTS5's bm25() is more negative for better matches, so -bm25() is larger for better matches and
 * must be sorted DESC. Uses node:sqlite to avoid Electron ABI issues with better-sqlite3, and stubs
 * electron, which the memory modules import transitively.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import type { Database } from 'better-sqlite3';
import type { AppSettings } from '../../../src/shared/types';
import type { SyncScope } from '../../../src/main/memory/sync/core';

// @ts-expect-error — private Node API
const originalLoad = Module._load;
// @ts-expect-error — Module._load signature is not in @types/node
Module._load = function (...args: [string, unknown, boolean]) {
  if (args[0] === 'electron') return { BrowserWindow: class {}, app: { getPath: () => '/tmp' } };
  // @ts-expect-error — forwarding rest args to private API
  return originalLoad.apply(this, args);
};

/* eslint-disable @typescript-eslint/no-require-imports */
const { searchMemory, searchCode } =
  require('../../../src/main/memory/search/engine') as typeof import('../../../src/main/memory/search/engine');
const { searchObservations } =
  require('../../../src/main/memory/observationService') as typeof import('../../../src/main/memory/observationService');
/* eslint-enable @typescript-eslint/no-require-imports */

// @ts-expect-error — restore private API
Module._load = originalLoad;

const PROJECT = 'proj1';
const SETTINGS = {} as AppSettings;
const SCOPE = { projectId: PROJECT, projectPath: null, memoryRootPath: null } as unknown as SyncScope;

function openDb(): { raw: DatabaseSync; db: Database } {
  const raw = new DatabaseSync(':memory:');
  raw.exec(`
    CREATE TABLE chunks (
      id TEXT PRIMARY KEY, path TEXT, source TEXT, start_line INTEGER, end_line INTEGER, model TEXT, text TEXT,
      updated_at INTEGER, pinned INTEGER DEFAULT 0, project_ids TEXT
    );
    CREATE VIRTUAL TABLE chunks_fts USING fts5(text, id UNINDEXED);
    CREATE TABLE chunk_expansions (chunk_id TEXT, expanded_at INTEGER);
    CREATE TABLE entities (id TEXT PRIMARY KEY, project_id TEXT, name TEXT, type TEXT);
    CREATE TABLE edges (project_id TEXT, from_id TEXT, to_id TEXT);
    CREATE TABLE entity_chunks (entity_id TEXT, chunk_id TEXT);
    CREATE TABLE observations (
      id TEXT PRIMARY KEY, entity_id TEXT, project_id TEXT, text TEXT, source_chunk_id TEXT, created_at INTEGER
    );
    CREATE VIRTUAL TABLE observations_fts USING fts5(text, id UNINDEXED);
  `);
  return { raw, db: raw as unknown as Database };
}

const FILLER = 'unrelated words about gardens rivers weather mountains and various other everyday subjects '.repeat(4);
const STRONG = 'zebra zebra zebra zebra';
const WEAK = `${FILLER} zebra ${FILLER}`;

function insertChunk(raw: DatabaseSync, id: string, source: string, text: string): void {
  raw
    .prepare('INSERT INTO chunks VALUES (?, ?, ?, 1, 1, ?, ?, ?, 0, ?)')
    .run(id, `${id}.md`, source, 'm', text, Date.now(), JSON.stringify([PROJECT]));
  raw.prepare('INSERT INTO chunks_fts (text, id) VALUES (?, ?)').run(text, id);
}

for (const [name, source, search] of [
  ['searchMemory', 'memory', searchMemory],
  ['searchCode', 'code', searchCode],
] as const) {
  test(`${name}: the strongest keyword match ranks first`, async () => {
    const { raw, db } = openDb();
    insertChunk(raw, 'weak', source, WEAK);
    insertChunk(raw, 'strong', source, STRONG);
    for (let i = 0; i < 10; i++) insertChunk(raw, `none${i}`, source, FILLER);

    const hits = await search(SCOPE, { query: 'zebra', minScore: 0 }, SETTINGS, null, db);
    assert.deepEqual(
      hits.map((h) => h.id),
      ['strong', 'weak']
    );
  });
}

test('searchMemory: the strongest match survives when matches exceed the candidate limit', async () => {
  const { raw, db } = openDb();
  for (let i = 0; i < 80; i++) insertChunk(raw, `weak${i}`, 'memory', WEAK);
  insertChunk(raw, 'strong', 'memory', STRONG);
  for (let i = 0; i < 200; i++) insertChunk(raw, `none${i}`, 'memory', FILLER);

  const hits = await searchMemory(SCOPE, { query: 'zebra', minScore: 0 }, SETTINGS, null, db);
  assert.equal(hits[0].id, 'strong');
});

test('searchObservations: the strongest keyword match ranks and scores highest', async () => {
  const { raw, db } = openDb();
  raw.prepare('INSERT INTO entities VALUES (?, ?, ?, ?)').run('e1', PROJECT, 'Entity', 'concept');
  const insert = (id: string, text: string): void => {
    raw.prepare('INSERT INTO observations VALUES (?, ?, ?, ?, NULL, ?)').run(id, 'e1', PROJECT, text, Date.now());
    raw.prepare('INSERT INTO observations_fts (text, id) VALUES (?, ?)').run(text, id);
  };
  insert('weak', WEAK);
  insert('strong', STRONG);
  for (let i = 0; i < 10; i++) insert(`none${i}`, FILLER);

  const hits = await searchObservations(db, PROJECT, 'zebra');
  assert.deepEqual(
    hits.map((h) => h.observationId),
    ['strong', 'weak']
  );
  assert.equal(hits[0].score, 1);
  assert.ok(hits[1].score > 0 && hits[1].score < 1);
});
