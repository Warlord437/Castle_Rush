// Print the public action history (every king's revealed action per past round) for a match dir.
import fs from 'node:fs';
import { Rng } from '/home/claude/frontier/src/engine/rng.js';
import { createMatch, beginRound, step, observe, label } from '/home/claude/frontier/sim-kingdom/engine_v1.js';
import { BOTS_V1 } from '/home/claude/frontier/sim-kingdom/bots_v1.js';
import { CONFIGS_LORD } from '/home/claude/frontier/sim-kingdom/config_v1.js';
const CONFIG = { ...CONFIGS_LORD['wave1-lord'], incursionSeek: true, incursionLeavesWithBridge: true, troubleMode: 'random' };
const g = JSON.parse(fs.readFileSync(process.argv[2] + '/game.json', 'utf8'));
const mod = await import('/tmp/playtest/play_lib.mjs').catch(() => null);
let s = createMatch({ config: CONFIG, seed: g.seed, seats: ['you', ...g.bots] });
const names = [null, ...g.bots], mems = names.map(() => ({})), rngs = names.map((_, i) => new Rng((g.seed * 131 + i * 7 + 1) >>> 0));
for (const mine of g.moves) {
  if (s.over) break; s = beginRound(s);
  const acts = names.map((n, i) => (i === 0 ? null : BOTS_V1[n](observe(s, i), mems[i], rngs[i])));
  const { toEngine } = await import('/tmp/playtest/conv.mjs'); acts[0] = toEngine(mine).act;
  const res = step(s, acts);
  console.log(`R${s.round} ` + res.effective.map((a, i) => `K${i + 1} ${a.act}${a.tile != null ? ' ' + label(a.tile) : ''}${a.king != null ? ' K' + (a.king + 1) : ''}`).join(' | '));
  s = res.state;
}
