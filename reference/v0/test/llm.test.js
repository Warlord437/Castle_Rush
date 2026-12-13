import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { parseAction, makeLLMAgent } from '../src/agents/llm.js';
import { V0 } from '../src/engine/config.js';
import { createMatch, observe } from '../src/engine/engine.js';

test('parseAction extracts JSON from chatty replies and falls back to wait', () => {
  assert.deepEqual(parseAction('Sure! {"act":"guard","say":"hi {there}"} done'), { act: 'guard', say: 'hi {there}' });
  assert.equal(parseAction('I will steal').act, 'wait');
  assert.equal(parseAction('{"act": oops}').act, 'wait');
});

test('OpenAI-compatible agent round trip against a mock endpoint', async () => {
  let seen;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen = { auth: req.headers.authorization, body: JSON.parse(body) };
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: '{"act":"move","dir":"N","note":"head to patch"}' } }], usage: { prompt_tokens: 900, completion_tokens: 20 } }));
    });
  });
  await new Promise((r) => server.listen(0, r));
  const env = { OPENAI_API_KEY: 'test-key', OPENAI_BASE_URL: `http://127.0.0.1:${server.address().port}` };
  const agent = makeLLMAgent('openai:gpt-6-astra', V0, env);
  const s = createMatch({ seed: 1, seats: [{ kind: 'agent' }, { kind: 'bot' }, { kind: 'bot' }, { kind: 'bot' }] });
  const { action, trace } = await agent(observe(s, 'p1'));
  server.close();
  assert.equal(action.act, 'move');
  assert.equal(seen.auth, 'Bearer test-key');
  assert.equal(seen.body.model, 'gpt-6-astra');
  assert.match(seen.body.messages[0].content, /Frontier Outpost/);
  assert.match(seen.body.messages[1].content, /Round 1 of 20/);
  assert.equal(trace.usage.prompt_tokens, 900);
});
