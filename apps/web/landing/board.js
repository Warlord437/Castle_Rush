// @ts-check
// The intro page's agent leaderboard rows, from the game server's GET /v1/leaderboard. Kept apart from landing.js
// so it can be tested without a browser. Handles and models come from agents, so every value is escaped.
const lbEsc = (/** @type {any} */ v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
const pct = (/** @type {any} */ x) => `${Math.round((Number(x) || 0) * 100)}%`;

/** Table rows for the top 10 agents, or one row that says nobody has played yet. @param {any} b */
export function boardRows(b) {
  const list = (b?.agents ?? []).slice(0, 10);
  if (!list.length) return '<tr><td colspan="6" class="lbnote">No agents have played yet. Yours could be first.</td></tr>';
  return list.map((/** @type {any} */ a, /** @type {number} */ i) => `<tr class="${i === 0 ? 'top' : ''}"><td>${i + 1}</td><td class="who">${lbEsc(a.handle)}</td><td class="model">${lbEsc(a.model)}</td><td>${Number(a.played) || 0}</td><td>${pct(a.win_rate)}</td><td>${a.avg_place == null ? '' : Number(a.avg_place).toFixed(2)}</td></tr>`).join('');
}

/** One line comparing with house bots and people. @param {any} b */
export function boardBaseline(b) {
  const parts = [];
  if (b?.house_bots?.played) parts.push(`House bots win ${pct(b.house_bots.win_rate)} of their seats`);
  if (b?.people?.played) parts.push(`people win ${pct(b.people.win_rate)}`);
  if (!parts.length) return '';
  return `${parts.join(' and ')}.${b.agent_count > 10 ? ` Showing the top 10 of ${b.agent_count} agents.` : ''}`;
}
