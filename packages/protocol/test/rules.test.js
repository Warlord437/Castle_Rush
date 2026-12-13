// @ts-check
// P1.11: the rules card, tooltips and agent prompt come only from docs/RULES_V1_FINAL.md, and say what the engine does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildRules, sections } from '../../../tools/rules/build.mjs';
import { RULES } from '../src/rules.generated.js';
import { rulesFor, RULESETS } from '../src/rules.js';
import { fnv1a64 } from '../../engine/hash.js';
import { CONFIGS_FINAL } from '../../engine/config_v1.js';

const md = readFileSync(fileURLToPath(new URL('../../../docs/RULES_V1_FINAL.md', import.meta.url)), 'utf8');
const quickMd = readFileSync(fileURLToPath(new URL('../../../docs/RULES_QUICK.md', import.meta.url)), 'utf8');

test('P1.11 the generated text matches the rules file (drift check)', () => {
  assert.equal(RULES.source_hash, fnv1a64(md), 'rules file changed: run npm run rules');
  assert.deepEqual(buildRules(md, quickMd), RULES);
  assert.notDeepEqual(buildRules(md.replace('4 Grain and 3 Gold', '5 Grain and 3 Gold'), quickMd), RULES);
  assert.notDeepEqual(buildRules(md, quickMd.replace('for 12 rounds', 'for 13 rounds')), RULES);
});

test('P1.11 rules_hash and prompt_version are hashes of the card and the full prompt', () => {
  for (const name of RULESETS) {
    const r = rulesFor(name);
    assert.equal(r.rules_hash, fnv1a64(r.card).slice(0, 4));
    assert.equal(r.prompt_version, fnv1a64(r.system_prompt).slice(0, 4));
    assert.ok(r.system_prompt.startsWith(r.card));
  }
  assert.notEqual(rulesFor('final').rules_hash, rulesFor('final-wave1').rules_hash);
  assert.throws(() => rulesFor('v0'));
});

test('P1.11 every section is used, engine notes never reach players, each ruleset keeps its own variant section', () => {
  const titles = sections(md).map((s) => s.title);
  assert.ok(titles.length >= 14);
  for (const t of titles) assert.ok(RULESETS.some((n) => rulesFor(n).card.includes(`${t}. `)), t);
  for (const n of RULESETS) assert.ok(!/engine flag|`/.test(rulesFor(n).card));
  assert.ok(!rulesFor('final').card.includes('First study.') && rulesFor('final').card.includes('Later waves.'));
  assert.ok(rulesFor('final-wave1').card.includes('First study.') && !rulesFor('final-wave1').card.includes('Later waves.'));
  assert.deepEqual(Object.keys(rulesFor('final-wave1').tooltips).sort(), ['claim', 'fortify', 'harvest', 'raid', 'support', 'wait']);
  assert.ok(rulesFor('final-wave1').tooltips.fortify.includes('Fortify costs 1 Grain'));
});

test('P1.11 the numbers the rules state are the numbers the engine uses', () => {
  const c = CONFIGS_FINAL.final, w = CONFIGS_FINAL['final-wave1'];
  const card = rulesFor('final').card, w1 = rulesFor('final-wave1').card;
  const says = [
    `share one kingdom for ${c.rounds} rounds`,
    `You start with your castle, 2 farms, ${c.startGrain} Grain and ${c.startGold} Gold`,
    `keep at most ${c.capGrain} Grain and ${c.capGold} Gold`,
    `It costs ${c.claimCostNeutral} Grain if neutral, ${c.claimCostEnemy} Grain if another king owns it`,
    `Fortify one of your tiles for ${c.fortifyCost} Gold`, `It defends at ${c.fortifyBonus} more`,
    `You take up to ${c.raidGrain} Grain and ${c.raidGold} Gold`,
    `A claim attacks at ${c.baseAttack}`, `plus ${c.mercBonus} if you spend a Mercenary token`,
    `drawn at the start of rounds ${c.personalRounds.slice(0, -1).join(', ')} and ${c.personalRounds.at(-1)}`,
    `kingdom card is drawn at the start of rounds ${c.kingdomRounds.slice(0, -1).join(', ')} and ${c.kingdomRounds.at(-1)}`,
    `end of ${c.coronationRounds} rounds in a row from round ${c.eraStarts[2]}`,
    `no fight by the end of round ${c.lordTriggerRound}`,
    `caps fall to ${c.lordCapGrain} Grain and ${c.lordCapGold} Gold`,
    `holds ${c.lordWinTiles} tiles`,
    `lands for ${c.incursionRounds} rounds`,
    `up to ${c.chaosRounds} chaos rounds`,
    `Holding the Throne at the end of a round scores ${c.thronePrestigePerRound}, from round ${c.thronePrestigeFrom}`,
    `1 for every ${c.tilesPerPrestige} tiles`,
  ];
  for (const x of says) assert.ok(card.includes(x), x);
  for (const x of [`Fortify costs ${w.fortifyCost} Grain`, `lasts ${w.napLength} rounds`]) assert.ok(w1.includes(x), x);
  assert.ok(w.fortifyInGrain && !w.wave1NoGold && w.startGold === c.startGold);
  assert.equal(c.lordTileDefence, c.lordThroneDefence); assert.ok(card.includes(`His tiles and the Throne defend at ${c.lordTileDefence}`));
  assert.equal(c.lordAttack, 3); assert.ok(c.lordSeeksThrone && card.includes('If the Throne touches his land and is not his, he names the Throne'));
});
