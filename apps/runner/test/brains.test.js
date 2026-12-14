// Brains: reply parsing, the paid-API guard, and model brains on recorded responses (no live calls, AGENTS.md rule 8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReply, toBody, brainFor, modelBrain } from '../src/brains.js';

const obs = { round: 3, rules_hash: '8a79', you: { grain: 4 }, options: [{ id: 'a1', type: 'claim', outcome: 'takes it', cost: { grain: 1 }, attack: 2, defence: 0 }] };
const rules = { rules: 'RULES TEXT', output_format: 'FORMAT TEXT' };

test('parseReply finds the JSON object inside prose and code fences', () => {
  assert.deepEqual(parseReply('I will claim.\n```json\n{"action": {"option": "a2"}, "chat": "a {brace}"}\n```'), { action: { option: 'a2' }, chat: 'a {brace}' });
  assert.equal(parseReply('no json here'), null);
  assert.deepEqual(toBody({ option: 'a1' }, obs), { action: { option: 'a1' }, round: 3, rules_hash: '8a79' });
  assert.deepEqual(toBody({ action: 'a4', round: 1 }, obs), { action: { option: 'a4' }, round: 3, rules_hash: '8a79' });
});

test('paid model brains need --allow-paid; a local OpenAI-compatible server does not', () => {
  assert.throws(() => brainFor('anthropic:claude-haiku-5-5', { env: {} }), /allow-paid/);
  assert.throws(() => brainFor('openai:gpt-6', { env: {} }), /allow-paid/);
  assert.equal(brainFor('openai:llama3', { env: { OPENAI_BASE_URL: 'http://127.0.0.1:11434/v1' } }).name, 'openai:llama3');
  assert.throws(() => brainFor('nope'), /unknown brain/);
});

test('an Anthropic seat sends the rules as a cached system prompt and the text view as the user turn', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init: { ...init, body: JSON.parse(init.body) } });
    return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'Claiming.\n{"action": {"option": "a1"}, "notes": "go east"}' }] }) };
  };
  const b = modelBrain({ provider: 'anthropic', model: 'claude-haiku-5-5', env: { ANTHROPIC_API_KEY: 'test-key' }, fetchImpl });
  const reply = await b.decide({ obs, text: 'R3/8 ...', rules });
  assert.deepEqual(reply, { action: { option: 'a1' }, notes: 'go east' });
  const c = calls[0];
  assert.equal(c.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(c.init.headers['x-api-key'], 'test-key');
  assert.equal(c.init.body.model, 'claude-haiku-5-5');
  assert.match(c.init.body.system[0].text, /RULES TEXT[\s\S]*FORMAT TEXT/);
  assert.deepEqual(c.init.body.system[0].cache_control, { type: 'ephemeral' });
  assert.deepEqual(c.init.body.messages, [{ role: 'user', content: 'R3/8 ...' }]);
});

test('an OpenAI-compatible seat gets one repair turn with the refusal, and keeps only the last rounds', async () => {
  const replies = ['{"action": {"option": "a9"}}', '{"action": {"option": "a1"}}'];
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push(JSON.parse(init.body).messages);
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: replies[(seen.length - 1) % 2] } }] }) };
  };
  const b = modelBrain({ provider: 'openai', model: 'local', env: { OPENAI_BASE_URL: 'http://127.0.0.1:11434/v1' }, fetchImpl, keepRounds: 2 });
  await b.decide({ obs, text: 'round 1', rules });
  const fixed = await b.decide({ obs, text: 'round 1', rules, error: 'illegal: no option a9 this round' });
  assert.deepEqual(fixed, { action: { option: 'a1' } });
  assert.match(seen[1].at(-1).content, /refused: illegal/);
  assert.equal(seen[1][0].role, 'system');
  for (let r = 2; r <= 5; r++) await b.decide({ obs, text: `round ${r}`, rules });
  const users = seen.at(-1).filter((m) => m.role === 'user').map((m) => m.content);
  assert.deepEqual(users, ['round 4', 'round 5']);
});
