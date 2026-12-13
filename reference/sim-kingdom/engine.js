// Frontier Outpost: Kingdom rules engine.
// Pure and deterministic: step(state, actions) returns a new state plus the events it produced.
// Same seed + same trouble schedule + same actions => same match.
// Tiles are flat typed arrays (index = y * size + x) so thousands of matches run in seconds.

import { Rng } from './rng.js';
import { BASELINE } from './config.js';

export const ACTIONS = ['claim', 'support', 'fortify', 'raid', 'harvest', 'wait'];
export const KIND = { plain: 0, castle: 1, farm: 2, mine: 3 };

// ---------- geometry ----------

const neighbourCache = new Map();
export function neighbours(size) {
  if (neighbourCache.has(size)) return neighbourCache.get(size);
  const out = [];
  for (let t = 0; t < size * size; t++) {
    const x = t % size, y = (t / size) | 0, n = [];
    if (x > 0) n.push(t - 1);
    if (x < size - 1) n.push(t + 1);
    if (y > 0) n.push(t - size);
    if (y < size - 1) n.push(t + size);
    out.push(n);
  }
  neighbourCache.set(size, out);
  return out;
}

/** Rotate (x, y) by 90 degrees clockwise k times about the board centre. Seat k's castle is the image of (0,0). */
export function rot(x, y, k, size) {
  for (let i = 0; i < k; i++) [x, y] = [size - 1 - y, x];
  return [x, y];
}

export const manhattan = (a, b, size) =>
  Math.abs((a % size) - (b % size)) + Math.abs(((a / size) | 0) - ((b / size) | 0));

export const upkeepMult = (era, cfg) => (era >= 3 ? cfg.era3UpkeepMult : era === 2 ? cfg.era2UpkeepMult : 1);

export function eraOf(round, cfg) {
  let e = 1;
  cfg.eraStarts.forEach((start, i) => { if (round >= start) e = i + 1; });
  return e;
}

// ---------- setup ----------

function buildBoard(cfg) {
  const n = cfg.size, N = n * n;
  const owner = new Int8Array(N).fill(-1);
  const kind = new Uint8Array(N);
  const throne = new Uint8Array(N);
  const acq = new Int32Array(N);
  const castles = [];
  for (let k = 0; k < 4; k++) {
    const at = ([x, y]) => { const [rx, ry] = rot(x, y, k, n); return ry * n + rx; };
    const c = at([0, 0]);
    kind[c] = KIND.castle; owner[c] = k; castles.push(c);
    for (const p of cfg.map.farms) kind[at(p)] = KIND.farm;
    for (const p of cfg.map.mines) kind[at(p)] = KIND.mine;
    for (const p of cfg.map.throne) throne[at(p)] = 1;
    for (const p of cfg.map.start) owner[at(p)] = k;
  }
  return { owner, kind, throne, acq, castles };
}

/**
 * @param {object} o
 * @param {object} [o.config]
 * @param {number} [o.seed]
 * @param {string[]} [o.seats]  labels for logging only (strategy names); no rule reads them
 * @param {{round:number, card:string, target:number}[]} [o.schedule] trouble schedule; built from the seed if absent
 */
export function createMatch({ config = BASELINE, seed = 1, seats = ['p0', 'p1', 'p2', 'p3'], schedule } = {}) {
  const cfg = config;
  const rng = new Rng(seed);
  const board = buildBoard(cfg);
  const players = [0, 1, 2, 3].map((i) => ({
    seat: i, label: seats[i], grain: cfg.startGrain, gold: cfg.startGold, vp: 0,
    skip: 0, merc: 0, mercOfferRound: 0, droughtUntil: 0,
  }));
  const sched = schedule ?? randomSchedule(cfg, rng);
  return {
    config: cfg, seed, rng: rng.s, round: 0, over: false,
    ...board, fortUntil: new Int16Array(cfg.size * cfg.size), seq: 0,
    players, pacts: [], offers: [], announces: [],
    throneHolder: -1, throneStreak: 0,
    schedule: sched,
    winner: -1, endReason: null, tieBreak: null,
    snapshots: {}, lastEvents: [],
  };
}

// ---------- trouble schedules ----------

/** Pure random: shuffle the deck, one card per trouble round, random target seat. */
export function randomSchedule(cfg, rng) {
  if (cfg.troubleMode === 'off') return [];
  const deck = rng.shuffle([...cfg.deck]);
  return cfg.troubleRounds.map((round, i) => ({ round, card: deck[i % deck.length], target: rng.int(4) }));
}

// GF(4) orthomorphism: sigma(k) and sigma(k) XOR k are both permutations of {0,1,2,3}.
const SIGMA = [0, 2, 3, 1];

/**
 * Fair rotation over a block of 4 matches. Seat assignment in match k of the block is
 * strategy i -> seat (i XOR k) (a symmetry of the square, so neighbour relations are kept).
 * Card j's target in match k is base_j XOR SIGMA[k]. Over the block every SEAT and every
 * STRATEGY receives each scheduled card exactly once.
 * (With plain cyclic rotation of both seats and targets the same strategy would be hit all 4 times.)
 */
export function fairBlock(cfg, blockSeed) {
  if (cfg.troubleMode === 'off') return [[], [], [], []];
  const rng = new Rng(blockSeed * 7919 + 13);
  const deck = rng.shuffle([...cfg.deck]);
  const base = cfg.troubleRounds.map((round, i) => ({ round, card: deck[i % deck.length], target: rng.int(4) }));
  return [0, 1, 2, 3].map((k) => base.map((t) => ({ ...t, target: t.target ^ SIGMA[k] })));
}
export const seatOf = (strategyIndex, k) => strategyIndex ^ k;

// ---------- helpers ----------

export function tilesOf(s, p) {
  const out = [];
  for (let t = 0; t < s.owner.length; t++) if (s.owner[t] === p) out.push(t);
  return out;
}

function countBy(s, p) {
  let tiles = 0, farms = 0, mines = 0, throne = 0;
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== p) continue;
    tiles++;
    if (s.kind[t] === KIND.farm) farms++;
    else if (s.kind[t] === KIND.mine) mines++;
    if (s.throne[t]) throne++;
  }
  return { tiles, farms, mines, throne };
}
export { countBy as counts };

export function adjacentToOwn(s, t, p, owner = s.owner) {
  for (const n of neighbours(s.config.size)[t]) if (owner[n] === p) return true;
  return false;
}

export function borders(s, a, b, owner = s.owner) {
  const nb = neighbours(s.config.size);
  for (let t = 0; t < owner.length; t++) {
    if (owner[t] !== a) continue;
    for (const n of nb[t]) if (owner[n] === b) return true;
  }
  return false;
}

export const hasPact = (s, a, b) => s.pacts.some((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));

function clone(s) {
  return {
    ...s,
    owner: s.owner.slice(), kind: s.kind.slice(), throne: s.throne.slice(), acq: s.acq.slice(),
    fortUntil: s.fortUntil.slice(),
    players: s.players.map((p) => ({ ...p })),
    pacts: s.pacts.map((q) => ({ ...q })),
    offers: s.offers.map((q) => ({ ...q })),
    snapshots: { ...s.snapshots },
  };
}

function throneScore(cfg, held, total) {
  switch (cfg.throneMode) {
    case 'full': return held === total ? cfg.throneFullVP : 0;
    case 'perTile': return held * cfg.thronePerTileVP;
    case 'bonus': return held * cfg.thronePerTileVP + (held === total ? cfg.throneFullVP : 0);
    default: return held === total ? cfg.throneFullVP : held * cfg.thronePerTileVP; // literal
  }
}

export function scoreNow(s, p) {
  const cfg = s.config;
  const c = countBy(s, p);
  const thronesTotal = s.throne.reduce((a, b) => a + b, 0);
  const granary = cfg.grainPerVP > 0 ? Math.floor(s.players[p].grain / cfg.grainPerVP) : 0;
  const pacts = cfg.pactVP ? s.pacts.filter((q) => q.a === p || q.b === p).length * cfg.pactVP : 0;
  return Math.floor(c.tiles / cfg.tilesPerVP) + throneScore(cfg, c.throne, thronesTotal) + c.mines * cfg.mineVP + granary + pacts;
}

// ---------- validation ----------

export const claimPrice = (s, t) => (s.owner[t] >= 0 ? s.config.attackCost : s.config.claimCost);

/** Check a raw action. Invalid actions become 'wait' and are logged. */
export function normalize(raw, p, s) {
  const WAIT = { act: 'wait' };
  if (raw == null) return { action: WAIT, error: null };
  const cfg = s.config, me = s.players[p], N = s.owner.length;
  const okTile = (t) => Number.isInteger(t) && t >= 0 && t < N;
  const okPlayer = (q) => Number.isInteger(q) && q >= 0 && q < 4 && q !== p;
  switch (raw.act) {
    case 'claim':
      if (!okTile(raw.tile)) return { action: WAIT, error: 'claim needs a tile' };
      if (s.kind[raw.tile] === KIND.castle) return { action: WAIT, error: 'castles cannot be taken' };
      if (s.owner[raw.tile] === p) return { action: WAIT, error: 'already yours' };
      if (!adjacentToOwn(s, raw.tile, p)) return { action: WAIT, error: 'not adjacent to your land' };
      if (me.gold < claimPrice(s, raw.tile)) return { action: WAIT, error: 'not enough gold' };
      return { action: { act: 'claim', tile: raw.tile } };
    case 'support':
      if (!okPlayer(raw.player) || !okTile(raw.tile)) return { action: WAIT, error: 'support needs another player and a tile' };
      return { action: { act: 'support', player: raw.player, tile: raw.tile } };
    case 'fortify':
      if (!okTile(raw.tile) || s.owner[raw.tile] !== p) return { action: WAIT, error: 'fortify needs one of your tiles' };
      if (me.gold < cfg.fortifyCost) return { action: WAIT, error: 'not enough gold' };
      return { action: { act: 'fortify', tile: raw.tile } };
    case 'raid':
      if (!okPlayer(raw.target)) return { action: WAIT, error: 'raid needs another player' };
      if (cfg.raidNeedsBorder && !borders(s, p, raw.target)) return { action: WAIT, error: 'raid target does not border you' };
      return { action: { act: 'raid', target: raw.target } };
    case 'harvest': return { action: { act: 'harvest' } };
    case 'wait': return { action: WAIT };
    default: return { action: WAIT, error: `unknown action "${raw.act}"` };
  }
}

// ---------- the round ----------

/**
 * Resolve one round. Simultaneous actions, fixed phase order:
 * diplomacy -> hire mercenaries -> pay costs -> fortify -> raid -> claim -> income ->
 * trouble -> upkeep -> throne streak / sudden victory -> scoring -> end.
 * Raids and claims are checked against ownership and grain at the START of the round.
 *
 * actions[i] = { act, tile?, player?, target?, offerPact?: number[], breakPact?: number[],
 *               announce?: number (tile you intend to claim next round), hire?: boolean }
 */
export function step(prev, actions = []) {
  if (prev.over) throw new Error('match is over');
  const s = clone(prev);
  const cfg = s.config;
  const rng = new Rng(s.rng);
  const r = (s.round += 1);
  const era = eraOf(r, cfg);
  const P = s.players;
  const startOwner = prev.owner;
  const startGrain = P.map((p) => p.grain);
  const events = [];
  const emit = (e) => { events.push({ round: r, ...e }); };

  // 1. Normalise; players who must skip lose their action.
  const eff = [];
  for (let i = 0; i < 4; i++) {
    const raw = actions[i];
    const { action, error } = normalize(raw, i, prev);
    if (P[i].skip > 0) {
      P[i].skip -= 1;
      eff[i] = { act: 'wait' };
      emit({ type: 'skipped', actor: i });
    } else {
      eff[i] = action;
      if (error) emit({ type: 'invalid', actor: i, reason: error });
    }
  }

  // 2. Diplomacy (free, public). Offers persist until accepted or the offerer attacks.
  const announces = [];
  for (let i = 0; i < 4; i++) {
    const raw = actions[i] ?? {};
    for (const q of raw.breakPact ?? []) {
      if (hasPact(s, i, q)) {
        s.pacts = s.pacts.filter((x) => !((x.a === i && x.b === q) || (x.a === q && x.b === i)));
        emit({ type: 'pact_cancelled', actor: i, target: q });
      }
    }
    if (cfg.pactsEnabled) {
      for (const q of raw.offerPact ?? []) {
        if (!Number.isInteger(q) || q < 0 || q > 3 || q === i || hasPact(s, i, q)) continue;
        if (!s.offers.some((o) => o.from === i && o.to === q)) { s.offers.push({ from: i, to: q, round: r }); emit({ type: 'pact_offer', actor: i, target: q }); }
      }
    }
    if (Number.isInteger(raw.announce)) announces.push({ player: i, tile: raw.announce });
  }

  // 3. Hire mercenaries (only in the round after the offer).
  for (let i = 0; i < 4; i++) {
    if (actions[i]?.hire && P[i].mercOfferRound === r && P[i].gold >= cfg.mercCost) {
      P[i].gold -= cfg.mercCost; P[i].merc += cfg.mercBonus;
      emit({ type: 'mercs_hired', actor: i });
    }
  }

  // 4. Pay costs (re-checked after hiring).
  for (let i = 0; i < 4; i++) {
    const a = eff[i];
    const cost = a.act === 'claim' ? claimPrice(prev, a.tile) : a.act === 'fortify' ? cfg.fortifyCost : 0;
    if (cost) {
      if (P[i].gold < cost) { emit({ type: 'invalid', actor: i, reason: 'not enough gold' }); eff[i] = { act: 'wait' }; }
      else P[i].gold -= cost;
    }
  }

  // Pact breaking: claiming a partner's tile or raiding a partner while a pact is active.
  for (let i = 0; i < 4; i++) {
    const a = eff[i];
    const victim = a.act === 'raid' ? a.target : a.act === 'claim' ? startOwner[a.tile] : -1;
    if (victim >= 0 && hasPact(s, i, victim)) {
      s.pacts = s.pacts.filter((x) => !((x.a === i && x.b === victim) || (x.a === victim && x.b === i)));
      P[i].vp -= cfg.pactBreakVP;
      emit({ type: 'pact_broken', actor: i, target: victim, via: a.act });
    }
    if (victim >= 0) s.offers = s.offers.filter((o) => !(o.from === i && o.to === victim));
  }

  // 5. Fortify.
  const fortifiedThisRound = new Set();
  for (let i = 0; i < 4; i++) {
    if (eff[i].act !== 'fortify') continue;
    s.fortUntil[eff[i].tile] = r + cfg.fortifyRounds - 1;
    fortifiedThisRound.add(i);
    emit({ type: 'fortify', actor: i, tile: eff[i].tile });
  }

  // 6. Raid: amount from the target's grain at the start of the round, split in random order.
  const raidsOn = {};
  for (let i = 0; i < 4; i++) if (eff[i].act === 'raid') (raidsOn[eff[i].target] ??= []).push(i);
  for (const tk of Object.keys(raidsOn)) {
    const t = +tk;
    let available = startGrain[t];
    for (const i of rng.shuffle(raidsOn[t])) {
      if (fortifiedThisRound.has(t)) { emit({ type: 'raid_blocked', actor: i, target: t }); continue; }
      const amt = Math.min(cfg.raidAmount, available, P[t].grain);
      available -= amt; P[t].grain -= amt; P[i].grain += amt;
      emit({ type: 'raid', actor: i, target: t, amount: amt });
    }
  }

  // 7. Claims, all against start-of-round ownership.
  const claimsOn = new Map();
  for (let i = 0; i < 4; i++) if (eff[i].act === 'claim') {
    const t = eff[i].tile;
    if (!claimsOn.has(t)) claimsOn.set(t, []);
    claimsOn.get(t).push(i);
  }
  const supportFor = (player, tile, exclude) => {
    let n = 0;
    for (let j = 0; j < 4; j++) if (j !== exclude && eff[j].act === 'support' && eff[j].player === player && eff[j].tile === tile) n++;
    return n;
  };
  const attackerWinsTies = era >= cfg.attackerWinsTiesFromEra;
  const wins = [];
  for (const [t, claimants] of claimsOn) {
    const owner = startOwner[t];
    if (owner < 0) {
      if (claimants.length === 1) wins.push([t, claimants[0], null]);
      else for (const i of claimants) emit({ type: 'claim_bounced', actor: i, tile: t, reason: 'contested neutral' });
      continue;
    }
    const fort = prev.fortUntil[t] >= r || s.fortUntil[t] >= r ? cfg.fortifyBonus : 0;
    const def = cfg.baseDefence + fort + supportFor(owner, t, owner);
    const att = claimants.map((i) => ({ i, a: cfg.baseAttack + supportFor(i, t, i) + P[i].merc }));
    for (const { i } of att) P[i].merc = 0; // mercenaries are used up on the next enemy claim
    att.sort((x, y) => y.a - x.a);
    const best = att[0];
    if (att.length > 1 && att[1].a === best.a) {
      for (const { i, a } of att) emit({ type: 'claim_bounced', actor: i, tile: t, target: owner, reason: 'attackers tied', attack: a, defence: def });
    } else if (best.a > def || (best.a === def && attackerWinsTies)) {
      wins.push([t, best.i, { attack: best.a, defence: def, from: owner }]);
      for (const { i, a } of att.slice(1)) emit({ type: 'claim_failed', actor: i, tile: t, target: owner, attack: a, defence: def });
    } else {
      for (const { i, a } of att) emit({ type: 'claim_failed', actor: i, tile: t, target: owner, attack: a, defence: def });
    }
  }
  for (const [t, i, info] of wins) {
    s.owner[t] = i; s.acq[t] = ++s.seq; s.fortUntil[t] = 0;
    emit({ type: 'claim', actor: i, tile: t, ...(info ? { target: info.from, attack: info.attack, defence: info.defence } : {}) });
  }

  // 8. Income.
  for (let i = 0; i < 4; i++) {
    const c = countBy(s, i);
    let grain = cfg.castleGrain + c.farms * cfg.farmGrain;
    if (eff[i].act === 'harvest') grain *= cfg.harvestMult;
    if (P[i].droughtUntil >= r) grain = Math.floor(grain * cfg.droughtFactor);
    P[i].grain += grain;
    P[i].gold += c.mines * cfg.mineGold;
  }

  // 9. Trouble.
  for (const tr of s.schedule) if (tr.round === r) applyTrouble(s, tr, rng, emit);

  // 10. Upkeep.
  if (r % cfg.upkeepEvery === 0) {
    const mult = upkeepMult(era, cfg);
    for (let i = 0; i < 4; i++) {
      const due = Math.ceil(countBy(s, i).tiles / cfg.upkeepTilesPer) * mult;
      if (P[i].grain >= due) { P[i].grain -= due; continue; }
      P[i].grain = 0;
      const lost = loseNewestTile(s, i);
      P[i].skip = Math.max(P[i].skip, cfg.upkeepFailSkip);
      emit({ type: 'starved', actor: i, due, tile: lost });
    }
  }

  // 11. Throne streak and sudden victory.
  const thrones = [];
  for (let t = 0; t < s.throne.length; t++) if (s.throne[t]) thrones.push(t);
  const h = s.owner[thrones[0]];
  const full = h >= 0 && thrones.every((t) => s.owner[t] === h);
  if (full) { s.throneStreak = s.throneHolder === h ? s.throneStreak + 1 : 1; s.throneHolder = h; }
  else { s.throneHolder = -1; s.throneStreak = 0; }
  if (full && cfg.suddenVictoryRounds > 0 && s.throneStreak >= cfg.suddenVictoryRounds) {
    s.over = true; s.winner = h; s.endReason = 'sudden'; s.tieBreak = null;
    emit({ type: 'sudden_victory', actor: h });
  }

  // 12. Scoring.
  if (!s.over && cfg.scoringRounds.includes(r)) {
    const mult = r === cfg.rounds ? cfg.finalScoringMult : 1;
    for (let i = 0; i < 4; i++) P[i].vp += scoreNow(s, i) * mult;
    s.snapshots[r] = P.map((p, i) => ({ vp: p.vp, tiles: countBy(s, i).tiles, res: p.grain + p.gold }));
    emit({ type: 'scoring', vp: P.map((p) => p.vp) });
  }

  // 13. End.
  if (!s.over && r >= cfg.rounds) {
    s.over = true; s.endReason = 'rounds';
    const { winner, level } = rankWinner(s, rng);
    s.winner = winner; s.tieBreak = level;
    emit({ type: 'match_end', actor: winner, level });
  }

  // Pacts form when two kings have offered each other (offer records are public).
  for (const o of s.offers) {
    if (s.offers.some((x) => x.from === o.to && x.to === o.from) && !hasPact(s, o.from, o.to)) {
      s.pacts.push({ a: Math.min(o.from, o.to), b: Math.max(o.from, o.to), since: r });
      emit({ type: 'pact', actor: o.from, target: o.to });
    }
  }
  s.offers = s.offers.filter((o) => !hasPact(s, o.from, o.to));

  s.announces = announces;
  s.rng = rng.s;
  s.lastEvents = events;
  return { state: s, events, effective: eff };
}

function loseNewestTile(s, p) {
  let best = -1;
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] === p && s.kind[t] !== KIND.castle && (best < 0 || s.acq[t] > s.acq[best])) best = t;
  }
  if (best >= 0) { s.owner[best] = -1; s.fortUntil[best] = 0; }
  return best;
}

/** Winner by VP, then tiles, then grain+gold, then a seeded coin flip. Returns the deciding level. */
export function rankWinner(s, rng) {
  const keys = [
    ['vp', (i) => s.players[i].vp],
    ['tiles', (i) => countBy(s, i).tiles],
    ['resources', (i) => s.players[i].grain + s.players[i].gold],
  ];
  let alive = [0, 1, 2, 3];
  for (const [name, f] of keys) {
    const top = Math.max(...alive.map(f));
    const next = alive.filter((i) => f(i) === top);
    if (next.length === 1) return { winner: next[0], level: name };
    alive = next;
  }
  return { winner: alive[rng.int(alive.length)], level: 'coin' };
}

// ---------- troubles ----------

export function applyTrouble(s, { card, target }, rng, emit) {
  const cfg = s.config, p = s.players[target], r = s.round;
  const nb = neighbours(cfg.size);
  const neutralNear = (radius) => {
    const own = tilesOf(s, target);
    const out = [];
    for (let t = 0; t < s.owner.length; t++) {
      if (s.owner[t] !== -1 || s.kind[t] !== KIND.plain || s.throne[t]) continue;
      if (own.some((o) => manhattan(o, t, cfg.size) <= radius)) out.push(t);
    }
    return out;
  };
  const e = { type: 'trouble', card, target };
  switch (card) {
    case 'drought': p.droughtUntil = r + cfg.droughtRounds; break; // the next droughtRounds income phases
    case 'plague': e.amount = Math.min(cfg.plagueGrain, p.grain); p.grain -= e.amount; break;
    case 'revolt': {
      let own = tilesOf(s, target).filter((t) => s.kind[t] !== KIND.castle);
      if (cfg.troublePlainOnly && own.some((t) => s.kind[t] === KIND.plain && !s.throne[t])) own = own.filter((t) => s.kind[t] === KIND.plain && !s.throne[t]);
      if (own.length) { const t = own[rng.int(own.length)]; s.owner[t] = -1; s.fortUntil[t] = 0; e.tile = t; }
      break;
    }
    case 'bandits':
      if (cfg.banditsTake === 'grain' ? p.grain < cfg.banditsGrain && p.gold >= cfg.banditsGold : p.gold >= cfg.banditsGold) { p.gold -= cfg.banditsGold; e.gold = cfg.banditsGold; }
      else { e.grain = Math.min(cfg.banditsGrain, p.grain); p.grain -= e.grain; }
      break;
    case 'goldStrike': {
      let c = neutralNear(cfg.goldStrikeRadius);
      if (!c.length) c = neutralNear(cfg.size * 2);
      if (c.length) { const t = c[rng.int(c.length)]; s.kind[t] = KIND.mine; e.tile = t; }
      break;
    }
    case 'bumper': p.grain += cfg.bumperGrain; break;
    case 'mercenaries': p.mercOfferRound = r + 1; break;
    case 'refugees': {
      for (let k = 0; k < cfg.refugeeTiles; k++) {
        const castle = s.castles[target];
        const plainOk = (t) => !cfg.troublePlainOnly || (s.kind[t] === KIND.plain && !s.throne[t]);
        let c = nb[castle].filter((t) => s.owner[t] === -1 && plainOk(t));
        if (!c.length) c = [...new Set(tilesOf(s, target).flatMap((t) => nb[t]))].filter((t) => s.owner[t] === -1 && !s.throne[t] && plainOk(t));
        if (!c.length) break;
        const t = c[rng.int(c.length)];
        s.owner[t] = target; s.acq[t] = ++s.seq; e.tile = t;
      }
      break;
    }
    case 'none': break;                    // placeholder used by ablation runs
    case 'nudge': p.grain += 1; break;     // placebo used to measure how chaotic the bots are
    default: throw new Error(`unknown trouble ${card}`);
  }
  emit(e);
}

// ---------- observation ----------

/** Everything a king may know. The board, purses and diplomacy are public; the trouble deck is not. */
export function observe(s, me) {
  const cfg = s.config;
  return {
    config: cfg, round: s.round, rounds: cfg.rounds, era: eraOf(s.round + 1, cfg), me, over: s.over,
    owner: s.owner.slice(), kind: s.kind.slice(), throne: s.throne.slice(), fortUntil: s.fortUntil.slice(),
    castles: s.castles,
    players: s.players.map((p, i) => ({ seat: i, grain: p.grain, gold: p.gold, vp: p.vp, skip: p.skip, merc: p.merc, ...countBy(s, i) })),
    mercOffer: s.players[me].mercOfferRound === s.round + 1,
    pacts: s.pacts.map((q) => ({ ...q })),
    offersToMe: s.offers.filter((o) => o.to === me).map((o) => o.from),
    myOffers: s.offers.filter((o) => o.from === me).map((o) => o.to),
    announces: s.announces.map((a) => ({ ...a })),
    throneHolder: s.throneHolder, throneStreak: s.throneStreak,
    nextTroubleRound: cfg.troubleMode === 'off' ? null : (cfg.troubleRounds.find((x) => x > s.round) ?? null),
    events: s.lastEvents,
  };
}
