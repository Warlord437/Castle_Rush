// Frontier Outpost: Kingdom, ruleset v1 (research_notes/kingdom/kingdom_rules_v1.md).
// KINGDOM_V1 = the designer's spec. KINGDOM_WAVE1 = the research reviewer's wave-1 cut
// (no Scheme, no Court, one 4-round non-aggression pact type, every act attributed).

export const KINGDOM_V1 = Object.freeze({
  engine: 'v1',
  version: 'kingdom-v1',
  size: 9,
  rounds: 24,
  eraStarts: [1, 9, 17],
  map: [
    'WPFW~WMPW',
    'PKFPBPFKP',
    'MFPV~FPFF',
    'WPFPMPVPW',
    '~B~MTM~B~',
    'WPVPMPFPW',
    'FFPF~VPFM',
    'PKFPBPFKP',
    'WPMW~WFPW',
  ],
  royalMines: ['E4', 'F5', 'E6', 'D5'],
  start: [['B2', 'C2', 'B3'], ['H2', 'G2', 'H3'], ['H8', 'H7', 'G8'], ['B8', 'C8', 'B7']], // castle first

  // Economy
  startGrain: 4,
  startGold: 3,
  capGrain: 12,
  capGold: 8,
  upkeepNum12: 1, upkeepDen12: 2,   // floor(n * 1 / 2) in eras 1-2
  upkeepNum3: 2, upkeepDen3: 3,     // floor(n * 2 / 3) in era 3

  // Actions
  claimCostNeutral: 1,              // Grain
  claimCostEnemy: 2,
  baseAttack: 2,
  terrainDefence: { plain: 1, farm: 1, mine: 1, village: 2, forest: 2, bridge: 1, throne: 1 },
  fortifyCost: 1,                   // Gold
  fortifyBonus: 2,
  fortifyRounds: 2,
  mercBonus: 2,
  mercRounds: 6,
  jointClaimBonus: 1,
  attackerWinsTiesFromEra: 3,
  raidGrain: 2, raidGold: 1, raidFailPenalty: 1,
  courtEnabled: true, courtMinBid: 3, courtMaxBid: 8,
  villageNeutralClaimable: false,   // wave 1 has no Court, so neutral villages are claimed like any tile
  schemesEnabled: true,
  sabotageCost: 2, inciteCost: 3, waylayCost: 3,
  waylayImmuneRounds: 3,
  schemeExposeP: 0.5,
  throneSealedEra1: true,
  farthestTie: 'reading',           // spec: A1..I9 reading order; 'canonical' = each king's own rotated frame

  // Pacts
  pactTypes: ['TRUCE', 'NON_AGGRESSION', 'JOINT_CLAIM'],
  truceRounds: 3,                   // acceptance round + 2
  napLength: 'era',                 // 'era' = until the end of the current era; a number = fixed rounds
  napExclusive: true,
  napDividend: 1,                   // Prestige to each partner at the end of era 1 and 2
  napMinRounds: 4,
  napDividendEras: [1, 2],

  // Scoring
  tilesPerPrestige: 2,
  villagePrestige: 1,
  finalScoringMult: 2,
  thronePrestigePerRound: 1,
  thronePrestigeFrom: 9,
  coronationRounds: 3,              // consecutive era-3 round-ends; 0 disables
  weddingPrestige: 1,

  // Events and bounties
  troubleMode: 'fair',              // 'fair' | 'random' | 'off' (bounties always run; they are symmetric)
  personalRounds: [3, 9, 15, 21],
  kingdomRounds: [6, 12, 18],
  blessings: ['goldStrike', 'bumper', 'mercenaries', 'wedding'],
  curses: ['revolt', 'fire', 'bandits', 'blight'],
  kingdomCards: ['drought', 'flood', 'plague', 'festival', 'refugees', 'comet', 'nobles', 'coup'],
  kingdomSlots: { comet: [6, 12], nobles: [12, 18], coup: [12, 18] },
  catchUpCards: ['plague', 'refugees', 'nobles', 'coup'],
  goldStrikeGold: 4, bumperGrain: 5, weddingGold: 2, fireGrain: 4,
  banditsGold: 3, banditsGuardGain: 1, blightRounds: 2,
  festivalGrain: 2, plagueTilesPer: 4, refugeesGrain: 3, refugeesGold: 1,
  cometRounds: 3, floodRounds: 2, noblesGold: 3,
  bountyWaves: [
    { round: 2, type: 'grain', amount: 2, where: 'quadrant' },
    { round: 5, type: 'gold', amount: 1, where: 'quadrant' },
    { round: 8, type: 'grain', amount: 2, where: 'bridges' },
    { round: 11, type: 'gold', amount: 1, where: 'royal' },
    { round: 14, type: 'grain', amount: 2, where: 'border' },
    { round: 17, type: 'gold', amount: 1, where: 'royal' },
    { round: 20, type: 'grain', amount: 2, where: 'border' },
  ],
  bountyRounds: 3,

  // Foreign lord. Every switch is OFF here (foreignLord false, incursionRate 0, no 'incursion' card in the deck,
  // noLot false), so the four configs above reproduce exactly. The numbers below are the audit-corrected rules
  // (review/bug_hunt.md); LORD_REV58 restores the proposal-rev58 literal reading for comparison.
  foreignLord: false,               // full invasion if no king has won a fight by the end of lordTriggerRound
  lordTriggerRound: 12,             // lands at the start of round 13
  lordTrigger: 'success',           // 'success': only successful raids and captures of king tiles count as fights; 'any': any claim on a king tile or any raid
  lordAttack: 3, lordAttackStep: 1, lordAttackEvery: 4, // 3, +1 every 4 rounds after landing (rounds 17 and 21)
  lordTies: false,                  // false: he needs a strictly higher number; true: the era-3/Comet tie rule also favours him
  lordTarget: 'public',             // 'public': a king tile next to his land, by seeded lot, named at round start; 'weakest': hidden, random king's weakest tile
  lordTakesNeutral: false,          // spread into a neutral tile when no king tile borders him ('weakest' mode only)
  lordTileDefence: 2, lordThroneDefence: 3,
  lordWinTiles: 15,
  lordClaimCost: 0,                 // Grain for a king to claim lord land (never breaks pacts)
  lordCreditTake: 2, lordCreditSupport: 1, lordCreditThrone: 4,
  lordCreditOnce: true,             // each tile pays credit once per match
  lordIncome: 'halfUp',             // 'halfUp': each king's total income halved, rounded up; 'halfDown': halved rounded down, castle >= 1 Grain
  lordUpkeepJump: false,            // true: upkeep at the era-3 rate from the landing
  lordCapGrain: 6, lordCapGold: 4,  // scarcity while the invasion lasts
  lordChaos: true,                  // a freely drawn trouble every invasion round
  noLot: false,                     // replace the seeded lot with chaos rounds, then the lord takes the crown
  chaosRounds: 3,
  chaosRule: 'tiedOnly',            // 'tiedOnly': all play, only tied kings gain Prestige or can be crowned, lord idle; 'simple': no restriction
  // Short incursion as a ninth kingdom card ('incursion' in kingdomCards, slots 12 and 18; see CONFIGS_LORD).
  incursionRounds: 3,
  incursionAttack: 3, incursionDefence: 2, incursionCredit: 1,
  incursionSeek: false,             // variant: land on the first Bridge (rotation order) that is or touches king land
  incursionLeavesWithBridge: false, // variant: he leaves at once when kings retake his landing Bridge
  incursionJoinsInvasion: true,     // an invasion landing during an incursion keeps his incursion land; false = he withdraws first
  // Legacy per-match incursion (first implementation): probability, length and window; 0 = off.
  incursionRate: 0,
  incursionWindow: [9, 20],
});

export const KINGDOM_WAVE1 = Object.freeze({
  ...KINGDOM_V1,
  version: 'kingdom-wave1',
  schemesEnabled: false,
  courtEnabled: false,
  villageNeutralClaimable: true,
  pactTypes: ['NON_AGGRESSION'],
  napLength: 4,
  napExclusive: false,
});

// Balance pass from the simulator (research_notes/kingdom/kingdom_sim_results.md, "Ruleset v1" section).
// Two numbers: an unfortified Throne has no terrain defence, and it pays 2 Prestige per round.
const TUNE = { terrainDefence: { ...KINGDOM_V1.terrainDefence, throne: 0 }, thronePrestigePerRound: 2 };
export const KINGDOM_V1_TUNED = Object.freeze({ ...KINGDOM_V1, ...TUNE, version: 'kingdom-v1-tuned' });
export const KINGDOM_WAVE1_TUNED = Object.freeze({ ...KINGDOM_WAVE1, ...TUNE, version: 'kingdom-wave1-tuned' });
export const CONFIGS_V1 = { v1: KINGDOM_V1, wave1: KINGDOM_WAVE1, 'v1-tuned': KINGDOM_V1_TUNED, 'wave1-tuned': KINGDOM_WAVE1_TUNED };

// Foreign lord configs: the tuned rules plus the softened Palace Coup (resets the crown count only), free
// personal-card targets (luck unfair within a match), the full invasion, the no-lot tie-break and the
// Foreign Incursion card. `-noinc` variants keep the old 8-card kingdom deck (no incursion).
const LORD = {
  coupEvicts: false, troubleMode: 'random', foreignLord: true, noLot: true,
  kingdomCards: [...KINGDOM_V1.kingdomCards, 'incursion'],
  kingdomSlots: { ...KINGDOM_V1.kingdomSlots, coup: [18], incursion: [12, 18] },
  // Final review: the incursion lands next to a king and leaves when its Bridge is retaken (kingdom_sim_results.md, "# Foreign lord").
  incursionSeek: true, incursionLeavesWithBridge: true,
};
const NOINC = { kingdomCards: KINGDOM_V1.kingdomCards, kingdomSlots: KINGDOM_V1.kingdomSlots };
/** Proposal rev58 read literally (my first implementation), for comparison only. */
export const LORD_REV58 = {
  lordTrigger: 'any', lordTies: true, lordTarget: 'weakest', lordTakesNeutral: true, lordTileDefence: 3, lordThroneDefence: 4,
  lordClaimCost: 1, lordCreditOnce: false, lordIncome: 'halfDown', lordUpkeepJump: true, chaosRule: 'simple',
};
export const KINGDOM_V1_LORD = Object.freeze({ ...KINGDOM_V1_TUNED, ...LORD, version: 'kingdom-v1-lord' });
export const KINGDOM_WAVE1_LORD = Object.freeze({ ...KINGDOM_WAVE1_TUNED, ...LORD, version: 'kingdom-wave1-lord' });
export const CONFIGS_LORD = { 'v1-lord': KINGDOM_V1_LORD, 'wave1-lord': KINGDOM_WAVE1_LORD };
export const CONFIGS_LORD_EXTRA = {
  'v1-lord-noinc': Object.freeze({ ...KINGDOM_V1_LORD, ...NOINC, version: 'kingdom-v1-lord-noinc' }),
  'wave1-lord-noinc': Object.freeze({ ...KINGDOM_WAVE1_LORD, ...NOINC, version: 'kingdom-wave1-lord-noinc' }),
  'wave1-lord-rev58': Object.freeze({ ...KINGDOM_WAVE1_LORD, ...NOINC, ...LORD_REV58, version: 'kingdom-wave1-lord-rev58' }),
  'v1-lord-rev58': Object.freeze({ ...KINGDOM_V1_LORD, ...NOINC, ...LORD_REV58, version: 'kingdom-v1-lord-rev58' }),
};

// Final rules (docs/RULES_V1_FINAL.md). Every delta from the simulated configs is a flag that only these two
// configs turn on, so the older configs, their tests and the golden replays keep their behaviour.
//   lordClaimsNeutralThrone  the lord names a neutral Throne that touches his land (rules: Invasion)
//   lordUpkeepHalf           upkeep halved, rounded down, while the invasion lord holds land
//   initiative               public token, clockwise each round, settles rival ties on the Throne only
//   floodClosesBridges       Flood closes the Bridges to every action, not only claims
//   invasionMode             'triggered' | 'incursion12' | 'both' (DECISIONS D1)
//   finalTie                 'lord' | 'initiative' after the last chaos round (DECISIONS D3)
//   catchUpGuarantee         false: kingdom cards drawn uniformly within slot limits (DECISIONS D16)
//   wave1NoGold              first study: no Gold, Fortify 1 Grain, raid takes up to 3 Grain (DECISIONS D4, D20)
const FINAL = {
  lordClaimsNeutralThrone: true, lordUpkeepHalf: true, initiative: true, floodClosesBridges: true,
  invasionMode: 'triggered', finalTie: 'lord', catchUpGuarantee: false,
  lordSeeksThrone: true, lordThroneDefence: 2, // D22: Gate 1 re-run, the lord won 79 to 82% of invasions without it
};
export const KINGDOM_FINAL = Object.freeze({ ...KINGDOM_V1_LORD, ...FINAL, version: 'kingdom-final' });
export const KINGDOM_FINAL_WAVE1 = Object.freeze({
  ...KINGDOM_WAVE1_LORD, ...FINAL, version: 'kingdom-final-wave1',
  // D23: no Gold (wave1NoGold, D20) put the Raider at 41% in Gate 1, so Gold stays and Fortify is paid in Grain.
  wave1NoGold: false, fortifyInGrain: true, raidGrainNoGold: 3,
  pactTypes: ['NON_AGGRESSION', 'JOINT_CLAIM'], napLength: 4, napExclusive: true,
});
export const CONFIGS_FINAL = { final: KINGDOM_FINAL, 'final-wave1': KINGDOM_FINAL_WAVE1 };

// Quick mode (web beta, 13 Dec 2026): the first study cut down for new players. One resource (Grain), three
// actions (Claim, Fortify, Harvest), no pacts, no cards, no foreign lord, 8 rounds in three eras: 1-3, 4-6, 7-8
// (scored after rounds 3, 6 and 8; the Throne opens in round 4). Cut from 12 rounds on 14 Dec 2026 after a first
// player found the game long; tools/league/quick_sim.mjs over 3000 matches puts every house strategy at 19 to 29%
// and every seat at 24 to 25% (12 rounds: 19 to 29%, 23 to 28%). See docs/RULES_QUICK.md.
export const KINGDOM_QUICK = Object.freeze({
  ...KINGDOM_FINAL_WAVE1, version: 'kingdom-quick',
  rounds: 8, eraStarts: [1, 4, 7], thronePrestigeFrom: 4,
  personalRounds: [], kingdomRounds: [],
  foreignLord: false, noLot: false, coronationRounds: 0, // the crown never came up in the sim (0 of 800), so Quick is won on Prestige alone
  wave1NoGold: true, pactTypes: [],
  allowedActs: ['claim', 'fortify', 'harvest', 'wait'],
});
export const CONFIGS_QUICK = { quick: KINGDOM_QUICK };
