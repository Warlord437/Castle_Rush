// @ts-check
// Rules text for a ruleset: card, tooltips, agent system prompt, rules_hash and prompt_version, all generated from
// docs/RULES_V1_FINAL.md (see tools/rules/gen.mjs). Nothing here types rule text.
import { RULES } from './rules.generated.js';

export const RULESETS = Object.keys(RULES.rulesets);

/** @param {string} ruleset 'final' or 'final-wave1' */
export function rulesFor(ruleset) {
  const r = RULES.rulesets[ruleset];
  if (!r) throw new Error(`unknown ruleset ${ruleset}`);
  return r;
}
