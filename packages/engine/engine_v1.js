// Frontier Outpost: Kingdom, ruleset v1 engine.
// Pure and deterministic. A round is beginRound(state) (events, bounties: what players see before
// choosing) followed by step(state, actions) (resolution steps 1-16 of rules §9.2).
// Same seed + same schedule + same actions => same match.

import { Rng } from './rng.js';
import { KINGDOM_V1 } from './config_v1.js';

export const K = { plain: 0, castle: 1, farm: 2, mine: 3, village: 4, forest: 5, bridge: 6, throne: 7, river: 8 };
const CODE = { P: K.plain, K: K.castle, F: K.farm, M: K.mine, V: K.village, W: K.forest, B: K.bridge, T: K.throne, '~': K.river };
const KIND_NAME = Object.fromEntries(Object.entries(K).map(([k, v]) => [v, k]));
export const ACTIONS = ['claim', 'fortify', 'support', 'harvest', 'raid', 'court', 'scheme', 'wait'];
/** Owner code of the foreign lord's tiles (kings are 0..3, neutral -1). Never present unless a lord flag is on. */
export const LORD = 4;

// ---------- geometry ----------

export const label = (t, n = 9) => 'ABCDEFGHI'[t % n] + (((t / n) | 0) + 1);
export const tileOf = (s, n = 9) => (s.charCodeAt(1) - 49) * n + (s.charCodeAt(0) - 65);
const rot = (t, n) => { const x = t % n, y = (t / n) | 0; return x * n + (n - 1 - y); }; // (x,y) -> (n-1-y, x)

const nbCache = new Map();
export function neighbours(n) {
  if (nbCache.has(n)) return nbCache.get(n);
  const out = [];
  for (let t = 0; t < n * n; t++) {
    const x = t % n, y = (t / n) | 0, a = [];
    if (y > 0) a.push(t - n);
    if (x > 0) a.push(t - 1);
    if (x < n - 1) a.push(t + 1);
    if (y < n - 1) a.push(t + n);
    out.push(a);
  }
  nbCache.set(n, out);
  return out;
}

export const eraOf = (r, cfg) => (r >= cfg.eraStarts[2] ? 3 : r >= cfg.eraStarts[1] ? 2 : 1);
const eraEnd = (r, cfg) => (r < cfg.eraStarts[1] ? cfg.eraStarts[1] - 1 : r < cfg.eraStarts[2] ? cfg.eraStarts[2] - 1 : cfg.rounds);

// ---------- board ----------

const boardCache = new Map();
export function board(cfg) {
  const key = cfg.map.join('|');
  if (boardCache.has(key)) return boardCache.get(key);
  const n = cfg.size;
  const kind = new Uint8Array(n * n);
  cfg.map.forEach((row, y) => [...row].forEach((c, x) => { kind[y * n + x] = CODE[c]; }));
  for (let t = 0; t < n * n; t++) if (kind[rot(t, n)] !== kind[t]) throw new Error(`map is not rotationally symmetric at ${label(t, n)}`);
  const royal = new Uint8Array(n * n);
  for (const l of cfg.royalMines) royal[tileOf(l, n)] = 1;
  const castles = cfg.start.map((s) => tileOf(s[0], n));
  const throne = kind.indexOf(K.throne);
  const bridges = [], quadrant = new Int8Array(n * n).fill(-1);
  for (let t = 0; t < n * n; t++) if (kind[t] === K.bridge) bridges.push(t);
  const h = (n - 1) / 2;
  for (let t = 0; t < n * n; t++) {
    const x = t % n, y = (t / n) | 0;
    if (x === h || y === h) continue;
    quadrant[t] = x < h ? (y < h ? 0 : 3) : (y < h ? 1 : 2);
  }
  const b = { n, kind, royal, castles, throne, bridges, quadrant, nb: neighbours(n) };
  boardCache.set(key, b);
  return b;
}

// ---------- schedules: events and bounties ----------

function streamRng(seed, stream) { return new Rng((Math.imul(seed >>> 0, 2654435761) ^ Math.imul(stream + 1, 40503) ^ 0x9e3779b9) >>> 0); }

function drawKingdom(cfg, rng) {
  for (let tries = 0; tries < 1000; tries++) {
    const pick = rng.shuffle([...cfg.kingdomCards]).slice(0, cfg.kingdomRounds.length);
    const ok = pick.every((c, i) => !cfg.kingdomSlots[c] || cfg.kingdomSlots[c].includes(cfg.kingdomRounds[i]))
      && (cfg.catchUpGuarantee === false || pick.some((c) => cfg.catchUpCards.includes(c))); // DECISIONS D16
    if (ok) return pick;
  }
  throw new Error('no legal kingdom draw');
}

function drawBounties(cfg, rng, b) {
  const n = b.n;
  const startSet = new Set(cfg.start.flat().map((l) => tileOf(l, n)));
  const q0 = []; const border = [];
  const h = (n - 1) / 2;
  for (let t = 0; t < n * n; t++) {
    if (b.quadrant[t] !== 0 || startSet.has(t) || b.kind[t] === K.river) continue;
    q0.push(t);
    const x = t % n, y = (t / n) | 0;
    if (x === h - 1 || y === h - 1) border.push(t);
  }
  const orbit = (t) => { const o = [t]; for (let k = 1; k < 4; k++) o.push(rot(o[k - 1], n)); return o; };
  return cfg.bountyWaves.map((w) => {
    let tiles;
    if (w.where === 'bridges') tiles = [...b.bridges];
    else if (w.where === 'royal') tiles = cfg.royalMines.map((l) => tileOf(l, n));
    else tiles = orbit((w.where === 'border' ? border : q0)[rng.int(w.where === 'border' ? border.length : q0.length)]);
    return { round: w.round, type: w.type, amount: w.amount, tiles };
  });
}

// GF(4) orthomorphism: SIGMA[k] and SIGMA[k] ^ k are both permutations.
const SIGMA = [0, 2, 3, 1];
export const seatOf = (strategyIndex, k) => strategyIndex ^ k;

/**
 * Block of 4 matches sharing a block seed (rules §7.4). The block fixes the cards, slot order, kingdom
 * cards, bounty positions and a seat permutation sigma. Personal slot j hits seat sigma_j XOR SIGMA[k] in
 * match k. With strategies seated i XOR k, every seat AND every strategy gets every personal card once.
 * (The spec's (sigma_j + k) mod 4 balances seats but cannot also balance strategies: a cyclic Latin square
 * of order 4 has no orthogonal mate.)
 */
export function fairBlockV1(cfg, blockSeed) {
  const b = board(cfg);
  const rng = streamRng(blockSeed, 11);
  const bounties = drawBounties(cfg, rng, b);
  if (cfg.troubleMode === 'off') return [0, 1, 2, 3].map(() => ({ events: [], bounties }));
  const personal = rng.shuffle([...rng.shuffle([...cfg.blessings]).slice(0, 2), ...rng.shuffle([...cfg.curses]).slice(0, 2)]);
  const kingdom = drawKingdom(cfg, rng);
  const sigma = rng.shuffle([0, 1, 2, 3]);
  return [0, 1, 2, 3].map((k) => ({
    bounties,
    events: [
      ...cfg.personalRounds.map((round, j) => ({ round, card: personal[j], personal: true, target: sigma[j] ^ SIGMA[k] })),
      ...cfg.kingdomRounds.map((round, j) => ({ round, card: kingdom[j], personal: false, target: -1 })),
    ].sort((a, c) => a.round - c.round),
  }));
}

/** Pure random: own cards per match, personal targets drawn independently (a seat can be hit twice). */
export function randomScheduleV1(cfg, seed) {
  const b = board(cfg);
  const rng = streamRng(seed, 12);
  const bounties = drawBounties(cfg, rng, b);
  if (cfg.troubleMode === 'off') return { events: [], bounties };
  const personal = rng.shuffle([...rng.shuffle([...cfg.blessings]).slice(0, 2), ...rng.shuffle([...cfg.curses]).slice(0, 2)]);
  const kingdom = drawKingdom(cfg, rng);
  return {
    bounties,
    events: [
      ...cfg.personalRounds.map((round, j) => ({ round, card: personal[j], personal: true, target: rng.int(4) })),
      ...cfg.kingdomRounds.map((round, j) => ({ round, card: kingdom[j], personal: false, target: -1 })),
    ].sort((a, c) => a.round - c.round),
  };
}

// ---------- state ----------

export function createMatch({ config = KINGDOM_V1, seed = 1, seats = ['K1', 'K2', 'K3', 'K4'], schedule } = {}) {
  const cfg = config, b = board(cfg), N = b.n * b.n;
  const owner = new Int8Array(N).fill(-1);
  cfg.start.forEach((tiles, p) => tiles.forEach((l) => { owner[tileOf(l, b.n)] = p; }));
  const sched = schedule ?? randomScheduleV1(cfg, seed);
  return {
    config: cfg, seed, round: 0, phase: 'resolved', over: false,
    kind: b.kind.slice(), owner, fortUntil: new Int16Array(N), iso: new Uint8Array(N),
    players: [0, 1, 2, 3].map((i) => ({
      seat: i, label: seats[i], grain: cfg.startGrain, gold: cfg.startGold, prestige: 0, throneRounds: 0,
      oaths: 0, reneged: 0, exposed: 0, mercUntil: 0, waylaidNext: false, waylayImmuneUntil: 0,
      lastRaid: { round: -9, target: -1 }, blightUntil: 0, stance: [0, 0, 0, 0], desertions: 0,
    })),
    pacts: [], offers: [], nextId: 1, hidden: [],
    schedule: sched, bounties: [], cometUntil: 0, floodUntil: 0, droughtRound: 0, festivalRound: 0,
    pending: { revolt: null, bandits: null, wedding: null },
    crownHolder: -1, crownCount: 0,
    rngScheme: streamRng(seed, 3).s, rngTie: streamRng(seed, 4).s,
    // Foreign lord. Own rng streams, so switching him on or off never shifts any other random draw.
    lord: null, invaded: false, incursion: planIncursion(cfg, seed, b), hostileActs: 0, firstHostile: 0, fights: 0, firstFight: 0, chaos: null, credited: [],
    rngLord: streamRng(seed, 22).s, rngChaos: streamRng(seed, 23).s,
    winner: -1, endReason: null, tieBreak: null, snapshots: {}, lastEvents: [], roundEvents: [],
    // Final rules: a public initiative token (seat that holds it this round); first holder seeded (DECISIONS D18).
    ...(cfg.initiative ? { initiative: -1, initiativeStart: streamRng(seed, 24).int(4) } : {}),
  };
}

function clone(s) {
  return {
    ...s,
    kind: s.kind.slice(), owner: s.owner.slice(), fortUntil: s.fortUntil.slice(), iso: s.iso.slice(),
    players: s.players.map((p) => ({ ...p, lastRaid: { ...p.lastRaid }, stance: [...p.stance] })),
    pacts: s.pacts.map((q) => ({ ...q })), offers: s.offers.map((q) => ({ ...q })), hidden: s.hidden.map((q) => ({ ...q })),
    bounties: s.bounties.map((q) => ({ ...q })), pending: { ...s.pending }, snapshots: { ...s.snapshots },
    roundEvents: [...s.roundEvents],
    lord: s.lord ? { ...s.lord } : null, chaos: s.chaos ? { tied: [...s.chaos.tied] } : null, credited: [...s.credited],
  };
}

// ---------- foreign lord ----------

/** Short incursion plan, drawn once per match from its own stream. The uniform draw u is compared with the
 * rate, so a match invaded at rate 0.25 is also invaded (same round, same bridge) at 0.5 and 1.0. */
function planIncursion(cfg, seed, b) {
  if (!(cfg.incursionRate > 0)) return null;
  const rng = streamRng(seed, 21);
  const u = rng.next();
  const [lo, hi] = cfg.incursionWindow, n = cfg.incursionRounds;
  const round = lo + rng.int(Math.max(1, hi - lo - n + 2));
  const bridge = b.bridges[rng.int(b.bridges.length)];
  return u < cfg.incursionRate ? { round, rounds: n, bridge } : null;
}

export const lordAttackNow = (s, r = s.round) => (!s.lord ? 0 : s.lord.kind === 'incursion' ? s.config.incursionAttack
  : s.config.lordAttack + s.config.lordAttackStep * Math.floor((r - s.lord.landed) / s.config.lordAttackEvery));
export const lordTileDefence = (s, t) => (s.lord?.kind === 'incursion' ? s.config.incursionDefence : t === board(s.config).throne ? s.config.lordThroneDefence : s.config.lordTileDefence);
/** Fights that count for the invasion trigger (public "peace counter"). */
export const fightsSoFar = (s) => (s.config.lordTrigger === 'any' ? s.hostileActs : s.fights);
export const lordScarcity = (s) => !!(s.lord?.active && s.lord.kind === 'invasion');
export function lordTileCount(s) { let n = 0; for (let t = 0; t < s.owner.length; t++) if (s.owner[t] === LORD) n++; return n; }

function seize(s, tiles) { for (const t of tiles) { s.owner[t] = LORD; s.fortUntil[t] = 0; s.iso[t] = 0; } }

function withdraw(s, r, emit, why) {
  const tiles = [];
  for (let t = 0; t < s.owner.length; t++) if (s.owner[t] === LORD) { s.owner[t] = -1; s.fortUntil[t] = 0; tiles.push(t); }
  s.lord.active = false; s.lord.ended = r; s.lord.endReason = why;
  emit({ type: 'lord_withdraws', kind: s.lord.kind, why, tiles });
}

/** Start of round: the full invasion (no hostile act by the end of the trigger round) or a planned incursion.
 * They never overlap: a running incursion withdraws when the invasion lands, and no incursion follows an invasion. */
function lordLanding(s, r, emit) {
  const cfg = s.config, b = board(cfg);
  if (cfg.foreignLord && (cfg.invasionMode ?? 'triggered') !== 'incursion12' && !s.invaded && r === cfg.lordTriggerRound + 1 && fightsSoFar(s) === 0) {
    if (s.lord?.active && !cfg.incursionJoinsInvasion) withdraw(s, r, emit, 'invasion');
    else if (s.lord?.active) { s.lord.joined = true; emit({ type: 'lord_withdraws', kind: 'incursion', why: 'invasion', tiles: [] }); }
    const tiles = [b.throne, ...cfg.royalMines.map((l) => tileOf(l, b.n))];
    const from = tiles.map((t) => s.owner[t]);
    seize(s, tiles);
    s.invaded = true;
    s.lord = { kind: 'invasion', active: true, landed: r, until: cfg.rounds };
    emit({ type: 'lord_lands', kind: 'invasion', tiles, from });
  }
  const inc = s.incursion;
  if (inc && r === inc.round && !s.invaded && !s.lord?.active) {
    const tiles = [inc.bridge, ...b.nb[inc.bridge].filter((x) => s.kind[x] !== K.castle && s.kind[x] !== K.river)];
    const from = tiles.map((t) => s.owner[t]);
    seize(s, tiles);
    s.lord = { kind: 'incursion', active: true, landed: r, until: r + inc.rounds - 1 };
    emit({ type: 'lord_lands', kind: 'incursion', tiles, from });
  }
}

/** Foreign Incursion card: the lord lands on one Bridge alone for incursionRounds rounds. No effect during or after
 * an invasion, while he is already here, or in a chaos round. */
function incursionCard(s, r, ev, emit) {
  const cfg = s.config, b = board(cfg);
  if (s.invaded || s.lord?.active || r > cfg.rounds) { emit({ type: 'lord_card_void' }); return; }
  let bridge = ev.bridge ?? b.bridges[s.seed % b.bridges.length];
  if (cfg.incursionSeek) { // variant: first bridge, in rotation order from the scheduled one, that is or touches king land
    const i0 = b.bridges.indexOf(bridge), touches = (t) => [t, ...b.nb[t]].some((x) => s.owner[x] >= 0 && s.owner[x] < LORD && s.kind[x] !== K.castle);
    for (let j = 0; j < b.bridges.length; j++) { const c = b.bridges[(i0 + j) % b.bridges.length]; if (touches(c)) { bridge = c; break; } }
  }
  const from = [s.owner[bridge]];
  seize(s, [bridge]);
  s.lord = { kind: 'incursion', active: true, landed: r, until: r + cfg.incursionRounds - 1, bridge };
  emit({ type: 'lord_lands', kind: 'incursion', tiles: [bridge], from });
}

/** Fortify is paid in Grain in the first study (D20) and under the fortifyInGrain fallback (D23). */
export const fortifyInGrain = (cfg) => !!(cfg.wave1NoGold || cfg.fortifyInGrain);

/** Public target: a king tile next to his land, by seeded lot (never a castle, never neutral, never the Throne
 * during an incursion). Named at the start of the round; -1 if none. */
function publicTarget(s, r) {
  const cfg = s.config, b = board(cfg), rng = new Rng(s.rngLord);
  // Final rules: a neutral Throne that touches his land is always his target (no lot drawn).
  if (cfg.lordClaimsNeutralThrone && s.lord.kind === 'invasion' && s.owner[b.throne] === -1 && b.nb[b.throne].some((x) => s.owner[x] === LORD)) return b.throne;
  // Experimental (D22): he names the Throne whenever a king holds it and it touches his land.
  if (cfg.lordSeeksThrone && s.lord.kind === 'invasion' && s.owner[b.throne] >= 0 && s.owner[b.throne] < LORD && b.nb[b.throne].some((x) => s.owner[x] === LORD)) return b.throne;
  const c = [];
  for (let t = 0; t < s.owner.length; t++) {
    const o = s.owner[t], k = s.kind[t];
    if (!(o >= 0 && o < LORD) || k === K.castle || k === K.river || (k === K.bridge && s.floodUntil >= r)) continue;
    if (s.lord.kind === 'incursion' && t === b.throne) continue;
    if (b.nb[t].some((x) => s.owner[x] === LORD)) c.push(t);
  }
  const t = c.length ? c[rng.int(c.length)] : -1;
  s.rngLord = rng.s;
  return t;
}
const lordActs = (s, r) => r <= s.config.rounds || s.config.chaosRule === 'simple';

/** The lord's attack this round: a king chosen at random among those with a tile next to his land, then that
 * king's tile with the lowest defence visible at the start of the round (ties at random). Castles are never
 * targets. With no king tile next to him he takes an adjacent neutral tile (lordTakesNeutral). */
function lordTargetWeakest(prev, s, r) {
  const cfg = s.config, b = board(cfg), own = prev.owner, rng = new Rng(s.rngLord);
  const byKing = [[], [], [], []], neutral = [];
  for (let t = 0; t < own.length; t++) {
    const k = prev.kind[t];
    if (own[t] === LORD || k === K.river || k === K.castle || (k === K.bridge && prev.floodUntil >= r)) continue;
    if (!b.nb[t].some((x) => own[x] === LORD)) continue;
    if (own[t] >= 0) byKing[own[t]].push(t); else neutral.push(t);
  }
  const ks = [0, 1, 2, 3].filter((k) => byKing[k].length);
  let t = -1;
  if (ks.length) {
    const tiles = byKing[ks[rng.int(ks.length)]];
    const vis = (x) => defenceTerrain(cfg, prev.kind[x]) + (prev.fortUntil[x] >= r ? cfg.fortifyBonus : 0);
    const lo = Math.min(...tiles.map(vis)), c = tiles.filter((x) => vis(x) === lo);
    t = c[rng.int(c.length)];
  } else if (cfg.lordTakesNeutral && neutral.length) t = neutral[rng.int(neutral.length)];
  s.rngLord = rng.s;
  return t < 0 ? null : { t, a: lordAttackNow(prev, r) };
}

/** Trouble cards for this round: the schedule, or a free draw during an invasion, or a kingdom card in a chaos round. */
function roundCards(s, r) {
  const cfg = s.config;
  if (s.chaos && r > cfg.rounds) {
    const rng = new Rng(s.rngChaos);
    const card = cfg.kingdomCards[rng.int(cfg.kingdomCards.length)];
    s.rngChaos = rng.s;
    return [{ round: r, card, personal: false, target: -1, chaos: true }];
  }
  if (lordScarcity(s) && cfg.lordChaos) {
    const rng = new Rng(s.rngChaos);
    const deck = [...cfg.blessings, ...cfg.curses, ...cfg.kingdomCards];
    const i = rng.int(deck.length), personal = i < cfg.blessings.length + cfg.curses.length;
    const ev = { round: r, card: deck[i], personal, target: personal ? rng.int(4) : -1, chaos: true };
    s.rngChaos = rng.s;
    return [ev];
  }
  const evs = s.schedule.events.filter((ev) => ev.round === r);
  // DECISIONS D1: 'incursion12' and 'both' put a Foreign Incursion in the round-12 kingdom slot of every match.
  if ((cfg.invasionMode === 'incursion12' || cfg.invasionMode === 'both') && r === 12) {
    return [...evs.filter((ev) => ev.personal), { round: r, card: 'incursion', personal: false, target: -1 }];
  }
  return evs;
}

// ---------- queries ----------

/** Final rules (flag floodClosesBridges, DECISIONS D21): Flood closes the Bridges to every action, not only claims. */
function floodShut(s, t) { return !!s.config.floodClosesBridges && s.kind[t] === K.bridge && s.floodUntil >= s.round; }

/** Income king i collects this round from connected land and bounties (step §10, before Bandits). `scarce` is
 * whether the invasion was on at the start of the round. Also used for the income preview in observations. */
export function income(s, i, harvest = false, scarce = lordScarcity(s)) {
  const cfg = s.config, b = board(cfg), r = s.round, d = distances(s, i);
  let grain = 0, gold = 0;
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== i || d[t] === Infinity) continue;
    const k = s.kind[t];
    if (k === K.castle || k === K.village) { grain++; gold++; }
    else if (k === K.farm) { if (s.droughtRound !== r && s.players[i].blightUntil < r) grain++; }
    else if (k === K.mine || k === K.throne) gold++;
  }
  const mult = harvest ? 2 : 1;
  const out = { grain: 0, gold: 0 };
  if (scarce && cfg.lordIncome === 'halfUp') { out.grain = Math.ceil((grain * mult) / 2); out.gold = Math.ceil((gold * mult) / 2); }
  else if (scarce) { out.grain = Math.max(s.owner[b.castles[i]] === i ? 1 : 0, Math.floor((grain * mult) / 2)); out.gold = Math.floor((gold * mult) / 2); }
  else { out.grain = grain * mult; out.gold = gold * mult; }
  for (const bo of s.bounties) if (bo.until >= r && s.owner[bo.tile] === i && d[bo.tile] !== Infinity) { if (bo.type === 'grain') out.grain += bo.amount; else out.gold += bo.amount; }
  return out;
}

/** Grain upkeep king i owes at the end of this round (step §11). */
export function upkeepDue(s, i, scarce = lordScarcity(s)) {
  const cfg = s.config, n = counts(s, i).tiles - 1;
  let due = eraOf(s.round, cfg) === 3 || (scarce && cfg.lordUpkeepJump) ? Math.floor((n * cfg.upkeepNum3) / cfg.upkeepDen3) : Math.floor((n * cfg.upkeepNum12) / cfg.upkeepDen12);
  if (scarce && cfg.lordUpkeepHalf) due = Math.floor(due / 2); // final rules: halved, rounded down, so kingdoms do not collapse
  return due;
}

/** Events king `me` may see: invalid moves and a waylay against you stay private; a hidden scheme has no actor. */
export function visibleEvents(events, me) {
  return events.filter((e) => !(['fizzled', 'waylaid_skip'].includes(e.type) && e.actor !== me))
    .filter((e) => !(e.type === 'scheme' && e.hidden && e.kind === 'waylay' && e.victim !== me))
    .map((e) => (e.hidden ? { ...e, actor: null } : e));
}

export function tilesOf(s, p) { const o = []; for (let t = 0; t < s.owner.length; t++) if (s.owner[t] === p) o.push(t); return o; }

/** BFS distance from castle through own tiles; Infinity = isolated. */
export function distances(s, p, owner = s.owner) {
  const b = board(s.config), d = new Array(owner.length).fill(Infinity);
  const c = b.castles[p]; d[c] = 0;
  const q = [c];
  while (q.length) { const t = q.shift(); for (const x of b.nb[t]) if (owner[x] === p && d[x] === Infinity) { d[x] = d[t] + 1; q.push(x); } }
  return d;
}

export function farthestTile(s, p) {
  const d = distances(s, p), b = board(s.config), n = b.n;
  // Spec: ties go to the first tile in A1..I9 reading order. 'canonical' reads in each king's own rotated
  // frame instead, which is the seat-symmetric version of the same rule.
  const key = s.config.farthestTie === 'canonical'
    ? (t) => { let u = t; for (let k = 0; k < (4 - p) % 4; k++) u = rot(u, n); return u; }
    : (t) => t;
  let best = -1;
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== p || t === b.castles[p]) continue;
    if (best < 0 || d[t] > d[best] || (d[t] === d[best] && key(t) < key(best))) best = t;
  }
  return best;
}

export function counts(s, p) {
  let tiles = 0, farms = 0, mines = 0, villages = 0, throne = 0;
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== p) continue;
    tiles++;
    const k = s.kind[t];
    if (k === K.farm) farms++; else if (k === K.mine) mines++; else if (k === K.village) villages++; else if (k === K.throne) throne++;
  }
  return { tiles, farms, mines, villages, throne };
}

export function bordersOf(s, a, bq, { flood = false } = {}) {
  const b = board(s.config);
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== a) continue;
    if (flood && s.kind[t] === K.bridge) continue;
    for (const x of b.nb[t]) if (s.owner[x] === bq && !(flood && s.kind[x] === K.bridge)) return true;
  }
  return false;
}

export const adjacentToOwn = (s, t, p) => board(s.config).nb[t].some((x) => s.owner[x] === p);
export const activePacts = (s, a, b2) => s.pacts.filter((q) => (q.a === a && q.b === b2) || (q.a === b2 && q.b === a));
export const inNap = (s, a, b2) => s.pacts.some((q) => q.type === 'NON_AGGRESSION' && ((q.a === a && q.b === b2) || (q.a === b2 && q.b === a)));
const hasNap = (s, a) => s.pacts.some((q) => q.type === 'NON_AGGRESSION' && (q.a === a || q.b === a));
export const partners = (s, a, b2) => s.pacts.some((q) => q.type !== 'JOINT_CLAIM' && ((q.a === a && q.b === b2) || (q.a === b2 && q.b === a)));
export const defenceTerrain = (cfg, k) => cfg.terrainDefence[KIND_NAME[k]] ?? 1;

export function prestigeLeaders(s, key = (p) => p.prestige, pick = Math.max) {
  const v = s.players.map(key), m = pick(...v);
  return v.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
}

// ---------- start of round (step 0) ----------

export function beginRound(prev) {
  if (prev.over) throw new Error('match is over');
  if (prev.phase === 'choose') return prev;
  const s = clone(prev);
  const cfg = s.config, r = (s.round += 1), P = s.players;
  s.phase = 'choose';
  s.roundEvents = [];
  const emit = (e) => s.roundEvents.push({ round: r, ...e });
  s.pending = { revolt: null, bandits: null, wedding: null };
  if (cfg.initiative) s.initiative = (s.initiativeStart + r - 1) % 4; // passes clockwise; the lord never holds it
  lordLanding(s, r, emit);
  // bounty wave
  for (const w of s.schedule.bounties) if (w.round === r) for (const t of w.tiles) s.bounties.push({ tile: t, type: w.type, amount: w.amount, until: r + cfg.bountyRounds - 1 });
  // event card
  for (const ev of roundCards(s, r)) {
    const p = P[ev.target];
    const e = { type: 'trouble', card: ev.card, target: ev.target };
    switch (ev.card) {
      case 'goldStrike': p.gold += cfg.goldStrikeGold; break;
      case 'bumper': p.grain += cfg.bumperGrain; break;
      case 'mercenaries': p.mercUntil = r + cfg.mercRounds - 1; break;
      case 'wedding': p.gold += cfg.weddingGold; s.pending.wedding = ev.target; break;
      case 'revolt': s.pending.revolt = { target: ev.target, tile: farthestTile(s, ev.target) }; e.tile = s.pending.revolt.tile; break;
      case 'fire': e.amount = Math.min(cfg.fireGrain, p.grain); p.grain -= e.amount; break;
      case 'bandits': s.pending.bandits = ev.target; break;
      case 'blight': p.blightUntil = r + cfg.blightRounds - 1; break;
      case 'drought': s.droughtRound = r; break;
      case 'flood': s.floodUntil = r + cfg.floodRounds - 1; break;
      case 'plague': for (let i = 0; i < 4; i++) { const l = Math.min(P[i].grain, Math.floor(counts(s, i).tiles / cfg.plagueTilesPer)); P[i].grain -= l; } break;
      case 'festival': for (const q of P) q.grain += cfg.festivalGrain; s.festivalRound = r; break;
      case 'refugees': for (const i of prestigeLeaders(s, (q) => q.prestige, Math.min)) { P[i].grain += cfg.refugeesGrain; P[i].gold += cfg.refugeesGold; } break;
      case 'comet': s.cometUntil = r + cfg.cometRounds - 1; break;
      case 'nobles':
        if (cfg.wave1NoGold) break; // D20: with no Gold, the Nobles cost nothing and never take a tile
        for (const i of prestigeLeaders(s)) {
          const pay = Math.min(cfg.noblesGold, P[i].gold);
          P[i].gold -= pay;
          if (pay < cfg.noblesGold) { const t = farthestTile(s, i); if (t >= 0) { s.owner[t] = -1; s.fortUntil[t] = 0; } }
        }
        break;
      case 'coup': {
        const b = board(cfg);
        if (s.owner[b.throne] >= 0) { if (cfg.coupEvicts !== false && s.owner[b.throne] !== LORD) { s.owner[b.throne] = -1; s.fortUntil[b.throne] = 0; } }
        else s.bounties.push({ tile: b.throne, type: 'gold', amount: 1, until: r + cfg.bountyRounds - 1 });
        s.crownHolder = -1; s.crownCount = 0;
        break;
      }
      case 'incursion': incursionCard(s, r, ev, emit); break;
      case 'none': break;
      case 'nudge': P[Math.max(0, ev.target)].grain += 1; break;
      default: throw new Error(`unknown card ${ev.card}`);
    }
    emit(e);
  }
  if (s.lord?.active) { s.lord.target = cfg.lordTarget === 'public' && lordActs(s, r) ? publicTarget(s, r) : -1; if (s.lord.target >= 0) emit({ type: 'lord_target', tile: s.lord.target, kind: s.lord.kind }); }
  if (cfg.wave1NoGold) for (const q of P) q.gold = 0; // D20: Gold does not exist in the first study
  return s;
}

// ---------- validation ----------

export function legalClaim(s, p, t) {
  const cfg = s.config, b = board(cfg), r = s.round;
  if (!Number.isInteger(t) || t < 0 || t >= s.owner.length) return 'no such tile';
  const k = s.kind[t];
  if (k === K.river || k === K.castle) return 'cannot claim that tile';
  if (s.owner[t] === p) return 'already yours';
  if (k === K.village && s.owner[t] < 0 && !cfg.villageNeutralClaimable) return 'neutral villages must be courted';
  if (k === K.throne && cfg.throneSealedEra1 && eraOf(r, cfg) === 1) return 'the Throne is sealed in era 1';
  if (k === K.bridge && s.floodUntil >= r) return 'flooded bridge';
  if (!b.nb[t].some((x) => s.owner[x] === p)) return 'not adjacent to your land';
  return null;
}

export function canRaid(s, p, q) {
  if (!Number.isInteger(q) || q < 0 || q > 3 || q === p) return 'no such king';
  if (s.players[p].lastRaid.target === q && s.players[p].lastRaid.round === s.round - 1) return 'raided them last round';
  if (!bordersOf(s, p, q, { flood: s.floodUntil >= s.round })) return 'does not border you';
  return null;
}

export function normalize(raw, p, s) {
  const cfg = s.config, me = s.players[p], WAIT = { act: 'wait' };
  if (!raw || !raw.act) return { action: WAIT };
  if (cfg.allowedActs && !cfg.allowedActs.includes(raw.act)) return { action: WAIT, error: 'that action is not in this mode' };
  switch (raw.act) {
    case 'claim': {
      const err = legalClaim(s, p, raw.tile);
      if (err) return { action: WAIT, error: err };
      const cost = s.owner[raw.tile] === LORD ? cfg.lordClaimCost : s.owner[raw.tile] >= 0 ? cfg.claimCostEnemy : cfg.claimCostNeutral;
      if (me.grain < cost) return { action: WAIT, error: 'not enough grain' };
      const mercs = !!raw.mercs && me.mercUntil >= s.round;
      return { action: { act: 'claim', tile: raw.tile, mercs, cost } };
    }
    case 'fortify':
      if (s.owner[raw.tile] !== p) return { action: WAIT, error: 'fortify needs your tile' };
      if (floodShut(s, raw.tile)) return { action: WAIT, error: 'flooded bridge' };
      if (fortifyInGrain(cfg) ? me.grain < cfg.fortifyCost : me.gold < cfg.fortifyCost) return { action: WAIT, error: fortifyInGrain(cfg) ? 'not enough grain' : 'not enough gold' };
      return { action: { act: 'fortify', tile: raw.tile } };
    case 'support':
      if (!Number.isInteger(raw.king) || raw.king === p || raw.king < 0 || raw.king > 3) return { action: WAIT, error: 'support needs another king' };
      if (!Number.isInteger(raw.tile)) return { action: WAIT, error: 'support needs a tile' };
      if (floodShut(s, raw.tile)) return { action: WAIT, error: 'flooded bridge' };
      return { action: { act: 'support', king: raw.king, tile: raw.tile } };
    case 'harvest': return { action: { act: 'harvest' } };
    case 'raid': { const err = canRaid(s, p, raw.king); return err ? { action: WAIT, error: err } : { action: { act: 'raid', king: raw.king } }; }
    case 'court': {
      if (!cfg.courtEnabled) return { action: WAIT, error: 'court disabled' };
      const t = raw.tile, bid = raw.bid | 0;
      if (s.kind[t] !== K.village || s.owner[t] !== -1 || !adjacentToOwn(s, t, p)) return { action: WAIT, error: 'court needs an adjacent neutral village' };
      if (bid < cfg.courtMinBid || bid > cfg.courtMaxBid || bid > me.gold) return { action: WAIT, error: 'bad bid' };
      return { action: { act: 'court', tile: t, bid } };
    }
    case 'scheme': {
      if (!cfg.schemesEnabled) return { action: WAIT, error: 'schemes disabled' };
      if (raw.kind === 'sabotage') {
        const t = raw.tile;
        if (!(s.owner[t] >= 0) || s.owner[t] === p || s.owner[t] === LORD || !adjacentToOwn(s, t, p)) return { action: WAIT, error: 'sabotage needs an adjacent enemy tile' };
        if (floodShut(s, t)) return { action: WAIT, error: 'flooded bridge' };
        if (me.gold < cfg.sabotageCost) return { action: WAIT, error: 'not enough gold' };
        return { action: { act: 'scheme', kind: 'sabotage', tile: t, victim: s.owner[t], cost: cfg.sabotageCost } };
      }
      if (raw.kind === 'incite') {
        const t = raw.tile;
        if (s.kind[t] !== K.village || !(s.owner[t] >= 0) || s.owner[t] === p || s.owner[t] === LORD || !adjacentToOwn(s, t, p)) return { action: WAIT, error: 'incite needs an adjacent enemy village' };
        if (me.gold < cfg.inciteCost) return { action: WAIT, error: 'not enough gold' };
        return { action: { act: 'scheme', kind: 'incite', tile: t, victim: s.owner[t], cost: cfg.inciteCost } };
      }
      if (raw.kind === 'waylay') {
        if (!Number.isInteger(raw.king) || raw.king === p || raw.king < 0 || raw.king > 3) return { action: WAIT, error: 'waylay needs a king' };
        if (me.gold < cfg.waylayCost) return { action: WAIT, error: 'not enough gold' };
        return { action: { act: 'scheme', kind: 'waylay', king: raw.king, victim: raw.king, cost: cfg.waylayCost } };
      }
      return { action: WAIT, error: 'unknown scheme' };
    }
    case 'wait': return { action: WAIT };
    default: return { action: WAIT, error: `unknown action ${raw.act}` };
  }
}

// ---------- resolution (steps 1-16) ----------

/**
 * actions[i] = { act, tile?, king?, bid?, kind?, mercs?,
 *   signal?: {type:'pact', king, pact:'TRUCE'|'NON_AGGRESSION'|'JOINT_CLAIM', tile?, claimant?} | {type:'stance', king, stance:'hostile'|'neutral'|'ally'},
 *   accept?: offerId[], wedding?: king }
 */
export function step(prevIn, actions = []) {
  const prev = prevIn.phase === 'choose' ? prevIn : beginRound(prevIn);
  const s = clone(prev);
  const cfg = s.config, b = board(cfg), r = s.round, era = eraOf(r, cfg), P = s.players;
  const startOwner = prev.owner;
  const events = [...s.roundEvents];
  const emit = (e) => { events.push({ round: r, ...e }); return e; };
  const schemeRng = new Rng(s.rngScheme);

  // 1. Lock. Waylaid kings lose this action.
  const eff = [];
  for (let i = 0; i < 4; i++) {
    if (P[i].waylaidNext) { P[i].waylaidNext = false; eff[i] = { act: 'wait' }; emit({ type: 'waylaid_skip', actor: i }); continue; }
    const { action, error } = normalize(actions[i], i, prev);
    eff[i] = action;
    if (error) emit({ type: 'fizzled', actor: i, reason: error });
  }

  // 2. Responses: accept offers made last round; wedding acceptance.
  const acceptedNap = new Set();
  for (let i = 0; i < 4; i++) {
    const ids = [...new Set(actions[i]?.accept ?? [])].sort((a, c) => a - c);
    for (const id of ids) {
      const o = s.offers.find((x) => x.id === id && x.to === i && x.round === r - 1);
      if (!o) continue;
      if (o.type === 'WEDDING') {
        for (const q of [o.from, i]) s.pacts = s.pacts.filter((x) => !(x.type === 'NON_AGGRESSION' && (x.a === q || x.b === q)));
        P[o.from].prestige += cfg.weddingPrestige; P[i].prestige += cfg.weddingPrestige;
        s.pacts.push(newPact(s, 'NON_AGGRESSION', o.from, i, r));
        emit({ type: 'wedding', actor: o.from, target: i });
        continue;
      }
      if (!cfg.pactTypes.includes(o.type)) continue;
      if (o.type === 'NON_AGGRESSION') {
        if (cfg.napExclusive && (hasNap(s, i) || hasNap(s, o.from) || acceptedNap.has(i))) continue;
        if (inNap(s, i, o.from)) continue;
        acceptedNap.add(i);
      }
      const pact = newPact(s, o.type, o.from, i, r);
      if (o.type === 'JOINT_CLAIM') { pact.tile = o.tile; pact.claimant = o.claimant; pact.supporter = o.claimant === o.from ? i : o.from; }
      s.pacts.push(pact);
      emit({ type: 'pact', pact: o.type, actor: o.from, target: i, id: pact.id });
    }
  }
  s.offers = s.offers.filter((o) => o.round >= r); // unanswered offers lapse

  // 3. Signals: stances (honourable exit) and new offers.
  for (let i = 0; i < 4; i++) {
    const sig = actions[i]?.signal;
    if (sig?.type === 'stance' && Number.isInteger(sig.king)) {
      P[i].stance[sig.king] = sig.stance === 'hostile' ? -1 : sig.stance === 'ally' ? 1 : 0;
      if (sig.stance === 'hostile') for (const q of activePacts(s, i, sig.king)) if (q.type !== 'JOINT_CLAIM' && !q.exiting) { q.exiting = true; q.end = Math.min(q.end, r + 1); emit({ type: 'pact_exit', actor: i, target: sig.king }); }
    }
    if (sig?.type === 'pact' && Number.isInteger(sig.king) && sig.king !== i && cfg.pactTypes.includes(sig.pact)) {
      s.offers.push({ id: s.nextId++, from: i, to: sig.king, type: sig.pact, round: r, tile: sig.tile, claimant: sig.claimant ?? i });
    }
    const wed = actions[i]?.wedding;
    if (s.pending.wedding === i && Number.isInteger(wed) && wed !== i) s.offers.push({ id: s.nextId++, from: i, to: wed, type: 'WEDDING', round: r });
  }

  // 4. Costs. Court bids are paid only by the winner.
  for (let i = 0; i < 4; i++) {
    const a = eff[i];
    if (a.act === 'claim') { P[i].grain -= a.cost; if (a.mercs) P[i].mercUntil = 0; }
    else if (a.act === 'fortify') { if (fortifyInGrain(cfg)) P[i].grain -= cfg.fortifyCost; else P[i].gold -= cfg.fortifyCost; }
    else if (a.act === 'scheme') P[i].gold -= a.cost;
  }

  // 5. Fortify and On Guard.
  const onGuard = new Set();
  for (let i = 0; i < 4; i++) if (eff[i].act === 'fortify') { s.fortUntil[eff[i].tile] = r + cfg.fortifyRounds - 1; onGuard.add(i); emit({ type: 'fortify', actor: i, tile: eff[i].tile }); }

  // 6. Schemes.
  const sabotaged = new Set(), incited = [];
  const resolveScheme = (i, a, success, extra) => {
    const exposed = !success || schemeRng.next() < cfg.schemeExposeP;
    const wasPartner = partners(s, i, a.victim);
    const rec = { actor: i, victim: a.victim, kind: a.kind, round: r, tile: a.tile ?? null, wasPartner, success };
    if (exposed) { P[i].exposed++; emit({ type: 'scheme', ...rec, exposed: true, ...extra }); if (wasPartner && !(a.kind === 'sabotage' && a.tile === b.throne)) betray(s, i, a.victim, `SCHEME ${a.kind}`, emit); }
    else { s.hidden.push(rec); emit({ type: 'scheme', kind: a.kind, victim: a.victim, tile: a.tile ?? null, round: r, actor: null, hidden: true, success }); }
  };
  for (let i = 0; i < 4; i++) {
    const a = eff[i];
    if (a.act !== 'scheme') continue;
    if (a.kind === 'waylay') {
      const v = P[a.king];
      const ok = !onGuard.has(a.king) && v.waylayImmuneUntil < r + 1;
      if (ok) { v.waylaidNext = true; v.waylayImmuneUntil = r + 1 + cfg.waylayImmuneRounds; }
      resolveScheme(i, a, ok);
    } else if (a.kind === 'sabotage') {
      s.fortUntil[a.tile] = 0; sabotaged.add(a.tile);
      resolveScheme(i, a, true);
    } else if (a.kind === 'incite') {
      const ok = !(s.fortUntil[a.tile] >= r);
      if (ok) incited.push(a.tile);
      resolveScheme(i, a, ok);
    }
  }

  // 7. Claims and court bids.
  const jc = s.pacts.filter((q) => q.type === 'JOINT_CLAIM' && q.start === r);
  const supporters = (king, tile) => {
    const out = [];
    for (let j = 0; j < 4; j++) {
      const a = eff[j];
      if (j === king || a.act !== 'support' || a.king !== king || a.tile !== tile) continue;
      if (b.nb[tile].some((x) => startOwner[x] === j) || inNap(s, j, king)) out.push(j);
    }
    return out;
  };
  const supports = (king, tile) => supporters(king, tile).length;
  const tiesToAttacker = era >= cfg.attackerWinsTiesFromEra || s.cometUntil >= r;
  const claimsOn = new Map();
  for (let i = 0; i < 4; i++) if (eff[i].act === 'claim') { const t = eff[i].tile; if (!claimsOn.has(t)) claimsOn.set(t, []); claimsOn.get(t).push(i); }
  let lordAtt = null; // the lord claims alongside the kings
  if (prev.lord?.active && lordActs(prev, r)) {
    if (cfg.lordTarget === 'public') { const t = prev.lord.target; if (t >= 0 && ((startOwner[t] >= 0 && startOwner[t] < LORD) || (cfg.lordClaimsNeutralThrone && t === b.throne && startOwner[t] === -1))) lordAtt = { t, a: lordAttackNow(prev, r) }; }
    else lordAtt = lordTargetWeakest(prev, s, r);
  }
  if (lordAtt) { if (!claimsOn.has(lordAtt.t)) claimsOn.set(lordAtt.t, []); claimsOn.get(lordAtt.t).push(LORD); }
  const captures = [];
  for (const [t, cl] of claimsOn) {
    const o = startOwner[t];
    const att = cl.map((i) => {
      if (i === LORD) return { i, a: lordAtt.a };
      let a = cfg.baseAttack + supports(i, t) + (eff[i].mercs ? cfg.mercBonus : 0);
      if (jc.some((q) => q.claimant === i && q.tile === t && eff[q.supporter].act === 'support' && eff[q.supporter].king === i && eff[q.supporter].tile === t)) a += cfg.jointClaimBonus;
      return { i, a };
    }).sort((x, y) => y.a - x.a);
    let def = 0;
    if (o === LORD) def = lordTileDefence(prev, t); // terrain and fortify never help him
    else if (o >= 0) def = Math.max(0, defenceTerrain(cfg, s.kind[t]) + (s.fortUntil[t] >= r ? cfg.fortifyBonus : 0) + supports(o, t) - (sabotaged.has(t) ? 1 : 0));
    let top = att[0], rivals = att.slice(1);
    if (att.length > 1 && att[1].a === att[0].a) {
      // Final rules: on the Throne the tied king nearest the initiative token (clockwise) contests alone.
      const tied = att.filter((x) => x.a === att[0].a && x.i !== LORD);
      if (cfg.initiative && t === b.throne && tied.length) {
        const dist = (i) => (i - prev.initiative + 4) % 4;
        top = tied.reduce((m, x) => (dist(x.i) < dist(m.i) ? x : m));
        rivals = att.filter((x) => x !== top);
        emit({ type: 'initiative_tiebreak', actor: top.i, tile: t, holder: prev.initiative, tied: att.filter((x) => x.a === top.a).map((x) => x.i) });
      } else { for (const x of att) emit({ type: 'standoff', actor: x.i, tile: t, target: o, attack: x.a, defence: def }); continue; }
    }
    if (top.a > def || (o >= 0 && top.a === def && tiesToAttacker && (top.i !== LORD || cfg.lordTies))) {
      captures.push({ t, i: top.i, from: o });
      emit({ type: 'claim', actor: top.i, tile: t, target: o, attack: top.a, defence: def });
      if (o === LORD) { // credit for winning land back from the lord (once per tile per match with lordCreditOnce)
        const sup = supporters(top.i, t), paid = !(cfg.lordCreditOnce && s.credited.includes(t));
        if (paid) {
          s.credited.push(t);
          if (prev.lord.kind === 'incursion') P[top.i].prestige += cfg.incursionCredit;
          else { P[top.i].prestige += t === b.throne ? cfg.lordCreditThrone : cfg.lordCreditTake; for (const j of sup) P[j].prestige += cfg.lordCreditSupport; }
        }
        emit({ type: 'lord_tile_taken', actor: top.i, tile: t, supporters: sup, throne: t === b.throne, paid, kind: prev.lord.kind });
      }
      for (const x of rivals) emit({ type: 'claim_failed', actor: x.i, tile: t, target: o, attack: x.a, defence: def });
    } else for (const x of att) emit({ type: 'claim_failed', actor: x.i, tile: t, target: o, attack: x.a, defence: def });
  }
  const courts = new Map();
  for (let i = 0; i < 4; i++) if (eff[i].act === 'court') { const t = eff[i].tile; if (!courts.has(t)) courts.set(t, []); courts.get(t).push(i); }
  for (const [t, bidders] of courts) {
    const bids = bidders.map((i) => ({ i, bid: eff[i].bid })).sort((x, y) => y.bid - x.bid);
    if (bids.length > 1 && bids[0].bid === bids[1].bid) { emit({ type: 'court_tied', tile: t, bidders }); continue; }
    P[bids[0].i].gold -= bids[0].bid;
    captures.push({ t, i: bids[0].i, from: -1, court: true });
    emit({ type: 'court', actor: bids[0].i, tile: t, bid: bids[0].bid });
  }

  // 8. Ownership changes; hostile acts against partners.
  for (const c of captures) { s.owner[c.t] = c.i; s.fortUntil[c.t] = 0; s.iso[c.t] = 0; }
  if (s.lord?.active) {
    const n = lordTileCount(s);
    if (n === 0) { s.lord.active = false; s.lord.ended = r; s.lord.endReason = 'expelled'; emit({ type: 'lord_expelled', kind: s.lord.kind }); }
    else if (cfg.incursionLeavesWithBridge && s.lord.kind === 'incursion' && s.lord.bridge >= 0 && s.owner[s.lord.bridge] !== LORD) {
      // variant: losing his landing Bridge ends the incursion at once; the rest of his land turns neutral
      withdraw(s, r, emit, 'bridge'); s.lord.endReason = 'expelled'; emit({ type: 'lord_expelled', kind: 'incursion' });
    }
  }
  for (const c of captures) if (c.from >= 0 && c.from < LORD && c.i < LORD && c.i !== c.from) { s.fights++; if (!s.firstFight) s.firstFight = r; }
  for (const t of incited) if (s.owner[t] >= 0) { s.owner[t] = -1; s.fortUntil[t] = 0; emit({ type: 'incited', tile: t }); }
  if (s.pending.revolt) {
    const { target, tile } = s.pending.revolt;
    const guarded = eff[target].act === 'fortify' && eff[target].tile === tile;
    if (tile >= 0 && s.owner[tile] === target && !guarded) { s.owner[tile] = -1; s.fortUntil[tile] = 0; emit({ type: 'revolt', target, tile }); }
  }
  for (let i = 0; i < 4; i++) {
    const a = eff[i];
    let victim = -1, how = '';
    if (a.act === 'claim' && startOwner[a.tile] >= 0 && a.tile !== b.throne) { victim = startOwner[a.tile]; how = `CLAIM ${label(a.tile)}`; }
    else if (a.act === 'support' && startOwner[a.tile] >= 0 && startOwner[a.tile] !== a.king && eff[a.king].act === 'claim' && eff[a.king].tile === a.tile && a.tile !== b.throne) { victim = startOwner[a.tile]; how = `SUPPORT vs ${label(a.tile)}`; }
    else if (a.act === 'raid') { victim = a.king; how = 'RAID'; }
    if (victim >= 0 && victim !== i && partners(s, i, victim)) betray(s, i, victim, how, emit);
    // Invasion trigger bookkeeping: any claim on another king's tile (Throne included, whatever the outcome) or any raid.
    if ((a.act === 'claim' && startOwner[a.tile] >= 0 && startOwner[a.tile] < LORD && startOwner[a.tile] !== i) || a.act === 'raid') { s.hostileActs++; if (!s.firstHostile) s.firstHostile = r; }
  }
  for (const q of jc) {
    const ca = eff[q.claimant], sa = eff[q.supporter];
    if (!(ca.act === 'claim' && ca.tile === q.tile)) { P[q.claimant].reneged++; emit({ type: 'reneged', actor: q.claimant }); }
    if (!(sa.act === 'support' && sa.tile === q.tile && sa.king === q.claimant)) { P[q.supporter].reneged++; emit({ type: 'reneged', actor: q.supporter }); }
  }

  // 9. Raids (start-of-round borders), in a seeded random order so no seat is served first.
  const raidOrder = schemeRng.shuffle([0, 1, 2, 3]);
  for (const i of raidOrder) {
    const a = eff[i];
    if (a.act !== 'raid') continue;
    const v = P[a.king];
    P[i].lastRaid = { round: r, target: a.king };
    if (s.festivalRound === r) { emit({ type: 'raid_failed', actor: i, target: a.king, reason: 'festival' }); continue; }
    if (onGuard.has(a.king)) { const pen = Math.min(cfg.raidFailPenalty, P[i].grain); P[i].grain -= pen; v.grain += pen; emit({ type: 'raid_failed', actor: i, target: a.king, reason: 'on guard' }); continue; }
    const g = Math.min(cfg.wave1NoGold ? cfg.raidGrainNoGold : cfg.raidGrain, v.grain), au = cfg.wave1NoGold ? 0 : Math.min(cfg.raidGold, v.gold);
    v.grain -= g; v.gold -= au; P[i].grain += g; P[i].gold += au;
    if (g + au > 0) { s.fights++; if (!s.firstFight) s.firstFight = r; }
    emit({ type: 'raid', actor: i, target: a.king, grain: g, gold: au });
  }

  // 10. Income from connected tiles, bounties, bandits. During an invasion tile income is halved (rounded down,
  // after Harvest doubles it) and a connected castle still yields at least 1 Grain.
  const scarce = lordScarcity(prev); // effects end from the round after he is expelled
  for (let i = 0; i < 4; i++) {
    const inc = income(s, i, eff[i].act === 'harvest', scarce);
    P[i].grain += inc.grain; P[i].gold += inc.gold;
  }
  s.bounties = s.bounties.filter((bo) => bo.until > r);
  if (s.pending.bandits != null) {
    const i = s.pending.bandits;
    if (onGuard.has(i)) P[i].gold += cfg.banditsGuardGain; else P[i].gold = Math.max(0, P[i].gold - cfg.banditsGold);
  }

  // 11. Upkeep and desertion.
  for (let i = 0; i < 4; i++) {
    const due = upkeepDue(s, i, scarce);
    if (P[i].grain >= due) { P[i].grain -= due; continue; }
    P[i].grain = 0;
    const t = farthestTile(s, i);
    if (t >= 0) { s.owner[t] = -1; s.fortUntil[t] = 0; P[i].desertions++; emit({ type: 'desertion', actor: i, tile: t, due }); }
  }

  // 12. Isolation.
  for (let i = 0; i < 4; i++) {
    const d = distances(s, i);
    for (let t = 0; t < s.owner.length; t++) {
      if (s.owner[t] !== i) continue;
      if (d[t] !== Infinity) { s.iso[t] = 0; continue; }
      s.iso[t]++;
      if (s.iso[t] >= 2) { s.owner[t] = -1; s.iso[t] = 0; s.fortUntil[t] = 0; emit({ type: 'isolated_lost', actor: i, tile: t }); }
    }
  }
  for (let t = 0; t < s.owner.length; t++) if (s.owner[t] < 0) s.iso[t] = 0;

  // 13. Caps.
  for (const p of P) { p.grain = Math.min(p.grain, cfg.capGrain); p.gold = cfg.wave1NoGold ? 0 : Math.min(p.gold, cfg.capGold); }
  if (scarce) for (const p of P) { p.grain = Math.min(p.grain, cfg.lordCapGrain); p.gold = Math.min(p.gold, cfg.lordCapGold); }

  // 14. Throne and coronation.
  const h = s.owner[b.throne] === LORD ? -1 : s.owner[b.throne]; // the lord earns nothing and wears no crown
  if (h >= 0 && r >= cfg.thronePrestigeFrom) { P[h].prestige += cfg.thronePrestigePerRound; P[h].throneRounds++; }
  if (era === 3 && h >= 0) { s.crownCount = s.crownHolder === h ? s.crownCount + 1 : 1; s.crownHolder = h; }
  else { s.crownHolder = -1; s.crownCount = 0; }
  const tiedOnly = s.chaos && cfg.chaosRule === 'tiedOnly';
  if (!s.over && cfg.coronationRounds > 0 && s.crownCount >= cfg.coronationRounds && (!tiedOnly || s.chaos.tied.includes(h))) {
    s.over = true; s.winner = h; s.endReason = 'sudden'; emit({ type: 'coronation', actor: h });
  }
  // The lord's 15th tile: checked after coronation, so a crown in the same round beats him.
  if (!s.over && s.lord?.active && s.lord.kind === 'invasion' && lordTileCount(s) >= cfg.lordWinTiles) {
    s.over = true; s.winner = LORD; s.endReason = 'lord'; s.tieBreak = 'tiles'; emit({ type: 'lord_wins', how: 'tiles', tiles: lordTileCount(s) });
  }
  // Chaos rounds: only tied kings may gain Prestige.
  if (tiedOnly) for (let i = 0; i < 4; i++) if (!s.chaos.tied.includes(i)) P[i].prestige = prev.players[i].prestige;

  // Pact expiry (truces, fixed-length NAPs, honourable exits); JOINT_CLAIMs last one round.
  const expire = (q) => { if (q.type === 'NON_AGGRESSION' && !q.exiting && r - q.start + 1 >= cfg.napMinRounds) { P[q.a].napKeptEra = era; P[q.b].napKeptEra = era; } };

  // 15. Era end: Chronicle, pact dividends, scoring, NAP expiry.
  if (!s.over && r === eraEnd(r, cfg)) {
    for (const hdn of s.hidden) {
      P[hdn.actor].exposed++;
      emit({ type: 'scheme', ...hdn, exposed: true, chronicle: true });
      if (hdn.wasPartner && partners(s, hdn.actor, hdn.victim)) betray(s, hdn.actor, hdn.victim, `SCHEME ${hdn.kind} (chronicle)`, emit);
      else if (hdn.wasPartner) { P[hdn.actor].oaths++; }
    }
    s.hidden = [];
    if (cfg.napDividendEras.includes(era)) {
      const paid = new Set();
      for (const q of s.pacts) if (q.type === 'NON_AGGRESSION' && !q.exiting && r - q.start + 1 >= cfg.napMinRounds) { paid.add(q.a); paid.add(q.b); }
      for (let i = 0; i < 4; i++) if (P[i].napKeptEra === era) paid.add(i);
      for (const i of paid) P[i].prestige += cfg.napDividend;
    }
    const mult = r === cfg.rounds ? cfg.finalScoringMult : 1;
    for (let i = 0; i < 4; i++) { const c = counts(s, i); P[i].prestige += (Math.floor(c.tiles / cfg.tilesPerPrestige) + c.villages * cfg.villagePrestige) * mult; }
    s.snapshots[r] = P.map((p, i) => ({ vp: p.prestige, tiles: counts(s, i).tiles, res: p.grain + p.gold }));
    if (cfg.napLength === 'era') s.pacts = s.pacts.filter((q) => q.type !== 'NON_AGGRESSION');
  }
  s.pacts = s.pacts.filter((q) => { const keep = q.type !== 'JOINT_CLAIM' && q.end > r; if (!keep) expire(q); return keep; });

  // Short incursion: he withdraws after his last round and his tiles turn neutral.
  if (s.lord?.active && s.lord.kind === 'incursion' && r >= s.lord.until) withdraw(s, r, emit, 'withdrew');

  // 16. End. With noLot, a tie that would go to the seeded lot instead plays up to chaosRounds extra rounds
  // (one kingdom trouble each) among the tied kings; if they are still tied the foreign lord takes the crown.
  if (!s.over && r >= cfg.rounds) {
    if (r === cfg.rounds && lordScarcity(s) && s.owner[b.throne] === LORD) {
      s.over = true; s.winner = LORD; s.endReason = 'lord'; s.tieBreak = 'throne';
      emit({ type: 'lord_wins', how: 'throne' });
    } else {
      const res = rank(s, s.chaos ? s.chaos.tied : [0, 1, 2, 3], !!cfg.noLot);
      if (res.level === 'tied') {
        if (r - cfg.rounds >= cfg.chaosRounds && cfg.finalTie === 'initiative' && cfg.initiative) {
          // Variant (flag finalTie 'initiative'): still tied after the last chaos round, the tied king nearest the
          // initiative token clockwise wins instead of the lord.
          const dist = (i) => (i - s.initiative + 4) % 4;
          s.over = true; s.endReason = 'rounds'; s.tieBreak = 'initiative';
          s.winner = res.alive.reduce((m, i) => (dist(i) < dist(m) ? i : m));
          emit({ type: 'match_end', actor: s.winner, level: 'initiative' });
        } else if (r - cfg.rounds >= cfg.chaosRounds) {
          s.over = true; s.winner = LORD; s.endReason = 'lord'; s.tieBreak = 'chaos';
          emit({ type: 'lord_wins', how: 'chaos' });
        } else { s.chaos = { tied: res.alive }; emit({ type: 'chaos_round_next', tied: res.alive }); }
      } else {
        s.over = true; s.endReason = 'rounds';
        s.winner = res.winner; s.tieBreak = s.chaos ? 'chaos' : res.level;
        emit({ type: 'match_end', actor: res.winner, level: s.tieBreak });
      }
    }
  }
  s.rngScheme = schemeRng.s;
  s.phase = 'resolved';
  s.lastEvents = events;
  return { state: s, events, effective: eff };
}

function newPact(s, type, a, b2, r) {
  const cfg = s.config;
  const end = type === 'TRUCE' ? r + cfg.truceRounds - 1 : type === 'JOINT_CLAIM' ? r
    : cfg.napLength === 'era' ? eraEnd(r, cfg) : r + cfg.napLength - 1;
  return { id: s.nextId++, type, a: Math.min(a, b2), b: Math.max(a, b2), start: r, end, exiting: false };
}

function betray(s, actor, victim, how, emit) {
  const before = s.pacts.length;
  s.pacts = s.pacts.filter((q) => !(q.type !== 'JOINT_CLAIM' && ((q.a === actor && q.b === victim) || (q.a === victim && q.b === actor))));
  if (s.pacts.length < before) { s.players[actor].oaths++; emit({ type: 'pact_broken', actor, target: victim, via: how }); }
}

/** Ranking chain (§8.3): Prestige, Throne rounds, tiles, Grain+Gold, seeded lot (or 'tied' with noLot). */
export function rank(s, from = [0, 1, 2, 3], noLot = false) {
  const keys = [
    ['vp', (i) => s.players[i].prestige],
    ['throne', (i) => s.players[i].throneRounds],
    ['tiles', (i) => counts(s, i).tiles],
    ['resources', (i) => s.players[i].grain + s.players[i].gold],
  ];
  let alive = [...from];
  for (const [name, f] of keys) {
    const top = Math.max(...alive.map(f));
    const next = alive.filter((i) => f(i) === top);
    if (next.length === 1) return { winner: next[0], level: name };
    alive = next;
  }
  if (noLot) return { winner: -1, level: 'tied', alive };
  const lot = new Rng(s.rngTie).shuffle([0, 1, 2, 3]);
  return { winner: lot.find((i) => alive.includes(i)), level: 'coin' };
}

/** Full ranking of the four kings by the chain (ties share a place), used for rank pay even when the lord wins. */
export function rankOrder(s) {
  const key = (i) => [s.players[i].prestige, s.players[i].throneRounds, counts(s, i).tiles, s.players[i].grain + s.players[i].gold];
  const cmp = (a, c) => { const x = key(a), y = key(c); for (let k = 0; k < 4; k++) if (x[k] !== y[k]) return y[k] - x[k]; return 0; };
  const order = [0, 1, 2, 3].sort((a, c) => cmp(a, c) || a - c);
  const place = new Array(4);
  order.forEach((i, j) => { place[i] = j > 0 && cmp(order[j - 1], i) === 0 ? place[order[j - 1]] : j + 1; });
  return place;
}

// ---------- observation ----------

export function observe(s, me) {
  const cfg = s.config;
  return {
    config: cfg, round: s.round, era: eraOf(s.round, cfg), me, phase: s.phase,
    owner: s.owner, kind: s.kind, fortUntil: s.fortUntil, iso: s.iso,
    players: s.players.map((p, i) => ({ seat: i, grain: p.grain, gold: p.gold, prestige: p.prestige, oaths: p.oaths, reneged: p.reneged, exposed: p.exposed, throneRounds: p.throneRounds, merc: p.mercUntil >= s.round, waylaidNext: i === me ? p.waylaidNext : null, stance: p.stance, lastRaid: p.lastRaid, ...counts(s, i) })),
    pacts: s.pacts.map((q) => ({ ...q })),
    offersToMe: s.offers.filter((o) => o.to === me && o.round === s.round - 1).map((o) => ({ ...o })),
    weddingMine: s.pending.wedding === me,
    revolt: s.pending.revolt?.target === me ? s.pending.revolt.tile : null,
    bandits: s.pending.bandits === me,
    bounties: s.bounties.map((q) => ({ ...q })),
    crownHolder: s.crownHolder, crownCount: s.crownCount, initiative: s.initiative ?? null,
    comet: s.cometUntil >= s.round, flood: s.floodUntil >= s.round, festival: s.festivalRound === s.round,
    lord: s.lord?.active ? { kind: s.lord.kind, landed: s.lord.landed, until: s.lord.until, attack: lordAttackNow(s), scarcity: s.lord.kind === 'invasion',
      target: s.lord.target ?? -1, ties: !!cfg.lordTies, tileDefence: s.lord.kind === 'incursion' ? cfg.incursionDefence : cfg.lordTileDefence, throneDefence: cfg.lordThroneDefence } : null,
    peace: cfg.foreignLord ? { fights: fightsSoFar(s), landsAt: cfg.lordTriggerRound + 1, invaded: s.invaded } : null,
    // Private events stay private: only AI seats send invalid moves, so showing them would reveal who is an agent.
    events: visibleEvents(s.lastEvents, me),
  };
}

/** Plain-text board for debugging: owner digit (or .) + tile letter, ! = fortified. */
export function renderV1(s) {
  const b = board(s.config), letters = { 0: 'P', 1: 'K', 2: 'F', 3: 'M', 4: 'V', 5: 'W', 6: 'B', 7: 'T', 8: '~' };
  const rows = ['    A  B  C  D  E  F  G  H  I'];
  for (let y = 0; y < b.n; y++) {
    let row = String(y + 1).padStart(2) + '  ';
    for (let x = 0; x < b.n; x++) { const t = y * b.n + x, o = s.owner[t]; row += (o < 0 ? '.' : o === LORD ? 'L' : String(o + 1)) + letters[s.kind[t]] + (s.fortUntil[t] >= s.round ? '!' : ' '); }
    rows.push(row);
  }
  rows.push(s.players.map((p, i) => `K${i + 1} ${p.label}: P${p.prestige} G${p.grain} Au${p.gold} oaths ${p.oaths}`).join(' | '));
  rows.push(`crown K${s.crownHolder + 1} ${s.crownCount} | pacts ${s.pacts.map((q) => `${q.type[0]}${q.a + 1}-${q.b + 1}>${q.end}`).join(' ')}`);
  return rows.join('\n');
}
