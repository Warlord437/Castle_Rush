// @ts-check
// Record and replay matches by their actions alone. Pure: the caller does any file IO.
import { Rng } from './rng.js';
import { createMatch, beginRound, step, observe } from './engine_v1.js';
import { BOTS_V1 } from './bots_v1.js';
import { CONFIGS_V1, CONFIGS_LORD, CONFIGS_FINAL } from './config_v1.js';
import { stateHash, configHash } from './hash.js';

/** Named configs a record may point at. */
export const NAMED_CONFIGS = /** @type {Record<string, any>} */ ({ ...CONFIGS_V1, ...CONFIGS_LORD, ...CONFIGS_FINAL });

/**
 * Play one bots-only match and keep what a replay needs: the actions each round and the state hash
 * after the round opens and after it resolves.
 * @param {{ configName: string, seed: number, seats: string[] }} opts
 */
export function recordBotMatch({ configName, seed, seats }) {
  const config = NAMED_CONFIGS[configName];
  if (!config) throw new Error(`unknown config ${configName}`);
  let s = createMatch({ config, seed, seats });
  const mems = seats.map(() => ({}));
  // Same per-seat rng streams as match_v1.js, so a record equals what the simulator plays.
  const rngs = seats.map((_, i) => new Rng((seed * 131 + i * 7 + 1) >>> 0));
  const rounds = [{ round: 0, open: stateHash(s), actions: [], hash: stateHash(s) }];
  while (!s.over) {
    s = beginRound(s);
    const open = stateHash(s);
    const actions = seats.map((name, i) => BOTS_V1[name](observe(s, i), mems[i], rngs[i]));
    s = step(s, actions).state;
    rounds.push({ round: s.round, open, actions: JSON.parse(JSON.stringify(actions)), hash: stateHash(s) });
  }
  return {
    format: 'frontier-replay/1', configName, configHash: configHash(config), seed, seats,
    rounds, result: { winner: s.winner, endReason: s.endReason, tieBreak: s.tieBreak, round: s.round },
  };
}

/**
 * Replay a record from its actions and compare every hash. Returns the first difference, or null.
 * @param {ReturnType<typeof recordBotMatch>} rec
 */
export function replayCheck(rec) {
  const config = NAMED_CONFIGS[rec.configName];
  if (!config) return { round: -1, what: `unknown config ${rec.configName}` };
  if (configHash(config) !== rec.configHash) return { round: -1, what: 'rules changed (config hash differs)' };
  let s = createMatch({ config, seed: rec.seed, seats: rec.seats });
  if (stateHash(s) !== rec.rounds[0].hash) return { round: 0, what: 'start state differs' };
  for (const r of rec.rounds.slice(1)) {
    s = beginRound(s);
    if (stateHash(s) !== r.open) return { round: r.round, what: 'state differs when the round opens' };
    s = step(s, r.actions).state;
    if (stateHash(s) !== r.hash) return { round: r.round, what: 'state differs after the round resolves' };
  }
  if (!s.over) return { round: s.round, what: 'match did not end where the record ends' };
  if (s.winner !== rec.result.winner || s.endReason !== rec.result.endReason) return { round: s.round, what: 'result differs' };
  return null;
}
