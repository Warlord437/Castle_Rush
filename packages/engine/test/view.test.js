// @ts-check
// P1.9: one view model, three formats (screen, agent JSON, agent text) that cannot disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, beginRound, step, observe, tileOf, LORD } from '../engine_v1.js';
import { CONFIGS_FINAL, KINGDOM_FINAL } from '../config_v1.js';
import { BOTS_V1 } from '../bots_v1.js';
import { Rng } from '../rng.js';
import { stateHash } from '../hash.js';
import { buildView, toJSON, toText, toScreen, NAMES } from '../view.js';

const T = (l) => tileOf(l);
/** @type {any} */
const QUIET = { ...KINGDOM_FINAL, troubleMode: 'off' };
const BOTS = ['expander', 'raider', 'diplomat', 'throneRusher', 'betrayer', 'turtle'];

/** Play bots to round `upTo` and return the open round with the server-style log. @param {string} name */
function playTo(name, seed, upTo) {
  const config = name === 'no-gold' ? { ...CONFIGS_FINAL['final-wave1'], wave1NoGold: true, startGold: 0 } : CONFIGS_FINAL[name];
  let s = createMatch({ config, seed });
  const log = []; let revealed = [];
  const bots = [0, 1, 2, 3].map((i) => BOTS_V1[BOTS[(seed + i) % BOTS.length]]);
  const mems = [{}, {}, {}, {}], rngs = [0, 1, 2, 3].map((i) => new Rng(seed * 7 + i));
  while (s.round + 1 < upTo && !s.over) {
    const b = beginRound(s);
    const res = step(b, bots.map((f, i) => f(observe(b, i), mems[i], rngs[i])));
    log.push({ round: b.round, revealed: res.effective, events: res.events }); revealed = res.effective; s = res.state;
  }
  return { s: s.over ? s : beginRound(s), log, revealed };
}

test('P1.9 the three formats carry the same numbers for every king, tile and the Throne', () => {
  for (const name of ['final', 'final-wave1']) for (const seed of [1, 2, 3]) for (const upTo of [2, 9, 14, 20]) {
    const { s, log, revealed } = playTo(name, seed, upTo);
    for (let me = 0; me < 4; me++) {
      const v = buildView(s, me, { log, revealed });
      const j = toJSON(v), text = toText(v), sc = toScreen(v);
      v.kings.forEach((k, i) => {
        assert.equal(j.kings[i].prestige, k.prestige); assert.equal(j.kings[i].throne_rounds, k.throneRounds);
        assert.equal(sc.kings[i].grain, k.grain);
        assert.equal(k.prestige, s.players[i].prestige); assert.equal(k.tiles, observe(s, me).players[i].tiles);
        const row = text.split('\n').find((l) => l.startsWith(k.name.padEnd(7)));
        assert.ok(row, `${k.name} row`);
        const nums = row.slice(7).trim().split(/\s+/).slice(0, v.noGold ? 3 : 4).map(Number);
        assert.deepEqual(nums, v.noGold ? [k.prestige, k.grain, k.tiles] : [k.prestige, k.grain, k.gold, k.tiles]);
      });
      sc.rows.flat().forEach((c, t) => { assert.equal(c.owner, v.board.tiles[t].owner); assert.equal(j.board.tiles[t].owner, c.owner); });
      const grid = text.split('\n').slice(text.split('\n').findIndex((l) => l.startsWith('OWNERS')) + 1).slice(0, 9).join('');
      [...grid].forEach((ch, t) => {
        const o = s.owner[t];
        assert.equal(ch, s.kind[t] === 8 ? '~' : o < 0 ? '.' : o === LORD ? 'L' : NAMES[o][0]);
      });
      assert.equal(j.throne.holder, v.throne.holder); assert.equal(sc.throne.initiative, v.throne.initiative);
      assert.ok(text.includes(`initiative ${v.throne.initiative}`));
    }
  }
});

test('P1.9 no seat codes; no Gold shown when the no-Gold rule is on; names only', () => {
  const { s, log, revealed } = playTo('no-gold', 4, 15);
  const v = buildView(s, 2, { log, revealed });
  const j = JSON.stringify(toJSON(v)), text = toText(v);
  assert.ok(!/"seat"|\bK[1-4]\b/.test(j)); assert.ok(!/\bK[1-4]\b/.test(text));
  assert.ok(!/Gold/.test(text)); assert.ok(j.includes('"gold":null'));
  assert.ok(!/"gold":[0-9]/.test(j));
});

test('P1.9 building a view is pure and repeatable, and never changes the state', () => {
  const { s, log, revealed } = playTo('final', 5, 16);
  const h = stateHash(s);
  const a = toText(buildView(s, 1, { log, revealed })), b = toText(buildView(s, 1, { log, revealed }));
  assert.equal(a, b); assert.equal(stateHash(s), h);
});

test('P1.9 the view keeps private things private: invalid moves only to their sender', () => {
  let s = createMatch({ config: QUIET, seed: 3 });
  const b = beginRound(s); const res = step(b, [{ act: 'claim', tile: T('E5') }]);
  s = beginRound(res.state);
  assert.ok(buildView(s, 0, { revealed: res.effective }).lastRound.some((x) => /invalid/.test(x)));
  for (const me of [1, 2, 3]) assert.ok(!toText(buildView(s, me, { revealed: res.effective })).includes('invalid'));
  assert.ok(buildView(s, 1, { revealed: res.effective }).lastRound.includes('Oak waited'));
});

test('P1.9 offers carry the breaks_pact flag; history keeps 6 rounds; peace counter, lord line and notes', () => {
  const s = beginRound(createMatch({ config: QUIET, seed: 3 }));
  s.owner[T('D3')] = 2;
  s.pacts.push({ id: 90, type: 'NON_AGGRESSION', a: 0, b: 2, start: 1, end: 8, exiting: false });
  s.offers.push({ id: 91, from: 1, to: 0, type: 'JOINT_CLAIM', round: s.round - 1, tile: T('D3'), claimant: 1 });
  s.offers.push({ id: 92, from: 3, to: 0, type: 'TRUCE', round: s.round - 1 });
  const v = buildView(s, 0, { notes: 'Rowan reliable' });
  assert.deepEqual(v.offersToYou.map((q) => [q.id, q.breaksPact]), [['o91', true], ['o92', false]]);
  assert.ok(toText(v).includes('OFFER o91 Yew offers you joint claim on D3 (Yew claims) | BREAKS PACT'));
  assert.equal(toJSON(v).offers_to_you[0].breaks_pact, true);
  assert.ok(toText(v).includes('your notes: "Rowan reliable"'));
  assert.equal(v.peace?.fights, 0); assert.equal(v.peace?.by, 12);
  const log = [];
  for (let r = 1; r <= 9; r++) log.push({ round: r, events: [{ round: r, type: 'raid', actor: 1, target: 0, grain: 1, gold: 0 }], revealed: [] });
  const later = { ...s, round: 10 };
  assert.deepEqual(buildView(later, 0, { log }).history.Yew.map((x) => x.round), [4, 5, 6, 7, 8, 9]);
  const inv = beginRound(createMatch({ config: QUIET, seed: 3 }));
  inv.owner[T('E4')] = LORD; inv.lord = { kind: 'invasion', active: true, landed: 13, until: 24, target: T('D4') }; inv.owner[T('D4')] = 0;
  assert.ok(toText(buildView(inv, 1)).includes('LORD invasion holds E4 | attacks D4 (Oak) at'));
});
