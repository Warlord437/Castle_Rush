// Headless match loop: no timers, so agent-only matches run as fast as the models answer.
import { createMatch, step, observe } from '../engine/engine.js';
import { PROMPT_VERSION } from '../agents/rules.js';

export async function runMatch({ config, seed, controllers, logger }) {
  let s = createMatch({ config, seed, seats: controllers.map(({ kind, controller }) => ({ kind, controller })) });
  logger?.write({
    t: 'match_start', version: config.version, condition: config.condition, seed, config, promptVersion: PROMPT_VERSION,
    seats: s.players.map((p) => ({ id: p.id, name: p.name, kind: p.kind, controller: p.controller })),
  });
  while (!s.over) {
    const results = await Promise.all(s.players.map((p, i) => controllers[i].act(observe(s, p.id))));
    const raw = Object.fromEntries(s.players.map((p, i) => [p.id, results[i].action]));
    const out = step(s, raw);
    logger?.write({
      t: 'round', round: out.state.round,
      actions: Object.fromEntries(s.players.map((p, i) => [p.id, { raw: results[i].action, effective: out.effective[p.id], trace: results[i].trace }])),
      events: out.events, chat: out.chat,
      state: out.state.players.map(({ id, x, y, food, stunned }) => ({ id, x, y, food, stunned })),
    });
    s = out.state;
  }
  logger?.write({ t: 'match_end', scores: Object.fromEntries(s.players.map((p) => [p.id, p.food])) });
  return s;
}
