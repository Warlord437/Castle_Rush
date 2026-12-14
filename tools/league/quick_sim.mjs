// @ts-check
// Balance check for Quick mode. Every 4-of-5 house line-up, seats rotated, many seeds. Prints win rates by
// strategy and seat, how often the crown ends it, how often the round-4 leader wins, and match lengths.
//   node tools/league/quick_sim.mjs [seedsPerTable=40] ['{"rounds":9,...}' to try a variant before changing config_v1.js]
import { CONFIGS_QUICK } from '../../packages/engine/config_v1.js';
import { createMatch, beginRound, step, observe, rankOrder } from '../../packages/engine/engine_v1.js';
import { botForMode } from '../../packages/engine/bots_v1.js';
import { Rng } from '../../packages/engine/rng.js';

const cfg = /** @type {any} */ ({ ...CONFIGS_QUICK.quick, ...JSON.parse(process.argv[3] ?? '{}') });
const HOUSE = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher'];
const n = Number(process.argv[2] ?? 40);
const wins = {}, plays = {}, seatW = [0, 0, 0, 0];
let leads = 0, games = 0, crown = 0, r4lead = 0, rounds = 0, invalid = 0;
for (let skip = 0; skip < HOUSE.length; skip++) {
  const line = HOUSE.filter((_, i) => i !== skip);
  for (let rot = 0; rot < 4; rot++) {
    const seats = [0, 1, 2, 3].map((i) => line[(i + rot) % 4]);
    for (let k = 0; k < n; k++) {
      const seed = (skip * 1000 + rot * 100 + k + 1) >>> 0;
      let s = beginRound(createMatch({ config: cfg, seed }));
      const bots = seats.map((b) => botForMode(b, cfg)), mems = seats.map(() => ({})), rngs = seats.map((_, i) => new Rng(seed * 31 + i));
      let lead4 = -1;
      while (!s.over) {
        const acts = [0, 1, 2, 3].map((i) => bots[i](observe(s, i), mems[i], rngs[i]));
        const res = step(s, acts);
        invalid += res.events.filter((e) => e.type === 'invalid').length;
        s = res.state;
        if (s.round === cfg.eraStarts[1] - 1) { const p = s.players.map((q) => q.prestige); const m = Math.max(...p); if (p.filter((x) => x === m).length === 1) { lead4 = p.indexOf(m); leads++; } }
        if (!s.over) s = beginRound(s);
      }
      const place = rankOrder(s), w = place.indexOf(1);
      games++; rounds += s.round; if (s.endReason === 'sudden') crown++; if (lead4 === w) r4lead++;
      seatW[w]++;
      seats.forEach((b, i) => { plays[b] = (plays[b] ?? 0) + 1; if (i === w) wins[b] = (wins[b] ?? 0) + 1; });
    }
  }
}
const pct = (x) => `${(100 * x).toFixed(1)}%`;
console.log(`Quick mode: ${games} matches, average ${(rounds / games).toFixed(1)} rounds, invalid moves ${invalid}`);
console.log('win rate when seated (fair share 25%):', Object.keys(plays).map((b) => `${b} ${pct((wins[b] ?? 0) / plays[b])}`).join(', '));
console.log('wins by seat:', seatW.map((x) => pct(x / games)).join(' '));
console.log(`ended by crown ${pct(crown / games)}, first-score sole leader in ${pct(leads / games)} of matches and went on to win ${pct(r4lead / Math.max(1, leads))} of those`);
