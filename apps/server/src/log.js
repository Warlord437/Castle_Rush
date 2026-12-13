// @ts-check
// One JSONL log per match (AGENT_SPEC "Logging and replay"). Every line carries `prev`, the SHA-256 of the line
// before it, so a removed or edited line breaks the chain. Lines go to memory and, when a directory is given, to
// <dir>/<match>.jsonl; finish() gzips the file. Uploading to object storage is a deploy step and is not done here.
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const GENESIS = '0'.repeat(64);
const sha = (s) => createHash('sha256').update(s).digest('hex');

export class MatchLog {
  /** @param {{ matchId: string, dir?: string | null, now: () => number }} opts */
  constructor({ matchId, dir = null, now }) {
    this.matchId = matchId; this.dir = dir; this.now = now;
    /** @type {string[]} */ this.lines = [];
    this.prev = GENESIS;
    this.path = dir ? join(dir, `${matchId}.jsonl`) : null;
    if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(/** @type {string} */ (this.path), ''); }
  }

  /** Append one record; returns the line written. */
  write(rec) {
    const line = JSON.stringify({ t: rec.t, at: this.now(), match: this.matchId, ...rec, prev: this.prev });
    this.prev = sha(line);
    this.lines.push(line);
    if (this.path) appendFileSync(this.path, `${line}\n`);
    return line;
  }

  /** Gzip the file next to it; returns the .gz path (or null for an in-memory log). */
  finish() {
    if (!this.path) return null;
    const gz = `${this.path}.gz`;
    writeFileSync(gz, gzipSync(readFileSync(this.path)));
    return gz;
  }
}

/** Check a chain of JSONL lines; returns the index of the first broken line, or -1. */
export function verifyChain(lines) {
  let prev = GENESIS;
  for (let i = 0; i < lines.length; i++) {
    if (JSON.parse(lines[i]).prev !== prev) return i;
    prev = sha(lines[i]);
  }
  return -1;
}
