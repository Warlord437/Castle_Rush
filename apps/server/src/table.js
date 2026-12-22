// @ts-check
// One match on the server (AGENT_SPEC "Match lifecycle" and "The round contract"). Holds the engine state, builds each
// seat's observation from the one view, checks submits with the protocol's checkSubmit, and resolves the round when
// every live agent seat has acted or the window closes. A missing action is Wait. After 3 missed rounds in a row a
// seat is played by the house fallback (legal moves, no chat, no signals). Bots fill seats nobody took.
import { createMatch, beginRound, step, observe, rankOrder, LORD } from '../../../packages/engine/engine_v1.js';
import { botForMode } from '../../../packages/engine/bots_v1.js';
import { CONFIGS_FINAL, CONFIGS_QUICK } from '../../../packages/engine/config_v1.js';
import { buildView, toJSON, toText, NAMES } from '../../../packages/engine/view.js';
import { optionsFor } from '../../../packages/engine/options.js';
import { Rng } from '../../../packages/engine/rng.js';
import { rulesFor } from '../../../packages/protocol/src/rules.js';
import { checkSubmit } from '../../../packages/protocol/src/submit.js';
import { errorBody } from '../../../packages/protocol/src/schemas.js';

export const CONFIGS = { ...CONFIGS_QUICK, ...CONFIGS_FINAL };
export const MISSES_BEFORE_FALLBACK = 3;
const FALLBACK = 'expander';
/** Chat carries no links or contact details (P2.9). */
const CONTACT = /https?:\/\/|www\.|\b[\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d\s().-]{7,}\d/i;

/**
 * @typedef {{ kind: 'agent' | 'human' | 'house-bot', handle: string, via?: string, share?: boolean, tokenHash?: string | null, agentId?: string | null,
 *   card?: any, strategy?: string }} SeatSpec
 */

export class Table {
  /**
   * @param {{ id: string, ruleset: string, seed: number, seats: SeatSpec[], windowMs: number, log: any,
   *   now: () => number, onEnd?: (t: Table) => void, onGuess?: (t: Table) => void, setTimer?: typeof setTimeout, clearTimer?: typeof clearTimeout,
   *   matchType?: string }} o
   */
  constructor({ id, ruleset, seed, seats, windowMs, log, now, onEnd = () => {}, onGuess = () => {}, setTimer = setTimeout, clearTimer = clearTimeout, matchType = 'table' }) {
    /** How the table was made, for the research record: league (open queue), sandbox (one seat and house bots) or table (a code). */
    this.matchType = matchType;
    /** Who's the AI: each person's guess about the other three kings, by seat. */
    this.guesses = new Map();
    this.onGuess = onGuess;
    this.id = id; this.ruleset = ruleset; this.seed = seed; this.seats = seats; this.windowMs = windowMs;
    this.log = log; this.now = now; this.onEnd = onEnd; this.setTimer = setTimer; this.clearTimer = clearTimer;
    this.config = CONFIGS[ruleset];
    if (!this.config) throw new Error(`unknown ruleset ${ruleset}`);
    this.rules = rulesFor(ruleset);
    this.rulesHash = this.rules.rules_hash;
    this.state = beginRound(createMatch({ config: this.config, seed }));
    this.mems = seats.map(() => ({}));
    this.rngs = seats.map((_, i) => new Rng((seed * 131 + i * 7 + 1) >>> 0));
    /** @type {{ round: number, revealed: any[], events: any[], seats?: any[] }[]} */ this.rounds = [];
    this.revealed = [];
    /** @type {(any | null)[]} */ this.pending = seats.map(() => null);
    this.notes = seats.map(() => '');
    /** @type {{ king: number, kind: string, text: string }[]} */ this.signals = [];
    this.misses = seats.map(() => 0);
    this.fallback = seats.map(() => false);
    this.defaults = 0;
    /** @type {(() => void)[]} */ this.waiters = [];
    /** @type {any[][]} */ this.options = [];
    this.openedAt = 0;
    this.deadline = 0;
    /** @type {any} */ this.timer = undefined;
    this.resolving = false;
    this.log.write({ t: 'start', ruleset, rules_hash: this.rulesHash, prompt_version: this.rules.prompt_version, seed, window_ms: windowMs,
      seats: seats.map((st, i) => this.label(i)) });
    this.openRound();
  }

  get over() { return !!this.state.over; }
  get round() { return this.state.round; }

  /** How a seat joined, never what it says about itself. The agent card is logged here, never shown to players. */
  label(i) {
    const st = this.seats[i];
    if (st.kind === 'agent') return { seat: i, name: NAMES[i], player: `agent:${st.handle}`, kind: 'agent', via: 'agent-api', agentId: st.agentId ?? null, card: st.card ?? null };
    if (st.kind === 'human') return { seat: i, name: NAMES[i], player: 'human', kind: 'human', via: st.via ?? 'api', handle: st.handle, verified: false };
    return { seat: i, name: NAMES[i], player: `bot:${st.strategy}`, kind: 'house-bot', via: 'engine', strategy: st.strategy };
  }

  /** Live seats still deciding for themselves: agents and people, not bots, not taken over. */
  live() { return this.seats.map((st, i) => i).filter((i) => this.seats[i].kind !== 'house-bot' && !this.fallback[i]); }

  openRound() {
    if (this.over) return;
    this.openedAt = this.now();
    this.deadline = this.openedAt + this.windowMs;
    this.options = this.seats.map((_, i) => optionsFor(this.state, i, { names: NAMES }));
    this.pending = this.seats.map(() => null);
    this.clearTimer(this.timer);
    this.timer = this.setTimer(() => this.resolve('deadline'), this.windowMs);
    this.wake();
  }

  wake() { const w = this.waiters; this.waiters = []; for (const f of w) f(); }

  /** Resolves when the round moves past `after` or the match ends, or after `ms`. */
  waitPast(after, ms) {
    if (this.over || this.round > after) return Promise.resolve(true);
    return new Promise((res) => {
      const t = this.setTimer(() => { this.waiters = this.waiters.filter((f) => f !== done); res(false); }, ms);
      const done = () => { this.clearTimer(t); res(true); };
      this.waiters.push(done);
    });
  }

  /** The seat's view: JSON, text or both. */
  observation(i, format = 'json') {
    const v = buildView(this.state, i, {
      names: NAMES, revealed: this.revealed, log: this.rounds, match: this.id, rulesHash: this.rulesHash, notes: this.notes[i],
      signals: this.signals.filter((g) => g.king !== i || g.kind !== 'chat'),
      deadlineAt: this.over ? null : new Date(this.deadline).toISOString(),
      deadlineMs: this.over ? null : Math.max(0, this.deadline - this.now()),
      options: this.over ? [] : this.options[i],
    });
    // The web page draws the same view model the JSON and text are made from.
    if (format === 'view') return v;
    if (format === 'text') return { round: v.round, status: v.status, rules_hash: this.rulesHash, deadline_ms: v.deadlineMs, text: toText(v) };
    if (format === 'both') return { ...toJSON(v), text: toText(v) };
    return toJSON(v);
  }

  /** Check and hold a seat's action for the open round. Returns { status, body }. */
  submit(i, body) {
    if (this.over) return { status: 409, body: { error: 'match_over', message: 'the match is over' } };
    if (this.now() > this.deadline) return { status: 410, body: { error: 'round_closed', message: 'the round has closed; wait for the next observation' } };
    if (typeof body?.chat === 'string' && CONTACT.test(body.chat)) return { status: 400, body: { error: 'bad_schema', message: 'chat: no links, emails or phone numbers', field: 'chat' } };
    const r = checkSubmit(body, { state: this.state, me: i, options: this.options[i], rulesHash: this.rulesHash, names: NAMES });
    const latency = this.now() - this.openedAt;
    if (!r.ok) {
      this.log.write({ t: 'reject', round: this.round, seat: i, error: r.body.error, latency_ms: latency });
      return { status: r.status, body: r.body };
    }
    this.pending[i] = { ...r, latencyMs: latency };
    this.log.write({ t: 'action', round: this.round, seat: i, option: r.log.option, tile: r.log.tile, sentence: r.sentence,
      chat: r.log.chat, notes: r.log.notes, reasoning: r.log.reasoning, shown: r.log.shown, latency_ms: latency });
    if (this.live().every((k) => this.pending[k])) queueMicrotask(() => this.resolve('all_acted'));
    return { status: 200, body: { status: 'accepted', round: this.round, action: r.sentence, deadline_at: new Date(this.deadline).toISOString() } };
  }

  /** Close the round: bots and fallback seats decide from their observation, missing actions become Wait. */
  resolve(why) {
    if (this.over || this.resolving) return;
    this.resolving = true;
    this.clearTimer(this.timer);
    const s = this.state, r = s.round, sources = [];
    const acts = this.seats.map((st, i) => {
      const p = this.pending[i];
      if (st.kind === 'house-bot' || this.fallback[i]) {
        sources.push(st.kind === 'house-bot' ? 'bot' : 'fallback');
        return botForMode(st.kind === 'house-bot' ? /** @type {string} */ (st.strategy) : FALLBACK, this.config)(observe(s, i), this.mems[i], this.rngs[i]);
      }
      if (p) { this.misses[i] = 0; sources.push('agent'); return p.action; }
      this.defaults++;
      this.misses[i]++;
      sources.push('default');
      return { act: 'wait' };
    });
    const res = step(s, acts);
    this.revealed = res.effective;
    // For the study, each seat's round: who decided (agent, default, fallback, bot), how fast, and what it said.
    // Chat and reasoning live only on the server's own log otherwise, which a free host wipes on restart.
    const seatsOut = this.seats.map((_, i) => {
      const p = this.pending[i], out = /** @type {any} */ ({ source: sources[i] });
      if (p && sources[i] === 'agent') {
        out.latencyMs = p.latencyMs;
        if (p.log.chat) out.chat = p.log.chat;
        if (typeof p.log.reasoning === 'string' && p.log.reasoning) out.reasoning = p.log.reasoning.slice(0, 500);
        if (p.log.shown) out.signal = p.log.shown;
      }
      return out;
    });
    this.rounds.push({ round: r, revealed: res.effective, events: res.events, seats: seatsOut });
    // Chat and pings are shown to everyone next round; notes go back only to their writer.
    this.signals = [];
    this.pending.forEach((p, i) => {
      if (!p) return;
      if (p.log.notes != null) this.notes[i] = p.log.notes;
      if (p.log.shown) this.signals.push({ king: i, ...p.log.shown });
      if (p.log.chat) this.signals.push({ king: i, kind: 'chat', text: p.log.chat });
    });
    const newly = [];
    this.misses.forEach((m, i) => { if (m >= MISSES_BEFORE_FALLBACK && !this.fallback[i]) { this.fallback[i] = true; newly.push(i); } });
    this.log.write({ t: 'round', round: r, why, sources, revealed: res.effective, events: res.events, taken_over: newly });
    this.state = res.state.over ? res.state : beginRound(res.state);
    this.resolving = false;
    if (this.over) this.finish();
    else this.openRound();
  }

  finish() {
    this.clearTimer(this.timer);
    this.log.write({ t: 'end', result: this.result() });
    this.wake();
    this.onEnd(this);
  }

  /** Final standings, best first (what GET /result returns). */
  result() {
    const s = this.state, place = rankOrder(s);
    const rows = [0, 1, 2, 3].map((i) => ({ name: NAMES[i], place: place[i], prestige: s.players[i].prestige }));
    rows.sort((a, b) => a.place - b.place);
    return { over: this.over, round: s.round, rows, lord_won: s.winner === LORD,
      winner: s.winner === LORD ? 'the foreign lord' : s.winner >= 0 ? NAMES[s.winner] : null, reason: s.endReason ?? null };
  }

  /**
   * Who's the AI: once the match is over, a person says which of the other three kings were people and which were AI
   * (an agent or a house bot), and only then learns how each king joined. One guess per person, kept with the record.
   * A person may also skip: they still see who was who, and the record notes that they passed.
   * @param {number} i @param {any} picks { Oak: 'person' | 'ai', ... } for the three other kings @param {boolean} [skip]
   */
  guess(i, picks, skip = false) {
    if (!this.over) return errorBody('wrong_round', 'guessing opens when the match is over');
    if (this.seats[i].kind !== 'human') return errorBody('illegal', 'only people guess who the AI was');
    if (this.guesses.has(i)) return errorBody('illegal', 'you already guessed in this match');
    const others = [0, 1, 2, 3].filter((j) => j !== i);
    const was = (/** @type {number} */ j) => { const k = this.seats[j].kind; return k === 'human' ? 'person' : k === 'agent' ? 'agent' : 'house-bot'; };
    if (skip === true) {
      const rec = { seat: i, name: NAMES[i], skipped: true, at: new Date(this.now()).toISOString() };
      this.guesses.set(i, rec);
      try { this.log.write({ t: 'guess', ...rec }); } catch { /* the log may already be closed */ }
      this.onGuess(this);
      return { status: 200, body: { skipped: true, right: null, of: others.length, kings: others.map((j) => ({ name: NAMES[j], said: null, was: was(j), right: null })) } };
    }
    if (!picks || typeof picks !== 'object') return errorBody('bad_schema', 'picks: { King: "person" or "ai" } for the other three kings', { field: 'picks' });
    for (const j of others) {
      if (!['person', 'ai'].includes(picks[NAMES[j]])) return errorBody('bad_schema', `picks.${NAMES[j]} must be "person" or "ai"`, { field: `picks.${NAMES[j]}` });
    }
    const kings = others.map((j) => {
      const said = picks[NAMES[j]];
      return { name: NAMES[j], said, was: was(j), right: said === (was(j) === 'person' ? 'person' : 'ai') };
    });
    const rec = { seat: i, name: NAMES[i], picks: Object.fromEntries(kings.map((k) => [k.name, k.said])), right: kings.filter((k) => k.right).length, of: kings.length, at: new Date(this.now()).toISOString() };
    this.guesses.set(i, rec);
    try { this.log.write({ t: 'guess', ...rec }); } catch { /* the log may already be closed */ }
    this.onGuess(this);
    return { status: 200, body: { right: rec.right, of: rec.of, kings } };
  }

  /** The whole match in the same record format the web page shares, with every seat labelled by how it joined. */
  record() {
    const kinds = this.seats.map((st) => st.kind);
    const models = [...new Set(this.seats.filter((st) => st.kind === 'agent').map((st) => String(st.card?.model ?? '')).filter(Boolean))];
    return {
      format: 'frontier-outpost-match/v1', source: 'agent-server', match: this.id, ruleset: this.ruleset, seed: this.seed, rulesHash: this.rulesHash,
      promptVersion: this.rules.prompt_version ?? null, matchType: this.matchType,
      composition: { human: kinds.filter((k) => k === 'human').length, agent: kinds.filter((k) => k === 'agent').length, houseBot: kinds.filter((k) => k === 'house-bot').length },
      models,
      // The agent card's contact line stays on the server: the research record never carries it.
      kings: this.seats.map((_, i) => { const l = /** @type {any} */ (this.label(i)); if (l.card) { const { contact, ...card } = l.card; void contact; l.card = card; } return { ...l, takenOver: this.fallback[i] }; }),
      rounds: this.rounds, over: this.over, result: this.over ? this.result() : null, defaults: this.defaults,
      guesses: [...this.guesses.values()],
    };
  }
}
