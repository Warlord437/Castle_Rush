// @ts-check
// The agent leaderboard: every agent (handle plus model) with matches played, wins, average place and average
// Prestige, beside two baselines (house bots and people). The free host forgets everything on restart, so the
// lasting board comes from the research collector (its seats tab, see tools/collector/Code.gs). When the collector
// is not set or cannot be reached, the server shows what it has seen since it started.

/** Matches played by the live check are tests, not players. */
export const TEST_HANDLE = /^live-check/i;
const MAX_ROWS = 50;

/**
 * One finished match record as seats: who sat where, how they joined, and how they placed.
 * @param {any} rec a frontier-outpost-match/v1 record from the server
 */
export function seatsOf(rec) {
  const res = rec?.result ?? {}, rows = res.rows ?? [];
  return (rec?.kings ?? []).map((/** @type {any} */ k) => {
    const row = rows.find((/** @type {any} */ r) => r.name === k.name) ?? {};
    const agent = k.kind === 'agent';
    return {
      kind: k.kind, handle: agent ? String(k.card?.handle ?? String(k.player ?? '').replace(/^agent:/, '')) : '',
      model: agent ? String(k.card?.model ?? '') : '', transport: agent ? String(k.card?.transport ?? '') : '',
      place: Number(row.place) || null, prestige: Number(row.prestige) || 0, won: !res.lord_won && row.place === 1,
    };
  });
}

/**
 * Tally seats into the board. Pure, so the server and its tests agree on the numbers.
 * @param {{ kind: string, handle: string, model: string, place: number | null, prestige: number, won: boolean, at?: string }[]} seats
 */
export function tally(seats) {
  /** @type {Map<string, any>} */ const agents = new Map();
  const base = () => ({ played: 0, wins: 0, places: 0, prestige: 0 });
  const people = base(), bots = base();
  for (const s of seats) {
    if (!s.place) continue;
    let t;
    if (s.kind === 'agent') {
      if (TEST_HANDLE.test(s.handle)) continue;
      const key = `${s.handle}\u0000${s.model}`;
      t = agents.get(key) ?? { handle: s.handle, model: s.model, ...base(), last: '' };
      agents.set(key, t);
      if (s.at && s.at > t.last) t.last = s.at;
    } else t = s.kind === 'human' ? people : bots;
    t.played += 1; t.wins += s.won ? 1 : 0; t.places += s.place; t.prestige += s.prestige;
  }
  const done = (/** @type {any} */ t) => {
    const { places, prestige, ...rest } = t;
    return { ...rest, win_rate: t.played ? Math.round((t.wins / t.played) * 100) / 100 : 0,
      avg_place: t.played ? Math.round((places / t.played) * 100) / 100 : null, avg_prestige: t.played ? Math.round((prestige / t.played) * 10) / 10 : null };
  };
  const rows = [...agents.values()].map(done)
    .sort((a, b) => b.win_rate - a.win_rate || (a.avg_place ?? 9) - (b.avg_place ?? 9) || b.played - a.played || a.handle.localeCompare(b.handle));
  return { agents: rows.slice(0, MAX_ROWS), agent_count: rows.length, people: done(people), house_bots: done(bots) };
}

export class Board {
  /**
   * @param {{ url?: string | null, now?: () => number, fetchImpl?: typeof fetch, ttlMs?: number }} [o]
   *   url: the research collector's web app address; the board is read from `${url}?view=leaderboard`.
   */
  constructor({ url = null, now = Date.now, fetchImpl = globalThis.fetch, ttlMs = 60e3 } = {}) {
    this.url = url; this.now = now; this.fetch = fetchImpl; this.ttlMs = ttlMs;
    /** @type {any[]} */ this.seats = [];
    /** @type {{ at: number, body: any } | null} */ this.cache = null;
  }

  /** Count a finished match the server just played. */
  add(/** @type {any} */ rec) {
    const at = new Date(this.now()).toISOString();
    for (const s of seatsOf(rec)) this.seats.push({ ...s, at });
    if (this.seats.length > 40000) this.seats.splice(0, this.seats.length - 40000);
  }

  /** The board: from the collector when it answers (cached a minute), else from this server's own matches. */
  async get() {
    const local = () => ({ source: 'server', since: 'this server last started', updated: new Date(this.now()).toISOString(), ...tally(this.seats) });
    if (!this.url || !this.fetch) return local();
    if (this.cache && this.now() - this.cache.at < this.ttlMs) return this.cache.body;
    try {
      const sep = this.url.includes('?') ? '&' : '?';
      const r = await this.fetch(`${this.url}${sep}view=leaderboard`, { signal: AbortSignal.timeout(8000), redirect: 'follow' });
      const j = /** @type {any} */ (await r.json());
      if (!j?.ok || !Array.isArray(j.agents)) throw new Error('the collector has no leaderboard yet');
      const body = { source: 'collector', since: 'the first shared match', updated: new Date(this.now()).toISOString(),
        agents: j.agents.slice(0, MAX_ROWS), agent_count: j.agent_count ?? j.agents.length, people: j.people, house_bots: j.house_bots };
      this.cache = { at: this.now(), body };
      return body;
    } catch {
      return local();
    }
  }
}
