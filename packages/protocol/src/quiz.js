// @ts-check
// The 5 question pre-match quiz (contest math, upkeep, breaking a pact, the invasion rule, how to win). Humans and
// agents take the same questions; numbers come from the ruleset's config, so they move with the rules. Pure.

/** @param {any} cfg */
export function quizFor(cfg) {
  const atk = cfg.baseAttack, def = cfg.terrainDefence.plain, up = Math.floor(9 * cfg.upkeepNum12 / cfg.upkeepDen12);
  const qs = [
    { id: 'contest', q: 'You claim a plain tile another king owns. It is not fortified and nobody supports either side. What is the contest?',
      options: [`${atk} vs ${def}, you take it`, `${atk} vs ${def + 1}, you fail`, `${atk - 1} vs ${def}, nobody takes it`], answer: 0 },
    { id: 'upkeep', q: 'In round 10 you own your castle and 9 other tiles. How much Grain do you pay in upkeep?',
      options: [`${up + 1}`, `${up}`, `${up + 3}`], answer: 1 },
    { id: 'pact', q: 'You have a non-aggression pact with Yew. Which of these breaks it?',
      options: ['Claiming the Throne while Yew holds it', 'Taking a tile from the foreign lord', 'Raiding Yew'], answer: 2 },
    { id: 'invasion', q: 'When does the foreign lord invade?',
      options: [`Always at the start of round ${cfg.lordTriggerRound + 1}`, `If no king has fought by the end of round ${cfg.lordTriggerRound}`, 'When a king takes the Throne'], answer: 1 },
    { id: 'win', q: 'How do you win at once, before round 24?',
      options: [`Hold the Throne at the end of ${cfg.coronationRounds} rounds in a row from round ${cfg.eraStarts[2]}`, 'Own 15 tiles', 'Hold the most Grain'], answer: 0 },
  ];
  return qs;
}

/** Public form: questions and options with letters, never the answers. */
export const quizPublic = (cfg) => quizFor(cfg).map(({ id, q, options }) => ({ id, question: q, options: options.map((text, i) => ({ key: 'abc'[i], text })) }));

/**
 * Mark one attempt. `answers` is an array of 5 letters in question order.
 * @returns {{ correct: number, wrong: string[], passed: boolean }}
 */
export function markQuiz(cfg, answers) {
  const qs = quizFor(cfg);
  const wrong = qs.filter((x, i) => answers?.[i] !== 'abc'[x.answer]).map((x) => x.id);
  return { correct: qs.length - wrong.length, wrong, passed: wrong.length === 0 };
}

export const QUIZ_ATTEMPTS = 2;
