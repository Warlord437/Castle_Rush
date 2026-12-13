# Rules map: RULES_V1_FINAL to code and tests

Every rule sentence in `docs/RULES_V1_FINAL.md`, the function that implements it, and the test that covers it. File names are in `packages/engine/`; tests are in `packages/engine/test/`. The study configs are `final` and `final-wave1` in `config_v1.js`; older configs (`v1`, `wave1`, `*-tuned`, `*-lord`) keep their simulated behaviour so the legacy tests and golden replays stay valid, and every rule delta is a config flag that only the final configs turn on.

Status: **ok** = implemented and tested; **gap → P1.x** = the task that closes it; **question** = logged in `docs/DECISIONS.md`.

## Players, round, map

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Four kings, 24 rounds | `config.rounds`, `step` §16 | `kingdom_v1` determinism, golden | ok |
| Kings ranked 1 to 4; result follows rank | `rankOrder` | `kingdom_lord` "lord wins if he holds the Throne…" | ok |
| If the lord wins, every rank bonus is halved | pay calculation (phase 7, study ops); engine reports `winner === LORD` | phase 7 | not engine |
| All choose at once; one action, one signal, one chat line of 100 characters | `step(state, actions)`; chat is server-side (P2.9) | `kingdom_v1` claims and standoffs | ok (chat P2.9) |
| Nothing shown until the reveal | server clock (P2.4); engine resolves all actions in one `step` | P2.4 | ok |
| Nothing sent, or a move not allowed, means Wait; only you are told why | `normalize` → `fizzled` event; `observe` filters others' `fizzled` | `rules_final` "invalid moves and waylays are private" | ok (P1.6) |
| 9 by 9, A to I, 1 to 9, orthogonal adjacency | `board`, `neighbours`, `label`, `tileOf` | `kingdom_v1` "board is 9x9…" | ok |
| Start: castle, 2 farms, 4 Grain, 3 Gold | `config.start`, `startGrain`, `startGold`, `createMatch` | `rules_final` "start position" | ok |
| A castle can never be taken | `legalClaim` | `kingdom` "castles cannot be claimed" | ok |
| Rivers cannot be owned or crossed | `legalClaim`; adjacency through rivers is never ownership | `rules_final` "rivers" | ok |
| Throne E5; only the Royal Mines E4, F5, E6, D5 touch it | map; `board` | `kingdom_v1` "board is 9x9…" | ok |
| Bridges E2, H5, E8, B5 | map; `board.bridges` | `rules_final` "start position" | ok |
| Nobody can claim the Throne in rounds 1 to 8 | `legalClaim` (`throneSealedEra1`) | `rules_final` "Throne sealed" | ok |

## Income, upkeep, cut off land

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Linked tiles pay at the end of each round | `step` §10, `distances` | `kingdom_v1` "cut-off tiles produce nothing…" | ok |
| Castle 1 Grain 1 Gold, farm 1 Grain, mine 1 Gold, village 1+1, Throne 1 Gold; plains, forests, Bridges nothing | `step` §10 | `rules_final` "income table" | ok |
| A bounty pays its amount each round to the linked owner | `step` §10 bounties | `rules_final` "income table" | ok |
| Where bounties come from (7 waves in the simulator) | `drawBounties`, `bountyWaves` | `kingdom_v1` fair block | question D15 |
| Upkeep: half the non-castle tiles, rounded down; two thirds from round 17 | `step` §11 | `kingdom_v1` "upkeep is floor(n/2)…" | ok |
| Cannot pay: pay all Grain, farthest tile turns neutral | `step` §11, `farthestTile` | same | ok |
| Farthest = most steps through own tiles; cut off counts as farthest | `farthestTile` (`distances` = Infinity) | same | ok |
| Ties for farthest (rules silent): first in A1..I9 reading order | `farthestTile` (`farthestTie`) | same | ok |
| Caps 12 Grain and 8 Gold, excess lost at round end | `step` §13 | `rules_final` "caps" | ok |
| Cut off tile pays nothing and turns neutral if still cut off at the end of the next round | `step` §10, §12 (`iso`) | `kingdom_v1` "cut-off tiles…" | ok |
| The Throne is no exception | `step` §12 | `rules_final` "cut off Throne" | ok |

## Actions

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Claim a tile next to your land | `legalClaim` | `kingdom_v1` claims | ok |
| Claim costs 1 Grain neutral, 2 owned by a king, 0 owned by the lord; paid even on failure | `normalize`, `step` §4 | `kingdom_lord` "fighting the lord is free…"; `rules_final` "costs paid on failed claims" | ok (P1.7) |
| Fortify: 1 Gold, +2 this round and next, on guard this round | `normalize`, `step` §5 | `kingdom` "fortify adds +2…" | ok |
| Support: free, +1 to attack or defence, only if you owned a touching tile at round start or he is your NAP partner | `step` §7 `supporters` | `rules_final` "support validity" | ok (P1.7) |
| Harvest: linked tiles pay twice | `step` §10 `mult` | `rules_final` "income table" | ok |
| Raid: a king whose land touched yours at round start; up to 2 Grain and 1 Gold | `canRaid`, `step` §9 | `kingdom` "raid takes 2 grain…" | ok |
| Raid on a king on guard: take nothing, give him 1 Grain if you have one | `step` §9 | `kingdom` "raid…unless they fortified" | ok |
| No raiding the same king two rounds running | `canRaid` | `rules_final` "raid twice" | ok |
| Wait does nothing | `normalize` | golden | ok |

## Contests

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Attack 2, +1 per valid supporter, +2 with a Mercenary token | `step` §7 | `kingdom_v1` "mercenaries 4 v 2 win" | ok |
| Defence 1, 2 for forests and villages, +2 fortified, +1 per valid supporter | `defenceTerrain`, `step` §7 | `kingdom_v1` "village 2 v 2…" | ok |
| Neutral tiles and the Throne have no terrain defence | `step` §7 (neutral 0), `terrainDefence.throne = 0` (tuned) | `rules_final` "Throne has no terrain defence" | ok |
| Tie for highest attack, lord included: nobody takes it | `step` §7 standoff | `kingdom_v1` "two claims are a standoff" | ok |
| Except on the Throne: the tied king nearest the initiative token takes it if his attack beats the defence | `step` §7 `initiativePick` | `rules_final` "initiative settles Throne ties" | gap → P1.4 |
| Token is public, passes clockwise Oak, Yew, Spruce, Rowan at the start of every round; the lord never holds it | `beginRound` `initiative`, `observe` | `rules_final` "initiative token" | gap → P1.4 |
| Highest claimant takes the tile if attack > defence | `step` §7 | `kingdom_v1` claims | ok |
| From round 17 and under Comet Omen, equal also takes it; the lord never wins on an equal number | `step` §7 `tiesToAttacker`, `lordTies` | `kingdom_lord` "…needs a strictly higher number"; `rules_final` "ties" | ok (P1.7) |
| Touching is judged by ownership at round start | `startOwner` in `supporters`, `canRaid` on prev | `rules_final` "support validity" | ok |
| A captured tile loses its fortification | `step` §8 | `rules_final` "capture clears fortify" | ok |

## Signals and pacts

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| One signal: stance, ping, gesture or pact offer | `step` §3 (stance, pact); pings and gestures are server-side display (P2) | `kingdom_v1` betrayal | ok |
| Answering an offer is free, not a signal | `actions[i].accept` | `rules_final` "pacts" | ok |
| Offer in one round, accepted only in the next, active from then | `step` §2 (`o.round === r - 1`) | `rules_final` "pacts" | ok |
| NAP lasts until era end (4 rounds in the first study); one at a time | `newPact`, `napExclusive` | `rules_final` "one NAP at a time" | gap → P1.5 (wave 1 had `napExclusive: false`) |
| Partners can support each other from anywhere | `supporters` (`inNap`) | `rules_final` "support validity" | ok |
| End of rounds 8 and 16: 1 Prestige per king whose pact lasted 4+ rounds unbroken, max 1 per era | `step` §15 | `rules_final` "pact dividend" | ok |
| Claiming a partner's tile, supporting a claim on it or raiding a partner is a betrayal; ends at once, public | `step` §8 `betray` | `kingdom_v1` betrayal | ok |
| Hostile stance toward a partner ends the pact at the end of the next round with no reward | `step` §3 (`exiting`) | `rules_final` "hostile exit" | ok |
| Fighting over the Throne or the lord's land never breaks a pact | `step` §8 | `kingdom_v1` "the Throne is above oaths"; `kingdom_lord` | ok |

## Troubles

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Personal card at rounds 3, 9, 15, 21 on a king chosen by lot (can repeat) | `randomScheduleV1` (`troubleMode: 'random'`) | `rules_final` "schedule" | ok |
| Kingdom card at rounds 6, 12, 18 | `drawKingdom` | same | ok |
| Every kingdom draw contains a catch-up card (simulator rule, not in the text) | `drawKingdom` `catchUpCards` | — | question D16 |
| Every card shown to everyone | `trouble` event (public) | `rules_final` "cards are public" | ok |
| Each card's effect | `beginRound` switch, `step` §8, §10 | `kingdom_lord`, `rules_final` "card effects" | ok |
| Flood closes the Bridges to every action this round and next | `legalClaim`, `canRaid` (claims, raids) | `rules_final` "flood" | gap → P1.7 (fortify and support on a flooded Bridge were allowed) |
| Comet only at 6 or 12; Nobles and Incursion only at 12 or 18; Coup only at 18 | `kingdomSlots` | `rules_final` "card slots" | ok (P1.6) |

## Prestige and winning

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Rounds 8, 16, 24: 1 per 2 tiles (castle included), +1 per village; round 24 counts double | `step` §15 | `rules_final` "era scoring" | ok |
| Throne at the end of a round scores 2 from round 9 | `step` §14 (`thronePrestigePerRound: 2`) | `rules_final` "Throne Prestige" | ok |
| Crowned after 3 consecutive round-ends on the Throne from round 17; crown count public | `step` §14, `observe.crownCount` | `kingdom_v1` "coronation…" | ok |
| Highest Prestige after round 24; ties: Throne rounds, tiles, Grain + Gold | `rank` | `kingdom_lord` chaos tests | ok |
| Up to 3 chaos rounds 25 to 27: all play, a kingdom card each round, only tied kings gain Prestige or can be crowned, no era scoring, the lord does not attack | `step` §16, `roundCards`, `lordActs`, `tiedOnly` | `kingdom_lord` "chaos rounds…"; `rules_final` "chaos" | ok (P1.8) |
| Still tied after 27: the lord wins; tied kings share places | `step` §16, `rankOrder`; `finalTie` flag (D3) | `rules_final` "final tie" | gap → P1.8 (flag) |

## Invasion

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Everyone sees the count of fights | `observe.peace` | `kingdom_lord` "invasion lands…" | ok |
| Fight = raid that took something, or capture of another king's tile (Throne included) | `step` §8, §9 `fights` | `kingdom_lord` "trigger counts only successful fights…" | ok |
| No fight by end of round 12: lands at start of 13, takes Throne and Royal Mines | `lordLanding` | `kingdom_lord` "invasion lands at round 13…" | ok |
| Invasion mode choice (D1: triggered, incursion at 12, both) | `invasionMode` | `rules_final` "invasion modes" | gap → P1.2 |
| Each round he names one tile by lot from king tiles touching his land, never a castle or flooded Bridge | `publicTarget` | `kingdom_lord` "his target is named…" | ok |
| If the Throne is neutral and touches his land, he names the Throne | `publicTarget` | `rules_final` "lord claims a neutral Throne" | gap → P1.2 |
| Attack 3, 4 from round 17, 5 from round 21 | `lordAttackNow` | `rules_final` "lord attack" | ok |
| His tiles defend at 2, the Throne at 3; terrain and fortify never help | `lordTileDefence` | `kingdom_lord` "wave 1 arithmetic…" | ok |
| His land never withers, pays nobody; no raid, support or scheme against him | `step` §10, §12; `normalize` | `kingdom_lord` | ok |
| Taking his tile: 2 Prestige, 1 per valid supporter, 4 for the Throne, once per tile | `step` §7 credit | `kingdom_lord` "…credit is paid once per tile" | ok |
| Fighting him never counts as a fight | `step` §8 | same | ok |
| Land income halved, rounded up, Grain and Gold separately, after Harvest; caps 6 and 4; bounties and cards not halved | `step` §10, §13 (`halfUp`) | `rules_final` "scarcity" | ok |
| Upkeep halved too, rounded down | `step` §11 (`lordUpkeepHalf`) | `rules_final` "upkeep halved" | gap → P1.3 |
| Rounds 13 to 24: one card from all 17, personal on a king by lot, no slot limits | `roundCards` (`lordChaos`) | `rules_final` "invasion cards" | ok |
| He loses his last tile: all of this ends from the next round | `step` §8, `lordScarcity(prev)` | `kingdom_lord` "invasion ends…" | ok |
| He wins holding the Throne at the end of round 24, or 15 tiles at the end of any round; a coronation that round beats him | `step` §14, §16 | `kingdom_lord` two tests | ok |

## Foreign Incursion

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Lands for 3 rounds on the first Bridge in match order that a king holds or touches, else the first Bridge | `incursionCard` (`incursionSeek`) | `kingdom_lord` "incursion variants…" | ok (P1.6) |
| Names and attacks one king tile touching his land at 3; never a castle, flooded Bridge or the Throne | `publicTarget` | `kingdom_lord` "Foreign Incursion card…" | ok |
| His tiles defend at 2; taking one pays 1 Prestige once | `lordTileDefence`, `step` §7 | same | ok |
| Leaves after his third round, or at once when his Bridge is retaken or he holds nothing; his other tiles turn neutral | `step` §8, `withdraw` | `kingdom_lord` two tests | ok (P1.6) |
| No shortage and no extra cards | `lordScarcity` (invasion only) | same | ok |
| An invasion landing while he is here: he stays and follows invasion rules | `lordLanding` (`incursionJoinsInvasion`) | `rules_final` "incursion joins invasion" | ok |
| During an invasion the card does nothing | `incursionCard` | `kingdom_lord` | ok |

## What you see

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Public: resources, Prestige, tiles, Throne rounds, oaths, reneged, exposed, stances, pings, gestures, chat, owners, fortifications, cut off tiles, bounties, pacts, crown count, fights, lord's target, last round's results | `observe` → observation builder | `rules_final` "observation" | gap → P1.9 |
| Private: offers to you, your invalid moves, a waylay against you | `observe` filters | `rules_final` "invalid moves and waylays are private" | ok (P1.6) |
| Initiative holder in the observation | `observe` | `rules_final` "initiative token" | gap → P1.4 |

## First study (`final-wave1`)

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| No Court, Scheme, truce or deal | `courtEnabled`, `schemesEnabled`, `pactTypes` | `kingdom_v1` "wave 1 has no Court or Scheme…" | ok |
| No Gold: Fortify 1 Grain, raid up to 3 Grain, every Gold amount on a tile or card ignored | `wave1NoGold` | `rules_final` "no Gold" | gap → P1.5 |
| First study after Gate 1 (D23): Gold stays, Fortify costs 1 Grain | `fortifyInGrain` | `rules_final` "D23" | done |
| Lord names a king-held Throne touching his land; his Throne defends at 2 (D22) | `lordSeeksThrone`, `lordThroneDefence` | `rules_final` "D22" | done |
| NAP lasts 4 rounds, one at a time | `napLength: 4`, `napExclusive: true` | `rules_final` "one NAP at a time" | gap → P1.5 |
| Joint claim: tile, claimant, supporter; +1 if both play their parts; a king who does not is reneged | `step` §7, §8 (`JOINT_CLAIM`) | `rules_final` "joint claim" | gap → P1.5 (wave 1 had dropped it) |
| A neutral village is claimed like any other tile | `villageNeutralClaimable` | `kingdom_v1` wave 1 test | ok |
| Chat is public | server (P2.9) | P2.9 | not engine |

## Later waves (config `final`)

| Rule | Code | Test | Status |
| --- | --- | --- | --- |
| Court: sealed bid 3 to 8 Gold for an adjacent neutral village; single top bid wins and pays; tie wins nothing; losers pay nothing | `normalize`, `step` §7 courts | `rules_final` "court" | ok |
| Scheme: sabotage 2 Gold, incite 3 Gold, waylay 3 Gold, effects and exposure | `normalize`, `step` §6, §15 | `kingdom_v1` "…sabotage strips it" | ok |
| A scheme against a partner is a betrayal | `resolveScheme`, §15 chronicle | `rules_final` "scheme betrayal" | ok |
| Truce 3 rounds | `newPact` | `rules_final` "pacts" | ok |
| Deals: Grain, Gold and one tile each way, not enforced, no tile moves in rounds 23 and 24 | not built (later wave) | — | later wave, logged D17 |
