import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayCheck } from '../replay.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'golden');
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

test('there are 20 golden replays', () => { assert.equal(files.length, 20); });

for (const f of files) {
  test(`golden replay ${f} matches every round's state hash`, () => {
    const rec = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    assert.equal(replayCheck(rec), null);
  });
}
