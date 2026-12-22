// @ts-nocheck
// Runs Code.gs against small fakes of the Apps Script services: stores a match once, refuses bad input.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { LocalGame } from '../../../apps/web/src/game.js';

function load() {
  const files = {}, tabs = {};
  const makeSheet = (rows) => ({ getLastRow: () => rows.length, getLastColumn: () => (rows[0] ?? []).length, appendRow: (r) => rows.push(r), setFrozenRows() {},
    getRange: (r, c, n, w) => ({ setValues: (v) => { v.forEach((line, k) => { const row = rows[r - 1 + k]; line.forEach((x, j) => { row[c - 1 + j] = x; }); }); }, createTextFinder: (t) => ({ matchEntireCell: () => ({ findNext: () => rows.slice(1, 1 + n).some((x) => x[1] === t) }) }),
      getValues: () => rows.slice(r - 1, r - 1 + n).map((x) => x.slice(c - 1, c - 1 + w)) }) });
  const tab = (name) => (tabs[name] ??= { rows: [], sheet: null });
  const sheetOf = (name) => { const t = tab(name); return (t.sheet ??= makeSheet(t.rows)); };
  const rows = tab('matches').rows;
  const file = (name) => ({ getName: () => name, getBlob: () => ({ getDataAsString: () => files[name] }), setContent: (c) => { files[name] = c; } });
  const folder = { getFilesByName: (n) => { let done = !(n in files); return { hasNext: () => !done, next: () => { done = true; return file(n); } }; }, createFile: (n, c) => { files[n] = c; return file(n); } };
  const ctx = {
    JSON, Date, Array,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheetOf(n), insertSheet: (n) => sheetOf(n) }) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => folder }), createFolder: () => folder },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 7) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url), 'utf8'), ctx);
  return { ctx, files, rows, seats: tab('seats').rows };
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
  assert.equal(lines[0].match.rounds.length, 8);
  assert.ok(lines[0].receivedAt);
  assert.equal(c.rows.length, 3, 'header and two rows');
  assert.equal(c.rows[1][3], 'quick');
  assert.equal(c.rows[1][10], 'no');
  const col = (name) => c.rows[1][c.rows[0].indexOf(name)];
  assert.deepEqual([col('source'), col('matchType'), col('people'), col('agents'), col('houseBots')], ['web-page', 'local', 1, 0, 3]);
});

test('an older sheet gets the new columns named in its header row', () => {
  const c = load();
  c.rows.push(['receivedAt', 'matchId', 'playerId', 'ruleset', 'seed', 'rounds', 'humanSeat', 'humanPlace', 'winner', 'endReason', 'verified', 'participantCode', 'file']);
  assert.deepEqual(post(c, envelope()), { ok: true, status: 'stored' });
  assert.equal(c.rows[0].length, c.rows[1].length, 'every value has a column name');
  assert.ok(c.rows[0].includes('matchType') && c.rows[0].includes('coachedRounds'));
});

test('bad input is refused and stores nothing', () => {
  const c = load();
  const e = envelope();
  for (const [body, why] of [['not json', 'bad_json'], [{ ...e, format: 'x' }, 'bad_format'], [{ ...e, matchId: 'a b' }, 'bad_ids'], [{ ...e, consent: false }, 'no_consent'],
    [{ ...e, match: { ...e.match, kings: [] } }, 'bad_match'], ['x'.repeat(500001), 'too_big']]) {
    assert.deepEqual(post(c, body), { ok: false, status: why });
  }
  assert.equal(Object.keys(c.files).length, 0);
});

test('game-server matches add one row per seat, and ?view=leaderboard ranks the agents', async () => {
  const { createApp } = await import('../../../apps/server/src/app.js');
  const { envelope: wrap } = await import('../../../apps/server/src/collect.js');
  const { playSeat } = await import('../../../apps/runner/src/player.js');
  const { simpleBrain } = await import('../../../apps/runner/src/brains.js');
  const recs = [];
  const app = createApp({ seed: () => 3, onRecord: (r) => recs.push(r) });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const card = (h, m) => ({ handle: h, contact: 'secret@example.com', model: m, driven_by_person: false, transport: 'http', mode: 'agent' });
  try {
    await Promise.all([['alpha', 'model-a'], ['beta', 'model-b'], ['live-check-x', 'scripted'], ['gamma', 'model-c']]
      .map(([h, m]) => playSeat({ server: base, brain: simpleBrain(), card: card(h, m) })));
  } finally { app.server.closeAllConnections(); app.server.close(); }
  const c = load();
  assert.deepEqual(post(c, wrap(recs[0])), { ok: true, status: 'stored' });
  assert.deepEqual(post(c, envelope('m-0000-0009')), { ok: true, status: 'stored' }, 'a web page match adds no seats');
  assert.equal(c.seats.length, 5, 'header and four seats');
  assert.ok(!JSON.stringify(c.seats).includes('secret@example.com'), 'no contact details in the seats tab');
  assert.ok(!JSON.stringify(Object.values(c.files)).includes('secret@example.com'), 'no contact details in the Drive file either');
  const head = c.seats[0], agentRow = c.seats.find((r) => r[4] === 'agent');
  assert.equal(agentRow[head.indexOf('matchType')], 'league');
  assert.equal(agentRow[head.indexOf('drivenByPerson')], 'no');
  const lb = c.ctx.doGet({ parameter: { view: 'leaderboard' } });
  assert.equal(lb.ok, true);
  assert.deepEqual(lb.agents.map((a) => a.handle).sort(), ['alpha', 'beta', 'gamma'], 'live-check agents are left out');
  assert.equal(lb.agents.reduce((n, a) => n + a.played, 0), 3);
  const { tally, seatsOf } = await import('../../../apps/server/src/board.js');
  const server = tally(seatsOf(recs[0]));
  assert.deepEqual(lb.agents.map(({ last, ...a }) => a), server.agents.map(({ last, ...a }) => a), 'the collector and the server count the same way');
  assert.deepEqual(c.ctx.doGet({}), { ok: true, status: 'collector is running' });
});
