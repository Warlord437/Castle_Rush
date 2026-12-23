// @ts-check
// Replays a finished match for the watch page: the engine is deterministic, so the ruleset, the seed and every round's
// resolved moves rebuild each round's board exactly. Each frame is the view after that round, built by the same view
// model the players saw, so the watch page shows no fact a king did not have.
import { createMatch, beginRound, step } from '../../../packages/engine/engine_v1.js';
import { CONFIGS_FINAL, CONFIGS_QUICK } from '../../../packages/engine/config_v1.js';
import { buildView, NAMES } from '../../../packages/engine/view.js';

const CONFIGS = { ...CONFIGS_QUICK, ...CONFIGS_FINAL };

/**
 * @param {{ ruleset: string, seed: number, rounds: { round: number, actions: any[], chat?: { king: string, text: string }[] }[] }} m
 * @returns {{ round: number, view: any, chat: { king: string, text: string }[] }[]} frame 0 is the start, then one per round
 */
export function replay(m) {
  const config = CONFIGS[m.ruleset];
  if (!config) throw new Error(`unknown ruleset ${m.ruleset}`);
  let s = beginRound(createMatch({ config, seed: Number(m.seed) >>> 0 }));
  /** @type {{ round: number, view: any, chat: { king: string, text: string }[] }[]} */
  const frames = [{ round: 0, view: buildView(s, 0, { names: NAMES }), chat: [] }];
  for (const r of m.rounds) {
    if (s.over) break;
    if (!Array.isArray(r.actions) || r.actions.length !== 4) throw new Error(`round ${r.round} does not have four moves`);
    const res = step(s, r.actions);
    s = res.state.over ? res.state : beginRound(res.state);
    frames.push({ round: r.round, view: buildView(s, 0, { names: NAMES, revealed: res.effective }), chat: (r.chat ?? []).slice(0, 4) });
  }
  return frames;
}
