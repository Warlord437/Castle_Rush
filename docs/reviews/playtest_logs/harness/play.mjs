// File-based turn loop: seat 0 is the human/LLM player, seats 1-3 are bots.
// Usage:
//   node play.mjs <dir> new <seed> <bot1> <bot2> <bot3>
//   node play.mjs <dir> show            # plain-text observation for seat 0 (K1)
//   node play.mjs <dir> act '<json>'    # submit action+signal for this round, advance one round, show next
//   node play.mjs <dir> final           # after the match: final standings (public info only)
// State is replayed deterministically from the seed and the list of seat-0 actions (game.json).
import fs from 'node:fs';
import path from 'node:path';
import { Rng } from '/home/claude/frontier/src/engine/rng.js';
import { createMatch, beginRound, step, observe, label, tileOf, legalClaim, canRaid, LORD, eraOf, board, rankOrder } from '/home/claude/frontier/sim-kingdom/engine_v1.js';
import { BOTS_V1 } from '/home/claude/frontier/sim-kingdom/bots_v1.js';
import { CONFIGS_LORD } from '/home/claude/frontier/sim-kingdom/config_v1.js';

const CONFIG = { ...CONFIGS_LORD['wave1-lord'], incursionSeek: true, incursionLeavesWithBridge: true, troubleMode: 'random' };
const [dir, cmd, ...rest] = process.argv.slice(2);
const gfile = path.join(dir, 'game.json');
const KN = (i) => (i === LORD ? 'Lord' : i == null ? '?' : i < 0 ? 'neutral' : `K${i + 1}`);
const TL = (t) => (t == null || t < 0 ? '-' : label(t, 9));
const ERA = ['', 'Settle', 'Contest', 'Collapse'];
const TERR = { 0: 'P', 1: 'K', 2: 'F', 3: 'M', 4: 'V', 5: 'W', 6: 'B', 7: 'T', 8: '~' };

function parseKing(k) { if (Number.isInteger(k)) return k; const m = /^K?([1-4])$/i.exec(String(k ?? '')); return m ? +m[1] - 1 : NaN; }
function parseTile(t) { if (Number.isInteger(t)) return t; const m = /^([A-Ia-i])([1-9])$/.exec(String(t ?? '').trim()); return m ? tileOf(m[1].toUpperCase() + m[2]) : NaN; }

// Convert the agent JSON into the engine's action shape. Returns {act, notes[]}.
function toEngine(raw) {
  const notes = [];
  const a = raw.action ?? raw;
  const type = String(a.type ?? a.act ?? 'wait').toLowerCase();
  const act = { act: type };
  if (a.tile != null) { act.tile = parseTile(a.tile); if (Number.isNaN(act.tile)) notes.push(`harness: bad tile "${a.tile}"`); }
  if (a.king != null) { act.king = parseKing(a.king); if (Number.isNaN(act.king)) notes.push(`harness: bad king "${a.king}"`); }
  if (a.mercs) act.mercs = true;
  const sig = raw.signal;
  if (sig) {
    const st = String(sig.type ?? '').toLowerCase();
    if (st === 'pact') act.signal = { type: 'pact', king: parseKing(sig.king ?? sig.to), pact: String(sig.pact ?? sig.kind ?? 'NON_AGGRESSION').toUpperCase().replace(/[- ]/g, '_').replace('NONAGGRESSION', 'NON_AGGRESSION') };
    else if (st === 'stance') act.signal = { type: 'stance', king: parseKing(sig.king ?? sig.to), stance: String(sig.stance).toLowerCase() };
    else notes.push(`signal ${st} recorded (cosmetic: pings/gestures have no game effect and bots do not read them)`);
  }
  const acc = [];
  for (const r of raw.responses ?? []) if (r.accept) { const id = parseInt(String(r.offer).replace(/^o/, ''), 10); if (Number.isInteger(id)) acc.push(id); }
  if (acc.length) act.accept = acc;
  return { act, notes };
}

function replay(g) {
  let s = createMatch({ config: CONFIG, seed: g.seed, seats: ['you', ...g.bots] });
  const names = [null, ...g.bots];
  const mems = names.map(() => ({}));
  const rngs = names.map((_, i) => new Rng((g.seed * 131 + i * 7 + 1) >>> 0));
  let last = null;
  for (const mine of g.moves) {
    if (s.over) break;
    s = beginRound(s);
    const acts = names.map((n, i) => (i === 0 ? toEngine(mine).act : BOTS_V1[n](observe(s, i), mems[i], rngs[i])));
    const res = step(s, acts);
    last = { round: s.round, mine, effective: res.effective[0], all: res.effective };
    s = res.state;
  }
  if (!s.over) s = beginRound(s);
  return { s, last };
}

function fmtEvent(e) {
  const a = KN(e.actor), t = KN(e.target);
  switch (e.type) {
    case 'claim': return `${a} CLAIM ${TL(e.tile)} ${e.attack}v${e.defence} TAKEN from ${t}`;
    case 'claim_failed': return `${a} CLAIM ${TL(e.tile)} ${e.attack}v${e.defence} failed (held by ${t})`;
    case 'standoff': return `${a} CLAIM ${TL(e.tile)} bounced (rival claimant tie) ${e.attack}v${e.defence}`;
    case 'fortify': return `${a} FORTIFY ${TL(e.tile)}`;
    case 'raid': return `${a} RAID ${t}: took ${e.grain} Grain ${e.gold} Gold`;
    case 'raid_failed': return `${a} RAID ${t} failed (${e.reason})`;
    case 'pact': return `PACT ${e.pact} ${a}-${t} now active (id ${e.id})`;
    case 'pact_exit': return `${a} set Hostile toward ${t}: their pact ends after this round`;
    case 'pact_broken': return `BETRAYAL: ${a} broke pact with ${t} (${e.via})`;
    case 'fizzled': return e.actor === 0 ? `YOUR ACTION FIZZLED: ${e.reason}` : null; // invalid moves shown only to their author
    case 'desertion': return `${a} could not pay upkeep: lost ${TL(e.tile)}`;
    case 'isolated_lost': return `${a} lost cut-off tile ${TL(e.tile)} (withered)`;
    case 'trouble': return `TROUBLE ${e.card}${e.target >= 0 && ['goldStrike', 'bumper', 'mercenaries', 'wedding', 'revolt', 'fire', 'bandits', 'blight'].includes(e.card) ? ` on ${KN(e.target)}` : ''}${e.tile != null ? ` tile ${TL(e.tile)}` : ''}${e.amount != null ? ` (-${e.amount})` : ''}`;
    case 'revolt': return `REVOLT: ${t} lost ${TL(e.tile)}`;
    case 'lord_lands': return `FOREIGN LORD (${e.kind}) LANDS: seizes ${e.tiles.map(TL).join(' ')}`;
    case 'lord_target': return `Lord (${e.kind}) attacks ${TL(e.tile)} this round`;
    case 'lord_tile_taken': return `${a} took lord tile ${TL(e.tile)}${e.supporters?.length ? ` with ${e.supporters.map(KN).join(',')}` : ''}${e.throne ? ' (THRONE)' : ''}`;
    case 'lord_expelled': return `Lord (${e.kind}) EXPELLED`;
    case 'lord_withdraws': return `Lord (${e.kind}) withdraws (${e.why}); his tiles ${e.tiles.map(TL).join(' ') || '-'} turn neutral`;
    case 'lord_card_void': return `Foreign Incursion card drawn but void`;
    case 'lord_wins': return `THE FOREIGN LORD WINS (${e.how})`;
    case 'coronation': return `CORONATION: ${a} is crowned`;
    case 'match_end': return `MATCH END: winner ${KN(e.actor)} (tie-break level ${e.level})`;
    case 'wedding': return `WEDDING ${a}-${t}`;
    case 'reneged': return `${a} reneged on a joint claim`;
    case 'chaos_round_next': return `Chaos round next; tied: ${e.tied?.map(KN).join(',')}`;
    case 'scheme': return e.hidden ? `A hidden scheme (${e.kind}) hit ${KN(e.victim)}` : `${a} scheme ${e.kind} on ${KN(e.victim)} exposed`;
    default: return `${e.type} ${JSON.stringify(e)}`;
  }
}

function render(s, last) {
  const o = observe(s, 0), cfg = s.config, b = board(cfg), r = s.round, me = o.players[0];
  const L = [];
  const eraEnd = r < 9 ? 8 : r < 17 ? 16 : 24;
  L.push(`R${r}/24 ERA${o.era} ${ERA[o.era]} | You=K1 (castle B2) | era ends R${eraEnd}${o.era === 1 ? ' | Throne sealed' : ''}`);
  if (o.peace && !o.peace.invaded) L.push(`PEACE fights between kings so far: ${o.peace.fights} (invasion lands R${o.peace.landsAt} if 0 after R12)`);
  L.push('KING Prest Grain Gold Tiles Vill ThroneRds Oaths/Reneged StanceToYou YourStanceToThem');
  const st = (v) => (v < 0 ? 'Hostile' : v > 0 ? 'Ally' : 'Neutral');
  o.players.forEach((p, i) => L.push(`K${i + 1}${i === 0 ? '*' : ' '} ${p.prestige} ${p.grain} ${p.gold} ${p.tiles} ${p.villages} ${p.throneRounds} ${p.oaths}/${p.reneged} ${i === 0 ? '-' : st(p.stance[0])} ${i === 0 ? '-' : st(me.stance[i])}${p.merc ? ' MERCS' : ''}`));
  L.push('BOARD cell = owner(1-4, L=lord, .=none) + terrain (K castle F farm M mine V village W forest P plains B bridge T throne ~ river) + ! if fortified');
  L.push('     A   B   C   D   E   F   G   H   I');
  for (let y = 0; y < 9; y++) {
    let row = ` ${y + 1}  `;
    for (let x = 0; x < 9; x++) {
      const t = y * 9 + x, ow = o.owner[t], k = o.kind[t];
      const oc = k === 8 ? '~' : ow < 0 ? '.' : ow === LORD ? 'L' : String(ow + 1);
      row += (k === 8 ? '~~' : oc + TERR[k]) + (o.fortUntil[t] >= r ? '!' : ' ') + ' ';
    }
    L.push(row.trimEnd());
  }
  const forts = []; for (let t = 0; t < 81; t++) if (o.fortUntil[t] >= r) forts.push(`${TL(t)}:${KN(o.owner[t])} to R${o.fortUntil[t]}`);
  if (forts.length) L.push(`FORT ${forts.join(' ')}`);
  if (o.bounties.length) L.push(`BOUNTY ${o.bounties.map((q) => `${TL(q.tile)} +${q.amount} ${q.type} to R${q.until}`).join(' | ')}`);
  if (o.crownHolder >= 0 || o.era >= 2) L.push(`THRONE E5=${KN(o.owner[b.throne])} | CROWN ${o.crownHolder >= 0 ? `${KN(o.crownHolder)} ${o.crownCount}/3` : '-'}`);
  L.push(`PACTS ${o.pacts.length ? o.pacts.map((q) => `${q.type} ${KN(q.a)}-${KN(q.b)} to R${q.end}${q.exiting ? ' (exiting)' : ''}`).join(' | ') : 'none'}`);
  L.push(`OFFERS TO YOU ${o.offersToMe.length ? o.offersToMe.map((q) => `o${q.id} ${KN(q.from)}>you ${q.type}`).join(' | ') + ' (answer this round via responses)' : 'none'}`);
  const mineOut = s.offers.filter((q) => q.from === 0 && q.round === r - 1);
  if (mineOut.length) L.push(`YOUR OFFERS PENDING ${mineOut.map((q) => `${q.type} to ${KN(q.to)}`).join(' | ')} (if accepted this round the pact is active BEFORE actions resolve: attacking them now is betrayal)`);
  const flags = [];
  if (o.comet) flags.push('Comet: attackers win ties'); if (o.flood) flags.push('Flood: bridges impassable'); if (o.festival) flags.push('Festival: raids fail');
  if (o.revolt != null) flags.push(`Peasant Revolt threatens YOUR tile ${TL(o.revolt)} this round`);
  if (o.bandits) flags.push('Bandit Raid targets YOU this round (being on guard stops it)');
  if (o.weddingMine) flags.push('Royal Wedding: you may nominate a king (responses:[{"wedding":"K#"}])');
  if (flags.length) L.push(`NOW ${flags.join(' | ')}`);
  if (o.lord) L.push(`LORD ${o.lord.kind} landed R${o.lord.landed}${o.lord.until ? ` leaves after R${o.lord.until}` : ''} | attacks at ${o.lord.attack} | his tiles defend ${o.lord.tileDefence}${o.lord.kind === 'invasion' ? `, Throne ${o.lord.throneDefence}` : ''} | target this round ${TL(o.lord.target)}`);
  const startEv = s.roundEvents.filter((e) => !e.hidden).map(fmtEvent).filter(Boolean);
  if (startEv.length) L.push(`THIS ROUND ${startEv.join(' | ')}`);
  const lastEv = o.events.filter((e) => e.round === r - 1 && !['trouble', 'lord_target', 'lord_lands', 'lord_card_void'].includes(e.type)).map(fmtEvent).filter(Boolean);
  L.push(`LAST ROUND ${lastEv.length ? lastEv.join(' | ') : 'nothing notable'}`);
  if (last && process.env.NOACTS !== '1') L.push(`ACTIONS LAST ROUND ${last.all.map((a, i) => `K${i + 1} ${a.act.toUpperCase()}${a.tile != null ? ' ' + TL(a.tile) : ''}${a.king != null ? ' K' + (a.king + 1) : ''}`).join(' | ')}`);
  if (last) L.push(`YOU SENT ${JSON.stringify(last.mine)} -> engine did ${last.effective.act}${last.effective.tile != null ? ' ' + TL(last.effective.tile) : ''}${last.effective.king != null ? ' K' + (last.effective.king + 1) : ''}`);
  // LEGAL
  const pactWith = (q) => o.pacts.some((p) => p.type !== 'JOINT_CLAIM' && ((p.a === 0 && p.b === q) || (p.b === 0 && p.a === q)));
  const claims = [];
  for (let t = 0; t < 81; t++) {
    if (legalClaim(s, 0, t)) continue;
    const ow = o.owner[t];
    const cost = ow === LORD ? cfg.lordClaimCost : ow >= 0 ? cfg.claimCostEnemy : cfg.claimCostNeutral;
    if (me.grain < cost) continue;
    claims.push(`${TL(t)}${ow >= 0 && ow < LORD ? `(K${ow + 1}${pactWith(ow) && t !== b.throne ? '*' : ''})` : ow === LORD ? '(L)' : ''}`);
  }
  const raids = [1, 2, 3].filter((q) => !canRaid(s, 0, q)).map((q) => `K${q + 1}${pactWith(q) ? '*' : ''}`);
  const fort = me.gold >= cfg.fortifyCost ? 'any own tile' : 'none (no gold)';
  L.push(`LEGAL CLAIM ${claims.join(' ') || 'none'} | RAID ${raids.join(' ') || 'none'} | FORTIFY ${fort} | SUPPORT {tile,king} | HARVEST | WAIT | *=breaks pact`);
  L.push(`SIGNAL one of: PACT NON_AGGRESSION to K# (lasts ${cfg.napLength} rds) | STANCE ally/neutral/hostile to K# | PING/GESTURE (cosmetic)`);
  return L.join('\n');
}

function finalReport(s) {
  const L = [`MATCH OVER after R${s.round}: winner ${KN(s.winner)} (${s.endReason}; tie-break ${JSON.stringify(s.tieBreak)})`];
  const ranks = rankOrder(s);
  L.push(`RANKS ${JSON.stringify(ranks)}`);
  s.players.forEach((p, i) => L.push(`K${i + 1} ${p.label}: Prestige ${p.prestige} Grain ${p.grain} Gold ${p.gold} throneRds ${p.throneRounds} oaths ${p.oaths}`));
  L.push(`invaded=${s.invaded} fights=${s.fights}`);
  return L.join('\n');
}

if (cmd === 'new') {
  const [seed, ...bots] = rest;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(gfile, JSON.stringify({ seed: +seed, bots, moves: [] }, null, 1));
  console.log(render(replay({ seed: +seed, bots, moves: [] }).s, null));
} else {
  const g = JSON.parse(fs.readFileSync(gfile, 'utf8'));
  if (cmd === 'act') {
    const raw = JSON.parse(rest[0]);
    const { s } = replay(g);
    if (s.over) { console.log(finalReport(s)); process.exit(0); }
    const { notes } = toEngine(raw);
    g.moves.push(raw);
    fs.writeFileSync(gfile, JSON.stringify(g, null, 1));
    fs.appendFileSync(path.join(dir, 'moves.log'), `R${s.round} ${JSON.stringify(raw)}${notes.length ? ' NOTES ' + notes.join('; ') : ''}\n`);
    if (notes.length) console.log(`NOTE: ${notes.join('; ')}`);
  }
  const { s, last } = replay(g);
  if (s.over) {
    const lastEv = s.lastEvents.filter((e) => !e.hidden).map(fmtEvent).filter(Boolean);
    console.log(`LAST ROUND ${lastEv.join(' | ')}`);
    console.log(finalReport(s));
  } else {
    const out = render(s, last);
    console.log(out);
    if (process.env.SIZE) console.log(`[obs ${out.length} chars ~${Math.round(out.length / 4)} tokens]`);
  }
}
