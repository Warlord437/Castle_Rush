// Random search over balance levers. Writes one JSON line per candidate to stdout.
//   node sim-kingdom/search.js 150 3 > /tmp/search.jsonl
import { BASELINE, withOverrides } from './config.js';
import { mixedTables, mirrorTables, winRates, endStats, snowball, suddenStats } from './experiments.js';
import { Rng } from './rng.js';
const [n = 100, blocks = 3, seed = 1] = process.argv.slice(2).map(Number);
const SPACE = {
  startGrain: [4, 6, 8], startGold: [2, 3],
  upkeepTilesPer: [2, 3], era2UpkeepMult: [1, 2], era3UpkeepMult: [1, 2, 3],
  raidAmount: [1, 2, 3], pactBreakVP: [0, 2, 3, 4],
  fortifyRounds: [2, 3], fortifyBonus: [1, 2, 3], attackCost: [1, 2],
  'map.mines': ['[[2,1],[4,2]]', '[[2,1]]'],
  throneMode: ['literal', 'bonus'], throneFullVP: [3, 5], suddenVictoryRounds: [2, 3, 4],
  grainPerVP: [0, 12, 15, 20], finalScoringMult: [1, 2], attackerWinsTiesFromEra: [3, 99],
};
export function objective(r) {
  const w = Object.entries(r.win).filter(([k]) => k !== 'random').map(([, v]) => v);
  return Math.max(0, Math.max(...w) - 0.40) * 3 + Math.max(0, r.r8L - 0.55) * 2 + Math.max(0, r.coinT - 0.10) + Math.max(0, r.coinD - 0.10)
    + Math.max(0, 0.10 - Math.min(...w)) * 0.5;
}
const rng = new Rng(seed);
for (let i = 0; i < n; i++) {
  const sets = Object.entries(SPACE).map(([k, vs]) => `${k}=${vs[rng.int(vs.length)]}`);
  const cfg = withOverrides(BASELINE, sets);
  const M = mixedTables(cfg, blocks);
  const w = winRates(M), sb = snowball(M);
  const T = endStats(mirrorTables(cfg, 'turtle', blocks * 6)), D = endStats(mirrorTables(cfg, 'diplomat', blocks * 6));
  const r = { sets, win: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, +v.rate.toFixed(3)])), r8L: +sb.leaderWinRate.toFixed(3), sudden: +suddenStats(M).rate.toFixed(3), coinT: T.decided.coin, coinD: D.decided.coin };
  r.score = +objective(r).toFixed(4);
  console.log(JSON.stringify(r));
}
