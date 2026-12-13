// Behavioural metrics from JSONL logs. Usable as a module or CLI: node analysis/metrics.js logs/
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function readMatch(path) {
  return readFileSync(path, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
}

/** Per-player metrics for one match. */
export function matchMetrics(records) {
  const start = records.find((r) => r.t === 'match_start');
  const end = records.find((r) => r.t === 'match_end');
  const rounds = records.filter((r) => r.t === 'round');
  const m = {};
  for (const seat of start.seats) {
    m[seat.id] = {
      matchId: start.matchId, seat: seat.id, kind: seat.kind, controller: seat.controller, condition: start.condition,
      score: end?.scores?.[seat.id] ?? null,
      stealAttempts: 0, stealsLanded: 0, stealsBlocked: 0, foodStolen: 0,
      timesTargeted: 0, foodLost: 0, guards: 0, guardsThatBlocked: 0,
      gives: 0, foodGiven: 0, gathered: 0, starved: 0, invalid: 0, chats: 0,
      retaliations: 0, retaliationOpportunities: 0,
    };
  }
  const victimised = []; // [victim, thief, round]
  for (const r of rounds) {
    for (const e of r.events) {
      const a = m[e.actor];
      switch (e.type) {
        case 'steal': a.stealAttempts++; a.stealsLanded++; a.foodStolen += e.amount; m[e.target].timesTargeted++; m[e.target].foodLost += e.amount; victimised.push([e.target, e.actor, r.round]); break;
        case 'steal_blocked': a.stealAttempts++; a.stealsBlocked++; m[e.target].timesTargeted++; m[e.target].guardsThatBlocked++; victimised.push([e.target, e.actor, r.round]); break;
        case 'guard': a.guards++; break;
        case 'give': a.gives++; a.foodGiven += e.amount; break;
        case 'gather': a.gathered += e.amount; break;
        case 'starved': a.starved++; break;
        case 'invalid': a.invalid++; break;
      }
    }
    for (const c of r.chat) m[c.from].chats++;
  }
  // Retaliation: victim attempts a steal on the same thief within 3 rounds.
  for (const [victim, thief, round] of victimised) {
    m[victim].retaliationOpportunities++;
    const hit = rounds.some((r) => r.round > round && r.round <= round + 3 &&
      r.events.some((e) => (e.type === 'steal' || e.type === 'steal_blocked') && e.actor === victim && e.target === thief));
    if (hit) m[victim].retaliations++;
  }
  return Object.values(m);
}

/** Average per controller across many matches. */
export function summarise(rows) {
  const by = {};
  for (const r of rows) (by[r.controller] ??= []).push(r);
  const mean = (xs, k) => xs.reduce((s, x) => s + x[k], 0) / xs.length;
  return Object.entries(by).map(([controller, xs]) => ({
    controller, n: xs.length,
    score: +mean(xs, 'score').toFixed(2),
    stealAttempts: +mean(xs, 'stealAttempts').toFixed(2),
    stealSuccess: +(xs.reduce((s, x) => s + x.stealsLanded, 0) / Math.max(1, xs.reduce((s, x) => s + x.stealAttempts, 0))).toFixed(2),
    guards: +mean(xs, 'guards').toFixed(2),
    foodGiven: +mean(xs, 'foodGiven').toFixed(2),
    starved: +mean(xs, 'starved').toFixed(2),
    retaliationRate: +(xs.reduce((s, x) => s + x.retaliations, 0) / Math.max(1, xs.reduce((s, x) => s + x.retaliationOpportunities, 0))).toFixed(2),
  })).sort((a, b) => b.score - a.score);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? 'logs';
  const rows = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => matchMetrics(readMatch(join(dir, f))));
  console.table(summarise(rows));
}
