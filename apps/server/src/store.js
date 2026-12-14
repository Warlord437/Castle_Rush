// @ts-check
// Durable server state in node:sqlite: agent cards, session tokens (stored only as SHA-256), matches and seats.
// Tokens fix their play mode for life (AGENT_SPEC "Play mode lock"). In tests the database lives in memory.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

const hashToken = (t) => createHash('sha256').update(t).digest('hex');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY, card TEXT NOT NULL, house INTEGER NOT NULL DEFAULT 0, sandbox_passed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tokens (
  hash TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK (mode IN ('human', 'agent')), agent_id TEXT, participant TEXT,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, ruleset TEXT NOT NULL, seed INTEGER NOT NULL, kind TEXT NOT NULL, condition TEXT NOT NULL,
  status TEXT NOT NULL, created_at INTEGER NOT NULL, ended_at INTEGER, result TEXT
);
CREATE TABLE IF NOT EXISTS seats (
  match_id TEXT NOT NULL, seat INTEGER NOT NULL, kind TEXT NOT NULL, token_hash TEXT, controller TEXT NOT NULL,
  handle TEXT NOT NULL, PRIMARY KEY (match_id, seat)
);
CREATE TABLE IF NOT EXISTS surveys (
  match_id TEXT NOT NULL, seat INTEGER NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (match_id, seat)
);
`;

export class Store {
  /** @param {{ path?: string, now: () => number, tokenDays?: number }} opts */
  constructor({ path = ':memory:', now, tokenDays = 30 }) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(SCHEMA);
    this.now = now;
    this.ttl = tokenDays * 86400e3;
  }

  /** New random id with a prefix, e.g. ag_3f9c... */
  id(prefix) { return `${prefix}_${randomBytes(8).toString('hex')}`; }

  /**
   * Issue a bearer token. Returns the token once; only its hash is kept.
   * @param {{ mode: 'human' | 'agent', agentId?: string | null, participant?: string | null }} o
   */
  issueToken({ mode, agentId = null, participant = null }) {
    const token = `fo_${randomBytes(24).toString('base64url')}`;
    const at = this.now();
    this.db.prepare('INSERT INTO tokens (hash, mode, agent_id, participant, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(hashToken(token), mode, agentId, participant, at, at + this.ttl);
    return token;
  }

  /** The session behind a bearer token, or null if unknown, revoked or expired. */
  session(token) {
    if (typeof token !== 'string' || !token.startsWith('fo_')) return null;
    const h = hashToken(token);
    const row = /** @type {any} */ (this.db.prepare('SELECT * FROM tokens WHERE hash = ?').get(h));
    if (!row || row.revoked || row.expires_at <= this.now()) return null;
    return { hash: h, mode: row.mode, agentId: row.agent_id, participant: row.participant };
  }

  revoke(token) { this.db.prepare('UPDATE tokens SET revoked = 1 WHERE hash = ?').run(hashToken(token)); }

  addAgent(card, { house = false } = {}) {
    const id = this.id('ag');
    this.db.prepare('INSERT INTO agents (id, card, house, created_at) VALUES (?, ?, ?, ?)').run(id, JSON.stringify(card), house ? 1 : 0, this.now());
    return id;
  }

  agent(id) {
    const row = /** @type {any} */ (this.db.prepare('SELECT * FROM agents WHERE id = ?').get(id));
    return row ? { id: row.id, card: JSON.parse(row.card), house: !!row.house, sandboxPassed: !!row.sandbox_passed } : null;
  }

  passSandbox(id) { this.db.prepare('UPDATE agents SET sandbox_passed = 1 WHERE id = ?').run(id); }

  addMatch({ id, ruleset, seed, kind, condition, seats }) {
    this.db.prepare('INSERT INTO matches (id, ruleset, seed, kind, condition, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, ruleset, seed, kind, condition, 'playing', this.now());
    const ins = this.db.prepare('INSERT INTO seats (match_id, seat, kind, token_hash, controller, handle) VALUES (?, ?, ?, ?, ?, ?)');
    seats.forEach((st, i) => ins.run(id, i, st.kind, st.tokenHash ?? null, st.controller, st.handle));
  }

  endMatch(id, result) {
    this.db.prepare('UPDATE matches SET status = ?, ended_at = ?, result = ? WHERE id = ?').run('over', this.now(), JSON.stringify(result), id);
  }

  match(id) {
    const row = /** @type {any} */ (this.db.prepare('SELECT * FROM matches WHERE id = ?').get(id));
    if (!row) return null;
    const seats = /** @type {any[]} */ (this.db.prepare('SELECT * FROM seats WHERE match_id = ? ORDER BY seat').all(id));
    return { ...row, result: row.result ? JSON.parse(row.result) : null, seats };
  }

  /** The seat a token holds in a match, or -1. */
  seatOf(matchId, tokenHash) {
    const row = /** @type {any} */ (this.db.prepare('SELECT seat FROM seats WHERE match_id = ? AND token_hash = ?').get(matchId, tokenHash));
    return row ? row.seat : -1;
  }

  /** The newest unfinished match a token is seated in (reconnects resume the seat). */
  openMatchOf(tokenHash) {
    const row = /** @type {any} */ (this.db.prepare("SELECT s.match_id, s.seat FROM seats s JOIN matches m ON m.id = s.match_id WHERE s.token_hash = ? AND m.status = 'playing' ORDER BY m.created_at DESC LIMIT 1").get(tokenHash));
    return row ? { matchId: row.match_id, seat: row.seat } : null;
  }

  saveSurvey(matchId, seat, kind, body) {
    this.db.prepare('INSERT OR REPLACE INTO surveys (match_id, seat, kind, body, at) VALUES (?, ?, ?, ?, ?)').run(matchId, seat, kind, JSON.stringify(body), this.now());
  }

  survey(matchId, seat) {
    const row = /** @type {any} */ (this.db.prepare('SELECT body FROM surveys WHERE match_id = ? AND seat = ?').get(matchId, seat));
    return row ? JSON.parse(row.body) : null;
  }

  close() { this.db.close(); }
}
