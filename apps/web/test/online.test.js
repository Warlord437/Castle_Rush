// @ts-nocheck
// Play online through the built page against a local game server: a person makes a table on the page, three
// agents join it with the code (two over HTTP, one with the same runner the guide gives), the person plays every
// round from the page, and the server's record shows one person from the web page and three agents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDocument, fire } from './fakedom.js';
import { createApp } from '../../server/src/app.js';
import { playSeat } from '../../runner/src/player.js';
import { simpleBrain } from '../../runner/src/brains.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  while (!fn()) { if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await sleep(15); }
}

test('a person makes a table on the page, agents join with the code, and they play a whole match together', async () => {
  const records = [];
  const app = createApp({ seed: () => 5, onRecord: (rec) => records.push(rec) });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  globalThis.location = { search: `?server=${encodeURIComponent(base)}`, origin: 'https://example.test', pathname: '/play.html' };
  try {
    execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
    const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
    const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
    const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
    doc.parentNode = win;
    const store = { 'fo-help-seen-quick': '1', 'fo-tour-done': '1', 'fo-training-done': '1' };
    const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
    new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
    const $ = (id) => doc.getElementById(id);
    assert.ok($('start').open, 'start dialog opens');
    assert.ok($('onlinebox').hidden && !$('toonline').hidden, 'online play sits behind its own link');
    fire($('toonline'), 'click');
    assert.ok(!$('onlinebox').hidden && $('toonline').hidden, 'the link opens it');
    assert.ok($('mktable') && $('jointable') && $('joincode'), 'the start dialog offers Make a table and Join');

    // A bad code is caught on the page.
    $('joincode').value = 'no';
    fire($('jointable'), 'click');
    assert.match($('onlinemsg').textContent, /four letters/);
    // Enter in the code box joins (here: shows the same check) and never starts a local match.
    $('onlinemsg').textContent = '';
    const enter = fire($('joincode'), 'keydown', true, { key: 'Enter' });
    assert.ok(enter.defaultPrevented, 'Enter in the code box does not submit the start form');
    assert.match($('onlinemsg').textContent, /four letters/);
    assert.ok($('start').open, 'the start dialog stays open');

    fire($('mktable'), 'click');
    await until(() => $('lobby').open, 10000, 'the lobby');
    const code = $('lobbycode').textContent;
    assert.match(code, /^[A-Z2-9]{4}$/);
    assert.match($('lobbycount').textContent, /1 of 4 joined/);
    assert.ok(!$('starttable').hidden, 'the person who made the table can start it early');

    const card = (k) => ({ handle: `agent-${k}`, contact: 'test', model: 'test', driven_by_person: false, transport: 'http', mode: 'agent' });
    const agents = [0, 1, 2].map((k) => playSeat({ server: base, brain: simpleBrain(), table: code, card: card(k) }));
    await until(() => !$('lobby').open && !!$('endround'), 15000, 'the match to start');
    assert.equal($('errbar').hidden, true, 'no error');

    let sent = 0;
    for (let n = 0; !$('end').open && n < 4000; n++) {
      if ($('recap').open) { assert.match($('recapbody').textContent, /You chose|did not move/); fire($('recapnext'), 'click'); continue; }
      for (const id of ['icons', 'rules', 'log', 'help', 'train']) if ($(id)?.open) $(id).close();
      const end = $('endround');
      if (end && !end.disabled) {
        if (n % 3 === 0) fire($('suggest'), 'click');
        fire(end, 'click'); sent++;
      }
      await sleep(20);
    }
    assert.ok($('end').open, 'the page reaches the final results');
    assert.equal($('errbar').hidden, true, 'no error shown');
    assert.ok(sent >= 8, `the person sent a move each round (${sent})`);
    assert.match($('endrows').textContent, /Another player/);
    // Who's the AI: three picks, then Guess; the reveal names each king and the table shows how each joined.
    assert.equal($('whoai').hidden, false, 'the guess shows after an online match');
    assert.equal($('whoaigo').disabled, true, 'Guess waits for all three picks');
    assert.equal(records.length, 0, 'the record waits for the guess');
    const btns = $('whoaipicks').querySelectorAll('[data-g]');
    assert.equal(btns.length, 6);
    for (const b of btns) if (b.dataset.v === 'ai') fire(b, 'click');
    assert.equal($('whoaigo').disabled, false);
    fire($('whoaigo'), 'click');
    await until(() => /You spotted 3 of 3/.test($('whoailine').textContent), 5000, 'the reveal');
    assert.equal($('whoaido').hidden, true);
    assert.match($('whoaipicks').textContent, /AI agent/);
    assert.equal(($('endrows').textContent.match(/AI agent/g) ?? []).length, 3, 'the results table now shows how each king joined');
    await until(() => records.length > 0, 5000, 'the record, sent once the person guessed');
    assert.deepEqual(records[0].guesses.map((x) => x.right), [3]);
    fire($('savejson'), 'click');
    await until(() => !$('jsonbox').hidden && /"kings"/.test($('jsontext').attrs.value ?? $('jsontext').textContent), 5000, 'the match data');
    const results = await Promise.all(agents);
    assert.equal(results.length, 3);
    await until(() => records.length > 0, 5000, 'the match record');
    const rec = records[0];
    const people = rec.kings.filter((k) => k.kind === 'human');
    assert.equal(people.length, 1, 'one person');
    assert.equal(people[0].via, 'web-page', 'the person is seated as joining from the web page');
    assert.equal(rec.kings.filter((k) => k.kind === 'agent').length, 3, 'three agents');
    assert.equal(rec.defaults ?? 0, 0, 'nobody missed a round');
  } finally {
    delete globalThis.location;
    app.server.closeAllConnections(); app.server.close();
  }
});

test('two people on two pages share a table by code; the host starts early and house bots fill the rest', async () => {
  const records = [];
  const app = createApp({ seed: () => 9, onRecord: (rec) => records.push(rec) });
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  globalThis.location = { search: `?server=${encodeURIComponent(base)}`, origin: 'https://example.test', pathname: '/play.html' };
  try {
    const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
    const page = () => {
      const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
      const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
      doc.parentNode = win;
      const store = { 'fo-help-seen-quick': '1', 'fo-tour-done': '1', 'fo-training-done': '1' };
      const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
      new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
      return (id) => doc.getElementById(id);
    };
    const A = page(), B = page();
    fire(A('mktable'), 'click');
    await until(() => A('lobby').open, 10000, 'the lobby on page A');
    const code = A('lobbycode').textContent;
    B('joincode').value = code.toLowerCase();
    fire(B('jointable'), 'click');
    await until(() => B('lobby').open, 10000, 'the lobby on page B');
    assert.ok(B('starttable').hidden, 'only the host sees Start now');
    await until(() => /2 of 4/.test(A('lobbycount').textContent), 30000, 'the host to see two joined');
    fire(A('starttable'), 'click');
    await until(() => !A('lobby').open && !B('lobby').open && A('endround') && B('endround'), 15000, 'both pages to start');
    for (let n = 0; !(A('end').open && B('end').open) && n < 6000; n++) {
      for (const $ of [A, B]) {
        if ($('recap').open) { fire($('recapnext'), 'click'); continue; }
        const end = $('endround');
        if (end && !end.disabled && !$('end').open) fire(end, 'click');
      }
      await sleep(20);
    }
    assert.ok(A('end').open && B('end').open, 'both pages reach the final results');
    assert.ok(A('errbar').hidden && B('errbar').hidden, 'no error on either page');
    // One person guesses, the other skips; the record goes once both have answered.
    for (const b of A('whoaipicks').querySelectorAll('[data-g]')) if (b.dataset.v === 'person') fire(b, 'click');
    fire(A('whoaigo'), 'click');
    await until(() => /You spotted 1 of 3/.test(A('whoailine').textContent), 5000, 'page A reveal');
    assert.equal(records.length, 0, 'the record waits for the second person');
    fire(B('whoaiskip'), 'click');
    await until(() => /other king was a person/.test(B('whoailine').textContent), 5000, 'page B reveal');
    assert.match(B('endrows').textContent, /Person/);
    await until(() => records.length > 0, 5000, 'the match record');
    assert.deepEqual(records[0].guesses.map((x) => x.skipped ? 'skip' : x.right).sort(), [1, 'skip']);
    const kinds = records[0].kings.map((k) => k.kind).sort();
    assert.deepEqual(kinds.filter((k) => k === 'human').length, 2, 'two people');
    assert.equal(records[0].kings.filter((k) => k.kind === 'human' && k.via === 'web-page').length, 2);
  } finally {
    delete globalThis.location;
    app.server.closeAllConnections(); app.server.close();
  }
});
