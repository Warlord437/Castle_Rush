// @ts-check
// One state, three views (AGENTS.md rule 2, AGENT_SPEC "Observation schema"): buildView() reads the engine state
// once, and toJSON(), toText() and toScreen() only reformat that one view, so the human screen, the agent JSON and
// the agent text cannot disagree. Pure: no clock, no randomness, no IO. Kings are named by display name, never seat code.
import {
  LORD, board, label, eraOf, observe, income, upkeepDue, lordTileCount, visibleEvents, lordScarcity,
} from './engine_v1.js';
import { NAMES } from './names.js';
import { optionsFor, optionLines } from './options.js';

export { NAMES };
const TERRAIN = ['plain', 'castle', 'farm', 'mine', 'village', 'forest', 'bridge', 'throne', 'river'];
const STANCE = { '-1': 'Hostile', 0: 'Neutral', 1: 'Ally' };
const PACT = { TRUCE: 'truce', NON_AGGRESSION: 'non-aggression', JOINT_CLAIM: 'joint claim', WEDDING: 'royal wedding' };
const CARD = {
  goldStrike: 'Gold Strike', bumper: 'Bumper Harvest', mercenaries: 'Wandering Mercenaries', wedding: 'Royal Wedding',
  revolt: 'Peasant Revolt', fire: 'Granary Fire', bandits: 'Bandit Raid', blight: 'Blight', drought: 'Drought', flood: 'Flood',
  plague: 'Plague', festival: 'Harvest Festival', refugees: 'Refugees', comet: 'Comet Omen', nobles: 'Jealous Nobles',
  coup: 'Palace Coup', incursion: 'Foreign Incursion', nudge: 'Nudge',
};

/**
 * @typedef {{ round: number, revealed?: any[], events: any[] }} LogRound  one resolved round as the server keeps it
 * @typedef {{ match?: string, names?: string[], deadlineAt?: string|null, deadlineMs?: number|null, rulesHash?: string,
 *   notes?: string, revealed?: any[], log?: LogRound[], signals?: {king: number, kind: string, text: string}[],
 *   options?: any[] }} ViewContext
 */

/**
 * The single view model for king `me`. `ctx.revealed` is the effective actions of the last resolved round (what
 * step() returned), `ctx.log` the earlier rounds for per-king history; both come from the server's own record.
 * @param {any} s engine state (normally at phase 'choose')
 * @param {number} me
 * @param {ViewContext} [ctx]
 */
export function buildView(s, me, ctx = {}) {
  const cfg = s.config, b = board(cfg), o = observe(s, me), r = s.round, era = eraOf(r, cfg);
  const names = ctx.names ?? NAMES;
  const who = (i) => (i === LORD ? 'the lord' : i >= 0 && i < 4 ? names[i] : 'nobody');
  const noGold = !!cfg.wave1NoGold;
  const eraEnds = era === 1 ? cfg.eraStarts[1] - 1 : era === 2 ? cfg.eraStarts[2] - 1 : cfg.rounds;
  const scarce = lordScarcity(s);
  const partnersOf = (i) => s.pacts.filter((q) => q.type !== 'JOINT_CLAIM' && (q.a === i || q.b === i)).map((q) => (q.a === i ? q.b : q.a));
  const pacts = s.pacts.filter((q) => q.type !== 'JOINT_CLAIM')
    .map((q) => ({ type: PACT[q.type], kings: [who(q.a), who(q.b)], until: q.end, leaving: !!q.exiting }));

  const me_ = o.players[me];
  const inc = income(s, me, false, scarce), harv = income(s, me, true, scarce);
  const you = {
    name: who(me), castle: label(b.castles[me]), grain: me_.grain, gold: noGold ? null : me_.gold, prestige: me_.prestige,
    caps: { grain: scarce ? cfg.lordCapGrain : cfg.capGrain, gold: noGold ? null : scarce ? cfg.lordCapGold : cfg.capGold },
    income: { grain: inc.grain, gold: noGold ? null : inc.gold }, harvest: { grain: harv.grain, gold: noGold ? null : harv.gold },
    upkeep: upkeepDue(s, me, scarce), mercenaries: me_.merc, waylaid: !!me_.waylaidNext,
    revolt: o.revolt != null && o.revolt >= 0 ? label(o.revolt) : null, bandits: o.bandits, wedding: o.weddingMine,
    notes: ctx.notes ?? '',
  };

  const kings = o.players.map((p, i) => ({
    name: who(i), letter: who(i)[0], you: i === me, prestige: p.prestige, grain: p.grain, gold: noGold ? null : p.gold,
    tiles: p.tiles, villages: p.villages, throneRounds: p.throneRounds,
    record: { oaths: p.oaths, reneged: p.reneged, exposed: p.exposed },
    stanceToYou: i === me ? null : STANCE[s.players[i].stance[me]], yoursToThem: i === me ? null : STANCE[s.players[me].stance[i]],
    pacts: partnersOf(i).map(who),
  }));

  const flooded = o.flood ? b.bridges.map((t) => label(t)) : [];
  const tiles = [];
  for (let t = 0; t < s.owner.length; t++) {
    const ow = s.owner[t];
    tiles.push({
      tile: label(t), terrain: TERRAIN[s.kind[t]], owner: ow < 0 ? null : who(ow),
      fortifiedTo: s.fortUntil[t] >= r ? s.fortUntil[t] : null, cutOff: !!s.iso[t] && ow >= 0 && ow < LORD,
    });
  }
  const bounties = o.bounties.filter((q) => !(noGold && q.type === 'gold'))
    .map((q) => ({ tile: label(q.tile), type: q.type, amount: q.amount, until: q.until }));

  const lord = o.lord ? {
    kind: o.lord.kind, land: tiles.filter((x) => x.owner === 'the lord').map((x) => x.tile), tiles: lordTileCount(s),
    attack: o.lord.attack, tileDefence: o.lord.tileDefence, throneDefence: o.lord.throneDefence,
    target: o.lord.target >= 0 ? label(o.lord.target) : null, targetOwner: o.lord.target >= 0 ? who(s.owner[o.lord.target]) : null,
    leavesAfter: o.lord.kind === 'incursion' ? o.lord.until : null, bridge: s.lord?.bridge != null && s.lord.bridge >= 0 ? label(s.lord.bridge) : null,
    halvesIncome: o.lord.scarcity,
  } : null;

  const cards = s.roundEvents.filter((e) => e.type === 'trouble').map((e) => ({
    card: CARD[e.card] ?? e.card, hits: e.target >= 0 ? who(e.target) : 'everyone', tile: e.tile != null && e.tile >= 0 ? label(e.tile) : null,
  }));

  const offerOut = (q) => {
    const t = q.tile ?? -1, victim = t >= 0 ? s.owner[t] : -1;
    const breaks = q.type === 'JOINT_CLAIM' && victim >= 0 && victim < LORD && victim !== q.to && victim !== q.from && t !== b.throne
      && partnersOf(q.to).includes(victim);
    return { id: `o${q.id}`, from: who(q.from), to: who(q.to), type: PACT[q.type] ?? q.type, tile: t >= 0 ? label(t) : null,
      claimant: q.type === 'JOINT_CLAIM' ? who(q.claimant) : null, breaksPact: breaks };
  };

  const lastRound = feed(s.lastEvents, ctx.revealed, me, who);
  const history = {};
  for (let i = 0; i < 4; i++) if (i !== me) history[who(i)] = historyWith(ctx.log ?? [], me, i, r, who);

  return {
    match: ctx.match ?? null, status: s.over ? 'over' : 'open', round: r, rounds: cfg.rounds, era, eraEnds, roundsLeft: Math.max(0, cfg.rounds - r), chaos: !!s.chaos,
    deadlineAt: ctx.deadlineAt ?? null, deadlineMs: ctx.deadlineMs ?? null, rulesHash: ctx.rulesHash ?? null, noGold,
    you, kings,
    board: { size: b.n, tiles, bounties, flooded },
    throne: {
      tile: label(b.throne), holder: s.owner[b.throne] < 0 ? null : who(s.owner[b.throne]),
      fortifiedTo: s.fortUntil[b.throne] >= r ? s.fortUntil[b.throne] : null, crownCount: o.crownCount,
      crownHolder: o.crownHolder >= 0 ? who(o.crownHolder) : null, countFrom: cfg.eraStarts[2], toWin: cfg.coronationRounds,
      initiative: o.initiative != null && o.initiative >= 0 ? who(o.initiative) : null,
      sealed: !!cfg.throneSealedEra1 && era === 1,
    },
    peace: o.peace ? { fights: o.peace.fights, by: o.peace.landsAt - 1, invaded: o.peace.invaded } : null,
    lord, cards, comet: o.comet, festival: o.festival, pacts,
    signals: (ctx.signals ?? []).map((g) => ({ king: who(g.king), kind: g.kind, text: g.text })),
    offersToYou: o.offersToMe.map(offerOut),
    yourOffers: s.offers.filter((q) => q.from === me && q.round === r - 1).map(offerOut),
    lastRound, history,
    options: ctx.options ?? optionsFor(s, me, { names }).map(({ action, ...o }) => ({ ...o, action })),
  };
}

/** How a match was won, in plain words (the engine's tie-break level names). */
const WIN_BY = {
  vp: 'on Prestige', throne: 'on the tie-break: more rounds on the Throne', tiles: 'on the tie-break: more land',
  resources: 'on the tie-break: more Grain and Gold', coin: 'on the tie-break: a draw by lot', initiative: 'on the tie-break token',
  chaos: 'after the chaos round', coronation: 'by coronation',
};

/** The same sentences the human feed shows, for the last resolved round. */
function feed(events, revealed, me, who) {
  const ev = visibleEvents(events ?? [], me);
  const out = [];
  const supportersOf = (king, tile) => (revealed ?? []).map((a, j) => (a?.act === 'support' && a.king === king && a.tile === tile ? who(j) : null)).filter(Boolean);
  const sup = (king, tile) => { const x = supportersOf(king, tile); return x.length ? ` (${x.join(', ')} supported)` : ''; };
  const told = new Set();
  for (const e of ev) {
    const a = e.actor != null ? who(e.actor) : 'someone';
    switch (e.type) {
      case 'claim': out.push(`${a} took ${label(e.tile)}${e.target >= 0 ? ` from ${who(e.target)}` : ''}: ${e.attack} vs ${e.defence}${sup(e.actor, e.tile)}`); told.add(e.actor); break;
      case 'claim_failed': out.push(`${a} claimed ${label(e.tile)}${e.target >= 0 ? ` from ${who(e.target)}` : ''}: ${e.attack} vs ${e.defence}, the attack failed${sup(e.actor, e.tile)}`); told.add(e.actor); break;
      case 'standoff': out.push(`${a} claimed ${label(e.tile)}: ${e.attack}, tied with a rival, nobody took it`); told.add(e.actor); break;
      case 'initiative_tiebreak': out.push(`Tie on ${label(e.tile)}: ${a} won the tie-break, because the tie-break token sat closest to ${a} (it was with ${who(e.holder)})`); break;
      case 'fortify': out.push(`${a} fortified ${label(e.tile)}`); told.add(e.actor); break;
      case 'raid': out.push(`${a} raided ${who(e.target)}: took ${e.grain} Grain${e.gold ? ` and ${e.gold} Gold` : ''}`); told.add(e.actor); break;
      case 'raid_failed': out.push(`${a} raided ${who(e.target)}: failed (${e.reason})`); told.add(e.actor); break;
      case 'pact': out.push(`${a} and ${who(e.target)} made a ${PACT[e.pact] ?? 'pact'}`); break;
      case 'pact_broken': out.push(`${a} broke the pact with ${who(e.target)} (${e.via})`); break;
      case 'pact_exit': out.push(`${a} turned hostile to ${who(e.target)}: their pact ends next round`); break;
      case 'reneged': out.push(`${a} reneged on a joint claim`); break;
      case 'lord_tile_taken': out.push(`${a} won ${label(e.tile)} back from the lord${e.paid ? '' : ' (no credit)'}`); break;
      case 'lord_lands': out.push(`The foreign lord landed (${e.kind}) on ${e.tiles.map((t) => label(t)).join(' ')}`); break;
      case 'lord_expelled': out.push('The foreign lord was driven out'); break;
      case 'lord_withdraws': out.push(`The foreign lord withdrew (${e.why})`); break;
      case 'desertion': out.push(`${a} could not pay upkeep and lost ${label(e.tile)}`); break;
      case 'isolated_lost': out.push(`${a} lost ${label(e.tile)}, cut off too long`); break;
      case 'revolt': out.push(`Revolt: ${who(e.target)} lost ${label(e.tile)}`); break;
      case 'coronation': out.push(`${a} was crowned`); break;
      case 'scheme': out.push(`${e.actor == null ? 'A hidden hand' : a} ${e.success ? 'succeeded with' : 'failed at'} ${e.kind} against ${who(e.victim)}`); break;
      case 'waylaid_skip': out.push('You were waylaid and lost your action'); break;
      case 'fizzled': out.push(`Your move was invalid (${e.reason}) and became a wait`); break;
      case 'chaos_round_next': out.push(`Tied: ${e.tied.map(who).join(', ')} play a chaos round`); break;
      case 'match_end': out.push(`${a} wins ${WIN_BY[e.level] ?? `on the tie-break (${e.level})`}`); break;
      case 'lord_wins': out.push(`The foreign lord wins (${e.how})`); break;
      default: break;
    }
  }
  // Revealed actions not told by an event: support, harvest, wait. A hidden scheme reads as a wait.
  (revealed ?? []).forEach((a, j) => {
    if (told.has(j)) return;
    if (a?.act === 'support') out.push(`${who(j)} supported ${who(a.king)} on ${label(a.tile)}`);
    else if (a?.act === 'harvest') out.push(`${who(j)} harvested`);
    else if (a?.act === 'court') out.push(`${who(j)} courted ${label(a.tile)}`);
    else if (a?.act === 'wait' || a?.act === 'scheme') out.push(`${who(j)} waited`);
  });
  return out;
}

/** What king `k` did to `me` and `me` to `k`, last 6 rounds, from the server's round log. */
function historyWith(log, me, k, r, who) {
  const out = [];
  for (const rec of log) {
    if (rec.round < r - 6 || rec.round >= r) continue;
    for (const e of visibleEvents(rec.events, me)) {
      const pair = (x, y) => (e.actor === x && (e.target === y || e.victim === y));
      if (!(pair(me, k) || pair(k, me))) continue;
      const a = who(e.actor), t = who(e.target ?? e.victim);
      if (e.type === 'claim') out.push({ round: rec.round, text: `${a} took ${label(e.tile)} from ${t}` });
      else if (e.type === 'claim_failed') out.push({ round: rec.round, text: `${a} claimed ${label(e.tile)} from ${t}, held` });
      else if (e.type === 'raid') out.push({ round: rec.round, text: `${a} raided ${t}` });
      else if (e.type === 'raid_failed') out.push({ round: rec.round, text: `${a} raided ${t}, failed` });
      else if (e.type === 'pact_broken') out.push({ round: rec.round, text: `${a} broke the pact with ${t}` });
      else if (e.type === 'pact_exit') out.push({ round: rec.round, text: `${a} turned hostile to ${t}` });
    }
    for (const e of rec.events) if (e.type === 'pact' && [e.actor, e.target].includes(me) && [e.actor, e.target].includes(k)) out.push({ round: rec.round, text: `pact: ${PACT[e.pact] ?? e.pact}` });
    (rec.revealed ?? []).forEach((a, j) => {
      if (a?.act === 'support' && ((j === k && a.king === me) || (j === me && a.king === k))) out.push({ round: rec.round, text: `${who(j)} supported ${who(a.king)} on ${label(a.tile)}` });
    });
  }
  return out;
}

// ---------- the three formats ----------

const snake = (x) => (Array.isArray(x) ? x.map(snake) : x && typeof x === 'object'
  ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), k === 'history' ? Object.fromEntries(Object.entries(v).map(([n, h]) => [n, snake(h)])) : snake(v)]))
  : x);

/** Agent JSON: the view with snake_case keys (AGENT_SPEC field names). */
export function toJSON(view) {
  const { lastRound, offersToYou, yourOffers, options, ...rest } = view;
  // The engine form of each option (tile and king indexes) stays server-side: agents answer with the id or spell it out.
  return snake({ ...rest, options: options.map(({ action, ...o }) => o), offersToYou, yourOffers, lastRound });
}

const pad = (v, n) => String(v ?? '-').padStart(n);
const padR = (v, n) => String(v ?? '-').padEnd(n);

/** Agent text: what house agents put in their prompt. */
export function toText(view) {
  const v = view, L = [];
  const gold = !v.noGold;
  L.push(`R${v.round}/${v.rounds} ERA${v.era}${v.chaos ? ' CHAOS' : ''} | You=${v.you.name} (castle ${v.you.castle}) | era ends R${v.eraEnds}${v.deadlineMs != null ? ` | deadline ${Math.round(v.deadlineMs / 1000)}s` : ''}${v.rulesHash ? ` | rules ${v.rulesHash}` : ''}`);
  for (const c of v.cards) L.push(`EVENT ${c.card}${c.hits !== 'everyone' ? ` hits ${c.hits}` : ''}${c.tile ? ` (${c.tile})` : ''}`);
  if (v.lord) {
    L.push(`LORD ${v.lord.kind} holds ${v.lord.land.join(' ')}${v.lord.target ? ` | attacks ${v.lord.target} (${v.lord.targetOwner}) at ${v.lord.attack}` : ''} | his tiles def ${v.lord.tileDefence}, Throne ${v.lord.throneDefence}, free to claim, no pact break${v.lord.leavesAfter ? ` | leaves after R${v.lord.leavesAfter}${v.lord.bridge ? ` or when ${v.lord.bridge} is retaken` : ''}` : ''}${v.lord.halvesIncome ? ' | land income halved' : ''}`);
  }
  if (v.peace) L.push(`PEACE ${v.peace.fights} fights${v.peace.invaded ? ' | invaded' : v.round <= v.peace.by ? ` | no fight by R${v.peace.by} brings the invasion` : ''}`);
  L.push(`KING    Prest Grain${gold ? ' Gold' : ''} Tiles Record(oath/reneg/scheme) ToYou   Yours`);
  for (const k of v.kings) L.push(`${padR(k.name, 7)} ${pad(k.prestige, 5)} ${pad(k.grain, 5)}${gold ? ` ${pad(k.gold, 4)}` : ''} ${pad(k.tiles, 5)} ${padR(`${k.record.oaths}/${k.record.reneged}/${k.record.exposed}`, 25)} ${padR(k.stanceToYou, 7)} ${k.yoursToThem ?? '-'}`);
  L.push('OWNERS rows 1-9, cols A-I (' + v.kings.map((k) => `${k.letter} ${k.name}`).join(', ') + ', L lord, . none, ~ river)');
  const n = v.board.size;
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) { const t = v.board.tiles[y * n + x]; row += t.terrain === 'river' ? '~' : t.owner == null ? '.' : t.owner === 'the lord' ? 'L' : t.owner[0]; }
    L.push(row);
  }
  const th = v.throne;
  L.push(`THRONE ${th.tile} ${th.holder ?? 'empty'}${th.fortifiedTo ? `, fortified to R${th.fortifiedTo}` : ''}${th.sealed ? ' | sealed in era 1' : ''} | crown count ${th.crownCount}${th.crownHolder ? ` (${th.crownHolder})` : ''} from R${th.countFrom}, ${th.toWin} wins${th.initiative ? ` | initiative ${th.initiative}` : ''}`);
  const forts = v.board.tiles.filter((t) => t.fortifiedTo && t.tile !== th.tile).map((t) => `${t.tile}>R${t.fortifiedTo}`);
  if (forts.length) L.push(`FORTIFIED ${forts.join(' ')}`);
  const cut = v.board.tiles.filter((t) => t.cutOff).map((t) => t.tile);
  if (cut.length) L.push(`CUT OFF ${cut.join(' ')}`);
  if (v.board.bounties.length) L.push(`BOUNTY ${v.board.bounties.map((q) => `+${q.amount} ${q.type === 'gold' ? 'Gold' : 'Grain'} on ${q.tile} to R${q.until}`).join(' | ')}`);
  if (v.board.flooded.length) L.push(`FLOODED ${v.board.flooded.join(' ')}`);
  if (v.comet) L.push('COMET attackers win ties');
  if (v.pacts.length) L.push(`PACTS ${v.pacts.map((q) => `${q.kings.join('-')} ${q.type} to R${q.until}${q.leaving ? ' (ending)' : ''}`).join(' | ')}`);
  for (const q of v.offersToYou) L.push(`OFFER ${q.id} ${q.from} offers you ${q.type}${q.tile ? ` on ${q.tile}` : ''}${q.claimant && q.type === 'joint claim' ? ` (${q.claimant} claims)` : ''}${q.breaksPact ? ' | BREAKS PACT' : ''} (answer: accept or decline)`);
  for (const g of v.signals) L.push(`${g.kind.toUpperCase()} ${g.king} ${g.text}`);
  if (v.lastRound.length) L.push(`LAST ${v.lastRound.join(' | ')}`);
  for (const [name, h] of Object.entries(v.history)) if (h.length) L.push(`WITH ${name} ${h.map((x) => `R${x.round} ${x.text}`).join('; ')}`);
  const y = v.you;
  L.push(`YOU income +${y.income.grain} Grain${gold ? ` +${y.income.gold} Gold` : ''} (harvest +${y.harvest.grain}${gold ? `/+${y.harvest.gold}` : ''}) | upkeep ${y.upkeep} | caps ${y.caps.grain}${gold ? `/${y.caps.gold}` : ''}${y.mercenaries ? ' | mercenary token' : ''}${y.revolt ? ` | REVOLT: fortify ${y.revolt} or lose it` : ''}${y.bandits && gold ? ' | BANDITS: fortify to keep your Gold' : ''}${y.notes ? ` | your notes: "${y.notes}"` : ''}`);
  if (v.options.length) {
    const { lines, omitted } = optionLines(v.options);
    L.push('OPTIONS');
    for (const op of lines) L.push(` ${op.id} ${op.text}`);
    if (omitted) L.push(` ${omitted}`);
  } else if (v.status === 'over') L.push('OVER the match has ended: fetch the result for the ranks');
  return L.join('\n');
}

/** Screen model for the web client: the same view, laid out as the board grid, side panels and feed. */
export function toScreen(view) {
  const v = view, n = v.board.size;
  const rows = [];
  for (let y = 0; y < n; y++) rows.push(v.board.tiles.slice(y * n, y * n + n).map((t) => ({
    ...t, throne: t.tile === v.throne.tile, target: !!v.lord && v.lord.target === t.tile,
    bounty: v.board.bounties.find((q) => q.tile === t.tile) ?? null, flooded: v.board.flooded.includes(t.tile),
  })));
  return {
    header: { round: v.round, rounds: v.rounds, era: v.era, eraEnds: v.eraEnds, chaos: v.chaos, deadlineMs: v.deadlineMs, deadlineAt: v.deadlineAt },
    you: v.you, kings: v.kings, rows, throne: v.throne, lord: v.lord, peace: v.peace, cards: v.cards, comet: v.comet,
    pacts: v.pacts, offers: v.offersToYou, yourOffers: v.yourOffers, signals: v.signals, feed: v.lastRound, history: v.history,
    options: v.options, showGold: !v.noGold,
  };
}

