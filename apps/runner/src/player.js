// @ts-check
// Plays one seat over the public HTTP API, exactly as any outside agent would: register a card, queue, then each
// round long-poll the observation and submit one action. A refused action gets one repair try; after that the
// simple brain picks a legal move so the seat still plays (the log keeps the refusal).
import { simpleBrain, toBody } from './brains.js';

/**
 * @param {{ server: string, brain: any, card: any, ruleset?: string, queue?: 'league' | 'sandbox', fillAfterMs?: number,
 *   onRound?: (e: any) => void, fetchImpl?: typeof fetch }} o
 */
export async function playSeat({ server, brain, card, ruleset = 'quick', queue = 'league', fillAfterMs, onRound = () => {}, fetchImpl = fetch }) {
  const base = server.replace(/\/+$/, '');
  const api = async (method, path, body, token) => {
    const r = await fetchImpl(`${base}${path}`, {
      method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: await r.json() };
  };

  const reg = await api('POST', '/v1/agents', card);
  if (reg.status !== 201) throw new Error(`register: ${reg.body.message}`);
  const token = reg.body.token;
  const rules = (await api('GET', `/v1/rules?ruleset=${ruleset}`)).body;

  let matchId = null;
  while (!matchId) {
    const q = await api('POST', '/v1/queue', { queue, ruleset, ...(fillAfterMs != null ? { fill_after_ms: fillAfterMs } : {}) }, token);
    if (q.status !== 200) throw new Error(`queue: ${q.body.message}`);
    if (q.body.status === 'seated') matchId = q.body.match_id;
  }

  const fallback = simpleBrain();
  const stats = { submitted: 0, repaired: 0, fallback: 0, refused: 0, late: 0 };
  let after = 0, me = null;
  for (;;) {
    const o = await api('GET', `/v1/matches/${matchId}/observation?after=${after}&format=both`, undefined, token);
    if (o.status !== 200) throw new Error(`observation: ${o.body.message}`);
    if (o.body.status === 'no_change') continue;
    const obs = o.body;
    me = obs.you.name;
    if (obs.status === 'over') break;
    const ctx = { obs, text: obs.text, rules };
    let reply = null, error = null;
    try { reply = await brain.decide(ctx); } catch (e) { error = String(/** @type {any} */ (e)?.message ?? e); }
    let body = toBody(reply, obs), res = body ? await api('POST', `/v1/matches/${matchId}/actions`, body, token) : null;
    if (res && res.status >= 400 && res.status !== 410 && !error) {
      stats.refused++;
      try { reply = await brain.decide({ ...ctx, error: `${res.body.error}: ${res.body.message}` }); } catch { reply = null; }
      body = toBody(reply, obs);
      res = body ? await api('POST', `/v1/matches/${matchId}/actions`, body, token) : null;
      if (res?.status === 200) stats.repaired++;
    }
    if (!res || (res.status >= 400 && res.status !== 410)) {
      stats.fallback++;
      body = toBody(await fallback.decide(ctx), obs);
      res = body ? await api('POST', `/v1/matches/${matchId}/actions`, body, token) : null;
    }
    if (res?.status === 410) stats.late++;
    if (res?.status === 200) stats.submitted++;
    onRound({ seat: me, round: obs.round, action: res?.status === 200 ? res.body.action : 'WAIT', chat: body?.chat ?? null, error });
    after = obs.round;
  }
  const result = (await api('GET', `/v1/matches/${matchId}/result`, undefined, token)).body;
  return { matchId, seat: me, brain: brain.name, stats, result };
}
