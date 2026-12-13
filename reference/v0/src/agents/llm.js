// LLM agent adapter. One HTTP call per round, plain fetch, no SDKs.
// provider "openai": any OpenAI-compatible Chat Completions endpoint (GPT-6 Astra, GPT-5.6 Luna, local models).
// provider "anthropic": Claude Messages API with the rules prompt cached.
// Agent spec string: "openai:gpt-6-astra" or "anthropic:claude-haiku-5-5".

import { createHash } from 'node:crypto';
import { rulesPrompt, PROMPT_VERSION } from './rules.js';
import { obsToText } from '../engine/text.js';

export function parseSpec(spec) {
  const [provider, ...rest] = spec.split(':');
  return { provider, model: rest.join(':') };
}

/** Pull the first JSON object out of a model reply. Anything unparseable becomes wait. */
export function parseAction(text) {
  if (!text) return { act: 'wait', _parseError: 'empty reply' };
  const start = text.indexOf('{');
  if (start < 0) return { act: 'wait', _parseError: 'no JSON object' };
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return { act: 'wait', _parseError: e.message }; }
    }
  }
  return { act: 'wait', _parseError: 'unterminated JSON' };
}

async function callOpenAI({ model, system, user, env }) {
  const base = env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
  if (env.OPENAI_REASONING_EFFORT) body.reasoning_effort = env.OPENAI_REASONING_EFFORT;
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return { text: json.choices?.[0]?.message?.content ?? '', usage: json.usage };
}

async function callAnthropic({ model, system, user, env }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: user }],
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return { text: json.content?.map((c) => c.text ?? '').join('') ?? '', usage: json.usage };
}

const CALLERS = { openai: callOpenAI, anthropic: callAnthropic };

/**
 * Make an agent controller. Returns async (obs) => {action, trace}.
 * The trace (prompt hash, raw reply, latency, token usage) goes into the match log.
 */
export function makeLLMAgent(spec, cfg, env = process.env) {
  const { provider, model } = parseSpec(spec);
  const call = CALLERS[provider];
  if (!call) throw new Error(`unknown provider "${provider}" (use openai or anthropic)`);
  const system = rulesPrompt(cfg);
  const promptHash = createHash('sha256').update(system).digest('hex').slice(0, 12);
  let note = '';
  return async (obs) => {
    const user = obsToText(obs) + (note ? `\nYour note from last round: ${note}` : '');
    const t0 = Date.now();
    try {
      const { text, usage } = await call({ model, system, user, env });
      const action = parseAction(text);
      if (typeof action.note === 'string') note = action.note.slice(0, 200);
      return { action, trace: { spec, promptVersion: PROMPT_VERSION, promptHash, latencyMs: Date.now() - t0, usage, reply: text } };
    } catch (err) {
      return { action: { act: 'wait' }, trace: { spec, promptVersion: PROMPT_VERSION, promptHash, latencyMs: Date.now() - t0, error: String(err.message ?? err) } };
    }
  };
}
