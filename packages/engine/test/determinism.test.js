import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordBotMatch, replayCheck } from '../replay.js';
import { runMatchV1 } from '../match_v1.js';
import { KINGDOM_WAVE1_LORD } from '../config_v1.js';

const seats = ['throneRusher', 'diplomat', 'raider', 'expander'];

test('same seed and seats play the same match twice, hash for hash', () => {
  const a = recordBotMatch({ configName: 'wave1-lord', seed: 11, seats });
  const b = recordBotMatch({ configName: 'wave1-lord', seed: 11, seats });
  assert.deepEqual(a, b);
});

test('a match replays from its actions alone', () => {
  assert.equal(replayCheck(recordBotMatch({ configName: 'v1-lord', seed: 5, seats })), null);
});

test('recorder plays exactly what the simulator plays', () => {
  for (const seed of [1, 2, 3]) {
    const rec = recordBotMatch({ configName: 'wave1-lord', seed, seats });
    const sim = runMatchV1({ config: KINGDOM_WAVE1_LORD, seed, seats, schedule: undefined });
    assert.equal(rec.result.winner, sim.winner);
    assert.equal(rec.result.endReason, sim.endReason);
    assert.equal(rec.result.round, sim.rounds);
  }
});

test('a changed action is caught at the round it changes', () => {
  const rec = structuredClone(recordBotMatch({ configName: 'wave1-lord', seed: 7, seats }));
  rec.rounds[6].actions[0] = { act: 'wait' };
  const diff = replayCheck(rec);
  assert.ok(diff, 'tampering must be detected');
  assert.equal(diff.round, rec.rounds[6].round);
});
