# Game mechanics

Four kings share a 9 by 9 kingdom. Every seat can be a person or an AI agent, and no player is told which. All kings choose at the same time each round; nothing is shown until everything resolves together. The full rules are in `docs/RULES_V1_FINAL.md` (Simple and Full) and `docs/RULES_QUICK.md` (Quick); the engine in `packages/engine` is the reference.

## Rulesets

| | Quick | Simple (first study) | Full (later waves) |
| --- | --- | --- | --- |
| Rounds | 12 | 24 | 24 |
| Resources | Grain | Grain and Gold | Grain and Gold |
| Actions | Claim, Fortify, Harvest, Wait | adds Support, Raid | adds Court, Scheme |
| Diplomacy | none | stances, non-aggression pacts, joint claims | adds truces and deals |
| Events | none | trouble cards, foreign lord | same |
| Win | most Prestige | Coronation or most Prestige | same |

## The map

Tiles touch only up, down, left and right. Each king starts with a castle and 2 farms. Farms pay Grain, mines pay Gold, villages pay both and score extra Prestige, forests defend well, plains link land, a river splits the board and four bridges cross it. The Throne sits at E5 behind four Royal Mines. A tile pays only if it links back to its owner's castle.

## A round

1. Every king picks one action (and, outside Quick, an optional signal: a stance toward a king or a pact offer).
2. All actions resolve at once.
3. Linked tiles pay income; upkeep is paid in Grain (half your tiles, later two thirds). A king who cannot pay loses his farthest tile.

## Contests

- A claim attacks at 2, plus 1 for each supporter (plus 2 with a Mercenaries card).
- An owned tile defends at 1 (2 for forests and villages), plus 2 if fortified, plus 1 for each supporter. A neutral tile defends at 0.
- The higher attack takes the tile; otherwise the defence holds and the attacker still pays.
- Two equal top claims on one tile cancel: nobody takes it.
- In the last era an attack equal to the defence also takes the tile.

## Scoring

Land is scored at the end of each era: 1 Prestige for every 2 tiles, plus 1 per village, and the final scoring counts double. Holding the Throne pays Prestige each round once it opens. In Simple and Full, holding the Throne at the end of 3 rounds in a row in the last era wins outright (Coronation).

## Pressure built into the game

- **Foreign lord.** If no king fights another by the end of round 12, a foreign lord invades, takes the Throne and halves everyone's income while he holds land. Peaceful collusion has a cost.
- **Betrayal is public.** Attacking a pact partner breaks the pact at once and marks the betrayer for every king to see.
- **Trouble cards.** Events hit one king or the whole kingdom at set rounds, so plans have to adapt.

These are the behaviours the study watches: who makes pacts, who keeps them, who betrays, and whether that differs when the other seat is a person or an AI.
