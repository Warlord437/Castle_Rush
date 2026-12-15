// @ts-check
// Online play for the page: make or join a table on the game server by its code, then play a seat there. People,
// agents and (only in seats nobody took) house bots share one match. The page draws the same view model the
// server builds for every seat, so the board, options and help work exactly as in a local match.
import { CONFIGS, RULESETS } from './game.js';
import { board, LORD } from '../../../packages/engine/engine_v1.js';
import { NAMES } from '../../../packages/engine/view.js';
import { RULES } from '../../../packages/protocol/src/rules.generated.js';

export const DEFAULT_SERVER = 'https://frontier-outpost.onrender.com';
const PACT = { NON_AGGRESSION: 'non_aggression', TRUCE: 'truce', JOINT_CLAIM: 'joint_claim' };

/** The game server: ?server= on the page address if it is https (or this computer), else the public server. */
export function serverFrom(search = '') {
  let s = null;
  try { s = new URLSearchParams(search).get('server'); } catch { /* no address */ }
  if (s && /^(https:\/\/[A-Za-z0-9.-]+(:\d+)?|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)\/?$/.test(s)) return s.replace(/\/+$/, '');
  return DEFAULT_SERVER;
}
/** A table code from ?table= on the page address, if it looks like one. */
export function tableFrom(search = '') {
  try { const t = (new URLSearchParams(search).get('table') ?? '').toUpperCase(); return /^[A-Z2-9]{4}$/.test(t) ? t : null; } catch { return null; }
}

/** Talks to the game server for one person: a token, then tables and one match. */
export class OnlineClient {
  /** @param {{ server: string, fetchImpl?: typeof fetch }} o */
  constructor({ server, fetchImpl }) {
    this.server = server.replace(/\/+$/, '');
    this.fetch = fetchImpl ?? ((url, init) => fetch(url, init));
    /** @type {string|null} */ this.token = null;
  }

  /** @returns {Promise<{ status: number, body: any }>} */
  async api(method, path, body) {
    let r;
    try {
      r = await this.fetch(`${this.server}${path}`, {
        method, headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch { return { status: 0, body: { error: 'offline', message: 'The game server did not answer. It may be waking up; try again in a minute.' } }; }
    let data = null;
    try { data = await r.json(); } catch { data = { error: 'bad_reply', message: `The game server answered ${r.status}.` }; }
    if (data?.error === 'not_found' && /^no route/.test(data.message ?? '')) data = { ...data, message: 'The game server is being updated and cannot hold tables yet. Try again in a few minutes.' };
    return { status: r.status, body: data };
  }

  /** Wake the server (a free host sleeps when idle) and get a seat token for this person. */
  async register() {
    if (this.token) return;
    const r = await this.api('POST', '/v1/players', { handle: 'web player', via: 'web' });
    if (r.status !== 201) throw new Error(r.body?.message ?? 'Could not reach the game server.');
    this.token = r.body.token;
  }

  async create({ ruleset, share }) {
    await this.register();
    const r = await this.api('POST', '/v1/tables', { ruleset, share });
    if (r.status !== 201) throw new Error(r.body?.message ?? 'Could not make a table.');
    return r.body;
  }

  /** One wait for the table (the server holds it up to 25 s); returns the table's state. */
  async join(code, { share, wait = true }) {
    await this.register();
    const r = await this.api('POST', `/v1/tables/${encodeURIComponent(code)}/join`, { share, wait });
    if (r.status !== 200) throw new Error(r.body?.message ?? 'Could not join that table.');
    return r.body;
  }

  async start(code) {
    const r = await this.api('POST', `/v1/tables/${encodeURIComponent(code)}/start`, {});
    if (r.status !== 200) throw new Error(r.body?.message ?? 'Could not start the table.');
    return r.body;
  }

  async leave(code) { if (this.token) await this.api('POST', `/v1/tables/${encodeURIComponent(code)}/leave`, {}); }
}

/** One seat in a server match, with the same face as LocalGame so the page draws it the same way. */
export class OnlineGame {
  /** @param {{ client: OnlineClient, matchId: string, ruleset: string, code?: string | null }} o */
  constructor({ client, matchId, ruleset, code = null }) {
    this.online = true;
    this.client = client;
    this.matchId = matchId;
    this.code = code;
    this.ruleset = CONFIGS[ruleset] ? ruleset : 'quick';
    this.config = CONFIGS[this.ruleset];
    this.board = board(this.config);
    this.seed = 0;
    this.training = false;
    /** @type {any} */ this.v = null;
    /** @type {any} */ this.final = null;
    /** @type {any} */ this.rec = null;
    /** @type {any} */ this.reveal = null;
    this.sent = 0; // the round whose move the server holds
  }

  get over() { return this.v?.status === 'over'; }
  get rules() { return RULES.rulesets[this.ruleset]?.card ?? RULES.rulesets.quick.card; }
  view() { return structuredClone(this.v); }
  /** No hint from the server: the coach falls back to its own simple pick. */
  suggest() { return null; }

  /** Wait for a round after `after` (up to 25 s a call). Resolves with the new view, or null if nothing changed. */
  async next(after) {
    const r = await this.client.api('GET', `/v1/matches/${this.matchId}/observation?after=${after}&format=view`);
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, r.body?.retry_after_ms ?? 1000)); return null; }
    if (r.status !== 200) throw new Error(r.body?.message ?? 'Lost the match on the game server.');
    if (r.body.status === 'no_change') return null;
    this.v = r.body;
    if (this.over) await this.finish();
    return this.v;
  }

  /** The page's draft action in the server's form: an option id plus at most one signal and the answers. */
  body(action) {
    const v = this.v;
    const opt = action && action.act !== 'wait'
      ? v.options.find((o) => o.action.act === action.act && (o.action.tile ?? null) === (action.tile ?? null) && (o.action.king ?? null) === (action.king ?? null)
        && !!o.action.mercs === !!action.mercs && (o.action.bid ?? null) === (action.bid ?? null) && (o.action.kind ?? null) === (action.kind ?? null))
      : v.options.find((o) => o.type === 'wait');
    const out = /** @type {any} */ ({ round: v.round, rules_hash: v.rulesHash, action: opt ? { option: opt.id } : { type: 'wait' } });
    const sg = action?.signal;
    if (sg?.type === 'stance') out.signal = { type: 'stance', king: NAMES[sg.king], stance: sg.stance };
    else if (sg?.type === 'pact') out.signal = { type: 'pact', king: NAMES[sg.king], pact: PACT[sg.pact] ?? String(sg.pact).toLowerCase() };
    else if (action?.wedding != null) out.signal = { type: 'wedding', king: NAMES[action.wedding] };
    if (action?.accept?.length) out.answers = action.accept.map((id) => ({ offer: `o${id}`, reply: 'accept' }));
    return out;
  }

  /** Send this round's move. Resolves when the server holds it; the round closes when everyone has moved. */
  async play(action) {
    if (this.over) return null;
    const body = this.body(action);
    const r = await this.client.api('POST', `/v1/matches/${this.matchId}/actions`, body);
    if (r.status === 200) { this.sent = body.round; return r.body; }
    if (r.status === 410) return { late: true };
    throw new Error(r.body?.message ?? 'The game server refused that move.');
  }

  /** At the end the page fetches only the standings: how each king joined stays hidden until the person guesses. */
  async finish() {
    if (this.final) return;
    const res = await this.client.api('GET', `/v1/matches/${this.matchId}/result`);
    this.final = res.status === 200 ? res.body : null;
  }

  /**
   * Who's the AI: send the person's guess (or a skip) for the other three kings, then fetch the full record.
   * @param {Record<string, 'person' | 'ai'> | null} picks null to skip
   * @returns {Promise<{ skipped?: boolean, right: number | null, of: number, kings: { name: string, said: string | null, was: string, right: boolean | null }[] }>}
   */
  async guess(picks) {
    if (this.reveal) return this.reveal;
    const r = await this.client.api('POST', `/v1/matches/${this.matchId}/guess`, picks ? { picks } : { skip: true });
    if (r.status !== 200) throw new Error(r.body?.message ?? 'The game server did not take the guess.');
    this.reveal = r.body;
    const rec = await this.client.api('GET', `/v1/matches/${this.matchId}/record`);
    this.rec = rec.status === 200 ? rec.body : null;
    return this.reveal;
  }

  /** Final standings, best first, in the page's shape. The other seats are never labelled as person, agent or bot. */
  result() {
    const v = this.v, me = v.you.name;
    const rows = (this.final?.rows ?? [...v.kings].sort((a, b) => b.prestige - a.prestige).map((k, i) => ({ name: k.name, place: i + 1, prestige: k.prestige })))
      .map((r) => ({ name: r.name, place: r.place, prestige: r.prestige, you: r.name === me, bot: 'king' }));
    const lordWon = !!this.final?.lord_won;
    return { rows, lordWon, winner: this.final?.winner ?? null, reason: this.final?.reason ?? 'rounds', round: this.final?.round ?? v.round };
  }

  record() { return this.rec ?? { format: 'frontier-outpost-match/v1', source: 'agent-server', match: this.matchId, note: this.over ? 'the record opens after the Who\'s the AI guess' : 'the record opens when the match is over' }; }
}

export { RULESETS, LORD };
