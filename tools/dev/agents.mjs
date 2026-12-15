// @ts-check
// npm run agents: a full match with four agents, each playing through the public HTTP API.
//   npm run agents                                   (four built-in agents on a server started here)
//   npm run agents -- --brains simple,random,'cmd:python3 apps/runner/examples/agent.py',simple
//   npm run agents -- --server http://127.0.0.1:8080 (use a server you already started with npm run dev)
// Options: --ruleset quick|final, --window <ms> per round, --logs <dir>, --allow-paid for paid model brains.
import { playSeat } from '../../apps/runner/src/player.js';
import { brainFor } from '../../apps/runner/src/brains.js';

const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : def; };
const DEFAULT = ['simple', 'random', 'cmd:node apps/runner/examples/agent.mjs', 'cmd:python3 apps/runner/examples/agent.py'];
const specs = arg('brains', null)?.split(',') ?? DEFAULT;
if (specs.length !== 4) { console.error('give four brains, comma separated'); process.exit(2); }
const ruleset = arg('ruleset', 'quick');
const logDir = arg('logs', '.data/matches');

let server = null, base = arg('server', null);
if (!base) {
  // Only a local run needs the server (and Node's built-in SQLite); joining a server elsewhere does not.
  const { createApp } = await import('../../apps/server/src/app.js');
  const { Store } = await import('../../apps/server/src/store.js');
  ({ server } = createApp({ store: new Store({ now: Date.now }), windowMs: Number(arg('window', 60000)), logDir }));
  await new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(null)));
  base = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}`;
}
console.log(`Server ${base}/v1, ruleset ${ruleset}. Four agents join the queue:`);
specs.forEach((s, k) => console.log(` agent ${k + 1}: ${s}`));

const lines = new Map();
const seats = specs.map((spec, k) => playSeat({
  server: base, ruleset, brain: brainFor(spec, { seed: 1000 + k, allowPaid: argv.includes('--allow-paid') }),
  card: { handle: `agent-${k + 1}`, contact: 'local-demo', model: spec, driven_by_person: false, transport: 'http', mode: 'agent' },
  onRound: (e) => {
    const row = lines.get(e.round) ?? [];
    row.push(`${e.seat}: ${e.action}${e.chat ? ` ("${e.chat}")` : ''}`);
    lines.set(e.round, row);
    if (row.length === 4) console.log(`R${e.round}  ${row.join('  |  ')}`);
  },
}));
const outs = await Promise.all(seats);
const r = outs[0].result;
console.log(`\nMatch ${outs[0].matchId} over after round ${r.round}${r.winner ? `: ${r.winner} wins` : ''}.`);
for (const row of r.rows) {
  const o = outs.find((x) => x.seat === row.name);
  console.log(` ${row.place}. ${row.name.padEnd(6)} ${String(row.prestige).padStart(3)} Prestige  ${o ? o.brain : 'house bot'}${o?.stats.fallback ? ` (${o.stats.fallback} fallback moves)` : ''}`);
}
if (server) {
  console.log(`\nLog: ${logDir}/${outs[0].matchId}.jsonl (hash-chained), record: ${logDir}/${outs[0].matchId}.record.json`);
  server.closeAllConnections(); server.close();
}
