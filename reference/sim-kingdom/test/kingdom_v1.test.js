import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, tileOf, fairBlockV1, seatOf, board } from '../engine_v1.js';
import { KINGDOM_V1, KINGDOM_WAVE1 } from '../config_v1.js';
import { runMatchV1 } from '../match_v1.js';

const quiet = { ...KINGDOM_V1, troubleMode: 'off' };
const T = (l) => tileOf(l);
// K1..K4 are seats 0..3. Start a quiet match at a chosen round (so the next step is round+1).
function at(round = 0, config = quiet) {
  const s = createMatch({ config, seed: 5, schedule: { events: [], bounties: [] } });
  s.round = round;
  for (const p of s.players) { p.grain = 12; p.gold = 8; }
  return s;
}
const go = (s, acts) => step(beginRound(s), acts);

test('board is 9x9, rotation-symmetric, Throne at E5', () => {
  const b = board(KINGDOM_V1);
  assert.equal(b.n, 9);
  assert.equal(b.throne, T('E5'));
  assert.deepEqual(b.castles, ['B2', 'H2', 'H8', 'B8'].map(T));
});

test('neutral claim: strength 2 vs 0 succeeds and costs 1 Grain; two claims are a standoff', () => {
  let s = at(); s.players[0].grain = 5;
  let { state } = go(s, [{ act: 'claim', tile: T('A2') }]);
  assert.equal(state.owner[T('A2')], 0);
  assert.equal(state.players[0].grain, 5 - 1 + 3 - 1); // cost 1, income 3, upkeep floor(3/2)
  s = at(); s.owner[T('D2')] = 0; s.owner[T('F2')] = 1;
  ({ state } = go(s, [{ act: 'claim', tile: T('E2') }, { act: 'claim', tile: T('E2') }]));
  assert.equal(state.owner[T('E2')], -1);
});

test('enemy plain 2 v 1 falls; village 2 v 2 bounces in era 2 and falls in era 3; mercenaries 4 v 2 win', () => {
  let s = at(); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1;
  let { state } = go(s, [{}, { act: 'claim', tile: T('D2') }]);
  assert.equal(state.owner[T('D2')], 1);
  s = at(10); s.owner[T('D3')] = 0; s.owner[T('D2')] = 1;
  ({ state } = go(s, [{}, { act: 'claim', tile: T('D3') }]));
  assert.equal(state.owner[T('D3')], 0, 'era 2 tie bounces');
  s = at(17); s.owner[T('D3')] = 0; s.owner[T('D2')] = 1;
  ({ state } = go(s, [{}, { act: 'claim', tile: T('D3') }]));
  assert.equal(state.owner[T('D3')], 1, 'era 3 tie goes to the attacker');
  s = at(10); s.owner[T('D3')] = 0; s.owner[T('D2')] = 1; s.players[1].mercUntil = 15;
  ({ state } = go(s, [{}, { act: 'claim', tile: T('D3'), mercs: true }]));
  assert.equal(state.owner[T('D3')], 1);
});

test('Throne: fortified holder 3 v supported attack 3 holds in era 2, falls in era 3; sabotage strips it', () => {
  const setup = (r) => { const s = at(r); s.owner[T('E5')] = 2; s.owner[T('D5')] = 0; s.owner[T('E4')] = 3; s.fortUntil[T('E5')] = r + 1; return s; };
  let { state } = go(setup(10), [{ act: 'claim', tile: T('E5') }, {}, {}, { act: 'support', king: 0, tile: T('E5') }]);
  assert.equal(state.owner[T('E5')], 2);
  ({ state } = go(setup(17), [{ act: 'claim', tile: T('E5') }, {}, {}, { act: 'support', king: 0, tile: T('E5') }]));
  assert.equal(state.owner[T('E5')], 0);
  ({ state } = go(setup(10), [{ act: 'claim', tile: T('E5') }, {}, {}, { act: 'scheme', kind: 'sabotage', tile: T('E5') }]));
  assert.equal(state.owner[T('E5')], 0, '2 v 0 after sabotage');
});

test('upkeep is floor(n/2), floor(2n/3) in era 3; a shortfall deserts the farthest tile', () => {
  let s = at(); for (const l of ['A1', 'A2', 'D2']) s.owner[T(l)] = 0; // 6 tiles, n = 5
  s.players[0].grain = 0;
  let { state, events } = go(s, []); // income: castle 1 + 2 farms = 3 grain; upkeep floor(5/2) = 2
  assert.equal(state.players[0].grain, 1);
  s = at(16); for (const l of ['A1', 'A2', 'D2']) s.owner[T(l)] = 0; s.players[0].grain = 0;
  ({ state, events } = go(s, [])); // era 3: floor(10/3) = 3, pays all 3
  assert.equal(state.players[0].grain, 0);
  s = at(16); for (const l of ['A1', 'A2', 'D2', 'A4', 'B4']) s.owner[T(l)] = 0; s.players[0].grain = 0;
  ({ state, events } = go(s, [])); // n = 7: upkeep 4 > 3 income -> desertion
  assert.ok(events.some((e) => e.type === 'desertion' && e.actor === 0));
});

test('cut-off tiles produce nothing and turn neutral after two isolated round-ends', () => {
  let s = at(); s.owner[T('G9')] = 0;
  let { state } = go(s, []);
  assert.equal(state.owner[T('G9')], 0);
  ({ state } = go(state, []));
  assert.equal(state.owner[T('G9')], -1);
});

test('betrayal: a claim on a pact partner is detected, voids the pact and is counted; the Throne is above oaths', () => {
  let s = at(); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1; s.owner[T('F2')] = 1; // both connected to their castles
  let { state } = go(s, [{ signal: { type: 'pact', king: 1, pact: 'TRUCE' } }]);
  const id = state.offers[0].id;
  ({ state } = go(state, [{}, { accept: [id] }]));
  assert.equal(state.pacts.length, 1);
  const r = go(state, [{}, { act: 'claim', tile: T('D2') }]);
  assert.equal(r.state.pacts.length, 0);
  assert.equal(r.state.players[1].oaths, 1);
  s = at(10); s.owner[T('E5')] = 0; s.owner[T('D5')] = 0; s.owner[T('E4')] = 1;
  s.pacts.push({ id: 99, type: 'TRUCE', a: 0, b: 1, start: 10, end: 13 });
  const t = go(s, [{}, { act: 'claim', tile: T('E5') }]);
  assert.equal(t.state.players[1].oaths, 0);
});

test('coronation: holding the Throne at 3 consecutive era-3 round-ends wins at once', () => {
  let s = at(16); for (const l of ['G7', 'F7', 'F6', 'F5', 'E5']) s.owner[T(l)] = 2; // connected to the castle at H8
  for (let i = 0; i < 3; i++) s = go(s, []).state;
  assert.equal(s.over, true); assert.equal(s.winner, 2); assert.equal(s.endReason, 'sudden'); assert.equal(s.round, 19);
});

test('wave 1 has no Court or Scheme and claims neutral villages directly', () => {
  const s = createMatch({ config: { ...KINGDOM_WAVE1, troubleMode: 'off' }, seed: 1, schedule: { events: [], bounties: [] } });
  s.owner[T('C3')] = 0;
  const r = go(s, [{ act: 'claim', tile: T('D3') }, { act: 'scheme', kind: 'waylay', king: 0 }]);
  assert.equal(r.state.owner[T('D3')], 0);
  assert.ok(r.events.some((e) => e.type === 'fizzled' && e.actor === 1));
});

test('fair block: every seat and every strategy gets each personal card once', () => {
  const blk = fairBlockV1(KINGDOM_V1, 4);
  for (let j = 0; j < 4; j++) {
    const ev = (k) => blk[k].events.filter((e) => e.personal)[j];
    assert.deepEqual([0, 1, 2, 3].map((k) => ev(k).target).sort(), [0, 1, 2, 3]);
    assert.deepEqual([0, 1, 2, 3].map((k) => [0, 1, 2, 3].find((i) => seatOf(i, k) === ev(k).target)).sort(), [0, 1, 2, 3]);
  }
  for (const sched of blk) assert.deepEqual(sched.events.filter((e) => e.personal).map((e) => e.target).sort(), [0, 1, 2, 3]);
});

test('determinism: same seed, same match', () => {
  const seats = ['expander', 'raider', 'betrayer', 'random'];
  const a = runMatchV1({ config: KINGDOM_V1, seed: 9, seats, keepLog: true });
  const b = runMatchV1({ config: KINGDOM_V1, seed: 9, seats, keepLog: true });
  assert.equal(JSON.stringify(a.log), JSON.stringify(b.log));
  assert.deepEqual(a.final, b.final);
});
