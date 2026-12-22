// @ts-check
// Local match for the browser: you hold one seat, house bots hold the other three, and the engine runs in the page.
// No server, no clock: a round resolves when you lock in. Same engine, same view model as the agent protocol.
import { createMatch, beginRound, step, observe, rankOrder, board, LORD } from '../../../packages/engine/engine_v1.js';
import { botForMode } from '../../../packages/engine/bots_v1.js';
import { CONFIGS_FINAL, CONFIGS_QUICK } from '../../../packages/engine/config_v1.js';

export const CONFIGS = { ...CONFIGS_QUICK, ...CONFIGS_FINAL };
import { Rng } from '../../../packages/engine/rng.js';
import { buildView, NAMES } from '../../../packages/engine/view.js';
import { RULES } from '../../../packages/protocol/src/rules.generated.js';

export const RULESETS = {
  quick: { label: 'Quick', note: `${CONFIGS_QUICK.quick.rounds} rounds, Grain only, three moves: Claim, Fortify, Harvest. The full first game.` },
  'final-wave1': { label: 'Simple rules', note: 'Claim, Fortify, Support, Harvest, Raid. Non-aggression pacts only.' },
  final: { label: 'Full rules', note: 'Adds Court, Scheme, truces and joint claims.' },
};
/** Training: the first era of a Quick match (up to its first scoring), with moves offered one at a time. */
export const TRAIN_ROUNDS = CONFIGS_QUICK.quick.eraStarts[1] - 1;
/** The moves the page offers in training rounds 1, 2 and 3 on (the engine still allows all of Quick's). */
export const TRAIN_UNLOCK = Object.freeze([['claim'], ['claim', 'harvest'], ['claim', 'harvest', 'fortify']]);
/** The house opponents a new match draws from (Turtle and Random are left out: they never win). */
export const HOUSE = ['expander', 'raider', 'diplomat', 'betrayer', 'throneRusher'];

export class LocalGame {
  /** @param {{ ruleset?: keyof typeof RULESETS | string, seed?: number, seat?: number, bots?: string[], participantCode?: string, training?: boolean }} [o] */
  constructor(o = {}) {
    // A study participant's code (from the link they were given). Not a login: it only marks the seat as a recruited person.
    this.participantCode = /^[A-Za-z0-9-]{4,32}$/.test(o.participantCode ?? '') ? o.participantCode : null;
    this.ruleset = o.ruleset && CONFIGS[o.ruleset] ? o.ruleset : 'quick';
    this.config = CONFIGS[this.ruleset];
    // Training narrows only the moves the page offers in the first rounds; the record says so, so the data can leave it out.
    this.training = !!o.training && this.ruleset === 'quick';
    this.seed = (o.seed ?? 1) >>> 0;
    const pick = new Rng((this.seed ^ 0x9e3779b9) >>> 0);
    this.me = o.seat ?? pick.int(4);
    const pool = pick.shuffle([...HOUSE]);
    this.bots = [0, 1, 2, 3].map((i) => (i === this.me ? null : o.bots?.[i] ?? pool.pop() ?? 'expander'));
    this.mems = [0, 1, 2, 3].map(() => ({}));
    this.rngs = [0, 1, 2, 3].map((i) => new Rng((this.seed * 131 + i * 7 + 1) >>> 0));
    /** @type {{ round: number, revealed: any[], events: any[], humanThinkMs?: number }[]} */
    this.log = [];
    this.revealed = [];
    this.state = beginRound(createMatch({ config: this.config, seed: this.seed }));
    this.board = board(this.config);
  }

  get over() { return !!this.state.over; }
  get rules() { return RULES.rulesets[this.ruleset].card; }

  /** The view model for your seat (the same one the agent JSON and text are made from). */
  view() {
    return buildView(this.state, this.me, { names: NAMES, revealed: this.revealed, log: this.log });
  }

  /**
   * Resolve the round with your action. Bots decide from the same observation they would get anywhere.
   * @param {any} action engine action: { act, tile?, king?, ... , signal?, accept?, wedding? }
   * @param {{ thinkMs?: number, coached?: boolean }} [meta] how long the person took to lock in, measured by the page,
   *   and, when the guide suggested a move, whether the person played it
   */
  play(action, meta = {}) {
    if (this.over) return null;
    const s = this.state;
    const acts = [0, 1, 2, 3].map((i) => (i === this.me ? action ?? { act: 'wait' } : botForMode(this.bots[i], this.config)(observe(s, i), this.mems[i], this.rngs[i])));
    const res = step(s, acts);
    this.revealed = res.effective;
    const t = Number(meta.thinkMs);
    this.log.push({ round: s.round, revealed: res.effective, events: res.events, ...(Number.isFinite(t) && t >= 0 ? { humanThinkMs: Math.min(Math.round(t), 86400000) } : {}),
      ...(typeof meta.coached === 'boolean' ? { coached: meta.coached } : {}) });
    this.state = res.state.over ? res.state : beginRound(res.state);
    return res;
  }

  /**
   * A suggested move for your seat: what the Expander house bot would do in your place, matched to one of your options.
   * Uses its own memory and random stream so asking never changes the match. Returns the option or null (wait).
   * @param {any[]} options the view's options
   */
  suggest(options) {
    if (this.over) return null;
    /** @type {any} */
    const a = botForMode('expander', this.config)(observe(this.state, this.me), {}, new Rng((this.seed * 977 + this.state.round * 31 + 5) >>> 0));
    if (!a || a.act === 'wait') return null;
    return options.find((o) => o.action.act === a.act && (o.action.tile ?? null) === (a.tile ?? null) && (o.action.king ?? null) === (a.king ?? null))
      ?? options.find((o) => o.action.act === a.act) ?? null;
  }

  /** The whole match as one JSON-ready record: setup, every round's moves and results, and the final standings. */
  record() {
    return {
      format: 'frontier-outpost-match/v1', ruleset: this.ruleset, seed: this.seed, rulesHash: this.view().rulesHash,
      // Same labels as the game server's record: a match on this page is one person and three house bots.
      matchType: 'local', composition: { human: 1, agent: 0, houseBot: 3 },
      // Each seat is labelled by how it joined, never by what it says about itself: the web page gives a human seat,
      // the engine runs the house bots, and (with the agent server) the agent API gives an agent seat.
      kings: NAMES.slice(0, 4).map((name, i) => (i === this.me
        ? { seat: i, name, player: 'human', kind: 'human', via: 'web-page', verified: !!this.participantCode, ...(this.participantCode ? { participantCode: this.participantCode } : {}) }
        : { seat: i, name, player: `bot:${this.bots[i]}`, kind: 'house-bot', via: 'engine', strategy: this.bots[i] })),
      ...(this.training ? { training: { rounds: TRAIN_ROUNDS, unlocks: TRAIN_UNLOCK } } : {}),
      rounds: this.log, over: this.over, result: this.over ? this.result() : null,
    };
  }

  /** Final standings, best first. */
  result() {
    const s = this.state, place = rankOrder(s);
    const rows = [0, 1, 2, 3].map((i) => ({ name: NAMES[i], you: i === this.me, place: place[i], prestige: s.players[i].prestige, bot: this.bots[i] }));
    rows.sort((a, b) => a.place - b.place);
    return { rows, lordWon: s.winner === LORD, winner: s.winner === LORD ? 'the foreign lord' : s.winner >= 0 ? NAMES[s.winner] : null, reason: s.endReason, round: s.round };
  }
}
export { NAMES };
