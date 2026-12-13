// The match outbox: nothing is sent without a collector URL, a failed send stays queued, and each match goes once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCollector, UPLOAD_FORMAT } from '../src/collect.js';
import { collectUrl } from '../../../tools/web/build.mjs';

const memStore = () => { const m = {}; return { m, get: (k) => m[k] ?? null, set: (k, v) => { m[k] = String(v); } }; };
let n = 0;
const rand = () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);

test('with no collector URL nothing is queued or sent', async () => {
  const sent = [];
  const c = makeCollector({ url: '', store: memStore(), send: async (u, b) => sent.push(b), now: () => 0, rand });
  assert.equal(c.enabled, false);
  assert.equal(c.queue({ seed: 1 }), null);
  assert.equal(await c.flush(), 0);
  assert.equal(sent.length, 0);
});

test('a shared match is sent once, as one envelope', async () => {
  const sent = [], store = memStore();
  const c = makeCollector({ url: 'https://example.org/collect', store, send: async (u, b) => { sent.push([u, JSON.parse(b)]); }, now: () => 1700000000000, rand });
  const id = c.queue({ format: 'frontier-outpost-match/v1', seed: 9 });
  assert.equal(c.pending(), 1);
  assert.equal(await c.flush(), 1);
  assert.equal(c.pending(), 0);
  assert.equal(await c.flush(), 0, 'nothing is sent twice');
  const [url, env] = sent[0];
  assert.equal(url, 'https://example.org/collect');
  assert.equal(env.format, UPLOAD_FORMAT);
  assert.equal(env.matchId, id);
  assert.equal(env.playerId, c.playerId(), 'the same random player ID every time');
  assert.equal(env.sentAt, '2023-11-14T22:13:20.000Z');
  assert.equal(env.match.seed, 9);
  assert.deepEqual(Object.keys(env).sort(), ['build', 'consent', 'format', 'match', 'matchId', 'playerId', 'sentAt']);
});

test('a failed send stays queued and goes later', async () => {
  let online = false;
  const sent = [], store = memStore();
  const c = makeCollector({ url: 'https://example.org/collect', store, send: async (u, b) => { if (!online) throw new Error('offline'); sent.push(b); }, now: () => 0, rand });
  c.queue({ seed: 1 }); c.queue({ seed: 2 });
  assert.equal(await c.flush(), 0);
  assert.equal(c.pending(), 2);
  // a new page load reads the same outbox
  const again = makeCollector({ url: 'https://example.org/collect', store, send: async (u, b) => { sent.push(b); }, now: () => 0, rand });
  online = true;
  assert.equal(await again.flush(), 2);
  assert.deepEqual(sent.map((b) => JSON.parse(b).match.seed), [1, 2]);
});

test('the outbox keeps at most 50 matches and survives a broken store value', async () => {
  const store = memStore();
  store.set('fo-outbox', 'not json');
  const c = makeCollector({ url: 'https://example.org/c', store, send: null, now: () => 0, rand });
  assert.equal(c.pending(), 0);
  for (let i = 0; i < 60; i++) c.queue({ seed: i });
  assert.equal(c.pending(), 50);
});

test('the build only accepts a plain https collector address', () => {
  assert.equal(collectUrl(''), '');
  assert.equal(collectUrl(' https://abc.supabase.co/rest/v1/matches '), 'https://abc.supabase.co/rest/v1/matches');
  assert.equal(collectUrl('https://script.google.com/macros/s/AKfy-cb_1/exec'), 'https://script.google.com/macros/s/AKfy-cb_1/exec');
  for (const bad of ['http://x.org', 'javascript:alert(1)', 'https://x.org/"></script>', 'https://x.org/a b']) assert.throws(() => collectUrl(bad));
});
