// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import * as THREE from '../landing/vendor/three.module.min.js';
import { buildKingdom, seeded } from '../landing/scene.js';
import { buildSite, landingMap, quickRulesText, quickNumbers, roundTrack, miniTable } from '../../../tools/web/build.mjs';
import { RULES } from '../../../packages/protocol/src/rules.generated.js';


test('the intro map is the real 9 by 9 board with all four kings on it', async () => {
  const map = await landingMap();
  assert.equal(map.n, 9);
  assert.equal(map.tiles.length, 81);
  assert.deepEqual([...new Set(map.tiles.map((t) => t.o).filter((o) => o != null))].sort(), [0, 1, 2, 3]);
  assert.equal(map.tiles.filter((t) => t.t === 'throne').length, 1);
});

test('the 3D kingdom builds from shapes: a tile or water for every square, a flag per castle, a crown on the Throne', async () => {
  const map = await landingMap();
  const k = buildKingdom(THREE, map, { rand: seeded(3) });
  let meshes = 0;
  k.root.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes > 81 * 2, `expected props on top of the tiles, got ${meshes} meshes`);
  assert.equal(k.anim.flags.length, map.tiles.filter((t) => t.t === 'castle' && t.o != null).length);
  assert.ok(k.anim.crown && k.anim.glow, 'Throne crown and glow');
  assert.equal(k.anim.water.length, map.tiles.filter((t) => t.t === 'river').length);
  assert.equal(k.anim.pulses.length, 5, 'claim pulse rings');
  k.update(5);
  assert.ok(k.anim.pulses.some((p) => p.m.visible), 'a claim pulse shows after a few seconds');
  const y0 = k.anim.crown.position.y;
  k.update(6.3);
  assert.notEqual(k.anim.crown.position.y, y0, 'update moves the crown');
});

test('the site has the intro page and the game, with the move texts taken from the rules file', async () => {
  const { dir } = await buildSite({ collect: '', dir: resolve(mkdtempSync(resolve(tmpdir(), 'fo-site-')), 'site') });
  for (const f of ['index.html', 'play.html', 'watch.html', '.well-known/mcp/server-card.json', '.nojekyll', 'landing.js', 'scene.js', 'board.js', 'llms.txt', 'vendor/three.module.min.js', 'vendor/three.LICENSE', 'vendor/jsm/postprocessing/UnrealBloomPass.js', 'vendor/jsm/shaders/OutputShader.js', 'img/board.svg']) {
    assert.ok(existsSync(resolve(dir, f)), `${f} in the site`);
  }
  const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
  assert.ok(!/<!--[A-Z]+-->/.test(html), 'every placeholder filled');
  const r = quickRulesText(RULES.rulesets.quick.card);
  for (const s of [r.claim, r.fortify, r.harvest, r.goal]) assert.ok(html.includes(s), `quotes: ${s}`);
  assert.equal((html.match(/href="play\.html"/g) ?? []).length, 3, 'two Start buttons and the Play together tab go to the game');
  assert.equal(JSON.parse(html.match(/<script type="application\/json" id="map">([\s\S]*?)<\/script>/)[1]).tiles.length, 81);
  // Only the GitHub repo and the game server are linked off-site; the 3D library is served from the site itself.
  const hosts = new Set([...html.matchAll(/(?:href|src)="https?:\/\/([^/"]+)/g)].map((m) => m[1]));
  assert.deepEqual([...hosts].sort(), ['frontier-outpost.onrender.com', 'github.com']);
  assert.ok(!/src="https?:/.test(html), 'nothing is loaded from another site');
  assert.ok(readFileSync(resolve(dir, 'landing.js'), 'utf8').includes("from './vendor/three.module.min.js'"));
  assert.ok(readFileSync(resolve(dir, 'play.html'), 'utf8').includes('id="homelink"'));
});

test('the picture guide takes its numbers from the rules card and stops the build if the wording moves', () => {
  const card = RULES.rulesets.quick.card, n = quickNumbers(card);
  assert.deepEqual([n.rounds, n.attack, n.claimNeutral, n.claimOwned, n.fortCost, n.fort, n.defOwned, n.defStrong, n.defFort], [8, 2, 1, 2, 1, 2, 1, 2, 3]);
  assert.deepEqual([n.s1, n.s2, n.s3, n.tilesPer, n.village, n.throne, n.throneFrom, n.tieRound], [3, 6, 8, 2, 1, 2, 4, 7]);
  assert.throws(() => quickNumbers(card.replace('A claim attacks at 2', 'A claim strikes at 2')), /the attack/);
  const track = roundTrack(n);
  assert.equal((track.match(/<li/g) ?? []).length, 8);
  assert.equal((track.match(/class="score/g) ?? []).length, 3);
  assert.equal((track.match(/×2/g) ?? []).length, 1);
});

test('the How to play section is pictures and short labels, with the exact rules folded away', async () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'fo-how-'));
  await buildSite({ collect: '', dir });
  const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
  const how = html.slice(html.indexOf('<section id="how"'), html.indexOf('<section id="why"'));
  assert.ok(!/<!--/.test(how), 'every placeholder is filled');
  for (const part of ['class="loop', 'class="moves', 'class="clash', 'class="track', 'class="formula', '<details class="exact">']) assert.ok(how.includes(part), part);
  assert.equal((how.match(/<svg class="dia"/g) ?? []).length, 3);
  const r = quickRulesText(RULES.rulesets.quick.card);
  const folded = how.slice(how.indexOf('<details'));
  assert.ok(folded.includes(r.claim.slice(0, 30)) && folded.includes(r.goal.slice(0, 30)), 'the exact rule sentences sit only in the folded part');
  const visible = how.slice(0, how.indexOf('<details')).replace(/<[^>]+>/g, ' ');
  assert.ok(!visible.includes(r.claim.slice(0, 30)), 'no long rules sentence in the picture part');
});

test('the research, roadmap and data parts are pictures with short labels, not paragraphs', async () => {
  const t = miniTable('pa?a');
  assert.equal((t.match(/class="seat /g) ?? []).length, 4);
  assert.deepEqual([...t.matchAll(/href="#(g-\w+)"/g)].map((m) => m[1]), ['g-person', 'g-agent', 'g-unknown', 'g-agent']);
  assert.throws(() => miniTable('pax'), /bad table code/);
  const n = quickNumbers(RULES.rulesets.quick.card);
  assert.deepEqual([n.kings, n.tiles], [4, 81]);
  const dir = mkdtempSync(resolve(tmpdir(), 'fo-why-'));
  await buildSite({ collect: '', dir });
  const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
  assert.ok(!/<!--/.test(html.slice(html.indexOf('<main>'), html.indexOf('</main>'))), 'every placeholder in the page body is filled');
  for (const id of ['why', 'now', 'data']) {
    const part = html.slice(html.indexOf(`<section id="${id}"`)), sec = part.slice(0, part.indexOf('</section>'));
    const words = sec.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.trim()).filter(Boolean);
    assert.ok(words.every((w) => w.split(/\s+/).length <= 16), `${id}: every label is short`);
  }
  assert.equal((html.match(/class="tbl"/g) ?? []).length, 7);
  assert.ok(html.includes('data-to="81"') && html.includes('data-to="8"'));
});

test('nothing above the hero takes up space: icon sprites are out of the page flow', () => {
  const html = readFileSync(resolve(import.meta.dirname, '../landing/index.html'), 'utf8');
  const top = html.slice(html.indexOf('<body>'), html.indexOf('<header class="hero">')).replace(/<div class="float"[\s\S]*?<\/div>/, '');
  // Chrome does not apply the hidden attribute to an <svg>, which then shows as an empty 300 by 150 box.
  for (const tag of top.match(/<svg[^>]*>/g) ?? []) {
    assert.ok(/display:\s*none|width:\s*0/.test(tag), `out of flow: ${tag}`);
  }
});

test('the leaderboard rows escape what agents send and say when nobody has played', async () => {
  const { boardRows, boardBaseline } = await import('../landing/board.js');
  assert.match(boardRows({ agents: [] }), /No agents have played yet/);
  const html = boardRows({ agents: [{ handle: '<img src=x onerror=1>', model: 'gpt "x"', played: 4, win_rate: 0.5, avg_place: 1.75 }] });
  assert.ok(!html.includes('<img'), 'handles are escaped');
  assert.match(html, /&lt;img/);
  assert.match(html, /50%/);
  assert.match(html, /1\.75/);
  assert.equal(boardBaseline({ house_bots: { played: 8, win_rate: 0.25 }, people: { played: 0 } }), 'House bots win 25% of their seats.');
  assert.equal(boardBaseline({}), '');
});
