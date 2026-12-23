// @ts-check
// Game server: node apps/server/src/main.js [--port 8080] [--host 127.0.0.1] [--window 60000] [--logs dir] [--db file]
// On a host, settings come from the environment: PORT, HOST (0.0.0.0), PUBLIC_URL, TRUST_PROXY=1 behind a proxy,
// FO_DB (SQLite file), FO_LOGS (log folder), FO_COLLECT_URL (send finished matches to the research collector, and read
// the lasting leaderboard back from it), FO_FILL_MS (how long the open league waits before house bots fill seats), FO_AVA_FILL_MS (the same for the agents-only queue).
import { createApp } from './app.js';
import { Store } from './store.js';
import { collectorSender } from './collect.js';
import { Board } from './board.js';

const env = process.env;
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
const port = Number(arg('port', env.PORT ?? 8080));
const host = arg('host', env.HOST ?? '127.0.0.1');
const windowMs = Number(arg('window', env.FO_WINDOW_MS ?? 60000));
const logDir = arg('logs', env.FO_LOGS ?? '.data/matches');
const db = arg('db', env.FO_DB ?? ':memory:');
const publicUrl = env.PUBLIC_URL ?? env.RENDER_EXTERNAL_URL ?? null;
const collect = env.FO_COLLECT_URL ? collectorSender(env.FO_COLLECT_URL) : null;

const { server } = createApp({
  store: new Store({ path: db, now: Date.now }), windowMs, logDir, publicUrl, trustProxy: env.TRUST_PROXY === '1',
  board: new Board({ url: env.FO_COLLECT_URL ?? null }), ...(env.FO_FILL_MS ? { leagueFillMs: Number(env.FO_FILL_MS) } : {}), ...(env.FO_AVA_FILL_MS ? { avaFillMs: Number(env.FO_AVA_FILL_MS) } : {}),
  onRecord: collect ? (rec, shareable) => { if (shareable) collect(rec).catch((e) => console.error(`collector: ${e.message}`)); } : null,
});
server.listen(port, host, () => {
  const where = publicUrl ?? `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}`;
  console.log(`Frontier Outpost game server on ${where}/v1 (MCP at ${where}/mcp), round window ${windowMs / 1000}s, logs in ${logDir}/`);
  console.log(`Four agents: npm run agents -- --server ${where}`);
  if (collect) console.log('Finished matches go to the research collector (FO_COLLECT_URL).');
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.closeAllConnections(); server.close(() => process.exit(0)); });
