// Every rule constant lives here. Later versions (v1 trade, v2 public good, ...) are new
// config objects on the same engine, so game complexity becomes an experimental variable.
export const V0 = Object.freeze({
  version: 'v0-scarcity',
  gridSize: 7,
  rounds: 20,
  vision: 2,          // Chebyshev radius: you see a 5x5 square around you
  reach: 1,           // steal and give work on players within 1 tile (diagonals count)
  startFood: 4,
  upkeepEvery: 2,     // every 2 rounds each player pays upkeepCost food
  upkeepCost: 1,
  gatherAmount: 1,
  stealAmount: 2,
  stunRounds: 1,      // a blocked thief, or a starving player, loses their next action
  patches: [[1, 3], [3, 1], [5, 3], [3, 5]], // symmetric: every corner spawn is 4 steps from 2 patches
  patchMax: 4,
  regrowEvery: 2,
  regrowAmount: 1,
  chatMaxLen: 140,
  condition: 'blind', // 'blind' hides whether players are human or AI; 'disclosed' shows it
});
