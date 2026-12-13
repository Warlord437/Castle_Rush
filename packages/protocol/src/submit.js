// @ts-check
// Submit-time checking of an action body (AGENT_SPEC "Action schema"): schema, open round, rules hash, then the
// action against the legal options. Pure: the server passes the open state, the seat and the options it built for
// that seat. Returns either the engine action plus what the log keeps, or an error body that matches ERROR.
import { validate } from './validate.js';
import { ACTION, SEAT_CODE, errorBody } from './schemas.js';
import { normalize, tileOf, label } from '../../engine/engine_v1.js';
import { NAMES } from '../../engine/names.js';

const PACT = { non_aggression: 'NON_AGGRESSION', truce: 'TRUCE', joint_claim: 'JOINT_CLAIM' };

/** Agent JSON form of an option (no engine indexes). */
export const publicOption = ({ action, ...o }) => o;
const legalList = (options) => options.map((o) => {
  const { breaksPact, action, ...rest } = o; // snake-case the one camel field
  return { ...rest, breaks_pact: breaksPact };
});

/**
 * @param {any} body request body
 * @param {{ state: any, me: number, options: any[], rulesHash: string, names?: string[] }} ctx
 * @returns {{ ok: true, action: any, sentence: string, log: any } | { ok: false, status: number, body: any }}
 */
export function checkSubmit(body, { state, me, options, rulesHash, names = NAMES }) {
  const fail = (code, message, extra) => ({ ok: /** @type {false} */ (false), ...errorBody(code, message, extra) });
  const errs = validate(ACTION, body);
  if (errs.length) return fail('bad_schema', `${errs[0].path.replace(/^\$\.?/, '') || 'body'}: ${errs[0].message}`, { field: errs[0].path.replace(/^\$\.?/, '') });
  if (state.over) return fail('match_over', 'the match is over');
  if (body.round !== state.round) return fail('wrong_round', `round ${body.round} is not open; round ${state.round} is`, { open_round: state.round });
  if (body.rules_hash !== rulesHash) return fail('rules_mismatch', 'your rules are stale; fetch GET /v1/rules again', { rules_hash: rulesHash });
  if (body.chat && SEAT_CODE.test(body.chat)) return fail('bad_schema', 'chat: name kings by their names', { field: 'chat' });
  const seat = (n) => names.indexOf(n);

  // The action: an option id, or spelled out and matched against the same list.
  let opt;
  const a = body.action;
  if ('option' in a) {
    opt = options.find((o) => o.id === a.option);
    if (!opt) return fail('illegal', `no option ${a.option} this round`, { legal: legalList(options) });
  } else {
    if (a.type === 'joint_claim') return fail('illegal', 'a joint claim is offered as a signal: {"type": "pact", "pact": "joint_claim", "king", "tile", "claimant"}', { legal: legalList(options) });
    const raw = { act: a.type, ...(a.tile ? { tile: tileOf(a.tile) } : {}), ...(a.king ? { king: seat(a.king) } : {}),
      ...(a.mercs ? { mercs: true } : {}), ...(a.bid != null ? { bid: a.bid } : {}), ...(a.kind ? { kind: a.kind } : {}) };
    opt = options.find((o) => o.action.act === raw.act && o.action.tile === raw.tile && o.action.king === raw.king
      && !!o.action.mercs === !!raw.mercs && o.action.bid === raw.bid && o.action.kind === raw.kind);
    if (!opt) {
      const { error } = normalize(raw, me, state);
      return fail('illegal', error ?? `${a.type} is not one of your options this round`, { legal: legalList(options) });
    }
  }

  // Offer answers: only offers made to you last round.
  const accept = [];
  for (const ans of body.answers ?? []) {
    const id = Number(ans.offer.slice(1));
    const o = state.offers.find((x) => x.id === id && x.to === me && x.round === state.round - 1);
    if (!o) return fail('illegal', `no open offer ${ans.offer} to you`, { field: 'answers' });
    if (ans.reply === 'accept') accept.push(id);
  }

  // The signal: stance and pact offers go to the engine; a ping or gesture is only shown; a wedding names a king.
  const engine = { ...opt.action, ...(accept.length ? { accept } : {}) };
  let shown = null;
  const sg = body.signal;
  if (sg) {
    const k = sg.king != null ? seat(sg.king) : -1;
    if (sg.king != null && k === me) return fail('illegal', 'a signal cannot name yourself', { field: 'signal' });
    if (sg.type === 'stance') engine.signal = { type: 'stance', king: k, stance: sg.stance };
    else if (sg.type === 'pact') engine.signal = { type: 'pact', king: k, pact: PACT[sg.pact], ...(sg.tile ? { tile: tileOf(sg.tile) } : {}), ...(sg.claimant ? { claimant: seat(sg.claimant) } : {}) };
    else if (sg.type === 'wedding') engine.wedding = k;
    else if (sg.type === 'ping') shown = { kind: 'ping', text: `${sg.kind} ${sg.tile}` };
    else if (sg.type === 'gesture') shown = { kind: 'gesture', text: `${sg.kind.replace('_', ' ')}${sg.king ? ` to ${sg.king}` : ''}` };
  }
  const sentence = opt.text.split(' | ')[0];
  return {
    ok: true, action: engine, sentence,
    log: { option: opt.id, chat: body.chat ?? null, notes: body.notes ?? null, reasoning: body.reasoning ?? null, shown, tile: engine.tile != null ? label(engine.tile) : null },
  };
}
