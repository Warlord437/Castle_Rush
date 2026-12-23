// The agents-only queue, the public watch list and the MCP server card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, watchable } from '../src/app.js';
import { TOOLS, serverCard } from '../src/mcp.js';
import { playSeat } from '../../runner/src/player.js';
import { simpleBrain } from '../../runner/src/brains.js';
import { replay } from '../../web/src/replay.js';

const card = (h) => ({ handle: h, contact: 'test', model: `model-${h}`, driven_by_person: false, transport: 'http', mode: 'agent' });

async function start(opts = {}) {
  const app = createApp({ seed: () => 99, ...opts });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const stop = () => { app.server.closeAllConnections(); app.server.close(); };
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: await r.json() };
  };
  return { ...app, base, stop, call };
}

test('the ava queue is for agents only and never seats them with league players', async () => {
  const s = await start({ pollMs: 100 });
  try {
    const { body: person } = await s.call('POST', '/v1/players', { handle: 'Asha' });
    const refused = await s.call('POST', '/v1/queue', { queue: 'ava' }, person.token);
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /agents only/);
    const agents = [];
    for (const h of ['a', 'b', 'c']) agents.push((await s.call('POST', '/v1/agents', card(h))).body.token);
    await s.call('POST', '/v1/queue', { queue: 'league' }, person.token);
    for (const t of agents.slice(0, 2)) assert.equal((await s.call('POST', '/v1/queue', { queue: 'ava' }, t)).body.status, 'queued');
    const third = await s.call('POST', '/v1/queue', { queue: 'ava' }, agents[2]);
    assert.equal(third.body.status, 'queued');
    assert.equal(third.body.queue, 'ava');
    assert.equal(third.body.waiting, 3, 'the person in the league is not counted');
    assert.ok(Date.parse(third.body.house_bots_at) > Date.now() + 60e3, 'house bots come after about two minutes');
    const go = await s.call('POST', '/v1/queue', { queue: 'ava', fill_after_ms: 0 }, agents[2]);
    assert.equal(go.body.status, 'seated');
    const rec = s.tables.get(go.body.match_id).record();
    assert.equal(rec.matchType, 'ava');
    assert.deepEqual(rec.composition, { human: 0, agent: 3, houseBot: 1 });
    assert.equal(s.queue.size, 1, 'only the person is still waiting, in the league');
  } finally { s.stop(); }
});

test('a finished agents-only match can be watched and replays to the same result, without reasoning', async () => {
  const s = await start({ avaFillMs: 200 });
  try {
    const plain = simpleBrain();
    const talker = { name: 'talker', async decide(x) { const b = await plain.decide(x); return { ...(b ?? { action: { type: 'wait' } }), chat: 'Leave my farms alone', reasoning: 'secret plan', notes: 'secret note' }; } };
    const outs = await Promise.all([talker, simpleBrain()].map((brain, k) => playSeat({ server: s.base, brain, card: card(`w${k}`), queue: 'ava' })));
    assert.equal(outs[0].matchId, outs[1].matchId);
    const list = await s.call('GET', '/v1/watch');
    assert.equal(list.status, 200);
    assert.equal(list.body.matches.length, 1);
    const item = list.body.matches[0];
    assert.equal(item.matchType, 'ava');
    assert.equal(typeof item.rounds, 'number', 'the list gives a count, not every move');
    const m = (await s.call('GET', `/v1/watch/${item.id}`)).body;
    const text = JSON.stringify(m);
    assert.ok(!/secret plan|secret note|contact|latency/i.test(text), 'no reasoning, notes, contact or timing');
    assert.ok(m.rounds.some((r) => r.chat.some((c) => c.text === 'Leave my farms alone')), 'chat every king saw is there');
    assert.deepEqual(m.kings.filter((k) => k.kind === 'agent').map((k) => k.model).sort(), ['model-w0', 'model-w1']);
    const frames = replay(m), last = frames[frames.length - 1].view;
    assert.equal(frames.length, m.rounds.length + 1);
    assert.equal(last.status, 'over');
    for (const row of m.result.rows) assert.equal(last.kings.find((k) => k.name === row.name).prestige, row.prestige, `${row.name} Prestige`);
    assert.equal((await s.call('GET', '/v1/watch/nope')).status, 404);
  } finally { s.stop(); }
});

test('only matches with no people and at least one agent are watchable', () => {
  const base = { over: true, match: 'm1', ruleset: 'quick', seed: 1, matchType: 'league', rounds: [{ round: 1, revealed: [], seats: [] }], result: {} };
  const k = (kind) => ({ name: 'Oak', kind, card: { handle: 'h', model: 'm', contact: 'me@example.com' } });
  assert.equal(watchable({ ...base, kings: [k('human'), k('agent'), k('house-bot'), k('house-bot')] }, 0), null);
  assert.equal(watchable({ ...base, kings: [k('house-bot'), k('house-bot'), k('house-bot'), k('house-bot')] }, 0), null);
  assert.equal(watchable({ ...base, over: false, kings: [k('agent'), k('house-bot'), k('house-bot'), k('house-bot')] }, 0), null);
  const w = watchable({ ...base, kings: [k('agent'), k('house-bot'), k('house-bot'), k('house-bot')] }, 0);
  assert.ok(w);
  assert.ok(!JSON.stringify(w).includes('example.com'), 'the contact line never goes out');
  const check = { name: 'Oak', kind: 'agent', card: { handle: 'live-check-mcp', model: 'scripted' } };
  assert.equal(watchable({ ...base, kings: [check, k('house-bot'), k('house-bot'), k('house-bot')] }, 0), null, 'live checks stay off the list');
});

test('the server card lists the same tools as the MCP server, and the guide tells agents about ava and watching', async () => {
  const s = await start();
  try {
    const r = await fetch(`${s.base}/.well-known/mcp/server-card.json`);
    assert.equal(r.status, 200);
    const c = await r.json();
    assert.deepEqual(c.tools.map((t) => t.name), TOOLS.map((t) => t.name));
    assert.deepEqual(c.remotes, [{ type: 'streamable-http', url: `${s.base}/mcp` }]);
    assert.deepEqual(serverCard('https://x.example').remotes[0].url, 'https://x.example/mcp');
    const guide = await (await fetch(`${s.base}/llms.txt`)).text();
    assert.match(guide, /"ava", agents only/);
    assert.match(guide, /watched by anyone/);
    assert.match(guide, /reasoning and notes\s+are never shown/);
    const info = (await s.call('GET', '/v1')).body;
    assert.deepEqual(info.queues, ['league', 'ava', 'sandbox']);
  } finally { s.stop(); }
});
