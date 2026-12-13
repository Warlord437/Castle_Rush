// Ruleset v1 experiments.
//   node sim-kingdom/run_v1.js --config v1                  quick summary (also: wave1, v1-tuned, wave1-tuned)
//   node sim-kingdom/run_v1.js --config v1 --set coronationRounds=4
//   node sim-kingdom/run_v1.js --config v1 --seats expander,raider,betrayer,turtle --seed 3 --show
//   node sim-kingdom/run_v1.js --full v1                    full experiment suite -> results_v1/v1.json
//   node sim-kingdom/run_v1.js --report                     write the v1 section of kingdom_sim_results.md from results_v1/*.json
import { parseArgs } from 'node:util';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIGS_V1 } from './config_v1.js';
import { withOverrides } from './config.js';
import { runMatchV1 } from './match_v1.js';
import { renderV1 } from './engine_v1.js';
import { mixedTables, mirrorTables, winRates, endStats, snowball, suddenStats, seatRates, betrayals, runAll } from './experiments.js';
import { buildV1Section, V1_MARKER } from './report_v1.js';

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({ options: {
  config: { type: 'string', default: 'v1' }, set: { type: 'string', multiple: true, default: [] },
  blocks: { type: 'string', default: '8' }, seats: { type: 'string' }, seed: { type: 'string', default: '1' },
  show: { type: 'boolean', default: false }, full: { type: 'string' }, report: { type: 'boolean', default: false },
  out: { type: 'string', default: resolve(here, '../research_notes/kingdom/kingdom_sim_results.md') },
} });
const pct = (x) => `${(100 * x).toFixed(1)}%`;

if (values.full) {
  const cfg = withOverrides(CONFIGS_V1[values.full], values.set);
  const R = runAll(cfg, { blocks: 24, mirrorBlocks: 200, ablationBlocks: 105 });
  mkdirSync(resolve(here, 'results_v1'), { recursive: true });
  writeFileSync(resolve(here, 'results_v1', `${values.full}.json`), JSON.stringify(R));
  console.log(`wrote results_v1/${values.full}.json`);
} else if (values.report) {
  const R = Object.fromEntries(Object.keys(CONFIGS_V1).map((k) => [k, JSON.parse(readFileSync(resolve(here, 'results_v1', `${k}.json`), 'utf8'))]));
  const existing = existsSync(values.out) ? readFileSync(values.out, 'utf8') : '';
  const i = existing.indexOf(V1_MARKER);
  const head = i >= 0 ? existing.slice(0, i) : `${existing.trimEnd()}\n\n`;
  const prevSection = i >= 0 ? existing.slice(i) : '';
  writeFileSync(values.out, head + buildV1Section(R, CONFIGS_V1, prevSection));
  console.log(`wrote v1 section to ${values.out}`);
} else if (values.seats) {
  const cfg = withOverrides(CONFIGS_V1[values.config], values.set);
  const m = runMatchV1({ config: cfg, seed: +values.seed, seats: values.seats.split(','), keepLog: true });
  if (values.show) console.log(renderV1(m.state));
  console.log(`winner K${m.winner + 1} (${m.winnerStrategy}), end ${m.endReason}${m.tieBreak ? ` decided by ${m.tieBreak}` : ''}, round ${m.rounds}`);
} else {
  const cfg = withOverrides(CONFIGS_V1[values.config], values.set);
  const M = mixedTables(cfg, +values.blocks);
  console.log(`${cfg.version} ${values.set.join(' ')} (${M.length} mixed matches)`);
  console.table(Object.fromEntries(Object.entries(winRates(M)).map(([k, v]) => [k, { win: pct(v.rate), prestige: v.vp.toFixed(1), betrayals: betrayals(M)[k].toFixed(2) }])));
  const sb = snowball(M), sv = suddenStats(M);
  console.log(`seat win ${seatRates(M).map(pct).join(' ')} | r8 leader wins ${pct(sb.leaderWinRate)} | coronation ${pct(sv.rate)} ${JSON.stringify(sv.byStrategy)}`);
  for (const n of ['turtle', 'diplomat']) { const e = endStats(mirrorTables(cfg, n, +values.blocks * 4)); console.log(`4x ${n}: lot ${pct(e.decided.coin)}, attacks/match ${e.attacks.toFixed(1)}, coronation ${pct(e.decided.sudden)}`); }
}
