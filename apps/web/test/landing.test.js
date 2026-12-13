// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import * as THREE from '../landing/vendor/three.module.min.js';
import { buildKingdom, seeded } from '../landing/scene.js';
import { buildSite, landingMap, quickRulesText } from '../../../tools/web/build.mjs';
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
  for (const f of ['index.html', 'play.html', 'landing.js', 'scene.js', 'vendor/three.module.min.js', 'vendor/three.LICENSE', 'vendor/jsm/postprocessing/UnrealBloomPass.js', 'vendor/jsm/shaders/OutputShader.js', 'img/board.svg']) {
    assert.ok(existsSync(resolve(dir, f)), `${f} in the site`);
  }
  const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
  assert.ok(!/<!--[A-Z]+-->/.test(html), 'every placeholder filled');
  const r = quickRulesText(RULES.rulesets.quick.card);
  for (const s of [r.claim, r.fortify, r.harvest, r.goal]) assert.ok(html.includes(s), `quotes: ${s}`);
  assert.equal((html.match(/href="play\.html"/g) ?? []).length, 2, 'two Start buttons go to the game');
  assert.equal(JSON.parse(html.match(/<script type="application\/json" id="map">([\s\S]*?)<\/script>/)[1]).tiles.length, 81);
  // Only the GitHub repo is linked off-site; the 3D library is served from the site itself.
  const hosts = new Set([...html.matchAll(/(?:href|src)="https?:\/\/([^/"]+)/g)].map((m) => m[1]));
  assert.deepEqual([...hosts], ['github.com']);
  assert.ok(readFileSync(resolve(dir, 'landing.js'), 'utf8').includes("from './vendor/three.module.min.js'"));
  assert.ok(readFileSync(resolve(dir, 'play.html'), 'utf8').includes('id="homelink"'));
});
