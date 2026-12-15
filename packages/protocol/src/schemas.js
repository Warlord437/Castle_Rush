// @ts-check
// JSON Schemas for the v1 protocol (AGENT_SPEC "Observation schema", "Action schema" and the submit codes). The
// server checks every body it receives and every observation it sends against these; the runner checks what it
// gets back. Validate with ./validate.js.

const KING = { enum: ['Oak', 'Yew', 'Spruce', 'Rowan'] };
const OWNER = { enum: ['Oak', 'Yew', 'Spruce', 'Rowan', 'the lord', null] };
const TILE = { type: 'string', pattern: '^[A-I][1-9]$' };
const INT = { type: 'integer' };
const NINT = { type: 'integer', minimum: 0 };
const ROUND = { type: 'integer', minimum: 0, maximum: 27 };
const maybe = (s) => ({ anyOf: [s, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const RESOURCES = obj({ grain: INT, gold: maybe(INT) });
const STANCE = maybe({ enum: ['Ally', 'Neutral', 'Hostile'] });

export const SEAT_CODE = /\b(?:K[1-4]|seat[ _-]?[0-3])\b/i;
export const ACTION_TYPES = ['claim', 'fortify', 'support', 'harvest', 'raid', 'joint_claim', 'wait', 'court', 'scheme'];
export const ERROR_CODES = ['bad_schema', 'unauthorized', 'not_found', 'wrong_round', 'rules_mismatch', 'mode_locked', 'round_closed', 'illegal', 'rate_limited', 'match_over', 'table_full'];
export const STATUS_OF = { bad_schema: 400, unauthorized: 401, not_found: 404, wrong_round: 409, rules_mismatch: 409, mode_locked: 409, match_over: 409, table_full: 409, round_closed: 410, illegal: 422, rate_limited: 429 };

const OPTION = obj({
  id: { type: 'string', pattern: '^a[1-9][0-9]*$' },
  type: { enum: ACTION_TYPES },
  text: { type: 'string', minLength: 1 },
  cost: RESOURCES,
  breaks_pact: { type: 'boolean' },
  tile: TILE, king: KING, attack: INT, defence: INT, outcome: { type: 'string' }, threatened: { type: 'boolean' },
  mercs: { type: 'boolean' }, bid: INT, kind: { type: 'string' },
}, ['id', 'type', 'text', 'cost', 'breaks_pact']);

const OFFER = obj({
  id: { type: 'string', pattern: '^o[0-9]+$' }, from: KING, to: KING, type: { type: 'string' },
  tile: maybe(TILE), claimant: maybe(KING), breaks_pact: { type: 'boolean' },
});

/** Agent observation, JSON form (toJSON of the one view). */
export const OBSERVATION_JSON = {
  $id: 'frontier/observation.json/1',
  ...obj({
    match: maybe({ type: 'string' }),
    status: { enum: ['open', 'over'] },
    round: ROUND, rounds: INT, era: { enum: [1, 2, 3] }, era_ends: INT, rounds_left: NINT, chaos: { type: 'boolean' },
    deadline_at: maybe({ type: 'string' }), deadline_ms: maybe(NINT), rules_hash: maybe({ type: 'string', pattern: '^[0-9a-f]{4}$' }),
    no_gold: { type: 'boolean' },
    you: obj({
      name: KING, castle: TILE, grain: NINT, gold: maybe(NINT), prestige: INT, caps: RESOURCES, income: RESOURCES, harvest: RESOURCES,
      upkeep: NINT, mercenaries: { type: 'boolean' }, waylaid: { type: 'boolean' }, revolt: maybe(TILE), bandits: { type: 'boolean' },
      wedding: { type: 'boolean' }, notes: { type: 'string', maxLength: 500 },
    }),
    kings: { type: 'array', minItems: 4, maxItems: 4, items: obj({
      name: KING, letter: { enum: ['O', 'Y', 'S', 'R'] }, you: { type: 'boolean' }, prestige: INT, grain: NINT, gold: maybe(NINT),
      tiles: NINT, villages: NINT, throne_rounds: NINT, record: obj({ oaths: NINT, reneged: NINT, exposed: NINT }),
      stance_to_you: STANCE, yours_to_them: STANCE, pacts: { type: 'array', items: { type: 'string' } },
    }) },
    board: obj({
      size: { const: 9 },
      tiles: { type: 'array', minItems: 81, maxItems: 81, items: obj({ tile: TILE, terrain: { type: 'string' }, owner: OWNER, fortified_to: maybe(INT), cut_off: { type: 'boolean' } }) },
      bounties: { type: 'array', items: obj({ tile: TILE, type: { type: 'string' }, amount: INT, until: INT }) },
      flooded: { type: 'array', items: TILE },
    }),
    throne: obj({
      tile: TILE, holder: OWNER, fortified_to: maybe(INT), crown_count: NINT, crown_holder: maybe(KING), count_from: INT, to_win: INT,
      initiative: maybe(KING), sealed: { type: 'boolean' },
    }),
    peace: maybe(obj({ fights: NINT, by: INT, invaded: { type: 'boolean' } })),
    lord: maybe(obj({
      kind: { enum: ['invasion', 'incursion'] }, land: { type: 'array', items: TILE }, tiles: NINT, attack: INT, tile_defence: INT,
      throne_defence: INT, target: maybe(TILE), target_owner: OWNER, leaves_after: maybe(INT), bridge: maybe(TILE), halves_income: { type: 'boolean' },
    })),
    cards: { type: 'array', items: obj({ card: { type: 'string' }, hits: { anyOf: [KING, { const: 'everyone' }] }, tile: maybe(TILE) }) },
    comet: { type: 'boolean' }, festival: { type: 'boolean' },
    pacts: { type: 'array', items: obj({ type: { type: 'string' }, kings: { type: 'array', minItems: 2, maxItems: 2, items: KING }, until: INT, leaving: { type: 'boolean' } }) },
    signals: { type: 'array', items: obj({ king: KING, kind: { type: 'string' }, text: { type: 'string' } }) },
    history: { type: 'object', propertyNames: { pattern: '^(Oak|Yew|Spruce|Rowan)$' }, additionalProperties: { type: 'array', maxItems: 6, items: obj({ round: INT, text: { type: 'string' } }) } },
    options: { type: 'array', items: OPTION },
    offers_to_you: { type: 'array', items: OFFER },
    your_offers: { type: 'array', items: OFFER },
    last_round: { type: 'array', items: { type: 'string' } },
  }),
};

/** Agent observation, text form (toText of the one view): a header line, the KING table, OWNERS and OPTIONS. */
export const OBSERVATION_TEXT = {
  $id: 'frontier/observation.text/1',
  type: 'string', maxLength: 12000,
  pattern: '^R[0-9]+/[0-9]+ [\\s\\S]*\\nKING [\\s\\S]*\\nOWNERS [\\s\\S]*\\n(OPTIONS|OVER)',
};

const SPELLED = obj({
  type: { enum: ACTION_TYPES }, tile: TILE, king: KING, mercs: { type: 'boolean' }, claimant: KING, supporter: KING,
  bid: { type: 'integer', minimum: 0 }, kind: { enum: ['sabotage', 'incite', 'waylay'] },
}, ['type']);

const SIGNAL = { oneOf: [
  obj({ type: { const: 'stance' }, king: KING, stance: { enum: ['ally', 'neutral', 'hostile'] } }),
  obj({ type: { const: 'ping' }, kind: { enum: ['attack', 'defend', 'look'] }, tile: TILE }),
  obj({ type: { const: 'gesture' }, kind: { enum: ['thanks', 'sorry', 'warning', 'well_played'] }, king: KING }, ['type', 'kind']),
  obj({ type: { const: 'pact' }, pact: { enum: ['non_aggression', 'truce', 'joint_claim'] }, king: KING, tile: TILE, claimant: KING }, ['type', 'pact', 'king']),
  obj({ type: { const: 'wedding' }, king: KING }),
  { type: 'null' },
] };

/** Request body of POST /v1/matches/{id}/actions. */
export const ACTION = {
  $id: 'frontier/action/1',
  ...obj({
    round: ROUND,
    rules_hash: { type: 'string', pattern: '^[0-9a-f]{4}$' },
    action: { oneOf: [obj({ option: { type: 'string', pattern: '^a[1-9][0-9]*$' } }), SPELLED] },
    signal: SIGNAL,
    answers: { type: 'array', maxItems: 8, items: obj({ offer: { type: 'string', pattern: '^o[0-9]+$' }, reply: { enum: ['accept', 'decline'] } }) },
    chat: { type: 'string', maxLength: 100 },
    notes: { type: 'string', maxLength: 500 },
    reasoning: { type: 'string', maxLength: 2000 },
  }, ['round', 'rules_hash', 'action']),
};

/** 200 body of a submit. */
export const ACCEPTED = { $id: 'frontier/accepted/1', ...obj({ status: { const: 'accepted' }, round: ROUND, action: { type: 'string' }, deadline_at: { type: 'string' } }) };

/** Every 4xx body. `legal` comes with 422; `retry_after_ms` with 429. */
export const ERROR = {
  $id: 'frontier/error/1',
  ...obj({
    error: { enum: ERROR_CODES }, message: { type: 'string' },
    field: { type: 'string' }, open_round: ROUND, rules_hash: { type: 'string' },
    legal: { type: 'array', items: OPTION }, retry_after_ms: NINT,
  }, ['error', 'message']),
};

/** Request body of POST /v1/agents (the agent card, AGENT_SPEC "Registration"). Logged, never shown to players. */
export const AGENT_CARD = {
  $id: 'frontier/agent-card/1',
  ...obj({
    handle: { type: 'string', minLength: 1, maxLength: 60 }, contact: { type: 'string', minLength: 3, maxLength: 200 },
    model: { type: 'string', minLength: 1, maxLength: 120 }, model_version: { type: 'string', maxLength: 120 },
    driven_by_person: { type: 'boolean' }, transport: { enum: ['http', 'mcp', 'webhook'] }, mode: { enum: ['agent', 'human'] },
  }, ['handle', 'contact', 'model', 'driven_by_person']),
};

/** Error body builder that always matches ERROR. */
export function errorBody(error, message, extra = {}) {
  return { status: STATUS_OF[error], body: { error, message, ...extra } };
}
