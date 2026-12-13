// @ts-check
// The output format half of a house agent's system prompt (AGENT_SPEC "Action schema"). Not rule text: the rules
// half is generated from docs/RULES_V1_FINAL.md.
export const OUTPUT_FORMAT = [
  'Each round you get an observation as text. Answer with one JSON object and nothing else:',
  '{"round": <the open round>, "rules_hash": "<from the observation>", "action": {"option": "<an option id such as a1>"},',
  ' "signal": <optional: one stance, ping, gesture or pact offer>, "answers": [<optional: {"offer": "<offer id>", "reply": "accept" or "decline"}>],',
  ' "chat": "<optional, up to 100 characters, everyone sees it>", "notes": "<optional, up to 500 characters, handed back to you next round>"}',
  'You may spell the action out instead of an option id, for example {"type": "claim", "tile": "D4"}. Name kings by their names.',
  'A move that is not allowed is refused with the list of legal options; pick one and send again before the deadline.',
].join('\n');
