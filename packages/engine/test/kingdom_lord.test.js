import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, tileOf, LORD, lordTileCount, board, observe, rankOrder } from '../engine_v1.js';
import { KINGDOM_WAVE1_LORD, KINGDOM_V1_LORD, KINGDOM_WAVE1_TUNED, LORD_REV58 } from '../config_v1.js';
import { runMatchV1 } from '../match_v1.js';
import { mirrorTables, playBlock } from '../experiments.js';

const T = (l) => tileOf(l);
const MINES = ['E5', 'E4', 'F5', 'E6', 'D5'].map(T);
const quiet = { ...KINGDOM_WAVE1_LORD, troubleMode: 'off', lordChaos: false };
const rev58 = { ...quiet, ...LORD_REV58 };
function at(round = 0, config = quiet, seed = 5) {
  const s = createMatch({ config, seed, schedule: { events: [], bounties: [] } });
  s.round = round;
  for (const p of s.players) { p.grain = 12; p.gold = 8; }
  return s;
}
const go = (s, acts = []) => step(beginRound(s), acts);
const run = (s, n, acts = () => []) => { for (let i = 0; i < n && !s.over; i++) s = go(s, acts(s)).state; return s; };
/** Put an active invasion on the board by hand. */
function invaded(round, tiles, config = quiet) {
  const s = at(round, config);
  for (const t of tiles) s.owner[t] = LORD;
  s.invaded = true; s.lord = { kind: 'invasion', active: true, landed: 13, until: 24, target: -1 };
  return s;
}

test('invasion lands at round 13 after a peaceful first 12 rounds and seizes the Throne and Royal Mines', () => {
  let s = at(0); s.owner[T('E4')] = 0;
  s = run(s, 12);
  assert.equal(s.lord, null);
  assert.deepEqual(observe(s, 0).peace, { fights: 0, landsAt: 13, invaded: false });
  s = beginRound(s);
  assert.equal(s.lord.kind, 'invasion');
  for (const t of MINES) assert.equal(s.owner[t], LORD);
});

test('trigger counts only successful fights: failed claims and bounced raids keep the peace; a capture or a paying raid ends it', () => {
  let s = at(0); s.owner[T('D3')] = 0; s.owner[T('D2')] = 1;
  s = go(s, [{}, { act: 'claim', tile: T('D3') }]).state;
  assert.equal(s.owner[T('D3')], 0); assert.equal(s.fights, 0);
  s = at(11); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1;
  s = go(s, [{ act: 'fortify', tile: T('C2') }, { act: 'raid', king: 0 }]).state;
  assert.equal(s.fights, 0); assert.equal(s.hostileActs, 1);
  assert.equal(beginRound(s).lord.kind, 'invasion');
  s = at(11); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1;
  s = go(s, [{}, { act: 'raid', king: 0 }]).state;
  assert.equal(s.fights, 1); assert.equal(beginRound(s).lord, null);
  s = at(5); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1;
  s = go(s, [{}, { act: 'claim', tile: T('D2') }]).state;
  assert.equal(s.owner[T('D2')], 1); assert.equal(s.fights, 1);
  // rev58 reading: any raid or claim on a king tile counts
  s = at(11, rev58); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1;
  s = go(s, [{ act: 'fortify', tile: T('C2') }, { act: 'raid', king: 0 }]).state;
  assert.equal(beginRound(s).lord, null);
});

test('fighting the lord is free, never breaks a pact and is not a fight; credit is paid once per tile', () => {
  const s = invaded(14, MINES); s.owner[T('D4')] = 0; s.owner[T('C4')] = 0; s.owner[T('E3')] = 1; s.owner[T('F4')] = 1;
  s.pacts.push({ id: 90, type: 'NON_AGGRESSION', a: 0, b: 3, start: 13, end: 16, exiting: false });
  s.players[0].grain = 0; s.fortUntil[T('D4')] = 15; s.fortUntil[T('F4')] = 15;
  let r = go(s, [{ act: 'claim', tile: T('E4') }, { act: 'support', king: 0, tile: T('E4') }]);
  assert.equal(r.state.owner[T('E4')], 0, '2 + 1 = 3 beats his 2, at no Grain');
  assert.equal(r.state.fights, 0); assert.equal(r.state.pacts.length, 1);
  assert.deepEqual(r.state.players.map((p) => p.prestige), [2, 1, 0, 0]);
  const s2 = r.state; s2.owner[T('E4')] = LORD;
  r = go(s2, [{ act: 'claim', tile: T('E4') }, { act: 'support', king: 0, tile: T('E4') }]);
  assert.equal(r.state.owner[T('E4')], 0);
  assert.equal(r.events.find((e) => e.type === 'lord_tile_taken').paid, false, 'no second payment');
});

test('his target is named at round start, never a castle or neutral tile, and he needs a strictly higher number', () => {
  let s = invaded(14, [T('C2'), T('B3')]);
  s = run(s, 6);
  assert.equal(s.owner[T('B2')], 0); assert.equal(lordTileCount(s), 2, 'no castle, no neutral land');
  const setup = (round, config) => {
    const x = invaded(round, MINES, config); for (const l of ['D4', 'C2', 'B3', 'C3', 'C4']) x.owner[T(l)] = 0; return x;
  };
  const b = beginRound(setup(18));
  assert.equal(b.lord.target, T('D4'), 'D4 is the only king tile next to him');
  assert.equal(observe(b, 0).lord.target, T('D4'));
  let r = step(b, [{ act: 'fortify', tile: T('D4') }]);
  assert.equal(r.state.owner[T('D4')], LORD, 'round 19: 4 > 1 + 2');
  s = setup(16); s.owner[T('D3')] = 3; // round 17, attack 4 against fortify 3 + 1 supporter = 4: tie, era 3
  r = go(s, [{ act: 'fortify', tile: T('D4') }, {}, {}, { act: 'support', king: 0, tile: T('D4') }]);
  assert.equal(r.state.owner[T('D4')], 0, 'an era-3 tie does not go to the lord');
  s = setup(16, rev58); s.owner[T('D3')] = 3;
  r = go(s, [{ act: 'fortify', tile: T('D4') }, {}, {}, { act: 'support', king: 0, tile: T('D4') }]);
  assert.equal(r.state.owner[T('D4')], LORD, 'rev58 flags: the tie goes to him');
});

test('lord wins if he holds the Throne at the end of round 24; kings are still ranked', () => {
  let s = invaded(23, MINES);
  s.players[2].prestige = 9;
  s = go(s, []).state;
  assert.equal(s.over, true); assert.equal(s.winner, LORD); assert.equal(s.tieBreak, 'throne');
  assert.equal(rankOrder(s)[2], 1);
  s = invaded(23, [T('B5')]); s.owner[T('E5')] = 2; s.players[2].prestige = 5;
  s = go(s, []).state;
  assert.equal(s.winner, 2); assert.equal(s.endReason, 'rounds');
});

test('lord wins with 15 tiles at the end of a round, but a coronation in the same round beats him', () => {
  const land = ['E4', 'F5', 'E6', 'D5', 'D4', 'F4', 'D6', 'F6', 'C5', 'G5', 'E7', 'D3', 'F3', 'D7'].map(T); // 14, not the Throne
  const setup = () => { const x = invaded(20, land); x.owner[T('G3')] = 1; x.owner[T('G2')] = 1; return x; };
  let r = go(setup(), []);
  assert.equal(lordTileCount(r.state), 15); assert.equal(r.state.winner, LORD); assert.equal(r.state.tieBreak, 'tiles');
  const s = setup(); s.owner[T('E5')] = 2; s.crownHolder = 2; s.crownCount = 2;
  r = go(s, []);
  assert.equal(r.state.winner, 2); assert.equal(r.state.endReason, 'sudden');
});

test('invasion ends when the lord loses his last tile; scarcity ends from the next round', () => {
  const s = invaded(14, [T('D5')]);
  for (const l of ['D4', 'C4', 'C3', 'C2']) s.owner[T(l)] = 0;
  for (const l of ['D6', 'C6', 'B6', 'B7']) s.owner[T(l)] = 3;
  s.fortUntil[T('D4')] = 16; s.fortUntil[T('D6')] = 16;
  const r = go(s, [{ act: 'claim', tile: T('D5') }, {}, {}, { act: 'support', king: 0, tile: T('D5') }]);
  assert.equal(lordTileCount(r.state), 0);
  assert.equal(r.state.lord.active, false); assert.equal(r.state.lord.endReason, 'expelled');
  assert.ok(r.state.players.every((p) => p.grain <= 6), 'scarcity caps still apply in the expulsion round');
  let t = r.state; for (const p of t.players) p.grain = 11;
  t = go(t, []).state;
  assert.ok(t.players.some((p) => p.grain > 6), 'normal caps from the next round');
});

test('wave 1 arithmetic: two kings 3 > 2 take a lord tile; the Throne (3) needs three', () => {
  const s = invaded(14, [T('E5')]); s.owner[T('E4')] = 0; s.owner[T('D4')] = 0; s.owner[T('F5')] = 1; s.owner[T('E6')] = 2;
  for (const t of ['E4', 'F5', 'E6'].map(T)) s.fortUntil[t] = 15;
  let r = go(s, [{ act: 'claim', tile: T('E5') }, { act: 'support', king: 0, tile: T('E5') }]);
  assert.equal(r.state.owner[T('E5')], LORD, '3 v 3 holds in era 2');
  r = go(s, [{ act: 'claim', tile: T('E5') }, { act: 'support', king: 0, tile: T('E5') }, { act: 'support', king: 0, tile: T('E5') }]);
  assert.equal(r.state.owner[T('E5')], 0);
  assert.equal(r.state.players[0].prestige, 4 + 2, 'Throne credit 4, plus 2 Throne Prestige for the round');
});

test('no seeded lot: a dead-even table plays chaos rounds, then the lord takes the crown', () => {
  const cfg = { ...KINGDOM_WAVE1_TUNED, troubleMode: 'off', coupEvicts: false, noLot: true };
  let s = createMatch({ config: cfg, seed: 3, schedule: { events: [], bounties: [] } });
  s.round = 23;
  s = run(s, 10);
  assert.equal(s.round, 27); assert.equal(s.winner, LORD); assert.equal(s.tieBreak, 'chaos');
  for (const cfgL of [KINGDOM_WAVE1_LORD, KINGDOM_V1_LORD]) for (const name of ['turtle', 'diplomat']) {
    const M = mirrorTables(cfgL, name, 10);
    assert.equal(M.filter((m) => m.tieBreak === 'coin').length, 0);
    assert.ok(M.every((m) => m.winner >= 0));
  }
});

test('chaos rounds: only tied kings gain Prestige or can be crowned', () => {
  const cfg = { ...KINGDOM_WAVE1_TUNED, troubleMode: 'off', coupEvicts: false, noLot: true };
  let s = createMatch({ config: cfg, seed: 3, schedule: { events: [], bounties: [] } });
  s.round = 24; s.chaos = { tied: [0, 1] };
  for (const l of ['G7', 'F7', 'F6', 'F5', 'E5']) s.owner[T(l)] = 2;
  s.crownHolder = 2; s.crownCount = 2;
  const before = s.players[2].prestige;
  s = go(s, []).state;
  assert.notEqual(s.endReason, 'sudden', 'K3 is not tied and cannot be crowned');
  assert.equal(s.players[2].prestige, before, 'nor gain Prestige');
});

test('Foreign Incursion card: bridge only, named target, defends at 2, stays 3 rounds, then neutral; 1 Prestige', () => {
  const cfg = { ...quiet, foreignLord: false };
  const br = T('E2');
  const sched = { events: [{ round: 12, card: 'incursion', personal: false, target: -1, bridge: br }], bounties: [] };
  const fresh = () => { const x = createMatch({ config: cfg, seed: 4, schedule: sched }); x.owner[T('D2')] = 0; x.owner[T('E2')] = 0; x.owner[T('F2')] = 1; x.round = 11; x.fortUntil[T('D2')] = 13; x.fortUntil[T('F2')] = 13; return beginRound(x); };
  let s = fresh();
  assert.equal(s.owner[br], LORD); assert.equal(lordTileCount(s), 1, 'the bridge alone');
  assert.ok([T('D2'), T('F2')].includes(s.lord.target));
  s = step(s, [{ act: 'fortify', tile: T('D2') }, { act: 'fortify', tile: T('F2') }]).state; // 3 v 3 fails
  assert.equal(lordTileCount(s), 1);
  s = run(s, 1, () => [{ act: 'fortify', tile: T('D2') }, { act: 'fortify', tile: T('F2') }]);
  assert.equal(s.lord.active, true);
  s = run(s, 1, () => [{ act: 'fortify', tile: T('D2') }, { act: 'fortify', tile: T('F2') }]);
  assert.equal(s.lord.active, false); assert.equal(s.lord.endReason, 'withdrew');
  assert.equal(s.owner[br], -1);
  // lone neighbour 2 v 2 bounces in era 2; two kings 3 > 2 expel him at once
  s = fresh();
  let r = step(s, [{ act: 'claim', tile: br }]);
  assert.equal(r.state.owner[br], LORD);
  s = beginRound(r.state);
  r = step(s, [{ act: 'claim', tile: br }, { act: 'support', king: 0, tile: br }]);
  assert.equal(r.state.owner[br], 0); assert.equal(r.state.lord.endReason, 'expelled');
  assert.equal(r.state.players[0].prestige, 1); assert.equal(r.state.players[1].prestige, 0);
  // no effect during an invasion
  s = invaded(17, MINES); s.schedule = { events: [{ round: 18, card: 'incursion', personal: false, target: -1, bridge: br }], bounties: [] };
  s = beginRound(s); assert.equal(lordTileCount(s), 5);
  // an invasion landing during an incursion keeps his incursion land
  s = createMatch({ config: quiet, seed: 4, schedule: sched }); s.round = 11; s = beginRound(s); s = step(s, []).state; s = beginRound(s);
  assert.equal(s.lord.kind, 'invasion'); assert.equal(s.owner[br], LORD); assert.ok(lordTileCount(s) >= 6);
});

test('incursion variants: seek lands on a bridge next to king land; losing the bridge ends the incursion', () => {
  const sched = { events: [{ round: 12, card: 'incursion', personal: false, target: -1, bridge: T('E2') }], bounties: [] };
  const cfg = { ...quiet, foreignLord: false, incursionSeek: true, incursionLeavesWithBridge: true };
  let s = createMatch({ config: cfg, seed: 4, schedule: sched });
  s.owner[T('H4')] = 1; s.round = 11; s = beginRound(s); // E2 touches nobody; next in rotation order that touches a king is H5
  assert.equal(s.lord.bridge, T('H5')); assert.equal(s.owner[T('H5')], LORD);
  s.owner[T('H6')] = LORD; // pretend he already spread
  s.owner[T('H4')] = 1; s.owner[T('G4')] = 2; s.owner[T('G3')] = 2; s.owner[T('H3')] = 1;
  s.players[1].mercUntil = 20; s.lord.target = -1; // H4 is his only king neighbour: alone at 2 + Mercenaries 2 = 4 > 2
  const r = step(s, [{}, { act: 'claim', tile: T('H5'), mercs: true }]);
  assert.equal(r.state.owner[T('H5')], 1);
  assert.equal(r.state.lord.active, false); assert.equal(r.state.lord.endReason, 'expelled');
  assert.equal(r.state.owner[T('H6')], -1, 'the rest of his land turns neutral');
});

test('legacy per-match incursion (incursionRate) withdraws after N rounds and never overlaps the invasion', () => {
  for (const n of [2, 3]) {
    const cfg = { ...quiet, foreignLord: false, incursionRate: 1, incursionRounds: n };
    let s = createMatch({ config: cfg, seed: 11, schedule: { events: [], bounties: [] } });
    const plan = s.incursion;
    s = run(s, plan.round - 1); s = beginRound(s);
    assert.equal(s.owner[plan.bridge], LORD);
    s = step(s, []).state; s = run(s, n - 2);
    assert.equal(s.lord.active, true);
    s = run(s, 1);
    assert.equal(s.lord.endReason, 'withdrew'); assert.equal(lordTileCount(s), 0);
  }
  for (let seed = 1; seed < 40; seed++) {
    const m = runMatchV1({ config: { ...KINGDOM_WAVE1_LORD, incursionRate: 1 }, seed, seats: ['turtle', 'turtle', 'turtle', 'turtle'], keepLog: true });
    let active = 0;
    for (const { events } of m.log) for (const e of events) {
      if (e.type === 'lord_lands' && e.kind === 'incursion') { assert.equal(active, 0); active = 1; }
      if (e.type === 'lord_lands' && e.kind === 'invasion') active = 1;
      if (e.type === 'lord_withdraws' || e.type === 'lord_expelled') active = 0;
    }
  }
});

test('the incursion bridge rotates across a block of 4', () => {
  const lu = ['expander', 'diplomat', 'raider', 'throneRusher'];
  let seen = 0;
  for (let bs = 0; bs < 30; bs++) {
    // Plain rotation (seek off): with incursionSeek on he may skip a Bridge that touches no king.
    const hits = playBlock({ ...KINGDOM_WAVE1_LORD, incursionSeek: false }, lu, 7000 + bs).filter((m) => m.lord.incursionCard);
    seen += hits.length;
    assert.equal(new Set(hits.map((m) => m.lord.bridge)).size, hits.length);
  }
  assert.ok(seen > 0);
  assert.equal(board(KINGDOM_WAVE1_LORD).bridges.length, 4);
});

test('determinism with the lord and incursions on', () => {
  for (const cfg of [KINGDOM_V1_LORD, { ...KINGDOM_WAVE1_LORD, incursionRate: 0.5 }, { ...KINGDOM_V1_LORD, ...LORD_REV58 }]) {
    for (const seats of [['expander', 'raider', 'betrayer', 'random'], ['turtle', 'turtle', 'turtle', 'turtle'], ['diplomat', 'turtle', 'throneRusher', 'expander']]) {
      const a = runMatchV1({ config: cfg, seed: 9, seats, keepLog: true });
      const b = runMatchV1({ config: cfg, seed: 9, seats, keepLog: true });
      assert.equal(JSON.stringify(a.log), JSON.stringify(b.log));
      assert.deepEqual(a.final, b.final);
    }
  }
});
