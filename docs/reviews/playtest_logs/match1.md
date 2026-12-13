# Match 1 — seed 101 — seats: K1 = me (LLM), K2 diplomat, K3 raider, K4 expander
Config: wave1-lord + incursionSeek + incursionLeavesWithBridge + troubleMode random. Harness: /tmp/playtest/play.mjs (state replayed from seed + my moves).
Observation R1 ~1.6k chars (~400 tokens).

## R1
Read: my quadrant is A1-D4; neighbours K2 (bridge E2) and K4 (bridge B5); K3 opposite. Income 3 Grain 1 Gold, upkeep floor(2/2)=1.
Unclear from rules: in wave 1 Court is removed, so can a neutral village (D3) be claimed like a plain? Text never says. Will watch LEGAL once adjacent.
Decision: CLAIM C1 (farm, +1 grain/round). Signal: NAP offer to K2 (my bridge neighbour) for the +1 Prestige.

## R2
K2 offered NAP the same round I offered it (o2). Accept. Bounty "D2 +2 grain to R4" appeared: rules say caches/veins appear but never say how one is collected (enter the tile? hold it at round end? per round or once?). Guess: hold it. D2 is also my path to village D3 and bridge E2.
Decision: CLAIM D2, accept o2.

## R3
LEGAL now lists D3, so neutral villages ARE claimable for 1 Grain in wave 1 (answers R1 question, but only via LEGAL, not the rules text). Every bot took its village last round; I am behind on villages. Gold Strike put me at 9 Gold > cap 8; wave 1 gold sinks are only Fortify, so gold is nearly useless for me. NAP K1-K2 active to R5.
Decision: CLAIM D3 (village: +1 Grain +1 Gold, +1 Prestige per era end).

## R4
Grain 12 (cap) - the D2 cache apparently paid (+2), confirming "hold the tile" (inferred, not stated). Bots are racing to the Royal Mines ring (F4, F6, D6). Throne opens R9; I need D4 then D5/E4.
Rules question: full ruleset says NAP is "until the era ends; one at a time", wave-1 table says "a 4 round non-aggression pact" and drops "one at a time"? Unclear whether I can hold NAPs with two kings. Testing it: offer NAP to K4 while in NAP with K2.
Decision: CLAIM D4; signal NAP to K4.

## R5
K4 silently ignored my NAP offer (observation has no "declined" line; rules say offers are "accepted or declined at the next reveal" - the decline is invisible). Bots took both Royal Mines touching my land (E4 by K2, D5 by K4). I now touch no tile adjacent to the Throne except via those mines. Grain and Gold are both at cap, so income is being wasted: land, not economy, is my bottleneck.
Decision: CONQUER D5 from K4 (2 Grain, my attack 2 vs mine terrain 1). It is my only route to the Throne that does not break the K2 pact; it also counts as a won fight, so no invasion. Signal: re-offer NAP to K2 (current one ends R5).

## R6 — I betrayed by accident
Last round K4 ACCEPTED my R4 NAP offer. Acceptance resolves at the start of the R5 reveal, before actions, so my R5 claim on D5 became a BETRAYAL (oath broken, public) and also failed (K4 fortified, 2v3). The R5 observation gave no hint: no "your pending offers" line, LEGAL showed D5(K4) without the * marker, and the R4 offer was not shown back to me. The rules text ("offered, then accepted or declined at the next reveal, then active") technically implies this, but it is a trap for any agent: never attack a king you offered a pact to last round. HARNESS FIX ADDED: a "YOUR OFFERS PENDING" line with that warning.
Also: Grain shows 14 above the cap of 12 - so the cap is applied at some point I cannot see (rules say only "anything above the caps is lost").
K2 did not take my renewed NAP; K2-K4 signed instead. K3 (raider) took D6 from K4: fights = 1, so no invasion unless... it counts.
Festival this round: raids fail. D5 fortified to R6.
Decision: CLAIM C4 (farm). Signal: NAP to K2 again.

## R7
K3's capture of D6 cut K4's D5 off from its castle; D5 withered to neutral (the "cut-off land withers" rule working as written, and it handed me what my betrayal failed to take). K3 and K4 bounced on D7 (tie rule as written).
Decision: CLAIM D5 (neutral now, 1 Grain): Royal Mine (+1 Gold) and my gateway to the Throne at R9. NAP offer to K2 pending; I will not touch K2 this round.

## R8 (last round of Era 1)
K2 ignored my NAP again. K3 raided K4 (fights = 2). The Throne opens next round and K2 (E4, F5), K3 (E6) and I (D5) all touch it.
Rules question: "1 Prestige per 2 tiles" - does the castle count as a tile? Not stated. I assume yes.
Decision: CLAIM E2 (bridge, +2 grain cache, 10th tile for era scoring). Signal NAP to K3 (my new neighbour at D6) to protect D5 while I go for the Throne; Throne fights are "above oaths" so it costs me nothing there.

## R9 (Era 2 opens)
Era 1 scored: me 6 (9 tiles -> 4, village 1, kept NAP with K2 1), K2 6, K3 5, K4 5. So the castle counts as a tile and the 4-round NAP did pay. K3 took D5 from me (plain mine, defence 1), so I again touch no Throne-adjacent tile.
Dilemma created by my own signal: my NAP offer to K3 is pending, so retaking D5 from K3 this round is betrayal IF K3 accepts. I cannot know. Interesting but feels like a trap rather than a decision: the offerer cannot withdraw.
Decision: CLAIM E4 from K2 (Royal Mine, Throne-adjacent, not fortified, no pact). No signal.

## R10
Second failed conquest: K2 fortified E4 the same round I attacked (2v3). Simultaneous moves make Fortify a pure guessing game against a single obvious target. K3 walked onto the empty Throne. K3 never answered my NAP, so no pact; D5 is fair game now.
Decision: CLAIM D5 from K3 (unfortified mine). Bet: K3 spends its action fortifying the Throne, not D5.

## R11
Took D5 back. K3 holds the Throne (fortified to R11, defence 2) and leads 9 Prestige, +2 per round. K2 failed 2v2 on it last round.
Analysis: a fortified Throne (2) cannot be taken by any lone king until Era 3, when ties go to the attacker. Only a supporter makes 3. Bots do not read pings/gestures and there is no "request support" signal in wave 1 (joint claim pacts are cut), so the only way to coordinate with a bot is to guess its move and support it.
Rules question: can a non-partner support from an adjacent tile only? Text says NAP partners "can support each other from anywhere", implying others must be adjacent, but never says so. I am adjacent (D5), so it does not matter now.
Decision: SUPPORT K2's expected claim on E5 (K2 would make 3 v 2). Splitting Throne rounds between K2 and K3 is better for me than K3 running away. Risk: D5 left unfortified.

## R12
My support was wasted: K2 fortified F5 instead of claiming E5, and the observation does not even mention my support (no "support had no claim to back" line). K3 retook D5 (third time it changed hands). K3 now 11 Prestige. E5 is NOT fortified this round, but I no longer touch it.
D5 ping-pong is cheap for both of us because we sit at the Grain cap; conquest at 2 Grain costs nothing real once you are capped.
Decision: CLAIM D5 back from K3 again.

## R13
Retook D5. Invasion cannot happen (6 fights). Reading the public log I see a rhythm: K3 fortifies E5 on even rounds (lasts 2), attacks D5 on odd rounds; K2 attacks E5 on even rounds and fails 2v2. This is inference from history - a human or LLM can do it, and it is the only way to "coordinate" with bots.
Plan: R13 FORTIFY D5 (blocks K3's expected retake, puts me on guard vs raids). R14 SUPPORT K2 on E5 -> K2 3 v K3 2 breaks K3's Throne run.

## R14
E5 is unfortified right now, tempting a solo claim, but if K3 re-fortifies (its even-round habit) and K2 claims too, I either fail 2v2 or bounce off K2. Supporting K2 succeeds against either defence (3 v 0 or 3 v 2) provided K2 claims. Sticking with the plan.
Decision: SUPPORT K2 at E5.

## R15
The implicit coalition worked: "K2 CLAIM E5 3v2 TAKEN from K3". But the event line does not name me as supporter; only the 3 hints at it. Supporters are named for lord tiles but not for king-vs-king claims, so the public record of who helped whom (the reciprocity signal) is missing in the observation.
Standing: K3 15, K2 8, me 6, K4 5. Era 2 ends R16. E5 now K2's and unfortified, but K2 will almost surely fortify (holders do) and K3 will try to retake, so a solo claim likely fails or bounces.
Decision: CLAIM C3 (safe interior plain: +0.5 at R16 and +1 at R24 for 1 Grain). Next round another tile, then go for the Throne in Era 3 when ties favour attackers.

## R16 (last round of Era 2)
K2 fortified E5 as expected. Decision: CLAIM B4 (12th tile -> 6 land Prestige + 1 village at era end).

## R17 (Era 3: Collapse)
Era 2 scored: K3 20, K2 19, me 13, K4 12. I need ~8 rounds of Throne-level income to catch up, so the Throne is now everything. Era 3: attackers win ties, so a lone claim (2) beats a fortified holder (2). Danger: K3 also claims and we bounce off each other.
Decision: CLAIM E5 from K2.

## R18
I took the Throne: "K1 CLAIM E5 3v2". I expected 2v2 with the Era 3 tie rule; the 3 is unexplained (someone supported me unasked? or the tie rule is shown as +1?). The event line cannot tell me who, so I cannot thank or repay anyone.
Palace Coup drawn: crown count reset (I keep the Throne). Crown line shows "-".
Key realisation: in Era 3 a fortified Throne (2) still falls to a lone attacker (2, ties to attacker). Fortifying the Throne is pointless for me unless someone supports my defence, and nobody will (I have no pacts; bots do not read signals). The only thing that keeps me on the Throne is two rivals bouncing off each other. So coronation is effectively out of reach for a king without allies; holding is a lottery.
Economy check: upkeep is now floor(12*2/3)=8 vs 6 Grain income: -2 per round with 8 banked. One Harvest needed around R20.
Decision: CLAIM D1 (safe interior forest: +1 Prestige at final scoring). Keep retaking the Throne whenever I lose it.

## R19 — observation gap found and patched
K2 took E5 "4v0" and is at crown 1/3 (coronation at R20 if unbroken). The event feed never shows Support, Harvest or Wait, so I could not see who was backing whom. HARNESS FIX: added an "ACTIONS LAST ROUND" line (every king's revealed action, as in the rules_v1 sketch's LAST line) plus /tmp/playtest/history.mjs to list past revealed actions. History shows K3 supported MY Throne claims in R15 (when I did not claim, wasted) and R17 (so my 3v2 was K3's help, not a rule effect), and in R18 K3 and K4 both backed K2 against me. K3 appears to back whoever attacks the Throne holder; K4 backs its NAP partner K2.
This was the single most important missing piece of information in the match: the support graph IS the coalition structure, and the observation hid it.
Decision: CLAIM E5. Expected: me 2 + K3 1 = 3 vs K2 fortified 2 + K4 1 = 3, Era 3 tie -> attacker wins. Breaks K2's crown count either way if it succeeds. Grain will be tight (5-2+6-8=1); Harvest next round.

## R20
Prediction held exactly: K3 backed my claim, 3v2, I hold the Throne (crown 1/3), K2's crown run broken. Me 17, K2 21, K3 20, K4 12.
Grain is 1; upkeep 8 vs income 6 (+2 if the D2 cache pays per round - still not stated whether caches pay once or every round). Without Harvest I risk losing my farthest tile. Fortifying the Throne would not hold it anyway (K2 + K4 + possibly K3 against my 2).
Decision: HARVEST.

## R21
Grain 1 -> 7 after Harvest: 1 + 12 - 8 + 2, so the D2 cache pays every round while held (inferred). K3 took the empty Throne 2v0 (crown 1/3, coronation R22 if it holds). K2 drew Mercenaries (+2).
Projection of final scoring (doubled): me 13 tiles -> 12 + village 2 = +14 -> 31; K3 ~ +10 -> 32 + Throne; K2 ~ +10 -> 31 + Throne. Very close. A 14th tile is worth +2 at the end (same as one Throne round) and costs no extra upkeep (floor(13*2/3)=8 either way). K2 with mercs (4) should knock K3 off without me; a third claimant would only cause a bounce or fail.
Decision: CLAIM A2 (sure +2). Signal: stance Hostile to K3 (cosmetic test, the Throne leader).

## R22 — coronation threat
Mistake: K2 supported ME at E5 last round (anticipating my claim) and I claimed A2 instead; nobody attacked, so K3 is at crown 2/3 and will be crowned at the end of THIS round if it holds. Without a request/offer channel, bots and I guess each other's intentions and miss. A "Help here"/"Target" ping that bots could read would have fixed this.
Decision: CLAIM E5 (K3 fortified, 2). If K2 backs me again: 3 v 2, mine. If K2 claims with Mercs (4) it wins over my 2 and still breaks the crown. Either way the coronation is stopped unless K3 gets a defender.

## R23
K2 backed me again, 3v2, coronation stopped, I hold the Throne (crown 1/3). Me 19, K2 21, K3 24, K4 12.
Projection with doubled final land: me 15 tiles -> 14 + village 2 = 35 (+2 per Throne round), K3 ~34 (+ Throne), K2 ~31. I can win if I avoid losing tiles and pick up one more pair.
Economy: Grain 3, upkeep floor(14*2/3)=9, income 6 -> exactly 0 if nothing happens; a raid by K3 would make me desert a tile (possibly the Throne if "farthest" = E5). Fortifying the Throne does nothing against an Era 3 attacker (ties go to him).
Rules question: at R24, is upkeep/desertion resolved before or after final scoring? Not stated; it decides whether a last-round claim is worth it.
Decision: HARVEST (3+12-9=6, raid-safe), then claim a 16th tile in R24.

## R24 (final)
K2 retook E5 2v0 (did not spend its Mercenaries). K2-K4 NAP shown "to R26" - a pact that outlives the match; harmless but confusing.
Projection with doubled final land: me 19 + 14 + 2 = 35; K2 23 + 10 + 2 = 35 (+2 if it holds the Throne); K3 24 + 8 + 2 = 34 (+2 if it takes it). The Throne decides the match. A 15th tile adds nothing (still 7 pairs). Taking E5 = +2 me, -2 K2.
Decision: CLAIM E5. Wins on an Era 3 tie against a fortified K2; loses if K4 defends for K2 without K3 backing me, or if K3 also claims and we bounce.

## Result
K3 backed my claim again: 3v2, I took the Throne in the last round.
FINAL: K1 (me) 37 - rank 1 | K3 raider 34 - rank 2 | K2 diplomat 33 - rank 3 | K4 expander 24 - rank 4. End by Prestige after R24; no coronation, no invasion (16 fights), no Foreign Incursion drawn (R12 Drought, R18 Palace Coup).
Fizzled/illegal actions sent: 0. Wasted actions: 2 failed conquests into same-round fortifies (R5, R9), 1 support to a king who did not claim (R11), 1 accidental betrayal (R5).
Tool calls for play: 1 start + 24 act (one per round) + 2 harness patches + 1 history query.
