// @ts-nocheck
// Plays whole matches through the built page with a small fake DOM: start, the walkthrough, the icon guide,
// random clicks, Suggest a move, End round and the round results, to the final results. Any thrown error fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDocument, fire } from './fakedom.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function playPage(html, seed, ruleset) {
  let r = seed * 99991;
  const rand = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const store = {};
  const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, Math: Object.create(Math, { random: { value: rand } }), Date: { now: () => 1700000000000 + seed } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  assert.ok($('start').open, 'start dialog opens');
  for (const i of doc.querySelectorAll('input[name=rs]')) { if (i.attrs.value === ruleset) i.attrs.checked = ''; else delete i.attrs.checked; }
  fire($('startform'), 'submit');
  if (ruleset === 'quick') {
    assert.ok(!$('tour').hidden && !$('help').open, 'the first Quick game opens the walkthrough on the page');
    fire($('tourskip'), 'click');
    assert.ok($('tour').hidden, 'the walkthrough can be skipped');
  } else {
    assert.ok($('help').open, 'How to play opens on the first game');
    for (let n = 0; $('help').open && n < 20; n++) fire($('helpnext'), 'click');
    assert.ok(!$('help').open, 'How to play can be finished');
  }
  fire($('iconsbtn'), 'click');
  assert.ok($('icons').open && $('iconlist').querySelectorAll('li').length > 30, 'icon guide lists the icons');
  $('icons').close();
  let ended = 0;
  for (let clicks = 0; !$('end').open && clicks < 6000; clicks++) {
    if ($('recap').open) { assert.match($('recapbody').textContent, /You chose/); fire($('recapnext'), 'click'); continue; }
    for (const id of ['icons', 'rules', 'log', 'help']) if ($(id).open) $(id).close();
    const x = rand();
    if (x < 0.15) { fire($('suggest'), 'click'); continue; }
    if (x < 0.3) { fire($('endround'), 'click'); ended++; continue; }
    const pool = doc.querySelector('main').querySelectorAll('button').filter((b) => !b.disabled && b.id !== 'endround');
    if (pool.length) fire(pool[Math.floor(rand() * pool.length)], 'click');
  }
  assert.ok($('end').open, 'match reaches the final results');
  assert.ok($('errbar').hidden, 'no error shown');
  return { ended, round: Number(($('round').textContent.match(/\d+/) ?? [0])[0]), end: $('endbody')?.textContent ?? '' };
}

test('tile first: tapping a tile lists its moves under the map, and picking one plays it', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  let r = 7;
  const rand = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const g = { document: doc, window: win, localStorage: { getItem: () => '1', setItem() {} }, Math: Object.create(Math, { random: { value: rand } }), Date: { now: () => 1700000000007 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  fire($('startform'), 'submit');
  let played = 0;
  for (let round = 0; round < 40 && !$('end').open; round++) {
    if ($('recap').open) { fire($('recapnext'), 'click'); continue; }
    const tiles = doc.querySelectorAll('.tile');
    for (let tries = 0; tries < 81; tries++) {
      fire(tiles[Math.floor(rand() * tiles.length)], 'click');
      const moves = ($('tilecard').querySelector('.here')?.querySelectorAll('button') ?? []);
      if (moves.length) {
        fire(moves[0], 'click');
        assert.match($('lock').textContent, /Ready/, 'picking a move from the tile card readies the round');
        played++;
        break;
      }
    }
    fire($('endround'), 'click');
  }
  assert.ok(played >= 7, `played ${played} rounds from the tile card`);
  assert.ok($('errbar').hidden);
});

test('whole matches play through the page in both rulesets', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  for (const [seed, rs] of [[1, 'final-wave1'], [2, 'final'], [3, 'final-wave1']]) { const r = playPage(html, seed, rs); assert.ok(r.ended >= 19, JSON.stringify(r).slice(0, 400)); }
  // (more than 19 end-round presses: a crown can end the match from round 19)
});

test('Quick mode plays through the page, and the guide plays a whole match', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  for (const seed of [4, 5]) assert.ok(playPage(html, seed, 'quick').ended >= 8);
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const store = {};
  const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, Math, Date: { now: () => 1700000000011 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  assert.equal(doc.querySelector('input[name=rs]:checked').attrs.value, 'training', 'a new player starts on Training');
  for (const i of doc.querySelectorAll('input[name=rs]')) { if (i.attrs.value === 'quick') i.attrs.checked = ''; else delete i.attrs.checked; }
  assert.ok($('guided').checked, 'the guide is on by default');
  fire($('startform'), 'submit');
  if (!$('tour').hidden) fire($('tourskip'), 'click');
  assert.ok(!$('coach').hidden, 'the guide shows');
  assert.ok($('signal').hidden && $('offers').hidden && $('peace').hidden, 'Quick hides signals, offers and the peace count');
  const acts = [...doc.querySelectorAll('[data-act]')].map((b) => b.dataset.act);
  assert.ok(acts.every((a) => ['claim', 'fortify', 'harvest', 'wait'].includes(a)), `only the Quick moves show: ${acts}`);
  let rounds = 0;
  for (let i = 0; i < 40 && !$('end').open; i++) {
    if ($('recap').open) { fire($('recapnext'), 'click'); continue; }
    assert.ok($('coach').querySelectorAll('li').length > 0, 'the guide gives advice every round');
    const use = $('coachuse');
    if (use) { fire(use, 'click'); assert.match($('lock').textContent, /Ready/); }
    fire($('endround'), 'click'); rounds++;
  }
  assert.ok($('end').open && rounds === 8, `guided match ends after 8 rounds (${rounds})`);
  assert.ok($('errbar').hidden);
});

test('with a collector set, a match is shared only when the player ticks Share', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe', env: { ...process.env, FO_COLLECT_URL: 'https://example.org/collect' } });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe', env: { ...process.env, FO_COLLECT_URL: '' } });
  for (const tick of [false, true]) {
    const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
    const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
    doc.parentNode = win;
    const store = { 'fo-help-seen-quick': '1', 'fo-training-done': '1' }, posts = [];
    const fetch = (url, o) => { posts.push([url, o]); return Promise.resolve({}); };
    const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, Math, Date, fetch };
    new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
    const $ = (id) => doc.getElementById(id);
    assert.ok(!$('sharewrap').hidden, 'the Share box shows when a collector is set');
    assert.equal($('share').checked, false, 'Share starts unticked');
    $('share').checked = tick;
    fire($('startform'), 'submit');
    for (let i = 0; i < 40 && !$('end').open; i++) {
      if ($('recap').open) { fire($('recapnext'), 'click'); continue; }
      fire($('endround'), 'click');
    }
    assert.ok(game_over($), 'the match ends');
    assert.equal(posts.length, tick ? 1 : 0, `ticked ${tick}: ${posts.length} sends`);
    if (tick) {
      const [url, o] = posts[0], env = JSON.parse(o.body);
      assert.equal(url, 'https://example.org/collect');
      assert.equal(env.format, 'frontier-outpost-upload/v1');
      assert.equal(env.match.format, 'frontier-outpost-match/v1');
      assert.equal(env.match.rounds.length, 8);
      assert.equal(store['fo-share'], '1', 'the choice is remembered');
    }
  }
});
function game_over($) { return $('end').open || $('recap').open || /over/i.test($('round').textContent); }

test('the walkthrough points at the real page: tap the tile, press Claim, end the round, then it hands over', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const store = { 'fo-training-done': '1' }; // a returning player, so Quick is picked and the walkthrough runs
  const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, Math, Date: { now: () => 1700000000021 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  fire($('startform'), 'submit');
  const title = () => $('tourtitle').textContent;
  assert.ok(!$('tour').hidden);
  assert.equal(title(), 'Your castle');
  fire($('tournext'), 'click');
  assert.equal(title(), 'Grain');
  fire($('tournext'), 'click');
  assert.equal(title(), 'Pick a tile');
  assert.ok($('tournext').hidden, 'no Next button: the player has to tap the tile');
  const tile = $('tourtext').textContent.match(/Tap ([A-I][1-9])/)[1];
  fire(doc.querySelector(`[data-t="${tile}"]`), 'click');
  assert.equal(title(), 'Choose a move');
  const claim = $('tilecard').querySelectorAll('[data-opt]').find((b) => /claim/i.test(b.textContent));
  fire(claim, 'click');
  assert.equal(title(), 'End the round');
  assert.match($('lock').textContent, /Ready/);
  fire($('endround'), 'click');
  assert.ok($('recap').open && $('tour').hidden, 'the walkthrough waits while the round results show');
  fire($('recapnext'), 'click');
  assert.ok(!$('tour').hidden);
  assert.match(title(), new RegExp(`${tile} is yours|A clash`));
  fire($('tournext'), 'click');
  assert.equal(title(), 'Your guide');
  assert.equal($('tournext').textContent, 'Start playing');
  fire($('tournext'), 'click');
  assert.ok($('tour').hidden && store['fo-tour-done'] === '1', 'finished, and it does not come back next game');
  assert.ok($('errbar').hidden);
  fire($('newbtn'), 'click');
  fire($('startform'), 'submit');
  assert.ok($('tour').hidden && !$('help').open, 'second game: no walkthrough');
});

test('Training: moves unlock one a round, it ends after the first scoring, and the match can go on as Quick', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const store = {};
  const g = { document: doc, window: win, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, Math, Date: { now: () => 1700000000023 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  assert.equal(doc.querySelector('input[name=rs]:checked').attrs.value, 'training');
  assert.match($('privacy').textContent, /Training stays in this page/);
  fire($('startform'), 'submit');
  assert.ok($('tour').hidden && !$('help').open, 'Training replaces the walkthrough');
  const expect = [/claim/i, /harvest/i, /fortify/i];
  for (let r = 1; r <= 3; r++) {
    assert.match($('round').textContent, new RegExp(`Training round ${r} of 3`));
    assert.match($('banner').textContent, new RegExp(`Training ${r} of 3`));
    if (r === 1) assert.match($('banner').textContent, /Claim/);
    if (r === 2) { assert.match($('banner').textContent, /New move: Harvest/); assert.match($('tilecard').textContent, /Harvest \(double income\)/, 'Harvest sits under the map, as the step bar says'); }
    if (r === 3) assert.match($('banner').textContent, /New move: Fortify/);
    if (r <= 3) assert.match($('coach').textContent, expect[r - 1], `round ${r}: the guide suggests the new move`);
    if (r === 1) assert.doesNotMatch($('tilecard').textContent + $('coach').textContent, /harvest \(double|No tile needed/i, 'no Harvest line in round 1');
    const use = doc.querySelector('[data-coachuse]');
    if (use) { fire(use, 'click'); assert.match($('lock').textContent, /Ready/); }
    fire($('endround'), 'click');
    assert.ok($('recap').open);
    if (r === 3) assert.equal($('recapnext').textContent, 'Finish training');
    fire($('recapnext'), 'click');
  }
  assert.ok($('train').open, 'the Training done sheet opens after round 3');
  assert.match($('trainline').textContent, /After 3 rounds .*(You are in the lead|The leader has \d+)/);
  assert.equal(store['fo-training-done'], '1');
  fire($('trainkeep'), 'click');
  assert.ok(!$('train').open);
  assert.match($('round').textContent, /Round 4 of 8/);
  for (let i = 0; i < 40 && !$('end').open; i++) {
    if ($('recap').open) { fire($('recapnext'), 'click'); continue; }
    fire($('endround'), 'click');
  }
  assert.ok($('end').open, 'the match plays on to the end');
  assert.ok($('errbar').hidden);
  fire($('again'), 'click');
  assert.equal(doc.querySelector('input[name=rs]:checked').attrs.value, 'quick', 'after Training, Quick is the default');
});

test('Full rules is tile first too: dots before any action, and a king\'s tile offers moves and signals toward that king', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const html = readFileSync(resolve(root, 'apps/web/dist/index.html'), 'utf8');
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const g = { document: doc, window: win, localStorage: { getItem: () => '1', setItem() {} }, Math, Date: { now: () => 1700000000011 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const $ = (id) => doc.getElementById(id);
  for (const i of doc.querySelectorAll('input[name=rs]')) { if (i.attrs.value === 'final') i.attrs.checked = ''; else delete i.attrs.checked; }
  fire($('startform'), 'submit');
  if ($('help').open) $('help').close();
  const legal = () => doc.querySelectorAll('.tile').filter((t) => /\blegal\b/.test(t.attrs.class ?? ''));
  assert.ok(legal().length > 0, 'dots show before an action is picked');
  assert.match($('lock').textContent, /tap a tile/);
  // A dotted tile lists its moves; picking one readies the round.
  fire(legal()[0], 'click');
  const here = $('tilecard').querySelector('.here').querySelectorAll('button');
  assert.ok(here.length > 0, 'the tile card lists moves');
  fire(here[0], 'click');
  assert.match($('lock').textContent, /Ready/);
  // Another king's tile: stance and pact offer right on the card, and they show in the round summary.
  const theirs = doc.querySelectorAll('.tile').find((t) => /held by (Oak|Spruce|Rowan)/.test(t.attrs['aria-label'] ?? ''));
  const king = theirs.attrs['aria-label'].match(/held by (\w+)/)[1];
  fire(theirs, 'click');
  assert.match($('tilecard').textContent, new RegExp(`Toward ${king}`));
  // Round 1: no king's land touches yours yet, so the card must not offer Raid (it would pick a move with no target).
  assert.doesNotMatch($('tilecard').textContent, /Raid a neighbour/);
  const ally = $('tilecard').querySelectorAll('button').find((b) => b.attrs['data-dip'] === `stance:ally:${king}`);
  fire(ally, 'click');
  assert.match($('lock').textContent, new RegExp(`Ally toward ${king}`));
  const nap = $('tilecard').querySelectorAll('button').find((b) => b.attrs['data-dip'] === `pact:NON_AGGRESSION:${king}`);
  fire(nap, 'click');
  assert.match($('lock').textContent, new RegExp(`Offer non-aggression to ${king}`));
  assert.doesNotMatch($('lock').textContent, /Ally toward/, 'one signal a round');
  fire(nap, 'click');
  assert.doesNotMatch($('lock').textContent, /non-aggression/, 'tapping it again takes it back');
  // The tapped tile's card pops up next to it, and its close button puts it back under the map.
  assert.match($('tilecard').attrs.class, /\bpop\b/);
  const x = $('tilecard').querySelector('[data-unpick]');
  assert.ok(x, 'the popped card has a close button');
  fire(x, 'click');
  assert.doesNotMatch($('tilecard').attrs.class, /\bpop\b/);
  assert.ok($('errbar').hidden);
});
