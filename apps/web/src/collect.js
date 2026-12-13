// Match upload: every finished match the player agreed to share is queued in this browser's outbox and sent to the
// collector, one JSON envelope per match. A failed send stays queued and goes with the next attempt; the collector
// ignores a match ID it already has, so sending twice is harmless. With no collector URL nothing is ever sent.

export const UPLOAD_FORMAT = 'frontier-outpost-upload/v1';
const OUTBOX = 'fo-outbox', PLAYER = 'fo-player', MAX_QUEUED = 50;

/** A random ID. @param {() => number} rand */
export function randomId(rand) {
  const c = /** @type {any} */ (globalThis).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return Array.from({ length: 4 }, () => Math.floor(rand() * 2 ** 32).toString(16).padStart(8, '0')).join('-');
}

/**
 * @param {{ url: string, store: { get(k: string): string | null, set(k: string, v: string): void },
 *   send?: ((url: string, body: string) => Promise<unknown>) | null, now: () => number, rand: () => number, build?: string }} o
 */
export function makeCollector(o) {
  const enabled = /^https:\/\/[^\s"'<>]+$/.test(o.url ?? '');
  const read = () => { try { const a = JSON.parse(o.store.get(OUTBOX) ?? '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  const write = (/** @type {any[]} */ a) => o.store.set(OUTBOX, JSON.stringify(a.slice(-MAX_QUEUED)));
  let sending = false;
  return {
    enabled,
    /** A random ID for this browser, so one person's matches can be linked without knowing who they are. */
    playerId() {
      let id = o.store.get(PLAYER);
      if (!id) { id = randomId(o.rand); o.store.set(PLAYER, id); }
      return id;
    },
    pending() { return read().length; },
    /** Queue one finished match. @param {any} match the LocalGame record */
    queue(match) {
      if (!enabled) return null;
      const env = { format: UPLOAD_FORMAT, matchId: randomId(o.rand), playerId: this.playerId(), sentAt: new Date(o.now()).toISOString(), build: o.build ?? '', consent: true, match };
      write([...read(), env]);
      return env.matchId;
    },
    /** Send everything queued. Resolves to the number sent. */
    async flush() {
      if (!enabled || !o.send || sending) return 0;
      sending = true;
      let sent = 0;
      try {
        for (const env of read()) {
          try { await o.send(o.url, JSON.stringify(env)); } catch { break; }
          write(read().filter((x) => x.matchId !== env.matchId));
          sent++;
        }
      } finally { sending = false; }
      return sent;
    },
  };
}

/**
 * The browser's way to send: a plain-text POST, which needs no preflight, so a Google Apps Script web app can take it.
 * The reply is not readable cross-origin, so success means the request reached the collector; it rejects when offline.
 * @param {string} url @param {string} body
 */
export function browserSend(url, body) {
  return fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, keepalive: body.length < 60000 });
}
