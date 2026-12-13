// @ts-check
// The browser game's controller: full matches end, the same seed replays the same match, your chosen option is the
// move the engine resolves, and the built page imports nothing outside its own folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalGame, RULESETS } from '../src/game.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

/** @param {LocalGame} g @param {number} k */
function playOut(g, k) {
  const picks = [];
  while (!g.over) {
    const v = g.view();
    assert.ok(v.options.length > 0, `round ${v.round} has options`);
    const o = v.options[(v.round * 7 + k) % v.options.length];
    const res = g.play(o.action);
    assert.equal(res?.effective[g.me].act, o.action.act, `round ${v.round}: your ${o.type} was resolved as chosen`);
    picks.push(o.id);
  }
  return picks;
}

test('full matches end with four ranked kings in both rulesets', () => {
  for (const ruleset of Object.keys(RULESETS)) for (let seed = 1; seed <= 6; seed++) {
    const g = new LocalGame({ ruleset, seed });
    playOut(g, seed);
    const r = g.result();
    assert.equal(r.rows.length, 4);
    assert.ok(r.rows.every((x) => x.place >= 1 && x.place <= 4));
    assert.equal(r.rows.filter((x) => x.you).length, 1);
    assert.ok(r.round >= 1 && r.round <= 27);
  }
});

test('the same seed replays the same match', () => {
  const a = new LocalGame({ seed: 42 }), b = new LocalGame({ seed: 42 });
  assert.deepEqual(playOut(a, 3), playOut(b, 3));
  assert.deepEqual(a.result(), b.result());
  assert.deepEqual(a.bots, b.bots);
});

test('signals and answers reach the engine: a pact offer to a bot is public next round', () => {
  const g = new LocalGame({ ruleset: 'final-wave1', seed: 7, seat: 0 });
  g.play({ act: 'harvest', signal: { type: 'pact', king: 1, pact: 'NON_AGGRESSION' } });
  assert.ok(g.state.offers.some((o) => o.from === 0 && o.to === 1 && o.type === 'NON_AGGRESSION'));
  g.play({ act: 'wait', signal: { type: 'stance', king: 2, stance: 'hostile' } });
  assert.equal(g.state.players[0].stance[2], -1);
});

test('the built page imports only its own files and inlines the icon sprite', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const dist = resolve(root, 'apps/web/dist');
  const files = [...readdirSync(dist).filter((f) => f.endsWith('.js')), ...readdirSync(resolve(dist, 'engine')).map((f) => `engine/${f}`)];
  for (const f of files) {
    const src = readFileSync(resolve(dist, f), 'utf8');
    for (const m of src.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)) {
      assert.ok(m[1].startsWith('./'), `${f} imports ${m[1]}`);
      const target = resolve(dirname(resolve(dist, f)), m[1]);
      assert.ok(target.startsWith(dist), `${f} reaches outside dist`);
      readFileSync(target);
    }
  }
  const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
  assert.ok(html.includes('<symbol id="i-throne"'));
  assert.ok(!html.includes('<!--SPRITE-->'));
});
