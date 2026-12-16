// @ts-check
// Plays one sandbox match through each way an agent can join, and says which worked:
//   node tools/dev/live-check.mjs --server https://frontier-outpost.onrender.com
//   node tools/dev/live-check.mjs                       (a server started here)
// Routes: http-node and http-python (the runner with the example agents, as on the intro page), mcp (JSON-RPC to
// <server>/mcp), bridge (the stdio bridge, npm run mcp), sdk (the official MCP client, if installed), and
// model (--model <name> with OPENAI_BASE_URL pointing at a local model server such as Ollama), and two table checks:
// table-mixed (a person seated as from the web page, two runner agents and one MCP agent join one table by its code)
// and table-start (a person and an MCP agent; the person starts early and house bots take the two empty seats).
// Options: --only <route,route>, --model <name>. Exits 1 if any route failed.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : def; };
const model = arg('model', null);
const only = arg('only', null)?.split(',');

let local = null, base = arg('server', null);
if (!base) {
  const { createApp } = await import('../../apps/server/src/app.js');
  const { Store } = await import('../../apps/server/src/store.js');
  local = createApp({ store: new Store({ now: Date.now }), windowMs: 60000 });
  await new Promise((ok) => local.server.listen(0, '127.0.0.1', () => ok(null)));
  base = `http://127.0.0.1:${/** @type {any} */ (local.server.address()).port}`;
}
base = base.replace(/\/+$/, '');

/** Run a program to the end; resolve with its exit code and output. */
function run(cmd, args, env = {}) {
  return new Promise((ok) => {
    const child = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => ok({ code, out }));
  });
}

/** Play a sandbox match through MCP tools, given a function that sends one JSON-RPC message and returns the reply. */
async function mcpMatch(send, label, table = null) {
  let id = 0;
  const rpc = async (method, params) => {
    const r = await send({ jsonrpc: '2.0', id: ++id, method, params });
    if (r.error) throw new Error(`${method}: ${r.error.message}`);
    return r.result;
  };
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'live-check', version: '1' } });
  await send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  const tools = (await rpc('tools/list')).tools.map((t) => t.name);
  const tool = async (name, args) => {
    const r = await rpc('tools/call', { name, arguments: args });
    if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
    return r.content[0].text;
  };
  const token = JSON.parse(await tool('register', { handle: `live-check-${label}`, model: 'scripted (first legal option)' })).token;
  let join;
  do join = JSON.parse(await tool('join_match', table ? { token, table } : { token, queue: 'sandbox' }));
  while (table && join.status !== 'started');
  let after = 0, moves = 0;
  for (;;) {
    const text = await tool('get_observation', { token, match_handle: join.match_handle, after });
    if (/^OVER /m.test(text)) break;
    const round = Number(/^R(\d+)\//.exec(text)?.[1]), hash = / rules ([0-9a-f]{4})/.exec(text)?.[1], opt = /^ (a\d+) /m.exec(text)?.[1];
    if (!round || !hash || !opt) throw new Error(`could not read round ${after + 1}`);
    await tool('submit_action', { token, match_handle: join.match_handle, round, rules_hash: hash, option: opt });
    moves++; after = round;
  }
  const res = JSON.parse(await tool('get_result', { token, match_handle: join.match_handle }));
  const me = res.rows?.find((r) => r.you) ?? null;
  return `server ${init.serverInfo?.name}, ${tools.length} tools, match ${join.match_handle}, ${moves} moves, over after ${res.rounds ?? after} rounds${me ? `, placed ${me.place}` : ''}`;
}

const http = async (msg) => {
  const r = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(msg) });
  return r.status === 202 ? {} : r.json();
};

async function bridge() {
  const child = spawn(process.execPath, ['apps/runner/src/mcp-stdio.js', '--server', base], { stdio: ['pipe', 'pipe', 'inherit'] });
  /** @type {Map<number, (v: any) => void>} */ const waiting = new Map();
  createInterface({ input: child.stdout }).on('line', (line) => { const m = JSON.parse(line); waiting.get(m.id)?.(m); waiting.delete(m.id); });
  const send = (msg) => new Promise((ok) => {
    child.stdin.write(`${JSON.stringify(msg)}\n`);
    if (msg.id === undefined) ok({}); else waiting.set(msg.id, ok);
  });
  try { return await mcpMatch(send, 'bridge'); } finally { child.kill(); }
}

async function sdk() {
  let Client, Transport;
  try {
    // Not a dependency: the live check installs it on the CI machine to prove the server works with the official client.
    const pkg = '@modelcontextprotocol/sdk/client';
    ({ Client } = await import(`${pkg}/index.js`));
    ({ StreamableHTTPClientTransport: Transport } = await import(`${pkg}/streamableHttp.js`));
  } catch { return null; }
  const client = new Client({ name: 'live-check-sdk', version: '1' });
  await client.connect(new Transport(new URL(`${base}/mcp`)));
  try {
    const names = (await client.listTools()).tools.map((t) => t.name);
    const call = async (name, args) => {
      const r = /** @type {any} */ (await client.callTool({ name, arguments: args }));
      if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
      return r.content[0].text;
    };
    const token = JSON.parse(await call('register', { handle: 'live-check-sdk', model: 'scripted (first legal option)' })).token;
    const join = JSON.parse(await call('join_match', { token, queue: 'sandbox' }));
    let after = 0;
    for (;;) {
      const text = await call('get_observation', { token, match_handle: join.match_handle, after });
      if (/^OVER /m.test(text)) break;
      const round = Number(/^R(\d+)\//.exec(text)?.[1]), hash = / rules ([0-9a-f]{4})/.exec(text)?.[1], opt = /^ (a\d+) /m.exec(text)?.[1];
      await call('submit_action', { token, match_handle: join.match_handle, round, rules_hash: hash, option: opt });
      after = round;
    }
    return `official MCP client saw ${names.length} tools and finished match ${join.match_handle} after ${after} rounds`;
  } finally { await client.close(); }
}

/** The runner, as the intro page tells people to run it; returns its summary lines. */
async function runner(brain, extra = {}, table = null) {
  const r = await run(process.execPath, ['apps/runner/src/main.js', '--brain', brain, '--server', base, ...(table ? ['--table', table] : ['--queue', 'sandbox'])], extra);
  const over = /Match (\S+) over\. You were (\w+)\./.exec(r.out), moves = /^Moves: .*$/m.exec(r.out)?.[0];
  if (r.code !== 0 || !over) throw new Error(`exit ${r.code}: ${r.out.trim().split('\n').slice(-3).join(' | ')}`);
  const place = new RegExp(`^ (\\d)\\. ${over[2]} (\\d+) Prestige`, 'm').exec(r.out);
  const fallback = Number(/(\d+) filled in by the backup/.exec(moves ?? '')?.[1] ?? 0);
  return { text: `match ${over[1]}, seat ${over[2]}${place ? `, placed ${place[1]} with ${place[2]} Prestige` : ''}. ${moves}`, fallback };
}

/** A person as the game page seats one: registers from the web, makes a table, plays the first option each round. */
async function webPerson() {
  const call = async (method, path, body, token) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const j = r.status === 202 ? {} : await r.json();
    if (r.status >= 400) throw new Error(`${method} ${path}: ${r.status} ${j.message ?? ''}`);
    return j;
  };
  const token = (await call('POST', '/v1/players', { handle: 'live-check person', via: 'web' })).token;
  const table = await call('POST', '/v1/tables', { ruleset: 'quick', share: false }, token);
  return {
    code: table.code,
    start: () => call('POST', `/v1/tables/${table.code}/start`, {}, token),
    count: async () => (await call('GET', `/v1/tables/${table.code}`)).joined,
    async play() {
      let t;
      do t = await call('POST', `/v1/tables/${table.code}/join`, { share: false }, token); while (t.status !== 'started');
      const id = t.match_id;
      let after = 0, me = null;
      for (;;) {
        const o = await call('GET', `/v1/matches/${id}/observation?after=${after}`, null, token);
        if (o.status === 'no_change') continue;
        if (o.status === 'over') break;
        me = o.you?.name ?? me;
        await call('POST', `/v1/matches/${id}/actions`, { round: o.round, rules_hash: o.rules_hash, action: { option: o.options[0].id } }, token);
        after = o.round;
      }
      // Who's the AI: the person guesses "AI" for every other king, as the end screen would send it.
      const others = (await call('GET', `/v1/matches/${id}/result`, null, token)).rows.map((r) => r.name).filter((n) => n !== me);
      const g = await call('POST', `/v1/matches/${id}/guess`, { picks: Object.fromEntries(others.map((n) => [n, 'ai'])) }, token);
      if (g.of !== 3 || g.kings.length !== 3) throw new Error(`the guess came back wrong: ${JSON.stringify(g)}`);
      const rec = await call('GET', `/v1/matches/${id}/record`, null, token);
      if (rec.guesses?.length !== 1) throw new Error('the record does not hold the guess');
      return rec;
    },
  };
}
const seatsOf = (rec) => rec.kings.map((k) => (k.kind === 'human' ? `person (${k.via})` : k.kind === 'agent' ? `agent (${k.card?.transport ?? k.via})` : 'house bot')).sort().join(', ');

const routes = {
  'http-node': async () => (await runner('cmd:node apps/runner/examples/agent.mjs')).text,
  'http-python': async () => (await runner('cmd:python3 apps/runner/examples/agent.py')).text,
  mcp: () => mcpMatch(http, 'mcp'),
  bridge,
  sdk,
  'front-door': async () => {
    const guide = await (await fetch(`${base}/llms.txt`)).text();
    if (!guide.includes('## Rules') || !guide.includes('what is recorded')) throw new Error('the agent guide at /llms.txt is missing');
    const b = await (await fetch(`${base}/v1/leaderboard`)).json();
    if (!Array.isArray(b.agents)) throw new Error('no leaderboard at /v1/leaderboard');
    return `guide ${guide.length} characters; leaderboard from the ${b.source}, ${b.agent_count} agents`;
  },
  'table-mixed': async () => {
    const p = await webPerson();
    const [rec] = await Promise.all([p.play(), runner('cmd:python3 apps/runner/examples/agent.py', {}, p.code), runner('cmd:node apps/runner/examples/agent.mjs', {}, p.code), mcpMatch(http, 'table', p.code)]);
    const people = rec.kings.filter((k) => k.kind === 'human' && k.via === 'web-page').length, agents = rec.kings.filter((k) => k.kind === 'agent').length;
    if (people !== 1 || agents !== 3) throw new Error(`expected 1 person and 3 agents, got ${seatsOf(rec)}`);
    return `table ${p.code}: ${seatsOf(rec)}, ${Array.isArray(rec.rounds) ? rec.rounds.length : "?"} rounds, ${rec.defaults ?? 0} missed moves, guess ${rec.guesses[0].right} of 3`;
  },
  'table-start': async () => {
    const p = await webPerson();
    const agent = mcpMatch(http, 'table-start', p.code);
    const person = p.play();
    for (let n = 0; (await p.count()) < 2; n++) { if (n > 60) throw new Error('the agent never joined'); await new Promise((ok) => setTimeout(ok, 500)); }
    await p.start();
    const [rec] = await Promise.all([person, agent]);
    const bots = rec.kings.filter((k) => k.kind === 'house-bot').length;
    if (bots !== 2) throw new Error(`expected 2 house bots, got ${seatsOf(rec)}`);
    return `table ${p.code} started early: ${seatsOf(rec)}`;
  },
  ...(model ? {
    model: async () => {
      const r = await runner(`openai:${model}`);
      if (r.fallback > 4) throw new Error(`the model's answers were used for too few moves: ${r.text}`);
      return r.text;
    },
  } : {}),
};

console.log(`Checking ${base}`);
const results = [];
for (const [name, fn] of Object.entries(routes)) {
  if (only && !only.includes(name)) continue;
  const t0 = Date.now();
  try {
    const msg = await fn();
    results.push([name, msg == null ? 'SKIP' : 'PASS']);
    console.log(`${msg == null ? 'SKIP' : 'PASS'} ${name} (${Math.round((Date.now() - t0) / 1000)} s): ${msg ?? 'not installed here'}`);
  } catch (e) {
    results.push([name, 'FAIL']);
    console.log(`FAIL ${name} (${Math.round((Date.now() - t0) / 1000)} s): ${/** @type {any} */ (e).message}`);
  }
}
if (local) { local.server.closeAllConnections(); local.server.close(); }
console.log(`\n${results.map(([n, s]) => `${s} ${n}`).join('\n')}`);
process.exit(results.some(([, s]) => s === 'FAIL') ? 1 : 0);
