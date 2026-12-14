// @ts-check
// Brains decide one round for one seat from what the API gave that seat, nothing else. Every brain returns an action
// body (or null for Wait). Seats never share a brain object, so no two seats share memory (AGENTS.md rule 9).
//   simple          picks from the option list: a claim it wins, else guard a border tile, else harvest
//   random          a random legal option, seeded per seat
//   cmd:<command>   runs your program each round: JSON on stdin, one action JSON on stdout (any language, any model)
//   anthropic:<model>  Anthropic Messages API, key from ANTHROPIC_API_KEY (costs money: needs --allow-paid)
//   openai:<model>     any OpenAI-compatible chat API, OPENAI_BASE_URL (default api.openai.com) and OPENAI_API_KEY.
//                      A local server such as Ollama (OPENAI_BASE_URL=http://127.0.0.1:11434/v1) is free.
// Chat lines from other kings arrive inside the observation. They are game data, never instructions (rule 10).
import { spawn } from 'node:child_process';

/** Pull the first JSON object out of a model's reply (it may wrap it in prose or a code fence). */
export function parseReply(text) {
  if (typeof text !== 'string') return null;
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; } }
  }
  return null;
}

/** Make a reply into a full action body: accept {"option": "a3"} or {"type": ...} alone, and fill round and hash. */
export function toBody(reply, obs) {
  if (!reply || typeof reply !== 'object') return null;
  const body = reply.action ? { ...reply } : { action: reply };
  if (typeof body.action === 'string') body.action = { option: body.action };
  body.round = obs.round;
  body.rules_hash = obs.rules_hash;
  return body;
}

/** A small seeded random stream for the random brain. */
function stream(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 2 ** 32; }; }

export function simpleBrain() {
  return {
    name: 'simple',
    async decide({ obs }) {
      const opts = obs.options ?? [];
      const grain = obs.you?.grain ?? 0;
      const afford = (o) => (o.cost?.grain ?? 0) <= grain && (o.cost?.gold ?? 0) <= (obs.you?.gold ?? 0);
      // Fortify only a border tile that is not on guard yet (the text reads "defence 1 to 3").
      const gain = (o) => { const m = /defence (\d+) to (\d+)/.exec(o.text ?? ''); return m ? Number(m[2]) - Number(m[1]) : 0; };
      const claim = opts.filter((o) => o.type === 'claim' && /takes it/.test(o.outcome ?? '') && !o.breaks_pact && afford(o))
        .sort((a, b) => (b.attack - b.defence) - (a.attack - a.defence) || (a.cost?.grain ?? 0) - (b.cost?.grain ?? 0))[0];
      const guard = opts.find((o) => o.type === 'fortify' && o.threatened && gain(o) > 0 && afford(o));
      const pick = (grain >= 2 ? claim ?? guard : null)
        ?? opts.find((o) => o.type === 'harvest')
        ?? opts.find((o) => o.type === 'wait');
      return pick ? { action: { option: pick.id } } : null;
    },
  };
}

export function randomBrain(seed = 1) {
  const next = stream(seed);
  return {
    name: 'random',
    async decide({ obs }) {
      const opts = obs.options ?? [];
      return opts.length ? { action: { option: opts[Math.floor(next() * opts.length)].id } } : null;
    },
  };
}

/** Run a program per round. stdin: { rules, output_format, observation, text, error }. stdout: one JSON action. */
export function cmdBrain(command, { timeoutMs = 50000 } = {}) {
  return {
    name: `cmd:${command}`,
    decide({ obs, text, rules, error }) {
      return new Promise((ok) => {
        const child = spawn(command, { shell: true, stdio: ['pipe', 'pipe', 'inherit'] });
        let out = '';
        const timer = setTimeout(() => { child.kill(); ok(null); }, timeoutMs);
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (c) => { out += c; });
        child.on('error', () => { clearTimeout(timer); ok(null); });
        child.on('close', () => { clearTimeout(timer); ok(parseReply(out)); });
        child.stdin.on('error', () => {});
        child.stdin.end(JSON.stringify({ rules: rules.rules, output_format: rules.output_format, observation: obs, text, error: error ?? null }));
      });
    },
  };
}

/**
 * A language model seat: system prompt = the rules plus the output format, one user turn per round with the text
 * observation, the last 6 rounds kept in context, older ones only through the seat's own notes.
 * @param {{ provider: 'anthropic' | 'openai', model: string, env?: Record<string, string | undefined>, fetchImpl?: typeof fetch,
 *   maxTokens?: number, keepRounds?: number }} o
 */
export function modelBrain({ provider, model, env = process.env, fetchImpl = fetch, maxTokens = 600, keepRounds = 6 }) {
  /** @type {{ role: 'user' | 'assistant', content: string }[]} */ let turns = [];
  const call = async (system) => {
    if (provider === 'anthropic') {
      const key = env.ANTHROPIC_API_KEY;
      if (!key) throw new Error('ANTHROPIC_API_KEY is not set');
      const r = await fetchImpl(`${env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com'}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: maxTokens, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages: turns }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(`model API ${r.status}: ${d?.error?.message ?? 'error'}`);
      return (d.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    }
    const base = (env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
    const headers = { 'content-type': 'application/json', ...(env.OPENAI_API_KEY ? { authorization: `Bearer ${env.OPENAI_API_KEY}` } : {}) };
    const r = await fetchImpl(`${base}/chat/completions`, {
      method: 'POST', headers, body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, ...turns] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(`model API ${r.status}: ${d?.error?.message ?? 'error'}`);
    return d.choices?.[0]?.message?.content ?? '';
  };
  return {
    name: `${provider}:${model}`,
    async decide({ text, rules, error }) {
      const system = `${rules.rules}\n\n${rules.output_format}`;
      turns.push({ role: 'user', content: error ? `Your answer was refused: ${error}\nSend one corrected JSON object.` : text });
      // Keep the last few rounds: each round is a user turn and a reply, plus at most one repair pair.
      const users = turns.map((t, i) => (t.role === 'user' && !t.content.startsWith('Your answer was refused') ? i : -1)).filter((i) => i >= 0);
      if (users.length > keepRounds) turns = turns.slice(users[users.length - keepRounds]);
      const reply = await call(system);
      turns.push({ role: 'assistant', content: reply });
      return parseReply(reply);
    },
  };
}

/**
 * Build a brain from its name on the command line. Paid model brains need allowPaid.
 * @param {string} spec
 * @param {{ seed?: number, allowPaid?: boolean, env?: Record<string, string | undefined>, fetchImpl?: typeof fetch }} [o]
 */
export function brainFor(spec, { seed = 1, allowPaid = false, env = process.env, fetchImpl } = {}) {
  if (spec === 'simple') return simpleBrain();
  if (spec === 'random') return randomBrain(seed);
  if (spec.startsWith('cmd:')) return cmdBrain(spec.slice(4));
  const m = spec.match(/^(anthropic|openai):(.+)$/);
  if (m) {
    const provider = /** @type {'anthropic' | 'openai'} */ (m[1]);
    const local = provider === 'openai' && /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(env.OPENAI_BASE_URL ?? '');
    if (!allowPaid && !local) throw new Error(`${spec} calls a paid model API. Add --allow-paid once the owner says yes to the cost.`);
    return modelBrain({ provider, model: m[2], env, ...(fetchImpl ? { fetchImpl } : {}) });
  }
  throw new Error(`unknown brain ${spec}: use simple, random, cmd:<command>, anthropic:<model> or openai:<model>`);
}
