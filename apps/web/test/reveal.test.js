// @ts-nocheck
// The round reveal reads each king's move from the view's own last-round lines, so it shows nothing the agent JSON
// and text do not. Every king's move must be found in every round of every ruleset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalGame } from '../src/game.js';
import { revealCards, marchFrom, clashTiles, cardText, outcomeText } from '../src/reveal.js';

const NAMES4 = ['Oak', 'Yew', 'Spruce', 'Rowan'];

test('every king gets a reveal card in every round of every ruleset', () => {
  let rounds = 0;
  for (const rs of ['quick', 'final-wave1', 'final']) for (let seed = 1; seed <= 12; seed++) {
    const g = new LocalGame({ ruleset: rs, seed });
    while (!g.over) {
      const v = g.view();
      g.play(g.suggest(v.options)?.action ?? { act: 'wait' });
      const nv = g.view();
      const cards = revealCards(nv.kings.map((k) => k.name), nv.lastRound);
      for (const c of cards) assert.ok(c.act, `${rs} seed ${seed} round ${v.round}: no move found for ${c.name} in ${JSON.stringify(nv.lastRound)}`);
      // A taken card is on the king's land after the round, unless a later line says the tile was lost again.
      for (const c of cards) if (c.act === 'claim' && c.outcome === 'took' && !nv.lastRound.some((l) => l.includes(`lost ${c.tile}`))) assert.equal(nv.board.tiles.find((t) => t.tile === c.tile).owner, c.name);
      rounds++;
    }
  }
  assert.ok(rounds > 200);
});

test('reading the lines: claims, clashes, raids, support and the words on the cards', () => {
  const cards = revealCards(NAMES4, [
    'Oak took E4 from Yew: 2 vs 1',
    'Yew claimed D3: 2, tied with a rival, nobody took it',
    'Spruce claimed D3: 2, tied with a rival, nobody took it',
    'Rowan raided Oak: failed (on guard)',
    'Oak and Yew made a non-aggression',
  ]);
  assert.deepEqual(cards.map((c) => [c.act, c.tile, c.outcome]), [['claim', 'E4', 'took'], ['claim', 'D3', 'tied'], ['claim', 'D3', 'tied'], ['raid', null, 'failed']]);
  assert.equal(cards[0].target, 'Yew');
  assert.deepEqual(clashTiles(cards), ['D3']);
  assert.equal(cardText(cards[0]), 'Claim E4');
  assert.equal(cardText(cards[3]), 'Raid Oak');
  assert.equal(outcomeText(cards[1]), 'Tie, nobody took it');
  const held = revealCards(NAMES4, ['Oak claimed C2 from the lord: 2 vs 3, the attack failed', 'Yew supported Spruce on F6', 'Spruce harvested', 'Rowan waited']);
  assert.deepEqual(held.map(cardText), ['Claim C2', 'Support Spruce on F6', 'Harvest', 'Wait']);
  assert.equal(held[0].target, 'the lord');
  assert.deepEqual(clashTiles(held), ['C2']);
  assert.equal(revealCards(NAMES4, [])[0].act, null, 'a king the lines do not mention stays face down');
});

test('a claim marches from the king\'s neighbouring land, else from its castle', () => {
  const g = new LocalGame({ ruleset: 'quick', seed: 3 });
  const v = g.view();
  const before = new Map(v.board.tiles.map((t) => [t.tile, t.owner]));
  const castle = v.board.tiles.find((t) => t.terrain === 'castle' && t.owner === 'Oak').tile;
  const i = v.board.tiles.findIndex((t) => t.tile === castle), n = v.board.size;
  const next = v.board.tiles[i % n < n - 1 ? i + 1 : i - 1].tile;
  assert.equal(marchFrom(v.board.tiles, before, 'Oak', next), castle);
  assert.equal(marchFrom(v.board.tiles, before, 'Oak', 'E5'), castle, 'far away: from the castle');
});
