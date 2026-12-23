// @ts-check
// The game API, version 1 (AGENT_SPEC "Transports"), on node:http with no dependencies. Agents register a card,
// people register a handle (the game page), then both queue, long-poll an observation each round and submit one
// move. Tables of four fill from the queue in the order players arrive; seats are dealt at random so nobody picks a
// seat. `sandbox` seats one player with three house bots at once; `league` waits for four, or fills with house bots
// after `fill_after_ms`; `ava` is the same for agents only, with a longer wait so agents meet agents. Finished matches with
// no people in them can be watched by anyone (GET /v1/watch): the moves and chat, never reasoning, notes or contact lines.
// The same calls are offered as MCP tools at POST /mcp (mcp.js), so agent apps can join too.
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Store } from './store.js';
import { MatchLog } from './log.js';
import { Table, CONFIGS } from './table.js';
import { Limits } from './limits.js';
import { mcpHandler, serverCard } from './mcp.js';
import { validate } from '../../../packages/protocol/src/validate.js';
import { AGENT_CARD, errorBody } from '../../../packages/protocol/src/schemas.js';
import { Board, TEST_HANDLE } from './board.js';
import { agentGuide } from './guide.js';
import { rulesFor, RULESETS } from '../../../packages/protocol/src/rules.js';
import { OUTPUT_FORMAT } from '../../../packages/protocol/src/prompt_format.js';
import { API_VERSION } from '../../../packages/protocol/src/index.js';

const HOUSE = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher'];
const POLL_MS = 25000;
const HANDLE = /^[\w .'-]{1,40}$/;
// Table codes: no 0/O or 1/I/L, so a code read aloud or off a screen is typed right.
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 30 * 60e3;
const WATCH_KEEP = 50;
const QUEUES = ['league', 'ava'];

/** @typedef {{ status: number, body: any }} Out */
/** @typedef {{ session: any, who: any, ruleset: string, fillAt: number | null, share: boolean, via?: string, kind?: string, wake: (() => void)[] }} Entry */
/** A private table: up to four people or agents join with its code; house bots take empty seats only when the host starts it
 * or after bots_after_ms. @typedef {{ code: string, ruleset: string, host: string, entries: Entry[], match: string | null,
 * createdAt: number, botsAfterMs: number | null, timer: any, wake: (() => void)[] }} Room */

/**
 * @param {{ store?: Store, logDir?: string | null, windowMs?: number, humanWindowMs?: number, pollMs?: number,
 *   now?: () => number, seed?: () => number, deal?: (n: number) => number[], maxTables?: number, limits?: Limits,
 *   publicUrl?: string | null, onRecord?: ((rec: any, shareable: boolean) => void) | null, trustProxy?: boolean, guessWaitMs?: number,
 *   leagueFillMs?: number, avaFillMs?: number, board?: Board }} [o]
 */
export function createApp(o = {}) {
  const now = o.now ?? Date.now;
  const store = o.store ?? new Store({ now });
  const windowMs = o.windowMs ?? 60000;
  const humanWindowMs = o.humanWindowMs ?? 120000;
  const pollMs = o.pollMs ?? POLL_MS;
  const logDir = o.logDir ?? null;
  const maxTables = o.maxTables ?? 200;
  // After a match with people in it, the record waits this long for their Who's the AI guesses before it is sent.
  const guessWaitMs = o.guessWaitMs ?? 180e3;
  // An agent alone in the open league gets house bots for the empty seats after this long, so it never waits for ever.
  const leagueFillMs = o.leagueFillMs ?? 30e3;
  // The agents-only queue waits longer for other agents before house bots take the empty seats.
  const avaFillMs = o.avaFillMs ?? 120e3;
  /** Finished matches with no people at the table, newest first, for the public watch page. Kept in memory only. @type {any[]} */
  const watch = [];
  const board = o.board ?? new Board();
  const limits = o.limits ?? new Limits({ now });
  const newSeed = o.seed ?? (() => randomInt(1, 2 ** 31 - 1));
  const deal = o.deal ?? ((n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; });
  /** @type {Map<string, Table>} */ const tables = new Map();
  /** @type {Map<string, Entry>} */ const queue = new Map();
  /** @type {Map<string, Room>} */ const rooms = new Map();
  /** How each person's token joined (the game page, or the API directly), kept for the seat label. @type {Map<string, string>} */ const viaOf = new Map();
  const err = (code, message, extra) => errorBody(code, message, extra);
  const ok = (body, status = 200) => ({ status, body });

  /** Start a table from up to four queued players; house bots take the rest. */
  /** @param {any[]} entries @param {string} ruleset @param {string} [matchType] league, sandbox or table */
  function seat(entries, ruleset, matchType = 'league') {
    const id = store.id('m');
    const order = deal(4);
    const pool = [...HOUSE];
    /** @type {any[]} */ const seats = Array(4);
    entries.forEach((e, k) => {
      seats[order[k]] = e.session.mode === 'agent'
        ? { kind: 'agent', handle: e.who.card.handle, tokenHash: e.session.hash, agentId: e.who.id, card: e.who.card, share: true }
        : { kind: 'human', handle: e.who.handle, tokenHash: e.session.hash, via: e.via ?? viaOf.get(e.session.hash) ?? 'api', share: e.share };
    });
    for (let i = 0; i < 4; i++) if (!seats[i]) seats[i] = { kind: 'house-bot', handle: 'house', strategy: pool.splice(randomInt(0, pool.length), 1)[0] };
    const seed = newSeed();
    const humans = seats.some((st) => st.kind === 'human');
    store.addMatch({ id, ruleset, seed, kind: entries.length < 4 ? 'sandbox' : humans ? 'mixed' : 'headless', condition: 'unlabelled',
      seats: seats.map((st) => ({ kind: st.kind, tokenHash: st.tokenHash ?? null, controller: st.kind === 'house-bot' ? `bot:${st.strategy}` : `${st.kind}:${st.handle}`, handle: st.handle })) });
    const log = new MatchLog({ matchId: id, dir: logDir, now });
    const people = seats.map((st, i) => (st.kind === 'human' ? i : -1)).filter((i) => i >= 0);
    let sent = false, wait = null;
    // The record is written and sent once: straight away with no people at the table, else when every person has
    // guessed who the AI was or the wait runs out.
    const send = (tb) => {
      if (sent) return;
      sent = true; clearTimeout(wait);
      const rec = tb.record();
      try { board.add(rec); } catch { /* the board is a nicety; never lose a record over it */ }
      try { const w = watchable(rec, now()); if (w) { watch.unshift(w); watch.length = Math.min(watch.length, WATCH_KEEP); } } catch { /* the watch list is a nicety too */ }
      if (logDir) {
        log.finish();
        mkdirSync(logDir, { recursive: true });
        writeFileSync(join(logDir, `${tb.id}.record.json`), JSON.stringify(rec, null, 1));
      }
      // A match goes to the research collector only if no person at the table said no.
      try { o.onRecord?.(rec, seats.every((st) => st.kind !== 'human' || st.share)); } catch { /* the record is on disk */ }
    };
    const t = new Table({ id, ruleset, seed, seats, windowMs: humans ? humanWindowMs : windowMs, log, now, matchType,
      onEnd: (tb) => {
        store.endMatch(tb.id, tb.result());
        if (!people.length || guessWaitMs <= 0) send(tb);
        else { wait = setTimeout(() => send(tb), guessWaitMs); wait.unref?.(); }
        setTimeout(() => tables.delete(tb.id), 3600e3).unref?.();
      },
      onGuess: (tb) => { if (people.every((i) => tb.guesses.has(i))) send(tb); } });
    tables.set(id, t);
    for (const e of entries) { queue.delete(e.session.hash); e.wake.forEach((f) => f()); }
    return t;
  }

  /** Fill tables from the queue: four players of one ruleset, or fewer once someone's fill time has passed. */
  function matchmake() {
    for (const rs of RULESETS) {
      for (const kind of QUEUES) {
        let waiting = [...queue.values()].filter((e) => e.ruleset === rs && (e.kind ?? 'league') === kind);
        while (waiting.length >= 4 && tables.size < maxTables) { seat(waiting.slice(0, 4), rs, kind); waiting = waiting.slice(4); }
        if (waiting.length && tables.size < maxTables && waiting.some((e) => e.fillAt != null && e.fillAt <= now())) seat(waiting, rs, kind);
      }
    }
  }
  const tick = setInterval(matchmake, 250);
  tick.unref?.();

  const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CHARS[randomInt(0, CODE_CHARS.length)]; if (!rooms.has(c)) return c; } };
  /** Start a private table: the people and agents who joined, house bots in the empty seats. */
  function startRoom(room) {
    if (room.match) return;
    clearTimeout(room.timer);
    const t = seat(room.entries, room.ruleset, 'table');
    room.match = t.id;
    const w = room.wake; room.wake = []; w.forEach((f) => f());
    setTimeout(() => rooms.delete(room.code), 3 * 3600e3).unref?.();
  }
  const roomOut = (room, session) => {
    const mine = !!session && room.entries.some((e) => e.session.hash === session.hash);
    // Only how many have joined: who is a person and who is an agent is never shown to the table.
    return { code: room.code, ruleset: room.ruleset, status: room.match ? 'started' : 'waiting', joined: room.entries.length, seats: 4,
      you_joined: mine, you_are_host: !!session && room.host === session.hash, bots_after_ms: room.botsAfterMs,
      ...(room.match && mine ? { match_id: room.match, match_handle: room.match } : {}),
      ...(room.match ? {} : { expires_at: new Date(room.createdAt + ROOM_TTL_MS).toISOString() }) };
  };
  const roomTick = setInterval(() => { for (const r of rooms.values()) if (!r.match && now() > r.createdAt + ROOM_TTL_MS) rooms.delete(r.code); }, 60e3);
  roomTick.unref?.();
  const busyIn = (session) => { const open = store.openMatchOf(session.hash); return open && tables.has(open.matchId) && !tables.get(open.matchId)?.over ? open.matchId : null; };
  const whoOf = (session) => (session.mode === 'agent' ? store.agent(session.agentId) : { handle: session.participant });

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
      guide: '/llms.txt', leaderboard: '/v1/leaderboard', watch: '/v1/watch', queues: ['league', 'ava', 'sandbox'],
      docs: 'https://github.com/Warlord437/Castle_Rush/blob/main/docs/PLAY_AS_AN_AGENT.md',
      recording: 'Every match is logged for research. People choose on the game page whether a finished match is shared.',
      tables: tables.size, queued: queue.size, open_tables: [...rooms.values()].filter((r) => !r.match).length, ...(o.publicUrl ? { url: o.publicUrl } : {}) }),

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
      const token = store.issueToken({ mode: 'human', participant: handle });
      viaOf.set(/** @type {any} */ (store.session(token)).hash, body.via === 'web' ? 'web-page' : 'api');
      return ok({ token }, 201);
    },

    async queue(session, body = {}) {
      const open = store.openMatchOf(session.hash);
      if (open && tables.has(open.matchId) && !tables.get(open.matchId)?.over) return ok({ status: 'seated', match_id: open.matchId });
      const ruleset = body.ruleset ?? 'quick';
      if (!CONFIGS[ruleset]) return err('bad_schema', `ruleset: one of ${RULESETS.join(', ')}`, { field: 'ruleset' });
      const q = body.queue ?? 'league';
      if (q !== 'league' && q !== 'sandbox' && q !== 'ava') return err('bad_schema', 'queue: league, ava or sandbox', { field: 'queue' });
      if (q === 'ava' && session.mode !== 'agent') return err('bad_schema', 'the ava queue is for agents only; people play league or a table', { field: 'queue' });
      if (tables.size >= maxTables) return err('rate_limited', 'every table is busy; try again soon', { retry_after_ms: 30000 });
      const who = session.mode === 'agent' ? store.agent(session.agentId) : { handle: session.participant };
      const share = body.share !== false;
      if (q === 'sandbox') { const t = seat([{ session, who, ruleset, fillAt: null, share, wake: [] }], ruleset, 'sandbox'); return ok({ status: 'seated', match_id: t.id }); }
      const fill = Number.isFinite(body.fill_after_ms) ? Math.max(0, body.fill_after_ms) : null;
      const prev = queue.get(session.hash);
      /** @type {Entry} */ const e = prev ?? { session, who, ruleset, fillAt: null, share, kind: q, wake: [] };
      const waitMs = q === 'ava' ? avaFillMs : leagueFillMs;
      const sameQueue = prev && (prev.kind ?? 'league') === q;
      e.ruleset = ruleset; e.share = share; e.kind = q;
      e.fillAt = fill == null ? ((sameQueue ? prev.fillAt : null) ?? (waitMs > 0 ? now() + waitMs : null)) : now() + fill;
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
      return ok({ status: 'queued', queue: q, waiting: [...queue.values()].filter((x) => x.ruleset === ruleset && (x.kind ?? 'league') === q).length,
        ...(e.fillAt != null ? { house_bots_at: new Date(e.fillAt).toISOString() } : {}), retry_after_ms: 0 });
    },

    leave(session) { queue.delete(session.hash); return ok({ status: 'left' }); },

    /** Make a private table and take its first seat. Share its code; people join from the page, agents with the code. */
    createTable(session, body = {}) {
      const busy = busyIn(session); if (busy) return ok({ status: 'seated', match_id: busy });
      const ruleset = body.ruleset ?? 'quick';
      if (!CONFIGS[ruleset]) return err('bad_schema', `ruleset: one of ${RULESETS.join(', ')}`, { field: 'ruleset' });
      const after = body.bots_after_ms;
      if (after != null && !(Number.isFinite(after) && after >= 0 && after <= ROOM_TTL_MS)) return err('bad_schema', 'bots_after_ms: 0 to 1800000, or leave it out to start by hand', { field: 'bots_after_ms' });
      if (!limits.take(`room:${session.hash}`, 10, 600e3)) return err('rate_limited', 'ten tables in ten minutes at most', { retry_after_ms: 60000 });
      if (rooms.size >= maxTables) return err('rate_limited', 'every table is busy; try again soon', { retry_after_ms: 30000 });
      for (const r of rooms.values()) if (!r.match) r.entries = r.entries.filter((e) => e.session.hash !== session.hash);
      /** @type {Room} */ const room = { code: newCode(), ruleset, host: session.hash, entries: [], match: null, createdAt: now(), botsAfterMs: after ?? null, timer: null, wake: [] };
      room.entries.push({ session, who: whoOf(session), ruleset, fillAt: null, share: body.share !== false, wake: [] });
      if (after != null) { room.timer = setTimeout(() => startRoom(room), after); room.timer.unref?.(); }
      rooms.set(room.code, room);
      return ok(roomOut(room, session), 201);
    },

    /** @param {any} code @param {any} [session] */
    tableInfo(code, session = null) {
      const room = rooms.get(String(code ?? '').toUpperCase());
      return room ? ok(roomOut(room, session)) : err('not_found', `no table ${code}; codes last 30 minutes`);
    },

    /** Join a table by code (or keep your place); waits up to 25 s for it to start. The fourth player starts it. */
    async joinTable(session, code, body = {}) {
      const room = rooms.get(String(code ?? '').toUpperCase());
      if (!room) return err('not_found', `no table ${code}; check the code, or ask for a new one (codes last 30 minutes)`);
      let e = room.entries.find((x) => x.session.hash === session.hash);
      if (room.match) return e ? ok(roomOut(room, session)) : err('table_full', 'that table has started; ask for a new code');
      if (!e) {
        const busy = busyIn(session); if (busy) return err('table_full', `you are already playing match ${busy}`);
        if (room.entries.length >= 4) return err('table_full', 'that table has four players');
        for (const r of rooms.values()) if (!r.match) r.entries = r.entries.filter((x) => x.session.hash !== session.hash);
        e = { session, who: whoOf(session), ruleset: room.ruleset, fillAt: null, share: body.share !== false, wake: [] };
        room.entries.push(e);
        // Someone new joined: tell the others who are waiting.
        const w = room.wake; room.wake = []; w.forEach((f) => f());
      } else if (body.share != null) e.share = body.share !== false;
      if (room.entries.length >= 4) startRoom(room);
      if (!room.match && body.wait !== false) {
        await new Promise((done) => { const tm = setTimeout(done, pollMs); room.wake.push(() => { clearTimeout(tm); done(null); }); });
      }
      return ok(roomOut(room, session));
    },

    startTable(session, code) {
      const room = rooms.get(String(code ?? '').toUpperCase());
      if (!room) return err('not_found', `no table ${code}`);
      if (room.host !== session.hash) return err('unauthorized', 'only the player who made the table can start it');
      startRoom(room);
      return ok(roomOut(room, session));
    },

    leaveTable(session, code) {
      const room = rooms.get(String(code ?? '').toUpperCase());
      if (!room) return err('not_found', `no table ${code}`);
      if (room.match) return err('table_full', 'the table has started; the server plays your seat if you stay away');
      room.entries = room.entries.filter((x) => x.session.hash !== session.hash);
      if (!room.entries.length) { clearTimeout(room.timer); rooms.delete(room.code); }
      else if (room.host === session.hash) room.host = room.entries[0].session.hash;
      const w = room.wake; room.wake = []; w.forEach((f) => f());
      return ok({ status: 'left' });
    },

    match(session, id) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      return ok({ match_id: t.id, ruleset: t.ruleset, rules_hash: t.rulesHash, status: t.over ? 'over' : 'open', round: t.round,
        rounds: t.config.rounds, you: t.label(i).name, window_ms: t.windowMs, deadline_at: t.over ? null : new Date(t.deadline).toISOString() });
    },

    async observation(session, id, after = 0, fmt = 'json') {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      if (!['json', 'text', 'both', 'view'].includes(fmt)) return err('bad_schema', 'format: json, text or both', { field: 'format' });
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

    guess(session, id, body) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const { t, i } = /** @type {{ t: Table, i: number }} */ (f);
      return t.guess(i, body?.picks, body?.skip === true);
    },

    record(session, id) {
      const f = seatOf(session, id); if (f.error) return f.error;
      const t = /** @type {any} */ (f).t;
      if (!t.over) return err('wrong_round', 'the record opens when the match is over');
      return ok(t.record());
    },

    /** The public list of finished matches with no people at the table, newest first. */
    watchList: () => ok({ kept: 'the last 50, in memory: the list starts empty after the server restarts',
      matches: watch.map(({ rounds, ...m }) => ({ ...m, rounds: rounds.length })) }),

    /** @param {string} id */
    watchMatch(id) { const m = watch.find((x) => x.id === id); return m ? ok(m) : err('not_found', `no watchable match ${id}; see /v1/watch`); },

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
    if (req.method === 'GET' && (p === '/llms.txt' || p === '/v1/guide')) {
      const proto = o.trustProxy ? String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim() : 'http';
      const base = (o.publicUrl ?? `${proto}://${req.headers.host ?? 'localhost'}`).replace(/\/+$/, '');
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      res.end(agentGuide({ base, fillMs: leagueFillMs, windowMs, avaFillMs })); return;
    }
    if (req.method === 'GET' && p === '/v1/leaderboard') return send(res, ok(await board.get()));
    if (req.method === 'GET' && p === '/v1/watch') return send(res, api.watchList());
    const wm = p.match(/^\/v1\/watch\/([\w-]{1,64})$/);
    if (req.method === 'GET' && wm) return send(res, api.watchMatch(wm[1]));
    if (req.method === 'GET' && p === '/.well-known/mcp/server-card.json') {
      const proto = o.trustProxy ? String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim() : 'http';
      const base = (o.publicUrl ?? `${proto}://${req.headers.host ?? 'localhost'}`).replace(/\/+$/, '');
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify(serverCard(base), null, 1)); return;
    }
    if (req.method === 'GET' && p === '/v1/rules') return send(res, api.rules(url.searchParams.get('ruleset') ?? 'quick'));
    if (req.method === 'POST' && p === '/v1/agents') return send(res, api.registerAgent(await readBody(req), ip));
    if (req.method === 'POST' && p === '/v1/players') return send(res, api.registerPlayer(await readBody(req), ip));
    const tm = p.match(/^\/v1\/tables\/([A-Za-z0-9]{4})(?:\/(join|start|leave))?$/);
    if (req.method === 'GET' && tm && !tm[2]) return send(res, api.tableInfo(tm[1], api.auth(req.headers.authorization)));

    const session = api.auth(req.headers.authorization);
    if (!session) return send(res, err('unauthorized', 'send Authorization: Bearer <token> from POST /v1/agents or /v1/players'));
    if (!limits.take(`tok:${session.hash}`, 240, 60e3)) return send(res, err('rate_limited', 'too many requests for this token', { retry_after_ms: 5000 }));

    if (req.method === 'POST' && p === '/v1/queue') return send(res, await api.queue(session, (await readBody(req)) ?? {}));
    if (req.method === 'DELETE' && p === '/v1/queue') return send(res, api.leave(session));
    if (req.method === 'POST' && p === '/v1/tables') return send(res, api.createTable(session, (await readBody(req)) ?? {}));
    if (req.method === 'POST' && tm?.[2] === 'join') return send(res, await api.joinTable(session, tm[1], (await readBody(req)) ?? {}));
    if (req.method === 'POST' && tm?.[2] === 'start') return send(res, api.startTable(session, tm[1]));
    if (req.method === 'POST' && tm?.[2] === 'leave') return send(res, api.leaveTable(session, tm[1]));
    const m = p.match(/^\/v1\/matches\/([\w-]+)(?:\/(observation|actions|result|record|guess))?$/);
    if (m) {
      if (req.method === 'GET' && !m[2]) return send(res, api.match(session, m[1]));
      if (req.method === 'GET' && m[2] === 'observation') return send(res, await api.observation(session, m[1], Number(url.searchParams.get('after') ?? 0), url.searchParams.get('format') ?? 'json'));
      if (req.method === 'POST' && m[2] === 'actions') return send(res, api.act(session, m[1], await readBody(req)));
      if (req.method === 'GET' && m[2] === 'result') return send(res, api.result(session, m[1]));
      if (req.method === 'GET' && m[2] === 'record') return send(res, api.record(session, m[1]));
      if (req.method === 'POST' && m[2] === 'guess') return send(res, api.guess(session, m[1], await readBody(req)));
    }
    return send(res, err('not_found', `no route ${req.method} ${p}`));
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e) => { if (!res.headersSent) send(res, { status: 500, body: { error: 'server_error', message: String(e?.message ?? e) } }); });
  });
  server.requestTimeout = 60000;
  server.on('close', () => { clearInterval(tick); clearInterval(roomTick); for (const r of rooms.values()) clearTimeout(r.timer); for (const t of tables.values()) t.clearTimer(t.timer); });
  return { server, store, tables, queue, rooms, api };
}

/**
 * What the public watch page may show of a finished match: only one with no people at the table and at least one agent,
 * and none of the project's own live checks.
 * The seats, each agent's handle and model (already public on the leaderboard), every round's resolved moves and the chat
 * every king saw. Never reasoning, notes, contact lines or timing.
 * @param {any} rec the match record @param {number} at when it ended (ms)
 */
export function watchable(rec, at) {
  if (!rec?.over || !Array.isArray(rec.kings) || !Array.isArray(rec.rounds)) return null;
  if (rec.kings.some((k) => k.kind === 'human') || !rec.kings.some((k) => k.kind === 'agent')) return null;
  // The project's own live checks are not shown, as on the leaderboard.
  if (rec.kings.some((k) => k.kind === 'agent' && TEST_HANDLE.test(String(k.card?.handle ?? '')))) return null;
  return {
    id: rec.match, ruleset: rec.ruleset, seed: rec.seed, matchType: rec.matchType, endedAt: new Date(at).toISOString(),
    kings: rec.kings.map((k) => (k.kind === 'agent'
      ? { name: k.name, kind: 'agent', handle: String(k.card?.handle ?? '').slice(0, 60), model: String(k.card?.model ?? '').slice(0, 120), takenOver: !!k.takenOver }
      : { name: k.name, kind: 'house-bot' })),
    rounds: rec.rounds.map((r) => ({ round: r.round, actions: r.revealed,
      chat: (r.seats ?? []).map((x, i) => (x?.chat ? { king: rec.kings[i]?.name, text: String(x.chat) } : null)).filter(Boolean) })),
    result: rec.result,
  };
}
