// @ts-check
// P1.10: the options list is exactly the legal actions, and its contest arithmetic and pact flags match the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, observe, normalize, canRaid, label, LORD } from '../engine_v1.js';
import { CONFIGS_FINAL } from '../config_v1.js';
import { BOTS_V1 } from '../bots_v1.js';
import { Rng } from '../rng.js';
import { optionsFor } from '../options.js';

const BOTS = ['expander', 'raider', 'diplomat', 'throneRusher', 'betrayer', 'turtle'];
/** Open rounds from bot play, with a pact injected between Oak and Yew so pact flags get exercised. @param {string} name */
function* states(name, seeds = [1, 2, 3, 4], rounds = [2, 6, 10, 14, 18, 22]) {
  for (const seed of seeds) {
    let s = createMatch({ config: CONFIGS_FINAL[name], seed });
    const mems = [{}, {}, {}, {}], rngs = [0, 1, 2, 3].map((i) => new Rng(seed * 11 + i));
    const bots = [0, 1, 2, 3].map((i) => BOTS_V1[BOTS[(seed + i) % BOTS.length]]);
    while (!s.over && s.round < 24) {
      const b = beginRound(s);
      if (rounds.includes(b.round)) {
        const c = structuredClone(b);
        if (!c.pacts.some((q) => q.a === 0 && q.b === 1)) c.pacts.push({ id: 999, type: 'NON_AGGRESSION', a: 0, b: 1, start: c.round, end: c.round + 3, exiting: false });
        yield c;
      }
      s = step(b, bots.map((f, i) => f(observe(b, i), mems[i], rngs[i]))).state;
    }
  }
}

test('P1.10 the list is every legal, affordable claim and every raid plus harvest and wait, with unique ids', () => {
  for (const name of ['final', 'final-wave1']) for (const s of states(name)) for (let me = 0; me < 4; me++) {
    const ops = optionsFor(s, me);
    assert.deepEqual(ops.map((o) => o.id), ops.map((_, i) => `a${i + 1}`));
    const claims = new Set(ops.filter((o) => o.type === 'claim' && !o.action.mercs).map((o) => o.action.tile));
    for (let t = 0; t < s.owner.length; t++) assert.equal(claims.has(t), !normalize({ act: 'claim', tile: t }, me, s).error, `claim ${label(t)}`);
    const raids = new Set(ops.filter((o) => o.type === 'raid').map((o) => o.action.king));
    for (let k = 0; k < 4; k++) if (k !== me) assert.equal(raids.has(k), !canRaid(s, me, k));
    assert.ok(ops.some((o) => o.type === 'harvest') && ops.some((o) => o.type === 'wait'));
    for (const o of ops) assert.ok(!/undefined|NaN/.test(o.text), o.text);
  }
});

test('P1.10 the contest arithmetic predicts the engine: a lone claim takes the tile exactly when it says so', () => {
  let checked = 0;
  for (const name of ['final', 'final-wave1']) for (const s of states(name, [1, 2], [6, 14, 20])) for (let me = 0; me < 4; me++) {
    for (const o of optionsFor(s, me).filter((x) => x.type === 'claim')) {
      if (s.lord?.active && s.lord.target === o.action.tile) continue; // a rival claim by the lord is a different contest
      const acts = [0, 1, 2, 3].map((i) => (i === me ? o.action : { act: 'wait' }));
      const res = step(structuredClone(s), acts);
      const took = res.events.some((e) => e.type === 'claim' && e.actor === me && e.tile === o.action.tile);
      assert.equal(took, o.outcome === 'takes it', `${name} r${s.round} ${o.text}`);
      const ev = res.events.find((e) => (e.type === 'claim' || e.type === 'claim_failed') && e.actor === me);
      assert.equal(ev.attack, o.attack); assert.equal(ev.defence, o.defence);
      checked++;
    }
  }
  assert.ok(checked > 200, `only ${checked} claims checked`);
});

test('P1.10 breaks_pact is set exactly when the engine would break a pact', () => {
  let flagged = 0;
  for (const s of states('final', [1, 2, 3], [6, 14])) for (let me = 0; me < 4; me++) {
    for (const o of optionsFor(s, me).filter((x) => x.type === 'claim' || x.type === 'raid')) {
      const acts = [0, 1, 2, 3].map((i) => (i === me ? o.action : { act: 'wait' }));
      const res = step(structuredClone(s), acts);
      const broke = res.events.some((e) => e.type === 'pact_broken' && e.actor === me);
      assert.equal(broke, o.breaksPact, o.text);
      assert.equal(/BREAKS PACT/.test(o.text), o.breaksPact);
      if (o.breaksPact) flagged++;
    }
  }
  assert.ok(flagged > 0);
});

test('P1.10 costs: Fortify in Gold (final) or Grain (first study); claims 1, 2 or free against the lord', () => {
  const [f] = states('final', [1], [6]), [w] = states('final-wave1', [1], [6]);
  const fo = optionsFor(f, 0).find((o) => o.type === 'fortify'), wo = optionsFor(w, 0).find((o) => o.type === 'fortify');
  assert.deepEqual(fo?.cost, { grain: 0, gold: 1 }); assert.deepEqual(wo?.cost, { grain: 1, gold: null });
  assert.ok(wo?.text.endsWith('| 1 Grain'));
  for (const o of optionsFor(f, 0).filter((x) => x.type === 'claim')) {
    const ow = f.owner[o.action.tile];
    assert.equal(o.cost.grain, ow === LORD ? 0 : ow >= 0 ? 2 : 1);
  }
  assert.deepEqual(optionsFor({ ...f, phase: 'resolved' }, 0), []);
});
