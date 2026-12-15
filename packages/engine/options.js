// @ts-check
// P1.10 options generator: every legal action for one king this round, each with an id, its cost, the contest
// arithmetic as one sentence and a breaks_pact flag. Legality is checked by the engine's own normalize(), so an
// option can never disagree with what the engine accepts. Pure: no clock, no randomness, no IO.
import { fortifyInGrain,
  K, LORD, board, label, eraOf, normalize, legalClaim, canRaid, defenceTerrain, lordTileDefence, lordAttackNow,
  inNap, partners,
} from './engine_v1.js';
import { NAMES } from './names.js';

/**
 * @typedef {{ id: string, type: string, action: any, text: string, cost: { grain: number, gold: number|null },
 *   breaksPact: boolean, tile?: string, king?: string, attack?: number, defence?: number, outcome?: string, threatened?: boolean }} Option
 */

/**
 * @param {any} s engine state at phase 'choose'
 * @param {number} me
 * @param {{ names?: string[] }} [opts]
 * @returns {Option[]}
 */
export function optionsFor(s, me, opts = {}) {
  if (s.over || s.phase !== 'choose') return [];
  const cfg = s.config, b = board(cfg), r = s.round, P = s.players, names = opts.names ?? NAMES;
  const who = (i) => (i === LORD ? 'the lord' : i >= 0 && i < 4 ? names[i] : 'nobody');
  const noGold = !!cfg.wave1NoGold;
  const ties = eraOf(r, cfg) >= cfg.attackerWinsTiesFromEra || s.cometUntil >= r;
  const lordTarget = s.lord?.active && s.lord.target >= 0 ? s.lord.target : -1;
  const out = [];
  const add = (type, raw, text, cost, extra = {}) => {
    const { error } = normalize(raw, me, s);
    if (error) return;
    const c = { grain: cost.grain ?? 0, gold: noGold ? null : cost.gold ?? 0 };
    const price = c.grain || c.gold ? [c.grain ? `${c.grain} Grain` : '', c.gold ? `${c.gold} Gold` : ''].filter(Boolean).join(' ') : 'free';
    const breaks = !!extra.breaksPact;
    out.push({ id: '', type, action: raw, text: `${text} | ${price}${breaks ? ' | BREAKS PACT' : ''}`, cost: c, breaksPact: breaks, ...extra });
  };
  /** Defence of tile t against a king, before any supporters (the same sum step §7 makes). */
  const defence = (t) => {
    const o = s.owner[t];
    if (o === LORD) return lordTileDefence(s, t);
    if (o < 0) return 0;
    return defenceTerrain(cfg, s.kind[t]) + (s.fortUntil[t] >= r ? cfg.fortifyBonus : 0);
  };
  const verdict = (a, d, o) => (a > d || (o >= 0 && a === d && ties) ? 'takes it' : `fails unless ${d - a + (o >= 0 && ties ? 0 : 1)} more support`);
  const lordNote = (t) => (t === lordTarget ? `; the lord also attacks it at ${lordAttackNow(s)} (a tie stops both)` : '');
  const hostile = (victim, t) => victim >= 0 && victim < LORD && victim !== me && t !== b.throne && partners(s, me, victim);

  // Claims, with and without the Mercenary token.
  for (let t = 0; t < s.owner.length; t++) {
    if (legalClaim(s, me, t)) continue;
    const o = s.owner[t], d = defence(t);
    const cost = o === LORD ? cfg.lordClaimCost : o >= 0 ? cfg.claimCostEnemy : cfg.claimCostNeutral;
    const what = `CLAIM ${label(t)}${t === b.throne ? ' Throne' : ''}${o >= 0 ? ` from ${who(o)}` : ''}`;
    const mk = (mercs) => {
      const a = cfg.baseAttack + (mercs ? cfg.mercBonus : 0);
      const v = verdict(a, d, o);
      add('claim', mercs ? { act: 'claim', tile: t, mercs: true } : { act: 'claim', tile: t },
        `${what}${mercs ? ' with Mercenaries' : ''}: ${mercs ? `${cfg.baseAttack} + ${cfg.mercBonus} = ` : ''}${a} vs ${d}, ${v}${lordNote(t)}`,
        { grain: cost }, { tile: label(t), attack: a, defence: d, outcome: v, breaksPact: hostile(o, t) });
    };
    mk(false);
    if (P[me].mercUntil >= r) mk(true);
  }

  // Support: for another king on a tile where it counts (I touched it at round start, or he is my NAP partner):
  // his claim on a tile he can legally claim, or the defence of his own tile.
  for (let k = 0; k < 4; k++) {
    if (k === me) continue;
    for (let t = 0; t < s.owner.length; t++) {
      if (!(b.nb[t].some((x) => s.owner[x] === me) || inNap(s, me, k))) continue;
      const o = s.owner[t];
      if (o === me) continue; // never against your own tile
      if (o === k) {
        if (s.kind[t] === K.castle && t !== lordTarget) continue; // castles cannot be claimed; keep the list short
        const d = defence(t);
        add('support', { act: 'support', king: k, tile: t }, `SUPPORT ${who(k)} on ${label(t)} (defence): ${d} + you 1 = ${d + 1}${t === lordTarget ? ` vs the lord ${lordAttackNow(s)}` : ''}`,
          {}, { tile: label(t), king: who(k), defence: d + 1 });
      } else if (!legalClaim(s, k, t)) {
        const a = cfg.baseAttack + 1, d = defence(t), v = verdict(a, d, o);
        add('support', { act: 'support', king: k, tile: t },
          `SUPPORT ${who(k)} on ${label(t)}${o >= 0 ? ` vs ${who(o)}` : ''}: if ${who(k)} claims, ${cfg.baseAttack} + you 1 = ${a} vs ${d}, ${v}`,
          {}, { tile: label(t), king: who(k), attack: a, defence: d, outcome: v, breaksPact: hostile(o, t) });
      }
    }
  }

  // Fortify each own tile.
  for (let t = 0; t < s.owner.length; t++) {
    if (s.owner[t] !== me) continue;
    const d = defence(t), up = s.fortUntil[t] >= r ? d : d + cfg.fortifyBonus;
    const threat = t === lordTarget || b.nb[t].some((x) => s.owner[x] >= 0 && s.owner[x] !== me);
    add('fortify', { act: 'fortify', tile: t }, `FORTIFY ${label(t)}: defence ${d} to ${up} this round and next, on guard${t === lordTarget ? ' (the lord attacks it)' : ''}`,
      fortifyInGrain(cfg) ? { grain: cfg.fortifyCost } : { gold: cfg.fortifyCost }, { tile: label(t), defence: up, threatened: threat });
  }

  // Raids.
  for (let k = 0; k < 4; k++) {
    if (k === me || canRaid(s, me, k)) continue;
    const take = noGold ? `up to ${cfg.raidGrainNoGold} Grain` : `up to ${cfg.raidGrain} Grain and ${cfg.raidGold} Gold`;
    add('raid', { act: 'raid', king: k }, `RAID ${who(k)}: ${take}, nothing if on guard`, {}, { king: who(k), breaksPact: partners(s, me, k) });
  }

  // Later waves: court and schemes.
  if (cfg.courtEnabled) for (let t = 0; t < s.owner.length; t++) {
    if (s.kind[t] !== K.village || s.owner[t] !== -1 || !b.nb[t].some((x) => s.owner[x] === me)) continue;
    for (let bid = cfg.courtMinBid; bid <= Math.min(cfg.courtMaxBid, P[me].gold); bid++) {
      add('court', { act: 'court', tile: t, bid }, `COURT ${label(t)} with a sealed bid of ${bid}: highest single bid wins and pays`, { gold: bid }, { tile: label(t) });
    }
  }
  if (cfg.schemesEnabled) {
    for (let t = 0; t < s.owner.length; t++) {
      const o = s.owner[t];
      if (!(o >= 0 && o < LORD && o !== me)) continue;
      const wp = partners(s, me, o);
      add('scheme', { act: 'scheme', kind: 'sabotage', tile: t }, `SABOTAGE ${label(t)} (${who(o)}): strips fortification, defence -1 this round`, { gold: cfg.sabotageCost }, { tile: label(t), breaksPact: wp && t !== b.throne });
      if (s.kind[t] === K.village) add('scheme', { act: 'scheme', kind: 'incite', tile: t }, `INCITE ${label(t)} (${who(o)}): turns neutral unless fortified`, { gold: cfg.inciteCost }, { tile: label(t), breaksPact: wp });
    }
    for (let k = 0; k < 4; k++) if (k !== me) add('scheme', { act: 'scheme', kind: 'waylay', king: k }, `WAYLAY ${who(k)}: their next action becomes a wait unless on guard`, { gold: cfg.waylayCost }, { king: who(k), breaksPact: partners(s, me, k) });
  }

  add('harvest', { act: 'harvest' }, 'HARVEST: your linked land pays twice this round', {});
  add('wait', { act: 'wait' }, 'WAIT', {});
  out.forEach((o, i) => { o.id = `a${i + 1}`; });
  return out;
}

/** The lines the text view shows: claims that take a tile first, then the rest, with a count of what is left out. */
export function optionLines(options, { claims = 8, supports = 6, fortify = 6 } = {}) {
  const cap = { claim: claims, support: supports, fortify, court: 3 };
  const seen = {}, lines = [], left = {};
  const order = [...options].sort((x, y) => rankOf(x) - rankOf(y));
  for (const o of order) {
    seen[o.type] = (seen[o.type] ?? 0) + 1;
    if (cap[o.type] != null && seen[o.type] > cap[o.type]) { left[o.type] = (left[o.type] ?? 0) + 1; continue; }
    lines.push(o);
  }
  lines.sort((x, y) => Number(x.id.slice(1)) - Number(y.id.slice(1)));
  const omitted = Object.entries(left).map(([t, n]) => `${n} more ${t} options`);
  return { lines, omitted: omitted.length ? `(${omitted.join(', ')} omitted: send any legal action by tile and king, or its id)` : '' };
}
const rankOf = (o) => (o.outcome === 'takes it' || o.threatened ? 0 : 1) * 1000 + Number(o.id.slice(1));
