// A controller turns an observation into an action. Bots, LLM agents, humans and external agents
// all plug in here, and all of them receive the same observe() output.
import { BOTS } from '../bots/bots.js';
import { Rng } from '../engine/rng.js';
import { makeLLMAgent } from '../agents/llm.js';

export function makeBot(name, seed = 1) {
  const fn = BOTS[name];
  if (!fn) throw new Error(`unknown bot "${name}"`);
  const mem = {};
  const rng = new Rng(seed);
  return async (obs) => ({ action: fn(obs, mem, () => rng.next()), trace: { bot: name } });
}

/** "forager" -> scripted bot; "openai:gpt-6-astra" -> LLM agent. */
export function makeController(spec, cfg, seed) {
  if (spec.includes(':')) return { kind: 'agent', controller: spec, act: makeLLMAgent(spec, cfg) };
  return { kind: 'bot', controller: `bot:${spec}`, act: makeBot(spec, seed) };
}
