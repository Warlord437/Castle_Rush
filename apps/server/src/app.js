// @ts-check
// The agent API, version 1 (AGENT_SPEC "Transports"), on node:http with no dependencies. Agents register a card,
// queue, then each round long-poll an observation and submit one action. Tables of four fill from the queue in the
// order agents arrive; seats are dealt at random so nobody picks a seat. `sandbox` seats one agent with three house
// bots at once; `league` waits for four agents, or fills with house bots after `fill_after_ms` if the agent asks.
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { Store } from './store.js';
import { MatchLog } from './log.js';
import { Table, CONFIGS } from './table.js';
import { validate } from '../../../packages/protocol/src/validate.js';
import { AGENT_CARD, errorBody } from '../../../packages/protocol/src/schemas.js';
import { rulesFor, RULESETS } from '../../../packages/protocol/src/rules.js';
import { OUTPUT_FORMAT } from '../../../packages/protocol/src/prompt_format.js';
import { API_VERSION } from '../../../packages/protocol/src/index.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const HOUSE = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher'];
const POLL_MS = 25000;

/**
 * @param {{ store?: Store, logDir?: string | null, windowMs?: number, pollMs?: number, now?: () => number,
 *   seed?: () => number, deal?: (n: number) => number[] }} [o]
 */
export function createApp(o = {}) {
  const now = o.now ?? Date.now;
  const store = o.store ?? new Store({ now });
  const windowMs = o.windowMs ?? 60000;
  const pollMs = o.pollMs ?? POLL_MS;
  const logDir = o.logDir ?? null;
  const newSeed = o.seed ?? (() => randomInt(1, 2 ** 31 - 1));
  const deal = o.deal ?? ((n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; });
  /** @type {Map<string, Table>} */ const tables = new Map();
  /** @typedef {{ session: any, agent: any, ruleset: string, fillAt: number | null, wake: (() => void)[] }} Entry */
  /** @type {Map<string, Entry>} */
  const queue = new Map();

  const send = (res, status, body) => {
    const s = JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    res.end(s);
  };
  const fail = (res, code, message, extra) => { const e = errorBody(code, message, extra); send(res, e.status, e.body); };
  const readBody = (req) => new Promise((ok) => {
    let s = ''; req.setEncoding('utf8');
    req.on('data', (c) => { s += c; if (s.length > 64e3) req.destroy(); });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { ok(undefined); } });
  });
  const auth = (req) => {
    const h = req.headers.authorization ?? '';
    return store.session(h.startsWith('Bearer ') ? h.slice(7) : '');
  };

  /** Start a table from up to four queued agents; bots take the rest. */
  function seat(entries, ruleset) {
    const id = store.id('m');
    const order = deal(4);
    const pool = [...HOUSE];
    /** @type {any[]} */ const seats = Array(4);
    entries.forEach((e, k) => {
      seats[order[k]] = { kind: 'agent', handle: e.agent.card.handle, tokenHash: e.session.hash, agentId: e.agent.id, card: e.agent.card };
    });
    for (let i = 0; i < 4; i++) if (!seats[i]) seats[i] = { kind: 'house-bot', handle: 'house', strategy: pool.splice(randomInt(0, pool.length), 1)[0] };
    const seed = newSeed();
    const kind = entries.length < 4 ? 'sandbox' : 'headless';
    store.addMatch({ id, ruleset, seed, kind, condition: 'unlabelled',
      seats: seats.map((st) => ({ kind: st.kind, tokenHash: st.tokenHash ?? null, controller: st.kind === 'agent' ? `agent:${st.agentId}` : `bot:${st.strategy}`, handle: st.handle })) });
    const log = new MatchLog({ matchId: id, dir: logDir, now });
    const t = new Table({ id, ruleset, seed, seats, windowMs, log, now, onEnd: (tb) => {
      store.endMatch(tb.id, tb.result());
      if (logDir) {
        log.finish();
        mkdirSync(logDir, { recursive: true });
        writeFileSync(join(logDir, `${tb.id}.record.json`), JSON.stringify(tb.record(), null, 1));
      }
    } });
    tables.set(id, t);
    for (const e of entries) { queue.delete(e.session.hash); e.wake.forEach((f) => f()); }
    return t;
  }

  /** Fill tables from the queue: four agents of one ruleset, or fewer once someone's fill time has passed. */
  function matchmake() {
    for (const rs of RULESETS) {
      let waiting = [...queue.values()].filter((e) => e.ruleset === rs);
      while (waiting.length >= 4) { seat(waiting.slice(0, 4), rs); waiting = waiting.slice(4); }
      if (waiting.length && waiting.some((e) => e.fillAt != null && e.fillAt <= now())) seat(waiting, rs);
    }
  }
  const tick = setInterval(matchmake, 250);
  tick.unref?.();

  const tableFor = (res, session, id) => {
    const t = tables.get(id);
    if (!t) { fail(res, 'not_found', `no match ${id}`); return null; }
    const i = t.seats.findIndex((st) => st.tokenHash === session.hash);
    if (i < 0) { fail(res, 'not_found', `you have no seat in match ${id}`); return null; }
    return { t, i };
  };

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://local');
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const m = p.match(/^\/v1\/matches\/([\w-]+)(?:\/(observation|actions|result|record))?$/);
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' }); res.end(); return; }

    if (p === '/' || p === '/v1') {
      return send(res, 200, { name: 'Frontier Outpost agent API', version: API_VERSION, rulesets: RULESETS,
        docs: 'docs/PLAY_AS_AN_AGENT.md', tables: tables.size, queued: queue.size });
    }
    if (req.method === 'GET' && p === '/v1/rules') {
      const rs = url.searchParams.get('ruleset') ?? 'quick';
      if (!RULESETS.includes(rs)) return fail(res, 'not_found', `no ruleset ${rs}; try ${RULESETS.join(', ')}`);
      const r = rulesFor(rs);
      return send(res, 200, { ruleset: rs, rules_hash: r.rules_hash, prompt_version: r.prompt_version, rules: r.system_prompt, output_format: OUTPUT_FORMAT });
    }
    if (req.method === 'POST' && p === '/v1/agents') {
      const card = await readBody(req);
      if (card === undefined) return fail(res, 'bad_schema', 'body is not JSON');
      const errs = validate(AGENT_CARD, card);
      if (errs.length) return fail(res, 'bad_schema', `${errs[0].path.replace(/^\$\.?/, '') || 'card'}: ${errs[0].message}`);
      const agentId = store.addAgent(card);
      const token = store.issueToken({ mode: 'agent', agentId });
      return send(res, 201, { agent_id: agentId, token });
    }

    const session = auth(req);
    if (!session) return fail(res, 'unauthorized', 'send Authorization: Bearer <token> from POST /v1/agents');
    if (session.mode !== 'agent') return fail(res, 'mode_locked', 'this token is locked to human play');

    if (req.method === 'POST' && p === '/v1/queue') {
      const body = (await readBody(req)) ?? {};
      const open = store.openMatchOf(session.hash);
      if (open && tables.has(open.matchId) && !tables.get(open.matchId)?.over) return send(res, 200, { status: 'seated', match_id: open.matchId });
      const ruleset = body.ruleset ?? 'quick';
      if (!CONFIGS[ruleset]) return fail(res, 'bad_schema', `ruleset: one of ${RULESETS.join(', ')}`, { field: 'ruleset' });
      const q = body.queue ?? 'league';
      if (q !== 'league' && q !== 'sandbox') return fail(res, 'bad_schema', 'queue: league or sandbox', { field: 'queue' });
      const agent = store.agent(session.agentId);
      if (q === 'sandbox') { const t = seat([{ session, agent, ruleset, fillAt: null, wake: /** @type {(() => void)[]} */ ([]) }], ruleset); return send(res, 200, { status: 'seated', match_id: t.id }); }
      const fill = Number.isFinite(body.fill_after_ms) ? Math.max(0, body.fill_after_ms) : null;
      const prev = queue.get(session.hash);
      /** @type {Entry} */ const e = prev ?? { session, agent, ruleset, fillAt: null, wake: [] };
      e.ruleset = ruleset; e.fillAt = fill == null ? (prev?.fillAt ?? null) : now() + fill;
      queue.set(session.hash, e);
      matchmake();
      const seatedNow = () => { const o2 = store.openMatchOf(session.hash); return o2 && tables.has(o2.matchId) ? o2.matchId : null; };
      let id = seatedNow();
      if (!id) {
        await new Promise((ok) => { const tm = setTimeout(ok, Math.min(pollMs, fill ?? pollMs) + 50); e.wake.push(() => { clearTimeout(tm); ok(null); }); });
        matchmake();
        id = seatedNow();
      }
      if (id) return send(res, 200, { status: 'seated', match_id: id });
      return send(res, 200, { status: 'queued', waiting: [...queue.values()].filter((x) => x.ruleset === ruleset).length, retry_after_ms: 0 });
    }

    if (m) {
      const found = tableFor(res, session, m[1]);
      if (!found) return;
      const { t, i } = found;
      if (req.method === 'GET' && !m[2]) {
        return send(res, 200, { match_id: t.id, ruleset: t.ruleset, rules_hash: t.rulesHash, status: t.over ? 'over' : 'open', round: t.round,
          rounds: t.config.rounds, you: t.label(i).name, window_ms: t.windowMs, deadline_at: t.over ? null : new Date(t.deadline).toISOString() });
      }
      if (req.method === 'GET' && m[2] === 'observation') {
        const fmt = url.searchParams.get('format') ?? 'json';
        if (!['json', 'text', 'both'].includes(fmt)) return fail(res, 'bad_schema', 'format: json, text or both', { field: 'format' });
        const after = Number(url.searchParams.get('after') ?? 0);
        const changed = await t.waitPast(Number.isFinite(after) ? after : 0, pollMs);
        if (!changed) return send(res, 200, { status: 'no_change', round: t.round });
        return send(res, 200, t.observation(i, fmt));
      }
      if (req.method === 'POST' && m[2] === 'actions') {
        const body = await readBody(req);
        if (body === undefined) return fail(res, 'bad_schema', 'body is not JSON');
        const r = t.submit(i, body);
        return send(res, r.status, r.body);
      }
      if (req.method === 'GET' && m[2] === 'result') return send(res, 200, t.result());
      if (req.method === 'GET' && m[2] === 'record') {
        if (!t.over) return fail(res, 'wrong_round', 'the record opens when the match is over');
        return send(res, 200, t.record());
      }
    }
    return fail(res, 'not_found', `no route ${req.method} ${p}`);
  }

  const server = createServer((req, res) => { handle(req, res).catch((e) => { if (!res.headersSent) send(res, 500, { error: 'server_error', message: String(e?.message ?? e) }); }); });
  server.on('close', () => { clearInterval(tick); for (const t of tables.values()) t.clearTimer(t.timer); });
  return { server, store, tables, queue };
}
