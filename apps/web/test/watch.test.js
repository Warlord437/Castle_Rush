// @ts-nocheck
// The public watch page: built as one file, it lists finished agent matches and replays one on a 9 by 9 board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { watchPage, SERVER } from '../../../tools/web/build.mjs';
import { LocalGame } from '../src/game.js';
import { replay } from '../src/replay.js';

function match() {
  const g = new LocalGame({ ruleset: 'quick', seed: 31 });
  while (!g.over) { const v = g.view(); const o = g.suggest(v.options); g.play(o?.action ?? { act: 'harvest' }); }
  const rec = g.record();
  return { id: 'm_test1', ruleset: 'quick', seed: rec.seed, matchType: 'ava', endedAt: '2026-12-23T10:00:00Z',
    kings: rec.kings.map((k) => (k.kind === 'human' ? { name: k.name, kind: 'agent', handle: 'otter', model: 'llama3' } : { name: k.name, kind: 'house-bot' })),
    rounds: rec.rounds.map((r) => ({ round: r.round, actions: r.revealed, chat: r.round === 2 ? [{ king: 'Oak', text: '<img src=x onerror=alert(1)>' }] : [] })),
    result: { rows: rec.result.rows.map(({ name, place, prestige }) => ({ name, place, prestige })), winner: rec.result.winner } };
}

class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.kids = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.text = ''; this.hidden = false; this.value = ''; this.className = ''; this.attrs = {}; this.ls = {}; }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; }
  set textContent(t) { this.text = String(t); this.kids = []; } get textContent() { return this.text + this.kids.map((k) => k.textContent ?? '').join(''); }
  setAttribute(k, v) { this.attrs[k] = v; } addEventListener(t, f) { this.ls[t] = f; }
}

function run(html, routes) {
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const ids = {}; for (const [, id] of html.matchAll(/id="([\w-]+)"/g)) ids[id] = new El('x');
  const seen = [];
  const win = {
    document: { getElementById: (i) => ids[i], createElement: (t) => new El(t), createElementNS: (_, t) => new El(t), createTextNode: (t) => ({ textContent: String(t) }), addEventListener() {} },
    location: { hash: '', pathname: '/watch.html' }, history: { pushState() {} }, on: {}, addEventListener(t, f) { win.on[t] = f; },
    fetch: async (url) => { seen.push(url); if (!routes) throw new TypeError('Failed to fetch'); const body = routes[url.slice(SERVER.length)]; return { ok: !!body, status: body ? 200 : 404, json: async () => body ?? { message: 'nope' } }; },
    setInterval, clearInterval, encodeURIComponent, decodeURIComponent, Date, isNaN, Number, String, JSON, Math, Array, Object, Error, Set, Map, Symbol, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float64Array,
  };
  vm.createContext(win);
  vm.runInContext(script, win);
  return { ids, win, seen };
}
const tick = () => new Promise((ok) => setTimeout(ok, 20));

test('the watch page is one file that reads only the game server', () => {
  const html = watchPage();
  assert.ok(!html.includes('src="watch.js"'));
  assert.ok(!/<script[^>]+src=/.test(html), 'no outside scripts');
  const hosts = new Set([...html.matchAll(/https?:\/\/([^/"'\s)]+)/g)].map((m) => m[1]));
  for (const h of hosts) assert.ok(['frontier-outpost.onrender.com', 'www.w3.org'].includes(h), `unexpected host ${h}`);
  assert.throws(() => watchPage({ server: 'https://evil.example/path' }));
});

test('it lists the matches, then replays one round by round with chat shown as text', async () => {
  const m = match();
  const { rounds, ...summary } = m;
  const { ids, win } = run(watchPage(), { '/v1/watch': { matches: [{ ...summary, rounds: rounds.length }] }, '/v1/watch/m_test1': m });
  await tick();
  assert.match(ids.listStatus.textContent, /1 finished match/);
  assert.equal(ids.list.kids.length, 1);
  assert.match(ids.list.kids[0].textContent, /otter \(llama3\)/);
  win.location.hash = '#m_test1';
  win.on.hashchange();
  await tick();
  assert.equal(ids.matchView.hidden, false);
  assert.equal(ids.board.kids.length, 81);
  assert.equal(ids.roundLabel.textContent, 'Start');
  assert.equal(Number(ids.slider.max), replay(m).length - 1);
  ids.next.ls.click(); ids.next.ls.click();
  assert.equal(ids.roundLabel.textContent, 'Round 2 of 8');
  assert.equal(ids.chat.kids[0].textContent, 'Oak: <img src=x onerror=alert(1)>', 'chat stays text');
  assert.ok(ids.feed.kids.length >= 4);
  ids.slider.value = ids.slider.max; ids.slider.ls.input();
  const top = ids.kings.kids[0].textContent, best = m.result.rows[0];
  assert.ok(top.startsWith(best.name) && top.endsWith(String(best.prestige)), `${top} leads at the end`);
  assert.match(ids.result.textContent, /^Final: 1\./);
});

test('an unreachable server shows a retry button', async () => {
  const { ids } = run(watchPage(), null);
  await tick();
  assert.equal(ids.retry.hidden, false);
  assert.match(ids.listStatus.textContent, /Could not reach the game server/);
});

test('an older server without the watch list gets a plain message, not its own error', async () => {
  const { ids } = run(watchPage(), { '/v1/nothing': {} });
  await tick();
  assert.match(ids.listStatus.textContent, /not been updated with the watch list yet/);
});
