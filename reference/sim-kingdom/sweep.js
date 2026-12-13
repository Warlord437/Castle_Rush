// Quick parameter sweep: one compact line per variant.
//   node sim-kingdom/sweep.js 6 "attackCost=2" "attackCost=2 map.mines=[[2,1]]" ...
import { CONFIGS, withOverrides } from './config.js';
import { mixedTables, mirrorTables, winRates, endStats, snowball, suddenStats } from './experiments.js';
const [blocks, ...variants] = process.argv.slice(2);
const base = process.env.BASE ?? 'baseline';
const pct = (x) => (100 * x).toFixed(0).padStart(3);
console.log('variant'.padEnd(58), 'exp tur rai dip bet thr ran | r8L  sv%  tb% | 4T:coin 4D:coin 4T:tb');
for (const v of variants.length ? variants : ['']) {
  const cfg = withOverrides(CONFIGS[base], v.split(' ').filter(Boolean));
  const M = mixedTables(cfg, +blocks);
  const w = winRates(M), sb = snowball(M), sv = suddenStats(M), e = endStats(M);
  const t = endStats(mirrorTables(cfg, 'turtle', +blocks * 6)), d = endStats(mirrorTables(cfg, 'diplomat', +blocks * 6));
  console.log((v || '(base)').slice(0, 58).padEnd(58), Object.values(w).map((x) => pct(x.rate)).join(' '), '|', pct(sb.leaderWinRate), ' ', pct(sv.rate), ' ', pct(e.tieBreakRate), '|', pct(t.decided.coin), '    ', pct(d.decided.coin), '   ', pct(t.tieBreakRate));
}
