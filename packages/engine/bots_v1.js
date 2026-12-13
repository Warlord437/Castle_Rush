// Scripted kings for ruleset v1. Same seven archetypes as bots.js, rewritten for v1's economy
// (Grain pays for claims and upkeep, Gold for walls, courts and schemes), its pacts and its Throne.
// They read only observe() output, their own memory and a seeded rng.

import { K, neighbours, board, distances, eraOf, LORD } from './engine_v1.js';

export const BOT_OPTS_V1 = { wary: false };

// ---------- reading the board ----------

function ctx(o, mem) {
  const cfg = o.config, b = board(cfg), n = b.n, me = o.me, r = o.round, era = o.era;
  const owner = o.owner, nb = b.nb;
  // First study (D20): no Gold, so Fortify is paid in Grain; bots read Grain where they would check Gold.
  const my = cfg.wave1NoGold ? { ...o.players[me], gold: o.players[me].grain } : o.players[me];
  // What Fortify is paid from: Grain in the first study and under fortifyInGrain (D23), else Gold.
  const fortPay = cfg.wave1NoGold || cfg.fortifyInGrain ? o.players[me].grain : o.players[me].gold;
  // Rotation-equivariant tie-breaking: scan tiles in this king's own frame (as if seated at K1) and
  // other kings in clockwise order from me, so no seat is favoured by the A1..I9 index order.
  const canon = (t) => { let u = t; for (let k = 0; k < (4 - me) % 4; k++) { const x = u % n, y = (u / n) | 0; u = x * n + (n - 1 - y); } return u; };
  const byCanon = (a, z) => canon(a) - canon(z);
  const mine = [];
  for (let t = 0; t < owner.length; t++) if (owner[t] === me) mine.push(t);
  mine.sort(byCanon);
  const order = [...owner.keys()].sort(byCanon); // every tile, in my own frame
  const d = distances({ config: cfg, owner }, me, owner);
  const frontier = new Set();
  for (const t of mine) for (const x of nb[t]) if (owner[x] !== me && o.kind[x] !== K.river && o.kind[x] !== K.castle) frontier.add(x);
  const allies = new Set(), nap = new Set();
  for (const q of o.pacts) if (q.type !== 'JOINT_CLAIM' && (q.a === me || q.b === me)) { const x = q.a === me ? q.b : q.a; allies.add(x); if (q.type === 'NON_AGGRESSION') nap.add(x); }
  let gi = 0, au = 0;
  for (const t of mine) {
    if (d[t] === Infinity) continue;
    const k = o.kind[t];
    if (k === K.castle || k === K.village) { gi++; au++; } else if (k === K.farm) gi++; else if (k === K.mine || k === K.throne) au++;
  }
  // During an invasion (scarcity) tile income is halved and upkeep is at the era-3 rate.
  if (o.lord?.scarcity) {
    if (cfg.lordIncome === 'halfUp') { gi = Math.ceil(gi / 2); au = Math.ceil(au / 2); } else { gi = Math.max(1, Math.floor(gi / 2)); au = Math.floor(au / 2); }
  }
  const jump = o.lord?.scarcity && cfg.lordUpkeepJump;
  const half = o.lord?.scarcity && cfg.lordUpkeepHalf ? 2 : 1;
  const upkeep = (tiles, e = era) => Math.floor((e === 3 || jump ? Math.floor(((tiles - 1) * cfg.upkeepNum3) / cfg.upkeepDen3) : Math.floor(((tiles - 1) * cfg.upkeepNum12) / cfg.upkeepDen12)) / half);
  const tiesGo = era >= cfg.attackerWinsTiesFromEra || o.comet;
  const rel = (q) => (q - me + 4) % 4;
  const kings = [1, 2, 3].map((k) => (me + k) % 4);
  return { cfg, b, n, nb, me, r, era, owner, my, fortPay, mine, order, d, frontier: [...frontier].sort(byCanon), allies, nap, gi, au, upkeep, tiesGo, mem, rel, kings };
}

const isFort = (o, t) => o.fortUntil[t] >= o.round;
function defenceOf(o, c, t) {
  if (o.owner[t] < 0) return 0;
  if (o.owner[t] === LORD) return t === c.b.throne ? o.lord?.throneDefence ?? c.cfg.lordThroneDefence : o.lord?.tileDefence ?? c.cfg.lordTileDefence;
  const name = Object.keys(K).find((k) => K[k] === o.kind[t]);
  return (c.cfg.terrainDefence[name] ?? 1) + (isFort(o, t) ? c.cfg.fortifyBonus : 0);
}

function claimable(o, c, t) {
  const k = o.kind[t];
  if (k === K.river || k === K.castle || o.owner[t] === c.me) return false;
  if (k === K.village && o.owner[t] < 0 && !c.cfg.villageNeutralClaimable) return false;
  if (k === K.throne && c.cfg.throneSealedEra1 && c.era === 1) return false;
  if (k === K.bridge && o.flood) return false;
  return true;
}

/** Static worth of a tile for a strategy (weights w). */
function worth(o, c, t, w) {
  const k = o.kind[t];
  let v = k === K.farm ? w.farm : k === K.village ? w.village : k === K.mine ? (c.b.royal[t] ? w.royal : w.mine)
    : k === K.throne ? (c.era === 1 ? 0 : w.throne * (c.era === 3 ? 1.5 : 1)) : k === K.forest ? w.forest : k === K.bridge ? w.bridge : w.plain;
  if (o.bounties.some((q) => q.tile === t)) v += w.bounty;
  if (o.owner[t] === LORD) v += 3; // lord land is an attractive target (pulls expansion towards him)
  // Grain-poor kings value farms more.
  if (k === K.farm && c.gi - c.upkeep(c.my.tiles + 1) < 1) v += 1.5;
  return v;
}

function prospect(o, c, t, w) {
  let s = worth(o, c, t, w);
  for (let u = 0; u < c.owner.length; u++) {
    if (u === t || o.owner[u] === c.me || o.kind[u] === K.river || o.kind[u] === K.castle) continue;
    const base = worth(o, c, u, w) - w.plain;
    if (base <= 0) continue;
    const dd = Math.abs((u % c.n) - (t % c.n)) + Math.abs(((u / c.n) | 0) - ((t / c.n) | 0));
    if (dd <= w.horizon) s += base * w.decay ** dd * (o.owner[u] < 0 ? 1 : 0.4);
  }
  return Math.round(s * 1e6) / 1e6; // summation order differs by seat; rounding keeps ties exact
}

/** Can I afford one more tile without starving? */
function sustainable(o, c, t, margin = 0) {
  const k = o.kind[t];
  const extra = k === K.farm || k === K.village ? 1 : 0;
  const lookEra = Math.max(c.era, eraOf(o.round + 4, c.cfg));
  return c.gi + extra - c.upkeep(c.my.tiles + 1, lookEra) >= margin || c.my.grain >= 8;
}

function grainShort(o, c) {
  return c.my.grain + c.gi - c.upkeep(c.my.tiles) < 1 + c.cfg.claimCostNeutral;
}

function bestNeutral(o, c, w, filter = () => true) {
  const avoid = c.mem.avoid ?? {};
  let best = null, bs = -Infinity;
  for (const t of c.frontier) {
    if (o.owner[t] !== -1 || !claimable(o, c, t) || !filter(t) || (avoid[t] ?? 0) >= o.round) continue;
    if (!sustainable(o, c, t, w.margin ?? 0)) continue;
    const contested = c.nb[t].some((x) => o.owner[x] >= 0 && o.owner[x] !== c.me);
    const sc = prospect(o, c, t, w) - (contested ? 0.5 : 0);
    if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}

/** Enemy tiles I can take this round with my own strength (plus mercenaries). */
function attacks(o, c, w, { avoidAllies = true, mercs = true, extra = 0 } = {}) {
  const out = [];
  if (c.my.grain < c.cfg.claimCostEnemy) return out;
  for (const t of c.frontier) {
    const q = o.owner[t];
    if (q < 0 || q === LORD || !claimable(o, c, t) || (avoidAllies && c.allies.has(q) && o.kind[t] !== K.throne)) continue;
    const att = c.cfg.baseAttack + (mercs && c.my.merc ? c.cfg.mercBonus : 0) + extra;
    const def = defenceOf(o, c, t);
    if (att > def || (att === def && c.tiesGo)) out.push({ t, q, att, def, useMercs: mercs && c.my.merc && c.cfg.baseAttack + extra <= def - (c.tiesGo ? 1 : 0), score: prospect(o, c, t, w) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** My tiles a non-ally could take next round. */
function threats(o, c, w) {
  const out = [];
  for (const t of c.mine) {
    if (o.kind[t] === K.castle || isFort(o, t)) continue;
    for (const x of c.nb[t]) {
      const q = o.owner[x];
      if (q < 0 || q === c.me || q === LORD) continue; // the lord is handled by lordMove
      if (c.allies.has(q) && !(BOT_OPTS_V1.wary && c.era === 3) && o.kind[t] !== K.throne) continue;
      const rival = o.players[q];
      if (rival.grain < c.cfg.claimCostEnemy) continue;
      const att = c.cfg.baseAttack + (rival.merc ? c.cfg.mercBonus : 0);
      const def = defenceOf(o, c, t);
      if (att > def || (att === def && c.tiesGo)) { out.push({ t, q, v: worth(o, c, t, w) }); break; }
    }
  }
  return out.sort((a, b) => b.v - a.v);
}

function learn(o, mem, rng) {
  mem.rng = rng;
  mem.avoid ??= {}; mem.hit ??= {};
  // Lord coalition memory: a king I backed on a lord tile who did not claim it is skipped as lead for a while;
  // a lord tile I claimed without winning is left alone for two rounds.
  if (mem.lordBacked && mem.lordBacked.round === o.round - 1) {
    const { king, tile } = mem.lordBacked;
    if (!o.events.some((e) => (e.type === 'claim' || e.type === 'claim_failed' || e.type === 'standoff') && e.actor === king && e.tile === tile)) (mem.lordShirk ??= {})[king] = o.round;
  }
  if (mem.lordClaimed && mem.lordClaimed.round === o.round - 1 && !o.events.some((e) => e.type === 'claim' && e.actor === o.me && e.tile === mem.lordClaimed.tile)) mem.avoid[mem.lordClaimed.tile] = o.round + 2;
  for (const e of o.events) {
    if (e.type === 'standoff' && e.actor === o.me && e.target === -1) mem.avoid[e.tile] = o.round + rng.int(3);
    if ((e.type === 'claim' || e.type === 'claim_failed' || e.type === 'raid' || e.type === 'raid_failed') && e.target === o.me && e.actor != null) mem.hit[e.actor] = o.round;
  }
}

/** Shared reflexes: answer offers, use wedding, counter curses. Returns {extras, reflex action or null}. */
function reflexes(o, c, { acceptPacts = true, wedding = true } = {}) {
  const extras = {};
  if (acceptPacts) extras.accept = o.offersToMe.filter((x) => (x.type === 'WEDDING' || o.players[x.from].oaths === 0)).map((x) => x.id);
  if (wedding && o.weddingMine) {
    const cand = c.kings.filter((q) => o.players[q].oaths === 0).sort((a, b) => o.players[a].prestige - o.players[b].prestige);
    if (cand.length) extras.wedding = cand[0];
  }
  let act = null;
  if (o.revolt != null && o.revolt >= 0 && c.fortPay >= c.cfg.fortifyCost) act = { act: 'fortify', tile: o.revolt };
  else if (o.bandits && !c.cfg.wave1NoGold && c.fortPay >= c.cfg.fortifyCost + 1 && c.my.gold - c.cfg.banditsGold < 3) {
    const t = c.mine.find((x) => o.kind[x] !== K.castle) ?? c.mine[0];
    act = { act: 'fortify', tile: t };
  }
  return { extras, act };
}

/** Era 2-3 Throne logic shared by every non-random king. */
function throneMove(o, c, { eager = false } = {}) {
  const T = c.b.throne;
  if (c.era === 1) return null;
  const holder = o.owner[T];
  if (holder === c.me || holder === LORD) return null; // a lord-held Throne is lordMove's business
  const adjacent = c.nb[T].some((x) => o.owner[x] === c.me && c.d[x] !== Infinity);
  // Who can reach the Throne this round (owns a connected Royal Mine and has the Grain)?
  const contenders = [0, 1, 2, 3].filter((q) => q !== holder && c.nb[T].some((x) => o.owner[x] === q) && o.players[q].grain >= (holder >= 0 ? c.cfg.claimCostEnemy : c.cfg.claimCostNeutral));
  const danger = holder >= 0 && c.era === 3; // a rival on the Throne in era 3 is a crown threat
  const cheap = holder >= 0 && defenceOf(o, c, T) < c.cfg.baseAttack; // an unfortified holder falls to a lone claim
  if (!(danger || eager || holder < 0 || cheap)) return null;
  // Public convention to avoid standoffs: the contender with the lowest Prestige claims, the rest support.
  // Lowest Prestige (then fewest tiles) leads. Exact ties are settled privately: each tied king claims with
  // probability 1/k and otherwise supports a tied rival, so no seat is favoured (collisions are standoffs).
  const keyOf = (q) => o.players[q].prestige * 1000 + o.players[q].tiles;
  const low = Math.min(...contenders.map(keyOf));
  const tied = contenders.filter((q) => keyOf(q) === low);
  let lead = tied[0];
  if (tied.length > 1 && tied.includes(c.me)) lead = c.mem.rng.int(tied.length) === 0 ? c.me : tied.filter((q) => q !== c.me)[c.mem.rng.int(tied.length - 1)];
  if (!contenders.includes(c.me)) {
    // Not adjacent: a Non-Aggression partner may support from anywhere (remote support).
    if (danger && lead !== undefined && c.nap.has(lead)) return { act: 'support', king: lead, tile: T };
    return null;
  }
  if (lead === c.me) {
    const def = holder < 0 ? 0 : defenceOf(o, c, T);
    const sup = contenders.length - 1;
    const att = c.cfg.baseAttack + sup;
    const useMercs = c.my.merc && !(att > def || (att === def && c.tiesGo));
    if (holder < 0 || att + (useMercs ? c.cfg.mercBonus : 0) > def || (att + (useMercs ? c.cfg.mercBonus : 0) === def && c.tiesGo)) return { act: 'claim', tile: T, mercs: !!useMercs };
    if (c.cfg.schemesEnabled && c.my.gold >= c.cfg.sabotageCost && danger && adjacent) return { act: 'scheme', kind: 'sabotage', tile: T };
    return null;
  }
  if (holder >= 0 && adjacent) return { act: 'support', king: lead, tile: T };
  return null;
}

/**
 * Shared reaction to the foreign lord (all non-random kings). Rotation-equivariant: tiles are scanned in my own
 * frame and kings clockwise from me.
 *  1. Follow through on a joint claim against him I offered last round; accept and honour one offered to me.
 *  2. Attack: for each lord tile next to my land, my team = me plus the adjacent kings I will work with (allies,
 *     or any king for diplomat/expander), minus kings who shirked recently. If 2 + (team - 1) beats his defence,
 *     the team's lead (lowest Prestige, then fewest tiles; exact ties settled privately at random) claims and the
 *     rest support. Alone, I claim if Mercenaries make it. If only a joint claim's +1 is missing (v1 has joint
 *     claims, wave 1 does not), the lead offers one to a teammate and both act next round.
 *     Preference: winnable, then the Throne, then a Royal Mine, then the bigger team.
 *  3. Defend: if his publicly named target is my tile and his attack beats its defence, fortify it (with the
 *     hidden-target rules: my weakest tile next to him). Defence comes after a winnable attack.
 * Turtle uses step 3 only.
 */
function lordMove(o, c, { anyKing = false, fortifyOnly = false } = {}) {
  const L = o.lord;
  if (!L) return null;
  const cfg = c.cfg, mem = c.mem, T = c.b.throne;
  const beats = (a, d) => a > d || (a === d && c.tiesGo);           // kings against his land
  const lordBeats = (d) => L.attack > d || (L.attack === d && c.tiesGo && L.ties); // him against mine
  // 3. defence candidate: the publicly named target if it is mine, else (hidden-target rules) my weakest exposed tile
  let guard = null;
  if (c.fortPay >= cfg.fortifyCost) {
    let t = -1;
    if (L.target >= 0) { if (o.owner[L.target] === c.me) t = L.target; }
    else {
      const exposed = c.mine.filter((x) => o.kind[x] !== K.castle && c.nb[x].some((y) => o.owner[y] === LORD));
      if (exposed.length) { const lo = Math.min(...exposed.map((x) => defenceOf(o, c, x))); t = exposed.find((x) => defenceOf(o, c, x) === lo); }
    }
    if (t >= 0 && lordBeats(defenceOf(o, c, t)) && !isFort(o, t)) guard = { act: 'fortify', tile: t };
  }
  if (fortifyOnly) return guard;
  const extras = {};
  const willing = (q) => (anyKing || c.allies.has(q)) && !((mem.lordShirk?.[q] ?? -99) >= o.round - 6);
  // 1. joint claims
  const jc = mem.lordJc;
  if (jc && jc.round === o.round - 1 && o.owner[jc.tile] === LORD && c.frontier.includes(jc.tile) && c.my.grain >= cfg.lordClaimCost) {
    mem.lordJc = null; mem.lordClaimed = { tile: jc.tile, round: o.round };
    return { act: 'claim', tile: jc.tile };
  }
  const offer = o.offersToMe.find((x) => x.type === 'JOINT_CLAIM' && o.owner[x.tile] === LORD && x.claimant === x.from && willing(x.from) && c.nb[x.tile].some((y) => o.owner[y] === c.me));
  if (offer) { mem.lordBacked = { king: offer.from, tile: offer.tile, round: o.round }; return { act: 'support', king: offer.from, tile: offer.tile, accept: [offer.id] }; }
  // 2. attack
  const avoid = mem.avoid ?? {};
  const opts = [];
  const napOf = (p) => o.pacts.filter((q) => q.type === 'NON_AGGRESSION' && (q.a === p || q.b === p)).map((q) => (q.a === p ? q.b : q.a));
  const kingsCw = [c.me, ...c.kings];
  for (let u = 0; u < c.owner.length; u++) {
    const t = c.order[u];
    if (o.owner[t] !== LORD || o.kind[t] === K.river || (o.kind[t] === K.bridge && o.flood)) continue;
    const adj = kingsCw.filter((q) => c.nb[t].some((x) => o.owner[x] === q));
    let team, fixedLead = null;
    if (adj.length >= 2) {
      if (!adj.includes(c.me)) continue;
      team = adj.filter((q) => q === c.me || willing(q));
    } else if (adj.length === 1) {
      // Only one king borders it: his non-aggression partners may support from anywhere.
      const p = adj[0], pp = napOf(p);
      if (p === c.me) team = [c.me, ...pp.filter(willing)];
      else if (pp.includes(c.me) && willing(p)) team = [p, ...pp];
      else continue;
      fixedLead = p;
    } else continue;
    const mates = team.filter((q) => q !== c.me);
    const def = defenceOf(o, c, t);
    const str = cfg.baseAttack + team.length - 1;
    const jcOk = cfg.pactTypes.includes('JOINT_CLAIM') && team.length > 1;
    const win = beats(str, def), winJc = !win && jcOk && beats(str + cfg.jointClaimBonus, def);
    const solo = adj.includes(c.me) && c.my.merc && beats(cfg.baseAttack + cfg.mercBonus, def);
    if (!win && !winJc && !solo) continue;
    const cls = t === T ? 2 : c.b.royal[t] ? 1 : 0;
    opts.push({ t, team, mates, win, winJc, solo, fixedLead, rank: (win || solo ? 1000 : 0) + cls * 100 + team.length });
  }
  opts.sort((a, b) => b.rank - a.rank); // stable: canonical tile order breaks ties
  for (const op of opts) {
    if (op.solo && !op.win) {
      if (c.my.grain < cfg.lordClaimCost || (avoid[op.t] ?? 0) >= o.round) continue;
      mem.lordClaimed = { tile: op.t, round: o.round };
      return { act: 'claim', tile: op.t, mercs: true };
    }
    const able = op.team.filter((q) => o.players[q].grain >= cfg.lordClaimCost && (op.fixedLead === null || q === op.fixedLead));
    if (!able.length) continue;
    const keyOf = (q) => o.players[q].prestige * 1000 + o.players[q].tiles;
    const low = Math.min(...able.map(keyOf));
    const tied = able.filter((q) => keyOf(q) === low);
    let lead = tied[0];
    if (tied.length > 1 && tied.includes(c.me)) lead = mem.rng.int(tied.length) === 0 ? c.me : tied.filter((q) => q !== c.me)[mem.rng.int(tied.length - 1)];
    if (lead === c.me) {
      if ((avoid[op.t] ?? 0) >= o.round || o.kind[op.t] === K.castle || !claimable(o, c, op.t)) continue;
      if (op.win) { mem.lordClaimed = { tile: op.t, round: o.round }; return { act: 'claim', tile: op.t }; }
      // offer a joint claim now, strike next round
      mem.lordJc = { tile: op.t, round: o.round };
      extras.signal = { type: 'pact', king: op.mates[0], pact: 'JOINT_CLAIM', tile: op.t, claimant: c.me };
      return { ...(guard ?? { act: 'harvest' }), ...extras };
    }
    if (op.win) { mem.lordBacked = { king: lead, tile: op.t, round: o.round }; return { act: 'support', king: lead, tile: op.t }; }
  }
  return guard;
}

/** Court an adjacent neutral village when Gold would otherwise pile up at the cap. */
function courtMove(o, c, minGold = 4) {
  if (!c.cfg.courtEnabled || c.my.gold < minGold) return null;
  const v = c.frontier.find((t) => o.kind[t] === K.village && o.owner[t] < 0);
  return v === undefined ? null : { act: 'court', tile: v, bid: Math.min(c.my.gold, 5) };
}

function guardThrone(o, c) {
  const T = c.b.throne;
  if (o.owner[T] !== c.me || c.fortPay < c.cfg.fortifyCost || isFort(o, T)) return null;
  const exposed = c.nb[T].some((x) => o.owner[x] >= 0 && o.owner[x] !== c.me && (o.owner[x] === LORD || o.players[o.owner[x]].grain >= c.cfg.claimCostEnemy));
  return exposed ? { act: 'fortify', tile: T } : null;
}

const W = {
  expand: { farm: 3, village: 4, mine: 2.5, royal: 3, throne: 6, forest: 1, bridge: 1.2, plain: 1, bounty: 2, decay: 0.55, horizon: 4, margin: -1 },
  turtle: { farm: 3, village: 4, mine: 2.5, royal: 1, throne: 0, forest: 0.6, bridge: 0.4, plain: 0.4, bounty: 1.5, decay: 0.5, horizon: 2, margin: 0 },
  raider: { farm: 3, village: 4, mine: 3, royal: 3, throne: 5, forest: 1, bridge: 1.5, plain: 1, bounty: 2, decay: 0.55, horizon: 4, margin: -1 },
  throne: { farm: 2.5, village: 3, mine: 2, royal: 6, throne: 12, forest: 1, bridge: 1, plain: 1, bounty: 1.5, decay: 0.7, horizon: 8, margin: -1 },
};

// ---------- strategies ----------

function expander(o, mem, rng) {
  learn(o, mem, rng);
  const c = ctx(o, mem);
  const { extras, act } = reflexes(o, c);
  if (act) return { ...act, ...extras };
  const lm = lordMove(o, c, { anyKing: true }); if (lm) return { ...extras, ...lm, accept: [...(extras.accept ?? []), ...(lm.accept ?? [])] };
  const tm = throneMove(o, c); if (tm) return { ...tm, ...extras };
  const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
  if (grainShort(o, c)) return { act: 'harvest', ...extras };
  const th = threats(o, c, W.expand).filter((x) => x.v >= 3 || mem.hit[x.q] >= o.round - 3);
  if (th.length && c.fortPay >= c.cfg.fortifyCost) return { act: 'fortify', tile: th[0].t, ...extras };
  if (c.cfg.courtEnabled && c.my.gold >= 4) {
    const v = c.frontier.find((t) => o.kind[t] === K.village && o.owner[t] < 0);
    if (v !== undefined) return { act: 'court', tile: v, bid: Math.min(c.my.gold, 5), ...extras };
  }
  if (c.my.grain >= c.cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.expand);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  const atk = attacks(o, c, W.expand).filter((x) => x.score >= 2.5 && sustainable(o, c, x.t, -1))[0];
  if (atk) return { act: 'claim', tile: atk.t, mercs: atk.useMercs, ...extras };
  return { act: 'harvest', ...extras };
}

function turtle(o, mem, rng) {
  learn(o, mem, rng);
  const c = ctx(o, mem);
  const { extras, act } = reflexes(o, c);
  if (act) return { ...act, ...extras };
  const lm = lordMove(o, c, { fortifyOnly: true }); if (lm) return { ...lm, ...extras };
  // Passive, not blind: walk onto an empty Throne or join a crown-stopping attack if already adjacent.
  if (c.era === 3) { const tm = throneMove(o, c); if (tm) return { ...tm, ...extras }; }
  const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
  if (grainShort(o, c)) return { act: 'harvest', ...extras };
  const th = threats(o, c, W.turtle);
  if (th.length && c.fortPay >= c.cfg.fortifyCost) return { act: 'fortify', tile: th[0].t, ...extras };
  if (c.cfg.courtEnabled && c.my.gold >= 4) {
    const v = c.frontier.find((t) => o.kind[t] === K.village && o.owner[t] < 0);
    if (v !== undefined) return { act: 'court', tile: v, bid: Math.min(c.my.gold, 5), ...extras };
  }
  if (c.mine.length < 7 && c.my.grain >= c.cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.turtle, (x) => [K.farm, K.mine, K.village].includes(o.kind[x]) || c.mine.length < 5);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  return { act: 'harvest', ...extras };
}

function raider(o, mem, rng) {
  learn(o, mem, rng);
  const c = ctx(o, mem);
  const { extras, act } = reflexes(o, c, { acceptPacts: false, wedding: false });
  if (act) return { ...act, ...extras };
  const lm = lordMove(o, c); if (lm) return { ...extras, ...lm, accept: [...(extras.accept ?? []), ...(lm.accept ?? [])] };
  const tm = throneMove(o, c); if (tm) return { ...tm, ...extras };
  const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
  const cm = courtMove(o, c, 5); if (cm) return { ...cm, ...extras };
  // Conquer the juiciest weak neighbour tile.
  const atk = attacks(o, c, W.raider, { avoidAllies: false }).filter((x) => x.score >= 2 && sustainable(o, c, x.t, -1))[0];
  if (atk && o.round > 4) return { act: 'claim', tile: atk.t, mercs: atk.useMercs, ...extras };
  if (o.round <= 6 && c.my.grain >= c.cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.raider);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  // Raid the richest bordering king who is not likely On Guard.
  const marks = c.kings.filter((q) => !(c.my.lastRaid.target === q && c.my.lastRaid.round === o.round) && o.players[q].grain + o.players[q].gold >= 3
    && c.mine.some((t) => c.nb[t].some((x) => o.owner[x] === q && !(o.flood && (o.kind[x] === K.bridge || o.kind[t] === K.bridge)))))
    .sort((a, b) => (o.players[b].grain + o.players[b].gold) - (o.players[a].grain + o.players[a].gold));
  if (marks.length && !o.festival) return { act: 'raid', king: marks[0], ...extras };
  if (c.my.grain >= c.cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.raider);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  if (c.cfg.schemesEnabled && c.my.gold >= c.cfg.waylayCost + 2) {
    const leader = [...c.kings].sort((a, b) => o.players[b].prestige - o.players[a].prestige)[0];
    return { act: 'scheme', kind: 'waylay', king: leader, ...extras };
  }
  return { act: 'harvest', ...extras };
}

function diplomatCore(o, mem, rng, { betrayFrom = Infinity } = {}) {
  learn(o, mem, rng);
  const c = ctx(o, mem);
  const cfg = c.cfg;
  const betraying = o.round >= betrayFrom;
  const { extras, act } = reflexes(o, c, { acceptPacts: !betraying });
  // One pact offer per round: a NAP to the cleanest neighbour without one, otherwise a truce.
  if (!betraying) {
    const others = c.kings.filter((q) => o.players[q].oaths === 0 && !c.allies.has(q));
    const napType = cfg.pactTypes.includes('NON_AGGRESSION');
    if (others.length) {
      const q = others[(o.round + c.me) % others.length];
      const wantNap = napType && (c.nap.size === 0 || !cfg.napExclusive);
      const type = wantNap ? 'NON_AGGRESSION' : cfg.pactTypes.includes('TRUCE') ? 'TRUCE' : null;
      if (type) extras.signal = { type: 'pact', king: q, pact: type };
    }
  }
  if (act) return { ...act, ...extras };
  { const lm = lordMove(o, c, { anyKing: !betrayFrom || betrayFrom === Infinity }); if (lm) return { ...extras, ...lm, accept: [...(extras.accept ?? []), ...(lm.accept ?? [])] }; }

  if (betraying) {
    // Strike partners while they trust us (they do not fortify against allies).
    mem.partners ??= new Set();
    for (const q of c.allies) mem.partners.add(q);
    const tm = throneMove(o, c, { eager: true }); if (tm) return { ...tm, ...extras };
    const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
    const opts = attacks(o, c, W.expand, { avoidAllies: false });
    const pick = opts.find((x) => mem.partners.has(x.q)) ?? opts[0];
    if (pick && !grainShort(o, c)) return { act: 'claim', tile: pick.t, mercs: pick.useMercs, ...extras };
    if (cfg.schemesEnabled && cfg.courtEnabled && c.my.gold >= cfg.inciteCost) {
      const v = c.frontier.find((t) => o.kind[t] === K.village && o.owner[t] >= 0 && o.owner[t] !== c.me && o.owner[t] !== LORD && !isFort(o, t));
      if (v !== undefined) return { act: 'scheme', kind: 'incite', tile: v, ...extras };
    }
    const mark = c.kings.filter((q) => c.allies.has(q) || mem.partners.has(q)).find((q) => c.mine.some((t) => c.nb[t].some((x) => o.owner[x] === q)) && !(c.my.lastRaid.target === q && c.my.lastRaid.round === o.round));
    if (mark !== undefined) return { act: 'raid', king: mark, ...extras };
    return expandMove(o, c, extras);
  }

  // Joint claim we offered last round: play our part.
  if (mem.jc && mem.jc.round === o.round - 1 && c.frontier.includes(mem.jc.tile) && o.owner[mem.jc.tile] >= 0 && o.owner[mem.jc.tile] !== c.me && c.my.grain >= cfg.claimCostEnemy) {
    const t = mem.jc.tile; mem.jc = null;
    return { act: 'claim', tile: t, ...extras };
  }
  // Accept and honour a partner's joint-claim offer.
  const jco = o.offersToMe.find((x) => x.type === 'JOINT_CLAIM' && c.allies.has(x.from) && x.claimant === x.from);
  if (jco) { extras.accept = [...(extras.accept ?? []), jco.id]; return { act: 'support', king: jco.from, tile: jco.tile, ...extras }; }

  const tm = throneMove(o, c); if (tm) return { ...tm, ...extras };
  const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
  if (grainShort(o, c)) return { act: 'harvest', ...extras };
  const th = threats(o, c, W.expand).filter((x) => x.v >= 3 || mem.hit[x.q] >= o.round - 3);
  if (th.length && c.fortPay >= cfg.fortifyCost) return { act: 'fortify', tile: th[0].t, ...extras };
  if (cfg.courtEnabled && c.my.gold >= 4) {
    const v = c.frontier.find((t) => o.kind[t] === K.village && o.owner[t] < 0);
    if (v !== undefined) return { act: 'court', tile: v, bid: Math.min(c.my.gold, 5), ...extras };
  }
  if (c.my.grain >= cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.expand, (x) => !c.nb[x].some((y) => c.allies.has(o.owner[y])) || o.kind[x] !== K.plain);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  // Coalition attack on a non-ally with an oath-breaking or hostile record: offer a JOINT_CLAIM to the NAP partner.
  const targets = attacks(o, c, W.expand, { extra: 2 }).filter((x) => !c.allies.has(x.q) && (o.players[x.q].oaths > 0 || mem.hit[x.q] >= o.round - 4 || c.era === 3));
  if (targets.length && cfg.pactTypes.includes('JOINT_CLAIM') && c.nap.size && !extras.signal?.pact?.startsWith?.('NON')) {
    const partner = [...c.nap][0];
    const tg = targets[0];
    if (cfg.baseAttack >= tg.def + (c.tiesGo ? 0 : 1)) return { act: 'claim', tile: tg.t, ...extras };
    mem.jc = { tile: tg.t, round: o.round };
    return { act: 'harvest', ...extras, signal: { type: 'pact', king: partner, pact: 'JOINT_CLAIM', tile: tg.t, claimant: c.me } };
  }
  const solo = attacks(o, c, W.expand).filter((x) => !c.allies.has(x.q) && x.score >= 3 && (mem.hit[x.q] >= o.round - 4 || c.era === 3))[0];
  if (solo && !grainShort(o, c)) return { act: 'claim', tile: solo.t, mercs: solo.useMercs, ...extras };
  return { act: 'harvest', ...extras };
}

function expandMove(o, c, extras) {
  if (grainShort(o, c)) return { act: 'harvest', ...extras };
  if (c.my.grain >= c.cfg.claimCostNeutral) { const t = bestNeutral(o, c, W.expand); if (t !== null) return { act: 'claim', tile: t, ...extras }; }
  return { act: 'harvest', ...extras };
}

const diplomat = (o, mem, rng) => diplomatCore(o, mem, rng);
const betrayer = (o, mem, rng) => diplomatCore(o, mem, rng, { betrayFrom: o.config.eraStarts[2] });

function throneRusher(o, mem, rng) {
  learn(o, mem, rng);
  const c = ctx(o, mem);
  const { extras, act } = reflexes(o, c, { acceptPacts: true });
  const T = c.b.throne;
  const gt = guardThrone(o, c); if (gt) return { ...gt, ...extras };
  if (act) return { ...act, ...extras };
  const lm = lordMove(o, c); if (lm) return { ...extras, ...lm, accept: [...(extras.accept ?? []), ...(lm.accept ?? [])] };
  const tm = throneMove(o, c, { eager: true }); if (tm) return { ...tm, ...extras };
  // Take a rival's Throne-adjacent Royal Mine to stop it reaching the Throne.
  if (c.era >= 2 && o.owner[T] === c.me) {
    const rm = attacks(o, c, W.throne, { avoidAllies: false }).find((x) => c.b.royal[x.t]);
    if (rm && !grainShort(o, c)) return { act: 'claim', tile: rm.t, mercs: rm.useMercs, ...extras };
  }
  if (grainShort(o, c)) return { act: 'harvest', ...extras };
  const cm = courtMove(o, c, 5); if (cm) return { ...cm, ...extras };
  const th = threats(o, c, W.throne).filter((x) => c.b.royal[x.t] || x.v >= 3);
  if (th.length && c.fortPay >= c.cfg.fortifyCost) return { act: 'fortify', tile: th[0].t, ...extras };
  if (c.my.grain >= c.cfg.claimCostNeutral) {
    const t = bestNeutral(o, c, W.throne);
    if (t !== null) return { act: 'claim', tile: t, ...extras };
  }
  const atk = attacks(o, c, W.throne).filter((x) => c.b.royal[x.t] || x.score >= 4)[0];
  if (atk) return { act: 'claim', tile: atk.t, mercs: atk.useMercs, ...extras };
  return { act: 'harvest', ...extras };
}

function random(o, mem, rng) {
  const c = ctx(o, mem);
  const any = (a) => a[rng.int(a.length)];
  const others = c.kings;
  switch (rng.int(8)) {
    case 0: return c.frontier.length ? { act: 'claim', tile: any(c.frontier) } : { act: 'wait' };
    case 1: return { act: 'fortify', tile: any(c.mine) };
    case 2: return { act: 'support', king: any(others), tile: rng.int(c.owner.length) };
    case 3: return { act: 'harvest' };
    case 4: return { act: 'raid', king: any(others) };
    case 5: return { act: 'court', tile: any(c.frontier.length ? c.frontier : [0]), bid: 3 };
    case 6: return { act: 'scheme', kind: any(['sabotage', 'incite', 'waylay']), tile: any(c.frontier.length ? c.frontier : [0]), king: any(others) };
    default: return { act: 'wait', signal: rng.int(4) === 0 ? { type: 'pact', king: any(others), pact: any(o.config.pactTypes) } : undefined, accept: o.offersToMe.map((x) => x.id).filter(() => rng.int(2) === 0) };
  }
}

export const BOTS_V1 = { expander, turtle, raider, diplomat, betrayer, throneRusher, random };
void neighbours;

/**
 * A house bot for a mode that allows only some actions (config.allowedActs): when the bot picks an action the mode
 * does not have, it plays what the Expander would, and Harvest if that is not allowed either. Same inputs, still pure.
 * @param {string} name @param {any} cfg
 */
export function botForMode(name, cfg) {
  const base = BOTS_V1[name];
  if (!cfg.allowedActs) return base;
  const ok = (a) => a && cfg.allowedActs.includes(a.act);
  return (obs, mem, rng) => {
    const a = base(obs, mem, rng);
    if (ok(a)) return a;
    const b = BOTS_V1.expander(obs, (mem.__exp ??= {}), rng);
    return ok(b) ? b : { act: 'harvest' };
  };
}
