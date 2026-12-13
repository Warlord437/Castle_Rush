// @ts-nocheck
// Runs Code.gs against small fakes of the Apps Script services: stores a match once, refuses bad input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { LocalGame } from '../../../apps/web/src/game.js';

function load() {
  const files = {}, rows = [];
  const range = (r, c, n) => ({ createTextFinder: (t) => ({ matchEntireCell: () => ({ findNext: () => rows.slice(1, 1 + n).some((x) => x[1] === t) }) }) });
  const sheet = { getLastRow: () => rows.length, appendRow: (r) => rows.push(r), setFrozenRows() {}, getRange: range };
  const file = (name) => ({ getName: () => name, getBlob: () => ({ getDataAsString: () => files[name] }), setContent: (c) => { files[name] = c; } });
  const folder = { getFilesByName: (n) => { let done = !(n in files); return { hasNext: () => !done, next: () => { done = true; return file(n); } }; }, createFile: (n, c) => { files[n] = c; return file(n); } };
  const ctx = {
    JSON, Date, Array,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => folder }), createFolder: () => folder },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 7) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url), 'utf8'), ctx);
  return { ctx, files, rows };
}

function envelope(id = 'm-0000-0001') {
  const g = new LocalGame({ ruleset: 'quick', seed: 5 });
  while (!g.over) g.play({ act: 'harvest' }, { thinkMs: 1000 });
  return { format: 'frontier-outpost-upload/v1', matchId: id, playerId: 'p-0000-0001', sentAt: '2026-12-13T00:00:00Z', build: '', consent: true, match: JSON.parse(JSON.stringify(g.record())) };
}
const post = (c, body) => c.ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } });

test('a match is stored once: one JSON line and one sheet row', () => {
  const c = load();
  assert.deepEqual(post(c, envelope()), { ok: true, status: 'stored' });
  assert.deepEqual(post(c, envelope()), { ok: true, status: 'duplicate' });
  assert.deepEqual(post(c, envelope('m-0000-0002')), { ok: true, status: 'stored' });
  const [name] = Object.keys(c.files);
  assert.match(name, /^matches-\d{4}-\d{2}\.jsonl$/);
  const lines = c.files[name].trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].match.rounds.length, 12);
  assert.ok(lines[0].receivedAt);
  assert.equal(c.rows.length, 3, 'header and two rows');
  assert.equal(c.rows[1][3], 'quick');
  assert.equal(c.rows[1][10], 'no');
});

test('bad input is refused and stores nothing', () => {
  const c = load();
  const e = envelope();
  for (const [body, why] of [['not json', 'bad_json'], [{ ...e, format: 'x' }, 'bad_format'], [{ ...e, matchId: 'a b' }, 'bad_ids'], [{ ...e, consent: false }, 'no_consent'],
    [{ ...e, match: { ...e.match, kings: [] } }, 'bad_match'], ['x'.repeat(200001), 'too_big']]) {
    assert.deepEqual(post(c, body), { ok: false, status: why });
  }
  assert.equal(Object.keys(c.files).length, 0);
});
