// Scripted kings. Each reads ONLY the observation (plus its own memory and a seeded rng), like the
// v0 bots in src/bots/bots.js, so they are a fair yardstick for humans and LLM agents.
//
//   expander      claims neutral land greedily (mines > farms > throne > plain), fortifies when threatened
//   turtle        keeps a small core, fortifies borders, harvests
//   raider        raids the richest neighbour, conquers neighbours when a fight can be won
//   diplomat      offers truces to everyone, keeps them, backs allies' announced attacks
//   betrayer      a diplomat until the betrayal round, then hits its partners
//   throneRusher  beelines for the central Throne and fortifies it
//   random        any valid-looking action, uniformly

import { KIND, neighbours, manhattan, upkeepMult, eraOf } from './engine.js';

// Sensitivity switch for the report: wary kings stop trusting pact partners in the last era
// (they treat them as threats and fortify against them). Default: pacts are trusted.
export const BOT_OPTS = { wary: false };

// ---------- shared reading of the board ----------

function view(o, mem) {
  const n = o.config.size, N = n * n, nb = neighbours(n), me = o.me;
  const mine = [], frontier = new Set();
  for (let t = 0; t < N; t++) if (o.owner[t] === me) mine.push(t);
  for (const t of mine) for (const x of nb[t]) if (o.owner[x] !== me && o.kind[x] !== KIND.castle) frontier.add(x);
  const allies = new Set(o.pacts.filter((q) => q.a === me || q.b === me).map((q) => (q.a === me ? q.b : q.a)));
  const my = o.players[me], cfg = o.config;
  const lateMult = upkeepMult(eraOf(o.round + 5, cfg), cfg);
  const supportable = ((cfg.castleGrain + my.farms * cfg.farmGrain) * cfg.upkeepEvery * cfg.upkeepTilesPer) / lateMult;
  const grainPressure = Math.max(0, Math.min(4, (my.tiles + 1 - supportable) * 0.5));
  return { n, N, nb, me, mine, frontier: [...frontier], allies, era: o.era, round: o.round + 1, my, grainPressure, mem };
}

const isFort = (o, t, round) => o.fortUntil[t] >= round;

/** True if, without harvesting now, we would miss the next upkeep payment (with a small buffer). */
function grainShort(o, v, buffer = 1) {
  const cfg = o.config, me = o.players[v.me];
  let R = v.round;
  while (R % cfg.upkeepEvery !== 0) R++;
  const mult = upkeepMult(eraOf(R, cfg), cfg);
  const due = Math.ceil(me.tiles / cfg.upkeepTilesPer) * mult;
  const income = cfg.castleGrain + me.farms * cfg.farmGrain;
  return me.grain + income * (R - v.round + 1) < due + buffer;
}

/** Static worth of a tile to a given strategy. */
function worth(o, t, w, view) {
  let v = w.plain;
  if (o.kind[t] === KIND.mine) v = w.mine;
  else if (o.kind[t] === KIND.farm) v = w.farm + (view ? view.grainPressure : 0);
  if (o.throne[t]) v += w.throne;
  return v;
}

/** Worth of a frontier tile including what it opens up (specials within reach, discounted by distance). */
function prospect(o, v, t, w) {
  let s = worth(o, t, w, v);
  for (let u = 0; u < v.N; u++) {
    if (u === t || o.owner[u] === v.me || o.kind[u] === KIND.castle) continue;
    const base = worth(o, u, w, v) - w.plain;
    if (base <= 0) continue;
    const d = manhattan(t, u, v.n);
    if (d <= w.horizon) s += base * w.decay ** d * (o.owner[u] === -1 ? 1 : 0.4);
  }
  return s;
}

function bestNeutralClaim(o, v, w, filter = () => true) {
  let best = null, bs = -Infinity;
  const avoid = v.mem?.avoid ?? {};
  for (const t of v.frontier) {
    if (o.owner[t] !== -1 || !filter(t) || (avoid[t] ?? 0) >= v.round) continue;
    const sc = prospect(o, v, t, w) - (contestedBy(o, v, t) ? w.contestPenalty ?? 0.6 : 0);
    if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}

/** Another king also borders this neutral tile, so a claim may bounce. */
function contestedBy(o, v, t) {
  for (const x of v.nb[t]) if (o.owner[x] >= 0 && o.owner[x] !== v.me) return true;
  return false;
}

/** Tiles of mine that a rival could take next round, with the rival's best plausible attack. */
function threats(o, v, mem) {
  const out = [];
  const tiesGo = v.era >= o.config.attackerWinsTiesFromEra;
  for (const t of v.mine) {
    if (o.kind[t] === KIND.castle) continue;
    for (const x of v.nb[t]) {
      const q = o.owner[x];
      if (q < 0 || q === v.me || (v.allies.has(q) && !(BOT_OPTS.wary && v.era >= 3))) continue;
      const rival = o.players[q];
      if (rival.gold < o.config.attackCost) continue;
      const att = o.config.baseAttack + rival.merc;
      const def = o.config.baseDefence + (isFort(o, t, v.round) ? o.config.fortifyBonus : 0);
      const hostile = mem.hostile?.has(q);
      if (att > def || (att === def && tiesGo) || (hostile && att + 1 > def && worth(o, t, W_EXPAND) >= 3)) { out.push({ t, q }); break; }
    }
  }
  return out;
}

/** Remember who attacked or raided us and who broke pacts (public log). */
function learn(o, mem, rng) {
  mem.avoid ??= {};
  for (const e of o.events) {
    // Two kings claiming the same neutral tile bounce; back off for a random 1-3 rounds so we do not livelock.
    if (e.type === 'claim_bounced' && e.actor === o.me && e.reason === 'contested neutral') mem.avoid[e.tile] = o.round + 1 + (rng ? rng.int(3) : 1);
  }
  mem.hostile ??= new Set();
  mem.traitors ??= new Set();
  mem.attackedTile ??= null;
  mem.attackedTile = null;
  for (const e of o.events) {
    if ((e.type === 'claim' || e.type === 'claim_failed' || e.type === 'claim_bounced') && e.target === o.me) { mem.hostile.add(e.actor); mem.attackedTile = e.tile; }
    if ((e.type === 'raid' || e.type === 'raid_blocked') && e.target === o.me) mem.hostile.add(e.actor);
    if (e.type === 'pact_broken') mem.traitors.add(e.actor);
  }
}

/** Enemy tiles I could take this round: [{t, owner, att, def, score}]. */
function attackOptions(o, v, w, { avoidAllies = true, minEdge = 0 } = {}) {
  const cfg = o.config, tiesGo = v.era >= cfg.attackerWinsTiesFromEra;
  const out = [];
  if (v.my.gold < cfg.attackCost) return out;
  for (const t of v.frontier) {
    const q = o.owner[t];
    if (q < 0 || (avoidAllies && v.allies.has(q))) continue;
    const att = cfg.baseAttack + v.my.merc;
    const def = cfg.baseDefence + (isFort(o, t, v.round) ? cfg.fortifyBonus : 0);
    const edge = att - def;
    if (edge > minEdge || (edge === minEdge && tiesGo && minEdge === 0)) out.push({ t, owner: q, att, def, score: prospect(o, v, t, w) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** If a rival holds (or is about to hold) the whole Throne, everyone with gold tries to break it. */
function throneAlarm(o, v) {
  const thrones = [];
  for (let t = 0; t < v.N; t++) if (o.throne[t]) thrones.push(t);
  const holders = thrones.map((t) => o.owner[t]);
  const counts = {};
  for (const h of holders) if (h >= 0) counts[h] = (counts[h] ?? 0) + 1;
  const rival = Object.keys(counts).map(Number).find((h) => h !== v.me && counts[h] >= thrones.length - 1);
  if (rival === undefined || v.my.gold < Math.min(o.config.claimCost, o.config.attackCost)) return null;
  // Take the last neutral throne tile first (a neutral claim cannot be defended), else attack one.
  const neutral = thrones.find((t) => o.owner[t] === -1 && v.frontier.includes(t));
  if (neutral !== undefined) return { act: 'claim', tile: neutral };
  if (counts[rival] === thrones.length && v.my.gold >= o.config.attackCost) {
    const target = thrones.filter((t) => v.frontier.includes(t) && o.owner[t] === rival)
      .sort((a, b) => Number(isFort(o, a, v.round)) - Number(isFort(o, b, v.round)))[0];
    if (target !== undefined) return { act: 'claim', tile: target };
  }
  return null;
}

function fortifyBest(o, v, w, ts) {
  const cands = ts.filter(({ t }) => !isFort(o, t, v.round));
  if (!cands.length || v.my.gold < o.config.fortifyCost) return null;
  cands.sort((a, b) => worth(o, b.t, w) - worth(o, a.t, w));
  return { act: 'fortify', tile: cands[0].t };
}

const richestNeighbour = (o, v, exclude = new Set()) => {
  let best = null;
  for (let q = 0; q < 4; q++) {
    if (q === v.me || exclude.has(q)) continue;
    const p = o.players[q];
    if (p.grain < 2) continue;
    let touches = false;
    for (const t of v.mine) { for (const x of v.nb[t]) if (o.owner[x] === q) { touches = true; break; } if (touches) break; }
    if (touches && (!best || p.grain > o.players[best].grain)) best = q;
  }
  return best;
};

// ---------- strategies ----------

const W_EXPAND = { mine: 5, farm: 3, throne: 2.5, plain: 1, decay: 0.55, horizon: 4 };
const W_TURTLE = { mine: 5, farm: 3, throne: 0, plain: 0.3, decay: 0.5, horizon: 2 };
const W_RAIDER = { mine: 5, farm: 2, throne: 2, plain: 1, decay: 0.55, horizon: 4 };
const W_THRONE = { mine: 4, farm: 2.5, throne: 9, plain: 1, decay: 0.7, horizon: 9, contestPenalty: 0.2 };

function expander(o, mem, rng) {
  learn(o, mem, rng);
  const v = view(o, mem);
  const accept = o.offersToMe.filter((q) => !mem.traitors.has(q));
  const alarm = throneAlarm(o, v);
  if (alarm) return { ...alarm, offerPact: accept };
  if (grainShort(o, v)) return { act: 'harvest', offerPact: accept };
  const th = threats(o, v, mem);
  const f = th.length && v.my.gold >= 2 ? fortifyBest(o, v, W_EXPAND, th) : null;
  if (f) return { ...f, offerPact: accept };
  if (v.my.gold >= o.config.claimCost) {
    const t = bestNeutralClaim(o, v, W_EXPAND);
    if (t !== null) return { act: 'claim', tile: t, offerPact: accept };
    const atk = attackOptions(o, v, W_EXPAND)[0];
    if (atk) return { act: 'claim', tile: atk.t, offerPact: accept };
  }
  return { act: 'harvest', offerPact: accept };
}

function turtle(o, mem, rng) {
  learn(o, mem, rng);
  const v = view(o, mem);
  const accept = o.offersToMe;
  if (grainShort(o, v)) return { act: 'harvest', offerPact: accept };
  const th = threats(o, v, mem);
  if (th.length) { const f = fortifyBest(o, v, W_TURTLE, th); if (f) return { ...f, offerPact: accept }; }
  if (v.mine.length < (mem.cap ?? 7) && v.my.gold >= o.config.claimCost) {
    const t = bestNeutralClaim(o, v, W_TURTLE, (x) => o.kind[x] !== KIND.plain || v.mine.length < 5);
    if (t !== null) return { act: 'claim', tile: t, offerPact: accept };
  }
  // Fortify a border tile facing a rival if gold is piling up.
  if (v.my.gold >= 3) {
    const border = v.mine.filter((t) => o.kind[t] !== KIND.castle && !isFort(o, t, v.round) && v.nb[t].some((x) => o.owner[x] >= 0 && o.owner[x] !== v.me));
    if (border.length) return { act: 'fortify', tile: border.sort((a, b) => worth(o, b, W_TURTLE) - worth(o, a, W_TURTLE))[0], offerPact: accept };
  }
  return { act: 'harvest', offerPact: accept };
}

function raider(o, mem, rng) {
  learn(o, mem, rng);
  const v = view(o, mem);
  const hire = o.mercOffer && v.my.gold >= o.config.mercCost + o.config.claimCost;
  const alarm = throneAlarm(o, v);
  if (alarm) return { ...alarm, hire };
  if (grainShort(o, v)) { const m = richestNeighbour(o, v); return m !== null ? { act: 'raid', target: m, hire } : { act: 'harvest', hire }; }
  // Conquer when a fight is winnable (era 3 ties, mercenaries, unfortified).
  if (v.my.gold >= o.config.claimCost + (hire ? o.config.mercCost : 0)) {
    const atk = attackOptions(o, v, W_RAIDER, { avoidAllies: false })[0];
    if (atk && (v.my.merc > 0 || v.era >= o.config.attackerWinsTiesFromEra)) return { act: 'claim', tile: atk.t, hire };
  }
  // Early economy: grab mines/farms first, then raid.
  if (v.round <= 6 && v.my.gold >= o.config.claimCost) {
    const t = bestNeutralClaim(o, v, W_RAIDER);
    if (t !== null) return { act: 'claim', tile: t, hire };
  }
  mem.blocked ??= {};
  for (const e of o.events) if (e.type === 'raid_blocked' && e.actor === o.me) mem.blocked[e.target] = o.round;
  const skip = new Set(Object.keys(mem.blocked).filter((q) => o.round - mem.blocked[q] < 2).map(Number));
  const mark = richestNeighbour(o, v, skip);
  if (mark !== null) return { act: 'raid', target: mark, hire };
  if (v.my.gold >= o.config.claimCost) {
    const t = bestNeutralClaim(o, v, W_RAIDER);
    if (t !== null) return { act: 'claim', tile: t, hire };
  }
  return { act: 'harvest', hire };
}

function diplomatCore(o, mem, rng, { betrayFrom = Infinity } = {}) {
  learn(o, mem, rng);
  const v = view(o, mem);
  const cfg = o.config;
  const betraying = v.round >= betrayFrom;
  const friends = [0, 1, 2, 3].filter((q) => q !== v.me && !mem.traitors.has(q) && !(betraying));
  const out = { offerPact: betraying ? [] : friends.filter((q) => !v.allies.has(q)) };

  if (grainShort(o, v)) return { ...out, act: 'harvest' };
  if (betraying) {
    // Hit former partners where it hurts while they trust us; mercenaries help.
    out.hire = o.mercOffer && v.my.gold >= cfg.mercCost + cfg.claimCost;
    mem.partners ??= new Set(v.allies);
    for (const q of v.allies) mem.partners.add(q);
    const alarm = throneAlarm(o, v);
    if (alarm) return { ...out, ...alarm };
    if (v.my.gold >= cfg.claimCost) {
      const opts = attackOptions(o, v, W_THRONE, { avoidAllies: false });
      const pick = opts.find((x) => mem.partners.has(x.owner)) ?? opts[0];
      if (pick) return { ...out, act: 'claim', tile: pick.t };
      const t = bestNeutralClaim(o, v, W_EXPAND);
      if (t !== null) return { ...out, act: 'claim', tile: t };
    }
    const mark = richestNeighbour(o, v);
    if (mark !== null) return { ...out, act: 'raid', target: mark };
    return { ...out, act: 'harvest' };
  }

  // Pre-arranged plan from last round: claim what we announced.
  if (mem.plan != null && o.owner[mem.plan] !== v.me && v.frontier.includes(mem.plan) && v.my.gold >= cfg.attackCost && !v.allies.has(o.owner[mem.plan])) {
    const t = mem.plan; mem.plan = null;
    return { ...out, act: 'claim', tile: t };
  }
  mem.plan = null;

  const alarm = throneAlarm(o, v);
  if (alarm) return { ...out, ...alarm };

  // Back an ally's announced attack on a non-ally.
  for (const a of o.announces) {
    if (!v.allies.has(a.player)) continue;
    const owner = o.owner[a.tile];
    if (owner >= 0 && owner !== v.me && !v.allies.has(owner)) return { ...out, act: 'support', player: a.player, tile: a.tile };
  }
  // Back an ally's defence where it was just attacked.
  for (const e of o.events) {
    if ((e.type === 'claim_failed' || e.type === 'claim_bounced') && v.allies.has(e.target) && o.owner[e.tile] === e.target && !v.allies.has(e.actor) && e.actor !== v.me)
      return { ...out, act: 'support', player: e.target, tile: e.tile };
  }

  const th = threats(o, v, mem);
  if (th.length && v.my.gold >= 2) { const f = fortifyBest(o, v, W_EXPAND, th); if (f) return { ...out, ...f }; }

  if (v.my.gold >= cfg.claimCost) {
    const t = bestNeutralClaim(o, v, W_EXPAND, (x) => !v.nb[x].some((y) => v.allies.has(o.owner[y])) || o.kind[x] !== KIND.plain);
    if (t !== null) return { ...out, act: 'claim', tile: t };
    // Coalition attack on a non-ally: announce now, allies support next round.
    const opts = attackOptions(o, v, W_EXPAND, { minEdge: -1 }).filter((x) => !v.allies.has(x.owner));
    if (opts.length) {
      if (opts[0].att >= opts[0].def + (v.era >= cfg.attackerWinsTiesFromEra ? 0 : 1)) return { ...out, act: 'claim', tile: opts[0].t };
      mem.plan = opts[0].t;
      return { ...out, act: 'harvest', announce: opts[0].t };
    }
  }
  return { ...out, act: 'harvest' };
}

const diplomat = (o, mem, rng) => diplomatCore(o, mem, rng);
const betrayer = (o, mem, rng) => diplomatCore(o, mem, rng, { betrayFrom: mem.betrayFrom ?? o.config.eraStarts[2] });

function throneRusher(o, mem, rng) {
  learn(o, mem, rng);
  const v = view(o, mem);
  const cfg = o.config;
  const hire = o.mercOffer && v.my.gold >= cfg.mercCost + cfg.claimCost;
  const myThrone = v.mine.filter((t) => o.throne[t]);
  if (grainShort(o, v) && o.throneHolder !== v.me) return { act: 'harvest', hire };
  // Guard the Throne once we hold most of it.
  if (myThrone.length >= 2) {
    const exposed = myThrone.filter((t) => !isFort(o, t, v.round) && v.nb[t].some((x) => o.owner[x] >= 0 && o.owner[x] !== v.me && o.players[o.owner[x]].gold >= cfg.attackCost));
    if (exposed.length && (o.throneHolder === v.me || v.era >= cfg.attackerWinsTiesFromEra) && v.my.gold >= cfg.fortifyCost)
      return { act: 'fortify', tile: exposed[0], hire };
  }
  if (v.my.gold >= cfg.claimCost) {
    // Neutral throne tile in reach?
    const nt = v.frontier.find((t) => o.throne[t] && o.owner[t] === -1);
    if (nt !== undefined) return { act: 'claim', tile: nt, hire };
    // Rival's throne tile we can actually take?
    const atk = attackOptions(o, v, W_THRONE, { avoidAllies: false }).find((x) => o.throne[x.t]);
    if (atk) return { act: 'claim', tile: atk.t, hire };
    const t = bestNeutralClaim(o, v, W_THRONE);
    if (t !== null) return { act: 'claim', tile: t, hire };
  }
  return { act: 'harvest', hire };
}

function random(o, mem, rng) {
  const v = view(o);
  const pick = rng.int(6);
  const any = (arr) => arr[rng.int(arr.length)];
  const others = [0, 1, 2, 3].filter((q) => q !== v.me);
  switch (pick) {
    case 0: return v.frontier.length ? { act: 'claim', tile: any(v.frontier) } : { act: 'wait' };
    case 1: return { act: 'support', player: any(others), tile: rng.int(v.N) };
    case 2: return { act: 'fortify', tile: any(v.mine) };
    case 3: return { act: 'raid', target: any(others) };
    case 4: return { act: 'harvest' };
    default: return { act: 'wait', offerPact: rng.int(4) === 0 ? [any(others)] : [] };
  }
}

export const BOTS = { expander, turtle, raider, diplomat, betrayer, throneRusher, random };
export const BOT_NAMES = Object.keys(BOTS);
