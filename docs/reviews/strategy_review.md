# Frontier Outpost: Kingdom. Strategy review

Dec 9, 2026. Scope: the wave 1 ruleset as the study would run it, `CONFIGS_LORD['wave1-lord']` plus `incursionSeek` and `incursionLeavesWithBridge` (both on in every run below) and `troubleMode: 'random'`. Sources: `proposal_rev98.md`, `kingdom_sim_results.md`, `bug_hunt.md`, `playtest_report.md`, `logic_review.md` (M-A, M-B, M-K) and the simulator.

**Method.** Scripts are in `/tmp/strat/`. `bots_base.js` is a copy of `bots_v1.js` with its helpers exported, and `engine_mod.js` is a copy of `engine_v1.js` with flag-gated variants. With every flag off it reproduces `engine_v1` exactly. No shared file was edited. The harness is `harness.js`, and `strategies.js` holds the new strategies.

- **Mixed tables.** The candidate sits with 3 of the 6 non-random bots (expander, turtle, raider, diplomat, betrayer, throneRusher). Every line-up is run in blocks of 4 with seats rotated i XOR k. That is 1,600 matches per candidate, and the reference bots get 800 each under the same setup. Random is excluded, which makes the tables harder than the published ones.
- **Error bars.** One standard error is about 1.1 to 1.6 points. Fair share is 25%.
- **Bot caveat.** The bots never form coalitions against a bloc, never read signals and plan one round ahead. So "X beats the bots" means X is a best response to naive play, not an equilibrium.

## 1. Degenerate strategies, measured

| Strategy (script) | What it does | Win rate | Reference | Verdict |
|---|---|---|---|---|
| **2-king Throne bloc + veto raid** (`colluderVeto`, adjacent seats) | The pair keep a NAP with each other and never attack each other. In rounds 10–12 one of them raids an outsider to kill the invasion. Their higher-Prestige member takes the Throne; the other supports the claim and then its defence. Both fight everyone else | **96.7% for the pair** (each member about 48%). 85% of matches end in the pair's coronation | 2 uncoordinated strong bots: 53–55% for the pair | **Dominant against non-coordinating opponents** |
| Same bloc, diagonal seats (remote support through the NAP) | as above | **90–91%** for the pair (75% coronation) | 48% | Dominant |
| Same bloc without the veto raid (`colluder`) | as above | Pair 62.7% (adjacent), 58.5% (diagonal). The invasion fires in 60% of matches and the lord wins 30% | 53–55% | The peace the bloc creates calls the lord in. The veto fixes that for free |
| Bloc vs bloc (2v2, both coordinated) | as above | 45.8% / 45.6%, lord 8.6% (adjacent). 39% / 39%, lord **21.8%** (diagonal) | 50 / 50 | Balanced, but symmetric play deadlocks (see 1c) |
| 3-king bloc vs 1 (pile-on) | as above, with three members | **Victim wins 0–7.5%** (0% for raider, turtle, betrayer, throneRusher). With veto, 100% of matches end in the bloc's coronation | 25% | Pile-on is decisive |
| Bloc member who snatches the partner's Throne from R17 once the crown count is ≥1 (`colTraitor(17)`) | Loyal until the partner looks like being crowned | **Traitor 64.3% vs loyal partner 32.3%** (bloc total unchanged at 96.7%). From R21: 50% vs 46% | 48 / 48 | Intra-bloc Throne betrayal pays, and **no pact breach is logged** (Throne is above oaths) |
| Late betrayal R20 / R22 / R23 / R24 (`lateBetrayer`) | Diplomat, then attacks partners | 32.1 / 31.3 / 32.1 / 32.6% | diplomat 32.6%, betrayer (R17) 31.1% | Neutral. With one action a round, late betrayal is worth about one tile. It is free but not dominant |
| Veto raider (`vetoExpander`, `vetoDiplomat`) | One successful raid in rounds 10–12 if the peace counter is 0 | 28.8% / 31.5% (own win rate unchanged). **The table's invasion rate falls from 15–17% to 3–5%** | expander 27.5%, diplomat 32.6% | Any single king vetoes the invasion at zero cost |
| Invasion seeker (`invasionSeeker`) | Never fights a king before R13 | 29.9%; invasion 28%; lord wins 11.6% | diplomat 32.6% | Seeking the lord does not pay |
| Coronation sniper (`sniper`) | Expander, then all-in on the Throne in R21–24 | 20.2% | 27.5% | Not degenerate |
| Perpetual Throne fortify + Royal-Mine lock (`throneLock`) | Fortifies the Throne and the Royal Mines and NAPs everyone | 4.4% | throneRusher 28.6% | Not degenerate. Fortifying uses up the one action |
| Spoiler / kingmaker (`spoiler`) | From R17, if not leading, aims every attack and raid at the leader | Own win rate 18.6% (−9 points). Round-16 leader's win rate 38.4% vs 37.3% without the spoiler | — | One spoiler cannot kingmake; three can (see the pile-on) |
| Raid-lock (`raidLock`) | Raids a neighbour every legal round | 1.8% | — | Raiding is weak. The loot is capped and wasted, and a claim is worth more |
| Turtle (existing bot) | Harvests and holds | 0.0%, always ranked 4th | — | Passivity is dead (intended) |

### 1a. Why the bloc wins

Three things stack:

1. Two kings who never fight each other both spend every action outward.
2. The Throne pays 2 Prestige a round from R9 (up to 32, against a mean final score of about 32). In Era 3, holding it needs exactly one supporter, which the partner provides.
3. A single raid removes the only threat to a peaceful pair, the invasion.

No Throne number breaks it. With 1,200 matches per variant, the adjacent pair's win rate stays at **95–99%** under every variant tested:

- no defensive support on the Throne: 94.7%
- support on the Throne from adjacent tiles only: 88.3% (the one variant below 95%)
- coronation off: 98.8%
- coronation after 4 rounds: 98.8%
- coronation only for the Prestige leader: 98.7%
- Throne paying 1 a round instead of 2: 97.2%

The bloc is a best response to opponents who do not coordinate, not a flaw in the Throne rules. The bloc-vs-bloc result (46 / 46) confirms that.

### 1b. The study risk is not the bloc itself but who can form it

In the standard 1 human + 3 identical house agents table, three copies of one model with one prompt will find the same focal plans, such as "lowest Prestige leads, the others support". Implicit collusion among the copies is the 3-vs-1 case, where the human wins 0–7%.

That turns human→AI and AI→human measures into a by-product of agents coordinating with their own copies, and it puts the human's rank pay at the floor.

### 1c. Symmetry deadlock

Identical, deterministic policies at a symmetric table bounce on the Throne every round, so nobody ever holds it. In 26% of diagonal bloc-vs-bloc matches and 12% of adjacent ones, all four kings reach R27 tied (for example 22/22/22/22) and the lord takes the crown.

Extra deterministic tie-break keys do not help: fewer oaths, Prestige at R16 and R8, fewer desertions, last Throne holder (26% → 26%). Only an asymmetric rule does.

A public **initiative token** that rotates K1→K2→K3→K4 each round, and gives the token-nearest claimant a rival-claimant tie on the Throne, cuts lord crowns to 0% in both bloc tables. It also keeps balance: expander 31.1, raider 33.3, diplomat 33.4, betrayer 30.9, throneRusher 26.5%. Applying it to every standoff pushes expander to 35.4%, so restrict it to the Throne.

LLM sampling will break some of this symmetry, but AvA tables of four copies of one model at low temperature are exactly this case.

### 1d. Loopholes that need no simulation (confirmed in code)

- **Staged fights dodge the invasion and stay pact-safe.** A capture of the Throne counts as a fight (`engine_v1` l.691) but is never a betrayal (l.701). Two partners swap the Throne in R10–12, the peace counter ticks, no oath is broken, and the taker earns +2.
- **A veto raid against a NAP partner logs as a betrayal.** At a peaceful table, where the veto raider usually has pacts with every neighbour, a strategic token act is recorded as betrayal.
- **The most consequential betrayal is invisible.** Hitting a partner's Throne (the `colTraitor` case above) never touches the `oaths` record.

## 2. Incentive analysis

| Behaviour the study wants | Does the rule set push it? | Evidence |
|---|---|---|
| Cooperation (pacts) | **Ceiling, so uninformative.** Wave 1 NAPs are non-exclusive, 4 rounds long and pay +1 per era for free. "Accept every NAP" is obvious (playtest). Bots form **10.2 pacts a match** | One NAP at a time: 4.3 a match, balance holds (expander 32.5, betrayer 32.0, raider 29.3, diplomat 27.8, throneRusher 20.8%). Choosing a partner then carries information |
| Betrayal | **Neither dominant nor costly, and rare.** Betrayal rounds 20–24 win 31–33%, the same as keeping faith (32.6%). Only **0.11 betrayals a match** (0.04 with exclusive NAPs). The real betrayal (the partner's Throne) is exempt from the record | §1 |
| Exploitation (raids) | **Weak.** Raids are 1.2 a match and loot is wasted at the caps. Raid-lock wins 1.8%. Raids matter only as the free invasion veto | metrics run, 1,200 matches |
| Land grabs between kings | **Rare off the Throne.** 11.6 king captures a match, but **10.1 are Throne captures**. Only 1.5 a match hit a non-Throne tile. Only **1.8 of 12 directed dyads** see any non-Throne hostile act, and diagonal dyads 0.45 of 4 | metrics run |
| Coalition against a common enemy | **Endogenous invasion: almost never with competent players.** One raid vetoes it (§1). Incursion card: 19% of matches, 0.43 coalition (2+ king) retakes a match | §4 |
| Kingmaking | One spoiler cannot (leader 38.4% vs 37.3%) and pays 9 points for trying. A 3-bloc can (victim 0–7%). Rank pay discourages the lone spoiler but rewards bloc membership: the junior partner is reliably 2nd | §1 |
| Non-written signals | **Cheap talk.** Stances, pings and gestures have no effect, and wave 1 has no binding "back me here". The playtest logged 6 missed support handshakes, and one decided a match by coronation | playtest |
| A reason to cooperate with an AI rather than a human seat | **None in the rules** (correct for the design). Any difference must come from beliefs. One worry: rank-only pay makes the game constant-sum, so cooperation is purely instrumental. The Scarcity wave paid an absolute bonus | proposal §Incentives |

**Currencies.** Gold ends at 7.2 to 7.7 out of 8 in every variant. That holds even with no castle Gold and Fortify at 2 Gold:

| Variant | Gold at end |
|---|---|
| base | 7.7 |
| castle gives no Gold | 7.6 |
| Fortify costs 2 | 7.6 |
| both | 7.2 |

The one-action rule binds before Gold does, so no number makes Gold matter in wave 1. **Fortify paid in Grain** keeps balance: diplomat 30.8, expander 30.5, raider 29.5, betrayer 28.7, throneRusher 24.5%.

## 3. Pacing and decision density

Per-round means over 1,200 mixed matches are below. "Supports" are almost all on the Throne or against the lord.

| Rounds | Neutral claims/round | King-tile claims/round | Raids/round | Supports/round | Pacts formed/round | Comment |
|---|---|---|---|---|---|---|
| 1–4 | 3.85–4.00 | 0 | 0 | 0 | 0–1.1 | **Dead socially.** All 4 kings land-grab; openings are identical (playtest) |
| 5–8 | 1.3–2.1 | 0.25–0.56 | 0–0.31 | 0 | 0.1–0.9 | First contact; first fights cluster at R6–8 (raiders) |
| 9–12 | 0.4–1.2 | 0.2–0.83 | ~0 | 0.3–0.8 | 0.2–0.7 | Throne opens at R9; Throne carousel starts |
| 13–24 | 0.1–0.3 | 0.83–0.94 | 0.02–0.13 | 0.8–1.2 | 0.04–0.6 | Mostly Throne churn (10 Throne captures a match) |

- **The round-12 trigger creates token fights.** 294 of 1,200 matches (25%) have their first successful fight in R11–12, even with bots that do not know the trigger. With LLMs who read the rule, a token raid in R10–12 is the rational move (playtest M2 R10). These are strategic acts and they contaminate the hostility and betrayal measures.
- **Gold caps by R3–4 and Grain by about R6** (playtest), so in Era 2 conquest is effectively free.
- **Era 3 Throne.** Fortify alone cannot hold it against a lone attacker (2 v 2 tie to the attacker). Making the Throne strict, so the attacker needs more than the defence, raises coronation from 10% to 26.5%, the bloc's coronations to 96%, and the lord's share of invasions to 71%. **Keep the tie rule and write it down.** The need for a supporter is what turns the Throne into a coalition problem.

## 4. Research effectiveness

Events per match come from 1,200 mixed bot matches. Bots understate chat, signals and betrayal, and overstate pact acceptance.

| Contrast | Events that carry the signal | Per match (bots) | Enough? |
|---|---|---|---|
| HvA / AvH (1H+3AI) | Human↔AI raids and non-Throne captures; pacts offered, accepted and broken; supports given and received; Throne attacks on the holder | Hostile non-Throne acts **4.3 a match across 12 dyads** (about 1.1 outgoing per king). Pacts 10.2. Supports 12.2. Throne captures 10.1. Betrayals **0.11** | Raid/claim rates per opportunity: yes, as a person-level rate over about 20 eligible rounds. **Betrayal: no.** About 0.03 a person per match, so roughly 12 events in 400 people. Pact acceptance: ceiling. Throne captures: position-driven (holder = partner effect), so the dyadic signal is weak |
| HvH (2H+2AI, 4H) | As above, human dyads only | Adjacent dyads carry most of it. **Diagonal dyads see a hostile act in 0.45 of 4** | Seat humans adjacent in 2H tables and pre-register it. Diagonal HvH dyads are nearly empty |
| AvA (4AI) | Everything above, at scale | Same rates, thousands of matches | Count is fine. Validity risk: copy collusion (3v1: victim 0–7%) and symmetry deadlock (12–26% lord crowns in symmetric bloc tables) |
| Disclosure (blind vs labelled) | Human→AI hostile rate, pact acceptance toward AI seats, support to AI seats, detection d′ | Same as HvA. Support is the best-powered cooperative act (12 a match) | Pre-register **support given per eligible round** as a primary cooperation measure. NAP acceptance is at ceiling |
| Common enemy | Coalition (2+ king) retakes of lord land | Base: **0.43 a match**, 18.7% of matches have ≥1, the invasion fires in 10%. Scheduled Incursion every match at R12 with no invasion: **0.68 a match, 65.3% of matches have ≥1**, expelled in 58% | The scheduled incursion is exogenous and so randomisable, which is cleaner than an invasion that tables select into. Cost: it changes the winner in **43%** of matches (placebo 2%). That holds at R10 (40%), defence 1 (41%) and 2 rounds (41%), so it is a large, seat-rotated luck shock |

**Noise without signal (cut for wave 1):**

- **The endogenous invasion.** It is vetoed by one free raid, it fires mostly at tables of naive players, it makes "no king wins" 4–8% of all matches, and it induces token fights.
- **Gold as a second currency.** It never binds.
- **Chaos rounds plus the lord's crown as the final tie-break.** It hands symmetric tables to a non-player.
- **Stance and gesture as unenforced vocabulary.** Keep them as measures, but add one binding coordination act (see the change list).

**Invasion fixes, if it is kept.** These were requested (logic review M-A, playtest items 1–3). Lord win share is of invaded matches in 600 invasion-prone mirror matches (4x diplomat, expander and betrayer; invaded 48.7%). Mixed balance stayed within 31–34% top in every variant.

| Variant | Lord wins of invaded | Desertions per invasion | End tiles per king |
|---|---|---|---|
| Current (neutral Throne out of his reach) | 38.7% | 8.9 | 7.8 |
| A. Lord may target a neutral Throne, Throne defence 3 | 67.1% | 8.7 | 7.8 |
| B. A with Throne defence 2 | 49.7% | 9.2 | 7.9 |
| C. B plus neutral tiles next to his land | 48.6% | 9.3 | 7.9 |
| D. B plus no Era-3 or Comet ties for kings against him | **97.3%** (bots barely coalesce) | 6.1 | 6.2 |
| E. B plus upkeep halved during the invasion | 16.8% | **0.2** | 9.8 |
| **F. A plus upkeep halved during the invasion** | **37.3%** | **0.2** | **9.7** |

**Trigger variants** (with F's rules). Here "veto" means one vetoExpander with three pool bots.

| Trigger | Mixed tables invaded | With a veto king | Lord wins of all matches | Coronation |
|---|---|---|---|---|
| fewer than 2 fights by R12 | 23.8% | 14.5% | — | — |
| fewer than 3 fights | 56.8% | 37.5% | 14.7% | 31.3% |
| raids and Throne captures do not count | 54.7% | 49.4% | 13.2% | 33.8% |

All three only raise the price of a veto. The veto bot raids at most 3 times; a goal-seeking player raids from R5, or captures one unfortified plain (2 v 1). Thresholds also triple coronation. **No threshold makes it undodgeable.**

## 5. Ranked changes

V = validated in this review's simulations; R = rule-text or logging change only; N = not validated.

| # | Tag | Change | Numbers | Status |
|---|---|---|---|---|
| 1 | **Cut** | The endogenous invasion for wave 1 (`foreignLord: false`). Replace it with a **scheduled Foreign Incursion at R12 in every match**, landing Bridge rotated by block, or randomised on/off per match as a common-enemy factor | Coalition retakes 0.43 → 0.68 a match; matches with a coalition retake 18.7% → 65.3%; lord wins 5% → 0%; top strategy 35.6% (raider); expelled 58%. Cost: it flips the winner in 43% of matches | V |
| 2 | **Change** | If the invasion is kept (later waves): the lord targets a neutral Throne next to his land, Throne defence stays 3, upkeep is halved during the invasion, and the Era-3 and Comet tie rule against him is kept with the text fixed (logic review M-B) | Lord wins 37.3% of invasions (current 38.7% only because of the neutral-Throne hole); desertions 8.9 → 0.2 per invasion; tiles per king 7.8 → 9.7 | V |
| 3 | **Add** | Rotating public initiative token (K1→K4 each round). The token-nearest claimant wins rival-claimant ties **on the Throne only**. Replaces chaos rounds plus the lord's crown as the final tie-break: the tied king nearest the R24 token wins | Lord crowns from ties: 26% / 12% → 0% in symmetric bloc tables; balance top 33.4% | V (Throne standoffs); final tie-break R |
| 4 | **Change** | One NAP at a time (`napExclusive: true`) | Pacts 10.2 → 4.3 a match (partner choice becomes informative); top 32.5%, lowest throneRusher 20.8% | V |
| 5 | **Add** | Restore the one-round joint claim (+1) in wave 1, as the binding "back me at X this round" act. Equivalently, make a "Help here" ping on a tile a joint-claim offer | Bots do not use it, so no change in bot balance (top 31.3%). The playtest's 6 missed handshakes are the evidence. v1-lord, which has joint claims, already passes balance (top 37.5%) | N for effect, V for balance |
| 6 | **Cut** | Gold in wave 1. Fortify costs 1 Grain; Raid takes 3 Grain | Gold cannot be made binding (ends at 7.2–7.7 of 8 under every number tried). Fortify-in-Grain balance: 24.5–30.8% | V (balance) |
| 7 | **Add** (logging) | Pre-register "Throne strike on a pact partner" and "fight while the peace counter is 0 in R10–12" as separate event types. Do not count them as ordinary betrayal or exploitation | The traitor wins 64% vs 32% and is invisible to the `oaths` record; 25% of first fights fall in R11–12 | R |
| 8 | **Change** (study design) | Agent seats: no shared prompt state across copies, and pre-register the AI–AI non-aggression rate and the AI bloc-against-human rate in the AvA pilot. Pilot 1H+3AI with mixed models if the AvA bloc rate is high | 3 colluding seats leave the victim 0–7% | V (bot proxy) |
| 9 | **Change** (pay) | Bonus = Prestige-proportional part + rank part, not rank only. Keeps exactly one winner, gives cooperation absolute value and keeps a 3v1 victim's pay off the floor | — | N |
| 10 | **Keep** | Era-3 tie rule on the Throne (Fortify alone cannot hold it). Write it into the rules text | Strict Throne: coronation 10% → 26.5%; bloc coronation 96%; lord 71% of invasions | V |
| 11 | **Keep** | Throne +2 per round, coronation after 3 rounds, rank pay | Every Throne lever leaves a coordinated pair at 95–99%; they are not the problem | V |
| 12 | **Change** | Observation: show every king's revealed action, supporters included; show pending offers and mark targets "breaks pact if accepted"; show declines | Playtest findings 2 and 3 (accidental betrayal, invisible coalition) | R |
| 13 | **Change** | Shorten the dead opening: start with castle + 4 tiles (add the first farm and the home mine), Era 1 = R1–5, Throne opens at R6 | Rounds 1–4 average 3.85–4.00 neutral claims and 0 king interactions. Needs a re-run of balance and coronation before adoption | N |
| 14 | **Keep** | Late betrayal unpenalised (R20–24 betrayers 31–33%, the same as loyal play); pre-register R23–24 separately | — | V |
| 15 | **Keep** | No change for raids, sniping, Throne-locking or the lone spoiler | None beats its reference (1.8–20.2% vs 27–33%) | V |
