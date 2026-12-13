// @ts-check
// Pure part of the rules generator: markdown text in, rules data out (no IO), so tests can call it directly.
import { fnv1a64 } from '../../packages/engine/hash.js';
import { OUTPUT_FORMAT } from '../../packages/protocol/src/prompt_format.js';

/** Split the rules body into its bold-titled sections: [{ title, text }]. @param {string} md */
export function sections(md) {
  const body = md.slice(md.indexOf('\n---\n') + 5);
  const out = [];
  for (const para of body.split(/\n\s*\n/)) {
    const m = para.trim().match(/^\*\*([^*]+?)\.\*\*\s+([\s\S]+)$/);
    if (m) out.push({ title: m[1], text: m[2].replace(/\s+/g, ' ').trim() });
  }
  return out;
}

/** Sentences of a paragraph. @param {string} t */
const sentences = (t) => t.match(/[^.!?]+[.!?]+(\s|$)/g)?.map((x) => x.trim()) ?? [t];
/** Player-facing text never shows engine notes such as "(engine flag ...)". @param {string} t */
const clean = (t) => t.replace(/\s*\([^)]*engine flag[^)]*\)/g, '');
const hash4 = (t) => fnv1a64(t).slice(0, 4);

/** Tooltips: the rules' own sentences for each action, starting at the sentence that names it. */
function tooltips(secs, wave1) {
  const acts = secs.find((s) => s.title === 'Actions')?.text ?? '';
  const keys = { claim: /^Claim\b/, fortify: /^Fortify\b/, support: /^Support\b/, harvest: /^Harvest\b/, raid: /^Raid\b/, wait: /^Wait\b/ };
  const tips = {};
  let cur = '';
  for (const s of sentences(acts)) {
    const k = Object.keys(keys).find((x) => keys[x].test(s));
    if (k) cur = k;
    if (cur) tips[cur] = tips[cur] ? `${tips[cur]} ${s}` : s;
  }
  const later = secs.find((s) => s.title === 'Later waves')?.text ?? '';
  if (!wave1) {
    let c2 = '';
    for (const s of sentences(later)) {
      if (/^Court\b/.test(s)) c2 = 'court'; else if (/^Scheme\b/.test(s)) c2 = 'scheme'; else if (/^A truce|^Gold returns|^A deal/.test(s)) c2 = '';
      if (c2) tips[c2] = tips[c2] ? `${tips[c2]} ${s}` : s;
    }
  } else {
    const first = secs.find((s) => s.title === 'First study')?.text ?? '';
    const noGold = sentences(clean(first)).find((s) => /Fortify costs/.test(s));
    if (noGold) { tips.fortify = `${tips.fortify} ${noGold}`; if (/raid/.test(noGold)) tips.raid = `${tips.raid} ${noGold}`; }
  }
  return tips;
}

/** @param {string} md the rules file @param {string} [quickMd] the Quick mode rules file */
export function buildRules(md, quickMd) {
  const secs = sections(md);
  const out = { source_hash: fnv1a64(md), rulesets: {} };
  for (const [name, wave1] of [['final', false], ['final-wave1', true]]) {
    const use = secs.filter((s) => (wave1 ? s.title !== 'Later waves' : s.title !== 'First study'));
    const card = use.map((s) => `${s.title}. ${clean(s.text)}`).join('\n\n');
    const note = wave1 ? 'Where the First study section differs from the sections above, the First study section applies.\n\n' : '';
    const header = 'Frontier Outpost Kingdom: the rules\n\n';
    const rulesText = header + note + card;
    const systemPrompt = `${rulesText}\n\n${OUTPUT_FORMAT}`;
    out.rulesets[name] = {
      rules_hash: hash4(rulesText), prompt_version: hash4(systemPrompt),
      card: rulesText, tooltips: tooltips(secs, wave1), system_prompt: systemPrompt,
    };
  }
  if (quickMd) {
    const q = sections(quickMd);
    const rulesText = `Frontier Outpost Kingdom: Quick mode rules\n\n${q.map((x) => `${x.title}. ${clean(x.text)}`).join('\n\n')}`;
    const systemPrompt = `${rulesText}\n\n${OUTPUT_FORMAT}`;
    out.quick_source_hash = fnv1a64(quickMd);
    out.rulesets.quick = { rules_hash: hash4(rulesText), prompt_version: hash4(systemPrompt), card: rulesText, tooltips: tooltips(q, false), system_prompt: systemPrompt };
  }
  if (quickMd) {
    const q = sections(quickMd);
    const rulesText = `Frontier Outpost Kingdom: Quick mode rules\n\n${q.map((x) => `${x.title}. ${clean(x.text)}`).join('\n\n')}`;
    const systemPrompt = `${rulesText}\n\n${OUTPUT_FORMAT}`;
    out.quick_source_hash = fnv1a64(quickMd);
    out.rulesets.quick = { rules_hash: hash4(rulesText), prompt_version: hash4(systemPrompt), card: rulesText, tooltips: tooltips(q, false), system_prompt: systemPrompt };
  }
  return out;
}
