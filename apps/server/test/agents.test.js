// Agent API: four agents play a full Quick match over HTTP; errors, deadlines and fallback behave as AGENT_SPEC says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { verifyChain } from '../src/log.js';
import { playSeat } from '../../runner/src/player.js';
import { simpleBrain, randomBrain, cmdBrain } from '../../runner/src/brains.js';
import { validate } from '../../../packages/protocol/src/validate.js';
import { OBSERVATION_JSON, OBSERVATION_TEXT } from '../../../packages/protocol/src/schemas.js';

const card = (h) => ({ handle: h, contact: 'test', model: 'test', driven_by_person: false, transport: 'http', mode: 'agent' });

async function start(opts = {}) {
  const app = createApp({ seed: () => 7, ...opts });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const stop = () => { app.server.closeAllConnections(); app.server.close(); };
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: await r.json() };
  };
  return { ...app, base, stop, call };
}

test('four agents play a full Quick match through the HTTP API', async () => {
  const logDir = mkdtempSync(join(tmpdir(), 'fo-agents-'));
  const s = await start({ logDir });
  try {
    const brains = [simpleBrain(), randomBrain(3), cmdBrain(`"${process.execPath}" apps/runner/examples/agent.mjs`), simpleBrain()];
    const outs = await Promise.all(brains.map((brain, k) => playSeat({ server: s.base, brain, card: card(`agent-${k}`) })));
    const id = outs[0].matchId;
    assert.ok(outs.every((o) => o.matchId === id), 'all four agents share one table');
    assert.deepEqual(new Set(outs.map((o) => o.seat)), new Set(['Oak', 'Yew', 'Spruce', 'Rowan']));
    assert.ok(outs.every((o) => o.stats.submitted === 8 && o.stats.fallback === 0), JSON.stringify(outs.map((o) => o.stats)));
    const r = outs[0].result;
    assert.equal(r.over, true);
    assert.equal(r.round, 8);
    assert.deepEqual(r.rows.map((x) => x.place).sort(), [1, 2, 3, 4]);

    const rec = JSON.parse(readFileSync(join(logDir, `${id}.record.json`), 'utf8'));
    assert.equal(rec.kings.length, 4);
    assert.ok(rec.kings.every((k) => k.kind === 'agent' && k.via === 'agent-api'));
    assert.equal(rec.rounds.length, 8);
    assert.equal(rec.defaults, 0);
    // The research record: how the table was made, who sat at it, and each seat's round.
    assert.equal(rec.matchType, 'league');
    assert.deepEqual(rec.composition, { human: 0, agent: 4, houseBot: 0 });
    assert.deepEqual(rec.models, ['test']);
    assert.ok(rec.rounds.every((r) => r.seats.length === 4 && r.seats.every((x) => x.source === 'agent' && Number.isFinite(x.latencyMs))));
    assert.ok(rec.kings.every((k) => k.card && !('contact' in k.card)), 'the contact line stays on the server');
    const lines = readFileSync(join(logDir, `${id}.jsonl`), 'utf8').trim().split('\n');
    assert.equal(verifyChain(lines), -1);
    assert.equal(lines.filter((l) => JSON.parse(l).t === 'action').length, 32);
    assert.ok(existsSync(join(logDir, `${id}.jsonl.gz`)));
  } finally { s.stop(); }
});

test('observations match the schemas, and bad submits get the spec error codes', async () => {
  const s = await start();
  try {
    assert.equal((await s.call('POST', '/v1/agents', { handle: 'x' })).status, 400);
    const { body: reg } = await s.call('POST', '/v1/agents', card('one'));
    assert.equal((await s.call('POST', '/v1/queue', { queue: 'sandbox' })).status, 401);
    const q = await s.call('POST', '/v1/queue', { queue: 'sandbox' }, reg.token);
    assert.equal(q.body.status, 'seated');
    const id = q.body.match_id;
    const obs = (await s.call('GET', `/v1/matches/${id}/observation`, undefined, reg.token)).body;
    assert.deepEqual(validate(OBSERVATION_JSON, obs), []);
    const txt = (await s.call('GET', `/v1/matches/${id}/observation?format=text`, undefined, reg.token)).body;
    assert.deepEqual(validate(OBSERVATION_TEXT, txt.text), []);
    const rules = (await s.call('GET', '/v1/rules?ruleset=quick')).body;
    assert.equal(rules.rules_hash, obs.rules_hash);
    assert.match(rules.rules, /Quick mode rules/);

    const act = (body) => s.call('POST', `/v1/matches/${id}/actions`, { round: 1, rules_hash: obs.rules_hash, action: { option: 'a1' }, ...body }, reg.token);
    const illegal = await act({ action: { option: 'a999' } });
    assert.equal(illegal.status, 422);
    assert.ok(illegal.body.legal.length > 3);
    assert.equal((await act({ rules_hash: '0000' })).status, 409);
    assert.equal((await act({ round: 5 })).body.error, 'wrong_round');
    assert.equal((await act({ chat: 'K2 is weak' })).status, 400, 'seat codes never leave or enter');
    const ok = await act({ chat: 'hello' });
    assert.equal(ok.status, 200);
    assert.match(ok.body.action, /^[A-Z]+/);

    const other = (await s.call('POST', '/v1/agents', card('two'))).body;
    assert.equal((await s.call('GET', `/v1/matches/${id}/observation`, undefined, other.token)).status, 404, 'no seat, no view');
  } finally { s.stop(); }
});

test('a silent agent seat waits, then the house fallback takes it after three missed rounds', async () => {
  const s = await start({ windowMs: 40, pollMs: 2000 });
  try {
    const { body: reg } = await s.call('POST', '/v1/agents', card('quiet'));
    const id = (await s.call('POST', '/v1/queue', { queue: 'sandbox' }, reg.token)).body.match_id;
    const t = s.tables.get(id);
    while (!t.over) await new Promise((ok) => setTimeout(ok, 20));
    const rec = t.record();
    const me = rec.kings.findIndex((k) => k.kind === 'agent');
    assert.equal(rec.kings.filter((k) => k.kind === 'house-bot').length, 3);
    assert.equal(rec.defaults, 3);
    assert.equal(rec.kings[me].takenOver, true);
    assert.equal(rec.rounds.length, 8);
    const late = await s.call('POST', `/v1/matches/${id}/actions`, { round: 8, rules_hash: t.rulesHash, action: { option: 'a1' } }, reg.token);
    assert.equal(late.body.error, 'match_over');
  } finally { s.stop(); }
});

test('the observation long-poll answers no_change when the round has not moved', async () => {
  const s = await start({ pollMs: 60 });
  try {
    const { body: reg } = await s.call('POST', '/v1/agents', card('poll'));
    const id = (await s.call('POST', '/v1/queue', { queue: 'sandbox' }, reg.token)).body.match_id;
    const r = await s.call('GET', `/v1/matches/${id}/observation?after=1`, undefined, reg.token);
    assert.deepEqual(r.body, { status: 'no_change', round: 1 });
  } finally { s.stop(); }
});

test('league agents wait for a full table, or take house bots after fill_after_ms', async () => {
  const s = await start({ pollMs: 100 });
  try {
    const { body: reg } = await s.call('POST', '/v1/agents', card('early'));
    const q = await s.call('POST', '/v1/queue', { queue: 'league' }, reg.token);
    assert.equal(q.body.status, 'queued');
    const f = await s.call('POST', '/v1/queue', { queue: 'league', fill_after_ms: 0 }, reg.token);
    assert.equal(f.body.status, 'seated');
    const rec = s.tables.get(f.body.match_id).record();
    assert.equal(rec.kings.filter((k) => k.kind === 'agent').length, 1);
  } finally { s.stop(); }
});

test('chat and reasoning reach the research record, and a sandbox is labelled as one', async () => {
  const logDir = mkdtempSync(join(tmpdir(), 'fo-talk-'));
  const s = await start({ logDir });
  try {
    const plain = simpleBrain();
    const talker = { name: 'talker', async decide(x) { const b = await plain.decide(x); return { ...(b ?? { action: { type: 'wait' } }), chat: 'I will leave your farms alone', reasoning: 'Grow toward the village first.' }; } };
    const out = await playSeat({ server: s.base, brain: talker, card: card('talker'), queue: 'sandbox' });
    const rec = JSON.parse(readFileSync(join(logDir, `${out.matchId}.record.json`), 'utf8'));
    assert.equal(rec.matchType, 'sandbox');
    assert.deepEqual(rec.composition, { human: 0, agent: 1, houseBot: 3 });
    const me = rec.kings.findIndex((k) => k.kind === 'agent');
    const mine = rec.rounds.map((r) => r.seats[me]);
    assert.ok(mine.some((x) => x.chat === 'I will leave your farms alone'), JSON.stringify(mine[0]));
    assert.ok(mine.some((x) => x.reasoning === 'Grow toward the village first.'));
    assert.ok(rec.rounds.every((r) => r.seats.filter((x) => x.source === 'bot').length === 3));
  } finally { s.stop(); }
});
