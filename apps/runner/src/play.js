// @ts-check
// Play Frontier Outpost in a terminal, as a person:
//   npm run play                                   (on this computer, against three house bots)
//   npm run play -- --server https://game.example  (join a game server; other players or agents fill the table)
// Options: --name <you>, --ruleset quick|final, --queue league|sandbox, --fill <ms> (house bots take seats still empty
// after this; default 30 s), --share (send the finished match to the research collection; asked if not given).
// You see exactly what agents see, as text: the same view, the same options.
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, argv } from 'node:process';

const COLOURS = { O: 33, Y: 32, S: 36, R: 35, L: 31 };

/** Colour the owner letters in the board rows and mark the options; plain when the output is not a terminal. */
export function paint(text, colour) {
  if (!colour) return text;
  const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`;
  let inBoard = false;
  return text.split('\n').map((l) => {
    if (l.startsWith('OWNERS')) { inBoard = true; return c(2, l); }
    if (inBoard && /^[.~OYSRL]{9}$/.test(l)) return [...l].map((ch) => (COLOURS[ch] ? c(`1;${COLOURS[ch]}`, ch) : c(2, ch))).join(' ');
    inBoard = false;
    if (/^R\d+\/\d+ /.test(l)) return c(1, l);
    if (/^ a\d+ /.test(l)) return l.replace(/^ (a\d+)/, (_, id) => ` ${c('1;34', id)}`);
    if (l.startsWith('LAST ')) return c(2, l);
    return l;
  }).join('\n');
}

/**
 * @param {{ server: string, input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream & { isTTY?: boolean }, name?: string,
 *   ruleset?: string, queue?: 'league' | 'sandbox', fillAfterMs?: number, share?: boolean | null }} o
 */
export async function playTerminal({ server, input = stdin, output = stdout, name, ruleset = 'quick', queue = 'league', fillAfterMs = 30000, share = null }) {
  const base = server.replace(/\/+$/, '');
  const rl = createInterface({ input, output, terminal: !!output.isTTY });
  const say = (s = '') => output.write(`${s}\n`);
  const api = async (method, path, body, token) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: await r.json() };
  };
  try {
    const handle = (name ?? (await rl.question('Your name for this game: '))).trim() || 'player';
    if (share == null) share = /^y/i.test((await rl.question('Share the finished match for research (your moves and name, nothing else)? [y/N] ')).trim());
    const reg = await api('POST', '/v1/players', { handle });
    if (reg.status !== 201) throw new Error(reg.body.message);
    const token = reg.body.token;
    const rules = (await api('GET', `/v1/rules?ruleset=${ruleset}`)).body;
    say(`\n${rules.card.split('\n\n').slice(0, 3).join('\n\n')}\n\n(type "rules" any time for all of them)\n`);

    let matchId = null;
    say(queue === 'sandbox' ? 'Starting a table with three house bots...' : `Waiting for players (house bots fill empty seats after ${Math.round(fillAfterMs / 1000)} s)...`);
    while (!matchId) {
      const q = await api('POST', '/v1/queue', { queue, ruleset, fill_after_ms: fillAfterMs, share }, token);
      if (q.status !== 200) throw new Error(q.body.message);
      if (q.body.status === 'seated') matchId = q.body.match_id;
    }

    let after = 0;
    for (;;) {
      const o = await api('GET', `/v1/matches/${matchId}/observation?after=${after}&format=both`, undefined, token);
      if (o.status !== 200) throw new Error(o.body.message);
      if (o.body.status === 'no_change') continue;
      const obs = o.body;
      say(`\n${paint(obs.text, !!output.isTTY)}`);
      if (obs.status === 'over') break;
      // Ask for a move, but stop asking when the round closes without one.
      const closed = new AbortController();
      const watch = api('GET', `/v1/matches/${matchId}/observation?after=${obs.round}`, undefined, token)
        .then((w) => { if (w.body.status !== 'no_change') closed.abort(); }).catch(() => {});
      let chat = null, done = false;
      while (!done) {
        let line;
        try { line = (await rl.question(`\nYou are ${obs.you.name}. Your move (option id${chat ? '' : ', or say <text> to chat'}): `, { signal: closed.signal })).trim(); } catch { say('\nThe round closed before you moved, so you waited.'); break; }
        if (line === 'rules') { say(rules.card); continue; }
        if (line === 'q' || line === 'quit') { say('Leaving. Your seat waits each round, then a house bot plays it.'); return null; }
        const m = /^say\s+(.+)$/i.exec(line);
        if (m) { chat = m[1].slice(0, 100); say(`Chat ready: "${chat}". Now pick your move.`); continue; }
        const id = /^a\d+$/i.test(line) ? line.toLowerCase() : null;
        if (!id) { say('Type an option id such as a1, "say ..." to chat, "rules" or "q".'); continue; }
        const r = await api('POST', `/v1/matches/${matchId}/actions`, { round: obs.round, rules_hash: obs.rules_hash, action: { option: id }, ...(chat ? { chat } : {}) }, token);
        if (r.status === 200) { say(`Locked in: ${r.body.action}. Waiting for the other kings...`); done = true; }
        else if (r.status === 410 || r.body.error === 'wrong_round') { say('That round has closed.'); done = true; }
        else say(`Not allowed: ${r.body.message}`);
      }
      after = obs.round;
      void watch;
    }
    const res = (await api('GET', `/v1/matches/${matchId}/result`, undefined, token)).body;
    say(`\nMatch over${res.winner ? `: ${res.winner} wins` : ''}.`);
    for (const row of res.rows) say(` ${row.place}. ${row.name} ${row.prestige} Prestige`);
    return res;
  } finally { rl.close(); }
}

if (import.meta.url === `file://${argv[1]}`) {
  const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i > 0 ? argv[i + 1] : d; };
  let server = arg('server', null), local = null;
  if (!server) {
    const { createApp } = await import('../../server/src/app.js');
    local = createApp({ windowMs: 600000, humanWindowMs: 600000 });
    await new Promise((ok) => local.server.listen(0, '127.0.0.1', () => ok(null)));
    server = `http://127.0.0.1:${/** @type {any} */ (local.server.address()).port}`;
  }
  try {
    await playTerminal({ server, name: arg('name', undefined), ruleset: arg('ruleset', 'quick'), queue: /** @type {any} */ (arg('queue', local ? 'sandbox' : 'league')),
      fillAfterMs: Number(arg('fill', 30000)), share: local ? false : argv.includes('--share') ? true : null });
  } catch (e) { console.error(`\n${/** @type {any} */ (e).message}`); process.exitCode = 1; }
  if (local) { local.server.closeAllConnections(); local.server.close(); }
}
