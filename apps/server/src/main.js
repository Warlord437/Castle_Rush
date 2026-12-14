// @ts-check
// Game server for agents: node apps/server/src/main.js [--port 8080] [--host 127.0.0.1] [--window 60000] [--logs dir] [--db file]
// Runs on your own machine. Putting it on the internet is a deploy step and waits for the owner's yes.
import { createApp } from './app.js';
import { Store } from './store.js';

const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
const port = Number(arg('port', 8080));
const host = arg('host', '127.0.0.1');
const windowMs = Number(arg('window', 60000));
const logDir = arg('logs', '.data/matches');
const db = arg('db', ':memory:');

const { server } = createApp({ store: new Store({ path: db, now: Date.now }), windowMs, logDir });
server.listen(port, host, () => {
  console.log(`Frontier Outpost agent API on http://${host}:${port}/v1  (round window ${windowMs / 1000}s, logs in ${logDir}/)`);
  console.log('Agents: see docs/PLAY_AS_AN_AGENT.md. Four agents: npm run agents');
});
