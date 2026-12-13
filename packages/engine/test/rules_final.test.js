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
