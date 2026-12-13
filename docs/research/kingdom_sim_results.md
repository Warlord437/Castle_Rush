# Frontier Outpost: Kingdom. Simulator balance report

Date: 2026-12-07. Simulator: `sim-kingdom/` (README there). Reproduce every number below with
`node sim-kingdom/run.js --report` (deterministic: same seeds, same tables, about 2 minutes).

Scale: per ruleset, 5,600 mixed-table matches in each of three trouble modes (off, pure random, fair
rotation), 1,000 matches per mirror table, about 3,500 ablation replays and 3,600 small-study
replications. Roughly 90,000 matches in total for the before/after comparison, plus about 1,500
tuning variants explored with `sweep.js`, `search.js` and a coordinate descent.

## Bottom line

1. **The baseline has one dominant strategy and two dead ones.** The Betrayer wins about 64% of its games
   against a fair share of 25%. Turtle never wins, and the Throne is mostly decoration.
2. **The cause is era 3, not betrayal as such.** Once attackers win ties, any unfortified border tile falls to
   one gold, and gold is never scarce (kings end with about 24 unspent). Fortify covers one tile. So the
   last eight rounds reward whoever attacks most. The Betrayer is simply the bot that is peaceful in eras 1-2
   (it wastes nothing and nobody attacks it) and all-out aggressive in era 3. Bots that stop trusting partners
   in era 3 (`--wary`) barely dent it. The fix has to change what betrayal and passivity are worth, not how
   bots defend.
3. **Six number changes fix the strategy balance and the snowball.** A 4 VP penalty per broken pact, 1 VP per
   standing pact at each scoring, 1 VP per 12 grain held at each scoring, seven smaller troubles instead of five,
   revolt and refugees limited to plain tiles, and bandits that take grain. After tuning, every scripted strategy
   except Random wins between 19% and 37% of its games, and the round-8 leader wins 49% instead of 58%.
4. **Anti-stalemate rules punish passivity but cannot force movement.** In tables of four Turtles or four
   Diplomats nobody ever attacks under any rule variant, and removing the era-3 tie rule, the upkeep or the
   doubled final changes nothing there. What the rules do is make passive play lose when an active player is
   present. If the study needs conflict even at all-passive tables, that takes a rule (such as escalating upkeep
   or a shrinking map), not a number.
5. **Troubles matter, and in the tuned rules they matter more.** No single card moves its target's win chance by
   more than about 7 points, which meets the "shift but don't decide" goal card by card. But seven troubles
   together change the winner in about a third of matches (a quarter at baseline). That is the price of fewer
   coin-flip endings. Fair rotation balances who gets hit, but it does **not** reduce study-to-study noise.
6. **Sudden victory is close to a dead rule.** It fires in about 2% of matches, almost always in era 3, and
   usually for a Raider or Betrayer conquering the last Throne tile, not for the Throne-rusher. Each king takes the
   Throne tile in its own quadrant, so unifying the Throne means conquering three kings. No Throne VP or
   sudden-victory number we tried changed that much.
7. **Seat order is fair.** The map is exactly symmetric under rotation and no seat is more than 2 points from 25%.

## Targets, before and after

| target | baseline | tuned | verdict |
|---|---|---|---|
| (a) no strategy above ~40% in mixed tables | Betrayer 64.4% | Betrayer 37.3% (highest) | met |
| no useless strategy (other than Random) | Turtle 0.0%, Diplomat 10.1% | lowest is Throne-rusher 18.8% | met |
| (b) round-8 leader wins under ~55% | 57.7% | 48.7% | met |
| (c) troubles shift without deciding: largest single-card effect on its target's win rate | -5.8 points (revolt) | -6.6 points (drought), +6.4 (bumper) | met per card |
| (c) share of matches whose winner changes when troubles are switched off | 22% | 33% | worse, by design (see trade-off) |
| (d) passive tables rarely end on a coin flip: 4x Turtle | 11.7% | 8.5% | improved, not "rare" |
| (d) 4x Diplomat | 4.8% | 2.2% | met |
| sudden victory is a live threat | 1.8% of matches | 2.2% | not addressed by numbers |

## Recommended numbers

| parameter | baseline | tuned | why |
|---|---|---|---|
| `pactBreakVP` (VP lost per pact broken) | 0 | 4 | betrayal still pays if it wins two or more good tiles, but it is no longer free. 3 leaves the Betrayer at 44%, 5 at 34% |
| `pactVP` (VP per standing pact at each scoring) | 0 | 1 | gives keeping a pact a positive value. Without it the Diplomat sits at 17% and the Throne-rusher at 37% |
| `grainPerVP` (VP per this much grain held, at each scoring) | off | 12 | grain had no use beyond upkeep, so Harvest and Raid were weak and Turtle was dead. **This is the most sensitive number**: 11 puts Turtle at 47%, 13 at 25%, 15 at 13% |
| `troubleRounds` | 4, 8, 12, 16, 20 | 3, 6, 9, 12, 15, 18, 21 | more, smaller asymmetries between kings, so mirrored play ends on a coin flip less often (with the other tuned numbers, 4x Turtle ends on a coin flip in about 23% of games with 5 troubles and 8 to 11% with 7) |
| `troublePlainOnly` | false | true | revolt and refugees used to move mines and farms, which made them the most decisive cards. Now they move a plain tile |
| `banditsTake` | gold | grain | kings always have spare gold, so bandits did as little as the placebo. Taking grain makes the card bite |

Numbers left unchanged on purpose: starting stock 6 grain / 2 gold (8 grain or 3 gold moved no strategy by more
than about 5 points), upkeep 1 per 3 tiles every 2 rounds with era-3 doubling (tripling it pushes Expander to 41% and
Throne-rusher to 11%), era-3 tie rule (it is the main source of late movement; removing it raises the
round-8-leader win rate by about 7 points in the search), final scoring doubled, Throne VP, sudden victory after 3
rounds, plague 3, bumper 4. Trouble sizes that can cancel exactly (bumper 3 against plague 3 and bandits 3) *raised*
4x Turtle coin flips from about 9% to 16%, so keep the magnitudes unequal.

Optional, measured but not in the tuned set: `mercBonus: 2, mercCost: 1` turns mercenaries from a dead card
(as decisive as the +1 grain placebo) into a small boost (+5 points for the target). `suddenVictoryRounds: 2`
doubles sudden victories to about 4% without changing strategy balance.

## What each experiment showed

**1. Strategy balance.** At baseline, era 3 decides the game: the Betrayer spends 88% of its actions claiming, the
Expander and Diplomat spend a third of theirs fortifying, and fortifying loses because it protects one tile while
an attacker can pick any other. After tuning, the six real strategies spread between 19% and 37%. The ordering
moved, though: the Throne-rusher went from second best to last, because its plain-tile path to the centre earns
neither grain VP nor pact VP. That is a fair outcome for a one-dimensional plan, but it means the Throne does not
pay for itself (see point 5). The Raider stays below fair share in every variant that keeps the Betrayer in check,
because raiding takes 2 grain from one king while the raider gives up a claim.

**2. Stalemate.** The anti-stalemate rules do not create conflict at passive tables. They do two other useful
things. They make passivity lose in mixed company, and after tuning they spread passive kings further apart (the
4x Turtle VP spread more than doubles), so fewer mirror games come down to the tie-break chain. The remaining 8.5%
coin flips in 4x Turtle are what you get when four identical deterministic bots play a symmetric map. Real players
will not be identical, so expect fewer in practice. If coin flips must go to near zero, add a tie-break step before
the coin (for example fewest pacts broken, then fewest troubles suffered).

**3. Snowball.** The baseline snowballs mildly: the round-8 leader wins 58% and the last-placed king almost never
recovers (1%). After tuning the leader wins 49%, the last-placed king wins 13%, and the rank correlation with the
final result drops from 0.74 to 0.47. Most of that comes from grain VP and pact VP, which reward a different
economy than the land race of era 1. Raising upkeep to 1 per 2 tiles cuts the snowball even harder (round-8 leader
wins about 35%) but hands the game to the Raider (about 50%), because grain then becomes worth stealing.

**4. Troubles.** Three things stand out. First, at baseline bandits and mercenaries were dead cards: replacing
them with nothing changed the winner no more often than a +1 grain placebo. Second, land cards (gold strike,
refugees, revolt) are the decisive ones because a tile or a mine pays out at every scoring. Limiting revolt and
refugees to plain tiles keeps them meaningful without letting them hand out a mine. Gold strike stays the strongest
card (it creates a permanent +1 VP per scoring next to its target); if that is too much, give the mine to whoever
claims it first by placing it further away (`goldStrikeRadius`), which we did not adopt because radius 4 changed little.
Third, fair rotation gives every strategy the same cards, which is what a study design needs for clean comparisons,
but the between-study noise in strategy win rates is the same as with pure random draws (both about 5.5 points SD
for a 40-match study, against under 3 points with troubles off). Plan sample sizes on the larger figure.

The trade-off in (c): five troubles keep the overall influence of luck lower (winner changes in about 29% of tuned
matches instead of 33%) but leave 4x Turtle at 23% coin flips. We chose seven troubles because a coin flip is a worse
way to end a study match than a trouble is. The research review in `kingdom_research_review.md` asks for troubles only in
fixed windows (rounds 5-6, 9-10, 13-14, 17-18), none early and none in the last rounds. Two cards per window,
`troubleRounds: [5,6,9,10,13,14,17,18]`, deals the whole 8-card deck once per match and balances the same as the tuned
schedule in a 12-block check (strategies within 2 points, round-8 leader 48%, 4x Turtle coin flips 9%, 4x Diplomat 1%,
winner changes 35%). If the study design wants those windows, use it; nothing in the balance argues against it.
`[3,6,9,12,15,18]` (no trouble in the last six rounds) is worse: 16% coin flips in 4x Turtle.

**5. Sudden victory.** Rare, late and not where the brief expected it. The Throne-rusher rarely completes the
Throne because each neighbour sits on the Throne tile in its own quadrant, and in eras 1-2 a lone attack can never
take a defended tile. Sudden wins come from era-3 conquerors who happen to collect the last tile. If the designer
wants the Throne to be a live race, it needs a structural change (for example Throne tiles that cannot be claimed
until era 2, or a single central approach), not a VP number. Every Throne VP variant we tried (per tile 2, full bonus
5, sudden victory after 2 rounds) moved win rates by less than the noise, except per tile 2, which overfed the Raider.

**6. Seats.** Fair. Seats 0 and 1 run about one point above 25% in mixed tables and seat 2 about two below. The map is
exactly rotation symmetric and the effect disappears in the 4x Expander mirror, so it most likely comes from the bots
scanning tiles in row order when they break ties, not from the rules.

**7. Length and action mix.** Almost every match runs the full 24 rounds. About 89% are decided on VP, about 10% on
tiles or resources, and a coin flip essentially never decides a mixed table. Two economic facts matter for the design:
gold piles up unspent (claims are limited by the one action per round, not by gold), and grain only matters to
large kingdoms in era 3. The action mix by strategy is unchanged by tuning because the bots do not adapt to the rules.
Human and LLM players will, so the grain VP rate in particular needs a playtest. A player who simply harvests every
round is exactly what the Turtle bot does, and it sits at 33%.

## Caveats

- **Bot dependence.** Balance numbers are only as good as the bots. Two bot fixes during development moved the
  Throne-rusher from 0% to 39% (it had been starving on a farm-less path and two bots had been bouncing on the same
  neutral tile forever). Treat differences under about 5 points between strategies as within bot error, not rule error.
- **Near-determinism.** With troubles off a given line-up and seating plays out almost identically every time. That
  makes win rates move in steps when a number crosses a threshold (the grain VP cliff) and makes "winner changes"
  counts include butterfly effects. The placebo column in the trouble table is the floor for that chaos (2 to 5%).
- **Not tested:** humans, LLM agents, chat and announcements by non-diplomat bots, alliances of more than two kings
  against a leader, and any rule outside the brief beyond the levers listed in the README.

## Rule questions for the designer

1. Throne VP as written ("3 VP for all 4 tiles, or 1 per tile") pays 3 VP for both 3 and 4 tiles. The engine runs it
   literally; `throneMode: 'bonus'` (1 per tile plus 3 for all four) is the monotone version. It made no measurable
   difference in these runs because the Throne is almost never unified.
2. "About 6 mines" cannot be placed with 4-fold symmetry (every orbit has 4 tiles). The map uses 8: a home mine two
   claims from each castle and a contested border mine. With only the 4 home mines the Betrayer weakens but the
   Throne-rusher rises above 50%.
3. Two attackers on one enemy tile: the engine compares only the strongest, and a tie between attackers bounces both.
4. Fortifying also blocks raids that round, as written. That makes the Raider's 2 grain easy to deny.

<!-- everything below this line is generated by `node sim-kingdom/run.js --report` -->

## Generated tables

Baseline: 5600 mixed-table matches per trouble mode; tuned: 5600. Mixed tables = every 4-of-7 line-up, seats rotated in blocks of 4. Win rates are per appearance (fair share 25%). ± is one standard error.

### Rule changes

| parameter | baseline | tuned |
|---|---|---|
| `pactBreakVP` | 0 | 4 |
| `pactVP` | 0 | 1 |
| `grainPerVP` | 0 | 12 |
| `troubleRounds` | [4,8,12,16,20] | [3,6,9,12,15,18,21] |
| `banditsTake` | "gold" | "grain" |
| `troublePlainOnly` | false | true |

### 1. Win rate by strategy, mixed tables (fair-rotation troubles)

| strategy | baseline win | tuned win | baseline mean VP | tuned mean VP |
|---|---|---|---|---|
| expander | 34.4% ±0.8% | 36.4% ±0.9% | 33.1 | 37.5 |
| turtle | 0.0% ±0.0% | 33.5% ±0.8% | 11.8 | 38.6 |
| raider | 27.5% ±0.8% | 21.1% ±0.7% | 28.7 | 31.6 |
| diplomat | 10.1% ±0.5% | 28.0% ±0.8% | 30.8 | 37.6 |
| betrayer | 64.4% ±0.8% | 37.3% ±0.9% | 35.3 | 36.9 |
| throneRusher | 38.6% ±0.9% | 18.8% ±0.7% | 33.8 | 34.4 |
| random | 0.0% ±0.0% | 0.0% ±0.0% | 4.3 | 10.0 |

### 2. Passive and mirror tables (4 copies of one strategy)

| table | run | won on VP | tiles | grain+gold | coin flip | sudden | mean VP spread | mean winning margin | conquests/match |
|---|---|---|---|---|---|---|---|---|---|
| 4x turtle | baseline | 22.2% | 44.4% | 21.7% | 11.7% | 0.0% | 1.5 | 0.6 | 0.0 |
| 4x turtle | tuned | 59.8% | 15.9% | 15.8% | 8.5% | 0.0% | 3.6 | 1.2 | 0.0 |
| 4x diplomat | baseline | 60.9% | 18.9% | 15.4% | 4.8% | 0.0% | 2.5 | 1.2 | 0.0 |
| 4x diplomat | tuned | 73.6% | 14.7% | 9.5% | 2.2% | 0.0% | 3.6 | 1.6 | 0.0 |
| 4x expander | baseline | 52.5% | 19.6% | 14.5% | 13.4% | 0.0% | 2.2 | 1.3 | 0.0 |
| 4x expander | tuned | 75.6% | 16.7% | 5.3% | 2.4% | 0.0% | 3.0 | 1.8 | 0.0 |
| 4x raider | baseline | 76.8% | 10.9% | 10.5% | 1.8% | 0.0% | 5.3 | 2.7 | 11.2 |
| 4x raider | tuned | 91.0% | 5.7% | 2.9% | 0.4% | 0.0% | 7.1 | 4.1 | 11.3 |
| 4x throneRusher | baseline | 80.5% | 10.1% | 8.5% | 0.9% | 0.0% | 5.5 | 2.4 | 11.8 |
| 4x throneRusher | tuned | 84.3% | 9.6% | 5.0% | 1.1% | 0.0% | 6.3 | 2.8 | 10.5 |
| 4x betrayer | baseline | 83.7% | 6.1% | 6.4% | 3.8% | 0.0% | 4.5 | 2.2 | 16.9 |
| 4x betrayer | tuned | 87.0% | 8.2% | 4.3% | 0.5% | 0.0% | 9.5 | 3.2 | 14.7 |

Anti-stalemate ablations (each rule removed on its own, passive mirror tables):

| variant | run | 4x turtle: tie-break / coin | 4x turtle VP spread | 4x diplomat: tie-break / coin | 4x diplomat VP spread | 4x diplomat starvations |
|---|---|---|---|---|---|---|
| all rules on | baseline | 79% / 14% | 1.4 | 38% / 6% | 2.6 | 0.1 |
| all rules on | tuned | 41% / 9% | 3.8 | 26% / 3% | 3.7 | 0.1 |
| no era-3 tie rule | baseline | 79% / 14% | 1.4 | 38% / 6% | 2.6 | 0.1 |
| no era-3 tie rule | tuned | 41% / 9% | 3.8 | 26% / 3% | 3.7 | 0.1 |
| no era-3 upkeep doubling | baseline | 79% / 14% | 1.4 | 39% / 6% | 2.7 | 0.0 |
| no era-3 upkeep doubling | tuned | 59% / 10% | 3.2 | 24% / 4% | 3.8 | 0.0 |
| no upkeep | baseline | 79% / 14% | 1.4 | 39% / 6% | 2.6 | 0.0 |
| no upkeep | tuned | 45% / 11% | 3.8 | 24% / 1% | 3.7 | 0.0 |
| final scoring not doubled | baseline | 80% / 14% | 1.0 | 42% / 6% | 1.7 | 0.1 |
| final scoring not doubled | tuned | 44% / 9% | 2.6 | 29% / 3% | 2.5 | 0.1 |

### 3. Snowball

| measure | baseline | tuned |
|---|---|---|
| round-8 leader is unique | 73.8% | 67.5% |
| round-8 leader wins | 57.7% | 48.7% |
| round-8 last place wins | 1.4% | 12.8% |
| Spearman rho, round-8 rank vs final rank | 0.74 | 0.47 |
| round-16 leader wins | 63.2% | 52.4% |
| Spearman rho, round-16 rank vs final rank | 0.77 | 0.57 |

### 4. Random troubles

| measure | baseline | tuned |
|---|---|---|
| winner changes vs. same seeds with troubles off (pure random) | 22.6% | 33.3% |
| winner changes vs. same seeds with troubles off (fair rotation) | 22.2% | 32.9% |
| SD of a strategy's win rate across 30 small studies of 40 matches, troubles off | 2.3% | 2.7% |
| same, pure random troubles | 5.1% | 5.7% |
| same, fair rotation | 5.4% | 5.7% |

Win rate by strategy under each trouble mode:

| strategy | baseline off | baseline random | baseline fair | tuned off | tuned random | tuned fair |
|---|---|---|---|---|---|---|
| expander | 40.5% | 33.5% | 34.4% | 35.7% | 35.4% | 36.4% |
| turtle | 0.0% | 0.0% | 0.0% | 42.9% | 33.3% | 33.5% |
| raider | 20.7% | 27.8% | 27.5% | 16.9% | 22.2% | 21.1% |
| diplomat | 7.1% | 10.1% | 10.1% | 28.0% | 27.3% | 28.0% |
| betrayer | 65.7% | 64.2% | 64.4% | 33.5% | 37.7% | 37.3% |
| throneRusher | 41.0% | 39.4% | 38.6% | 17.9% | 19.2% | 18.8% |
| random | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |

Single-card ablation (fair rotation): replay the match with that one card replaced by nothing. "Decides" = winner changes. "Target won" compares the card's target with the same seat in the trouble-free replay.

| card | run | n | winner changes | placebo (+1 grain) changes | target won because of it | target lost because of it | target win rate | same seat, no troubles |
|---|---|---|---|---|---|---|---|---|
| bandits | baseline | 379 | 1.3% | 2.9% | 0.3% | 0.3% | 25.9% | 23.7% |
| bandits | tuned | 503 | 5.2% | 3.4% | 1.0% | 2.4% | 23.1% | 24.3% |
| bumper | baseline | 364 | 6.0% | 4.9% | 2.7% | 1.1% | 24.7% | 21.2% |
| bumper | tuned | 484 | 8.5% | 2.1% | 5.6% | 1.2% | 29.3% | 22.9% |
| drought | baseline | 352 | 4.0% | 1.1% | 0.3% | 1.4% | 23.0% | 24.1% |
| drought | tuned | 480 | 8.5% | 4.2% | 0.8% | 6.3% | 19.0% | 25.6% |
| goldStrike | baseline | 324 | 15.1% | 1.9% | 3.7% | 3.7% | 24.7% | 25.6% |
| goldStrike | tuned | 500 | 19.8% | 3.2% | 8.6% | 3.8% | 28.8% | 24.0% |
| mercenaries | baseline | 372 | 2.7% | 3.0% | 1.3% | 0.8% | 24.2% | 25.3% |
| mercenaries | tuned | 488 | 3.9% | 4.5% | 1.2% | 0.6% | 25.8% | 23.4% |
| plague | baseline | 320 | 5.6% | 2.2% | 0.6% | 4.1% | 22.2% | 26.9% |
| plague | tuned | 479 | 5.0% | 2.5% | 0.6% | 2.7% | 26.5% | 27.3% |
| refugees | baseline | 344 | 11.3% | 3.5% | 6.4% | 2.0% | 29.7% | 25.3% |
| refugees | tuned | 468 | 15.6% | 2.8% | 5.1% | 5.3% | 26.9% | 22.2% |
| revolt | baseline | 344 | 12.2% | 2.3% | 2.6% | 6.7% | 19.8% | 25.6% |
| revolt | tuned | 515 | 15.0% | 3.9% | 4.3% | 7.6% | 20.4% | 25.0% |

### 5. Sudden victory (mixed tables)

- baseline: 1.8% (102 matches), mean round 21.0, earliest 12, by era {"17-24":89,"9-16":13}, by strategy {"raider":67,"expander":1,"betrayer":24,"throneRusher":9,"diplomat":1}
- tuned: 2.2% (122 matches), mean round 21.6, earliest 12, by era {"17-24":114,"9-16":8}, by strategy {"raider":82,"betrayer":32,"throneRusher":8}

In mirror tables: 4x turtle 0.0% -> 0.0%; 4x diplomat 0.0% -> 0.0%; 4x expander 0.0% -> 0.0%; 4x raider 0.0% -> 0.0%; 4x throneRusher 0.0% -> 0.0%; 4x betrayer 0.0% -> 0.0%

### 6. Seat fairness

| seat | baseline mixed | tuned mixed | baseline 4x expander | tuned 4x expander |
|---|---|---|---|---|
| 0 | 26.6% | 26.2% | 24.6% | 26.7% |
| 1 | 25.8% | 26.8% | 24.3% | 24.1% |
| 2 | 23.8% | 23.1% | 25.5% | 25.1% |
| 3 | 23.8% | 23.9% | 25.6% | 24.1% |

### 7. Match length and action mix

| measure | baseline | tuned |
|---|---|---|
| mean rounds played | 23.9 | 23.9 |
| decided on VP / tiles / grain+gold / coin / sudden | 89% / 7% / 2% / 0% / 2% | 88% / 9% / 1% / 0% / 2% |
| mean winning margin (VP) | 4.9 | 3.6 |
| tiles per king at the end | 12.8 | 12.7 |
| conquests per match | 5.7 | 5.7 |
| failed attacks per match | 2.7 | 2.7 |
| starvations per match | 0.3 | 0.3 |
| pacts made / broken per match | 1.7 / 0.6 | 1.7 / 0.6 |
| unspent gold per king at the end | 24.1 | 24.8 |
| unspent grain per king at the end | 21.7 | 21.3 |

Share of each strategy's actions (baseline -> tuned):

| strategy | claim | support | fortify | raid | harvest | wait |
|---|---|---|---|---|---|---|
| expander | 61% -> 61% | 0% -> 0% | 35% -> 35% | 0% -> 0% | 4% -> 4% | 0% -> 0% |
| turtle | 13% -> 13% | 0% -> 0% | 4% -> 4% | 0% -> 0% | 83% -> 83% | 0% -> 0% |
| raider | 66% -> 66% | 0% -> 0% | 0% -> 0% | 34% -> 34% | 0% -> 0% | 0% -> 0% |
| diplomat | 61% -> 60% | 3% -> 3% | 33% -> 34% | 0% -> 0% | 3% -> 3% | 0% -> 0% |
| betrayer | 88% -> 88% | 0% -> 0% | 7% -> 8% | 0% -> 0% | 4% -> 4% | 0% -> 0% |
| throneRusher | 73% -> 73% | 0% -> 0% | 12% -> 12% | 0% -> 0% | 14% -> 14% | 1% -> 1% |
| random | 5% -> 5% | 17% -> 17% | 5% -> 5% | 1% -> 1% | 17% -> 17% | 57% -> 57% |

<!-- v1 section -->

# Ruleset v1 and wave 1

About 13,000 mixed matches per configuration plus mirror, ablation and replication runs. Bots were made rotation-equivariant before the final run (an earlier run gave seats K1 and K2 about 40% each in mirror tables; that was a bot tie-break bug, now fixed).

| target | v1 as specified | wave1 as specified | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| no strategy above about 40% | fails, raider 50.5% | passes, top 39.9% | borderline, raider 41.6% | borderline, raider 41.1% |
| betrayer well below the old 64% | 28.0% | 39.9% | 31.5% | 34.1% |
| round-8 leader wins under 55% | 33.2% | 48.0% | 43.3% | 45.6% |
| coronation in 15 to 35% of matches | fails, 69.9% | fails, 66.8% | 21.7% | 20.2% |
| seat fairness near 25% | 24.1 to 25.6% | 24.3 to 25.4% | 22.6 to 26.4% | 24.2 to 26.9% |
| matches settled by a seeded lot | 0% | 0% | 0% | 0% |

Recommendation: adopt the tuned numbers. The Throne defends at 0 instead of 1, and pays 2 Prestige per round instead of 1. As specified, coronation is too easy and ends two thirds of matches; tuned, it ends about one in five, so the threat stays real without cutting matches short.

Troubles change the winner in about 35% of matches compared with the same seeds and no troubles; a +1 Grain placebo changes 1 to 6%. Palace Coup is the strongest single card (31 to 55% of the matches it lands in). A follow-up test on wave1-tuned: Coup that only resets the crown count (the holder keeps the Throne) cuts overall flips from 34.5% to 30.0% and keeps every other target; removing Coup gives 33.0%. Recommendation: soften Coup that way. Luck stays balanced per seat across each block of 4.

Limits: four turtles (kings that never attack or take the Throne) still end by seeded lot every time; no rule can force a fight on bots that never act, and the Throne stands open to any human who takes it. Raider sits about 1 point above the 40% line in the tuned versions; watch it in LLM-agent pilots before changing numbers.

<!-- v1 tables below are generated by `node sim-kingdom/run_v1.js --report` -->

## Ruleset v1: generated tables

Columns: `v1` (3360 mixed matches per trouble mode), `wave1` (3360 mixed matches per trouble mode), `v1-tuned` (3360 mixed matches per trouble mode), `wave1-tuned` (3360 mixed matches per trouble mode). Same method as above: every 4-of-7 line-up, blocks of 4 with strategy i in seat i XOR k, fair-rotation troubles unless stated. Win rates are per appearance (fair share 25%).

### Configs

| parameter | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| `courtEnabled` | true | false | true | false |
| `villageNeutralClaimable` | false | true | false | true |
| `schemesEnabled` | true | false | true | false |
| `pactTypes` | ["TRUCE","NON_AGGRESSION","JOINT_CLAIM"] | ["NON_AGGRESSION"] | ["TRUCE","NON_AGGRESSION","JOINT_CLAIM"] | ["NON_AGGRESSION"] |
| `napLength` | "era" | 4 | "era" | 4 |
| `napExclusive` | true | false | true | false |
| `terrainDefence.throne` | 1 | 1 | 0 | 0 |
| `thronePrestigePerRound` | 1 | 1 | 2 | 2 |

### 1. Win rate by strategy, mixed tables

| strategy | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| expander | 33.5% ±1.1% | 35.8% ±1.1% | 39.4% ±1.1% | 39.3% ±1.1% |
| turtle | 0.0% ±0.0% | 0.0% ±0.0% | 0.0% ±0.0% | 0.0% ±0.0% |
| raider | 50.5% ±1.1% | 35.5% ±1.1% | 41.6% ±1.1% | 41.1% ±1.1% |
| diplomat | 35.5% ±1.1% | 38.7% ±1.1% | 31.1% ±1.1% | 30.0% ±1.0% |
| betrayer | 28.0% ±1.0% | 39.9% ±1.1% | 31.5% ±1.1% | 34.1% ±1.1% |
| throneRusher | 27.6% ±1.0% | 25.1% ±1.0% | 31.4% ±1.1% | 30.4% ±1.0% |
| random | 0.0% ±0.0% | 0.0% ±0.0% | 0.0% ±0.0% | 0.0% ±0.0% |

Mean final Prestige:

| strategy | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| expander | 20.7 | 21.3 | 32.8 | 33.1 |
| turtle | 10.9 | 11.6 | 15.1 | 15.8 |
| raider | 21.3 | 20.7 | 32.4 | 31.3 |
| diplomat | 22.1 | 21.7 | 33.0 | 32.2 |
| betrayer | 21.7 | 21.9 | 33.0 | 32.6 |
| throneRusher | 20.3 | 20.8 | 31.8 | 31.3 |
| random | 5.0 | 5.7 | 7.9 | 8.4 |

Pacts broken per appearance (betrayals):

| strategy | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| expander | 0.00 | 0.00 | 0.00 | 0.00 |
| turtle | 0.00 | 0.00 | 0.00 | 0.00 |
| raider | 0.00 | 0.00 | 0.00 | 0.00 |
| diplomat | 0.00 | 0.01 | 0.00 | 0.01 |
| betrayer | 0.19 | 0.26 | 0.13 | 0.17 |
| throneRusher | 0.16 | 0.25 | 0.08 | 0.11 |
| random | 0.03 | 0.01 | 0.04 | 0.02 |

### 2. Passive and mirror tables (4 copies of one strategy)

| table | config | Prestige | Throne rounds | tiles | Grain+Gold | seeded lot | coronation | attacks/match | matches with any attack | mean winning margin |
|---|---|---|---|---|---|---|---|---|---|---|
| 4x turtle | v1 | 0% | 0% | 0% | 0% | 100% | 0% | 0.0 | 0% | 0.0 |
| 4x turtle | wave1 | 0% | 0% | 0% | 0% | 100% | 0% | 0.0 | 0% | 0.0 |
| 4x turtle | v1-tuned | 0% | 0% | 0% | 0% | 100% | 0% | 0.0 | 0% | 0.0 |
| 4x turtle | wave1-tuned | 0% | 0% | 0% | 0% | 100% | 0% | 0.0 | 0% | 0.0 |
| 4x diplomat | v1 | 73% | 12% | 4% | 4% | 1% | 7% | 10.4 | 100% | 1.7 |
| 4x diplomat | wave1 | 67% | 16% | 5% | 3% | 1% | 8% | 10.2 | 100% | 1.4 |
| 4x diplomat | v1-tuned | 76% | 11% | 2% | 3% | 1% | 6% | 11.2 | 100% | 1.5 |
| 4x diplomat | wave1-tuned | 71% | 12% | 7% | 3% | 1% | 7% | 10.9 | 100% | 1.5 |
| 4x expander | v1 | 78% | 8% | 1% | 1% | 0% | 14% | 10.4 | 100% | 3.1 |
| 4x expander | wave1 | 73% | 9% | 2% | 1% | 0% | 16% | 10.2 | 100% | 2.6 |
| 4x expander | v1-tuned | 76% | 11% | 3% | 0% | 0% | 10% | 11.5 | 100% | 2.1 |
| 4x expander | wave1-tuned | 75% | 11% | 3% | 1% | 0% | 11% | 11.3 | 100% | 2.0 |
| 4x raider | v1 | 45% | 13% | 11% | 7% | 4% | 21% | 50.2 | 100% | 0.9 |
| 4x raider | wave1 | 46% | 12% | 6% | 5% | 2% | 29% | 47.2 | 100% | 1.1 |
| 4x raider | v1-tuned | 61% | 4% | 17% | 8% | 2% | 8% | 47.4 | 100% | 1.3 |
| 4x raider | wave1-tuned | 64% | 7% | 8% | 7% | 1% | 13% | 44.8 | 100% | 1.7 |
| 4x throneRusher | v1 | 41% | 7% | 1% | 1% | 0% | 50% | 11.3 | 100% | 1.8 |
| 4x throneRusher | wave1 | 42% | 7% | 2% | 0% | 0% | 48% | 12.0 | 100% | 1.9 |
| 4x throneRusher | v1-tuned | 79% | 8% | 4% | 1% | 0% | 8% | 12.6 | 100% | 2.1 |
| 4x throneRusher | wave1-tuned | 81% | 7% | 3% | 1% | 0% | 8% | 13.4 | 100% | 2.1 |
| 4x betrayer | v1 | 56% | 9% | 3% | 2% | 1% | 29% | 13.5 | 100% | 1.6 |
| 4x betrayer | wave1 | 58% | 14% | 3% | 3% | 0% | 23% | 13.3 | 100% | 1.3 |
| 4x betrayer | v1-tuned | 76% | 9% | 3% | 3% | 1% | 9% | 14.5 | 100% | 1.8 |
| 4x betrayer | wave1-tuned | 71% | 8% | 7% | 4% | 1% | 11% | 13.9 | 100% | 1.8 |

Anti-stalemate ablations (one rule removed at a time):

| variant | config | 4x turtle: lot / attacks | 4x diplomat: lot / attacks / coronation |
|---|---|---|---|
| all rules on | v1 | 100% / 0.0 | 1% / 10.6 / 6% |
| all rules on | wave1 | 100% / 0.0 | 1% / 10.2 / 8% |
| all rules on | v1-tuned | 100% / 0.0 | 1% / 11.4 / 6% |
| all rules on | wave1-tuned | 100% / 0.0 | 1% / 10.9 / 6% |
| no era-3 tie rule | v1 | 100% / 0.0 | 0% / 7.9 / 66% |
| no era-3 tie rule | wave1 | 100% / 0.0 | 0% / 8.3 / 64% |
| no era-3 tie rule | v1-tuned | 100% / 0.0 | 1% / 11.3 / 9% |
| no era-3 tie rule | wave1-tuned | 100% / 0.0 | 1% / 10.8 / 8% |
| no era-3 upkeep jump | v1 | 100% / 0.0 | 1% / 10.8 / 6% |
| no era-3 upkeep jump | wave1 | 100% / 0.0 | 1% / 10.4 / 9% |
| no era-3 upkeep jump | v1-tuned | 100% / 0.0 | 1% / 11.6 / 7% |
| no era-3 upkeep jump | wave1-tuned | 100% / 0.0 | 0% / 11.1 / 7% |
| no upkeep | v1 | 100% / 0.0 | 2% / 10.7 / 6% |
| no upkeep | wave1 | 100% / 0.0 | 3% / 10.3 / 9% |
| no upkeep | v1-tuned | 100% / 0.0 | 4% / 11.5 / 7% |
| no upkeep | wave1-tuned | 100% / 0.0 | 3% / 11.1 / 7% |
| final scoring not doubled | v1 | 100% / 0.0 | 0% / 10.6 / 6% |
| final scoring not doubled | wave1 | 100% / 0.0 | 0% / 10.2 / 8% |
| final scoring not doubled | v1-tuned | 100% / 0.0 | 1% / 11.4 / 6% |
| final scoring not doubled | wave1-tuned | 100% / 0.0 | 1% / 10.9 / 6% |
| no coronation | v1 | 100% / 0.0 | 1% / 10.7 / 0% |
| no coronation | wave1 | 100% / 0.0 | 1% / 10.4 / 0% |
| no coronation | v1-tuned | 100% / 0.0 | 1% / 11.6 / 0% |
| no coronation | wave1-tuned | 100% / 0.0 | 1% / 11.1 / 0% |

### 3. Snowball

| measure | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| round-8 leader wins | 33.2% | 48.0% | 43.3% | 45.6% |
| round-8 last place wins | 2.8% | 2.0% | 3.0% | 2.6% |
| Spearman rho, round-8 rank vs final rank | 0.60 | 0.67 | 0.69 | 0.71 |
| round-16 leader wins | 61.2% | 46.9% | 63.4% | 61.4% |

### 4. Troubles (16-card deck, 7 events per match)

| measure | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| winner changes vs. same seeds with events off (pure random) | 36.1% | 32.9% | 35.2% | 34.9% |
| winner changes vs. same seeds with events off (fair rotation) | 35.6% | 34.1% | 35.9% | 35.9% |
| SD of a strategy's win rate across 30 studies of 40 matches, events off | 6.7% | 6.6% | 7.2% | 7.3% |
| same, pure random | 7.2% | 7.6% | 7.6% | 7.7% |
| same, fair rotation | 8.1% | 7.7% | 7.8% | 7.7% |

Single-card ablation (fair rotation): the share of matches whose winner changes when that one card is replaced by nothing, next to a +1 Grain placebo in the same slot. Personal cards also show the target's win rate with the card and in the event-free replay.

| card | v1: changes / placebo | wave1: changes / placebo | v1-tuned: changes / placebo | wave1-tuned: changes / placebo | v1: target win (no events) | wave1: target win (no events) | v1-tuned: target win (no events) | wave1-tuned: target win (no events) |
|---|---|---|---|---|---|---|---|---|
| bandits | 13% / 2% | 1% / 3% | 16% / 1% | 1% / 0% | 25% (30%) | 23% (24%) | 28% (28%) | 21% (25%) |
| blight | 5% / 0% | 8% / 0% | 8% / 1% | 6% / 2% | 23% (23%) | 18% (25%) | 22% (24%) | 21% (27%) |
| bumper | 0% / 1% | 1% / 2% | 1% / 0% | 5% / 1% | 25% (24%) | 25% (23%) | 30% (23%) | 23% (20%) |
| comet | 10% / 2% | 10% / 2% | 19% / 1% | 11% / 4% | - | - | - | - |
| coup | 55% / 2% | 41% / 6% | 31% / 5% | 39% / 6% | - | - | - | - |
| drought | 8% / 0% | 12% / 0% | 12% / 2% | 17% / 1% | - | - | - | - |
| festival | 4% / 2% | 9% / 3% | 6% / 1% | 9% / 2% | - | - | - | - |
| fire | 6% / 1% | 8% / 4% | 3% / 1% | 6% / 1% | 24% (27%) | 27% (25%) | 25% (28%) | 27% (22%) |
| flood | 1% / 2% | 0% / 2% | 0% / 1% | 1% / 4% | - | - | - | - |
| goldStrike | 0% / 0% | 0% / 4% | 0% / 0% | 0% / 3% | 24% (26%) | 23% (27%) | 26% (24%) | 29% (27%) |
| mercenaries | 12% / 0% | 8% / 2% | 4% / 0% | 3% / 3% | 34% (24%) | 27% (27%) | 26% (24%) | 26% (27%) |
| nobles | 0% / 1% | 0% / 3% | 0% / 3% | 0% / 4% | - | - | - | - |
| plague | 8% / 2% | 13% / 2% | 8% / 1% | 13% / 2% | - | - | - | - |
| refugees | 3% / 1% | 6% / 2% | 1% / 1% | 6% / 4% | - | - | - | - |
| revolt | 24% / 1% | 23% / 2% | 23% / 1% | 25% / 2% | 21% (22%) | 27% (27%) | 19% (27%) | 19% (24%) |
| wedding | 14% / 0% | 16% / 1% | 18% / 1% | 14% / 1% | 24% (27%) | 26% (21%) | 24% (23%) | 31% (26%) |

### 5. Coronation (mixed tables)

| measure | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| matches ending in coronation | 69.9% | 66.8% | 21.7% | 20.2% |
| mean round | 19.8 | 20.0 | 20.7 | 20.6 |
| crowned, by strategy (count) | raider 781, diplomat 452, expander 388, throneRusher 376, betrayer 351 | betrayer 526, diplomat 522, raider 491, expander 365, throneRusher 339 | raider 295, throneRusher 131, expander 127, betrayer 112, diplomat 65 | raider 259, throneRusher 141, betrayer 125, expander 95, diplomat 59 |
| 4x turtle | 0.0% | 0.0% | 0.0% | 0.0% |
| 4x diplomat | 6.9% | 7.6% | 6.4% | 7.0% |
| 4x expander | 13.5% | 15.6% | 9.9% | 11.1% |
| 4x raider | 20.8% | 29.1% | 8.0% | 13.1% |
| 4x throneRusher | 50.1% | 48.3% | 8.1% | 8.3% |
| 4x betrayer | 29.1% | 22.5% | 8.8% | 10.5% |

### 6. Seat fairness

| seat | v1 mixed | wave1 mixed | v1-tuned mixed | wave1-tuned mixed | v1 4x expander | wave1 4x expander | v1-tuned 4x expander | wave1-tuned 4x expander |
|---|---|---|---|---|---|---|---|---|
| K1 | 25.1% | 25.4% | 25.1% | 24.4% | 24.5% | 24.9% | 25.1% | 24.0% |
| K2 | 25.2% | 25.1% | 26.4% | 24.6% | 24.5% | 25.5% | 24.0% | 25.9% |
| K3 | 25.6% | 24.3% | 22.6% | 24.2% | 25.8% | 23.4% | 28.1% | 26.4% |
| K4 | 24.1% | 25.1% | 25.9% | 26.9% | 25.3% | 26.3% | 22.8% | 23.8% |

### 7. Match length and action mix

| measure | v1 | wave1 | v1-tuned | wave1-tuned |
|---|---|---|---|---|
| mean rounds played | 21.1 | 21.3 | 23.3 | 23.3 |
| decided by Prestige / Throne rounds / tiles / resources / lot / coronation | 26% / 4% / 0% / 0% / 0% / 70% | 29% / 4% / 0% / 0% / 0% / 67% | 71% / 6% / 1% / 0% / 0% / 22% | 71% / 8% / 1% / 0% / 0% / 20% |
| mean winning margin (Prestige) | 2.6 | 2.5 | 4.8 | 4.7 |
| tiles per king at the end | 9.4 | 9.1 | 9.3 | 9.1 |
| attacks on owned tiles per match | 11.2 | 11.7 | 13.8 | 13.8 |
| conquests per match | 5.1 | 5.4 | 10.6 | 10.6 |
| desertions per match | 0.53 | 0.58 | 0.80 | 0.90 |
| pacts made / broken per match | 7.6 / 0.2 | 7.4 / 0.3 | 7.9 / 0.1 | 7.8 / 0.2 |
| Gold per king at the end (cap 8) | 8.0 | 8.0 | 8.0 | 8.0 |
| Grain per king at the end (cap 12) | 7.7 | 7.4 | 7.3 | 7.1 |

Action mix, `v1`:

| strategy | claim | fortify | support | harvest | raid | court | scheme | wait |
|---|---|---|---|---|---|---|---|---|
| expander | 53% | 31% | 7% | 1% | 0% | 6% | 1% | 0% |
| turtle | 15% | 25% | 1% | 55% | 0% | 5% | 0% | 1% |
| raider | 66% | 14% | 5% | 0% | 7% | 6% | 1% | 1% |
| diplomat | 53% | 32% | 7% | 1% | 0% | 5% | 1% | 0% |
| betrayer | 57% | 26% | 8% | 1% | 1% | 6% | 2% | 1% |
| throneRusher | 59% | 22% | 8% | 2% | 0% | 6% | 1% | 0% |
| random | 12% | 12% | 13% | 13% | 1% | 0% | 4% | 44% |

Action mix, `wave1`:

| strategy | claim | fortify | support | harvest | raid | court | scheme | wait |
|---|---|---|---|---|---|---|---|---|
| expander | 58% | 31% | 10% | 1% | 0% | 0% | 0% | 0% |
| turtle | 19% | 23% | 3% | 55% | 0% | 0% | 0% | 0% |
| raider | 68% | 14% | 6% | 0% | 11% | 0% | 0% | 1% |
| diplomat | 58% | 34% | 7% | 1% | 0% | 0% | 0% | 0% |
| betrayer | 63% | 27% | 8% | 1% | 1% | 0% | 0% | 0% |
| throneRusher | 61% | 26% | 9% | 3% | 0% | 0% | 0% | 0% |
| random | 13% | 12% | 13% | 13% | 1% | 0% | 0% | 49% |


# Foreign lord

Date: 2026-12-07. Code: `sim-kingdom/engine_v1.js` (lord, incursion, chaos rounds), `bots_v1.js` (`lordMove`), `config_v1.js` (`CONFIGS_LORD`, `CONFIGS_LORD_EXTRA`, `LORD_REV58`), `lord_experiments.js` (runs and the tables below), `test/kingdom_lord.test.js` (15 tests). Every lord switch defaults off; the four existing configs reproduce bit for bit (hashed match records before and after), and all 11 existing v1 tests still pass.

Reproduce: `node sim-kingdom/lord_experiments.js invasion wave1-lord` (also `v1-lord`, the `-noinc` and `-rev58` configs), `node sim-kingdom/lord_experiments.js incursion wave1-lord` (variants as a JSON argument), then `node sim-kingdom/lord_experiments.js report <result names>`. About 1 to 2 minutes per run on 2 cores.

## What was run

Two rule sets were run. **rev58** is the proposal read literally (my first implementation): any claim or raid on a king prevents the invasion, lord tiles defend at 3 and the Throne at 4, claims on lord land cost 1 Grain, per-tile income is halved rounded down, upkeep jumps to the era-3 rate, his target is hidden, he wins era-3 ties and expands into neutral land, and credit can be farmed. **Corrected** is the same rules with the fixes from `review/bug_hunt.md`, which are now the defaults behind the flags. Only successful fights count for the trigger, and a public peace counter shows them. Lord land defends at 2 and the Throne at 3, and claiming it is free. Each king's income is halved, rounded up, with no upkeep jump. His target is a king tile drawn by seeded lot and named at the start of the round; he needs a strictly higher number and never takes castles or neutral land. Credit is paid once per tile. Chaos rounds let only the tied kings score or be crowned, and the lord is idle in them. A crown beats his 15th tile. The short incursion is a ninth kingdom card. Both lord configs use the tuned numbers, `coupEvicts: false` and `troubleMode: 'random'`, so personal-card targets are free and luck is unfair within a match. The scale is 3360 mixed matches per config (every 4-of-7 line-up, 24 blocks) and 400 per mirror table.

**Bot heuristic (`lordMove`, shared by every non-random strategy, rotation-equivariant).** (1) Play my part in a joint claim on lord land that I offered last round. Accept and support one offered to me. (2) Attack: for each lord tile, my team is the adjacent kings I will work with (allies, or any king for Diplomat and Expander), minus kings who failed to claim when I backed them in the last 6 rounds. If only one king borders the tile, the team is that king plus his non-aggression partners, who support from anywhere. If 2 + (team - 1) beats his defence (kings keep the era-3 tie rule), the team's lead claims and the rest support. The lead is the lowest Prestige, then the fewest tiles, with exact ties settled privately at random. Alone, I claim only with Mercenaries. If a joint claim's +1 is the only thing missing (v1 only), the lead offers one and both act next round. Order: winnable, then the Throne, then a Royal Mine, then the larger team. (3) Defend: if his named target is my tile and he would beat it, fortify it. Turtle does only step 3. Lord land also adds 3 to tile worth, so expansion drifts towards him.

## Full invasion

**The corrected trigger fires four times as often, and that is what the rule should do.** Under rev58 one free act (a bounced raid during the Festival, a failed claim) cancelled the invasion for good, so only 5% of mixed tables were invaded. Counting only successful fights gives 21%. Raiders usually win a fight before round 12, so their tables are rarely invaded (4x Raider: never). Every table of four Turtles or four Random players is invaded. About half of the tables of four cooperative strategies are.

**The lord wins two thirds (wave 1) to four fifths (v1) of invasions, and kings never expel him completely.** Under rev58 he won 93 to 99%, and that came from the rules, not the bots: kings starved (7 to 8 desertions per invasion) and his land could not be taken. Under the corrected rules kings retake about 11 tiles per invaded match, and he takes back about 10, so the board churns instead of collapsing. Kings win 21 to 32% of invasions, mostly by holding the Throne at round 24 and sometimes (2 to 5%) by coronation. The Throne is retaken at least once in 27 to 38% of invasions. v1 is harder on the kings than wave 1 because its non-aggression pacts are exclusive, so there are fewer remote supporters.

**Coalitions are small.** The mean coalition per successful lord-tile claim is 1.1 to 1.2 kings. Most retakes are a lone king winning 2 against 2 on the era-3 tie rule, which still applies to kings. Real two-king and three-king coalitions make 10 to 14% of retakes. Under rev58 the mean was 1.7 to 2.1, because nothing else worked, but there were five times fewer retakes.

**Lever.** A 4-variant sweep (1120 mixed matches plus 800 mirror matches, invaded subset) shows that the Throne defence is the only number that moves the outcome. At 3 the lord wins 52 to 60% of that subset. At 2 he wins 18%, and the Throne is retaken in 88% of invasions. Removing his attack rise (+1 in rounds 17 and 21) changes his win rate by less than 1 point and raises full expulsions only from 0.3% to 5%.

**Effect on the balance targets.** The lord wins 14 to 17% of all mixed matches. Peaceful strategies pay for it: Expander and Diplomat drop 7 to 9 points, while the Raider's tables are rarely invaded and the Raider stays at 37 to 40% (it is now the top strategy, at the 40% line in wave 1). The round-8 leader wins 36 to 39%, coronation stays at 19 to 20%, and every seat gets 23 to 27% of king wins. On the same seeds and deck, the invasion rule changes the winner in 16 to 18% of matches.

**No lot, ever.** 0 of about 37,000 matches in the invasion runs went to a seeded lot, and 0 in every incursion run. In the same tables without the lord, 4x Turtle went to a lot in 400 of 400 matches, and 4x Diplomat in 1 to 3. With the lord, 4x Turtle is now decided every time, always by the lord, who holds the Throne at round 24. 4x Diplomat is decided for a diplomat (Prestige, the chain or coronation) in 84% (wave 1) and 76% (v1) of matches, and by the lord in 17% and 24%. Chaos rounds decided 1 to 2 matches per 400-match table. The lord won by chaos only in 4x Raider tables (3 to 6 of 400), where identical raiders reach round 27 still tied.

## Short incursion

**As the audit wrote it, the incursion is safe but nearly inert.** The card appears in about 19% of matches (round 12 in 58%, round 18 in 42%), and 14% of those turn into the full invasion. At landing the bridge belongs to a king only 13 to 17% of the time, and in two thirds of incursions the lord never borders a king at all, so nobody needs to fight him. He is expelled in under 1% of incursions (under 3% even when he borders a king), because he gains a tile each round and only retaking all of them counted. It changes the winner in 13 to 17% of the matches it lands in, and in 3% of all matches. The 2-round version only shrinks those numbers further. **It fails the audit's expulsion target of 25 to 50%.**

**Seek alone does not fix it.** Seek lands on the first bridge, in the block's rotation order, that is or touches king land. The lord then meets kings in 78% of incursions and takes 1.5 tiles, but he is still expelled in only 1 to 2%. The winner change in matches with an incursion rises to 32 to 35%, which breaks the under-30% target.

**Seek plus "he leaves at once when his landing bridge is retaken" meets both targets.** At 3 rounds with defence 2, he is expelled in 47 to 49% of incursions. The winner changes in 26 to 29% of matches with an incursion and in 5 to 6% of all matches. Every balance target is unchanged within 1 point: Raider 37.5 to 40.2%, round-8 leader 36 to 39%, coronation 18.5 to 19%, seats 23 to 27%. Defence 1 pushes expulsion to 61 to 63%, which is over the target, and so does 2 rounds at defence 1. **3 rounds works better than 2:** at 2 rounds no pact can mature in time, he does less, and kings retake less (see the tables).

## Recommended numbers

| rule | value |
|---|---|
| invasion trigger | 0 successful fights (a raid that took Grain or Gold, or a capture of a tile another king held at round start, Throne included) by the end of round 12; public peace counter |
| lord attack | 3, +1 in rounds 17 and 21; one king tile per round, drawn by seeded lot among king tiles next to his land, named at round start; never a castle, neutral tile or (incursion) the Throne; needs a strictly higher number |
| lord defence | tiles 2, Throne 3 (if pilots show the lord winning more than about two thirds of invasions, Throne 2 is the one lever: about 18%) |
| claiming lord land | free, never breaks a pact, not a fight; credit +2 taker / +1 per supporter / +4 Throne, once per tile per match |
| scarcity | each king's income halved, rounded up; caps 6 Grain / 4 Gold; upkeep at the normal era rate; all effects end from the round after he is expelled |
| chaos | one free draw per invasion round (17-card deck, with replacement); after round 24 up to 3 chaos rounds, only tied kings can score or be crowned, lord idle; then the lord takes the crown |
| Foreign Incursion | 9th kingdom card, slot 12 or 18; lands on the first bridge (block rotation order) that is or touches king land; stays 3 rounds; attack 3, his land defends 2; +1 Prestige to the taker, once per tile; **leaves at once if his landing bridge is retaken**, his land turns neutral on leaving; joins an invasion that lands while he is here; no effect during an invasion |

Config: `{ ...CONFIGS_LORD['wave1-lord'], incursionSeek: true, incursionLeavesWithBridge: true }` (same for `v1-lord`).

## Ambiguities and how they were resolved

1. **Trigger.** Corrected to successful fights only. A raid that takes nothing (the victim has 0 Grain and 0 Gold) does not count. Schemes, supports, fizzled actions and fights with the lord never count. The rev58 reading (`lordTrigger: 'any'`) stays available.
2. **Lord target.** A uniform seeded lot over eligible king tiles, not "random king, then a tile". A flooded bridge is not eligible, and the Throne is never a target during an incursion. The rev58 mode (`lordTarget: 'weakest'`: hidden, a random king's weakest tile, neutral fallback) stays available.
3. **The lord and a king claiming the same tile.** The lord counts as one more claimant, and a tie between the top attackers bounces them all.
4. **Ties when kings attack lord land.** The normal era-3 and Comet tie rule still favours kings (2 v 2 wins in era 3). That is why most retakes are by a lone king. The lord himself gets no tie wins (`lordTies: false`). This fixes an engine bug: `o >= 0` was true for owner 4.
5. **Scarcity timing.** Caps are applied at the round's cap step, not at the landing. Bounties are not halved. Harvest doubles before the halving. Effects end from the round after an expulsion.
6. **Chaos draws.** During an invasion each round's scheduled events are replaced by one free draw. Personal targets are uniform, slot limits are off, and the incursion card has no effect. Chaos rounds draw kingdom cards only.
7. **Palace Coup with the lord on the Throne.** It only resets the crown count and never evicts him, even with `coupEvicts: true`.
8. **Lord on the Throne.** Nobody earns Throne Prestige or Throne rounds, and the crown count resets. Coronation stays live during an invasion, and a crown beats his 15th tile in the same round. His Throne win is checked only at the end of round 24.
9. **Chaos-round tie-break.** All four kings play. The chain is rerun among the tied kings only. Non-tied kings' Prestige is restored at the end of each chaos round and they cannot be crowned (tiles and resources can still change, but are compared only among the tied kings).
10. **"Rank bonus halved when the lord wins"** is a pay rule, not an engine rule. The engine records the lord's win and still ranks the kings (`kingRanks`, tied kings share a place).
11. **Incursion during an invasion's landing.** He keeps his incursion land and becomes the invader (`incursionJoinsInvasion`). The older "withdraw first" behaviour is a flag.
12. **Bridge rotation.** The bridge for match k is `(blockSeed + k) mod 4`. But under `troubleMode: 'random'` each match draws its own kingdom cards, so the card rarely falls in all four matches of a block, and the "each bridge once per block" balance does not hold. Seats still get 23 to 27% of king wins. If exact balance over a block matters, draw the kingdom cards per block.
13. **Credit.** Incursion credit goes to the taker only, with no supporter credit. "Once per tile" means a tile retaken after the lord took it back pays nothing.
14. **Wave 1 has no joint claim**, so under the rev58 numbers two kings could never beat a lord tile in era 2 (3 v 3). The corrected defence of 2 fixes this.
15. **Diagonal kings** (K1 and K3, K2 and K4) can only support each other through a non-aggression pact. The bots use remote support only when a single king borders the lord tile.
16. **The landing cuts kings off.** Seizing the Royal Mines can isolate tiles behind them, which then wither under the normal rule. That is by the rules, and it is part of why the landing hurts.
17. **Legacy per-match incursion** (`incursionRate`, `incursionWindow`, bridge plus neighbours) is kept for comparison only. In the first pass (rev58 numbers) it changed the winner in 40 to 48% of the matches it hit and was never expelled. The card replaces it.

## Caveats

These are scripted bots. The lord's win rate is an upper bound for players who coordinate: the bots seldom form coalitions of 3 or more and never plan more than one round ahead. Under the rev58 numbers even these lord-aware bots won only 1 to 7% of invasions, so those numbers were the problem, not the bots. Expect LLM agents and humans to differ by more than the noise.

## Generated tables

### Full invasion, mixed tables (3360 matches each)

| measure | wave1-lord | v1-lord | wave1-lord-rev58 | v1-lord-rev58 |
|---|---|---|---|---|
| invasion triggered | 21.0% | 21.1% | 4.9% | 5.0% |
| lord wins, of invaded matches | 67.8% (throne 478) | 78.5% (throne 556, chaos 1) | 92.7% (throne 132, tiles 20) | 99.4% (throne 139, tiles 27) |
| kings expel him | 0.0% | 0.0% | 0.0% | 0.0% |
| he keeps land but not the Throne (a king wins on Prestige) | 32.2% | 21.5% | 7.3% | 0.6% |
| coronation in invaded matches | 4.5% | 2.1% | 0.0% | 0.0% |
| lord tiles retaken per invaded match | 11.3 | 10.9 | 2.4 | 1.7 |
| Throne retaken at least once | 38.3% | 27.2% | 10.4% | 0.6% |
| king tiles taken by the lord per invaded match | 10.1 | 10.0 | 9.2 | 8.8 |
| desertions per invaded match | 5.5 | 5.4 | 8.2 | 7.1 |
| mean coalition size per successful lord-tile claim (histogram) | 1.16 (1 6785, 2 1052, 3 95) | 1.09 (1 7036, 2 677, 3 3) | 2.06 (2 220, 3 100, 1 77) | 1.71 (2 204, 1 85) |
| winners of invaded matches | lord 478, expander 63, throneRusher 58, diplomat 53, betrayer 51, raider 2 | lord 557, expander 48, diplomat 40, throneRusher 35, betrayer 28, raider 2 | lord 152, diplomat 6, expander 4, betrayer 2 | lord 166, diplomat 1 |
| matches decided by seeded lot | 0 | 0 | 0 | 0 |
| decided in chaos rounds: king / lord | 0 / 0 | 0 / 1 | 2 / 0 | 0 / 0 |

Win rate per appearance inside invaded matches:

| strategy | wave1-lord | v1-lord | wave1-lord-rev58 | v1-lord-rev58 |
|---|---|---|---|---|
| expander | 14.5% | 12.1% | 3.5% | 0.0% |
| turtle | 0.0% | 0.0% | 0.0% | 0.0% |
| raider | 8.3% | 3.6% | - | 0.0% |
| diplomat | 12.8% | 9.6% | 4.9% | 0.8% |
| betrayer | 11.8% | 6.7% | 1.5% | 0.0% |
| throneRusher | 15.2% | 9.1% | 0.0% | 0.0% |
| random | 0.0% | 0.0% | 0.0% | 0.0% |

Balance targets, all mixed matches, against the same rules and luck without a lord (lot allowed):

| target | wave1-lord: no lord | wave1-lord | v1-lord: no lord | v1-lord | wave1-lord-rev58: no lord | wave1-lord-rev58 | v1-lord-rev58: no lord | v1-lord-rev58 |
|---|---|---|---|---|---|---|---|---|
| top strategy | raider 39.3% | raider 40.1% | expander 39.5% | raider 37.5% | raider 39.3% | raider 39.3% | expander 39.5% | raider 38.7% |
| round-8 leader wins | 41.9% | 38.6% | 41.5% | 36.3% | 41.9% | 39.9% | 41.5% | 39.4% |
| coronation | 20.6% | 19.7% | 20.0% | 19.1% | 20.6% | 20.4% | 20.0% | 19.7% |
| seat share of king wins | 25% 26% 24% 25% | 24% 26% 23% 27% | 23% 26% 24% 26% | 26% 25% 24% 26% | 25% 26% 24% 25% | 25% 26% 24% 25% | 23% 26% 24% 26% | 23% 26% 24% 26% |
| lord wins | 0.0% | 14.2% | 0.0% | 16.6% | 0.0% | 4.5% | 0.0% | 4.9% |
| seeded lot (matches) | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 |

Win rate per appearance, all mixed matches:

| strategy | wave1-lord: no lord | wave1-lord | v1-lord: no lord | v1-lord | wave1-lord-rev58: no lord | wave1-lord-rev58 | v1-lord-rev58: no lord | v1-lord-rev58 |
|---|---|---|---|---|---|---|---|---|
| expander | 39.2% | 30.7% | 39.5% | 33.2% | 39.2% | 36.6% | 39.5% | 36.7% |
| turtle | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| raider | 39.3% | 40.1% | 38.9% | 37.5% | 39.3% | 39.3% | 38.9% | 38.7% |
| diplomat | 31.1% | 22.8% | 32.0% | 23.0% | 31.1% | 29.5% | 32.0% | 29.7% |
| betrayer | 33.5% | 28.9% | 31.6% | 24.5% | 33.5% | 31.6% | 31.6% | 30.2% |
| throneRusher | 31.8% | 27.7% | 33.0% | 27.8% | 31.8% | 30.1% | 33.0% | 31.1% |
| random | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |

Winner changes against the same seeds without a lord: wave1-lord-rev58 4.8%, v1-lord-rev58 5.0%. For the corrected rules the comparison has to use the 8-card deck (`-noinc` configs), because adding the incursion card reshuffles every kingdom draw: wave1-lord-noinc 16.1%, v1-lord-noinc 17.6% (with the 9-card deck the raw figure is 45 to 49%, almost all of it from different cards).

### Full invasion, mirror tables (4 copies of one strategy, 400 matches each)

| table | config | triggered | lord wins (how) | expelled | lord tiles retaken / invaded match | coalition size | winners | decided by | lot (same table, no lord) |
|---|---|---|---|---|---|---|---|---|---|
| 4x turtle | wave1-lord | 100.0% | 100.0% (throne 400) | 0.0% | 0.0 | 0.00 | lord 400 | lord:throne 400 | 0 (400 of 400) |
| 4x turtle | v1-lord | 100.0% | 100.0% (throne 400) | 0.0% | 0.0 | 0.00 | lord 400 | lord:throne 400 | 0 (400 of 400) |
| 4x turtle | wave1-lord-rev58 | 100.0% | 100.0% (throne 265, tiles 135) | 0.0% | 0.0 | 0.00 | lord 400 | lord:throne 265, lord:tiles 135 | 0 (400 of 400) |
| 4x turtle | v1-lord-rev58 | 100.0% | 100.0% (throne 265, tiles 135) | 0.0% | 0.0 | 0.00 | lord 400 | lord:throne 265, lord:tiles 135 | 0 (400 of 400) |
| 4x diplomat | wave1-lord | 44.5% | 37.1% (throne 66) | 0.0% | 13.4 | 1.45 | diplomat 334, lord 66 | vp 251, lord:throne 66, sudden 39, throne 18, tiles 18, resources 7, chaos 1 | 0 (3 of 400) |
| 4x diplomat | v1-lord | 47.8% | 50.8% (throne 97) | 0.5% | 13.5 | 1.26 | diplomat 303, lord 97 | vp 243, lord:throne 97, sudden 27, throne 20, tiles 9, resources 3, chaos 1 | 0 (1 of 400) |
| 4x diplomat | wave1-lord-rev58 | 37.0% | 85.1% (throne 114, tiles 11, chaos 1) | 0.0% | 3.1 | 2.17 | diplomat 274, lord 126 | vp 207, lord:throne 114, throne 21, sudden 19, tiles 19, lord:tiles 11, resources 6, chaos 2, lord:chaos 1 | 0 (3 of 400) |
| 4x diplomat | v1-lord-rev58 | 43.8% | 91.4% (throne 152, tiles 8) | 0.0% | 3.6 | 1.91 | diplomat 240, lord 160 | vp 195, lord:throne 152, throne 24, sudden 13, lord:tiles 8, tiles 6, resources 2 | 0 (1 of 400) |
| 4x expander | wave1-lord | 50.7% | 26.1% (throne 53) | 0.0% | 12.9 | 1.21 | expander 347, lord 53 | vp 257, lord:throne 53, sudden 50, throne 36, resources 2, tiles 2 | 0 (0 of 400) |
| 4x expander | v1-lord | 47.8% | 26.2% (throne 50) | 0.0% | 12.8 | 1.21 | expander 350, lord 50 | vp 247, sudden 54, lord:throne 50, throne 44, tiles 3, resources 2 | 0 (0 of 400) |
| 4x expander | wave1-lord-rev58 | 44.0% | 98.3% (throne 148, tiles 25) | 0.0% | 1.4 | 1.51 | expander 227, lord 173 | vp 172, lord:throne 148, throne 27, sudden 26, lord:tiles 25, tiles 1, resources 1 | 0 (0 of 400) |
| 4x expander | v1-lord-rev58 | 38.3% | 86.3% (throne 117, tiles 15) | 0.0% | 3.4 | 1.85 | expander 268, lord 132 | vp 198, lord:throne 117, throne 35, sudden 28, lord:tiles 15, tiles 5, resources 2 | 0 (0 of 400) |
| 4x raider | wave1-lord | 0.0% | - | - | - | 0.00 | raider 397, lord 3 | vp 258, sudden 58, tiles 41, resources 25, throne 15, lord:chaos 3 | 0 (5 of 400) |
| 4x raider | v1-lord | 0.0% | - | - | - | 0.00 | raider 394, lord 6 | vp 261, tiles 60, sudden 33, resources 25, throne 14, lord:chaos 6, chaos 1 | 0 (9 of 400) |
| 4x raider | wave1-lord-rev58 | 0.0% | - | - | - | 0.00 | raider 398, lord 2 | vp 246, sudden 59, tiles 47, resources 28, throne 15, chaos 3, lord:chaos 2 | 0 (5 of 400) |
| 4x raider | v1-lord-rev58 | 0.0% | - | - | - | 0.00 | raider 395, lord 5 | vp 256, tiles 74, sudden 32, resources 21, throne 8, lord:chaos 5, chaos 4 | 0 (9 of 400) |
| 4x throneRusher | wave1-lord | 34.3% | 71.5% (throne 98) | 1.5% | 10.4 | 1.04 | throneRusher 302, lord 98 | vp 236, lord:throne 98, sudden 40, throne 18, tiles 5, resources 3 | 0 (0 of 400) |
| 4x throneRusher | v1-lord | 47.8% | 74.3% (throne 142) | 0.5% | 10.7 | 1.05 | throneRusher 258, lord 142 | vp 209, lord:throne 142, sudden 28, throne 16, resources 3, tiles 2 | 0 (2 of 400) |
| 4x throneRusher | wave1-lord-rev58 | 35.5% | 98.6% (throne 120, tiles 20) | 0.0% | 1.0 | 1.35 | throneRusher 260, lord 140 | vp 209, lord:throne 120, sudden 30, lord:tiles 20, throne 15, resources 3, tiles 3 | 0 (0 of 400) |
| 4x throneRusher | v1-lord-rev58 | 44.5% | 100.0% (throne 158, tiles 20) | 0.0% | 1.0 | 1.33 | throneRusher 222, lord 178 | vp 177, lord:throne 158, lord:tiles 20, throne 19, sudden 18, tiles 5, resources 2, chaos 1 | 0 (2 of 400) |
| 4x betrayer | wave1-lord | 44.5% | 42.7% (throne 76) | 1.7% | 13.3 | 1.30 | betrayer 324, lord 76 | vp 245, lord:throne 76, sudden 37, tiles 20, throne 17, resources 4, chaos 1 | 0 (4 of 400) |
| 4x betrayer | v1-lord | 47.8% | 46.1% (throne 88) | 1.6% | 13.5 | 1.36 | betrayer 311, lord 89 | vp 260, lord:throne 88, sudden 24, throne 18, tiles 5, resources 4, lord:chaos 1 | 0 (3 of 400) |
| 4x betrayer | wave1-lord-rev58 | 37.0% | 85.8% (throne 118, tiles 9) | 0.0% | 2.8 | 1.95 | betrayer 273, lord 127 | vp 208, lord:throne 118, sudden 26, tiles 21, throne 11, lord:tiles 9, resources 5, chaos 2 | 0 (4 of 400) |
| 4x betrayer | v1-lord-rev58 | 43.8% | 93.7% (throne 163, tiles 1) | 0.0% | 3.3 | 1.85 | betrayer 236, lord 164 | vp 193, lord:throne 163, throne 18, sudden 15, resources 5, tiles 4, chaos 1, lord:tiles 1 | 0 (3 of 400) |
| 4x random | wave1-lord | 100.0% | 100.0% (throne 399, tiles 1) | 0.0% | 0.0 | 1.00 | lord 400 | lord:throne 399, lord:tiles 1 | 0 (15 of 400) |
| 4x random | v1-lord | 100.0% | 100.0% (throne 400) | 0.0% | 0.0 | 1.00 | lord 400 | lord:throne 400 | 0 (14 of 400) |
| 4x random | wave1-lord-rev58 | 100.0% | 100.0% (tiles 400) | 0.0% | 0.0 | 0.00 | lord 400 | lord:tiles 400 | 0 (15 of 400) |
| 4x random | v1-lord-rev58 | 100.0% | 100.0% (tiles 400) | 0.0% | 0.0 | 0.00 | lord 400 | lord:tiles 400 | 0 (14 of 400) |


### Short incursion (Foreign Incursion card), `wave1-lord` (audit rule as written), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3 rounds | 2 rounds |
|---|---|---|---|
| matches with an incursion | - | 649 (19.3%) | 649 (19.3%) |
| landing round (count) | - | 12 377, 18 272 | 12 377, 18 272 |
| bridge king-held at landing | - | 13.1% | 13.1% |
| he touched king land (named a target or lost a tile) | - | 31.3% | 30.7% |
| expelled (all his land retaken) | - | 0.5% | 0.3% |
| expelled, of incursions that touched king land | - | 1.5% | 1.0% |
| withdrew on schedule / became the invasion | - | 77.8% / 14.0% | 85.7% / 14.0% |
| lord tiles retaken per incursion | - | 0.46 | 0.34 |
| king tiles he took per incursion | - | 0.60 | 0.45 |
| tiles turned neutral at withdrawal | - | 1.15 | 1.13 |
| coalition size per retake (histogram) | - | 1.73 (2 166, 1 106, 3 25) | 1.77 (2 132, 1 69, 3 18) |
| winner changes vs no incursion, all matches | - | 2.9% | 2.6% |
| winner changes, matches with an incursion | - | 14.8% | 13.3% |
| top strategy | raider 39.3% | raider 40.1% | raider 39.6% |
| expander | 31.3% | 30.7% | 30.9% |
| turtle | 0.0% | 0.0% | 0.0% |
| raider | 39.3% | 40.1% | 39.6% |
| diplomat | 23.1% | 22.8% | 22.9% |
| betrayer | 29.3% | 28.9% | 28.9% |
| throneRusher | 27.4% | 27.7% | 27.8% |
| random | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 39.0% | 38.6% | 39.0% |
| coronation | 18.9% | 19.7% | 19.5% |
| seat share of king wins | 23% 26% 23% 27% | 24% 26% 23% 27% | 23% 26% 23% 27% |
| lord wins (invasion or chaos) | 14.1% | 14.2% | 14.2% |
| seeded lot | 0 | 0 | 0 |

### Short incursion (Foreign Incursion card), `v1-lord` (audit rule as written), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3 rounds | 2 rounds |
|---|---|---|---|
| matches with an incursion | - | 658 (19.6%) | 658 (19.6%) |
| landing round (count) | - | 12 377, 18 281 | 12 377, 18 281 |
| bridge king-held at landing | - | 16.6% | 16.6% |
| he touched king land (named a target or lost a tile) | - | 35.3% | 34.7% |
| expelled (all his land retaken) | - | 0.9% | 0.8% |
| expelled, of incursions that touched king land | - | 2.6% | 2.2% |
| withdrew on schedule / became the invasion | - | 79.5% / 14.3% | 85.0% / 14.3% |
| lord tiles retaken per incursion | - | 0.54 | 0.38 |
| king tiles he took per incursion | - | 0.71 | 0.51 |
| tiles turned neutral at withdrawal | - | 1.20 | 1.15 |
| coalition size per retake (histogram) | - | 1.41 (1 210, 2 147) | 1.40 (1 150, 2 99) |
| winner changes vs no incursion, all matches | - | 3.4% | 2.8% |
| winner changes, matches with an incursion | - | 17.3% | 14.1% |
| top strategy | raider 37.0% | raider 37.5% | raider 37.6% |
| expander | 32.9% | 33.2% | 32.9% |
| turtle | 0.0% | 0.0% | 0.0% |
| raider | 37.0% | 37.5% | 37.6% |
| diplomat | 23.5% | 23.0% | 23.1% |
| betrayer | 24.9% | 24.5% | 24.7% |
| throneRusher | 28.0% | 27.8% | 27.7% |
| random | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 37.3% | 36.3% | 36.7% |
| coronation | 18.4% | 19.1% | 18.8% |
| seat share of king wins | 26% 25% 23% 26% | 26% 25% 24% 26% | 26% 25% 24% 26% |
| lord wins (invasion or chaos) | 16.3% | 16.6% | 16.6% |
| seeded lot | 0 | 0 | 0 |

### Short incursion (Foreign Incursion card), `wave1-lord`, seek variant (`incursionSeek: true`), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3 rounds, seek | 2 rounds, seek |
|---|---|---|---|
| matches with an incursion | - | 649 (19.3%) | 649 (19.3%) |
| landing round (count) | - | 12 377, 18 272 | 12 377, 18 272 |
| bridge king-held at landing | - | 31.9% | 31.9% |
| he touched king land (named a target or lost a tile) | - | 77.7% | 77.5% |
| expelled (all his land retaken) | - | 0.8% | 0.5% |
| expelled, of incursions that touched king land | - | 1.0% | 0.6% |
| withdrew on schedule / became the invasion | - | 71.5% / 15.9% | 83.7% / 15.9% |
| lord tiles retaken per incursion | - | 1.08 | 0.80 |
| king tiles he took per incursion | - | 1.50 | 1.15 |
| tiles turned neutral at withdrawal | - | 1.48 | 1.38 |
| coalition size per retake (histogram) | - | 1.66 (2 389, 1 274, 3 38) | 1.71 (2 310, 1 182, 3 29) |
| winner changes vs no incursion, all matches | - | 6.8% | 6.2% |
| winner changes, matches with an incursion | - | 35.4% | 31.9% |
| top strategy | raider 39.3% | raider 40.7% | raider 40.1% |
| expander | 31.3% | 29.4% | 30.1% |
| turtle | 0.0% | 0.0% | 0.0% |
| raider | 39.3% | 40.7% | 40.1% |
| diplomat | 23.1% | 22.0% | 22.3% |
| betrayer | 29.3% | 29.4% | 29.5% |
| throneRusher | 27.4% | 28.1% | 27.8% |
| random | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 39.0% | 37.9% | 38.9% |
| coronation | 18.9% | 20.7% | 20.2% |
| seat share of king wins | 23% 26% 23% 27% | 24% 26% 24% 27% | 24% 26% 23% 27% |
| lord wins (invasion or chaos) | 14.1% | 14.5% | 14.5% |
| seeded lot | 0 | 0 | 0 |

### Short incursion (Foreign Incursion card), `v1-lord`, seek variant (`incursionSeek: true`), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3 rounds, seek | 2 rounds, seek |
|---|---|---|---|
| matches with an incursion | - | 658 (19.6%) | 658 (19.6%) |
| landing round (count) | - | 12 377, 18 281 | 12 377, 18 281 |
| bridge king-held at landing | - | 36.5% | 36.5% |
| he touched king land (named a target or lost a tile) | - | 78.0% | 78.0% |
| expelled (all his land retaken) | - | 2.0% | 1.8% |
| expelled, of incursions that touched king land | - | 2.5% | 2.3% |
| withdrew on schedule / became the invasion | - | 75.2% / 15.3% | 82.8% / 15.3% |
| lord tiles retaken per incursion | - | 1.18 | 0.83 |
| king tiles he took per incursion | - | 1.59 | 1.17 |
| tiles turned neutral at withdrawal | - | 1.49 | 1.39 |
| coalition size per retake (histogram) | - | 1.42 (1 449, 2 325) | 1.40 (1 328, 2 217) |
| winner changes vs no incursion, all matches | - | 6.2% | 5.6% |
| winner changes, matches with an incursion | - | 31.8% | 28.6% |
| top strategy | raider 37.0% | raider 38.3% | raider 37.7% |
| expander | 32.9% | 32.9% | 32.4% |
| turtle | 0.0% | 0.0% | 0.0% |
| raider | 37.0% | 38.3% | 37.7% |
| diplomat | 23.5% | 22.4% | 23.2% |
| betrayer | 24.9% | 24.6% | 24.9% |
| throneRusher | 28.0% | 27.5% | 27.4% |
| random | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 37.3% | 35.8% | 36.2% |
| coronation | 18.4% | 20.0% | 19.1% |
| seat share of king wins | 26% 25% 23% 26% | 26% 24% 24% 26% | 26% 25% 24% 26% |
| lord wins (invasion or chaos) | 16.3% | 16.8% | 16.8% |
| seeded lot | 0 | 0 | 0 |

### Short incursion (Foreign Incursion card), `wave1-lord`, seek + leaves with the bridge (`incursionSeek`, `incursionLeavesWithBridge`), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3r seek, leaves with bridge | 3r seek, leaves with bridge, defends 1 | 2r seek, leaves with bridge, defends 1 |
|---|---|---|---|---|
| matches with an incursion | - | 649 (19.3%) | 649 (19.3%) | 649 (19.3%) |
| landing round (count) | - | 12 377, 18 272 | 12 377, 18 272 | 12 377, 18 272 |
| bridge king-held at landing | - | 31.9% | 31.9% | 31.9% |
| he touched king land (named a target or lost a tile) | - | 77.7% | 77.7% | 77.5% |
| expelled (all his land retaken) | - | 48.7% | 62.1% | 61.5% |
| expelled, of incursions that touched king land | - | 62.7% | 80.0% | 79.3% |
| withdrew on schedule / became the invasion | - | 38.8% / 10.9% | 27.0% / 9.4% | 29.1% / 9.4% |
| lord tiles retaken per incursion | - | 0.57 | 0.70 | 0.65 |
| king tiles he took per incursion | - | 0.94 | 0.97 | 0.89 |
| tiles turned neutral at withdrawal | - | 1.77 | 1.73 | 1.68 |
| coalition size per retake (histogram) | - | 1.75 (2 232, 1 118, 3 23) | 1.54 (1 232, 2 201, 3 22) | 1.56 (1 206, 2 194, 3 22) |
| winner changes vs no incursion, all matches | - | 5.6% | 5.4% | 5.2% |
| winner changes, matches with an incursion | - | 28.8% | 27.9% | 27.0% |
| top strategy | raider 39.3% | raider 40.2% | raider 40.2% | raider 40.0% |
| expander | 31.3% | 30.5% | 30.2% | 30.4% |
| turtle | 0.0% | 0.0% | 0.0% | 0.0% |
| raider | 39.3% | 40.2% | 40.2% | 40.0% |
| diplomat | 23.1% | 22.0% | 21.9% | 22.1% |
| betrayer | 29.3% | 29.5% | 29.5% | 29.5% |
| throneRusher | 27.4% | 27.7% | 27.7% | 27.6% |
| random | 0.0% | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 39.0% | 38.6% | 38.7% | 38.8% |
| coronation | 18.9% | 19.1% | 19.1% | 19.0% |
| seat share of king wins | 23% 26% 23% 27% | 23% 26% 23% 27% | 23% 26% 23% 27% | 24% 26% 23% 27% |
| lord wins (invasion or chaos) | 14.1% | 14.4% | 14.5% | 14.5% |
| seeded lot | 0 | 0 | 0 | 0 |

### Short incursion (Foreign Incursion card), `v1-lord`, seek + leaves with the bridge (`incursionSeek`, `incursionLeavesWithBridge`), 3360 mixed matches per column

"No incursion" replays the same seeds with the card replaced by a blank.

| measure | no incursion | 3r seek, leaves with bridge | 3r seek, leaves with bridge, defends 1 | 2r seek, leaves with bridge, defends 1 |
|---|---|---|---|---|
| matches with an incursion | - | 658 (19.6%) | 658 (19.6%) | 658 (19.6%) |
| landing round (count) | - | 12 377, 18 281 | 12 377, 18 281 | 12 377, 18 281 |
| bridge king-held at landing | - | 36.5% | 36.5% | 36.5% |
| he touched king land (named a target or lost a tile) | - | 78.0% | 78.0% | 78.0% |
| expelled (all his land retaken) | - | 47.0% | 63.2% | 61.4% |
| expelled, of incursions that touched king land | - | 60.2% | 81.1% | 78.8% |
| withdrew on schedule / became the invasion | - | 40.1% / 12.2% | 27.5% / 8.5% | 30.1% / 8.5% |
| lord tiles retaken per incursion | - | 0.55 | 0.74 | 0.67 |
| king tiles he took per incursion | - | 0.90 | 1.01 | 0.91 |
| tiles turned neutral at withdrawal | - | 1.77 | 1.76 | 1.67 |
| coalition size per retake (histogram) | - | 1.39 (1 221, 2 141) | 1.27 (1 358, 2 130) | 1.27 (1 323, 2 120) |
| winner changes vs no incursion, all matches | - | 5.1% | 5.0% | 4.7% |
| winner changes, matches with an incursion | - | 26.3% | 25.7% | 24.2% |
| top strategy | raider 37.0% | raider 37.5% | raider 37.2% | raider 37.3% |
| expander | 32.9% | 32.3% | 32.2% | 32.2% |
| turtle | 0.0% | 0.0% | 0.0% | 0.0% |
| raider | 37.0% | 37.5% | 37.2% | 37.3% |
| diplomat | 23.5% | 23.3% | 23.2% | 23.3% |
| betrayer | 24.9% | 24.9% | 25.4% | 25.4% |
| throneRusher | 28.0% | 27.4% | 27.7% | 27.5% |
| random | 0.0% | 0.0% | 0.0% | 0.0% |
| round-8 leader wins | 37.3% | 35.7% | 36.1% | 36.1% |
| coronation | 18.4% | 18.5% | 18.5% | 18.2% |
| seat share of king wins | 26% 25% 23% 26% | 26% 25% 23% 26% | 26% 25% 23% 26% | 26% 25% 23% 26% |
| lord wins (invasion or chaos) | 16.3% | 16.8% | 16.8% | 16.8% |
| seeded lot | 0 | 0 | 0 | 0 |
