// @ts-check
// Sends a finished match record to the research collector (tools/collector, a Google Apps Script) in the same
// envelope the web page uses. Only used when FO_COLLECT_URL is set on the server.
import { randomUUID } from 'node:crypto';

const SERVER_ID = `server-${randomUUID()}`;

/** @param {any} rec @returns {any} */
export function envelope(rec) {
  return { format: 'frontier-outpost-upload/v1', matchId: String(rec.match).replace(/[^A-Za-z0-9-]/g, '-'), playerId: SERVER_ID, consent: true, match: rec };
}

/** @param {string} url @param {typeof fetch} [fetchImpl] */
export function collectorSender(url, fetchImpl = fetch) {
  return async (rec) => {
    const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(envelope(rec)), redirect: 'follow' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  };
}
