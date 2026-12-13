# Kingdom playtest: can an LLM agent play it from the written rules?

**Short answer: yes, with no illegal moves.** I won one match, came second in another to a coronation, and finished as the top king in an invasion that the lord won. The rules text is enough to play legally. It is not enough to play well. Three gaps decided the outcomes, and all three come from the information or signal design rather than from rule comprehension:

1. The observation hid who supported whom.
2. Wave 1 has no signal a bot can read for "back me here".
3. The invasion text contradicts what the engine does in Era 3.

The invasion did not happen in normal play, because a rational player cancels it with one free raid.

## Setup

| Item | Value |
| --- | --- |
| Rules source | `review/proposal_rev98.md`, "Kingdom ruleset" and "Communication" sections only |
| Config | `CONFIGS_LORD['wave1-lord']` + `incursionSeek`, `incursionLeavesWithBridge`, `troubleMode:'random'` |
| Harness | `/tmp/playtest/play.mjs` (copy in `playtest_logs/harness/`). `node play.mjs <dir> new <seed> <bots…>`, `show`, `act '<json>'`. The state is replayed from the seed plus my moves. Bots get `observe(s,i)` exactly as in `match_v1.js` |
| Observation | Agent format from `kingdom_rules_v1.md` §10.1: header, king table (public records, stances), 9×9 grid with owner, terrain and fortified mark, FORT, BOUNTY, THRONE/CROWN, PACTS, OFFERS TO YOU, NOW flags, LORD line, this round's troubles, last-round events, LEGAL line. It hides bot names, other kings' offers and other kings' invalid moves. Fizzles are shown only to their author |
| Matches | M1 seed 101: me, diplomat, raider, expander. M2 seed 202: me, turtle, diplomat, betrayer. M2b: a fork of M2 at R10 where I kept the peace so the invasion could be tested |
| Logs | `playtest_logs/match1.md`, `match2.md`, `match2b_invasion.md` hold the per-round reasoning. `*_actions.txt` hold every king's revealed actions. `*_game.json` and `*_moves.log` allow an exact replay |

**Contamination, stated plainly.** Building the harness meant reading `normalize`, `legalClaim`, `observe`, `beginRound` and the first block of `step`. I also saw some config keys (`villageNeutralClaimable`, `napLength 4`, `napExclusive false`). I never read the bot code or future state. I also knew the bot types from the brief, which a real player would not. Even so, I fell into the pact-timing trap in M1 R5. I had read that code and still missed it.

## Results

| Match | Rounds | End | Final Prestige | My rank |
| --- | --- | --- | --- | --- |
| M1 | 24 | Prestige after R24. No invasion (16 fights); no Incursion card drawn | **me 37**, raider 34, diplomat 33, expander 24 | **1** |
| M2 | 22 | **Coronation of K4 (betrayer)** at R22. No invasion: my R10 raid was the table's first fight | betrayer 27, **me 21**, diplomat 21 (I won the tie-break), turtle 10 | **2** |
| M2b fork | 24 (15 played after the fork) | **Lord wins: he holds the Throne at R24.** Rank bonuses halved | **me 30**, diplomat 26, betrayer 19, turtle 18 | 1st of the kings |

**Effort.** One tool call per round: 24 (M1), 22 (M2) and 15 (M2b) act calls. On top of that, about 13 calls went to building the harness, 3 to patching it during M1, and about 8 to logs and this report. That is roughly 85 calls in total. Observations were 1.2 to 2.0k characters, about 300 to 500 tokens.

**Illegal or fizzled actions sent: 0.** The LEGAL line made illegal claims, raids and fortifies impossible to send by accident. Wasted actions are a separate matter:

| Kind | Count | Where |
| --- | --- | --- |
| Accidental betrayal | 1 | M1 R5. K4 accepted my R4 pact offer at the start of R5's resolution, so my R5 attack on K4 counted as betrayal and also failed |
| Conquest into a same-round Fortify | 2 | M1 R5 and R9 |
| Support for a king who did not claim | 2 | M1 R11, M2 R12 |
| Rival-claimant bounce on E5 or a lord tile | 7 | M2 ×4, M2b ×3 |
| Desertion from my own upkeep miscount | 1 | M2b R16 (lost E4) |

## Did I understand the rules from the text alone?

**Mostly, yes.** Contest math, upkeep, caps, eras, Throne Prestige, coronation and the invasion trigger were all clear enough to plan around. My Prestige projections came out right to within 2 points.

Where the text was ambiguous or silent:

| # | Round | Gap | How I found out |
| --- | --- | --- | --- |
| 1 | M1 R1 | Wave 1 removes Court. Can a neutral village be claimed? | LEGAL listed D3 (and config, see contamination) |
| 2 | M1 R2 | How is a grain cache or gold vein collected? Once, or every round while held? | Inferred from Grain totals: every round while held |
| 3 | M1 R4 | NAP: the full ruleset says "until the era ends; one at a time", wave 1 says "a 4 round pact". Can I hold two at once? Does a 4-round pact satisfy "kept 4 or more rounds"? | Yes to both, from the scores |
| 4 | M1 R5 | When does an accepted offer become active relative to my own action that round? | By betraying by accident |
| 5 | M1 R6 | When are the caps applied? Grain shows 14 and 15 against a cap of 12 | Unresolved; caps seem to apply at income |
| 6 | M1 R8 | Does the castle count toward "1 Prestige per 2 tiles"? | Yes, from era scoring |
| 7 | M1 R11 | Can a king without a pact support from any distance, or only from an adjacent tile? | Not tested; the text only says partners can support "from anywhere" |
| 8 | M2 R15 | Mercenaries: how long do they last, and are they one-shot? | Unresolved; bots held them without using them |
| 9 | M2b R13 | Does Comet ("attackers win ties") apply against the lord? | Yes: I took E4 2v2 |
| 10 | M2b R17–19 | Does the Era 3 tie rule apply against lord tiles? | **Yes.** A lone king took F7, G6, G7 and G8 2v2. This **contradicts** the invasion text: "A lone king attacks at 2, so one king alone cannot take a lord tile without luck" |
| 11 | M2b R22 | Every personal curse "has counterplay", but the text gives one only for Bandit Raid | I guessed Fortify against Peasant Revolt; it worked |
| 12 | M1 R23, M2b R24 | In R24, does upkeep or desertion resolve before or after final scoring? | Unresolved |
| 13 | M2b R16–18 | How strong are Drought and Plague, and how does scarcity interact with Era 3 upkeep? | Unresolved. "A king squeezed by scarcity can still afford to fight back" does not hold for a 10+ tile king: income 3 against upkeep 6 in Era 3 |
| 14 | M1 R24 | A pact shown as running "to R26" in a 24-round match | Cosmetic |

## Observation-format problems that would trip a real LLM agent

1. **Other kings' Support, Harvest and Wait were invisible** (found in M1 R19). The event feed only showed claims, fortifies, raids and pacts. The support graph *is* the coalition structure. Without it I could not tell that K3 had backed my Throne claims, or that K3 and K4 had both backed K2 against me. Claim events also do not name supporters, although lord-tile events do. *I patched this* with an "ACTIONS LAST ROUND" line and a `history.mjs` viewer; the §10.1 sketch already has this in its LAST line. **Fix:** put every king's revealed action, supporters included, into the observation.
2. **My own outstanding offers were not shown, and LEGAL did not star tiles of a king who might accept this round.** This caused the accidental betrayal. *Patched* with a "YOUR OFFERS PENDING" warning. **Fix:** list pending offers, and star the affected targets "breaks pact if accepted".
3. **Silent declines.** A refused or unanswered offer leaves no trace, although the proposal says offers are "accepted or declined at the next reveal".
4. **Invasion information is missing.** There is no lord tile count against his 15-tile win, no flag saying scarcity is on (caps 6/4, halved income), and no list of lord tiles that have already paid credit.
5. **SUPPORT in LEGAL is just `{tile,king}`.** It should list valid (tile, king) pairs, for example the tiles a supporter can reach and partner tiles reachable from anywhere.
6. **Things that worked well.** The 9×9 grid with A–I/1–9 labels caused no coordinate confusion across about 60 decisions. Observations are small (300–500 tokens), so 24 rounds plus the rules fit easily in one context. The crown count and named lord targets made the two-round warnings usable.

## Social behaviour: did play produce what the design intends?

- **The invasion was not reached in normal play.** M1 had 16 fights without anyone trying. In M2, the peaceful table, I raided K4 in R10 because that was plainly the winning move. The raid is free. My stores were capped, so the loot was wasted and only the token mattered. The bot I robbed offered me a NAP the very next round. One raid cancels the invasion and costs the raider nothing. The threat does push someone to break the peace, which is its intended effect. But a single opportunist resolves it cheaply, and no peaceful table will survive to R13 with a goal-seeking agent at it.
- **Could I organise anyone against the lord? Only by accident.** In the fork, kings did band together against him (K4 backed K3 on F5) and made 9 captures of lord tiles (7 distinct tiles). Eight of the nine were a lone king winning on a tie: 2 under Comet and 6 in Era 3. The text says that is impossible. No king touched the Throne after R17, so the lord won. My one real chance came in R17: K3 supported me *at the Throne* while I was claiming D6, so the three-king attack the rules call for was there and I missed it. Kingdom contraction (scarcity plus Era 3 upkeep, desertions to neutral) also cut every king off from the centre.
- **Pacts and signals mattered little.** NAPs earned me +1 per era for free; bots offered them to everyone, every round. Stances, pings and gestures have no game effect, and bots do not read them. Wave 1 cuts the joint-claim pact, so there is **no channel for saying "back me at E5 this round"**. The result was six missed handshakes across the matches, in both directions. Bots supported me when I did not claim (M2 R16, M2b R17), and I supported bots that did not claim (M1 R11, M2 R12). **This decided M2.** In R22 one SUPPORT for K3 would have beaten K4 3v2 and stopped the coronation. I guessed K3 would not claim, we bounced a fourth time, and K4 was crowned. For the human–AI study this is the most important finding. As built, the signals-only cell gives coordination nothing to work with. A readable "Help here / Target" ping, or restoring the one-round joint claim, would turn this into a solvable coordination problem.
- **In Era 3 the Throne is a carousel.** A fortified holder (2) loses to a lone attacker (2) on the tie rule, so fortifying the Throne is pointless without a defending supporter. Who holds it comes down to the rival-claimant bounce and to who supports whom. Coronation only happened when bots happened to align (K4 in M2).

## Interesting decisions versus obvious ones

**Interesting** (real trade-offs, informed by reading the public history):

- M2 R10: whether to let the invasion happen. I chose to raid.
- M1 R11/R14 and M2 R12: support a rival to break the leader's Throne run, or claim myself.
- M1 R19, M1 R24 and M2 R22: predicting from the action history whether the diplomat would co-claim. I was right in M1 and wrong in M2 R22, which cost the match.
- M2b R13/R17: testing whether the tie rules apply against the lord.
- M2b R20: declining to support my closest rival against the lord, which is rank-maximising and coalition-destroying.

**Obvious or mechanical:**

- Era 1 expansion: farm, village, the path to the Royal Mine. My openings in both matches were identical.
- Gold all game: it hit its cap by R3–R4 every time and its only sink is Fortify.
- Harvest when broke.
- Fortify a tile the lord names.
- Accept every NAP.

Resource caps were hit so early that conquest at 2 Grain was effectively free. Economy only became a real constraint in Era 3 and under scarcity.

## Top 10 findings

1. **Text alone is enough to play legally.** I sent 0 illegal or fizzled actions in about 60 decisions, but only because the LEGAL line exists. Keep it, and add support pairs to it.
2. **The observation must show every king's revealed action, supporters included.** Without it the coalition structure is invisible. Patched in the harness.
3. **There is a pact-timing trap.** An offer accepted this round activates before actions resolve, so attacking a king you offered a pact to last round is betrayal. Show pending offers and star the affected targets.
4. **Wave 1 has no readable coordination signal.** Six missed support handshakes followed, and one decided M2 by coronation. Restore a joint claim, or make a "Target/Help here" ping meaningful to bots.
5. **One free raid cancels the invasion.** In normal play it never fired; at a peaceful table a goal-seeking agent kills it at no cost. Decide whether that is the intent. If it is not, make a raid cost something (its loot is wasted at the caps).
6. **The invasion section contradicts the engine.** In Era 3 and under Comet a lone king takes lord tiles on a tie (8 of the 9 lord-tile captures in M2b were lone tie-wins). Either fix the text or exclude ties against the lord.
7. **Scarcity plus Era 3 upkeep collapses kingdoms** to about 6 tiles. Harvest every round only breaks even, desertions sever every king from the centre, and the lord kept the Throne uncontested from R18. "Can still afford to fight back" is not true for large kings.
8. **The Era 3 Throne cannot be defended alone.** Fortify is worthless against a lone attacker. Holding depends on rival bounces and supporters, so coronation is kingmaking by whoever supports.
9. **Gold has no meaningful use in wave 1.** It hit its cap by R3–R4 every match, and its only sink is Fortify, so Fortify became free and conquest was effectively free once Grain capped.
10. **About a dozen rules gaps need one line each:** cache collection, cap timing, the castle counting as a tile, the NAP count and condition, support range, Mercenaries duration, curse counterplay, R24 upkeep versus scoring order, Drought and Plague size, the invasion info lines (lord tile count, scarcity flag, credited tiles), and visible declines.
