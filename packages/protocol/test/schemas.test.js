// P2.1 protocol schemas and the submit checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, valid } from '../src/validate.js';
import { OBSERVATION_JSON, OBSERVATION_TEXT, ACTION, ERROR, AGENT_CARD, ACCEPTED, STATUS_OF, ERROR_CODES } from '../src/schemas.js';
import { checkSubmit } from '../src/submit.js';
import { rulesFor } from '../src/rules.js';
import { createMatch, beginRound, step, observe } from '../../engine/engine_v1.js';
import { CONFIGS_FINAL } from '../../engine/config_v1.js';
import { BOTS_V1 } from '../../engine/bots_v1.js';
import { Rng } from '../../engine/rng.js';
import { buildView, toJSON, toText } from '../../engine/view.js';
import { optionsFor } from '../../engine/options.js';

const BOTS = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher', 'turtle'];
/** Open states (phase 'choose') along bot matches, with the log a server would keep. */
function* states(name, seeds = [1, 2, 3], stops = [1, 5, 9, 13, 17, 21]) {
  for (const seed of seeds) {
    let s = createMatch({ config: CONFIGS_FINAL[name], seed });
    const mems = [{}, {}, {}, {}], rngs = [0, 1, 2, 3].map((i) => new Rng(seed * 11 + i));
    const log = []; let revealed = [];
    while (!s.over) {
      s = beginRound(s);
      if (stops.includes(s.round)) yield { s, log: [...log], revealed };
      const acts = [0, 1, 2, 3].map((i) => BOTS_V1[BOTS[(seed + i) % BOTS.length]](observe(s, i), mems[i], rngs[i]));
      const res = step(s, acts); revealed = res.effective;
      log.push({ round: s.round, revealed, events: res.events });
      s = res.state;
    }
    yield { s, log, revealed };
  }
}

test('P2.1 every observation, JSON and text, matches its schema (both rulesets, every seat, the end state too)', () => {
  let n = 0, over = 0;
  for (const name of ['final', 'final-wave1']) {
    const rulesHash = rulesFor(name).rules_hash;
    for (const { s, log, revealed } of states(name)) for (let me = 0; me < 4; me++) {
      const v = buildView(s, me, { log, revealed, rulesHash, match: 'm1', deadlineAt: '2026-12-13T10:00:15.000Z', deadlineMs: 15000 });
      const j = JSON.parse(JSON.stringify(toJSON(v)));
      const e = validate(OBSERVATION_JSON, j);
      assert.deepEqual(e, [], `${name} r${s.round} seat ${me}: ${JSON.stringify(e.slice(0, 3))}`);
      assert.deepEqual(validate(OBSERVATION_TEXT, toText(v)), []);
      assert.ok(j.options.every((o) => !('action' in o)), 'engine indexes stay server-side');
      n++; if (j.status === 'over') over++;
    }
  }
  assert.ok(n >= 150 && over === 24);
});

const open = (name = 'final', seed = 2, round = 14) => {
  for (const x of states(name, [seed], [round])) return { ...x, rulesHash: rulesFor(name).rules_hash };
  throw new Error('no state');
};

test('P2.1 every option id is accepted, and the spelled-out action resolves to the same engine action', () => {
  for (const name of ['final', 'final-wave1']) for (const round of [3, 14, 20]) {
    const { s, rulesHash } = open(name, 3, round);
    for (let me = 0; me < 4; me++) {
      const options = optionsFor(s, me);
      for (const o of options) {
        const r1 = checkSubmit({ round: s.round, rules_hash: rulesHash, action: { option: o.id } }, { state: s, me, options, rulesHash });
        assert.ok(r1.ok, JSON.stringify(r1));
        assert.deepEqual(r1.action, o.action);
        const spelled = { type: o.type, ...(o.tile ? { tile: o.tile } : {}), ...(o.king ? { king: o.king } : {}), ...(o.action.mercs ? { mercs: true } : {}), ...(o.action.bid != null ? { bid: o.action.bid } : {}), ...(o.action.kind ? { kind: o.action.kind } : {}) };
        const r2 = checkSubmit({ round: s.round, rules_hash: rulesHash, action: spelled }, { state: s, me, options, rulesHash });
        assert.ok(r2.ok, `${JSON.stringify(spelled)} ${JSON.stringify(r2)}`);
        assert.deepEqual(r2.action, o.action);
      }
    }
  }
});

test('P2.1 each refusal has the right code, status and an ERROR-shaped body', () => {
  const { s, rulesHash } = open();
  const options = optionsFor(s, 0), ctx = { state: s, me: 0, options, rulesHash };
  const ok = { round: s.round, rules_hash: rulesHash, action: { option: 'a1' } };
  const cases = [
    [{ ...ok, action: undefined }, 'bad_schema'],
    [{ ...ok, chat: 'x'.repeat(101) }, 'bad_schema'],
    [{ ...ok, surprise: 1 }, 'bad_schema'],
    [{ ...ok, action: { option: 'a1', type: 'wait' } }, 'bad_schema'],
    [{ ...ok, chat: 'K2 is a bot' }, 'bad_schema'],
    [{ ...ok, round: s.round + 1 }, 'wrong_round'],
    [{ ...ok, rules_hash: '0000' }, 'rules_mismatch'],
    [{ ...ok, action: { option: 'a999' } }, 'illegal'],
    [{ ...ok, action: { type: 'claim', tile: 'I9' } }, 'illegal'],
    [{ ...ok, action: { type: 'raid', king: 'Oak' } }, 'illegal'],
    [{ ...ok, answers: [{ offer: 'o9999', reply: 'accept' }] }, 'illegal'],
    [{ ...ok, signal: { type: 'stance', king: 'Oak', stance: 'ally' } }, 'illegal'],
  ];
  for (const [body, code] of cases) {
    const r = checkSubmit(body, ctx);
    assert.equal(r.ok, false, code);
    if (r.ok) continue;
    assert.equal(r.body.error, code, JSON.stringify(r.body));
    assert.equal(r.status, STATUS_OF[code]);
    assert.deepEqual(validate(ERROR, r.body), [], JSON.stringify(r.body).slice(0, 200));
    if (code === 'illegal' && r.body.legal) assert.equal(r.body.legal.length, options.length);
  }
  const over = checkSubmit(ok, { ...ctx, state: { ...s, over: true } });
  assert.equal(!over.ok && over.body.error, 'match_over');
  assert.deepEqual(Object.keys(STATUS_OF).sort(), [...ERROR_CODES].sort());
});

test('P2.1 signals, answers, chat and notes go where they belong', () => {
  const { s, rulesHash } = open('final', 2, 5);
  const options = optionsFor(s, 1), ctx = { state: s, me: 1, options, rulesHash };
  const base = { round: s.round, rules_hash: rulesHash, action: { type: 'harvest' }, chat: 'Spruce, peace on the river?', notes: 'remember Spruce', reasoning: 'why not' };
  const stance = checkSubmit({ ...base, signal: { type: 'stance', king: 'Spruce', stance: 'ally' } }, ctx);
  assert.ok(stance.ok); if (!stance.ok) return;
  assert.deepEqual(stance.action, { act: 'harvest', signal: { type: 'stance', king: 2, stance: 'ally' } });
  assert.deepEqual(stance.log, { option: options.find((o) => o.type === 'harvest').id, chat: base.chat, notes: base.notes, reasoning: 'why not', shown: null, tile: null });
  const pact = checkSubmit({ ...base, signal: { type: 'pact', pact: 'non_aggression', king: 'Rowan' } }, ctx);
  assert.ok(pact.ok && pact.action.signal.pact === 'NON_AGGRESSION' && pact.action.signal.king === 3);
  const ping = checkSubmit({ ...base, signal: { type: 'ping', kind: 'attack', tile: 'E5' } }, ctx);
  assert.ok(ping.ok && !('signal' in ping.action) && ping.log.shown.text === 'attack E5');
  assert.ok(valid(ACTION, base) && !valid(ACTION, { ...base, notes: 'x'.repeat(501) }) && !valid(ACTION, { ...base, reasoning: 'x'.repeat(2001) }));
});

test('P2.1 agent card, accepted body and the validator itself', () => {
  assert.ok(valid(AGENT_CARD, { handle: 'river-fox', contact: 'ops@example.org', model: 'some-model', model_version: '2026-11', driven_by_person: false }));
  assert.ok(!valid(AGENT_CARD, { handle: 'x', model: 'm' }));
  assert.ok(valid(ACCEPTED, { status: 'accepted', round: 3, action: 'HARVEST', deadline_at: '2026-12-13T10:00:15.000Z' }));
  const S = { $defs: { n: { type: 'integer', minimum: 1 } }, type: 'object', properties: { a: { $ref: '#/$defs/n' }, b: { anyOf: [{ type: 'string' }, { type: 'null' }] } }, required: ['a'], additionalProperties: false };
  assert.deepEqual(validate(S, { a: 2, b: null }), []);
  assert.deepEqual(validate(S, { a: 0, c: 1 }).map((e) => e.message), ['below 1', 'unknown field']);
  assert.equal(validate(S, { a: 1.5 })[0].message, 'expected integer, got number');
});
