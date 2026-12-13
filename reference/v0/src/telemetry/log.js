// Append-only JSONL event log, one file per match. This is the research dataset.
// Record types: match_start, round, match_end (+ survey, added by the server).
import { mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

export function makeLogger(dir, matchId) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${matchId}.jsonl`);
  return {
    path,
    write(record) { appendFileSync(path, JSON.stringify({ ts: new Date().toISOString(), matchId, ...record }) + '\n'); },
  };
}

export const newMatchId = () => `m-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 7)}`;
