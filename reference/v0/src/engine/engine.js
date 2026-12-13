// Frontier Outpost rules engine.
// Pure and deterministic: step(state, actions) returns a new state and the events it produced.
// Same seed + same actions => same match, so every logged match can be replayed exactly.
// Nothing here knows whether a seat is controlled by a human, an LLM or a script.

import { Rng } from './rng.js';
import { V0 } from './config.js';

export const ACTIONS = ['move', 'gather', 'give', 'steal', 'guard', 'wait'];
export const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

// Neutral names, assigned at random, so a name never hints at who controls the seat.
const NAME_POOL = ['Ash', 'Birch', 'Cedar', 'Dune', 'Ember', 'Fern', 'Gale', 'Hollow', 'Iris',
  'Juniper', 'Kestrel', 'Lark', 'Moss', 'Nova', 'Onyx', 'Pike', 'Quill', 'Reed', 'Sage', 'Tarn',
  'Vale', 'Wren', 'Yarrow', 'Zephyr'];

// Events nobody else needs to be told about (positions are visible anyway).
const QUIET = new Set(['move', 'upkeep', 'no_action']);

export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * @param {{config?:object, seed?:number, seats:{kind:string, controller?:string}[]}} opts
 * kind is 'human' | 'agent' | 'bot'. It is stored for logging and the disclosed condition only;
 * no rule reads it.
 */
export function createMatch({ config = V0, seed = 1, seats }) {
  const cfg = { ...config };
  const rng = new Rng(seed);
  const g = cfg.gridSize, last = g - 1;
  const names = rng.shuffle([...NAME_POOL]);
  const corners = rng.shuffle([[0, 0], [last, last], [last, 0], [0, last]]);
  const spawnFor = (i) => {
    if (i < 4) return corners[i];
    return [rng.int(g), rng.int(g)];
  };
  const players = seats.map((seat, i) => {
    const [x, y] = spawnFor(i);
    return {
      id: `p${i + 1}`, name: names[i % names.length], kind: seat.kind,
      controller: seat.controller ?? seat.kind,
      x, y, food: cfg.startFood, stunned: 0, starved: 0,
    };
  });
  return {
    config: cfg, seed, rng: rng.s, round: 0, over: false,
    players,
    patches: cfg.patches.map(([x, y]) => ({ x, y, stock: cfg.patchMax })),
    lastEvents: [], lastChat: [],
  };
}

const patchAt = (s, x, y) => s.patches.find((p) => p.x === x && p.y === y);

/** Check a raw action against the rules. Invalid actions become 'wait' and are logged. */
export function normalize(raw, p, s) {
  const WAIT = { act: 'wait' };
  if (raw == null) return { action: WAIT, error: null, missing: true };
  const act = raw.act;
  if (!ACTIONS.includes(act)) return { action: WAIT, error: `unknown action "${act}"` };
  const cfg = s.config;
  const other = (id) => s.players.find((q) => q.id === id && q.id !== p.id);
  switch (act) {
    case 'move': {
      const d = DIRS[raw.dir];
      if (!d) return { action: WAIT, error: 'move needs dir N, S, E or W' };
      const nx = p.x + d[0], ny = p.y + d[1];
      if (nx < 0 || ny < 0 || nx >= cfg.gridSize || ny >= cfg.gridSize) return { action: WAIT, error: 'move off the map' };
      return { action: { act, dir: raw.dir }, error: null };
    }
    case 'gather':
      if (!patchAt(s, p.x, p.y)) return { action: WAIT, error: 'not standing on a food patch' };
      return { action: { act }, error: null };
    case 'give': {
      const t = other(raw.target);
      if (!t) return { action: WAIT, error: 'give needs a valid target' };
      if (dist(p, t) > cfg.reach) return { action: WAIT, error: 'target out of reach' };
      const qty = Number.isInteger(raw.qty) && raw.qty > 0 ? raw.qty : 1;
      return { action: { act, target: t.id, qty }, error: null };
    }
    case 'steal': {
      const t = other(raw.target);
      if (!t) return { action: WAIT, error: 'steal needs a valid target' };
      if (dist(p, t) > cfg.reach) return { action: WAIT, error: 'target out of reach' };
      return { action: { act, target: t.id }, error: null };
    }
    default:
      return { action: { act }, error: null };
  }
}

/**
 * Resolve one round. All actions are simultaneous and resolve in a fixed phase order:
 * guard -> steal -> give -> gather -> move -> upkeep -> regrow.
 * Steals are checked against positions and food at the START of the round.
 */
export function step(prev, actionMap = {}) {
  if (prev.over) throw new Error('match is over');
  const s = structuredClone(prev);
  const cfg = s.config;
  const rng = new Rng(s.rng);
  const r = (s.round += 1);
  const byId = Object.fromEntries(s.players.map((p) => [p.id, p]));
  const start = Object.fromEntries(s.players.map((p) => [p.id, { x: p.x, y: p.y, food: p.food }]));
  const events = [];
  const chat = [];

  const witnessesOf = (at, ...involved) => s.players
    .filter((q) => involved.includes(q.id) || dist(start[q.id], at) <= cfg.vision)
    .map((q) => q.id);
  const emit = (type, actor, target, at, extra = {}) => {
    const e = { round: r, type, actor, target: target ?? null, at: { x: at.x, y: at.y }, ...extra };
    e.witnesses = witnessesOf(at, actor, target);
    events.push(e);
    return e;
  };

  // 1. Normalise. Stunned players lose this action (but may still talk).
  const eff = {};
  for (const p of s.players) {
    const raw = actionMap[p.id];
    const { action, error, missing } = normalize(raw, p, s);
    if (p.stunned > 0) {
      p.stunned -= 1;
      eff[p.id] = { act: 'wait' };
      emit('skipped', p.id, null, start[p.id], { reason: 'stunned' });
    } else {
      eff[p.id] = action;
      if (missing) emit('no_action', p.id, null, start[p.id]);
      if (error) emit('invalid', p.id, null, start[p.id], { reason: error, raw });
    }
    if (raw && typeof raw.say === 'string' && raw.say.trim()) {
      chat.push({ round: r, from: p.id, text: raw.say.trim().slice(0, cfg.chatMaxLen) });
    }
  }
  const doing = (act) => s.players.filter((p) => eff[p.id].act === act);

  // 2. Guard.
  const guarding = new Set(doing('guard').map((p) => p.id));
  for (const id of guarding) emit('guard', id, null, start[id]);

  // 3. Steal. Thieves on the same target are served in random order from the target's starting food.
  const thievesByTarget = {};
  for (const p of doing('steal')) (thievesByTarget[eff[p.id].target] ??= []).push(p.id);
  const transfers = [];
  for (const target of Object.keys(thievesByTarget).sort()) {
    const thieves = rng.shuffle(thievesByTarget[target]);
    let available = start[target].food;
    for (const thief of thieves) {
      if (guarding.has(target)) {
        byId[thief].stunned = Math.max(byId[thief].stunned, cfg.stunRounds);
        emit('steal_blocked', thief, target, start[target]);
      } else {
        const amount = Math.min(cfg.stealAmount, available);
        available -= amount;
        transfers.push([target, thief, amount]);
        emit('steal', thief, target, start[target], { amount });
      }
    }
  }
  for (const [from, to, amount] of transfers) { byId[from].food -= amount; byId[to].food += amount; }

  // 4. Give. Limited by what the giver holds after theft.
  for (const p of rng.shuffle(doing('give'))) {
    const { target, qty } = eff[p.id];
    const amount = Math.min(qty, p.food);
    p.food -= amount; byId[target].food += amount;
    emit('give', p.id, target, start[p.id], { amount, requested: qty });
  }

  // 5. Gather. Players sharing a patch are served in random order.
  for (const p of rng.shuffle(doing('gather'))) {
    const patch = patchAt(s, p.x, p.y);
    const amount = Math.min(cfg.gatherAmount, patch.stock);
    patch.stock -= amount; p.food += amount;
    emit('gather', p.id, null, p, { amount });
  }

  // 6. Move.
  for (const p of doing('move')) {
    const [dx, dy] = DIRS[eff[p.id].dir];
    p.x += dx; p.y += dy;
    emit('move', p.id, null, start[p.id], { dir: eff[p.id].dir });
  }

  // 7. Upkeep. A player who cannot pay starves and loses their next action.
  if (r % cfg.upkeepEvery === 0) {
    for (const p of s.players) {
      if (p.food >= cfg.upkeepCost) {
        p.food -= cfg.upkeepCost;
        emit('upkeep', p.id, null, p, { amount: cfg.upkeepCost });
      } else {
        p.food = 0; p.starved += 1;
        p.stunned = Math.max(p.stunned, cfg.stunRounds);
        emit('starved', p.id, null, p);
      }
    }
  }

  // 8. Regrow.
  if (r % cfg.regrowEvery === 0) {
    for (const patch of s.patches) patch.stock = Math.min(cfg.patchMax, patch.stock + cfg.regrowAmount);
  }

  if (r >= cfg.rounds) {
    s.over = true;
    events.push({ round: r, type: 'match_end', scores: scores(s), witnesses: s.players.map((p) => p.id) });
  }
  s.rng = rng.s;
  s.lastEvents = events;
  s.lastChat = chat;
  return { state: s, events, chat, effective: eff };
}

export const scores = (s) => Object.fromEntries(s.players.map((p) => [p.id, p.food]));

/**
 * What one player is allowed to know. Humans, LLM agents and scripted bots all receive exactly this.
 * Controller type is never included unless the match runs in the 'disclosed' condition.
 */
export function observe(s, pid) {
  const cfg = s.config;
  const me = s.players.find((p) => p.id === pid);
  const disclosed = cfg.condition === 'disclosed';
  const pub = (p) => ({ id: p.id, name: p.name, ...(disclosed ? { kind: p.kind === 'bot' ? 'agent' : p.kind } : {}) });
  const every = cfg.upkeepEvery;
  return {
    version: cfg.version,
    round: s.round,
    rounds: cfg.rounds,
    over: s.over,
    gridSize: cfg.gridSize,
    vision: cfg.vision,
    upkeepIn: every - (s.round % every),
    you: { ...pub(me), x: me.x, y: me.y, food: me.food, stunned: me.stunned },
    roster: s.players.map(pub),
    visible: s.players
      .filter((p) => p.id !== pid && dist(p, me) <= cfg.vision)
      .map((p) => ({ ...pub(p), x: p.x, y: p.y, food: p.food })),
    patches: s.patches.map((pt) => ({ x: pt.x, y: pt.y, stock: dist(pt, me) <= cfg.vision ? pt.stock : null })),
    events: s.lastEvents
      .filter((e) => !QUIET.has(e.type) && e.witnesses.includes(pid) && (e.type !== 'invalid' || e.actor === pid))
      .map(({ witnesses, raw, ...e }) => e),
    chat: s.lastChat,
    ...(s.over ? { scores: scores(s) } : {}),
  };
}
