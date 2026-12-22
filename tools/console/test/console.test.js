// @ts-nocheck
// Runs the data console's Code.gs against small fakes of the Apps Script services, and checks Console.html stays safe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function load({ tabs = {}, files = {}, sheetName = 'Frontier Outpost matches', folder = true, props = {} } = {}) {
  const iter = (list) => { let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; };
  const ss = { getUrl: () => 'https://docs.google.com/spreadsheets/d/fake/edit', getSheetByName: (n) => (n in tabs ? { getDataRange: () => ({ getValues: () => tabs[n] }) } : null) };
  const driveFiles = Object.entries(files).map(([name, text]) => ({ getName: () => name, getBlob: () => ({ getDataAsString: () => text }) }));
  const ctx = {
    JSON, Date, Number, String, Array, MimeType: { GOOGLE_SHEETS: 'sheets' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null }) },
    SpreadsheetApp: { openById: () => ss },
    DriveApp: {
      getFilesByName: (n) => iter(n === sheetName ? [{ getMimeType: () => 'sheets', getId: () => 'fake' }] : []),
      getFoldersByName: () => iter(folder ? [{ getFiles: () => iter(driveFiles) }] : []),
    },
    HtmlService: { createHtmlOutputFromFile: (f) => ({ file: f, setTitle(t) { this.title = t; return this; }, addMetaTag() { return this; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(read('../Code.gs'), ctx);
  return ctx;
}

const plain = (x) => JSON.parse(JSON.stringify(x));

function serverMatch(id, at, chat) {
  return JSON.stringify({ matchId: id, receivedAt: at, match: { source: 'agent-server', matchType: 'league',
    kings: [{ name: 'Oak', kind: 'agent', player: 'agent:otter', card: { handle: 'otter', model: 'llama3' } }, { name: 'Yew', kind: 'house-bot' }, { name: 'Spruce', kind: 'human' }, { name: 'Rowan', kind: 'house-bot' }],
    rounds: [{ round: 1, seats: [{ source: 'agent', latencyMs: 1200, chat, reasoning: 'take the farm' }, { source: 'bot' }, { source: 'agent' }, { source: 'bot' }] },
      { round: 2, seats: [{ source: 'default' }, { source: 'bot' }, { source: 'agent', chat: 'hi otter' }, { source: 'bot' }] }] } });
}

test('data reads both tabs as rows, with dates as text and empty rows dropped', () => {
  const c = load({ tabs: {
    matches: [['receivedAt', 'matchId', 'ruleset'], [new Date('2026-12-14T12:00:00Z'), 'm-1', 'quick'], ['', '', ''], ['2026-12-15T10:00:00Z', 'm-2', 'final']],
    seats: [['receivedAt', 'seat', 'kind'], ['2026-12-15T10:00:00Z', 'Oak', 'agent']],
  } });
  const d = plain(c.data());
  assert.deepEqual(d.matches, [{ receivedAt: '2026-12-14T12:00:00.000Z', matchId: 'm-1', ruleset: 'quick' }, { receivedAt: '2026-12-15T10:00:00Z', matchId: 'm-2', ruleset: 'final' }]);
  assert.equal(d.seats.length, 1);
  assert.equal(d.sheetUrl, 'https://docs.google.com/spreadsheets/d/fake/edit');
  assert.deepEqual(d.notes, []);
});

test('a missing seats tab or Sheet becomes a note, not an error', () => {
  const d = plain(load({ tabs: { matches: [['matchId']] } }).data());
  assert.deepEqual(d.seats, []);
  assert.match(d.notes.join(' '), /seats tab does not exist yet/);
  const none = plain(load({ sheetName: 'something else' }).data());
  assert.match(none.notes.join(' '), /No Sheet named/);
  assert.equal(none.sheetUrl, '');
});

test('chat and reasoning come from game server matches in the newest files, newest first', () => {
  const files = {
    'matches-2026-11.jsonl': serverMatch('m-old', '2026-11-30T10:00:00Z', 'old line') + '\n',
    'matches-2026-12.jsonl': [serverMatch('m-a', '2026-12-15T10:00:00Z', 'hello yew'), 'not json', JSON.stringify({ matchId: 'w', match: { source: 'web-page', kings: [], rounds: [] } }), serverMatch('m-b', '2026-12-16T10:00:00Z', 'second')].join('\n') + '\n',
    'matches-2026-10.jsonl': serverMatch('m-older', '2026-10-01T10:00:00Z', 'too old') + '\n',
    'notes.txt': 'ignored',
  };
  const d = plain(load({ tabs: { matches: [['matchId']] }, files }).data());
  assert.deepEqual(d.chat.map((x) => [x.matchId, x.round, x.seat]), [['m-b', 2, 'Spruce'], ['m-b', 1, 'Oak'], ['m-a', 2, 'Spruce'], ['m-a', 1, 'Oak'], ['m-old', 2, 'Spruce'], ['m-old', 1, 'Oak']]);
  const oak = d.chat.find((x) => x.matchId === 'm-b' && x.seat === 'Oak');
  assert.deepEqual(oak, { at: '2026-12-16T10:00:00Z', matchId: 'm-b', matchType: 'league', round: 1, seat: 'Oak', kind: 'agent', agent: 'otter', model: 'llama3', chat: 'second', reasoning: 'take the farm', latencyMs: 1200 });
  assert.equal(d.chat.find((x) => x.seat === 'Spruce').agent, '', 'a person seat names no agent');
  assert.ok(!d.chat.some((x) => x.matchId === 'm-older'), 'only the two newest monthly files are read');
});

test('no Drive folder means no chat, and the page still loads', () => {
  const c = load({ tabs: { matches: [['matchId'], ['m-1']] }, folder: false });
  assert.deepEqual(plain(c.data()).chat, []);
  const page = c.doGet();
  assert.equal(page.file, 'Console');
  assert.equal(page.title, 'Frontier Outpost data console');
});

test('the manifest is read only and private to whoever deploys it', () => {
  const m = JSON.parse(read('../appsscript.json'));
  assert.deepEqual(m.oauthScopes.sort(), ['https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/spreadsheets.readonly']);
  assert.deepEqual(m.webapp, { executeAs: 'USER_DEPLOYING', access: 'MYSELF' });
});

test('the code holds no IDs and the page never turns data into markup', () => {
  const code = read('../Code.gs'), page = read('../Console.html');
  assert.doesNotMatch(code, /openById\(['"]/, 'no Sheet ID in the code');
  assert.doesNotMatch(page, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/);
  const script = page.slice(page.indexOf('<script>') + 8, page.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new vm.Script(script), 'the page script parses');
  for (const [, id] of script.matchAll(/\$\('([\w-]+)'\)/g)) assert.match(page, new RegExp(`id="${id}"`), `#${id} exists in the page`);
});
