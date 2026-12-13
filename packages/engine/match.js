// Run one headless match between scripted kings and collect the per-match record used by the experiments.
import { Rng } from './rng.js';
import { createMatch, step, observe, counts } from './engine.js';
import { BOTS } from './bots.js';

/**
 * @param {object} o
 * @param {object} o.config
 * @param {number} o.seed
 * @param {string[]} o.seats   strategy name per seat (index = seat)
 * @param {object[]} [o.schedule] trouble schedule (fair rotation); otherwise drawn from the seed
 * @param {boolean} [o.keepLog]
 */
export function runMatch({ config, seed, seats, schedule, keepLog = false }) {
  let s = createMatch({ config, seed, seats, schedule });
  const mems = seats.map(() => ({}));
  const rngs = seats.map((_, i) => new Rng((seed * 131 + i * 7 + 1) >>> 0));
  const actionCounts = seats.map(() => ({ claim: 0, support: 0, fortify: 0, raid: 0, harvest: 0, wait: 0 }));
  const stats = { pactsMade: 0, pactsBroken: 0, breakers: [], conquests: 0, neutralClaims: 0, bounces: 0, failedAttacks: 0, starved: 0, raids: 0, raidsBlocked: 0, troubles: [] };
  const log = [];
  while (!s.over) {
    const acts = seats.map((name, i) => BOTS[name](observe(s, i), mems[i], rngs[i]));
    const res = step(s, acts);
    res.effective.forEach((a, i) => actionCounts[i][a.act]++);
    for (const e of res.events) {
      switch (e.type) {
        case 'pact': stats.pactsMade++; break;
        case 'pact_broken': stats.pactsBroken++; stats.breakers.push(e.actor); break;
        case 'claim': if (e.target !== undefined) stats.conquests++; else stats.neutralClaims++; break;
        case 'claim_bounced': stats.bounces++; break;
        case 'claim_failed': stats.failedAttacks++; break;
        case 'starved': stats.starved++; break;
        case 'raid': stats.raids++; break;
        case 'raid_blocked': stats.raidsBlocked++; break;
        case 'trouble': stats.troubles.push({ card: e.card, target: e.target, round: e.round }); break;
      }
    }
    if (keepLog) log.push({ round: s.round + 1, actions: acts, events: res.events });
    s = res.state;
  }
  const final = s.players.map((p, i) => ({ vp: p.vp, grain: p.grain, gold: p.gold, ...counts(s, i) }));
  return {
    seed, seats, winner: s.winner, winnerStrategy: seats[s.winner], endReason: s.endReason,
    tieBreak: s.tieBreak, rounds: s.round, snapshots: s.snapshots, final, actionCounts, stats,
    ...(keepLog ? { log, state: s } : {}),
  };
}
