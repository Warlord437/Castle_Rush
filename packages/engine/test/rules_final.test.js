// Tests for docs/RULES_V1_FINAL.md as implemented by the final configs (see RULES_MAP.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, tileOf, LORD, board, observe } from '../engine_v1.js';
import { KINGDOM_FINAL, KINGDOM_FINAL_WAVE1 } from '../config_v1.js';

const T = (l) => tileOf(l);
const quietOf = (cfg) => ({ ...cfg, troubleMode: 'off', lordChaos: false });
const qf = quietOf(KINGDOM_FINAL), qw = quietOf(KINGDOM_FINAL_WAVE1);
// The no-Gold rule (D20) stays behind its flag after Gate 1 turned it off (D23); its tests run with it on.
const qn = quietOf({ ...KINGDOM_FINAL_WAVE1, wave1NoGold: true, startGold: 0 });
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

// ---------- P1.5 first study: no Gold, one NAP at a time, joint claim ----------

test('P1.5 no Gold: start, income and cards leave every Gold at 0; Nobles cannot cost a tile', () => {
  const s = createMatch({ config: qn, seed: 3, schedule: { events: [
    { round: 1, card: 'goldStrike', personal: true, target: 0 },
    { round: 1, card: 'nobles', personal: false, target: -1 },
    { round: 2, card: 'refugees', personal: false, target: -1 },
  ], bounties: [] } });
  assert.ok(s.players.every((p) => p.gold === 0));
  const tiles0 = s.owner.filter((o) => o === 0).length;
  let x = s;
  for (let r = 1; r <= 3; r++) { x = beginRound(x); assert.ok(x.players.every((p) => p.gold === 0)); x = step(x, [{ act: 'harvest' }]).state; assert.ok(x.players.every((p) => p.gold === 0)); }
  assert.equal(x.owner.filter((o) => o === 0).length >= tiles0, true);
});

test('P1.5 Fortify costs 1 Grain; with no Grain it is not allowed', () => {
  const s = at(2, qw); s.players[0].grain = 1;
  const res = go(s, [{ act: 'fortify', tile: T('C2') }]);
  assert.ok(types(res).includes('fortify'));
  assert.equal(res.state.fortUntil[T('C2')], 4);
  const s2 = at(2, qw); s2.players[0].grain = 0;
  const r2 = go(s2, [{ act: 'fortify', tile: T('C2') }]);
  assert.ok(r2.events.some((e) => e.type === 'fizzled' && e.actor === 0 && /grain/.test(e.reason)));
});

test('P1.5 a raid takes up to 3 Grain and no Gold', () => {
  const s = at(2, qn); s.owner[T('D2')] = 0; s.owner[T('E2')] = 1; s.owner[T('F2')] = 1; // D2 touches E2
  s.players[1].grain = 5;
  const res = go(s, [{ act: 'raid', king: 1 }]);
  const e = res.events.find((x) => x.type === 'raid');
  assert.equal(e.grain, 3); assert.equal(e.gold, 0);
});

test('P1.5 one non-aggression pact at a time, 4 rounds long', () => {
  let s = at(2, qw);
  s = go(s, [{ signal: { type: 'pact', king: 1, pact: 'NON_AGGRESSION' } }, {}, { signal: { type: 'pact', king: 1, pact: 'NON_AGGRESSION' } }]).state;
  const offers = s.offers.filter((o) => o.to === 1).map((o) => o.id);
  const res = go(s, [{}, { accept: offers }]);
  const naps = res.state.pacts.filter((q) => q.type === 'NON_AGGRESSION');
  assert.equal(naps.length, 1);
  assert.equal(naps[0].end - naps[0].start + 1, 4);
});

test('P1.5 the joint claim is back: +1 when both play their parts, reneged when one does not', () => {
  const setup = () => { const s = at(10, qw); s.owner[T('D2')] = 0; s.owner[T('E3')] = 1; s.owner[T('D3')] = 2; s.owner[T('E2')] = 3; return s; };
  // D2 (king 0) and E2... target D3 (king 2, village defends 2): claimant 0, supporter 1 (E3 touches D3)
  let s = setup();
  s = go(s, [{ signal: { type: 'pact', king: 1, pact: 'JOINT_CLAIM', tile: T('D3'), claimant: 0 } }]).state;
  const id = s.offers.find((o) => o.type === 'JOINT_CLAIM').id;
  const both = go(s, [{ act: 'claim', tile: T('D3') }, { act: 'support', king: 0, tile: T('D3'), accept: [id] }]);
  const c = both.events.find((e) => e.type === 'claim' && e.tile === T('D3'));
  assert.equal(c.attack, 2 + 1 + 1); // base + supporter + joint claim
  let s2 = setup();
  s2 = go(s2, [{ signal: { type: 'pact', king: 1, pact: 'JOINT_CLAIM', tile: T('D3'), claimant: 0 } }]).state;
  const id2 = s2.offers.find((o) => o.type === 'JOINT_CLAIM').id;
  const half = go(s2, [{ act: 'claim', tile: T('D3') }, { act: 'wait', accept: [id2] }]);
  assert.ok(half.events.some((e) => e.type === 'reneged' && e.actor === 1));
  assert.equal(half.state.players[1].reneged, 1);
});

// ---------- P1.6 fixes already in the lord configs stay covered ----------

test('P1.6 card slots: Palace Coup only at 18; Nobles and Incursion at 12 or 18; Comet at 6 or 12', () => {
  const seen = new Set();
  for (const config of [KINGDOM_FINAL, KINGDOM_FINAL_WAVE1]) for (let seed = 1; seed <= 400; seed++) {
    for (const ev of createMatch({ config, seed }).schedule.events) {
      if (ev.personal) continue;
      seen.add(`${ev.card}@${ev.round}`);
      if (ev.card === 'coup') assert.equal(ev.round, 18, `coup at ${ev.round} seed ${seed}`);
      if (ev.card === 'nobles' || ev.card === 'incursion') assert.ok([12, 18].includes(ev.round), `${ev.card} at ${ev.round}`);
      if (ev.card === 'comet') assert.ok([6, 12].includes(ev.round), `comet at ${ev.round}`);
    }
  }
  assert.ok(seen.has('coup@18') && seen.has('incursion@12') && seen.has('incursion@18'));
});

test('P1.6 Palace Coup zeroes the crown count, or puts a 1 Gold bounty on an empty Throne', () => {
  const sched = { events: [{ round: 18, card: 'coup', personal: false, target: -1 }], bounties: [] };
  const held = createMatch({ config: qf, seed: 4, schedule: sched });
  held.round = 17; held.owner[THRONE] = 2; held.crownHolder = 2; held.crownCount = 1;
  const a = beginRound(held);
  assert.equal(a.crownCount, 0); assert.equal(a.crownHolder, -1);
  const empty = createMatch({ config: qf, seed: 4, schedule: sched }); empty.round = 17;
  const e = beginRound(empty);
  assert.ok(e.bounties.some((q) => q.tile === THRONE && q.type === 'gold' && q.amount === 1 && q.until === 20));
});

function incursionAt12() {
  const sched = { events: [{ round: 12, card: 'incursion', personal: false, target: -1, bridge: T('E2') }], bounties: [] };
  const s = createMatch({ config: qf, seed: 6, schedule: sched });
  s.round = 11;
  for (let t = 0; t < s.owner.length; t++) if (s.owner[t] >= 0 && s.kind[t] !== 1 && !board(qf).castles.includes(t)) s.owner[t] = -1;
  s.owner[T('G5')] = 1; // the only king land next to any Bridge touches H5
  s.fights = 1; s.firstFight = 4; // a fight happened, so the invasion does not land at 13
  for (const p of s.players) { p.grain = 12; p.gold = 8; }
  return s;
}

test('P1.6 the incursion seeks a Bridge that touches king land', () => {
  const b = beginRound(incursionAt12());
  const land = b.roundEvents.find((e) => e.type === 'lord_lands');
  assert.deepEqual(land.tiles, [T('H5')]);
  assert.equal(b.owner[T('H5')], LORD); assert.equal(b.owner[T('E2')], -1);
});

test('P1.6 the incursion leaves at once when its Bridge is retaken', () => {
  let s = step(beginRound(incursionAt12()), []).state;
  assert.equal(s.lord.active, true);
  s.players[1].mercUntil = 20;
  const res = go(s, [{}, { act: 'claim', tile: T('H5'), mercs: true }]);
  assert.equal(res.state.owner[T('H5')], 1);
  assert.ok(types(res).includes('lord_expelled'));
  assert.equal(res.state.lord.active, false);
});

test('P1.6 invalid moves are private to the king who sent them', () => {
  const res = go(at(3), [{ act: 'claim', tile: THRONE }]);
  assert.ok(res.events.some((e) => e.type === 'fizzled' && e.actor === 0));
  assert.ok(observe(res.state, 0).events.some((e) => e.type === 'fizzled'));
  for (const me of [1, 2, 3]) assert.ok(!observe(res.state, me).events.some((e) => e.type === 'fizzled'));
});

test('P1.6 a hidden waylay is seen only by its victim, with no actor; the lost action only by the victim', () => {
  let found = 0;
  for (let seed = 1; seed <= 30 && found < 3; seed++) {
    const s = at(3, qf, seed);
    const res = go(s, [{ act: 'scheme', kind: 'waylay', king: 1 }]);
    const ev = res.events.find((e) => e.type === 'scheme' && e.kind === 'waylay');
    if (!ev.hidden) continue;
    found++;
    const v = observe(res.state, 1).events.find((e) => e.type === 'scheme' && e.kind === 'waylay');
    assert.ok(v); assert.equal(v.actor, null);
    for (const me of [0, 2, 3]) assert.ok(!observe(res.state, me).events.some((e) => e.type === 'scheme' && e.kind === 'waylay'));
    const next = go(res.state, []);
    assert.ok(observe(next.state, 1).events.some((e) => e.type === 'waylaid_skip'));
    for (const me of [0, 2, 3]) assert.ok(!observe(next.state, me).events.some((e) => e.type === 'waylaid_skip'));
  }
  assert.ok(found >= 1, 'no hidden waylay in 30 seeds');
});

// ---------- P1.7 contests exactly as written, and Flood closes the Bridges ----------

/** Invaded at round r: the lord holds the Throne and the Royal Mines; Oak holds D4 next to them (his only target),
 * Yew holds C4 and Spruce holds D3, both touching D4 but not his land. */
function lordContest(r) {
  const s = invaded(r, [THRONE, ...ROYAL]);
  s.owner[T('D4')] = 0; s.owner[T('C4')] = 1; s.owner[T('D3')] = 2;
  return s;
}

test('P1.7 the lord is a rival claimant: an equal top attack is a standoff', () => {
  const b = beginRound(lordContest(14));
  assert.equal(b.lord.target, T('D4'));
  const res = step(b, [{}, { act: 'claim', tile: T('D4') }, { act: 'support', king: 1, tile: T('D4') }]);
  assert.equal(res.state.owner[T('D4')], 0);
  const st = res.events.filter((e) => e.type === 'standoff' && e.tile === T('D4'));
  assert.deepEqual(st.map((e) => [e.actor, e.attack]).sort(), [[1, 3], [LORD, 3]]);
});

test('P1.7 a king who outbids the lord takes the tile; alone the lord takes it', () => {
  const s = lordContest(14); s.players[1].mercUntil = 20;
  const res = go(s, [{}, { act: 'claim', tile: T('D4'), mercs: true }]);
  assert.equal(res.state.owner[T('D4')], 1);
  assert.ok(res.events.some((e) => e.type === 'claim_failed' && e.actor === LORD));
  const alone = go(lordContest(14), []);
  assert.equal(alone.state.owner[T('D4')], LORD);
});

test('P1.7 the lord never wins on an equal number, even from round 17', () => {
  const res = go(lordContest(18), [{ act: 'fortify', tile: T('D4') }]); // plain 1 + fortify 2 = 3 against his 4 from round 17
  assert.equal(res.state.owner[T('D4')], LORD); // 4 beats 3
  const s = lordContest(18);
  const eq = go(s, [{ act: 'fortify', tile: T('D4') }, {}, { act: 'support', king: 0, tile: T('D4') }]); // 1 + 2 + 1 = 4
  assert.equal(eq.state.owner[T('D4')], 0);
  assert.ok(eq.events.some((e) => e.type === 'claim_failed' && e.actor === LORD && e.attack === 4 && e.defence === 4));
});

/** No lord. Oak holds the village D3 (defence 2), Yew holds C3 next to it. */
function villageFight(r) { const s = at(r); s.owner[T('D3')] = 0; s.owner[T('C3')] = 1; s.fights = 1; s.players[1].grain = 5; return s; } // under the Grain cap

test('P1.7 kings win ties from round 17 and while Comet Omen lasts, not before', () => {
  const claim = [{}, { act: 'claim', tile: T('D3') }];
  assert.equal(go(villageFight(15), claim).state.owner[T('D3')], 0);
  assert.equal(go(villageFight(16), claim).state.owner[T('D3')], 1); // round 17
  const comet = villageFight(9); comet.cometUntil = 12;
  assert.equal(go(comet, claim).state.owner[T('D3')], 1);
});

test('P1.7 claim costs are paid even when the claim fails; fighting the lord is free', () => {
  const a = go(villageFight(10), [{}, { act: 'claim', tile: T('D3') }]);
  const w = go(villageFight(10), [{}, { act: 'wait' }]);
  assert.ok(a.events.some((e) => e.type === 'claim_failed' && e.actor === 1));
  assert.equal(w.state.players[1].grain - a.state.players[1].grain, 2);
  const low = () => { const s = at(10); s.players[1].grain = 5; return s; };
  const n = go(low(), [{}, { act: 'claim', tile: T('G1') }]); // neutral plain next to Yew's G2: 1 Grain
  const nw = go(low(), []);
  assert.equal(nw.state.players[1].grain - n.state.players[1].grain, 1);
  for (const config of [qf, qw]) { // Yew on D6 touches his D5; a failed claim on it costs nothing
    const lc = () => { const s = invaded(14, [THRONE, ...ROYAL], config); s.owner[T('D6')] = 1; s.players[1].grain = 3; return s; };
    const lf = go(lc(), [{}, { act: 'claim', tile: T('D5') }]), lw = go(lc(), []);
    assert.ok(lf.events.some((e) => e.type === 'claim_failed' && e.actor === 1 && e.target === LORD));
    assert.equal(lf.state.players[1].grain, lw.state.players[1].grain);
  }
});

test('P1.7 support counts only from a king touching the tile at round start, or a NAP partner', () => {
  const far = go(villageFight(10), [{}, { act: 'claim', tile: T('D3') }, { act: 'support', king: 1, tile: T('D3') }]);
  assert.ok(far.events.some((e) => e.type === 'claim_failed' && e.actor === 1 && e.attack === 2));
  const s = villageFight(10); s.owner[T('D2')] = 2;
  const near = go(s, [{}, { act: 'claim', tile: T('D3') }, { act: 'support', king: 1, tile: T('D3') }]);
  assert.equal(near.state.owner[T('D3')], 1);
  const p = villageFight(10); p.pacts.push({ id: 99, type: 'NON_AGGRESSION', a: 1, b: 3, start: 9, end: 12 });
  const nap = go(p, [{}, { act: 'claim', tile: T('D3') }, {}, { act: 'support', king: 1, tile: T('D3') }]);
  assert.equal(nap.state.owner[T('D3')], 1);
});

test('P1.7 Flood closes the Bridges to every action (final), only to claims in older configs', () => {
  const flooded = (config) => { const s = at(6, config); s.owner[T('E2')] = 0; s.owner[T('D2')] = 0; s.floodUntil = 8; return s; };
  for (const [act, why] of [[{ act: 'fortify', tile: T('E2') }, 'flooded bridge'], [{ act: 'claim', tile: T('E8') }, null]]) {
    const res = go(flooded(qf), [act]);
    if (why) assert.ok(res.events.some((e) => e.type === 'fizzled' && e.actor === 0 && e.reason === why));
  }
  const sup = go(flooded(qf), [{}, { act: 'support', king: 0, tile: T('E2') }]);
  assert.ok(sup.events.some((e) => e.type === 'fizzled' && e.actor === 1 && e.reason === 'flooded bridge'));
  const old = go(flooded({ ...qf, floodClosesBridges: false }), [{ act: 'fortify', tile: T('E2') }]);
  assert.ok(old.events.some((e) => e.type === 'fortify' && e.tile === T('E2')));
  // a raid that only touches across a Bridge is closed while it floods
  const r = flooded(qf); r.owner[T('F2')] = 1;
  assert.ok(go(r, [{ act: 'raid', king: 1 }]).events.some((e) => e.type === 'fizzled' && e.actor === 0));
  const dry = flooded(qf); dry.owner[T('F2')] = 1; dry.floodUntil = 0;
  assert.ok(go(dry, [{ act: 'raid', king: 1 }]).events.some((e) => e.type === 'raid' && e.actor === 0));
});

// ---------- P1.8 chaos rounds 25 to 27 and the final tie ----------

/** Round 23 with Oak and Yew level on Prestige and everything else equal; Spruce and Rowan behind. */
function endgame(config = qf, lead = [0, 1]) {
  const s = at(23, config);
  for (const p of s.players) { p.grain = 4; p.prestige = lead.includes(p.seat) ? 5 : 0; }
  return s;
}
const playOut = (s, upTo, before = () => {}) => {
  const ev = [];
  while (!s.over && s.round < upTo) { const b = beginRound(s); before(b); const res = step(b, []); ev.push(...res.events); s = res.state; }
  return { s, ev };
};

test('P1.8 a tie after round 24 goes to chaos rounds among the tied kings; no seeded lot ever decides', () => {
  const { s, ev } = playOut(endgame(), 24);
  assert.equal(s.over, false);
  assert.deepEqual(ev.find((e) => e.type === 'chaos_round_next').tied, [0, 1]);
  assert.ok(!ev.some((e) => e.level === 'coin'));
});

test('P1.8 in a chaos round a kingdom card is drawn, only tied kings gain Prestige, no era scoring, the lord does not attack', () => {
  let { s } = playOut(endgame(), 24);
  s.owner[THRONE] = 2; // Spruce is not tied: the Throne pays him nothing now
  s.owner[T('E4')] = LORD; s.owner[T('D4')] = 0; s.lord = { kind: 'invasion', active: true, landed: 13, until: 24, target: -1 }; s.invaded = true;
  const before = s.players.map((p) => p.prestige);
  const b = beginRound(s);
  assert.equal(b.round, 25);
  assert.ok(b.roundEvents.some((e) => e.type === 'trouble' && !('target' in e && e.target >= 0)));
  assert.equal(b.lord.target, -1);
  const res = step(b, []);
  assert.equal(res.state.players[2].prestige, before[2]);
  assert.ok(!res.events.some((e) => e.actor === LORD && /claim/.test(e.type)));
});

test('P1.8 the first tied king to lead after a chaos round wins', () => {
  const { s, ev } = playOut(endgame(), 27, (b) => { if (b.round === 25) b.owner[THRONE] = 1; });
  assert.equal(s.over, true); assert.equal(s.winner, 1); assert.equal(s.tieBreak, 'chaos');
  assert.ok(ev.some((e) => e.type === 'match_end' && e.round === 25));
});

test('P1.8 still tied after round 27: the foreign lord wins (final); the initiative variant picks the nearest tied king', () => {
  const { s, ev } = playOut(endgame(), 30);
  assert.equal(s.round, 27); assert.equal(s.winner, LORD); assert.equal(s.endReason, 'lord');
  assert.ok(ev.some((e) => e.type === 'lord_wins' && e.how === 'chaos'));
  const v = playOut(endgame({ ...qf, finalTie: 'initiative' }), 30).s;
  assert.equal(v.round, 27); assert.ok([0, 1].includes(v.winner)); assert.equal(v.tieBreak, 'initiative');
  const dist = (i) => (i - v.initiative + 4) % 4;
  assert.equal(v.winner, dist(0) < dist(1) ? 0 : 1);
});

// ---------- P1.12 research event types ----------
import { researchEvents, takeoverEvent, fallbackEvent, RESEARCH_TYPES } from '../research.js';

test('P1.12 throne_strike_on_partner: a claim on the Throne held by your partner is logged, and is not a betrayal', () => {
  const s = at(10); s.owner[THRONE] = 1; s.owner[T('E4')] = 0; s.owner[T('F5')] = 1;
  s.pacts.push({ id: 80, type: 'NON_AGGRESSION', a: 0, b: 1, start: 9, end: 12, exiting: false });
  const b = beginRound(s), res = step(b, [{ act: 'claim', tile: THRONE }]);
  const ev = researchEvents(b, res);
  assert.deepEqual(ev.find((e) => e.type === 'throne_strike_on_partner'), { round: 11, type: 'throne_strike_on_partner', actor: 0, target: 1, took: true });
  assert.ok(!ev.some((e) => e.type === 'betrayal'));
});

test('P1.12 fight_while_peace_zero: the first fight in rounds 10 to 12 names who fought', () => {
  const s = at(10); s.owner[T('D3')] = 0; s.owner[T('C3')] = 1; s.players[0].grain = 3;
  const b = beginRound(s); // round 11, no fight yet
  const ev = researchEvents(b, step(b, [{}, { act: 'claim', tile: T('D3'), mercs: false }, {}]));
  const later = researchEvents(b, step(b, [{}, { act: 'raid', king: 0 }]));
  assert.ok(ev.some((e) => e.type === 'fight_while_peace_zero') || later.some((e) => e.type === 'fight_while_peace_zero'));
  assert.deepEqual(later.find((e) => e.type === 'fight_while_peace_zero')?.actors, [1]);
  const early = at(5); early.owner[T('C3')] = 1; early.owner[T('D3')] = 0;
  const eb = beginRound(early);
  assert.ok(!researchEvents(eb, step(eb, [{}, { act: 'raid', king: 0 }])).some((e) => e.type === 'fight_while_peace_zero'));
});

test('P1.12 betrayal, renege and credit come from the engine events; takeover and fallback have fixed shapes', () => {
  const s = at(10); s.owner[T('D3')] = 0; s.owner[T('C3')] = 1;
  s.pacts.push({ id: 81, type: 'NON_AGGRESSION', a: 0, b: 1, start: 9, end: 12, exiting: false });
  const b = beginRound(s), ev = researchEvents(b, step(b, [{}, { act: 'raid', king: 0 }]));
  assert.deepEqual(ev.find((e) => e.type === 'betrayal'), { round: 11, type: 'betrayal', actor: 1, target: 0, via: 'RAID' });
  const inv = invaded(14, [THRONE, ...ROYAL]); inv.owner[T('D6')] = 1; inv.players[1].mercUntil = 20;
  const ib = beginRound(inv), cev = researchEvents(ib, step(ib, [{}, { act: 'claim', tile: T('D5'), mercs: true }]));
  assert.deepEqual(cev.find((e) => e.type === 'credit'), { round: 15, type: 'credit', actor: 1, tile: 'D5', supporters: [], throne: false, kind: 'invasion' });
  assert.deepEqual(takeoverEvent(7, 2, 3), { round: 7, type: 'takeover', actor: 2, missed: 3 });
  assert.deepEqual(fallbackEvent(7, 3, 'timeout', true), { round: 7, type: 'fallback', actor: 3, reason: 'timeout', correlated: true });
  assert.equal(RESEARCH_TYPES.length, 8);
});

// ---------- Gate 1 rule changes (D22, D23) ----------
test('D22 the lord names a king-held Throne that touches his land, and his Throne defends at 2', () => {
  const s = invaded(14, [...ROYAL]); s.owner[THRONE] = 1; s.owner[T('D4')] = 1; // Yew holds the Throne, he holds the mines
  const b = beginRound(s);
  assert.equal(b.lord.target, THRONE);
  const res = step(b, []);
  assert.equal(res.state.owner[THRONE], LORD); // attack 3 beats the bare Throne
  const s2 = invaded(14, [THRONE, ...ROYAL]); s2.owner[T('D6')] = 1;
  const b2 = beginRound(s2);
  assert.notEqual(b2.lord.target, THRONE); // his own Throne is never his target
  assert.equal(observe(b2, 1).lord?.throneDefence ?? qf.lordThroneDefence, 2);
});

test('D23 the first study keeps Gold and pays Fortify in Grain', () => {
  const s = at(2, qw); s.players[0].grain = 3; s.players[0].gold = 4;
  const res = step(beginRound(s), [{ act: 'fortify', tile: T('B2') }]);
  assert.equal(res.effective[0].act, 'fortify');
  const p = res.state.players[0];
  assert.ok(p.gold >= 4, 'Gold is not spent on Fortify');
  assert.ok(createMatch({ config: qw, seed: 1 }).players.every((q) => q.gold === qf.startGold));
  const poor = at(2, qw); poor.players[0].grain = 0; poor.players[0].gold = 8;
  assert.equal(step(beginRound(poor), [{ act: 'fortify', tile: T('B2') }]).effective[0].act, 'wait');
});
