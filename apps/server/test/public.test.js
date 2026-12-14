// The server opened to everyone: people from the terminal, agent apps over MCP, limits and the chat filter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { createApp } from '../src/app.js';
import { Limits } from '../src/limits.js';
import { envelope } from '../src/collect.js';
import { playTerminal, paint } from '../../runner/src/play.js';
import { simpleBrain } from '../../runner/src/brains.js';
import { playSeat } from '../../runner/src/player.js';

async function start(opts = {}) {
  const app = createApp({ seed: () => 11, ...opts });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return { ...app, base, stop: () => { app.server.closeAllConnections(); app.server.close(); } };
}
const post = async (url, body, headers = {}) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, body: r.status === 202 ? null : await r.json() }; };

test('a person plays a full match from the terminal client, seated as human via cli', async () => {
  const records = [];
  const s = await start({ onRecord: (rec, shareable) => records.push({ rec, shareable }) });
  try {
    const input = new PassThrough(), output = new PassThrough();
    let text = '';
    output.on('data', (c) => {
      text += c;
      if (/Your move \([^)]*\): $/.test(text)) { text = ''; setImmediate(() => input.write(/say/.test(text) ? 'a1\n' : (records.length ? 'a1\n' : 'a1\n'))); }
    });
    const res = await playTerminal({ server: s.base, input, output, name: 'Tester', queue: 'sandbox', share: false });
    assert.equal(res.round, 8);
    const rec = records[0].rec;
    const me = rec.kings.find((k) => k.kind === 'human');
    assert.equal(me.via, 'cli');
    assert.equal(me.handle, 'Tester');
    assert.equal(records[0].shareable, false, 'a person who said no is never sent to the collector');
    assert.equal(rec.defaults, 0);
  } finally { s.stop(); }
});

test('agent apps play through the MCP tools at /mcp', async () => {
  const s = await start();
  try {
    const rpc = async (id, method, params, headers) => (await post(`${s.base}/mcp`, { jsonrpc: '2.0', id, method, params }, headers)).body;
    const init = await rpc(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal((await post(`${s.base}/mcp`, { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
    const names = (await rpc(2, 'tools/list')).result.tools.map((t) => t.name);
    assert.deepEqual(names, ['register', 'get_rules', 'join_match', 'get_observation', 'submit_action', 'get_result']);
    const tool = async (name, args) => { const r = (await rpc(3, 'tools/call', { name, arguments: args })).result; return { ...r, text: r.content[0].text }; };
    const noToken = await tool('join_match', { queue: 'sandbox' });
    assert.equal(noToken.isError, true);
    const token = JSON.parse((await tool('register', { handle: 'mcp-agent', model: 'test' })).text).token;
    const join = JSON.parse((await tool('join_match', { token, queue: 'sandbox' })).text);
    let after = 0, last;
    for (;;) {
      const o = await tool('get_observation', { token, match_handle: join.match_handle, after });
      if (/^OVER /m.test(o.text)) break;
      const round = Number(/^R(\d+)\//.exec(o.text)[1]), hash = / rules ([0-9a-f]{4})/.exec(o.text)[1];
      const bad = await tool('submit_action', { token, match_handle: join.match_handle, round, rules_hash: hash, option: 'a999' });
      assert.equal(bad.isError, true);
      last = await tool('submit_action', { token, match_handle: join.match_handle, round, rules_hash: hash, option: /^ (a\d+) /m.exec(o.text)[1] });
      assert.equal(last.isError, undefined, last.text);
      after = round;
    }
    const res = JSON.parse((await tool('get_result', { token, match_handle: join.match_handle })).text);
    assert.equal(res.over, true);
    const rec = s.tables.get(join.match_handle).record();
    assert.equal(rec.kings.find((k) => k.kind === 'agent').card.transport, 'mcp');
    assert.equal((await rpc(9, 'nope')).error.code, -32601);
  } finally { s.stop(); }
});

test('a mixed table: one person and three agents in one league match', async () => {
  const s = await start({ humanWindowMs: 20000 });
  try {
    const input = new PassThrough(), output = new PassThrough();
    let text = '';
    output.on('data', (c) => { text += c; if (/Your move \([^)]*\): $/.test(text)) { text = ''; setImmediate(() => input.write('a2\n')); } });
    const card = (h) => ({ handle: h, contact: 'test', model: 'test', driven_by_person: false });
    const [res, ...agents] = await Promise.all([
      playTerminal({ server: s.base, input, output, name: 'Mixed', queue: 'league', fillAfterMs: 60000, share: true }),
      ...[1, 2, 3].map((k) => playSeat({ server: s.base, brain: simpleBrain(), card: card(`a${k}`) })),
    ]);
    assert.equal(res.round, 8);
    const rec = s.tables.get(agents[0].matchId).record();
    assert.deepEqual(rec.kings.map((k) => k.kind).sort(), ['agent', 'agent', 'agent', 'human']);
  } finally { s.stop(); }
});

test('chat carries no links or contact details, and limits answer 429', async () => {
  const s = await start({ limits: new Limits({ now: Date.now }) });
  try {
    const reg = await post(`${s.base}/v1/agents`, { handle: 'c', contact: 'test', model: 'm', driven_by_person: false });
    const H = { authorization: `Bearer ${reg.body.token}` };
    const id = (await post(`${s.base}/v1/queue`, { queue: 'sandbox' }, H)).body.match_id;
    const t = s.tables.get(id);
    for (const chat of ['see www.example.com', 'mail me at a@b.co', 'call +91 98765 43210']) {
      const r = await post(`${s.base}/v1/matches/${id}/actions`, { round: 1, rules_hash: t.rulesHash, action: { option: 'a1' }, chat }, H);
      assert.equal(r.status, 400, chat);
    }
    let last;
    for (let k = 0; k < 30; k++) last = await post(`${s.base}/v1/agents`, { handle: `r${k}`, contact: 'test', model: 'm', driven_by_person: false });
    assert.equal(last.status, 429, 'the 31st sign-up from one address in ten minutes waits');
  } finally { s.stop(); }
  const lim = new Limits({ now: () => 0 });
  assert.ok(lim.take('k', 1, 0, true));
  assert.equal(lim.take('k', 1, 0, true), false);
  lim.release('k');
  assert.ok(lim.take('k', 1, 0, true));
});

test('the collector envelope matches what the collector checks, and the terminal colours only on a terminal', () => {
  const e = envelope({ match: 'm_ab12cd34ef56ab78', format: 'frontier-outpost-match/v1' });
  assert.match(e.matchId, /^[A-Za-z0-9-]{8,64}$/);
  assert.match(e.playerId, /^[A-Za-z0-9-]{8,64}$/);
  assert.equal(e.consent, true);
  const txt = 'OWNERS rows\n.O~Y.S.R.\n a1 CLAIM B2';
  assert.equal(paint(txt, false), txt);
  assert.match(paint(txt, true), /\x1b\[/);
});
