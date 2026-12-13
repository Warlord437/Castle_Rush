// Frontier Outpost game server. Zero dependencies: node:http + Server-Sent Events.
//
// Everyone joins through POST /api/join and picks a play mode ONCE:
//   mode "human": play yourself in the browser
//   mode "agent": your AI agent plays through the HTTP API
// The mode is bound to the session token and cannot be changed (409 mode_locked).
// Humans and agents then use the SAME endpoints, the SAME observation and the SAME round deadline.
// The server never tells other players which mode a seat uses (blind condition).
//
// Env: PORT, ROUND_MS, LOBBY_WAIT_MS, HOUSE_SEATS (comma list of bots or LLM specs), CONDITION, LOG_DIR

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize as normPath } from 'node:path';
import { randomBytes } from 'node:crypto';
import { V0 } from '../src/engine/config.js';
import { createMatch, step, observe } from '../src/engine/engine.js';
import { obsToText } from '../src/engine/text.js';
import { rulesPrompt, PROMPT_VERSION } from '../src/agents/rules.js';
import { makeController } from '../src/match/controllers.js';
import { makeLogger, newMatchId } from '../src/telemetry/log.js';

const PORT = +(process.env.PORT ?? 8080);
const ROUND_MS = +(process.env.ROUND_MS ?? 20000);
const LOBBY_WAIT_MS = +(process.env.LOBBY_WAIT_MS ?? 20000);
const HOUSE_SEATS = (process.env.HOUSE_SEATS ?? 'raider,guardian,forager').split(',').map((s) => s.trim()).filter(Boolean);
const LOG_DIR = process.env.LOG_DIR ?? 'logs/live';
const CONFIG = { ...V0, condition: process.env.CONDITION ?? V0.condition };
const SEATS = 4;
const WEB_DIR = new URL('../web/', import.meta.url).pathname;
const SRC_DIR = new URL('../src/', import.meta.url).pathname;

const sessions = new Map(); // token -> { token, mode, label, matchId, seat }
const matches = new Map();  // matchId -> match
let lobby = null;

// ---------- matches ----------

function newLobby() {
  return { id: newMatchId(), status: 'lobby', members: [], createdAt: Date.now(), startAt: null, timer: null, streams: new Set() };
}

function joinLobby(sess) {
  if (!lobby) lobby = newLobby();
  const m = lobby;
  m.members.push(sess);
  sess.matchId = m.id;
  matches.set(m.id, m);
  if (!m.startAt) {
    m.startAt = Date.now() + LOBBY_WAIT_MS;
    m.timer = setTimeout(() => startMatch(m), LOBBY_WAIT_MS);
  }
  if (m.members.length >= SEATS) { clearTimeout(m.timer); startMatch(m); }
  broadcast(m);
}

function startMatch(m) {
  if (m.status !== 'lobby') return;
  if (lobby === m) lobby = null;
  const seed = randomBytes(4).readUInt32LE();
  // Shuffle seat order so joining first never means the same corner.
  const people = m.members.slice(0, SEATS);
  const house = HOUSE_SEATS.slice(0, SEATS - people.length);
  while (people.length + house.length < SEATS) house.push('forager');
  const controllers = [
    ...people.map((sess) => ({ kind: sess.mode, controller: sess.mode === 'human' ? 'human:web' : `agent:external:${sess.label}`, sess })),
    ...house.map((spec, k) => ({ ...makeController(spec, CONFIG, seed + k) })),
  ];
  for (let i = controllers.length - 1; i > 0; i--) { const j = randomBytes(1)[0] % (i + 1); [controllers[i], controllers[j]] = [controllers[j], controllers[i]]; }
  m.state = createMatch({ config: CONFIG, seed, seats: controllers.map(({ kind, controller }) => ({ kind, controller })) });
  m.controllers = controllers;
  controllers.forEach((c, i) => { if (c.sess) c.sess.seat = m.state.players[i].id; });
  m.logger = makeLogger(LOG_DIR, m.id);
  m.logger.write({
    t: 'match_start', version: CONFIG.version, condition: CONFIG.condition, seed, config: CONFIG, promptVersion: PROMPT_VERSION,
    roundMs: ROUND_MS, seats: m.state.players.map((p) => ({ id: p.id, name: p.name, kind: p.kind, controller: p.controller })),
  });
  m.status = 'playing';
  beginRound(m);
}

function beginRound(m) {
  m.pending = {};
  m.submittedAt = {};
  m.traces = {};
  m.roundStart = Date.now();
  m.deadline = m.roundStart + ROUND_MS;
  const roundNo = m.state.round;
  // House controllers (bots or house LLM agents) receive exactly the same observation.
  m.state.players.forEach((p, i) => {
    const c = m.controllers[i];
    if (c.sess) return;
    c.act(observe(m.state, p.id)).then(({ action, trace }) => {
      if (m.status !== 'playing' || m.state.round !== roundNo) return; // too late, counts as no action
      submit(m, p.id, action, trace);
    });
  });
  m.roundTimer = setTimeout(() => resolveRound(m), ROUND_MS);
  broadcast(m);
  wakeWaiters(m);
}

function submit(m, pid, action, trace) {
  m.pending[pid] = action;
  m.submittedAt[pid] = Date.now() - m.roundStart;
  if (trace) m.traces[pid] = trace;
  if (Object.keys(m.pending).length === m.state.players.length) {
    clearTimeout(m.roundTimer);
    setImmediate(() => resolveRound(m));
  }
}

function resolveRound(m) {
  if (m.status !== 'playing') return;
  const before = m.state;
  if (m.resolvingRound === before.round) return;
  m.resolvingRound = before.round;
  const out = step(before, m.pending);
  m.logger.write({
    t: 'round', round: out.state.round,
    actions: Object.fromEntries(before.players.map((p) => [p.id, {
      raw: m.pending[p.id] ?? null, effective: out.effective[p.id], submittedMs: m.submittedAt[p.id] ?? null, trace: m.traces[p.id],
    }])),
    events: out.events, chat: out.chat,
    state: out.state.players.map(({ id, x, y, food, stunned }) => ({ id, x, y, food, stunned })),
  });
  m.state = out.state;
  if (m.state.over) {
    m.status = 'over';
    m.logger.write({ t: 'match_end', scores: Object.fromEntries(m.state.players.map((p) => [p.id, p.food])) });
    broadcast(m);
    wakeWaiters(m);
    return;
  }
  beginRound(m);
}

// ---------- views ----------

function view(sess) {
  const m = matches.get(sess.matchId);
  const base = { mode: sess.mode, matchId: sess.matchId };
  if (!m) return { ...base, status: 'none' };
  if (m.status === 'lobby') return { ...base, status: 'lobby', players: m.members.length, seats: SEATS, startsInMs: Math.max(0, m.startAt - Date.now()) };
  const obs = observe(m.state, sess.seat);
  return {
    ...base, status: m.status, seat: sess.seat, obs,
    deadlineInMs: m.status === 'playing' ? Math.max(0, m.deadline - Date.now()) : 0,
    submitted: m.status === 'playing' ? m.pending[sess.seat] ?? null : null,
  };
}

function broadcast(m) {
  for (const res of m.streams) {
    const sess = res.sess;
    res.write(`event: state\ndata: ${JSON.stringify(view(sess))}\n\n`);
  }
}

// Long-poll waiters for agents: resolve when the round changes or the match ends.
const waiters = new Map(); // matchId -> Set<fn>
function wakeWaiters(m) {
  const set = waiters.get(m.id);
  if (!set) return;
  waiters.delete(m.id);
  for (const fn of set) fn();
}

// ---------- http ----------

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((resolve) => {
  let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e5) req.destroy(); });
  req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch { resolve(null); } });
});
const auth = (req, url, body) => sessions.get(body?.token ?? url.searchParams.get('token') ?? (req.headers.authorization ?? '').replace(/^Bearer /, ''));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization' });
    return res.end();
  }

  // Choose a play mode. Locked for the life of the token.
  if (path === '/api/join' && req.method === 'POST') {
    const body = await readBody(req);
    if (!body || !['human', 'agent'].includes(body.mode)) return json(res, 400, { error: 'mode must be "human" or "agent"' });
    const existing = body.token && sessions.get(body.token);
    if (existing) {
      if (existing.mode !== body.mode) return json(res, 409, { error: 'mode_locked', mode: existing.mode, message: `This session plays as ${existing.mode}. The mode cannot be changed.` });
      const m = matches.get(existing.matchId);
      if (!m || m.status === 'over') joinLobby(existing); // play again, same locked mode
      return json(res, 200, { token: existing.token, ...view(existing) });
    }
    const sess = { token: randomBytes(16).toString('hex'), mode: body.mode, label: String(body.label ?? 'anonymous').slice(0, 40).replace(/[^\w.-]/g, '_'), matchId: null, seat: null };
    sessions.set(sess.token, sess);
    joinLobby(sess);
    return json(res, 200, { token: sess.token, ...view(sess) });
  }

  if (path === '/api/rules') return json(res, 200, { version: CONFIG.version, promptVersion: PROMPT_VERSION, roundMs: ROUND_MS, rules: rulesPrompt(CONFIG) });

  // Agents: GET /api/observe?token=...&after=<round>&format=text  (long-polls up to 25s for a new round)
  if (path === '/api/observe' && req.method === 'GET') {
    const sess = auth(req, url);
    if (!sess) return json(res, 401, { error: 'unknown token' });
    const after = url.searchParams.has('after') ? +url.searchParams.get('after') : null;
    const send = () => {
      const v = view(sess);
      if (url.searchParams.get('format') === 'text' && v.obs) v.text = obsToText(v.obs);
      json(res, 200, v);
    };
    const m = matches.get(sess.matchId);
    const ready = () => !m || m.status === 'over' || (m.status === 'playing' && (after === null || m.state.round > after));
    if (ready()) return send();
    let done = false;
    const fire = () => { if (!done) { done = true; send(); } };
    if (!waiters.has(m.id)) waiters.set(m.id, new Set());
    waiters.get(m.id).add(fire);
    setTimeout(fire, 25000);
    return;
  }

  // Everyone: POST /api/act {token, action:{act,...,say}}. May be resent to change your mind before the deadline.
  if (path === '/api/act' && req.method === 'POST') {
    const body = await readBody(req);
    const sess = auth(req, url, body);
    if (!sess) return json(res, 401, { error: 'unknown token' });
    const m = matches.get(sess.matchId);
    if (!m || m.status !== 'playing') return json(res, 409, { error: 'no round in progress' });
    if (!body.action || typeof body.action !== 'object') return json(res, 400, { error: 'action object required' });
    submit(m, sess.seat, body.action);
    return json(res, 200, { ok: true, round: m.state.round + 1 });
  }

  // Post-match survey: who did you think was human, how much did you trust them.
  if (path === '/api/survey' && req.method === 'POST') {
    const body = await readBody(req);
    const sess = auth(req, url, body);
    if (!sess) return json(res, 401, { error: 'unknown token' });
    const m = matches.get(sess.matchId);
    if (!m?.logger) return json(res, 409, { error: 'no finished match' });
    m.logger.write({ t: 'survey', seat: sess.seat, mode: sess.mode, answers: body.answers ?? {} });
    return json(res, 200, { ok: true });
  }

  // Humans: live updates over Server-Sent Events.
  if (path === '/api/stream') {
    const sess = auth(req, url);
    if (!sess) return json(res, 401, { error: 'unknown token' });
    const m = matches.get(sess.matchId);
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.sess = sess;
    res.write(`event: state\ndata: ${JSON.stringify(view(sess))}\n\n`);
    if (m) { m.streams.add(res); req.on('close', () => m.streams.delete(res)); }
    return;
  }

  // Static files: the web client from /web, and the shared engine modules from /src.
  const root = path.startsWith('/src/') ? SRC_DIR : WEB_DIR;
  const rel = path.startsWith('/src/') ? path.slice(5) : (path === '/' ? 'index.html' : path);
  const file = normPath(join(root, rel));
  if (!file.startsWith(root)) return json(res, 403, { error: 'forbidden' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch { json(res, 404, { error: 'not found' }); }
});

server.listen(PORT, () => console.log(`Frontier Outpost on http://localhost:${PORT}  (round ${ROUND_MS}ms, lobby wait ${LOBBY_WAIT_MS}ms, house seats: ${HOUSE_SEATS.join(', ')}, condition: ${CONFIG.condition})`));
