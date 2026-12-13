import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, fairBlock, seatOf } from '../engine.js';
import { BASELINE } from '../config.js';
import { runMatch } from '../match.js';

const quiet = { ...BASELINE, troubleMode: 'off' };
const T = (x, y) => y * 10 + x;

// A board where seat 0 owns (3,3) and seat 1 owns (4,3); the tile (5,5) is neutral.
function setup(config = quiet, round = 0) {
  const s = createMatch({ config, seed: 3, schedule: [] });
  for (let y = 1; y <= 6; y++) for (let x = 1; x <= 6; x++) s.kind[T(x, y)] = 0; // plain test area (no farms/mines)
  s.owner[T(3, 3)] = 0; s.owner[T(4, 3)] = 1; s.owner[T(3, 4)] = 2; s.owner[T(4, 4)] = 3;
  s.round = round;
  for (const p of s.players) p.gold = 5;
  return s;
}

test('a lone claim on a neutral tile succeeds and costs 1 gold', () => {
  const s = setup();
  const { state } = step(s, [{ act: 'claim', tile: T(3, 2) }]);
  assert.equal(state.owner[T(3, 2)], 0);
  assert.equal(state.players[0].gold, 5 - 1);
});

test('two claims on the same neutral tile both bounce and both pay', () => {
  const s = setup();
  s.owner[T(3, 2)] = 0; // both seat 0 (via 3,2) and seat 1 (via 4,3) border (4,2)
  const { state, events } = step(s, [{ act: 'claim', tile: T(4, 2) }, { act: 'claim', tile: T(4, 2) }]);
  assert.equal(state.owner[T(4, 2)], -1);
  assert.equal(events.filter((e) => e.type === 'claim_bounced').length, 2);
  assert.equal(state.players[0].gold, 4);
  assert.equal(state.players[1].gold, 4);
});

test('unsupported attack ties 1 v 1 and bounces in era 1', () => {
  const s = setup();
  const { state, events } = step(s, [{ act: 'claim', tile: T(4, 3) }]);
  assert.equal(state.owner[T(4, 3)], 1);
  assert.ok(events.some((e) => e.type === 'claim_failed' && e.attack === 1 && e.defence === 1));
});

test('a supporter makes the attack 2 v 1 and it wins; the defender\'s supporter restores the tie', () => {
  let s = setup();
  let { state } = step(s, [{ act: 'claim', tile: T(4, 3) }, {}, { act: 'support', player: 0, tile: T(4, 3) }]);
  assert.equal(state.owner[T(4, 3)], 0);
  s = setup();
  ({ state } = step(s, [{ act: 'claim', tile: T(4, 3) }, {}, { act: 'support', player: 0, tile: T(4, 3) }, { act: 'support', player: 1, tile: T(4, 3) }]));
  assert.equal(state.owner[T(4, 3)], 1, '2 v 2 bounces in era 1');
});

test('fortify adds +2 defence for this round and the next, then expires', () => {
  let s = setup();
  // Round 1: seat 1 fortifies (4,3). Round 2: a supported attack (2) loses to 3.
  let { state } = step(s, [{}, { act: 'fortify', tile: T(4, 3) }]);
  ({ state } = step(state, [{ act: 'claim', tile: T(4, 3) }, {}, { act: 'support', player: 0, tile: T(4, 3) }]));
  assert.equal(state.owner[T(4, 3)], 1);
  // Round 3: fortification has expired, the same attack wins.
  ({ state } = step(state, [{ act: 'claim', tile: T(4, 3) }, {}, { act: 'support', player: 0, tile: T(4, 3) }]));
  assert.equal(state.owner[T(4, 3)], 0);
});

test('in era 3 the attacker wins ties', () => {
  const s = setup(quiet, 16); // next step is round 17
  const { state } = step(s, [{ act: 'claim', tile: T(4, 3) }]);
  assert.equal(state.owner[T(4, 3)], 0);
});

test('castles cannot be claimed', () => {
  const s = setup();
  s.owner[T(1, 0)] = 1; // seat 1 now borders seat 0's castle at (0,0)
  const { state, events } = step(s, [{}, { act: 'claim', tile: T(0, 0) }]);
  assert.equal(state.owner[T(0, 0)], 0);
  assert.ok(events.some((e) => e.type === 'invalid' && e.actor === 1));
});

test('raid takes 2 grain from a bordering king unless they fortified that round', () => {
  let s = setup();
  let { state } = step(s, [{ act: 'raid', target: 1 }]);
  assert.equal(state.players[1].grain, 6 - 2 + 1); // +1 castle income
  ({ state } = step(setup(), [{ act: 'raid', target: 1 }, { act: 'fortify', tile: T(4, 3) }]));
  assert.equal(state.players[1].grain, 6 + 1);
});

test('breaking a pact is logged', () => {
  let s = setup();
  let { state } = step(s, [{ offerPact: [1] }, { offerPact: [0] }]);
  assert.equal(state.pacts.length, 1);
  const r = step(state, [{ act: 'raid', target: 1 }]);
  assert.equal(r.state.pacts.length, 0);
  assert.ok(r.events.some((e) => e.type === 'pact_broken' && e.actor === 0 && e.target === 1));
});

test('unpaid upkeep loses the newest non-castle tile and the next action', () => {
  let s = setup();
  s.players[0].grain = 0;
  let { state } = step(s, [{ act: 'claim', tile: T(3, 2) }]);           // round 1: newest tile (3,2)
  ({ state } = step(state, []));                                          // round 2: upkeep due ceil(5/3)=2, grain 2 -> pays
  assert.equal(state.owner[T(3, 2)], 0);
  state.players[0].grain = 0;
  ({ state } = step(state, []));                                          // round 3
  state.players[0].grain = 0;
  const r = step(state, []);                                               // round 4: cannot pay
  assert.equal(r.state.owner[T(3, 2)], -1);
  assert.equal(r.state.players[0].skip, 1);
});

test('holding the whole Throne for 3 consecutive rounds wins at once', () => {
  let s = setup();
  for (const t of [T(4, 4), T(5, 4), T(4, 5), T(5, 5)]) s.owner[t] = 2;
  let r;
  for (let i = 0; i < 3; i++) { r = step(s, []); s = r.state; }
  assert.equal(s.over, true);
  assert.equal(s.winner, 2);
  assert.equal(s.endReason, 'sudden');
});

test('step is pure: the previous state is not modified', () => {
  const s = setup();
  const before = JSON.stringify({ o: [...s.owner], p: s.players });
  step(s, [{ act: 'claim', tile: T(3, 2) }, { act: 'raid', target: 0 }]);
  assert.equal(JSON.stringify({ o: [...s.owner], p: s.players }), before);
});

test('determinism: the same seed replays the same match, a different seed does not', () => {
  const seats = ['expander', 'raider', 'betrayer', 'random'];
  const a = runMatch({ config: BASELINE, seed: 42, seats, keepLog: true });
  const b = runMatch({ config: BASELINE, seed: 42, seats, keepLog: true });
  assert.deepEqual(JSON.stringify(a.log), JSON.stringify(b.log));
  assert.deepEqual(a.final, b.final);
  const c = runMatch({ config: { ...BASELINE, troubleMode: 'random' }, seed: 43, seats, keepLog: true });
  assert.notDeepEqual(JSON.stringify(a.log), JSON.stringify(c.log));
});

test('fair rotation: over a block every seat and every strategy gets each trouble exactly once', () => {
  const block = fairBlock(BASELINE, 9);
  const slots = BASELINE.troubleRounds.length;
  for (let j = 0; j < slots; j++) {
    const seats = block.map((sched) => sched[j].target);
    assert.deepEqual([...seats].sort(), [0, 1, 2, 3]);
    const strategies = block.map((sched, k) => [0, 1, 2, 3].find((i) => seatOf(i, k) === sched[j].target));
    assert.deepEqual([...strategies].sort(), [0, 1, 2, 3]);
    assert.equal(new Set(block.map((sched) => sched[j].card)).size, 1);
  }
});
