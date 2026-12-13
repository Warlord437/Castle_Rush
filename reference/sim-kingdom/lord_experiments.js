// Foreign lord experiments (full invasion and short incursion). Plain numbers for the report.
//   node sim-kingdom/lord_experiments.js invasion wave1-lord     -> results_lord/invasion-wave1-lord.json
//   node sim-kingdom/lord_experiments.js incursion wave1-lord    -> results_lord/incursion-wave1-lord.json
//   node sim-kingdom/lord_experiments.js report                  -> prints the generated tables (markdown)
// Base configs are CONFIGS_LORD (tuned rules + coupEvicts false + invasion + no lot).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIGS_V1, CONFIGS_LORD, CONFIGS_LORD_EXTRA } from './config_v1.js';
import { mixedTables, mirrorTables, winRates, snowball, suddenStats, flipRate, STRATS } from './experiments.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, 'results_lord');
const MIXED_BLOCKS = 24;   // 35 line-ups x 24 blocks x 4 = 3360 matches
const MIRROR_BLOCKS = 100; // 400 matches per mirror table
const MIRRORS = ['turtle', 'diplomat', 'expander', 'raider', 'throneRusher', 'betrayer', 'random'];
export const INCURSION_VARIANTS = [2, 3].flatMap((n) => [0.25, 0.5, 1].map((rate) => ({ name: `${n}r @ ${rate}`, incursionRounds: n, incursionRate: rate })));

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** Balance targets on a set of mixed matches. */
export function targets(M) {
  const wr = winRates(M);
  const kingWon = M.filter((m) => m.winner >= 0 && m.winner < 4);
  const seat = [0, 1, 2, 3].map((i) => kingWon.filter((m) => m.winner === i).length / Math.max(1, kingWon.length));
  const sb = snowball(M, 8);
  return {
    n: M.length,
    winRates: Object.fromEntries(Object.entries(wr).map(([k, v]) => [k, { rate: v.rate, se: v.se, vp: v.vp }])),
    top: Object.entries(wr).sort((a, b) => b[1].rate - a[1].rate)[0],
    r8Leader: sb.leaderWinRate,
    coronation: suddenStats(M).rate,
    seat,
    lordWins: M.filter((m) => m.winnerStrategy === 'lord').length / M.length,
    lot: M.filter((m) => m.tieBreak === 'coin').length,
    chaos: M.filter((m) => m.tieBreak === 'chaos').length,
    levels: countBy(M, (m) => (m.endReason === 'rounds' ? m.tieBreak : `${m.endReason}${m.endReason === 'lord' ? `:${m.tieBreak}` : ''}`)),
  };
}
function countBy(a, f) { const o = {}; for (const x of a) { const k = f(x); o[k] = (o[k] ?? 0) + 1; } return o; }

/** Full-invasion statistics on a set of matches. */
export function invasionStats(M) {
  const inv = M.filter((m) => m.lord.kind === 'invasion');
  const n = inv.length;
  const appear = {}, wins = {};
  for (const m of inv) { m.seats.forEach((s) => { appear[s] = (appear[s] ?? 0) + 1; }); wins[m.winnerStrategy] = (wins[m.winnerStrategy] ?? 0) + 1; }
  const coal = inv.flatMap((m) => m.lord.coalition);
  return {
    matches: M.length, triggered: n, triggerRate: n / M.length,
    firstHostile: countBy(M.filter((m) => m.lord.firstHostile), (m) => m.lord.firstHostile),
    lordWin: inv.filter((m) => m.winnerStrategy === 'lord').length / (n || 1),
    lordWinHow: countBy(inv.filter((m) => m.winnerStrategy === 'lord'), (m) => m.tieBreak),
    expelled: inv.filter((m) => m.lord.end === 'expelled').length / (n || 1),
    expelledRound: mean(inv.filter((m) => m.lord.end === 'expelled').map((m) => m.lord.endRound)),
    landHeldNoThrone: inv.filter((m) => m.lord.end === null && m.winnerStrategy !== 'lord').length / (n || 1),
    coronation: inv.filter((m) => m.endReason === 'sudden').length / (n || 1),
    winners: countBy(inv, (m) => m.winnerStrategy),
    winRateInInvaded: Object.fromEntries(Object.keys(appear).map((s) => [s, (wins[s] ?? 0) / appear[s]])),
    retakenPerMatch: mean(inv.map((m) => m.lord.coalition.length)),
    desertionsPerMatch: mean(inv.map((m) => m.stats.starved)),
    throneRetaken: inv.filter((m) => m.lord.throneRetaken > 0).length / (n || 1),
    kingTilesLostPerMatch: mean(inv.map((m) => m.lord.taken)),
    neutralTakenPerMatch: mean(inv.map((m) => m.lord.takenNeutral)),
    coalitionMean: mean(coal), coalitionHist: countBy(coal, (x) => x),
    lot: M.filter((m) => m.tieBreak === 'coin').length,
    chaosDecided: M.filter((m) => m.tieBreak === 'chaos' && m.winnerStrategy !== 'lord').length,
    chaosLord: M.filter((m) => m.tieBreak === 'chaos' && m.winnerStrategy === 'lord').length,
    decidedBy: countBy(M, (m) => (m.endReason === 'rounds' ? m.tieBreak : `${m.endReason}${m.endReason === 'lord' ? `:${m.tieBreak}` : ''}`)),
    winnersAll: countBy(M, (m) => m.winnerStrategy),
  };
}

/** Short-incursion statistics (Foreign Incursion card, or the legacy per-match incursion). */
export function incursionStats(M) {
  const real = M.filter((m) => m.lord.incursionCard);
  const n = real.length || 1;
  const coal = real.flatMap((m) => m.lord.coalInc ?? []);
  return {
    matches: M.length, incursions: real.length, share: real.length / M.length,
    voidCards: M.filter((m) => m.lord.cardVoid).length,
    byRound: countBy(real, (m) => m.lord.incursionRound),
    expelled: real.filter((m) => m.lord.incEnd === 'expelled').length / n,
    contact: real.filter((m) => (m.lord.incTargets ?? 0) > 0 || (m.lord.incRetaken ?? 0) > 0).length / n,
    expelledOfContact: real.filter((m) => m.lord.incEnd === 'expelled').length / Math.max(1, real.filter((m) => (m.lord.incTargets ?? 0) > 0 || (m.lord.incRetaken ?? 0) > 0).length),
    bridgeHeld: real.filter((m) => m.lord.bridgeFrom >= 0).length / n,
    withdrew: real.filter((m) => m.lord.incEnd === 'withdrew').length / n,
    joined: real.filter((m) => m.lord.incEnd === 'joined').length / n,
    retakenPerIncursion: mean(real.map((m) => m.lord.incRetaken ?? 0)),
    anyRetaken: real.filter((m) => (m.lord.incRetaken ?? 0) > 0).length / n,
    kingTilesLost: mean(real.map((m) => m.lord.incTaken ?? 0)),
    tilesAtWithdrawal: mean(real.filter((m) => m.lord.incEnd === 'withdrew').map((m) => m.lord.tilesAtWithdrawal)),
    coalitionMean: mean(coal), coalitionHist: countBy(coal, (x) => x),
  };
}

const pct = (x, d = 1) => (x == null || Number.isNaN(x) ? '-' : `${(100 * x).toFixed(d)}%`);
const num = (x, d = 1) => (x == null || Number.isNaN(x) ? '-' : x.toFixed(d));
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const fmtCounts = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');

function save(name, obj) { mkdirSync(OUT, { recursive: true }); writeFileSync(resolve(OUT, `${name}.json`), JSON.stringify(obj)); console.log(`wrote results_lord/${name}.json`); }
const slim = (M) => M; // matches are already compact

const [, , cmd, base] = process.argv;
const t0 = performance.now();
const log = (m) => console.error(`[${((performance.now() - t0) / 1000).toFixed(1)}s] ${m}`);

const noCard = (events) => events.map((e) => (e.card === 'incursion' ? { ...e, card: 'none' } : e));
const ALL = { ...CONFIGS_LORD, ...CONFIGS_LORD_EXTRA };

if (cmd === 'invasion') {
  const cfg = ALL[base];
  const tunedName = base.replace(/-lord.*/, '-tuned');
  const ref = { ...CONFIGS_V1[tunedName], coupEvicts: false, troubleMode: cfg.troubleMode }; // same rules and luck, no lord, lot allowed
  const M = mixedTables(cfg, MIXED_BLOCKS); log('mixed lord');
  const R = mixedTables(ref, MIXED_BLOCKS); log('mixed reference');
  const mirrors = {}, mirrorsRef = {};
  for (const s of MIRRORS) { mirrors[s] = mirrorTables(cfg, s, MIRROR_BLOCKS); mirrorsRef[s] = mirrorTables(ref, s, MIRROR_BLOCKS); }
  log('mirrors');
  save(`invasion-${base}`, {
    base, mixed: { inv: invasionStats(M), targets: targets(M), inc: incursionStats(M) }, reference: { targets: targets(R), lot: R.filter((m) => m.tieBreak === 'coin').length },
    flipVsReference: flipRate(R, M),
    mirrors: Object.fromEntries(MIRRORS.map((s) => [s, { inv: invasionStats(mirrors[s]), ref: { lot: mirrorsRef[s].filter((m) => m.tieBreak === 'coin').length, n: mirrorsRef[s].length, coronation: suddenStats(mirrorsRef[s]).rate } }])),
  });
} else if (cmd === 'incursion') {
  const cfg = ALL[base];
  const out = { base, variants: {} };
  for (const [name, over] of Object.entries(JSON.parse(process.argv[4] ?? '{"3 rounds":{"incursionRounds":3},"2 rounds":{"incursionRounds":2}}'))) {
    const c = { ...cfg, ...over };
    const M = mixedTables(c, MIXED_BLOCKS);
    const B = mixedTables(c, MIXED_BLOCKS, { scheduleOverride: noCard }); // same seeds, the card replaced by a blank
    out.none ??= targets(B);
    out.variants[name] = { ...over, targets: targets(M), inc: incursionStats(M), flip: flipRate(B, M), flipIncursionOnly: flipSubset(B, M) };
    log(name);
  }
  save(`incursion-${base}${process.argv[5] ?? ''}`, out);
} else if (cmd === 'report') {
  process.stdout.write(buildTables(process.argv.slice(3)));
}

/** Winner changes only among matches that actually had an incursion. */
function flipSubset(B, M) {
  let f = 0, n = 0;
  for (let i = 0; i < M.length; i++) if (M[i].lord.incursionCard) { n++; if (M[i].winner !== B[i].winner) f++; }
  return n ? f / n : 0;
}

// ---------- tables ----------

function buildTables(files) {
  const J = (f) => JSON.parse(readFileSync(resolve(OUT, `${f}.json`), 'utf8'));
  const inv = files.filter((f) => f.startsWith('invasion-')), inc = files.filter((f) => f.startsWith('incursion-'));
  const I = Object.fromEntries(inv.map((f) => [f.replace('invasion-', ''), J(f)]));
  const names = Object.keys(I);
  const out = [];
  if (names.length) {
    out.push('### Full invasion, mixed tables (3360 matches each)\n');
    const v = (n) => I[n].mixed.inv;
    out.push(table(['measure', ...names], [
      ['invasion triggered', ...names.map((n) => pct(v(n).triggerRate))],
      ['round of the first fight (matches with a fight by round 12)', ...names.map((n) => { const h = v(n).firstHostile; return Object.keys(h).length ? '' : '-'; })],
      ['lord wins, of invaded matches', ...names.map((n) => `${pct(v(n).lordWin)} (${fmtCounts(v(n).lordWinHow) || '-'})`)],
      ['kings expel him', ...names.map((n) => `${pct(v(n).expelled)}${v(n).expelled ? ` (mean round ${num(v(n).expelledRound)})` : ''}`)],
      ['he keeps land but not the Throne (a king wins on Prestige)', ...names.map((n) => pct(v(n).landHeldNoThrone))],
      ['coronation in invaded matches', ...names.map((n) => pct(v(n).coronation))],
      ['lord tiles retaken per invaded match', ...names.map((n) => num(v(n).retakenPerMatch))],
      ['Throne retaken at least once', ...names.map((n) => pct(v(n).throneRetaken))],
      ['king tiles taken by the lord per invaded match', ...names.map((n) => num(v(n).kingTilesLostPerMatch))],
      ['desertions per invaded match', ...names.map((n) => num(v(n).desertionsPerMatch))],
      ['mean coalition size per successful lord-tile claim (histogram)', ...names.map((n) => `${num(v(n).coalitionMean, 2)} (${fmtCounts(v(n).coalitionHist) || '-'})`)],
      ['winners of invaded matches', ...names.map((n) => fmtCounts(v(n).winners))],
      ['matches decided by seeded lot', ...names.map((n) => v(n).lot)],
      ['decided in chaos rounds: king / lord', ...names.map((n) => `${v(n).chaosDecided} / ${v(n).chaosLord}`)],
    ].filter((r) => !r[0].startsWith('round of'))));
    out.push('\nWin rate per appearance inside invaded matches:\n');
    out.push(table(['strategy', ...names], STRATS.map((s) => [s, ...names.map((n) => pct(v(n).winRateInInvaded[s]))])));
    out.push('\nBalance targets, all mixed matches, against the same rules and luck without a lord (lot allowed):\n');
    out.push(table(['target', ...names.flatMap((n) => [`${n}: no lord`, n])], [
      ['top strategy', (t) => `${t.top[0]} ${pct(t.top[1].rate)}`], ['round-8 leader wins', (t) => pct(t.r8Leader)], ['coronation', (t) => pct(t.coronation)],
      ['seat share of king wins', (t) => t.seat.map((x) => pct(x, 0)).join(' ')], ['lord wins', (t) => pct(t.lordWins)], ['seeded lot (matches)', (t) => t.lot],
    ].map(([lab, f]) => [lab, ...names.flatMap((n) => [f(I[n].reference.targets), f(I[n].mixed.targets)])])));
    out.push('\nWin rate per appearance, all mixed matches:\n');
    out.push(table(['strategy', ...names.flatMap((n) => [`${n}: no lord`, n])], STRATS.map((s) => [s, ...names.flatMap((n) => [pct(I[n].reference.targets.winRates[s].rate), pct(I[n].mixed.targets.winRates[s].rate)])])));
    out.push(`\nWinner changes against the same seeds without a lord: ${names.map((n) => `${n} ${pct(I[n].flipVsReference)}`).join(', ')}.`);
    out.push('\n### Full invasion, mirror tables (4 copies of one strategy, 400 matches each)\n');
    const mir = Object.keys(I[names[0]].mirrors);
    out.push(table(['table', 'config', 'triggered', 'lord wins (how)', 'expelled', 'lord tiles retaken / invaded match', 'coalition size', 'winners', 'decided by', 'lot (same table, no lord)'],
      mir.flatMap((m) => names.map((n) => {
        const e = I[n].mirrors[m].inv, r = I[n].mirrors[m].ref;
        return [`4x ${m}`, n, pct(e.triggerRate), e.triggered ? `${pct(e.lordWin)} (${fmtCounts(e.lordWinHow) || '-'})` : '-', e.triggered ? pct(e.expelled) : '-', e.triggered ? num(e.retakenPerMatch) : '-', num(e.coalitionMean, 2), fmtCounts(e.winnersAll), fmtCounts(e.decidedBy), `${e.lot} (${r.lot} of ${r.n})`];
      }))));
  }
  for (const f of inc) {
    const c = J(f), vs = Object.keys(c.variants);
    out.push(`\n### Short incursion (Foreign Incursion card), \`${f.replace('incursion-', '')}\`, 3360 mixed matches per column\n`);
    out.push('"No incursion" replays the same seeds with the card replaced by a blank.\n');
    const V = (v) => c.variants[v];
    out.push(table(['measure', 'no incursion', ...vs], [
      ['matches with an incursion', '-', ...vs.map((v) => `${V(v).inc.incursions} (${pct(V(v).inc.share)})`)],
      ['landing round (count)', '-', ...vs.map((v) => fmtCounts(V(v).inc.byRound))],
      ['bridge king-held at landing', '-', ...vs.map((v) => pct(V(v).inc.bridgeHeld))],
      ['he touched king land (named a target or lost a tile)', '-', ...vs.map((v) => pct(V(v).inc.contact))],
      ['expelled (all his land retaken)', '-', ...vs.map((v) => pct(V(v).inc.expelled))],
      ['expelled, of incursions that touched king land', '-', ...vs.map((v) => pct(V(v).inc.expelledOfContact))],
      ['withdrew on schedule / became the invasion', '-', ...vs.map((v) => `${pct(V(v).inc.withdrew)} / ${pct(V(v).inc.joined)}`)],
      ['lord tiles retaken per incursion', '-', ...vs.map((v) => num(V(v).inc.retakenPerIncursion, 2))],
      ['king tiles he took per incursion', '-', ...vs.map((v) => num(V(v).inc.kingTilesLost, 2))],
      ['tiles turned neutral at withdrawal', '-', ...vs.map((v) => num(V(v).inc.tilesAtWithdrawal, 2))],
      ['coalition size per retake (histogram)', '-', ...vs.map((v) => `${num(V(v).inc.coalitionMean, 2)} (${fmtCounts(V(v).inc.coalitionHist) || '-'})`)],
      ['winner changes vs no incursion, all matches', '-', ...vs.map((v) => pct(V(v).flip))],
      ['winner changes, matches with an incursion', '-', ...vs.map((v) => pct(V(v).flipIncursionOnly))],
      ['top strategy', `${c.none.top[0]} ${pct(c.none.top[1].rate)}`, ...vs.map((v) => `${V(v).targets.top[0]} ${pct(V(v).targets.top[1].rate)}`)],
      ...STRATS.map((s) => [s, pct(c.none.winRates[s].rate), ...vs.map((v) => pct(V(v).targets.winRates[s].rate))]),
      ['round-8 leader wins', pct(c.none.r8Leader), ...vs.map((v) => pct(V(v).targets.r8Leader))],
      ['coronation', pct(c.none.coronation), ...vs.map((v) => pct(V(v).targets.coronation))],
      ['seat share of king wins', c.none.seat.map((x) => pct(x, 0)).join(' '), ...vs.map((v) => V(v).targets.seat.map((x) => pct(x, 0)).join(' '))],
      ['lord wins (invasion or chaos)', pct(c.none.lordWins), ...vs.map((v) => pct(V(v).targets.lordWins))],
      ['seeded lot', c.none.lot, ...vs.map((v) => V(v).targets.lot)],
    ]));
  }
  return `${out.join('\n')}\n`;
}
