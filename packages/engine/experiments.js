// Balance experiments for Frontier Outpost: Kingdom. Each function returns plain numbers so the
// report generator can print before/after tables.
import { runMatch } from './match.js';
import { fairBlock, seatOf, randomSchedule } from './engine.js';
import { runMatchV1 } from './match_v1.js';
import { fairBlockV1, randomScheduleV1, board as boardV1 } from './engine_v1.js';
import { BOT_NAMES } from './bots.js';
import { Rng } from './rng.js';

export const STRATS = BOT_NAMES;

/** All 4-of-7 strategy line-ups. */
export function lineups(names = STRATS) {
  const out = [];
  const rec = (start, cur) => {
    if (cur.length === 4) { out.push([...cur]); return; }
    for (let i = start; i < names.length; i++) rec(i + 1, [...cur, names[i]]);
  };
  rec(0, []);
  return out;
}

/**
 * Play a block of 4 matches: strategy i sits in seat (i XOR k) in match k.
 * In 'fair' mode the trouble schedule is rotated so every seat and every strategy gets each card once.
 * In 'random' mode each match draws its own schedule; in 'off' mode none.
 */
export function playBlock(config, lineup, blockSeed, { mode = config.troubleMode, scheduleOverride } = {}) {
  const cfg = { ...config, troubleMode: mode };
  const v1 = cfg.engine === 'v1';
  const fair = mode === 'fair' ? (v1 ? fairBlockV1(cfg, blockSeed) : fairBlock(cfg, blockSeed)) : null;
  const bountyBlock = v1 ? fairBlockV1({ ...cfg, troubleMode: 'off' }, blockSeed) : null; // bounties are not troubles: same in every mode
  const res = [];
  for (let k = 0; k < 4; k++) {
    const seats = [];
    lineup.forEach((name, i) => { seats[seatOf(i, k)] = name; });
    const seed = blockSeed * 4 + k + 1;
    let schedule;
    if (v1) schedule = fair ? fair[k] : mode === 'off' ? bountyBlock[k] : { bounties: bountyBlock[k].bounties, events: randomScheduleV1(cfg, seed * 977 + 3).events };
    else schedule = fair ? fair[k] : mode === 'off' ? [] : randomSchedule(cfg, new Rng(seed * 977 + 3));
    if (scheduleOverride) schedule = v1 ? { ...schedule, events: scheduleOverride(schedule.events, k) } : scheduleOverride(schedule, k);
    // Foreign Incursion card: the bridge rotates across the block (bridge (blockSeed + k) mod 4), so each bridge
    // is hit once per block. Only matters when the 'incursion' card is in the deck.
    if (v1 && schedule.events.some((e) => e.card === 'incursion')) {
      const br = boardV1(cfg).bridges;
      schedule = { ...schedule, events: schedule.events.map((e) => (e.card === 'incursion' ? { ...e, bridge: br[(blockSeed + k) % br.length] } : e)) };
    }
    res.push(v1 ? runMatchV1({ config: cfg, seed, seats, schedule }) : runMatch({ config: cfg, seed, seats, schedule }));
  }
  return res;
}

const troubleSlots = (config) => (config.engine === 'v1' ? config.personalRounds.length + config.kingdomRounds.length : config.troubleRounds.length);

/** Mixed tables: every 4-of-7 line-up, `blocks` blocks each. */
export function mixedTables(config, blocks, opts = {}) {
  const all = [];
  let b = 0;
  for (const lu of lineups()) for (let i = 0; i < blocks; i++) all.push(...playBlock(config, lu, 1000 + b++, opts));
  return all;
}

export function mirrorTables(config, name, blocks, opts = {}) {
  const out = [];
  for (let i = 0; i < blocks; i++) out.push(...playBlock(config, [name, name, name, name], 50000 + i, opts));
  return out;
}

// ---------- metrics ----------

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

export function winRates(matches) {
  const app = {}, wins = {}, vp = {};
  for (const m of matches) {
    m.seats.forEach((s, i) => { app[s] = (app[s] ?? 0) + 1; (vp[s] ??= []).push(m.final[i].vp); });
    wins[m.winnerStrategy] = (wins[m.winnerStrategy] ?? 0) + 1;
  }
  return Object.fromEntries(STRATS.filter((s) => app[s]).map((s) => {
    const p = (wins[s] ?? 0) / app[s];
    return [s, { n: app[s], wins: wins[s] ?? 0, rate: p, se: Math.sqrt(p * (1 - p) / app[s]), vp: mean(vp[s]) }];
  }));
}

export function seatRates(matches) {
  const w = [0, 0, 0, 0];
  for (const m of matches) w[m.winner]++;
  return w.map((x) => x / matches.length);
}

export function endStats(matches) {
  const n = matches.length;
  const levels = { vp: 0, throne: 0, tiles: 0, resources: 0, coin: 0, sudden: 0 };
  for (const m of matches) levels[m.endReason === 'sudden' ? 'sudden' : m.tieBreak]++;
  const spread = matches.filter((m) => m.endReason !== 'sudden').map((m) => { const v = m.final.map((f) => f.vp); return Math.max(...v) - Math.min(...v); });
  const margin = matches.filter((m) => m.endReason !== 'sudden').map((m) => { const v = m.final.map((f) => f.vp).sort((a, b) => b - a); return v[0] - v[1]; });
  return {
    n,
    decided: Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v / n])),
    tieBreakRate: (levels.throne + levels.tiles + levels.resources + levels.coin) / n,
    vpSpread: mean(spread), vpMargin: mean(margin),
    conquests: mean(matches.map((m) => m.stats.conquests)),
    failedAttacks: mean(matches.map((m) => m.stats.failedAttacks)),
    starved: mean(matches.map((m) => m.stats.starved)),
    pactsMade: mean(matches.map((m) => m.stats.pactsMade)),
    pactsBroken: mean(matches.map((m) => m.stats.pactsBroken)),
    rounds: mean(matches.map((m) => m.rounds)),
    attacks: mean(matches.map((m) => (m.stats.attacksEra ? m.stats.attacksEra.reduce((a, b) => a + b, 0) : m.stats.conquests + m.stats.failedAttacks))),
    anyAttack: mean(matches.map((m) => ((m.stats.attacksEra ? m.stats.attacksEra.reduce((a, b) => a + b, 0) : m.stats.conquests + m.stats.failedAttacks) > 0 ? 1 : 0))),
    desertions: mean(matches.map((m) => m.stats.starved)),
    tiles: mean(matches.map((m) => mean(m.final.map((f) => f.tiles)))),
    unusedGold: mean(matches.map((m) => mean(m.final.map((f) => f.gold)))),
    grainLeft: mean(matches.map((m) => mean(m.final.map((f) => f.grain)))),
  };
}

function ranks(values) { // rank 1 = best, ties averaged
  const idx = values.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const r = new Array(values.length);
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}
function spearman(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); dx += (xs[i] - mx) ** 2; dy += (ys[i] - my) ** 2; }
  return num / Math.sqrt(dx * dy);
}

/** Leader at a scoring round (VP, then tiles) and how often they win; rank correlation with final rank. */
export function snowball(matches, at = 8) {
  let leaderWins = 0, uniq = 0, n = 0, lastWins = 0;
  const xs = [], ys = [];
  for (const m of matches) {
    const snap = m.snapshots[at];
    if (!snap) continue;
    n++;
    const key = snap.map((p) => p.vp * 1000 + p.tiles);
    const top = Math.max(...key), leaders = key.map((k, i) => (k === top ? i : -1)).filter((i) => i >= 0);
    if (leaders.length === 1) { uniq++; if (leaders[0] === m.winner) leaderWins++; }
    const bottom = Math.min(...key), lasts = key.map((k, i) => (k === bottom ? i : -1)).filter((i) => i >= 0);
    if (lasts.length === 1 && lasts[0] === m.winner) lastWins++;
    const finalKey = m.final.map((f, i) => (i === m.winner ? 1e9 : f.vp * 1000 + f.tiles));
    const r8 = ranks(key), rf = ranks(finalKey);
    xs.push(...r8); ys.push(...rf);
  }
  return { n, uniqueLeader: uniq / n, leaderWinRate: leaderWins / uniq, lastPlaceWinRate: lastWins / n, spearman: spearman(xs, ys) };
}

export function suddenStats(matches) {
  const sud = matches.filter((m) => m.endReason === 'sudden');
  const by = {};
  for (const m of sud) by[m.winnerStrategy] = (by[m.winnerStrategy] ?? 0) + 1;
  const rounds = sud.map((m) => m.rounds);
  const hist = {};
  for (const r of rounds) { const b = r <= 8 ? '1-8' : r <= 16 ? '9-16' : '17-24'; hist[b] = (hist[b] ?? 0) + 1; }
  return { rate: sud.length / matches.length, n: sud.length, byStrategy: by, meanRound: mean(rounds), minRound: rounds.length ? Math.min(...rounds) : null, eraHist: hist };
}

export function betrayals(matches) {
  const by = {}, app = {};
  for (const m of matches) {
    m.seats.forEach((st) => { app[st] = (app[st] ?? 0) + 1; });
    for (const i of m.stats.breakers) by[m.seats[i]] = (by[m.seats[i]] ?? 0) + 1;
  }
  return Object.fromEntries(Object.keys(app).map((st) => [st, (by[st] ?? 0) / app[st]]));
}

export function actionMix(matches) {
  const acc = {};
  for (const m of matches) m.seats.forEach((s, i) => {
    const a = (acc[s] ??= { claim: 0, support: 0, fortify: 0, raid: 0, harvest: 0, wait: 0, court: 0, scheme: 0 });
    for (const [k, v] of Object.entries(m.actionCounts[i])) a[k] += v;
  });
  return Object.fromEntries(Object.entries(acc).map(([s, a]) => {
    const tot = Object.values(a).reduce((x, y) => x + y, 0);
    return [s, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v / tot]))];
  }));
}

/** Compare two runs of the same seeds: how often does the winner change? */
export function flipRate(a, b) {
  let f = 0;
  for (let i = 0; i < a.length; i++) if (a[i].winner !== b[i].winner) f++;
  return f / a.length;
}

/**
 * Trouble analysis on mixed tables. For a sample of blocks, replay each match with one scheduled card
 * replaced by a no-op and see if the winner changes. Also: win rate of a card's target versus the same
 * seat in the trouble-free replay.
 */
export function troubleAblation(config, blocks) {
  const per = {};
  const lus = lineups();
  let b = 0;
  for (let i = 0; i < blocks; i++) {
    const lu = lus[i % lus.length];
    const blockSeed = 1000 + b++;
    const base = playBlock(config, lu, blockSeed, { mode: 'fair' });
    const off = playBlock(config, lu, blockSeed, { mode: 'off' });
    const nCards = troubleSlots(config);
    for (let j = 0; j < nCards; j++) {
      const abl = playBlock(config, lu, blockSeed, { mode: 'fair', scheduleOverride: (sch) => sch.map((t, idx) => (idx === j ? { ...t, card: 'none' } : t)) });
      // Placebo: the same slot as a +1 grain nudge. How often a trivial change flips the winner = chaos floor.
      const nudge = playBlock(config, lu, blockSeed, { mode: 'fair', scheduleOverride: (sch) => sch.map((t, idx) => (idx === j ? { ...t, card: 'nudge' } : t)) });
      for (let k = 0; k < 4; k++) {
        const tr = base[k].stats.troubles[j];
        if (!tr) continue;
        const card = tr.card;
        const p = (per[card] ??= { n: 0, flips: 0, targetWins: 0, targetWinsOff: 0, helped: 0, hurt: 0, chaos: 0 });
        if (nudge[k].winner !== abl[k].winner) p.chaos++;
        p.n++;
        if (abl[k].winner !== base[k].winner) {
          p.flips++;
          if (base[k].winner === tr.target) p.helped++;      // target won only because of the card
          if (abl[k].winner === tr.target) p.hurt++;         // target lost only because of the card
        }
        if (base[k].winner === tr.target) p.targetWins++;
        if (off[k].winner === tr.target) p.targetWinsOff++;
      }
    }
  }
  return Object.fromEntries(Object.entries(per).map(([c, p]) => [c, {
    n: p.n, flipRate: p.flips / p.n, targetWin: p.targetWins / p.n, targetWinNoTroubles: p.targetWinsOff / p.n,
    helped: p.helped / p.n, hurt: p.hurt / p.n, chaos: p.chaos / p.n,
  }]));
}

/** Spread of strategy win rates between independent replications (sets of blocks). */
export function replicationSpread(config, mode, reps, blocksPerRep) {
  const rates = Object.fromEntries(STRATS.map((s) => [s, []]));
  for (let r = 0; r < reps; r++) {
    const ms = [];
    const lus = lineups();
    for (let i = 0; i < blocksPerRep; i++) ms.push(...playBlock(config, lus[i % lus.length], 900000 + r * 1000 + i, { mode }));
    const wr = winRates(ms);
    for (const s of STRATS) rates[s].push(wr[s]?.rate ?? 0);
  }
  return { meanSd: mean(STRATS.map((s) => sd(rates[s]))) };
}

/** Run every experiment for one config. */
export function runAll(config, { blocks = 40, mirrorBlocks = 250, ablationBlocks = 140, quiet = false } = {}) {
  const t0 = performance.now();
  const log = (m) => { if (!quiet) console.error(`[${((performance.now() - t0) / 1000).toFixed(1)}s] ${m}`); };
  const mixed = { off: null, random: null, fair: null };
  for (const mode of ['fair', 'random', 'off']) { mixed[mode] = mixedTables(config, blocks, { mode }); log(`mixed ${mode}: ${mixed[mode].length} matches`); }
  const M = mixed.fair;
  const mirrors = {};
  for (const name of ['turtle', 'diplomat', 'expander', 'raider', 'throneRusher', 'betrayer']) { mirrors[name] = mirrorTables(config, name, mirrorBlocks); }
  log('mirror tables');
  const ablation = troubleAblation(config, ablationBlocks);
  log('trouble ablation');
  // 30 small studies of 10 blocks (40 matches) each, the size of a realistic human-subjects wave.
  const spread = { off: replicationSpread(config, 'off', 30, 10), random: replicationSpread(config, 'random', 30, 10), fair: replicationSpread(config, 'fair', 30, 10) };
  log('replication spread');
  // Anti-stalemate ablations on passive tables.
  const passive = {};
  const variants = config.engine === 'v1' ? {
    rules: {},
    'no era-3 tie rule': { attackerWinsTiesFromEra: 99 },
    'no era-3 upkeep jump': { upkeepNum3: 1, upkeepDen3: 2 },
    'no upkeep': { upkeepNum12: 0, upkeepNum3: 0 },
    'final scoring not doubled': { finalScoringMult: 1 },
    'no coronation': { coronationRounds: 0 },
  } : {
    rules: {},
    'no era-3 tie rule': { attackerWinsTiesFromEra: 99 },
    'no era-3 upkeep doubling': { era3UpkeepMult: 1 },
    'no upkeep': { upkeepTilesPer: 999 },
    'final scoring not doubled': { finalScoringMult: 1 },
  };
  for (const [vn, over] of Object.entries(variants)) {
    passive[vn] = {};
    for (const name of ['turtle', 'diplomat']) passive[vn][name] = endStats(mirrorTables({ ...config, ...over }, name, Math.round(mirrorBlocks / 2)));
  }
  log('stalemate ablations');
  return {
    version: config.version,
    matches: M.length,
    winRates: winRates(M),
    winRatesRandom: winRates(mixed.random),
    winRatesOff: winRates(mixed.off),
    seat: seatRates(M),
    seatMirror: seatRates(mirrors.expander),
    end: endStats(M),
    endByMode: { off: endStats(mixed.off), random: endStats(mixed.random), fair: endStats(mixed.fair) },
    mirrors: Object.fromEntries(Object.entries(mirrors).map(([k, v]) => [k, { ...endStats(v), sudden: suddenStats(v) }])),
    snowball8: snowball(M, 8), snowball16: snowball(M, 16),
    sudden: suddenStats(M),
    actions: actionMix(M),
    betrayals: betrayals(M),
    flips: { random: flipRate(mixed.off, mixed.random), fair: flipRate(mixed.off, mixed.fair) },
    ablation, spread, passive,
  };
}
