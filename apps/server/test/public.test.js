// The server opened to everyone: people from the game page, agent apps over MCP, limits and the chat filter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { NAMES } from '../../../packages/engine/view.js';
import { Limits } from '../src/limits.js';
import { envelope } from '../src/collect.js';
import { simpleBrain } from '../../runner/src/brains.js';
import { playSeat } from '../../runner/src/player.js';

async function start(opts = {}) {
  const app = createApp({ seed: () => 11, ...opts });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return { ...app, base, stop: () => { app.server.closeAllConnections(); app.server.close(); } };
}
const post = async (url, body, headers = {}) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, body: r.status === 202 ? null : await r.json() }; };

// A person plays the way the game page does: register with via web, then take the first listed move each round.
async function personPlays(base, token, id) {
  const H = { authorization: `Bearer ${token}` };
  let after = 0, last = 0;
  for (;;) {
    const v = await (await fetch(`${base}/v1/matches/${id}/observation?after=${after}&format=view`, { headers: H })).json();
    if (v.status === 'over') return last;
    if (v.status === 'no_change') continue;
    await post(`${base}/v1/matches/${id}/actions`, { round: v.round, rules_hash: v.rulesHash, action: { option: v.options[0].id } }, H);
    after = last = v.round;
  }
}

test('a person from the game page plays a full match against house bots, seated as human via web-page', async () => {
  const records = [];
  const s = await start({ onRecord: (rec, shareable) => records.push({ rec, shareable }) });
  try {
    const token = (await post(`${s.base}/v1/players`, { handle: 'Tester', via: 'web' })).body.token;
    const q = await post(`${s.base}/v1/queue`, { queue: 'sandbox', share: false }, { authorization: `Bearer ${token}` });
    assert.equal(q.body.status, 'seated');
    const id = q.body.match_id;
    assert.equal(await personPlays(s.base, token, id), 8);
    assert.equal(records.length, 0, 'the record waits for the person\'s Who\'s the AI guess');
    // Who's the AI: the person guesses the other three kings, then learns how each joined.
    const H = { authorization: `Bearer ${token}` };
    const res = await (await fetch(`${s.base}/v1/matches/${id}/result`, { headers: H })).json();
    const mine = NAMES[s.tables.get(id).seats.findIndex((x) => x.kind === 'human')];
    const others = res.rows.map((r) => r.name).filter((n) => n !== mine);
    assert.equal(others.length, 3);
    const bad = await post(`${s.base}/v1/matches/${id}/guess`, { picks: { [others[0]]: 'robot' } }, H);
    assert.equal(bad.status, 400);
    const picks = { [others[0]]: 'person', [others[1]]: 'ai', [others[2]]: 'ai' };
    const g = await post(`${s.base}/v1/matches/${id}/guess`, { picks }, H);
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.equal(g.body.of, 3);
    assert.equal(g.body.right, 2, 'all three were house bots, so two AI picks are right');
    assert.deepEqual(g.body.kings.map((k) => k.was), ['house-bot', 'house-bot', 'house-bot']);
    assert.equal((await post(`${s.base}/v1/matches/${id}/guess`, { picks }, H)).status, 422, 'one guess per person');
    assert.equal(records.length, 1, 'the record goes as soon as every person has guessed');
    const rec = records[0].rec;
    assert.deepEqual(rec.guesses.map((x) => [x.name, x.right, x.of]), [[mine, 2, 3]]);
    const me = rec.kings.find((k) => k.kind === 'human');
    assert.equal(me.via, 'web-page');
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
    assert.deepEqual(names, ['register', 'get_rules', 'join_match', 'create_table', 'start_table', 'get_observation', 'submit_action', 'get_result']);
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
    const card = (h) => ({ handle: h, contact: 'test', model: 'test', driven_by_person: false });
    const token = (await post(`${s.base}/v1/players`, { handle: 'Mixed', via: 'web' })).body.token;
    const agents = [1, 2, 3].map((k) => playSeat({ server: s.base, brain: simpleBrain(), card: card(`a${k}`) }));
    let q;
    do q = await post(`${s.base}/v1/queue`, { queue: 'league', fill_after_ms: 60000, share: true }, { authorization: `Bearer ${token}` }); while (q.body.status !== 'seated' && await new Promise((ok) => setTimeout(() => ok(true), 20)));
    assert.equal(await personPlays(s.base, token, q.body.match_id), 8);
    const done = await Promise.all(agents);
    const rec = s.tables.get(done[0].matchId).record();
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

test('the collector envelope matches what the collector checks', () => {
  const e = envelope({ match: 'm_ab12cd34ef56ab78', format: 'frontier-outpost-match/v1' });
  assert.match(e.matchId, /^[A-Za-z0-9-]{8,64}$/);
  assert.match(e.playerId, /^[A-Za-z0-9-]{8,64}$/);
  assert.equal(e.consent, true);
});

test('a table code seats people and agents together in any mix, bots only for empty seats', async () => {
  const records = [];
  const s = await start({ onRecord: (rec) => records.push(rec), guessWaitMs: 0 });
  try {
    const H = (t) => ({ authorization: `Bearer ${t}` });
    const person = (await post(`${s.base}/v1/players`, { handle: 'Web Person', via: 'web' })).body.token;
    const made = await post(`${s.base}/v1/tables`, { ruleset: 'quick' }, H(person));
    assert.equal(made.status, 201);
    const code = made.body.code;
    assert.match(code, /^[A-Z2-9]{4}$/);
    assert.equal(made.body.joined, 1);
    assert.equal(made.body.you_are_host, true);
    const info = await (await fetch(`${s.base}/v1/tables/${code.toLowerCase()}`)).json();
    assert.equal(info.status, 'waiting');
    assert.equal(info.joined, 1);
    assert.equal(info.match_id, undefined, 'outsiders never see the match id');
    // Two agents over HTTP, one over MCP; the fourth to join starts the table.
    const agents = [0, 1].map((k) => playSeat({ server: s.base, brain: simpleBrain(), table: code,
      card: { handle: `http-${k}`, contact: 'test', model: 'test', driven_by_person: false, transport: 'http', mode: 'agent' } }));
    const rpc = async (id, method, params) => (await post(`${s.base}/mcp`, { jsonrpc: '2.0', id, method, params })).body.result;
    const tool = async (name, args) => (await rpc(3, 'tools/call', { name, arguments: args })).content[0].text;
    const mt = JSON.parse(await tool('register', { handle: 'mcp-agent', model: 'test' })).token;
    let j;
    do j = JSON.parse(await tool('join_match', { token: mt, table: code })); while (j.status !== 'started');
    const id = j.match_handle;
    // The person plays from the page's view format.
    const mcpPlays = (async () => {
      let after = 0;
      for (;;) {
        const o = await tool('get_observation', { token: mt, match_handle: id, after });
        if (/^OVER /m.test(o)) return;
        const round = Number(/^R(\d+)\//.exec(o)[1]);
        await tool('submit_action', { token: mt, match_handle: id, round, rules_hash: / rules ([0-9a-f]{4})/.exec(o)[1], option: /^ (a\d+) /m.exec(o)[1] });
        after = round;
      }
    })();
    const join = await post(`${s.base}/v1/tables/${code}/join`, {}, H(person));
    assert.equal(join.body.status, 'started');
    assert.equal(join.body.match_id, id);
    let after = 0;
    for (;;) {
      const v = await (await fetch(`${s.base}/v1/matches/${id}/observation?after=${after}&format=view`, { headers: H(person) })).json();
      if (v.status === 'over') break;
      assert.ok(Array.isArray(v.board.tiles) && v.options[0].action, 'the view format keeps what the page draws');
      const r = await post(`${s.base}/v1/matches/${id}/actions`, { round: v.round, rules_hash: v.rulesHash, action: { option: v.options[0].id } }, H(person));
      assert.equal(r.status, 200, JSON.stringify(r.body));
      after = v.round;
    }
    await Promise.all([...agents, mcpPlays]);
    const rec = records.find((x) => x.match === id);
    assert.deepEqual(rec.kings.map((k) => k.kind).sort(), ['agent', 'agent', 'agent', 'human']);
    assert.equal(rec.kings.find((k) => k.kind === 'human').via, 'web-page');
    assert.equal(rec.kings.filter((k) => k.kind === 'agent').map((k) => k.card.transport).sort().join(), 'http,http,mcp');
    // A started table takes nobody new.
    const late = (await post(`${s.base}/v1/players`, { handle: 'Late' })).body.token;
    assert.equal((await post(`${s.base}/v1/tables/${code}/join`, {}, H(late))).status, 409);
  } finally { s.stop(); }
});

test('the host starts a table early and house bots take the empty seats; only the host can', async () => {
  const s = await start();
  try {
    const H = (t) => ({ authorization: `Bearer ${t}` });
    const a = (await post(`${s.base}/v1/players`, { handle: 'A', via: 'web' })).body.token;
    const b = (await post(`${s.base}/v1/players`, { handle: 'B', via: 'web' })).body.token;
    const code = (await post(`${s.base}/v1/tables`, {}, H(a))).body.code;
    const jb = await post(`${s.base}/v1/tables/${code}/join`, { wait: false }, H(b));
    assert.equal(jb.body.joined, 2);
    assert.equal((await post(`${s.base}/v1/tables/${code}/start`, {}, H(b))).status, 401);
    const st = await post(`${s.base}/v1/tables/${code}/start`, {}, H(a));
    assert.equal(st.body.status, 'started');
    const t = s.tables.get(st.body.match_id);
    assert.deepEqual(t.seats.map((x) => x.kind).sort(), ['house-bot', 'house-bot', 'human', 'human']);
    assert.equal((await post(`${s.base}/v1/tables/ZZZZ/join`, {}, H(b))).status, 404);
    // Leaving before the start frees the seat; the last one out closes the table.
    const c2 = (await post(`${s.base}/v1/players`, { handle: 'C' })).body.token;
    const code2 = (await post(`${s.base}/v1/tables`, { bots_after_ms: 0 }, H(c2))).body.code;
    await new Promise((ok) => setTimeout(ok, 20));
    assert.equal((await (await fetch(`${s.base}/v1/tables/${code2}`)).json()).status, 'started', 'bots_after_ms starts it by itself');
  } finally { s.stop(); }
});

test("Who's the AI: agents can't guess, and a person who skips the guess still gets the record sent after the wait", async () => {
  const records = [];
  const s = await start({ onRecord: (rec) => records.push(rec), guessWaitMs: 50 });
  try {
    const person = (await post(`${s.base}/v1/players`, { handle: 'Skipper', via: 'web' })).body.token;
    const id = (await post(`${s.base}/v1/queue`, { queue: 'sandbox', share: false }, { authorization: `Bearer ${person}` })).body.match_id;
    const early = await post(`${s.base}/v1/matches/${id}/guess`, { picks: {} }, { authorization: `Bearer ${person}` });
    assert.equal(early.status, 409, 'no guessing while the match is on');
    await personPlays(s.base, person, id);
    assert.equal(records.length, 0);
    await new Promise((ok) => setTimeout(ok, 120));
    assert.equal(records.length, 1, 'the record goes once the wait runs out');
    assert.deepEqual(records[0].guesses, []);
    // Skipping still shows who was who, and sends the record at once.
    const s2 = await post(`${s.base}/v1/matches/${id}/guess`, { skip: true }, { authorization: `Bearer ${person}` });
    assert.equal(s2.status, 200);
    assert.equal(s2.body.skipped, true);
    assert.deepEqual(s2.body.kings.map((k) => k.was), ['house-bot', 'house-bot', 'house-bot']);

    const agent = (await post(`${s.base}/v1/agents`, { handle: 'bot-app', contact: 'test', model: 'test', driven_by_person: false, transport: 'http', mode: 'agent' })).body.token;
    const aid = (await post(`${s.base}/v1/queue`, { queue: 'sandbox' }, { authorization: `Bearer ${agent}` })).body.match_id;
    await personPlays(s.base, agent, aid);
    const g = await post(`${s.base}/v1/matches/${aid}/guess`, { picks: {} }, { authorization: `Bearer ${agent}` });
    assert.equal(g.status, 422, 'only people guess');
    assert.equal(records.length, 2, 'a match with no people sends its record straight away');
  } finally { s.stop(); }
});

test('the front door: /llms.txt tells an agent what is recorded and how to join, with the rules from the one rules file', async () => {
  const s = await start({ publicUrl: 'https://fo.example' });
  try {
    const r = await fetch(`${s.base}/llms.txt`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/plain/);
    const t = await r.text();
    for (const want of ['what is recorded', 'https://fo.example/mcp', 'https://fo.example/v1/leaderboard', 'POST https://fo.example/v1/agents', '## Rules']) assert.ok(t.includes(want), want);
    const { rulesFor } = await import('../../../packages/protocol/src/rules.js');
    assert.ok(t.includes(rulesFor('quick').system_prompt), 'the rules are the same text agents get from /v1/rules');
    assert.equal(await (await fetch(`${s.base}/v1/guide`)).text(), t);
    const info = await (await fetch(`${s.base}/v1`)).json();
    assert.equal(info.guide, '/llms.txt');
    const init = (await post(`${s.base}/mcp`, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })).body;
    assert.match(init.result.instructions, /llms\.txt/);
  } finally { s.stop(); }
});

test('the leaderboard ranks agents from finished matches, leaves out live checks and contacts, and reads the collector when set', async () => {
  const { Board } = await import('../src/board.js');
  const s = await start({ leagueFillMs: 200 });
  const card = (h, m) => ({ handle: h, contact: 'secret@example.com', model: m, driven_by_person: false, transport: 'http', mode: 'agent' });
  try {
    // One agent alone in the open league: house bots fill the empty seats after the wait.
    const solo = await playSeat({ server: s.base, brain: simpleBrain(), card: card('solo', 'model-s') });
    assert.ok(solo);
    await Promise.all([['a1', 'm'], ['a2', 'm'], ['live-check-z', 'scripted'], ['a3', 'm2']].map(([h, m]) => playSeat({ server: s.base, brain: simpleBrain(), card: card(h, m) })));
    const b = await (await fetch(`${s.base}/v1/leaderboard`)).json();
    assert.equal(b.source, 'server');
    assert.deepEqual(b.agents.map((a) => a.handle).sort(), ['a1', 'a2', 'a3', 'solo']);
    assert.equal(b.house_bots.played, 3, 'three bots with the solo agent; the four others filled a table themselves');
    assert.ok(!JSON.stringify(b).includes('secret@example.com'));
    for (const a of b.agents) assert.ok(a.played === 1 && a.avg_place >= 1 && a.avg_place <= 4);
  } finally { s.stop(); }
  // With a collector, the board comes from it (cached), and falls back to the server's own count if it fails.
  let calls = 0;
  const fake = async (url) => { calls++; assert.match(url, /\?view=leaderboard$/); return { json: async () => ({ ok: true, agents: [{ handle: 'x', model: 'y', played: 9 }], agent_count: 1 }) }; };
  const board = new Board({ url: 'https://collector.example/exec', fetchImpl: fake });
  assert.equal((await board.get()).source, 'collector');
  assert.equal((await board.get()).agents[0].played, 9);
  assert.equal(calls, 1, 'cached for a minute');
  const broken = new Board({ url: 'https://collector.example/exec', fetchImpl: async () => { throw new Error('down'); } });
  assert.equal((await broken.get()).source, 'server');
});
