// CLI.
//   node sim-kingdom/run.js                                   quick balance summary of the baseline
//   node sim-kingdom/run.js --config tuned --blocks 20        same for the tuned rules
//   node sim-kingdom/run.js --set startGold=3 --set throneFullVP=6
//   node sim-kingdom/run.js --seats expander,raider,diplomat,throneRusher --seed 7 --show
//   node sim-kingdom/run.js --report                          full before/after report (baseline vs tuned)
import { parseArgs } from 'node:util';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIGS, withOverrides } from './config.js';
import { runMatch } from './match.js';
import { render } from './render.js';
import { mixedTables, mirrorTables, winRates, endStats, snowball, suddenStats, seatRates, runAll } from './experiments.js';
import { buildReport } from './report.js';
import { BOT_OPTS } from './bots.js';

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  config: { type: 'string', default: 'baseline' },
  set: { type: 'string', multiple: true, default: [] },
  blocks: { type: 'string', default: '12' },
  seats: { type: 'string' },
  seed: { type: 'string', default: '1' },
  show: { type: 'boolean', default: false },
  wary: { type: 'boolean', default: false },
  report: { type: 'boolean', default: false },
  out: { type: 'string', default: resolve(here, '../research_notes/kingdom/kingdom_sim_results.md') },
} });

BOT_OPTS.wary = values.wary;
const config = withOverrides(CONFIGS[values.config], values.set);

if (values.report) {
  const before = runAll(CONFIGS.baseline);
  const after = runAll(CONFIGS.tuned);
  mkdirSync(dirname(values.out), { recursive: true });
  const existing = existsSync(values.out) ? readFileSync(values.out, 'utf8') : '';
  writeFileSync(values.out, buildReport(before, after, CONFIGS.baseline, CONFIGS.tuned, existing));
  writeFileSync(resolve(here, 'results.json'), JSON.stringify({ before, after }, null, 1));
  console.log(`wrote ${values.out}`);
} else if (values.seats) {
  const seats = values.seats.split(',');
  const m = runMatch({ config, seed: +values.seed, seats, keepLog: values.show });
  if (values.show) console.log(render(m.state));
  console.log(`winner seat ${m.winner} (${m.winnerStrategy}), end: ${m.endReason}${m.tieBreak ? ` decided by ${m.tieBreak}` : ''}, rounds ${m.rounds}`);
  console.table(m.final.map((f, i) => ({ seat: i, strategy: seats[i], ...f })));
} else {
  const B = +values.blocks;
  const M = mixedTables(config, B);
  const pct = (x) => `${(100 * x).toFixed(1)}%`;
  console.log(`${config.version} ${values.set.join(' ')}  (${M.length} mixed matches)`);
  console.table(Object.fromEntries(Object.entries(winRates(M)).map(([k, v]) => [k, { win: pct(v.rate), vp: v.vp.toFixed(1) }])));
  const e = endStats(M), sb = snowball(M), sv = suddenStats(M);
  console.log(`seat win: ${seatRates(M).map(pct).join(' ')} | r8 leader wins ${pct(sb.leaderWinRate)} (rho ${sb.spearman.toFixed(2)}) | sudden ${pct(sv.rate)} mean r${sv.meanRound.toFixed(1)} ${JSON.stringify(sv.byStrategy)}`);
  console.log(`tie-break ${pct(e.tieBreakRate)} coin ${pct(e.decided.coin)} | conquests ${e.conquests.toFixed(1)} starved ${e.starved.toFixed(1)} tiles ${e.tiles.toFixed(1)} unused gold ${e.unusedGold.toFixed(1)}`);
  for (const name of ['turtle', 'diplomat']) {
    const t = endStats(mirrorTables(config, name, B * 8));
    console.log(`4x${name}: tie-break ${pct(t.tieBreakRate)} coin ${pct(t.decided.coin)} spread ${t.vpSpread.toFixed(1)} margin ${t.vpMargin.toFixed(1)} conquests ${t.conquests.toFixed(1)}`);
  }
}
