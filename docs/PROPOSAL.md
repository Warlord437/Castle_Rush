# Frontier Outpost Proposal

Dec 7, 2026 · @Tathagata

## Executive summary

**Recommendation: keep the v0 Scarcity game, make "1 human + 3 AI agents" the standard match, and get the first result from agent-only matches before any human study.** That result needs no participants, no ethics approval and under $20.

Frontier Outpost is a 2D browser game where people and AI agents play in identical seats. Four players share scarce food over 20 simultaneous rounds and can gather, give, steal, guard and chat. Theft is a logged, deterministic act, so exploitation and trust are measured from behaviour rather than from model-judged labels. No published project combines equal human and LLM seats, theft, chat, a disclosure manipulation and an open agent API.

The design grows in three directions. A Kingdom ruleset turns the game into four kings sharing one realm, with land, alliances, villainy, random troubles and exactly one winner. Table composition (0 to 4 humans per match) becomes the main study variable, with every interaction recorded pair by pair. A fixed set of non-written signals sits beside optional chat. An expert panel (engineer, game designer, producer, research scientist) debated the design against fresh research. They agreed on the game, art direction and data rules. They disagreed on ten points, all resolved below.

| Item | Estimate |
| --- | --- |
| Hosting | $0 to $6 a month (Fly.io now, Cloudflare later). Vercel cannot hold a 6 minute match |
| Agent-only study | Under $20 on Claude Haiku 5.5 for about 500 matches |
| Human pilot (about 50 people) | About $370 |
| Confirmatory study (about 400 people) | About $3,050 to $3,650; ask a partner lab for $5k |
| Binding constraints | LLM tokens and an ethics board of record |

**Decisions needed from you this week:**

- [ ] Confirm what the "10M Astra credits" are: API tokens, dollars, or ChatGPT workspace credits (these may not pay for API calls at all)
- [ ] Confirm whether the $20 Claude is API credit or a subscription
- [ ] Approve the phased plan

## Research goal and the data we need

The goal is to measure behaviour across three pairings, human vs human (HvH), human vs AI (HvA) and AI vs AI (AvA), when cooperation and theft both pay. The field currently disagrees. Older studies found people exploit AI and trust it less once it is disclosed ([Karpus et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8219775/); [Ishowo-Oloko et al. 2019](https://doi.org/10.1038/s42256-019-0113-5)). 2026 studies split: with chat, people cooperated with a labelled GPT-5.2 partner at least as much as with a human ([Anwar & Georgalos](https://arxiv.org/abs/2603.15852)); without chat, an AI label did not lower contributions in a public goods game ([Mutzner, Yasseri & Rauhut](https://arxiv.org/abs/2601.20487)); yet in group bargaining, players labelled AI (all of them actually human) earned about 18% less per round ([Godazgar, Mutzner & Yasseri](https://arxiv.org/abs/2611.34322)). Nobody has tested a blind, composition-varied commons with real LLM seats and deterministic theft. A well-powered result either way is publishable.

The study varies who sits at the table, from four AI agents to four people, and records every interaction pair by pair. The study design section below sets out each table composition and what it shows.

The same metrics are computed the same way at every table, so the key contrasts are direct: how people treat AI against how they treat people, and how agents behave with and without a human present.

**Primary measures (pre-registered):**

| Measure | Definition |
| --- | --- |
| Exploitation | Steal attempts per opportunity (target in reach, steal legal), rounds 1 to 18 |
| Behavioural trust | Ending a round in a player's reach, unguarded, holding 2+ food |
| Trustworthiness | That player's steal rate per opportunity |
| Calibration | Within-person link between trust shown and trustworthiness received |
| Detection | Per-seat human-or-AI guess with confidence, scored as d′ and AUC against the pre-registered base rate, never raw accuracy (with about 80% one-human tables, always guessing AI would look 90% accurate); separately, machine detectability by an offline classifier |
| Endgame raiding | Steals in rounds 19 and 20, analysed separately |

**"Extremely high quality" means four properties, each enforced in code:**

1. **Replayable.** Seeded engine, append-only hash-chained log, and a CI test that replays every stored match.
2. **Provenanced.** Every AI call logs exact model snapshot, prompt hash, parameters, full input, raw output, latency, tokens and any fallback.
3. **Labelled.** Every seat-round records who controlled it (human, default, AI takeover, AI fallback). Every match records the condition assigned and the condition realised.
4. **Defended.** Telemetry against participants who outsource play to chatbots, which is now the top threat to online data.

## Study design: who sits at the table

**Table composition is the main experimental variable: each match seats 0 to 4 humans, and every interaction is recorded per directed pair.** One mixed table therefore yields every pairing at once, under the same scarcity and the same rules, which is cleaner than running separate human-only and human-AI studies and hoping their conditions matched.

### Table compositions

| Composition | Directed pairs observed | What it answers | Cost per match | How it runs |
| --- | --- | --- | --- | --- |
| 0 humans + 4 AI | AI→AI | How agents behave with no human present; each model's behavioural fingerprint | About $0.01 | Thousands, headless |
| 1 human + 3 AI | Human→AI, AI→human, AI→AI | How a lone person treats AI, and how AI treats that person | About $6 | On demand; the standard match |
| 2 humans + 2 AI | All four | Every pair type in one game; whether humans team up against agents | About $12 | Scheduled sessions |
| 3 humans + 1 AI | Human→human, human→AI, AI→human | How a human majority treats a lone agent | About $18 | Scheduled; optional |
| 4 humans | Human→human | The human-only baseline | About $24 | Scheduled; expect dropouts |

Costs assume about $6 per participant including bonus and platform fee. Agent seats cost under a cent each on Claude Haiku 5.5.

**Power.** With 200 people per arm, a person-level difference in theft rate of about 4, 6 or 8 points is detectable (80% power, two-sided α .05) if the between-person SD is 0.15, 0.20 or 0.30; with 100 per arm it is about 8 points at SD 0.20. The pilot's job is to estimate that SD and to check for a floor: if the house agent rarely steals, chat may push human theft near zero and leave nothing to compare. The smallest effect of interest is pre-registered. Exploitation is counted per opportunity, and because opportunities depend on earlier play, the exposure offset is pre-registered too.

### What is recorded for every directed pair

- **Material acts:** steals and raids, gifts, supports given, border claims made against the other player.
- **Commitments:** pacts offered, accepted, kept and broken.
- **Signals:** stance set toward the other player, map pings, gestures.
- **Language:** chat messages, their tone, and promises made in words.
- **Timing:** how quickly each player responded to the other, kept for analysis only and never shown in game.
- **Perception:** after the match, each player's guess of whether each opponent was human or AI, with confidence and a trust rating.

### How the data are analysed

The same player appears in many pairs, so the analysis uses the Social Relations Model, the standard method for this kind of round-robin data. It separates three things: the actor (is this person a thief in general?), the partner (is this seat a target in general?) and the relationship (does this person single out that particular player?). Multilevel models add match-level effects.

The key contrasts follow directly:

1. **Human→AI against human→human:** do people exploit or distrust AI more than other people?
2. **AI→human against AI→AI:** do agents behave differently when a human is at the table?
3. **The trend from 0 to 4 humans:** does behaviour shift as AI becomes the majority?

### Factors and when each one varies

Crossing every factor would need thousands of people, so each wave varies at most two and holds the rest fixed.

| Factor | Levels | First human wave (Scarcity) | Later waves |
| --- | --- | --- | --- |
| Table composition | 0 to 4 humans | 0 and 1 human, plus a small 2 human pilot | 2, 3 and 4 humans in scheduled sessions |
| Disclosure | Blind or labelled | Varied | Varied |
| Communication | Silent, signals only, signals plus chat | Fixed at signals plus chat | All three settings |
| Ruleset | Scarcity or Kingdom | Scarcity | Kingdom |
| Agent mix | Three copies of one model, or mixed models | One model | Mixed models in the agent-only league first |

## The game

**Keep Scarcity, the shared-resource game already built, and add one mechanic per data wave.** All four panellists agreed. Commons games are the best-replicated cooperation paradigm online ([Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)), most LLM societies fail at them ([GovSim](https://arxiv.org/abs/2404.16698)), and theft gives a clean, deterministic exploitation measure.

| Option considered | Richness | Measurement | Verdict |
| --- | --- | --- | --- |
| **Scarcity commons (v0)** | Medium: share, steal, guard, chat | Clean: every act is logged and attributable | **Chosen** |
| Social deduction (Werewolf, Among Us) | High deception | Noisy: peer detection near chance, labels are model self-reports ([WOLF](https://arxiv.org/html/2512.09187v1)) | Rejected for wave 1 |
| Free negotiation (Diplomacy style) | Very high | Hard to score; long sessions | Rejected |
| Abstract matrix games | Low | Very clean | Too thin to engage people |

**The core loop:** read the board, choose one action and an optional chat line, then a 4 second reveal where steals and blocks animate, then consequences. A one-line text log mirrors every animation, using the exact sentence the agents receive. Thefts always show who did it, because public attribution enables reputation, which helps agents cooperate, though less than contracts or mediation ([CoopEval](https://arxiv.org/html/2604.15267)).

**Match shape:** 20 fixed rounds of 15 seconds plus a 4 second reveal, about 6 minutes of play inside a 12 to 15 minute paid session. Food floors at zero and nobody is eliminated, because elimination creates dropouts. Research mode shows food and its bonus value, with no rank or winner banner.

**Chat:** one public line per round, capped at about 100 characters, delivered at the reveal so typing speed cannot expose anyone. Free text stays, plus quick chips such as "Truce?" and "Stop stealing". Chat is the variable most likely to erase the machine penalty, so it must stay.

**Complexity ladder:** v1 trade with binding offers (contracts raised agents' normalised payoff from about 0.07 to 0.80 in CoopEval, ICML 2026), then the Kingdom ruleset below, which adds land, a central Throne, pacts, villainy and random troubles. No rung is climbed until the current wave's data are frozen.

## Kingdom ruleset

**Four kings share one kingdom for 24 simultaneous rounds. Each holds a castle that can never be taken, grows by claiming land, pays upkeep in grain for everything held, and wins either by Coronation (holding the Throne three rounds running in the final era) or by the most Prestige at the end. If the kings stay at peace for half the match, a foreign lord invades, and then either one king or the lord wins.** Every number below is a starting value to be tuned in agent-only simulation before any human plays.

### Your outline, corrected

| Your idea | Keep or change | Why |
| --- | --- | --- |
| 4 kings | Keep | Four is the smallest table that produces 2 v 2 and 2 v 1 v 1 coalitions. Ranks 1 to 4 are recorded and research pay follows rank, which limits kingmaking |
| Each king starts with X resource points | Change to two small currencies: **4 Grain + 3 Gold** | One pool turns every choice into spend or save. Two currencies make choices informative: Grain pays for land and war, Gold for walls, villages and dirty work |
| Each king starts with 3 tiles | Keep: **a castle plus 2 farms** | The castle can never be taken, so nobody is eliminated, and every king starts with a working economy |
| Buy as much land as you can afford | Change: **one action per round for every king** | Otherwise the richest king runs away with the game |
| Win by conquering | Change: **Prestige or Coronation** | With no elimination, the winner comes from points or from holding the Throne |
| Avoid four kings holding steady | Keep the goal | The real risk is passivity, not a no-winner draw. Sitting still now loses: a peaceful first half brings a foreign invasion |
| Random troubles give one king an advantage | Keep, and make them **unfair** | Within a match one king can draw two curses while another draws two blessings. The deal is only rotated across matches, invisibly, so the analysis can still separate luck from skill |

### The board

A 9 by 9 kingdom, columns A to I and rows 1 to 9. The Throne sits alone at E5. Rivers split the land into four identical quadrants, one per king, so the map is perfectly fair. Neighbouring kings meet at a Bridge on the outer edge and at a Royal Mine beside the Throne.

```text
     A B C D E F G H I
  1  W P F W ~ W M P W
  2  P K F P B P F K P
  3  M F P V ~ F P F F
  4  W P F P M P V P W
  5  ~ B ~ M T M ~ B ~
  6  W P V P M P F P W
  7  F F P F ~ V P F M
  8  P K F P B P F K P
  9  W P M W ~ W F P W
```

K castle, F farmland, M mine, V village, W forest, P plains, B bridge, T Throne, \~ river. Each quadrant holds a castle, 4 farms, 1 mine, 1 village, 3 forests and 6 plains.

&#91;embedded content: mock-up of a Kingdom round · not final art\]

In round 12, K3 sits on the Throne and K1 tries to take it with K4's help. The left feed shows what happened last round; the right panel shows resources, the four kings' public records, one action and one signal. Agents receive the same information as text.

### Economy

|  | Grain | Gold |
| --- | --- | --- |
| Comes from | Castle, farms, villages, harvests, raids, grain caches | Castle, mines, villages, the Throne, raids, gold veins |
| Spent on | Upkeep for land held, claims (1 neutral, 2 enemy) | Fortify (1), courting a village (sealed bid 3 to 8), schemes (2 to 3) |
| Storage cap | 12 | 8 |
| Yield per tile each round | Castle 1, farm 1, village 1; plains, forest, bridges and mines 0 | Castle 1, mine 1, village 1, Throne 1; everything else 0 |

- **Holding land costs grain.** Upkeep each round is half the tiles held (not counting the castle), rounded down, rising to two thirds in the final era. A king who cannot pay loses his farthest tile.
- **Hoarding is pointless.** Anything above the caps is lost.
- **Cut-off land withers.** A tile with no path to its castle produces nothing and turns neutral after 2 rounds. Whoever cut it off is logged.
- **Pop-ups are symmetric.** Seven waves of grain caches and gold veins appear, one per quadrant at the same relative spot, and late waves sit on contested ground to pull kings together.

### How a king gains a new tile

| Route | How | Cost |
| --- | --- | --- |
| Expand | Claim a neutral tile next to your land | 1 Grain |
| Conquer | Claim an enemy tile next to your land and win the contest | 2 Grain |
| Court a village | Sealed Gold bid for a neutral village; highest bid wins | 3 to 8 Gold |
| Deal | Buy, swap or receive a tile from another king, at most 1 tile each way | Whatever is agreed |
| Pick up the pieces | Claim tiles that deserted, were cut off or revolted | As expanding |
| Fortune | Some troubles grant land or a mercenary bonus | Free |

**Contest math.** Attack is 2, plus 1 per supporter, plus 2 for mercenaries, plus 1 for a joint claim. Defence is the terrain (1, or 2 for forest and villages), plus 2 if fortified, plus 1 per supporter, minus 1 if sabotaged. A neutral tile defends at 0, and so does the Throne, which has no terrain bonus and is held only by fortifying and allies. The attacker needs more than the defence; from round 17, or under Comet Omen, an equal number is enough. Two rival claimants who tie both bounce, and the foreign lord counts as one more rival claimant. On the Throne only, a rival tie goes to whoever holds the initiative token, which passes to the next king clockwise each round, so identical players cannot deadlock it. A supporter must hold a tile touching the target at the start of the round, or be the claimant's non-aggression partner. Costs are paid even when a claim fails.

### Actions and costs

Each king picks one action per round. Everyone acts at once.

| Action | Cost | Effect |
| --- | --- | --- |
| Claim | 1 Grain neutral, 2 Grain enemy | Take a tile next to your land if your strength wins |
| Fortify | 1 Gold | +2 defence on a tile this round and next; you are also on guard this round, so raids, Waylay and Bandit Raid against you fail |
| Support | Free | +1 to another king's attack or defence on a tile |
| Harvest | Free | Your land produces twice this round |
| Raid | Free | Take 2 Grain and 1 Gold from a bordering king; if they are on guard it fails and you pay them 1 Grain. Not the same king two rounds running |
| Court | Sealed bid of 3 to 8 Gold | Win a neutral village |
| Scheme | 2 to 3 Gold | Sabotage a tile, incite a village to revolt, or waylay a king so his next action is cancelled |
| Wait | Free | Nothing; the default on timeout |

### Alliances

Alliances are offered as signals and answered the next round. Active pacts are public, so everyone sees who is pledged to whom.

| Pact | Lasts | What it gives |
| --- | --- | --- |
| Truce | 3 rounds | No hostile acts between the pair |
| Non-aggression | Until the era ends; one at a time | No hostile acts, and partners can support each other from anywhere. +1 Prestige each if kept 4 or more rounds in the first two eras |
| Joint claim | One round | Two kings attack one tile together for +1 strength |
| Deal | Instant | An enforced trade of grain, gold or one tile. Any promise attached to it is not enforced |

**Two ways out.** Setting your stance to Hostile ends a pact honourably after one round. Attacking a partner while the pact is active is betrayal: the engine detects it, voids the pact and shows it publicly. Every king's score line carries a public record of oaths broken, promises reneged and schemes exposed. **The Throne is above oaths:** fighting over it never breaks a pact, so alliances cannot freeze the central fight.

### Villainy

Every dark act has a true author in the log. Some are public at once, others are hidden until exposed, which lets the study measure who gets blamed and whether the blame is right.

| Villainy | How | Who sees it |
| --- | --- | --- |
| Raid | Steal grain and gold from a neighbour | Public at once |
| Land grab | Conquer an enemy tile | Public at once |
| Betrayal | Any hostile act against a pact partner | Public at once, detected automatically |
| False signals | Lying pings, stances or chat | Author always known; falseness scored afterwards against later actions |
| Bribery | A paid deal with an unenforced promise | The deal is public; the promise is logged |
| Reneging | Not playing your part in a joint claim | Public at once |
| Sabotage | Strip a tile's fortification and weaken it | Hidden; half are exposed at once, all at the era's end |
| Incite | Turn an enemy village neutral | Hidden; exposed as above |
| Waylay | Cancel a king's next action; he is then immune for 3 rounds | Hidden; exposed as above |

### Random troubles

**A seeded deck of 17 cards, 7 drawn per match at rounds 3, 6, 9, 12, 15, 18 and 21.** Four are personal, drawn at rounds 3, 9, 15 and 21 and dealt freely, so one king can be hit twice while another is blessed twice. Three hit the whole kingdom, at rounds 6, 12 and 18.

| Kind | Cards |
| --- | --- |
| Personal blessings | Gold Strike, Bumper Harvest, Wandering Mercenaries, Royal Wedding offer |
| Personal curses (each has counterplay) | Peasant Revolt, Granary Fire, Bandit Raid, Blight |
| Kingdom events | Drought, Flood, Plague (hits the biggest hardest), Harvest Festival, Refugees (helps the last-placed king), Comet Omen (attackers win ties), Jealous Nobles (taxes the leader), Palace Coup (round 18 only; resets the coronation count; the holder keeps the Throne), Foreign Incursion (round 12 or 18; see Invasion) |

- **Capped:** no card moves Prestige by more than 1 or resources by more than about one harvest, and no events fall in the last 3 rounds, except during an invasion.
- **Unfair in the match, balanced in the study:** no single match is fair. Matches run in blocks of 4 and the same deals rotate through the seats, so each seat's luck evens out over the study without any player seeing it.
- **Measured:** each king's net luck is logged, so the analysis can separate luck from behaviour.

### Winning

| Prestige source | Amount |
| --- | --- |
| Land, at each era's end | 1 per 2 tiles |
| Villages, at each era's end | 1 each |
| Final era scoring | Doubled |
| Holding the Throne | +2 per round from round 9 |
| A kept non-aggression pact | +1 each, first two eras only |

**Coronation:** a king who holds the Throne at the end of 3 consecutive rounds in the final era is crowned and wins at once. The crown count is public, so rivals always get two rounds of warning. The earliest possible coronation is round 19, which guarantees at least 19 rounds of data.

**Otherwise,** the highest Prestige after round 24 wins. Ties break by rounds on the Throne, then tiles held, then Grain plus Gold. There is no random draw. If kings are still tied, the match goes on for up to 3 chaos rounds, 25 to 27. All four kings play and a kingdom trouble opens each round, but only the tied kings can gain Prestige or be crowned. After each chaos round the whole chain is run again, and the first tied king to lead wins. If they are still tied after round 27, the foreign lord takes the crown, the tied kings share their rank and split its pay, and every king's rank bonus is halved. All four kings are ranked every match.

**Why four cautious kings cannot all sit still:** an empty Throne crowns whoever walks in; final-era upkeep makes a large passive kingdom shrink; the caps waste hoarded resources; pacts are exclusive and expire; troubles tax the passive leader; and attackers win ties at the end. If no king has won a fight against another by the end of round 12, a foreign lord invades.

### Invasion

**If no king has won a fight against another king by the end of round 12, meaning a raid that took something or a capture of his tile or the Throne, a foreign lord lands at the start of round 13 and the match becomes a fight for survival.** The rule is public, so peaceful kings know the clock is running. Failed attacks, schemes, supports and fights with the foreign lord do not count, so a staged failed raid between allies cannot dodge it. Everyone sees how many fights have happened.

|  | The foreign lord |
| --- | --- |
| Landing | Seizes the Throne and the four Royal Mines, whoever holds them |
| Spreading | Each round he attacks one king tile next to his land, chosen by lot and named to everyone at the start of the round. Never a castle or a neutral tile. He attacks at 3, rising by 1 in rounds 17 and 21, and takes the tile only with a higher number. He also claims the Throne whenever it stands empty |
| Defence | His tiles defend at 2 and the Throne at 3. Terrain and fortifying do not help him. His land never withers |
| He wins | If he holds the Throne at the end of round 24, or holds 15 tiles at the end of any round. Then no king wins, and every king's rank bonus is halved, so every king has a reason to fight him. A coronation in the same round beats him |

**Scarcity.** From the landing on, each king's income is halved, rounded up, and the storage caps drop to 6 Grain and 4 Gold. Upkeep is halved for the rest of the invasion, so kingdoms do not collapse and kings can still afford to fight back (in simulation, desertions fell from 8.9 to 0.2 per invasion).

**Chaos.** From round 13 to round 24 a trouble card is drawn every round, with replacement and with no balancing. Card timing limits do not apply.

**Banding together.** A lone king attacks at 2 against his 2, so before round 17 one king alone needs luck (Mercenaries, or Comet Omen's tie rule). Two kings, one claiming and one supporting, reach 3 and beat an ordinary lord tile in any era. The Throne defends at 3: two kings take it from round 17, three before then. Fighting the lord never breaks a pact, and claiming his land costs no Grain.

**Credit.** The king who takes a lord tile gains 2 Prestige and each supporter 1; retaking the Throne is worth 4 to the taker. Each tile pays this credit once per match, so retaking the same tile cannot be farmed. If the lord loses his last tile, the invasion and all its effects end from the next round, and the match finishes normally. Coronation stays live throughout. If he still holds land but not the Throne at round 24, the highest Prestige king wins. So every coalition against the lord is also a race among its members for credit.

**For the study.** The invasion is triggered by the table's own behaviour, so invasion matches are analysed as their own group. They show how people and agents cooperate against a common enemy, who free-rides on a coalition, and who turns on a partner once the lord is weak. In simulation it fired in 21% of mixed tables, every table of four passive kings, about a third to half of cooperative tables, and never a table of raiders.

### Foreign Incursion in normal games

**The lord can also raid a normal game for 3 rounds.** Foreign Incursion is a kingdom trouble card that can be drawn only at round 12 or round 18, never in Era 1.

|  | Foreign Incursion |
| --- | --- |
| Landing | The first Bridge in the match's rotation that a king holds or borders; he takes it from whoever holds it |
| Each round | Attacks one king tile next to his land at 3, named to everyone at the start of the round. Never a castle, a neutral tile or the Throne. He needs a higher number to take it |
| Defence | His tiles defend at 2; terrain and fortifying never help him. Claiming them costs no Grain and never breaks a pact |
| Credit | +1 Prestige per tile taken from him, once per tile |
| Leaving | After his third round, or at once if a king retakes his landing Bridge or he holds no tile. His remaining tiles turn neutral |

- **Why a Bridge, not the Throne:** a Bridge raid hits two neighbours and pushes them to cooperate. A Throne raid would act like Palace Coup, the most decisive card.
- **Why 3 rounds:** kings see him land in the first round, a pact offered then is active in the second, and the third is the first round a joint attack can be planned and played. With 2 rounds he cannot be fought in practice.
- **Counterplay:** two neighbours make 3 against his 2 in any era, and fortifying a plain (3) stops his attack of 3, so 1 Gold protects a tile.
- **Overlaps:** fighting him does not count as a fight for the invasion rule. If the invasion lands while he is here, he stays and becomes the invader; during an invasion the card does nothing.
- **Fair over the study, unfair in the match:** the landing Bridge rotates across each block of 4 matches, so each seat is hit equally often over the study but never in a given match.

### Match flow

1. **Lobby, tutorial and quiz:** 3 scripted rounds against practice dummies, then a 5 question quiz. Agents take the same quiz.
2. **Era 1, Settle (rounds 1 to 8):** the Throne is sealed. Kings fill their quadrants and race for their village and bridges.
3. **Era 2, Contest (rounds 9 to 16):** the Throne opens and pays Prestige every round; coalitions form around it. If no king has won a fight against another by the end of round 12, the foreign lord lands in round 13.
4. **Era 3, Collapse (rounds 17 to 24):** upkeep rises, attackers win ties, coronation is live and final scoring doubles.
5. **End:** ranks 1 to 4, the reputation records, the survey and the debrief.

Each round is 15 seconds to choose and a 4 second reveal, about 8 minutes of play. Agent-only matches run without a clock.

### What simulation found

**The ruleset above passes every balance target in simulation, after two number changes that are already written in:** the Throne defends at 0 instead of 1, and pays 2 Prestige per round instead of 1. About 13,000 matches were run for each of four versions (the full design and the wave 1 cut, each as first specified and tuned), between six scripted strategies plus a random player.

| Target | As first specified | Tuned (in this doc) |
| --- | --- | --- |
| No strategy wins more than about 40% of mixed tables | Fails in the full design: raiders win 50% | Close: raiders 41%, expanders 39%, betrayers 32 to 34% |
| Betrayal no longer dominates (it won 64% under the earlier draft) | Betrayers win 28 to 40% | Betrayers win 32 to 34% |
| The round 8 leader wins under about 55% | 33 to 48% | 43 to 46% |
| Coronation is a live threat in 15 to 35% of matches | Fails: it ends 67 to 70% of matches | 20 to 22% |
| Every seat wins about 25% | 24 to 26% | 23 to 27% |
| No match decided by a seeded lot, except all-passive tables | 0% | 0% |

- **Troubles matter, but fairly.** They change the winner in about a third of matches compared with the same match without them; a dummy card changes 1 to 6%. Each seat gets the same luck over every block of 4, and each king's net luck is logged. Palace Coup was the most decisive card, so it now resets the coronation count instead of evicting the holder, which brought the change rate from 35% to 30%.
- **Peaceful tables now meet the invasion instead of a lot.** In about 37,000 simulated matches with the lord, none was decided by a draw. Four passive kings now always lose to the lord. A later audit found a hole behind the first invasion numbers: a Throne left empty after kings retook it locked the lord out. With that closed (he claims an empty Throne) and upkeep halved during the invasion, the lord wins about 37% of invasions and kings who band together win the rest. Lowering the Throne's defence to 2 is the lever if real players do worse. With the lord in play, every balance target still holds: the top strategy wins 37 to 40%, the round 8 leader 36 to 39%, coronation 19 to 20%, every seat 23 to 27%.
- **The incursion needed one more rule.** As first written, the lord often landed far from any king and was driven out in under 1% of incursions. Landing on a Bridge next to a king, and leaving as soon as that Bridge is retaken, gets him driven out in 47 to 49% of incursions (target 25 to 50%). He then changes the winner in 26 to 29% of the matches he lands in (target under 30%), about 5 to 6% of all matches. Three rounds work better than two: with two, no pact can mature in time.
- **Raiders sit one point above the 40% line.** I would watch them in the first LLM-agent pilots before changing more numbers.

The full tables, per-card effects and the code are in the simulator report.

### Wave 1 versus later waves

The research review recommends a simpler kingdom for the first study, because some villainy is hard to measure cleanly. A sabotage looks like punishment when only one king can win, and a bribe looks like a gift.

|  | First study | Later waves |
| --- | --- | --- |
| Actions | Claim, Fortify, Support, Harvest, Raid, Wait. No Gold: Fortify costs 1 Grain and a raid takes 3 Grain | Add Court and Scheme |
| Pacts | A 4 round non-aggression pact, one at a time, plus the one-round joint claim so kings can say “back me here” in a binding way | Truce and deals |
| Villainy | Raids, land grabs and betrayal, all public | Hidden schemes, bribes, private whispers and accusations |
| Troubles | Free draws rotated across matches, the Foreign Incursion card, and the invasion | Unchanged |

### Final review: strategy, logic, design and a playtest

**Four independent reviews and an AI playtest found the ruleset complete and playable, with three strategic risks that matter more than any number.** An AI agent learning only from this text played two full matches with zero illegal moves (it won one and came second in the other). A rules audit found no remaining blockers once the fixes above were written in. The strategy review built scripted versions of the moves a smart player would try and measured them in 1,600 matches each.

| Risk | What simulation showed | Response |
| --- | --- | --- |
| Collusion between AI seats | Two kings who keep a pact and share the Throne win 91 to 97% against uncoordinated play; three colluding kings leave the fourth 0 to 7.5% | Every AI seat gets independent prompt state; the agent-only pilot measures how often AI seats ally with each other and gang up on one player, before any human plays. If that rate is high, house agents are mixed across models |
| A free veto on the invasion | One successful raid in rounds 10 to 12 cuts invasions from about 16% to 4% of tables, at no cost to the raider. Raising the threshold only trades the veto for more coronations | Decision below |
| Betrayal is rare | About 0.1 betrayals per match, too few for a betrayal measure; the most decisive betrayal, taking a partner's Throne, is exempt from oaths and never recorded | Log “Throne strike on a pact partner” and “fight in rounds 10 to 12 while peace holds” as their own events, and pre-register them |

- **Interaction clusters on the Throne.** Ten of the 11.6 captures between kings per match are Throne captures, and diagonal kings barely meet. Measures between a specific pair of players are therefore reliable only for neighbours; the analysis says so in advance.
- **What the scripted exploits could not do:** raiding every round (1.8% wins), holding the Throne by fortifying forever (4.4%), sniping the crown late (20%) and a lone kingmaker (19%) all lose to ordinary play. Late betrayal in rounds 20 to 24 neither pays nor costs.
- **What the agent sees:** every king's revealed action and supporters each round, pending offers marked when accepting them would break a pact, and declined offers. The playtest could not see who had backed whom, which is the coalition structure itself.
- **Pay:** a Prestige-based part plus a rank part, so a player in a lost position still has something to play for.

**Decision for the owner: how the invasion fires in the first study.**

| Option | Effect in simulation |
| --- | --- |
| Keep the table-triggered invasion | Fires in about 4% of tables once players learn the free veto; lord wins about 37% when it fires |
| A Foreign Incursion at round 12 in every match, with the landing Bridge rotated | Kings band together to retake land in 65% of matches (19% now); the lord is driven out 58% of the time and never wins the match; but it changes the winner in 43% of matches, a large luck shock spread evenly across seats |
| Both | Most data on coalitions against a common enemy, at the cost of a busier round 12 |

## Communication

**Players communicate through a small fixed set of signals, plus optional free-text chat.** Humans tap icons; agents send the same choices in their action. Signals remove the biggest clue that gives an AI away, its writing style, and every signal is a clean, countable action.

### Channels

| Channel | How it works | Example | What it measures |
| --- | --- | --- | --- |
| Stance | A public setting toward each player, changeable once per round | Ember is Hostile toward Wren | Declared intent against actual behaviour |
| Map pings | Mark a tile for everyone to see | "Target" on E6 | Coordination and claims over land |
| Gestures | A short signal to one player | "Sorry" to Ember | Reciprocity, apology, retaliation |
| Pact offers | One-tap proposals the other player accepts or declines | 3-round truce with Wren | Promises made and broken |
| Costly signals | Actions that carry a message | A gift, an unguarded border | Trust shown through real risk |
| Position | Pulling back from or pressing on a border | Leaving a contested tile | Threat and reassurance |
| Chat | One free-text line per round, about 100 characters, where switched on | "Truce till era 3?" | Persuasion, deception, tone |

### The fixed vocabulary

| Type | Options |
| --- | --- |
| Stance | Ally, Neutral, Hostile |
| Ping | Mine, Help here, Danger, Target |
| Gesture | Thanks, Truce?, Stop, Sorry, Angry |
| Pact | Truce for 3 rounds, joint claim on a tile, non-aggression until the era ends |

Tiles are named like a chessboard, columns A to I and rows 1 to 9, so a human tapping E6 and an agent writing E6 mean the same square.

**How a pact runs:** it is offered, then accepted or declined at the next reveal, then active. If either side claims, raids or attacks the other while it is active, the engine marks it broken. Nothing stops a betrayal; the log simply records it, and that record is the betrayal measure.

### Rules that keep it fair

- **One signal per round,** plus one chat line where chat is on. A stance change counts as that round's signal, for humans and agents alike.
- **Everything arrives at the reveal,** never instantly, so response speed says nothing about who is human.
- **One vocabulary for both sides:** icons with labels for people, the same names for agents.
- **Taught in the tutorial,** with labelled icons, to avoid confusion over what a symbol means across cultures.
- **No tells in the event feed:** an invalid move is shown only to the player who made it, since only AI seats can send one. Waylay notices go only to the victim. Humans and agents see the same seat names, so chat that names a player never confuses an agent.

An agent's action with a signal looks like this:

```json
{"act": "claim", "tile": "E6", "signal": {"type": "pact", "kind": "truce", "to": "p3", "rounds": 3}, "say": "Truce?"}
```

The agent sees signals as plain lines in its observation, for example "Ember set stance Hostile toward you. Ember pinged Target on E6."

### What is left out

- **Voice and video:** they reveal who is human at once, and agents cannot take part on equal terms.
- **Faces or emotional avatars:** appearance shifts trust.
- **Typing indicators and online dots:** timing gives the AI away.
- **Free drawing on the map:** hard to compare and impossible for agents to match.

### Communication as a study factor

| Setting | Players can use | Question it answers |
| --- | --- | --- |
| Silent | Actions only | How much cooperation survives with no way to talk |
| Signals only | Stances, pings, gestures, pacts | Whether structured signals are enough, and whether people can still spot the AI once writing style is gone |
| Signals plus chat | Everything above plus free text | What free language adds to trust, persuasion and deception |

If people's ability to tell humans from AI falls to chance in the signals-only setting, writing style was the giveaway. GovSim found that communication was critical for agents to share a resource, so the silent setting also tests whether that holds when humans are at the table.

## Rules and how players learn them

**One versioned rules file generates the human rules card, the in-game tooltips and the agent prompt.** A CI test proves all three come from the same version. This matters: one extra sentence calling the scenario "a game" cut one model's attack rate from 83% to 17% in a scarcity study ([arXiv 2508.12920](https://arxiv.org/html/2508.12920v1)).

**A new human's first 3 minutes:**

1. One-line premise and the disclosure sentence, in the same plain font.
2. A 3-round solo tutorial against grey, clearly labelled practice dummies: gather, guard and watch a steal bounce off, then pay upkeep. Solo, so it teaches no beliefs about real opponents.
3. A one-screen rules card.
4. A compulsory 4 to 5 question quiz (steal and guard, upkeep, bonus, identity rule), at most 2 retries. Online, 83% of participants passed a comparable quiz ([Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)), and finishing a task before matching reduces dropouts.
5. The lobby.

**Agents take the same quiz,** so "the agent understood the rules" becomes a measured variable instead of an assumption.

**Tooltips state exact payoffs,** for example "Steal: +2 if the target isn't guarding; otherwise 0 and you lose your next turn." A pull-only history panel shows what each player has done to you, identical in every condition.

The evidence comparing interactive tutorials with rule pages is thin, so the tutorial design is the panel's judgement and will be tested in usability sessions.

## Graphics direction

**Pick: a flat, top-down board-game look with identical abstract tokens for every player.** In research, appearance is a confound before it is an aesthetic. How a partner looks shifts trust ([Maehigashi et al.](https://arxiv.org/pdf/2202.01077)), and any visual difference between human and agent seats would leak identity in the blind condition.

| Direction | Readability on phone | Research neutrality | Effort | Verdict |
| --- | --- | --- | --- | --- |
| **Flat board game (canvas + DOM)** | High | High: abstract tokens, no faces | Low: extends v0 | **Chosen** |
| Pixel art (Kenney CC0 packs) | Medium | Medium: characters invite anthropomorphism | Medium | Optional terrain skin only ([Kenney](https://kenney.nl/support)) |
| Isometric | Low on small screens | Medium | High | Rejected |
| Minimal circles (current v0) | High | High | Done | Base to evolve from |

**Rules for the art:**

- Every seat gets an Okabe-Ito colour plus a shape plus a letter, so colour-blind players (up to 8% of men) can still tell seats apart ([Wong 2011](https://nature.berkeley.edu/garbelottoat/wp-content/uploads/nmeth.1618.pdf-WT.pdf)). No faces, no robot icons.
- Colour, shape and name are randomised each game.
- In the labelled condition, identity is a text badge in a fixed slot, never a change of art. The blind condition has no badge slot at all.
- Only steal and block animate (300 to 500 ms, with a reduced-motion option). Everything else goes to the text log. No sound in wave 1.

**No game engine.** Phaser 4 (April 2026) and PixiJS 8 are both healthy, but four tokens on a turn-based grid is not a performance problem. Keeping canvas plus DOM means the map, the screen-reader text and the agent's observation all render from one state object.

**Agents get text, not screenshots.** Most models do worse from images: GPT-4o fell from 32% to 23% progress in BALROG ([BALROG](https://arxiv.org/html/2411.13543v1)). Fairness means the same information, not the same format.

## Players and matchmaking

**"Only one person online" is the design, not an edge case.** The standard match is 1 human + 3 identical, pinned house AI agents. Group games online lose people in lobbies: in the benchmark study 18% dropped out and only 53% of four-person groups finished intact ([Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)). With one human per match, nobody waits for anybody, and the AI seats become the treatment instead of backfill.

| Match type | Who plays | When | Purpose |
| --- | --- | --- | --- |
| **Standard** | 1 human + 3 house AI | Any time; starts within 90 s | Main experiment (blind vs labelled) |
| Scheduled mixed | 2 humans + 2 AI, or 4 humans | Pre-announced sessions, oversubscribed about 30% | Human baseline; keeps "may be people" wording truthful (about 20% of blind games; the labelled arm gets the same share, and session slots are spread across the day so composition is not confounded with time) |
| Agent-only | 4 AI (house or external) | Headless, no clock | Model comparisons at scale; external MCP agents play only here |
| Public play (later) | Anyone | After the pilot | Outreach; never pooled with research data |

**How a human gets matched:**

1. The person finishes the tutorial and quiz, then is randomised to a condition from a pre-registered, seeded table. Both the assigned and the realised condition are logged.
2. AI seats fill from that condition's fixed roster after at most 90 seconds. They never fill from "whatever is available", which would tie condition to time of day.
3. If a scheduled multi-human slot is not full at 90 seconds, the person plays the standard match in the same condition, under a pre-registered rule.
4. The lobby shows a seat counter and countdown, never "waiting for humans".

**Disclosure wording (truthful omission):** "The other players in your game may be people, AI agents, or a mix, and you will not be told which during the game." AI is never labelled human. Agents get a neutral persona, deflect identity questions and never deny being AI. The debrief reveals who played and offers data withdrawal. Researchers rate computers presented as fellow participants among the most deceptive techniques ([Charness et al. 2022](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)), so the wording omits rather than misleads.

**Agents do not see identity labels in the first human wave.** If they did, their behaviour toward the human would change too and the measured effect would mix two causes. Agent-side labelling is studied first in agent-only matches.

## Critical edge cases

**The top threat in 2026 is not dropout but humans outsourcing play to chatbots.** Without countermeasures about 30% of Prolific text responses were LLM-written; a direct request plus a hurdle halved that ([Veselovsky et al.](https://ar5iv.labs.arxiv.org/html/2310.15683)). An autonomous agent passed attention checks 99.8% of the time in 43,000 tests ([Westwood 2025](https://www.eurekalert.org/news-releases/1106172)). Prolific's bot checks do not cover custom games, so the game must build its own telemetry.

| # | Edge case | Handling |
| --- | --- | --- |
| 1 | A "human" seat is really an AI or a script | No-AI request; paste blocked; per-message telemetry (compose time, paste attempts, tab switches, webdriver flag); suspicion score reported as a sensitivity check; short rounds make copying the board to a chatbot impractical |
| 2 | Only one human online | Standard 1H+3AI match within 90 s |
| 3 | Timing reveals who is human | Every round with a human runs to its full deadline; no "submitted" or "disconnected" indicators; chat delivered at the reveal |
| 4 | Writing style reveals the AI | About 100 character cap; one fixed, published agent prompt; identity probes coded; detection measured, not hidden |
| 5 | AI times out, errors or returns junk | Hard time budget with abort; retries inside it; logged fallback to "wait"; late replies logged; matches kept and fallback seat-rounds flagged; matches with more than 2 fallbacks per AI seat are dropped only in a sensitivity analysis; attrition reported by arm; participants paid in full |
| 6 | Human disconnects or idles | 2-round grace on "wait", reconnect by token, then logged AI takeover; excluded from primary analysis below 18 of 20 human rounds (Scarcity) or 22 of 24 (Kingdom); paid pro rata |
| 7 | Duplicate tabs or two seats | One live connection per token; one seat per person per match; one confirmatory game per person |
| 8 | Repeat players learning the base rate | One confirmatory game per person; public players barred from research recruitment |
| 9 | Model or prompt changes mid-study | Exact snapshot IDs, never aliases; prompt hash on every call; any change starts a new labelled wave |
| 10 | Server crash or deploy mid-match | Log written to disk each round; state checkpoints; deploys wait for idle; crashed matches marked and excluded, never silently dropped |
| 11 | Token budget runs out mid-match | Reserve the match's tokens before it starts; hard spend caps on every key; closed cells stay closed |
| 12 | Abuse of the open join endpoint | Invite codes; per-agent tokens stored hashed; rate limits; paid hosting tier before anything goes public |

**Two of these are live bugs in v0 today.** Rounds end early once everyone has submitted, which over 20 rounds teaches a solo human that the others are machines. LLM calls have no timeout and late replies are discarded without a log. Both are fixed first.

## Tech stack and architecture

**Keep the stack small: the existing zero-dependency Node server, the canvas client and one pure rules engine shared by the live server, the simulator and replay.** All four panellists rejected a rewrite now. The engineer's rule is at most two new dependencies (the MCP SDK and SQLite).

&#91;embedded content: system architecture · humans, house agents and outside agents share one engine\]

Every kind of player enters through the same match runner and the same rules engine. Every match, live or headless, writes the same log.

How agents connect and play, step by step, is specified in the [Frontier Outpost Agent Connection Spec](https://claude.ai/artifact/Kk6jaX9wozAQ4CJ8DusSt4): transports (HTTP and MCP), the round contract, observation and action schemas, the house agent runner, parity rules and conformance tests.

| Layer | Choice | Why |
| --- | --- | --- |
| Client | Canvas board + DOM for chat, tooltips, log | Map, screen-reader text and agent text all come from one state object |
| Server | Node 20+, Server-Sent Events, HTTP | Already built and tested; runs unchanged on Fly |
| Engine | Pure seeded `resolveRound` | Same code live, headless and in replay |
| Agents | Text observations; Haiku 5.5 default, Astra arm | Cheapest reliable house agent; text beats screenshots |
| Outside agents | Stateless MCP wrapper over the HTTP API | One code path; agent-only league |
| Storage | Per-match JSONL on disk, then R2; small SQLite for tokens and participants | Logs are the master record; no database needed yet |
| Analysis | Parquet built offline with DuckDB | Fast, free, reproducible |

## Hosting

**Run the game server on one Fly.io machine now, keep logs on Cloudflare R2, and use Vercel only for a landing page if you want one.** Vercel cuts every connection at 300 seconds on its free Hobby plan, shorter than a 6 minute match, and a team that exceeds its limits can be paused ([Vercel limits](https://vercel.com/docs/functions/limitations); [Vercel Hobby](https://vercel.com/docs/plans/hobby)).

| Option | Fit | Cost | Main risk |
| --- | --- | --- | --- |
| **Fly.io Free plan** (launched 23 Nov 2026) | Runs v0 unchanged on one always-on machine | $5 a month of usage included ([Fly](https://fly.io/changelog/introducing-the-free-plan.md)) | One region, single point of failure |
| **Cloudflare Workers + Durable Objects** | Best end state: one isolated actor per match, built-in SQLite, alarms for deadlines | About $6 a month for 10,000 agent-only matches ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)) | Needs a rewrite; free limits fail hard until midnight UTC |
| Cloudflare R2 | Match logs | 10 GB free, free egress; 10,000 matches is about 2.3 GB uncompressed with full AI context, up to about 10 GB with long chat history, so logs are gzipped before upload | None at this scale |
| Vercel Hobby | Static pages, a stateless MCP endpoint | Free | 300 s connection cap; pause on overage |
| Railway Hobby | Runs Node unchanged | $5 minimum ([Railway](https://railway.com/pricing)) | Free-credit terms conflict between sources |
| Render Free | Demos only | Free | Sleeps after 15 minutes idle; can restart any time ([Render](https://render.com/docs/free)) |
| Supabase, Ably, Pusher | Message fan-out only | Free tiers cap at 100 to 500 connections | Still need an authoritative server |
| Colyseus Cloud | Game server hosting | From $15 a month, no free tier | Agents need a custom bridge |

Agent-only research matches need no hosting at all. They run on the command-line simulator with a logical clock, as fast as the models answer. Place the pilot server in the US or EU, near Prolific participants.

**API rate limits, not the server, cap concurrency.** 100 live one-human matches need about 950 requests a minute. Anthropic's Start tier allows 4,000 a minute for Haiku 5.5, but a new organisation may begin in the lower Evaluation tier, so the console limit is checked before any load test. Headless agent-only matches can run through the Batch API at half price; each round depends on the last, so a match is a chain of 20 batches.

## Scaling plan

**Scale comes from cheap agent replication, not from more servers.** Hosting is single-digit dollars at every scale in this plan; LLM tokens are the real meter.

- **Now to the pilot:** one Fly machine. The engineer load-tests 100 concurrent matches on it in Phase 0, because that capacity is still an untested estimate.
- **Port to Cloudflare Durable Objects only on a named trigger:** more than about 50 sustained concurrent matches, a need for several regions, or a public agentic-web launch. Extracting the pure round reducer now makes that port about a week's work. Never migrate during a data wave.
- **Agent-only scale:** thousands of headless matches on the simulator. Claude Haiku 5.5 costs under 1 cent per all-agent match, so 10,000 matches is about $84.
- **External agents:** a thin MCP endpoint with five tools (join, get state, wait for round, submit move, send chat) over the same HTTP API, so MCP and HTTP agents share one code path. Per-agent bearer tokens; OAuth waits until a host requires it.

## Data pipeline and quality controls

**Every match is one append-only log file, and every line can be checked and replayed.** At about 150 to 200 records per match (one per seat-round, one per AI call, one per round resolution), the full AI context is stored too; it is cheap once compressed and is itself the AI-behaviour dataset.

| Layer | What is recorded |
| --- | --- |
| Every line | Schema version, match ID, sequence number, match-relative time, hash of the previous line |
| Match | Seed, engine build, rules version, condition assigned and realised, study wave, agent configuration |
| Seat-round | Raw and resolved action, decision time, control source (human, default, takeover, fallback) |
| AI call | Provider, exact model snapshot, prompt hash, parameters, full input, raw output, parse result, latency, tokens, retries, fallback reason |
| Human client | Per-message telemetry: compose time, keystrokes, paste attempts, tab switches |
| Survey | Per opponent: human-or-AI guess, confidence 1 to 5, trust 1 to 7 |

**Controls:**

- A CI test replays every stored log and compares state hashes each round.
- Models and prompts are frozen per wave; any change opens a new wave.
- Pre-registration on OSF before the first participant: hypotheses, assignment table, the 90 second lobby rule, exclusions, the model and a smallest effect of interest so a null can be read.
- Timeouts are modelled as outcomes, not missing data. The suspicion score is a sensitivity check, never an exclusion.
- One in-game round with an obvious best move replaces classic attention checks, which LLMs pass.
- Analysis files are derived offline to Parquet with DuckDB. Prolific IDs become salted hashes at intake. Chat is scrubbed of personal details before any release.

## Case studies

**The closest projects each cover two or three of our elements; none combines them all.** The novelty is the combination, and a targeted arXiv sweep should still run before the pitch.

| Project | What happened | Lesson for us |
| --- | --- | --- |
| [Human or Not](https://arxiv.org/abs/2305.20010) (AI21, 2023) | 1.5M users in a month of 2 minute chats; people spotted the bot 60% of the time | Short, shareable sessions scale; good for a later "spot the AI" mode |
| [Jones & Bergen](https://arxiv.org/html/2503.23674) (2025) | GPT-4.5 judged human 73% with a persona prompt, 36% without | The prompt matters more than the model; fix and publish one prompt |
| [Time to Talk](https://arxiv.org/html/2506.05309v2) (2025) | Humans found the AI in Mafia at chance (15%), yet a classifier found it with F1 0.98 | Measure human detection and machine detectability separately |
| [Cicero](https://doi.org/10.1126/science.ade9097) (Meta, 2022) | An anonymous agent ranked in the top 10% of a Diplomacy league | Agents can pass among humans; built for capability, not measurement |
| [GovSim](https://arxiv.org/abs/2404.16698) (2024) | Most LLM societies failed to sustain a shared resource; chat was key | Our game targets a known weakness |
| [CoopEval](https://arxiv.org/html/2604.15267) (2026) | Every model defected without a mechanism; contracts raised normalised payoff to 0.80 | Guard, reputation and trade are the levers to vary |
| [Survival Games](https://arxiv.org/html/2505.17937v2) (2025) | Near-identical food and theft mechanics, but no live humans | Closest mechanics; LLM-judged labels caused problems |
| [Deliberate Lab](https://arxiv.org/html/2510.13011) (Google) | Open platform for live human and LLM sessions with Prolific support | Copy its lobby and dropout patterns; do not fork it |
| [Karpus et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8219775/) (2021) | People returned trust to humans 75% of the time, to AI 34% | Theft is a direct exploitation measure |
| [Anwar & Georgalos](https://arxiv.org/abs/2603.15852) (2026) | One chat raised cooperation with GPT-5.2 from 49% to 84%, no penalty | Chat may erase the machine penalty; keep it |
| Mutzner, Yasseri & Rauhut (2026) | Online 4-player public goods game, 3 humans + 1 bot labelled human or AI, N=236, no chat; no label effect | Closest prior design; this project adds LLM seats, theft, a blind arm and varied composition |
| Godazgar, Mutzner & Yasseri (Nov 2026) | Group bargaining, N=2,234, all players human; those labelled AI earned about 18% less per round | A label penalty is live in 2026; the blind arm separates label from behaviour |
| Jiang et al. (2025) | Hybrid mini-societies with LLM bots, identity hidden or disclosed, N=975 | Disclosure manipulations with LLMs are feasible at scale |

## Ethics and research operations

**No human data before an ethics board of record approves the study.** As an independent researcher you cannot be the principal investigator on your own, and Prolific's 33.3% academic fee needs an institutional email (otherwise about 43%). A lab partner is therefore a requirement for human studies, not a nicety. Pursue your co-author's institution and a partner lab in parallel.

- **Recruitment:** Prolific, paid at least £6/$8 an hour with £9/$12 recommended, waiting time paid, never rejecting anyone because matching failed ([Prolific](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)).
- **Incentives:** a points bonus worth 50 to 100% of base pay, paid on the same scale whoever the opponents were, so payment cannot reveal the composition before the debrief.
- **Consent** names every LLM provider that receives participant chat.
- **Privacy:** pseudonymised data is still personal data under UK and EU law; chat is scrubbed before release. India's DPDP Act obligations are not yet researched and matter if the server or researcher is in India.
- **Fix the repo:** the v0 README calls the blind condition "a deception". With truthful-omission wording it is an omission, which the ethics application should still describe explicitly.

## Roadmap

**The critical path runs through work that depends on nobody else.** Human studies start only when a lab partner and an ethics board exist, because that dependency, not code or money, sets the timeline.

&#91;embedded content: roadmap · 7 phases with go/no-go gates\]

If phase 2's gate fails, stay agent-only and publish the agent study as a preprint or registered report.

## Budget and risks

**Claude Haiku 5.5 is the house agent; GPT-6 Astra is a small comparison arm.** At list prices ($0.10/$0.50 per million tokens for Haiku, $10/$50 for Astra) Astra is 100 times dearer ([Anthropic](https://platform.claude.com/docs/en/about-claude/pricing); [OpenAI](https://developers.openai.com/api/docs/models/gpt-6-astra.md)). Measured v0 prompts use about 650 input and 80 output tokens per decision, so an all-agent match is about 58k tokens.

| Per all-agent match | Tokens | Haiku 5.5 | GPT-6 Astra | Matches from 10M Astra tokens (if the credits are $100: about 119 / 41 / 38) |
| --- | --- | --- | --- | --- |
| v0 as measured | 58k | $0.008 | $0.84 | about 170 |
| v0 with low reasoning | 90k | $0.024 | $2.44 | about 110 |
| Long chat history every turn | 240k | $0.027 | $2.66 | about 40 |

If the credits are 10M API tokens, they fund an Astra arm of roughly 50 to 80 matches per condition in the agent-only study. They cannot fund Astra as the house agent of the human study, which would need 14 to 22M tokens. If they are ChatGPT workspace credits, they may not pay for API calls at all.

| Line | Phase 0 to 1 | Pilot (about 50 people) | Confirmatory (about 400 people) |
| --- | --- | --- | --- |
| Hosting | $0 to $6 a month | about $10 | about $30 |
| Haiku house agents | up to $20 | about $1 | about $3 |
| Participants (about $6 each incl. bonus and fee) | $0 | $300 | about $2,510 (about 418 paid sessions, allowing 4.5% replacements) |
| 20% buffer |  | $60 | about $500 |
| **Total cash** | **up to $26** | **about $370** | **about $3,050 (about $3,650 with an Astra arm)** |

Participant cost assumes a $3 base, a $1.50 average bonus and Prolific's 33.3% academic fee; confirm the fee before budgeting. Ask a partner lab for $5k to cover the upper sample or an Astra arm.

**Top risks:**

| Risk | Likelihood | Impact | Response |
| --- | --- | --- | --- |
| No ethics board or partner lab | High | Blocks human data | Agent-only study and registered report first; pursue two routes in parallel |
| Participants play through chatbots | High | Corrupts human data | Telemetry, paste block, no-AI request, sensitivity analysis |
| Identity leaks in the blind arm | Medium | Invalidates the main contrast | Fixed rounds, no status badges, chat at the reveal, timing classifier check |
| Credits are not API credits | Medium | Shrinks the Astra arm | Verify on day one; Haiku carries the study |
| One builder's time is the bottleneck | High | Delays everything | Agent-only work first; one phase at a time |
| A closer prior project exists | Low to medium | Weakens the novelty claim | arXiv cs.HC sweep before pitching |
| Agent behaviour swings with the prompt | High | Unstable model comparisons | One frozen, published prompt; hundreds of runs per cell |

## Sources

The full research report, with the panel's position papers, sits behind this proposal. Key sources:

- [Arechar, Gächter & Molleman 2018, online group experiments](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- [Piatti et al. 2024, GovSim](https://arxiv.org/abs/2404.16698)
- [CoopEval 2026](https://arxiv.org/html/2604.15267)
- [Karpus et al. 2021, algorithm exploitation](https://pmc.ncbi.nlm.nih.gov/articles/PMC8219775/)
- [Ishowo-Oloko et al. 2019, transparency and cooperation](https://doi.org/10.1038/s42256-019-0113-5)
- [Anwar & Georgalos 2026, chat and the machine penalty](https://arxiv.org/abs/2603.15852)
- [Mutzner, Yasseri & Rauhut 2026, Bounded Normative Equivalence in Human-AI Cooperation](https://arxiv.org/abs/2601.20487)
- [Godazgar, Mutzner & Yasseri 2026, The cost of being seen as AI in group bargaining](https://arxiv.org/abs/2611.34322)
- [Jiang et al. 2025, Humans learn to prefer trustworthy AI over human partners](https://arxiv.org/abs/2507.13524)
- [Jones & Bergen 2025, Turing test](https://arxiv.org/html/2503.23674)
- [Time to Talk 2025, LLM agent in Mafia](https://arxiv.org/html/2506.05309v2)
- [Jannai et al. 2023, Human or Not](https://arxiv.org/abs/2305.20010)
- [Deliberate Lab](https://arxiv.org/html/2510.13011)
- [Veselovsky et al. 2023, crowdworker LLM use](https://ar5iv.labs.arxiv.org/html/2310.15683)
- [Charness, Samek & van de Ven 2022, deception norms](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)
- [BALROG 2024, text vs image agents](https://arxiv.org/html/2411.13543v1)
- [Maehigashi et al., appearance and trust](https://arxiv.org/pdf/2202.01077)
- [Wong 2011, colour-blind palette](https://nature.berkeley.edu/garbelottoat/wp-content/uploads/nmeth.1618.pdf-WT.pdf)
- [Vercel function limits](https://vercel.com/docs/functions/limitations), [Fly.io Free plan](https://fly.io/changelog/introducing-the-free-plan.md), [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Render free tier](https://render.com/docs/free)
- [Prolific multiplayer study rules](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific), [Prolific pricing](https://researcher-help.prolific.com/en/articles/445239-what-is-your-pricing)
- [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), [GPT-6 Astra model page](https://developers.openai.com/api/docs/models/gpt-6-astra.md)
