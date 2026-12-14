// @ts-check
// One agent seat from the command line:
//   node apps/runner/src/main.js --server http://127.0.0.1:8080 --brain simple --handle my-agent
//   node apps/runner/src/main.js --brain 'cmd:python3 my_agent.py' --handle py-agent
// Options: --ruleset quick|final, --queue league|sandbox, --fill <ms> (house bots take empty seats after this),
//   --allow-paid (needed for anthropic:<model> and openai:<model> on a paid API).
import { playSeat } from './player.js';
import { brainFor } from './brains.js';

const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : def; };
const spec = arg('brain', 'simple');
const handle = arg('handle', spec.replace(/[^\w-]/g, '-').slice(0, 40));
const brain = brainFor(spec, { seed: Math.floor(Math.random() * 1e9), allowPaid: argv.includes('--allow-paid') });
const fill = arg('fill', null);

const out = await playSeat({
  server: arg('server', 'http://127.0.0.1:8080'), brain, ruleset: arg('ruleset', 'quick'), queue: /** @type {any} */ (arg('queue', 'league')),
  ...(fill != null ? { fillAfterMs: Number(fill) } : {}),
  card: { handle, contact: arg('contact', 'local-runner'), model: spec, driven_by_person: false, transport: 'http', mode: 'agent' },
  onRound: (e) => console.log(`R${e.round} ${e.seat}: ${e.action}${e.chat ? ` | says "${e.chat}"` : ''}${e.error ? ` | ${e.error}` : ''}`),
});
console.log(`Match ${out.matchId} over. You were ${out.seat}.`);
for (const r of out.result.rows) console.log(` ${r.place}. ${r.name} ${r.prestige} Prestige`);
