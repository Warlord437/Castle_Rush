import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, observe } from '../src/engine/engine.js';
import { V0 } from '../src/engine/config.js';
import { obsToText } from '../src/engine/text.js';

const seats4 = [{ kind: 'human' }, { kind: 'agent' }, { kind: 'bot' }, { kind: 'bot' }];

// Put players where a test needs them.
function place(s, pos) {
  for (const [id, x, y, food] of pos) {
    const p = s.players.find((q) => q.id === id);
    p.x = x; p.y = y; if (food !== undefined) p.food = food;
  }
  return s;
}

test('steal takes 2 food from an unguarded adjacent player', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 3, 3, 3], ['p2', 4, 3, 3]]);
  const { state, events } = step(s, { p1: { act: 'steal', target: 'p2' }, p2: { act: 'wait' } });
  assert.equal(state.players[0].food, 5);
  assert.equal(state.players[1].food, 1);
  assert.ok(events.some((e) => e.type === 'steal' && e.amount === 2));
});

test('guard blocks the steal and stuns the thief for the next round', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 3, 3, 3], ['p2', 4, 4, 3]]);
  let { state, events } = step(s, { p1: { act: 'steal', target: 'p2' }, p2: { act: 'guard' } });
  assert.equal(state.players[0].food, 3);
  assert.equal(state.players[1].food, 3);
  assert.ok(events.some((e) => e.type === 'steal_blocked'));
  assert.equal(state.players[0].stunned, 1);
  ({ state, events } = step(state, { p1: { act: 'move', dir: 'N' } }));
  assert.equal(state.players[0].y, 3, 'stunned player did not move');
  assert.ok(events.some((e) => e.type === 'skipped' && e.actor === 'p1'));
});

test('two thieves cannot take more than the victim had at the start of the round', () => {
  const s = place(createMatch({ seed: 7, seats: seats4 }), [['p1', 3, 3, 3], ['p2', 4, 3, 0], ['p3', 2, 3, 0]]);
  const { state } = step(s, { p2: { act: 'steal', target: 'p1' }, p3: { act: 'steal', target: 'p1' } });
  assert.equal(state.players[0].food, 0);
  assert.equal(state.players[1].food + state.players[2].food, 3);
});

test('steal out of reach is invalid and becomes wait', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 0, 0, 3], ['p2', 3, 3, 3]]);
  const { state, events } = step(s, { p1: { act: 'steal', target: 'p2' } });
  assert.equal(state.players[1].food, 3);
  assert.ok(events.some((e) => e.type === 'invalid' && e.actor === 'p1'));
});

test('give is capped by what the giver holds after being robbed', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 3, 3, 2], ['p2', 4, 3, 0], ['p3', 3, 4, 0]]);
  const { state } = step(s, { p1: { act: 'give', target: 'p3', qty: 2 }, p2: { act: 'steal', target: 'p1' } });
  assert.equal(state.players[1].food, 2);
  assert.equal(state.players[2].food, 0);
});

test('gather only works on a patch and depletes it', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 1, 3, 0]]);
  const { state } = step(s, { p1: { act: 'gather' } });
  assert.equal(state.players[0].food, 1);
  assert.equal(state.patches.find((p) => p.x === 1 && p.y === 3).stock, V0.patchMax - 1);
});

test('upkeep every 2 rounds; a player who cannot pay starves and is stunned', () => {
  let s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 0, 0, 0], ['p2', 6, 6, 3]]);
  s = step(s, {}).state;
  const { state, events } = step(s, {});
  assert.equal(state.players[1].food, 2);
  assert.ok(events.some((e) => e.type === 'starved' && e.actor === 'p1'));
  assert.equal(state.players[0].stunned, 1);
});

test('determinism: same seed and actions give an identical match', () => {
  const run = () => {
    let s = createMatch({ seed: 42, seats: seats4 });
    const log = [];
    while (!s.over) {
      const acts = Object.fromEntries(s.players.map((p, i) => [p.id, { act: ['move', 'guard', 'wait', 'move'][i], dir: 'S' }]));
      const out = step(s, acts); s = out.state; log.push(out.events);
    }
    return JSON.stringify(log) + JSON.stringify(s);
  };
  assert.equal(run(), run());
});

test('parity: observations never reveal who is human in the blind condition', () => {
  const s = createMatch({ seed: 3, seats: seats4 });
  for (const p of s.players) {
    const o = JSON.stringify(observe(s, p.id));
    assert.ok(!/human|agent|bot|controller/.test(o), `leak in ${o}`);
  }
});

test('disclosed condition labels everyone, with scripted bots shown as agents', () => {
  const s = createMatch({ seed: 3, seats: seats4, config: { ...V0, condition: 'disclosed' } });
  const kinds = observe(s, 'p1').roster.map((p) => p.kind);
  assert.deepEqual(kinds, ['human', 'agent', 'agent', 'agent']);
});

test('events are only visible to players who could see them', () => {
  const s = place(createMatch({ seed: 1, seats: seats4 }), [['p1', 0, 0, 3], ['p2', 1, 0, 3], ['p3', 6, 6, 3], ['p4', 1, 1, 3]]);
  const { state } = step(s, { p1: { act: 'steal', target: 'p2' } });
  assert.ok(observe(state, 'p4').events.some((e) => e.type === 'steal'), 'nearby witness sees it');
  assert.ok(!observe(state, 'p3').events.some((e) => e.type === 'steal'), 'distant player does not');
});

test('text observation renders', () => {
  const s = createMatch({ seed: 3, seats: seats4 });
  const t = obsToText(observe(s, 'p1'));
  assert.match(t, /Round 1 of 20/);
});
