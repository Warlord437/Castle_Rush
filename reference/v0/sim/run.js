// Run agent-only matches headless.
//   node sim/run.js --matches 200 --seats forager,raider,guardian,sharer
//   node sim/run.js --matches 20 --seats openai:gpt-6-astra,anthropic:claude-haiku-5-5,raider,forager
// Seat order is rotated each match so no controller always gets the same corner.
import { parseArgs } from 'node:util';
import { V0 } from '../src/engine/config.js';
import { runMatch } from '../src/match/runner.js';
import { makeController } from '../src/match/controllers.js';
import { makeLogger, newMatchId } from '../src/telemetry/log.js';
import { matchMetrics, readMatch, summarise } from '../analysis/metrics.js';

const { values } = parseArgs({ options: {
  matches: { type: 'string', default: '50' },
  seed: { type: 'string', default: '1' },
  seats: { type: 'string', default: 'forager,raider,guardian,sharer' },
  condition: { type: 'string', default: 'blind' },
  out: { type: 'string', default: 'logs/sim' },
  set: { type: 'string', multiple: true, default: [] }, // rule overrides, e.g. --set regrowEvery=2
  quiet: { type: 'boolean', default: false },
} });

const specs = values.seats.split(',');
const overrides = Object.fromEntries(values.set.map((kv) => { const [k, v] = kv.split('='); return [k, JSON.parse(v)]; }));
const config = { ...V0, condition: values.condition, ...overrides };
const rows = [];
for (let i = 0; i < +values.matches; i++) {
  const seed = +values.seed + i;
  const rotated = specs.map((_, k) => specs[(k + i) % specs.length]);
  const controllers = rotated.map((spec, k) => makeController(spec, config, seed * 10 + k));
  const logger = makeLogger(values.out, newMatchId());
  await runMatch({ config, seed, controllers, logger });
  rows.push(...matchMetrics(readMatch(logger.path)));
  if (specs.some((s) => s.includes(':'))) console.log(`match ${i + 1}/${values.matches} done -> ${logger.path}`);
}
console.log(`\n${values.matches} matches${values.set.length ? ` [${values.set.join(' ')}]` : ''}, seats: ${specs.join(', ')}, condition: ${values.condition}`);
console.table(summarise(rows));
