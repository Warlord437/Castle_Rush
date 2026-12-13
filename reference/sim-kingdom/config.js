// Every rule number for Frontier Outpost: Kingdom lives here, so a designer can change any of
// them from the command line (--set key=value) or by making a new config object.
// BASELINE is the rules as first specified. TUNED is the balance pass from the simulator report.

export const BASELINE = Object.freeze({
  version: 'kingdom-baseline',
  size: 10,
  rounds: 24,
  eraStarts: [1, 9, 17],          // era 1 = rounds 1-8, era 2 = 9-16, era 3 = 17-24

  // Economy
  startGrain: 6,
  startGold: 2,
  castleGrain: 1,
  farmGrain: 1,
  mineGold: 1,
  harvestMult: 2,                 // Harvest multiplies this round's grain income

  // Upkeep: every upkeepEvery rounds pay ceil(tiles / upkeepTilesPer) grain, x era3UpkeepMult in era 3
  upkeepEvery: 2,
  upkeepTilesPer: 3,
  era2UpkeepMult: 1,
  era3UpkeepMult: 2,
  upkeepFailSkip: 1,              // rounds of action lost when upkeep cannot be paid (also loses 1 tile)

  // Actions
  claimCost: 1,                   // gold, neutral tile
  attackCost: 1,                  // gold, enemy tile
  fortifyCost: 1,                 // gold
  fortifyBonus: 2,
  fortifyRounds: 2,               // the round it is placed and the next
  raidAmount: 2,                  // grain
  raidNeedsBorder: true,
  baseAttack: 1,
  baseDefence: 1,
  attackerWinsTiesFromEra: 3,     // eras before this: ties bounce
  pactsEnabled: true,
  pactBreakVP: 0,                 // VP lost immediately for each pact broken (0 = no penalty)
  pactVP: 0,                      // at each scoring, VP per pact still standing (0 = off)

  // Scoring
  scoringRounds: [8, 16, 24],
  finalScoringMult: 2,
  tilesPerVP: 3,
  throneMode: 'literal',          // 'literal': all 4 = throneFullVP, else thronePerTileVP each
                                  // 'full': only all 4 scores; 'perTile': per tile only; 'bonus': per tile + full bonus
  throneFullVP: 3,
  thronePerTileVP: 1,
  mineVP: 1,
  grainPerVP: 0,                  // at each scoring, +1 VP per this much grain held (0 = off)
  suddenVictoryRounds: 3,         // 0 disables sudden victory

  // Random troubles
  troubleMode: 'fair',            // 'off' | 'random' | 'fair'
  troubleRounds: [4, 8, 12, 16, 20],
  deck: ['drought', 'plague', 'revolt', 'bandits', 'goldStrike', 'bumper', 'mercenaries', 'refugees'],
  droughtRounds: 2,
  droughtFactor: 0.5,
  plagueGrain: 3,
  banditsGold: 2,
  banditsGrain: 2,
  banditsTake: 'gold',            // 'gold': 2 gold if possible, else grain; 'grain': grain if possible, else gold
  bumperGrain: 4,
  mercCost: 2,
  mercBonus: 1,
  refugeeTiles: 1,
  troublePlainOnly: false,        // true: revolt and refugees only move plain tiles (never a farm, mine or Throne tile)
  goldStrikeRadius: 2,

  // Map, described for the seat-0 quadrant (castle at 0,0) and rotated 90 degrees for the other
  // three kings, so the board is exactly fair under rotation.
  map: {
    start: [[1, 0], [0, 1]],
    farms: [[2, 0], [0, 2], [3, 3]],          // 3 per quadrant = 12
    mines: [[2, 1], [4, 2]],                  // home mine + border mine per quadrant = 8 (6 is not 4-fold symmetric)
    throne: [[4, 4]],                         // rotates into the central 2x2
  },
});

// Balance pass (see research_notes/kingdom/kingdom_sim_results.md). Filled in after tuning.
export const TUNED = Object.freeze({
  ...BASELINE,
  version: 'kingdom-tuned',
  pactBreakVP: 4,                 // betrayal still pays when it wins 2+ good tiles, but no longer for free
  pactVP: 1,                      // a standing truce is worth 1 VP at each scoring (2 at the doubled final)
  grainPerVP: 12,                 // grain finally has a use beyond upkeep: Harvest and Turtle become real options
  troubleRounds: [3, 6, 9, 12, 15, 18, 21], // 7 smaller nudges instead of 5: fewer exact ties, no luck-free endgame
  troublePlainOnly: true,         // revolt/refugees move a plain tile, never a mine, farm or Throne tile
  banditsTake: 'grain',           // gold is never scarce, so bandits taking gold did nothing
});

export const CONFIGS = { baseline: BASELINE, tuned: TUNED };

/** Parse "key=value" overrides; values are JSON where possible. Supports map.mines=... style paths. */
export function withOverrides(base, sets = []) {
  const cfg = structuredClone(base);
  for (const kv of sets) {
    const i = kv.indexOf('=');
    const key = kv.slice(0, i), raw = kv.slice(i + 1);
    let v; try { v = JSON.parse(raw); } catch { v = raw; }
    const path = key.split('.');
    let o = cfg;
    for (const k of path.slice(0, -1)) o = o[k];
    o[path.at(-1)] = v;
  }
  return cfg;
}
