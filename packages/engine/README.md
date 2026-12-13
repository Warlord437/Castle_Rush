# Frontier Outpost: Kingdom. Balance simulator

> Moved here from `reference/sim-kingdom/` in P0.2 with every file unchanged. Paths below that say `sim-kingdom/` now mean `packages/engine/`; run the tests with `npm test` from the repo root.

A zero-dependency Node 22 (ES modules) simulator for the Kingdom ruleset. The engine is pure and
deterministic like `src/engine/engine.js`: `step(state, actions)` returns a new state plus events,
and the same seed and trouble schedule always replay the same match. It reuses `src/engine/rng.js`.
About 2 to 3 ms per match on one core, so tens of thousands of matches take a minute or two.

Results and the tuning recommendation: `research_notes/kingdom/kingdom_sim_results.md`.

## Run it

From the repo root:

```bash
node --test sim-kingdom/test/*.test.js                      # contest resolution, upkeep, sudden victory, determinism, fair rotation
node sim-kingdom/run.js                                     # quick balance summary of the baseline (12 blocks, ~1700 matches, ~5 s)
node sim-kingdom/run.js --config tuned --blocks 20          # same for the tuned rules
node sim-kingdom/run.js --set grainPerVP=13 --set pactBreakVP=3   # any rule number can be overridden
node sim-kingdom/run.js --set 'map.mines=[[2,1]]'           # nested keys and JSON values work too
node sim-kingdom/run.js --wary                              # bots stop trusting pact partners in era 3 (sensitivity check)
node sim-kingdom/run.js --seats expander,raider,betrayer,turtle --seed 7 --show   # one match, final board
node sim-kingdom/run.js --report                            # full experiment suite, baseline vs tuned (~2 min)
node sim-kingdom/sweep.js 6 "" "pactBreakVP=2" "grainPerVP=12 pactVP=1"   # one line per variant
BASE=tuned node sim-kingdom/sweep.js 10 "grainPerVP=11" "grainPerVP=13"   # sweep around the tuned rules
node sim-kingdom/search.js 100 3 > /tmp/search.jsonl        # random search over the main levers
```

`--report` rewrites only the part of `kingdom_sim_results.md` below the "generated" marker, so the
hand-written analysis above it survives. It also writes the raw numbers to `sim-kingdom/results.json`.

## Foreign lord (ruleset v1)

All switches default off in `config_v1.js`; `CONFIGS_LORD` (`v1-lord`, `wave1-lord`) turns on the invasion, the
Foreign Incursion card and the no-lot tie-break with the audit-corrected numbers; `LORD_REV58` restores the
proposal-rev58 literal reading. Bots react through the shared `lordMove` heuristic in `bots_v1.js`.

```bash
node --test sim-kingdom/test/kingdom_lord.test.js
node sim-kingdom/lord_experiments.js invasion wave1-lord      # -> results_lord/invasion-wave1-lord.json
node sim-kingdom/lord_experiments.js incursion wave1-lord     # 3 vs 2 rounds; pass variants as JSON
node sim-kingdom/lord_experiments.js report invasion-wave1-lord incursion-wave1-lord   # markdown tables
```

## Files

| file | what it is |
|---|---|
| `config.js` | every rule number. `BASELINE` = the rules as first specified, `TUNED` = the balance pass. `withOverrides()` applies `key=value` strings |
| `engine.js` | map, `createMatch`, `step`, scoring, troubles, `observe`, fair-rotation schedules |
| `bots.js` | the seven scripted kings. They read only `observe()` output, their own memory and a seeded rng |
| `match.js` | runs one headless match and returns a compact record (winner, end reason, tie-break level, snapshots, action counts) |
| `experiments.js` | mixed tables, mirror tables, snowball, trouble ablation, replication spread, anti-stalemate ablations |
| `report.js` | markdown tables for the report |
| `run.js`, `sweep.js`, `search.js` | CLIs |
| `render.js` | text board for debugging |

## Rules as implemented

Board: 10x10, tile index `y * 10 + x`, orthogonal adjacency. The seat-0 quadrant is described in
`config.map` and rotated 90 degrees for seats 1 to 3 (castles at (0,0), (9,0), (9,9), (0,9)), so the
map is exactly fair under rotation. Each king starts with castle + 2 tiles, 6 grain, 2 gold. 12 farms
(3 per quadrant), 8 mines (a home mine 2 claims away and a border mine; 6 mines cannot be placed with
4-fold symmetry, since every orbit has 4 tiles), and the 2x2 Throne in the centre.

Round order (all actions simultaneous; raids and claims use start-of-round ownership and grain):
diplomacy -> hire mercenaries -> pay costs -> fortify -> raid -> claims -> income -> trouble ->
upkeep -> Throne streak / sudden victory -> scoring -> end.

Interpretations where the brief left a choice (all are config values):

- **Contest resolution.** Neutral tile: one claimant wins; two or more all bounce (gold is still spent).
  Enemy tile: attack = 1 + supporters naming that claimant and tile + mercenaries; defence = 1 + 2 if
  fortified + supporters naming the owner and tile. Higher wins; ties bounce in eras 1-2, attacker wins
  ties in era 3. Several attackers on one enemy tile: only the strongest is compared, and a tie between
  the strongest attackers bounces all of them. You cannot support yourself. Support needs no adjacency.
- **Fortify** lasts for the round it is played and the next (`fortifyRounds: 2`). Fortifying in a round
  also blocks every raid on you that round.
- **Throne VP** (`throneMode: 'literal'`): all 4 tiles = 3 VP, otherwise 1 VP per Throne tile held.
  Note this makes 3 tiles (3 VP) worth the same as 4 tiles (3 VP). `'perTile'`, `'full'` and `'bonus'`
  (per tile + full bonus) are available.
- **Pacts.** Offer with `offerPact: [seat]`; a pact forms when both sides have offered. Breaking =
  claiming a partner's tile or raiding a partner while the pact stands (logged as `pact_broken`, pact ends).
  `breakPact` cancels openly. `announce: tile` publishes an intended claim for next round so allies can support it.
- **Troubles** fire at the end of the trouble round, after income. Drought halves the target's grain income
  for the next 2 rounds; revolt frees a random non-castle tile of the target; bandits take 2 gold (else 2 grain);
  gold strike turns a neutral plain tile within distance 2 of the target into a mine; mercenaries let the
  target pay 2 gold next round for +1 on its next enemy claim; refugees give a free neutral tile next to
  the castle (else next to its land). A match draws 5 cards without replacement.
- **Fair rotation.** In a block of 4 matches, strategy *i* sits in seat *i XOR k* in match *k* (a symmetry of
  the square, so neighbours stay neighbours) and card *j* hits seat *base_j XOR sigma(k)* with sigma = [0,2,3,1]
  (an orthomorphism of GF(4)). Every seat and every strategy gets each scheduled card exactly once per block.
  With plain cyclic rotation of both seats and targets the same strategy would be hit four times, which is the
  trap to avoid.
- **Upkeep failure** pays what it can, frees the most recently gained non-castle tile, and skips the next action.
- **Tie-break:** VP, tiles, grain + gold, seeded coin flip. The match record says which level decided it.

Tuning levers added beyond the brief (all off in `BASELINE`): `attackCost`, `era2UpkeepMult`,
`pactBreakVP`, `pactVP`, `grainPerVP`, `troublePlainOnly`, `banditsTake`.

## Bots

| bot | behaviour |
|---|---|
| expander | claims the best neutral frontier tile (mines > farms > Throne > plain, with lookahead), fortifies tiles a rival could take, accepts pacts |
| turtle | stays at about 7 tiles (mines and farms first), fortifies threatened borders, otherwise harvests, accepts pacts |
| raider | grabs mines/farms for 6 rounds, then raids the richest neighbour, conquers when a fight is winnable (mercenaries or era 3) |
| diplomat | offers pacts to everyone who has not broken one, keeps them, supports allies' announced attacks and defences, attacks non-allies with an announced coalition |
| betrayer | a diplomat until round 17, then attacks and raids its partners |
| throneRusher | values Throne tiles very highly and paths toward them, fortifies its Throne tiles once it holds two |
| random | uniform over action types with random targets (noise floor) |

All non-random bots harvest when they would otherwise miss the next upkeep, value farms more when grain is
short, back off for 1 to 3 rounds after a bounced neutral claim (otherwise two bots livelock on one tile), and
all try to break a rival who holds or is one tile from the whole Throne.

The bots are deliberately simple. Balance conclusions are only as good as the bots, so the report flags
which findings changed when bot behaviour changed.
