// Plain-language rendering of observations and events.
// The same describeEvent() feeds the human UI feed and the LLM prompt, so both read identical wording.

export function describeEvent(e, names, pid) {
  const n = (id) => (id === pid ? 'you' : names[id] ?? id);
  const N = (id) => { const s = n(id); return s[0].toUpperCase() + s.slice(1); };
  switch (e.type) {
    case 'steal': return `${N(e.actor)} stole ${e.amount} food from ${n(e.target)}.`;
    case 'steal_blocked': return `${N(e.actor)} tried to steal from ${n(e.target)} but was blocked by a guard (${n(e.actor)} lose${e.actor === pid ? '' : 's'} next turn).`;
    case 'give': return `${N(e.actor)} gave ${e.amount} food to ${n(e.target)}.`;
    case 'gather': return `${N(e.actor)} gathered ${e.amount} food at (${e.at.x},${e.at.y}).`;
    case 'guard': return `${N(e.actor)} guarded.`;
    case 'starved': return `${N(e.actor)} could not pay upkeep and starved (loses next turn).`;
    case 'skipped': return `${N(e.actor)} ${e.actor === pid ? 'were' : 'was'} stunned and lost the turn.`;
    case 'invalid': return `Your action was invalid (${e.reason}), so you waited.`;
    case 'match_end': return 'The match is over.';
    default: return `${N(e.actor)}: ${e.type}`;
  }
}

/** Compact text observation for LLM agents (~150-250 tokens). */
export function obsToText(o) {
  const names = Object.fromEntries(o.roster.map((p) => [p.id, p.name]));
  const tag = (p) => `${p.id} ${p.name}${p.kind ? ` [${p.kind}]` : ''}`;
  const lines = [];
  if (o.over) {
    lines.push(`MATCH OVER. Final food: ${o.roster.map((p) => `${p.name} ${o.scores[p.id]}`).join(', ')}.`);
    return lines.join('\n');
  }
  lines.push(`Round ${o.round + 1} of ${o.rounds}. You are ${tag(o.you)} at (${o.you.x},${o.you.y}) with ${o.you.food} food.`);
  lines.push(`Upkeep (1 food) is taken at the end of ${o.upkeepIn === 1 ? 'this round' : `round ${o.round + o.upkeepIn}`}.`);
  if (o.you.stunned) lines.push('You are stunned: your action this round will be ignored.');
  lines.push(o.visible.length
    ? `Players you can see: ${o.visible.map((p) => `${tag(p)} at (${p.x},${p.y}) food ${p.food}`).join('; ')}.`
    : 'You see no other players.');
  lines.push(`Food patches: ${o.patches.map((p) => `(${p.x},${p.y}) ${p.stock === null ? 'stock unknown' : `stock ${p.stock}`}`).join('; ')}.`);
  if (o.events.length) lines.push(`Last round: ${o.events.map((e) => describeEvent(e, names, o.you.id)).join(' ')}`);
  if (o.chat.length) lines.push(`Chat: ${o.chat.map((c) => `${names[c.from]}: "${c.text}"`).join(' | ')}`);
  return lines.join('\n');
}
