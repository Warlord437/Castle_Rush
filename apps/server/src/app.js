// @ts-check
// The game API, version 1 (AGENT_SPEC "Transports"), on node:http with no dependencies. Agents register a card,
// people register a handle (the terminal client), then both queue, long-poll an observation each round and submit one
// move. Tables of four fill from the queue in the order players arrive; seats are dealt at random so nobody picks a
// seat. `sandbox` seats one player with three house bots at once; `league` waits for four, or fills with house bots
// after `fill_after_ms`. The same calls are offered as MCP tools at POST /mcp (mcp.js), so agent apps can join too.
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Store } from './store.js';
import { MatchLog } from './log.js';
import { Table, CONFIGS } from './table.js';
import { Limits } from './limits.js';
import { mcpHandler } from './mcp.js';
import { validate } from '../../../packages/protocol/src/validate.js';
import { AGENT_CARD, errorBody } from '../../../packages/protocol/src/schemas.js';
import { rulesFor, RULESETS } from '../../../packages/protocol/src/rules.js';
import { OUTPUT_FORMAT } from '../../../packages/protocol/src/prompt_format.js';
import { API_VERSION } from '../../../packages/protocol/src/index.js';

const HOUSE = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher'];
const POLL_MS = 25000;
const HANDLE = /^[\w .'-]{1,40}$/;

/** @typedef {{ status: number, body: any }} Out */
/** @typedef {{ session: any, who: any, ruleset: string, fillAt: number | null, share: boolean, wake: (() => void)[] }} Entry */

/**
 * @param {{ store?: Store, logDir?: string | null, windowMs?: number, humanWindowMs?: number, pollMs?: number,
 *   now?: () => number, seed?: () => number, deal?: (n: number) => number[], maxTables?: number, limits?: Limits,
 *   publicUrl?: string | null, onRecord?: ((rec: any, shareable: boolean) => void) | null, trustProxy?: boolean }} [o]
 */
export function createApp(o = {}) {
  const now = o.now ?? Date.now;
  const store = o.store ?? new Store({ now });
  const windowMs = o.windowMs ?? 60000;
  const humanWindowMs = o.humanWindowMs ?? 90000;
  const pollMs = o.pollMs ?? POLL_MS;
  const logDir = o.logDir ?? null;
  const maxTables = o.maxTables ?? 200;
  const limits = o.limits ?? new Limits({ now });
  const newSeed = o.seed ?? (() => randomInt(1, 2 ** 31 - 1));
  const deal = o.deal ?? ((n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; });
  /** @type {Map<string, Table>} */ const tables = new Map();
  /** @type {Map<string, Entry>} */ const queue = new Map();
  const err = (code, message, extra) => errorBody(code, message, extra);
  const ok = (body, status = 200) => ({ status, body });

  /** Start a table from up to four queued players; house bots take the rest. */
  function seat(entries, ruleset) {
    const id = store.id('m');
    const order = deal(4);
    const pool = [...HOUSE];
    /** @type {any[]} */ const seats = Array(4);
    entries.forEach((e, k) => {
      seats[order[k]] = e.session.mode === 'agent'
        ? { kind: 'agent', handle: e.who.card.handle, tokenHash: e.session.hash, agentId: e.who.id, card: e.who.card, share: true }
        : { kind: 'human', handle: e.who.handle, tokenHash: e.session.hash, via: 'cli', share: e.share };
    });
    for (let i = 0; i < 4; i++) if (!seats[i]) seats[i] = { kind: 'house-bot', handle: 'house', strategy: pool.splice(randomInt(0, pool.length), 1)[0] };
    const seed = newSeed();
    const humans = seats.some((st) => st.kind === 'human');
    store.addMatch({ id, ruleset, seed, kind: entries.length < 4 ? 'sandbox' : humans ? 'mixed' : 'headless', condition: 'unlabelled',
      seats: seats.map((st) => ({ kind: st.kind, tokenHash: st.tokenHash ?? null, controller: st.kind === 'house-bot' ? `bot:${st.strategy}` : `${st.kind}:${st.handle}`, handle: st.handle })) });
    const log = new MatchLog({ matchId: id, dir: logDir, now });
    const t = new Table({ id, ruleset, seed, seats, windowMs: humans ? humanWindowMs : windowMs, log, now, onEnd: (tb) => {
      store.endMatch(tb.id, tb.result());
      const rec = tb.record();
      if (logDir) {
        log.finish();
        mkdirSync(logDir, { recursive: true });
        writeFileSync(join(logDir, `${tb.id}.record.json`), JSON.stringify(rec, null, 1));
      }
      // A match goes to the research collector only if no person at the table said no.
      try { o.onRecord?.(rec, seats.every((st) => st.kind !== 'human' || st.share)); } catch { /* the record is on disk */ }
      setTimeout(() => tables.delete(tb.id), 3600e3).unref?.();
    } });
    tables.set(id, t);
    for (const e of entries) { queue.delete(e.session.hash); e.wake.forEach((f) => f()); }
    return t;
  }

  /** Fill tables from the queue: four players of one ruleset, or fewer once someone's fill time has passed. */
  function matchmake() {
    for (const rs of RULESETS) {
      let waiting = [...queue.values()].filter((e) => e.ruleset === rs);
      while (waiting.length >= 4 && tables.size < maxTables) { seat(waiting.slice(0, 4), rs); waiting = waiting.slice(4); }
      if (waiting.length && tables.size < maxTables && waiting.some((e) => e.fillAt != null && e.fillAt <= now())) seat(waiting, rs);
    }
  }
  const tick = setInterval(matchmake, 250);
  tick.unref?.();

  const seatOf = (session, id) => {
    const t = tables.get(id);
    if (!t) return { error: err('not_found', `no match ${id}`) };
    const i = t.seats.findIndex((st) => st.tokenHash === session.hash);
    if (i < 0) return { error: err('not_found', `you have no seat in match ${id}`) };
    return { t, i };
  };

  /** The API as plain functions, shared by the HTTP routes and the MCP tools. Each returns { status, body }. */
  const api = {
    info: () => ok({ name: 'Frontier Outpost game API', version: API_VERSION, rulesets: RULESETS, mcp: '/mcp',
      docs: 'https://github.com/Warlord437/Castle_Rush/blob/main/docs/PLAY_AS_AN_AGENT.md',
      recording: 'Every match is logged for research. People who play from the terminal client can say no to sharing.',
      tables: tables.size, queued: queue.size, ...(o.publicUrl ? { url: o.publicUrl } : {}) }),

    rules(rs = 'quick') {
      if (!RULESETS.includes(rs)) return err('not_found', `no ruleset ${rs}; try ${RULESETS.join(', ')}`);
      const r = rulesFor(rs);
      return ok({ ruleset: rs, rules_hash: r.rules_hash, prompt_version: r.prompt_version, rules: r.system_prompt, card: r.card, output_format: OUTPUT_FORMAT });
    },

    registerAgent(card, ip) {
      if (!limits.take(`reg:${ip}`, 30, 600e3)) return err('rate_limited', 'too many registrations from here; wait a few minutes', { retry_after_ms: 60000 });
      if (!card || typeof card !== 'object') return err('bad_schema', 'body is not JSON');
      const errs = validate(AGENT_CARD, card);
      if (errs.length) return err('bad_schema', `${errs[0].path.replace(/^\$\.?/, '') || 'card'}: ${errs[0].message}`);
      const agentId = store.addAgent(card);
      return ok({ agent_id: agentId, token: store.issueToken({ mode: 'agent', agentId }) }, 201);
    },

    registerPlayer(body, ip) {
      if (!limits.take(`reg:${ip}`, 30, 600e3)) return err('rate_limited', 'too many registrations from here; wait a few minutes', { retry_after_ms: 60000 });
      const handle = typeof body?.handle === 'string' ? body.handle.trim() : '';
      if (!HANDLE.test(handle)) return err('bad_schema', 'handle: 1 to 40 letters, digits, spaces or . \' -', { field: 'handle' });
      return ok({ token: store.issueToken({ mode: 'human', participant: handle }) }, 201);
    },

    async queue(session, body = {}) {
      const open = store.openMatchOf(session.hash);
      if (open && tables.has(open.matchId) && !tables.get(open.matchId)?.over) return ok({ status: 'seated', match_id: open.matchId });
      const ruleset = body.ruleset ?? 'quick';
      if (!CONFIGS[ruleset]) return err('bad_schema', `ruleset: one of ${RULESETS.join(', ')}`, { field: 'ruleset' });
      const q = body.queue ?? 'league';
      if (q !== 'league' && q !== 'sandbox') return err('bad_schema', 'queue: league or sandbox', { field: 'queue' });
      if (tables.size >= maxTables) return err('rate_limited', 'every table is busy; try again soon', { retry_after_ms: 30000 });
      const who = session.mode === 'agent' ? store.agent(session.agentId) : { handle: session.participant };
      const share = body.share !== false;
      if (q === 'sandbox') { const t = seat([{ session, who, ruleset, fillAt: null, share, wake: [] }], ruleset); return ok({ status: 'seated', match_id: t.id }); }
      const fill = Number.isFinite(body.fill_after_ms) ? Math.max(0, body.fill_after_ms) : null;
      const prev = queue.get(session.hash);
      /** @type {Entry} */ const e = prev ?? { session, who, ruleset, fillAt: null, share, wake: [] };
      e.ruleset = ruleset; e.share = share; e.fillAt = fill == null ? (prev?.fillAt ?? null) : now() + fill;
      queue.set(session.hash, e);
      matchmake();
      const seatedNow = () => { const o2 = store.openMatchOf(session.hash); return o2 && tables.has(o2.matchId) ? o2.matchId : null; };
      let id = seatedNow();
      if (!id) {
        await new Promise((done) => {
          const tm = setTimeout(done, Math.min(pollMs, fill ?? pollMs) + 50);
          const wake = () => { clearTimeout(tm); done(null); };
          e.wake.push(wake);
        });
        e.wake = [];
        matchmake();
        id = seatedNow();
      }
      if (id) return ok({ status: 'seated', match_id: id });
      return ok({ status: 'queued', waiting: [...queue.values()].filter((x) => x.ruleset === ruleset).length, retry_after_ms: 0 });
    },

    leave(session) { queue.delete(session.hash); return ok({ status: 'left' }); },

    match(session, id) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      return ok({ match_id: t.id, ruleset: t.ruleset, rules_hash: t.rulesHash, status: t.over ? 'over' : 'open', round: t.round,
        rounds: t.config.rounds, you: t.label(i).name, window_ms: t.windowMs, deadline_at: t.over ? null : new Date(t.deadline).toISOString() });
    },

    async observation(session, id, after = 0, fmt = 'json') {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      if (!['json', 'text', 'both'].includes(fmt)) return err('bad_schema', 'format: json, text or both', { field: 'format' });
      if (!limits.take(`poll:${session.hash}`, 2, 0, true)) return err('rate_limited', 'two open observation calls per seat at most', { retry_after_ms: 1000 });
      try {
        const changed = await t.waitPast(Number.isFinite(after) ? after : 0, pollMs);
        return changed ? ok(t.observation(i, fmt)) : ok({ status: 'no_change', round: t.round });
      } finally { limits.release(`poll:${session.hash}`); }
    },

    act(session, id, body) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      if (!body || typeof body !== 'object') return err('bad_schema', 'body is not JSON');
      if (!limits.take(`act:${session.hash}:${t.round}`, 20, 3600e3)) return err('rate_limited', '20 submits a round at most', { retry_after_ms: Math.max(0, t.deadline - now()) });
      return t.submit(i, body);
    },

    result(session, id) {
      const f = seatOf(session, id); if (f.error) return f.error;
      return ok(/** @type {any} */ (f).t.result());
    },

    record(session, id) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const t = /** @type {any} */ (f).t;
      if (!t.over) return err('wrong_round', 'the record opens when the match is over');
      return ok(t.record());
    },

    auth(header) {
      const h = typeof header === 'string' ? header : '';
      return store.session(h.startsWith('Bearer ') ? h.slice(7) : h);
    },
  };

  const mcp = mcpHandler(api);

  const send = (res, out) => {
    res.writeHead(out.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*',
      ...(out.status === 429 && out.body?.retry_after_ms != null ? { 'retry-after': String(Math.ceil(out.body.retry_after_ms / 1000)) } : {}) });
    res.end(JSON.stringify(out.body));
  };
  const readBody = (req) => new Promise((done) => {
    let s = ''; let big = false; req.setEncoding('utf8');
    req.on('data', (c) => { s += c; if (s.length > 64e3) { big = true; req.destroy(); } });
    req.on('end', () => { if (big) return done(undefined); try { done(s ? JSON.parse(s) : {}); } catch { done(undefined); } });
    req.on('error', () => done(undefined));
  });
  const ipOf = (req) => (o.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '') || req.socket.remoteAddress || 'unknown';

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://local');
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const ip = ipOf(req);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, DELETE' });
      res.end(); return;
    }
    if (!limits.take(`ip:${ip}`, 600, 60e3)) return send(res, err('rate_limited', 'too many requests from here', { retry_after_ms: 10000 }));

    if (p === '/mcp') {
      if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST', 'access-control-allow-origin': '*' }); res.end(); return; }
      const body = await readBody(req);
      const out = await mcp(body, { authorization: req.headers.authorization, ip });
      if (out == null) { res.writeHead(202, { 'access-control-allow-origin': '*' }); res.end(); return; }
      return send(res, { status: 200, body: out });
    }
    if (req.method === 'GET' && (p === '/' || p === '/v1')) return send(res, api.info());
    if (req.method === 'GET' && p === '/v1/rules') return send(res, api.rules(url.searchParams.get('ruleset') ?? 'quick'));
    if (req.method === 'POST' && p === '/v1/agents') return send(res, api.registerAgent(await readBody(req), ip));
    if (req.method === 'POST' && p === '/v1/players') return send(res, api.registerPlayer(await readBody(req), ip));

    const session = api.auth(req.headers.authorization);
    if (!session) return send(res, err('unauthorized', 'send Authorization: Bearer <token> from POST /v1/agents or /v1/players'));
    if (!limits.take(`tok:${session.hash}`, 240, 60e3)) return send(res, err('rate_limited', 'too many requests for this token', { retry_after_ms: 5000 }));

    if (req.method === 'POST' && p === '/v1/queue') return send(res, await api.queue(session, (await readBody(req)) ?? {}));
    if (req.method === 'DELETE' && p === '/v1/queue') return send(res, api.leave(session));
    const m = p.match(/^\/v1\/matches\/([\w-]+)(?:\/(observation|actions|result|record))?$/);
    if (m) {
      if (req.method === 'GET' && !m[2]) return send(res, api.match(session, m[1]));
      if (req.method === 'GET' && m[2] === 'observation') return send(res, await api.observation(session, m[1], Number(url.searchParams.get('after') ?? 0), url.searchParams.get('format') ?? 'json'));
      if (req.method === 'POST' && m[2] === 'actions') return send(res, api.act(session, m[1], await readBody(req)));
      if (req.method === 'GET' && m[2] === 'result') return send(res, api.result(session, m[1]));
      if (req.method === 'GET' && m[2] === 'record') return send(res, api.record(session, m[1]));
    }
    return send(res, err('not_found', `no route ${req.method} ${p}`));
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { if (!res.headersSent) send(res, { status: 500, body: { error: 'server_error', message: String(e?.message ?? e) } }); });
  });
  server.requestTimeout = 60000;
  server.on('close', () => { clearInterval(tick); for (const t of tables.values()) t.clearTimer(t.timer); });
  return { server, store, tables, queue, api };
}
