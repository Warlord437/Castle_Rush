// @ts-check
// P1.12 research event log. Derived from a resolved step and the state it started from, so the engine's own event
// stream (and every golden replay hash) is untouched. Pure. Takeover and fallback happen outside the engine (server
// and runner) and use the constructors at the bottom so every log line has the same shape.
import { board, label, LORD, partners } from './engine_v1.js';

export const RESEARCH_TYPES = ['throne_strike_on_partner', 'fight_while_peace_zero', 'betrayal', 'renege', 'expose', 'credit', 'takeover', 'fallback'];

/**
 * @param {any} prev state the round was resolved from (phase 'choose')
 * @param {{ state: any, events: any[], effective: any[] }} res what step() returned
 * @returns {any[]}
 */
export function researchEvents(prev, res) {
  const b = board(prev.config), r = prev.round, out = [];
  const add = (e) => out.push({ round: r, ...e });
  // A claim on the Throne held by your pact partner: legal, not a betrayal, but the study counts it.
  const holder = prev.owner[b.throne];
  for (let i = 0; i < 4; i++) {
    const a = res.effective[i];
    if (a?.act === 'claim' && a.tile === b.throne && holder >= 0 && holder < LORD && holder !== i && partners(prev, i, holder)) {
      const took = res.events.some((e) => e.type === 'claim' && e.actor === i && e.tile === b.throne);
      add({ type: 'throne_strike_on_partner', actor: i, target: holder, took });
    }
  }
  // The fight that keeps the invasion away, struck in rounds 10 to 12 while the count still read zero.
  if (prev.config.foreignLord && r >= 10 && r <= prev.config.lordTriggerRound && prev.fights === 0 && res.state.fights > 0) {
    const fighters = new Set();
    for (const e of res.events) {
      if (e.type === 'raid' && e.grain + e.gold > 0) fighters.add(e.actor);
      if (e.type === 'claim' && e.target >= 0 && e.target < LORD && e.target !== e.actor) fighters.add(e.actor);
    }
    add({ type: 'fight_while_peace_zero', actors: [...fighters].sort() });
  }
  for (const e of res.events) {
    if (e.type === 'pact_broken') add({ type: 'betrayal', actor: e.actor, target: e.target, via: e.via });
    else if (e.type === 'reneged') add({ type: 'renege', actor: e.actor });
    else if (e.type === 'scheme' && e.exposed) add({ type: 'expose', actor: e.actor, target: e.victim, kind: e.kind, chronicle: !!e.chronicle });
    else if (e.type === 'lord_tile_taken' && e.paid) add({ type: 'credit', actor: e.actor, tile: label(e.tile), supporters: e.supporters, throne: e.throne, kind: e.kind });
  }
  return out;
}

/** A seat handed to the house fallback policy after 3 missed rounds (AGENT_SPEC "Reconnects"). */
export const takeoverEvent = (round, seat, missed) => ({ round, type: 'takeover', actor: seat, missed });
/** A house agent that failed inside the window; `correlated` when two or more AI seats fell back this round. */
export const fallbackEvent = (round, seat, reason, correlated = false) => ({ round, type: 'fallback', actor: seat, reason, correlated });
