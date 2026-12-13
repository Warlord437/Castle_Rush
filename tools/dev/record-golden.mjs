// @ts-check
// Re-record the golden replays: node tools/dev/record-golden.mjs
// Only do this when a rules change is intended, and say so in PROGRESS.md: goldens exist to catch unintended drift.
import { writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { recordBotMatch } from '../../packages/engine/replay.js';

const dir = 'packages/engine/test/golden';
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (f.endsWith('.json')) unlinkSync(join(dir, f));

const BOTS = ['expander', 'turtle', 'raider', 'diplomat', 'betrayer', 'throneRusher', 'random'];
/** @type {[string, number][]} */
const PLAN = [['wave1-lord', 8], ['v1-lord', 4], ['wave1', 4], ['v1', 4]];
let n = 0;
for (const [configName, count] of PLAN) {
  for (let k = 0; k < count; k++, n++) {
    const seed = 1000 + n * 37;
    const seats = [0, 1, 2, 3].map((i) => BOTS[(n * 3 + i * 2) % BOTS.length]);
    const rec = recordBotMatch({ configName, seed, seats });
    const name = `${String(n + 1).padStart(2, '0')}-${configName}-s${seed}.json`;
    writeFileSync(join(dir, name), JSON.stringify(rec) + '\n');
    console.log(name, seats.join(','), `winner ${rec.result.winner} by ${rec.result.endReason} r${rec.result.round}`);
  }
}
