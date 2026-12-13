// Tests for docs/RULES_V1_FINAL.md as implemented by the final configs (see RULES_MAP.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, tileOf, LORD, board, observe } from '../engine_v1.js';
import { KINGDOM_FINAL, KINGDOM_FINAL_WAVE1 } from '../config_v1.js';

const T = (l) => tileOf(l);
const quietOf = (cfg) => ({ ...cfg, troubleMode: 'off', lordChaos: false });
const qf = quietOf(KINGDOM_FINAL), qw = quietOf(KINGDOM_FINAL_WAVE1);
const THRONE = T('E5');
const ROYAL = ['E4', 'F5', 'E6', 'D5'].map(T);
function at(round = 0, config = qf, seed = 5) {
  const s = createMatch({ config, seed, schedule: { events: [], bounties: [] } });
  s.round = round;
  for (const p of s.players) { p.grain = 12; p.gold = config.wave1NoGold ? 0 : 8; }
  return s;
}
const go = (s, acts = []) => step(beginRound(s), acts);
function invaded(round, tiles, config = qf) {
  const s = at(round, config);
  for (const t of tiles) s.owner[t] = LORD;
  s.invaded = true; s.lord = { kind: 'invasion', active: true, landed: 13, until: 24, target: -1 };
  return s;
}
const types = (res) => res.events.map((e) => e.type);

// ---------- P1.2 the lord claims a neutral Throne that touches his land ----------

test('P1.2 the lord names a neutral Throne that touches his land, and takes it', () => {
  const s = invaded(14, ROYAL); // the Throne fell neutral; he still holds the four Royal Mines
  s.owner[T('E3')] = 0; // a king tile next to E4 that he could otherwise name
  const b = beginRound(s);
  assert.equal(b.lord.target, THRONE);
  const res = step(b, []);
  assert.equal(res.state.owner[THRONE], LORD);
});

test('P1.2 a neutral Throne not touching his land is not named; older configs never name it', () => {
  const s = invaded(14, [T('E2')]); s.owner[T('E3')] = 0;
  assert.notEqual(beginRound(s).lord.target, THRONE);
  const old = invaded(14, ROYAL, { ...qf, lordClaimsNeutralThrone: false }); old.owner[T('E3')] = 0;
  assert.notEqual(beginRound(old).lord.target, THRONE);
});

test('P1.2 invasion modes: incursion12 puts the Foreign Incursion at round 12 and never triggers the invasion', () => {
  const cfg = { ...KINGDOM_FINAL, invasionMode: 'incursion12', lordChaos: false };
  let s = createMatch({ config: cfg, seed: 9 });
  for (let r = 1; r <= 13; r++) s = step(beginRound(s), []).state; // a peaceful table
  const all = [];
  s = createMatch({ config: cfg, seed: 9 });
  for (let r = 1; r <= 13; r++) { const res = step(beginRound(s), []); all.push(...res.events); s = res.state; }
  assert.ok(all.some((e) => e.type === 'lord_lands' && e.kind === 'incursion' && e.round === 12));
  assert.ok(!all.some((e) => e.type === 'lord_lands' && e.kind === 'invasion'));
  // 'both': incursion at 12 and the invasion at 13 when nobody fought
  const both = { ...cfg, invasionMode: 'both' };
  s = createMatch({ config: both, seed: 9 });
  const ev = [];
  for (let r = 1; r <= 13; r++) { const res = step(beginRound(s), []); ev.push(...res.events); s = res.state; }
  assert.ok(ev.some((e) => e.type === 'lord_lands' && e.kind === 'incursion' && e.round === 12));
  assert.ok(ev.some((e) => e.type === 'lord_lands' && e.kind === 'invasion' && e.round === 13));
});

test('D16 kingdom cards are drawn uniformly within the slot limits: some draws have no catch-up card', () => {
  let without = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const ev = createMatch({ config: KINGDOM_FINAL, seed }).schedule.events.filter((e) => !e.personal);
    assert.deepEqual(ev.map((e) => e.round), [6, 12, 18]);
    for (const e of ev) {
      const slots = KINGDOM_FINAL.kingdomSlots[e.card];
      if (slots) assert.ok(slots.includes(e.round), `${e.card} at ${e.round}`);
    }
    if (!ev.some((e) => KINGDOM_FINAL.catchUpCards.includes(e.card))) without++;
  }
  assert.ok(without > 0);
});

// ---------- P1.3 upkeep halved during the invasion ----------

test('P1.3 while the invasion lord holds land, upkeep is halved and rounded down', () => {
  const grainAfter = (cfg, round) => {
    const s = invaded(round, ROYAL, cfg);
    for (const l of ['C3', 'D3', 'D2', 'C4', 'B4', 'D4', 'A4']) s.owner[T(l)] = 0; // castle + 2 start + 7 = 9 non-castle
    s.players[0].grain = 3; // stays under the scarcity cap of 6, so the cap cannot hide the difference
    return go(s, []).state.players[0].grain;
  };
  // round 15 (era 2): due floor(9/2) = 4, halved 2; round 18 (era 3): floor(18/3) = 6, halved 3
  assert.equal(grainAfter(qf, 14) - grainAfter({ ...qf, lordUpkeepHalf: false }, 14), 4 - 2);
  assert.equal(grainAfter(qf, 17) - grainAfter({ ...qf, lordUpkeepHalf: false }, 17), 6 - 3);
});

test('P1.3 upkeep is back to full from the round after he loses his last tile', () => {
  const own = (s) => { for (const l of ['D2', 'C3', 'D3', 'C4', 'B4', 'D4', 'A4']) s.owner[T(l)] = 0; return s; };
  const s = own(invaded(14, [T('E2')]));
  s.fortUntil[T('D2')] = 20; s.fortUntil[T('E1')] = 20; s.players[0].mercUntil = 20; // he cannot take D2 (3 v 3); we attack at 4 v 2
  const r1 = go(s, [{ act: 'claim', tile: T('E2'), mercs: true }]); // retakes his only tile; scarcity still applies this round
  assert.ok(types(r1).includes('lord_expelled'));
  const s2 = r1.state; s2.players[0].grain = 12;
  const peace = own(at(15)); peace.owner[T('E2')] = 0; peace.players[0].grain = 12;
  assert.equal(go(s2, []).state.players[0].grain, go(peace, []).state.players[0].grain);
});

// ---------- P1.4 initiative token ----------

const withHolder = (s, seat) => { s.initiativeStart = ((seat - s.round) % 4 + 8) % 4; return s; }; // holder in round s.round + 1

test('P1.4 the token is public, passes clockwise every round, and its first holder is seeded per match', () => {
  let s = at(0);
  const holders = [];
  for (let r = 1; r <= 6; r++) { s = beginRound(s); holders.push(observe(s, 2).initiative); s = step(s, []).state; }
  for (let k = 1; k < 6; k++) assert.equal(holders[k], (holders[k - 1] + 1) % 4);
  const firsts = new Set();
  for (let seed = 1; seed <= 40; seed++) firsts.add(beginRound(createMatch({ config: qf, seed })).initiative);
  assert.equal(firsts.size, 4);
  assert.equal(createMatch({ config: { ...qf, initiative: false }, seed: 1 }).initiative, undefined);
});

test('P1.4 rival kings tied on the Throne: the one nearest the token, clockwise, takes it', () => {
  const s = withHolder(at(9), 2);
  s.owner[T('D5')] = 0; s.owner[T('F5')] = 3; s.owner[T('E4')] = 1;
  const res = go(s, [{ act: 'claim', tile: THRONE }, { act: 'claim', tile: THRONE }, {}, { act: 'claim', tile: THRONE }]);
  assert.equal(res.state.owner[THRONE], 3); // order from Spruce (2): 2, 3, 0, 1
  assert.equal(res.events.filter((e) => e.type === 'claim_failed' && e.tile === THRONE).length, 2);
  const s2 = withHolder(at(9), 1); s2.owner[T('D5')] = 0; s2.owner[T('F5')] = 3; s2.owner[T('E4')] = 1;
  assert.equal(go(s2, [{ act: 'claim', tile: THRONE }, { act: 'claim', tile: THRONE }, {}, { act: 'claim', tile: THRONE }]).state.owner[THRONE], 1);
});

test('P1.4 the token settles Throne ties only: other tiles still bounce, and older configs bounce on the Throne', () => {
  const s = withHolder(at(9), 0);
  s.owner[T('C4')] = 0; s.owner[T('E4')] = 1; // both touch the neutral plain D4
  const res = go(s, [{ act: 'claim', tile: T('D4') }, { act: 'claim', tile: T('D4') }]);
  assert.equal(res.state.owner[T('D4')], -1);
  assert.ok(types(res).includes('standoff'));
  const old = at(9, { ...qf, initiative: false }); old.owner[T('D5')] = 0; old.owner[T('F5')] = 3;
  assert.equal(go(old, [{ act: 'claim', tile: THRONE }, {}, {}, { act: 'claim', tile: THRONE }]).state.owner[THRONE], -1);
});

test('P1.4 a king tied with the lord on a neutral Throne takes it; the lord never holds the token', () => {
  const s = withHolder(invaded(14, ['E4', 'F5', 'E6'].map(T)), 2);
  s.owner[T('D5')] = 0; s.players[0].mercUntil = 0;
  // he attacks at 3; king 0 attacks at 2 + 1 from his non-aggression partner (partners support from anywhere) = 3
  s.pacts.push({ id: 99, type: 'NON_AGGRESSION', a: 0, b: 3, start: 10, end: 30, exiting: false });
  const b = beginRound(s);
  assert.equal(b.lord.target, THRONE);
  assert.ok(b.initiative >= 0 && b.initiative < 4);
  const res = step(b, [{ act: 'claim', tile: THRONE }, {}, {}, { act: 'support', king: 0, tile: THRONE }]);
  assert.equal(res.state.owner[THRONE], 0);
});
