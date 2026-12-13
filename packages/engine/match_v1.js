// Run one headless v1 match between scripted kings; same record shape as match.js.
import { Rng } from './rng.js';
import { createMatch, beginRound, step, observe, counts, LORD, rankOrder } from './engine_v1.js';
import { BOTS_V1 } from './bots_v1.js';

export function runMatchV1({ config, seed, seats, schedule, keepLog = false }) {
  let s = createMatch({ config, seed, seats, schedule });
  const mems = seats.map(() => ({}));
  const rngs = seats.map((_, i) => new Rng((seed * 131 + i * 7 + 1) >>> 0));
  const actionCounts = seats.map(() => ({ claim: 0, support: 0, fortify: 0, raid: 0, harvest: 0, wait: 0, court: 0, scheme: 0 }));
  const stats = { pactsMade: 0, pactsBroken: 0, breakers: [], conquests: 0, neutralClaims: 0, bounces: 0, failedAttacks: 0, starved: 0, raids: 0, raidsBlocked: 0, troubles: [], attacksEra: [0, 0, 0, 0], schemes: 0, courts: 0 };
  const log = [];
  // Foreign lord record (stays all-zero unless a lord flag is on).
  const lord = { kind: null, landed: 0, end: null, endRound: 0, taken: 0, takenNeutral: 0, retaken: 0, throneRetaken: 0, coalition: [], creditBy: [0, 0, 0, 0], tilesAtWithdrawal: 0, attacks: 0 };
  while (!s.over) {
    s = beginRound(s);
    const acts = seats.map((name, i) => BOTS_V1[name](observe(s, i), mems[i], rngs[i]));
    const res = step(s, acts);
    res.effective.forEach((a, i) => actionCounts[i][a.act]++);
    const era = s.round >= config.eraStarts[2] ? 3 : s.round >= config.eraStarts[1] ? 2 : 1;
    for (const e of res.events) {
      switch (e.type) {
        case 'pact': if (e.pact !== 'JOINT_CLAIM') stats.pactsMade++; break;
        case 'wedding': stats.pactsMade++; break;
        case 'pact_broken': stats.pactsBroken++; stats.breakers.push(e.actor); break;
        case 'claim': if (e.actor === LORD) { lord.attacks++; if (e.target >= 0) { lord.taken++; if (lord.kind === 'incursion' && !lord.incEnd) lord.incTaken = (lord.incTaken ?? 0) + 1; } else lord.takenNeutral++; break; }
          if (e.target >= 0) { stats.conquests++; stats.attacksEra[era]++; } else stats.neutralClaims++; break;
        case 'standoff': if (e.actor === LORD) { lord.attacks++; break; }
          stats.bounces++; if (e.target >= 0) stats.attacksEra[era]++; break;
        case 'claim_failed': if (e.actor === LORD) { lord.attacks++; break; }
          if (e.target >= 0) { stats.failedAttacks++; stats.attacksEra[era]++; } break;
        case 'desertion': stats.starved++; break;
        case 'raid': stats.raids++; break;
        case 'raid_failed': stats.raidsBlocked++; break;
        case 'trouble': stats.troubles.push({ card: e.card, target: e.target, round: e.round }); break;
        case 'court': stats.courts++; break;
        case 'scheme': if (!e.chronicle) stats.schemes++; break;
        case 'lord_lands': if (e.kind === 'invasion' && lord.kind === 'incursion') { lord.preempted = true; lord.incursionTiles = lord.taken - lord.incTakenAt; }
          if (e.kind === 'incursion') { lord.bridge = e.tiles[0]; lord.bridgeFrom = e.from[0]; lord.incursionRound = e.round; lord.incTakenAt = lord.taken; lord.incursionCard = true; }
          lord.kind = e.kind; lord.landed = e.round; break;
        case 'lord_card_void': lord.cardVoid = true; break;
        case 'lord_target': if (e.kind === 'incursion') lord.incTargets = (lord.incTargets ?? 0) + 1; break;
        case 'lord_tile_taken': if (e.kind === 'incursion') lord.incRetaken = (lord.incRetaken ?? 0) + 1; lord.retaken++; if (e.throne) lord.throneRetaken++; (e.kind === 'incursion' ? (lord.coalInc ??= []) : lord.coalition).push(1 + e.supporters.length); lord.creditBy[e.actor]++; break;
        case 'lord_expelled': lord.end = 'expelled'; lord.endRound = e.round; if (e.kind === 'incursion') lord.incEnd = 'expelled'; break;
        case 'lord_withdraws': if (e.why === 'invasion') lord.incEnd = 'joined'; if (e.why === 'withdrew') { lord.incEnd = 'withdrew'; lord.end = 'withdrew'; lord.endRound = e.round; lord.tilesAtWithdrawal = e.tiles.length; } break;
        case 'lord_wins': lord.end = `won:${e.how}`; lord.endRound = e.round; break;
      }
    }
    if (keepLog) log.push({ round: s.round, actions: acts, events: res.events });
    s = res.state;
  }
  const final = s.players.map((p, i) => ({ vp: p.prestige, grain: p.grain, gold: p.gold, oaths: p.oaths, throneRounds: p.throneRounds, desertions: p.desertions, ...counts(s, i) }));
  return {
    seed, seats, winner: s.winner, winnerStrategy: s.winner === LORD ? 'lord' : seats[s.winner], endReason: s.endReason,
    kingRanks: rankOrder(s),
    lord: { ...lord, invaded: s.invaded, fights: s.fights, firstFight: s.firstFight, hostileActs: s.hostileActs, firstHostile: s.firstHostile, incursionPlanned: !!s.incursion },
    tieBreak: s.tieBreak, rounds: s.round, snapshots: s.snapshots, final, actionCounts, stats,
    ...(keepLog ? { log, state: s } : {}),
  };
}
