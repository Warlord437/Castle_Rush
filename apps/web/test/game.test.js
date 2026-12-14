// @ts-check
// The browser game's controller: full matches end, the same seed replays the same match, your chosen option is the
// move the engine resolves, and the built page imports nothing outside its own folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalGame, RULESETS, TRAIN_ROUNDS, TRAIN_UNLOCK } from '../src/game.js';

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

test('the build is one self-contained page: styles, icons and every script inline, no outside imports', () => {
  execFileSync(process.execPath, [resolve(root, 'tools/web/build.mjs')], { stdio: 'pipe' });
  const dist = resolve(root, 'apps/web/dist');
  assert.deepEqual(readdirSync(dist).sort(), ['index.html', 'site']);
  const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
  assert.ok(html.includes('<symbol id="i-castle"'), 'sprite inlined');
  assert.ok(!/<script[^>]+src=/.test(html) && !/<link[^>]+stylesheet[^>]+href="(?!https:\/\/fonts)/.test(html), 'no local script or style files');
  const js = html.match(/<script>\n([\s\S]*?)\n<\/script>/)?.[1] ?? '';
  assert.ok(js.length > 10000, 'script inlined');
  assert.ok(!/^\s*(import|export)\b/m.test(js), 'no module syntax left');
  assert.doesNotThrow(() => new Function(js), 'inline script parses');
  for (const id of ['help', 'icons', 'recap', 'suggest', 'errbar']) assert.ok(html.includes(`id="${id}"`), `page has #${id}`);
});

test('a suggested move is always one of your legal options and never changes the match', () => {
  const g = new LocalGame({ ruleset: 'final-wave1', seed: 11 });
  const h = new LocalGame({ ruleset: 'final-wave1', seed: 11 });
  while (!g.over) {
    const v = g.view();
    const o = g.suggest(v.options);
    if (o) assert.ok(v.options.some((x) => x.id === o.id));
    g.play(o ? o.action : { act: 'wait' });
    h.play(o ? o.action : { act: 'wait' });
  }
  assert.deepEqual(g.result(), h.result());
});

test('a finished match exports as one JSON record that replays to the same result', () => {
  const g = new LocalGame({ ruleset: 'final-wave1', seed: 21 });
  while (!g.over) g.play({ act: 'harvest' });
  const rec = JSON.parse(JSON.stringify(g.record()));
  assert.equal(rec.format, 'frontier-outpost-match/v1');
  assert.equal(rec.kings.filter((k) => k.player === 'human').length, 1);
  assert.deepEqual(rec.kings.map((k) => k.kind).sort(), ['house-bot', 'house-bot', 'house-bot', 'human']);
  const me = rec.kings.find((k) => k.kind === 'human');
  assert.equal(me.via, 'web-page');
  assert.equal(me.verified, false, 'open play is an unverified human');
  assert.ok(rec.kings.filter((k) => k.kind === 'house-bot').every((k) => k.via === 'engine' && k.strategy));
  assert.equal(rec.rounds.length, g.log.length);
  const h = new LocalGame({ ruleset: rec.ruleset, seed: rec.seed });
  for (const r of rec.rounds) h.play(r.revealed[h.me]);
  assert.deepEqual(h.result(), rec.result);
});

test('a study link marks the human seat as verified, and the page records thinking time', () => {
  const g = new LocalGame({ ruleset: 'quick', seed: 3, participantCode: 'STUDY-0042' });
  g.play({ act: 'harvest' }, { thinkMs: 5321.4 });
  g.play({ act: 'harvest' });
  const rec = g.record();
  const me = /** @type {any} */ (rec.kings.find((k) => k.kind === 'human'));
  assert.equal(me.verified, true);
  assert.equal(me.participantCode, 'STUDY-0042');
  assert.equal(rec.rounds[0].humanThinkMs, 5321);
  assert.equal('humanThinkMs' in rec.rounds[1], false);
  for (const bad of ['', 'x', 'a b c d', '<script>', 'A'.repeat(40)]) assert.equal(new LocalGame({ participantCode: bad }).participantCode, null);
});

test('training is the first era of Quick: the record says so, and a plain Quick match does not', () => {
  assert.equal(TRAIN_ROUNDS, 4, 'training ends at Quick\'s first scoring');
  assert.deepEqual(TRAIN_UNLOCK.map((x) => x.length), [1, 2, 3]);
  const t = new LocalGame({ ruleset: 'quick', seed: 9, training: true });
  assert.deepEqual(t.record().training, { rounds: TRAIN_ROUNDS, unlocks: TRAIN_UNLOCK });
  assert.equal(new LocalGame({ ruleset: 'quick', seed: 9 }).record().training, undefined);
  assert.equal(new LocalGame({ ruleset: 'final', seed: 9, training: true }).record().training, undefined, 'only Quick has training');
});
