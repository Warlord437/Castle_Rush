# Match 2 — seed 202 — seats: K1 = me (LLM), K2 turtle, K3 diplomat, K4 betrayer
Same config and harness, now with the two fixes from match 1 from the start (YOUR OFFERS PENDING line, ACTIONS LAST ROUND line).
Note: I know the bot types from the task brief; a real player would not. I tried not to lean on it, but it shaped my caution about K4.

## R1
Same quadrant and opening as match 1. Peaceful table: if no king wins a fight by end of R12 the lord lands R13. Deciding later whether to prevent it.
Decision: CLAIM C1; NAP offer to K2 (bridge neighbour).

## R2
Cache landed on my own C1. NAP to K2 pending (not answered yet).
Decision: CLAIM C3 (opens both village D3 and farm C4; D2 only opens D3 and the bridge).

## R3
Pacts everywhere: K1-K2, K2-K4, K3-K4 (all to R5). K3 offers me a NAP (o7). K3 is not adjacent; accepting costs nothing and pays +1 if kept 4 rounds. Accept.
Decision: CLAIM D3 (village); accept o7.

## R4
NAP with K3 active to R6. K4 offers a NAP (o11). Accept: it pays +1 if kept, and a betrayal by K4 would at least be public and count as a fight. I will not rely on it for defence.
Learned from match 1 that bots reach the Royal Mines by R4-5; the farm C4 is interior and can wait.
Decision: CLAIM D4; accept o11.

## R5
Six pacts on the board; everyone is pledged to everyone. K4 took D5 (Royal Mine) but E4 is still free and touches the Throne. K4 offers a second NAP (o15) while our first runs to R7 - redundant; rules do not say whether a renewal extends the existing pact. Ignoring it.
Decision: CLAIM E4.

## R6
Holding E4 (Throne-adjacent). Refugees paid everyone (all tied at 0 Prestige). Grain 15 over the cap again.
Decision: CLAIM C4 (farm).

## R7
Era 1 ends next round; 10 tiles gives 5 land Prestige. Note to self: on landing the lord seizes the four Royal Mines, which includes my E4.
Decision: CLAIM D2 (interior, links the E2 bridge).

## R8 (end of Era 1)
Still 0 fights. K2 (turtle) has harvested 3 rounds running and sits on 7 tiles. K3 offers another NAP (o19): accept (not adjacent, free +1 if kept).
Strategic question I now have to answer: do I let the invasion happen? Rules say a lord win means "no king wins" and every rank bonus is halved; scripted kings lose to him ~68% (the proposal says so). As a player trying to win, preventing it with one successful raid or capture before end of R12 looks right, unless I can see a coalition forming. Deferring to R11-12; the Throne opening at R9 may produce a capture anyway.
Decision: CLAIM E2 (bridge + 2 Grain cache, 11th tile); accept o19.

## R9 (Era 2 opens)
Era 1 scored: me 7, K3 7, K4 6, K2 5. Throne open and empty; I touch it from E4, K3 from F5, K4 from D5. Another K3 NAP offer (o23) while ours runs to R11 - ignore.
Decision: CLAIM E5 (2 v 0; risk of a bounce if K3 or K4 also claims).

## R10 — the invasion decision
Three-way bounce on the empty Throne (K1, K3, K4 all claimed). Still 0 fights with three rounds left. K4 offers NAP o26.
EV reasoning as a player: without the lord I am co-leader with Throne access and a capped economy - a fair shot at first. With the lord, E4 is seized, income halves, and a lord win means "no king wins" (and the proposal itself says scripted kings lose ~68%). One successful raid costs me nothing (Raid is free, my stores are capped) and cancels the invasion. That is clearly the winning move, so I take it. I raid now rather than R12 so I have a retry if K4 is on guard.
Researcher note: because a rational player dodges the invasion this cheaply, I FORKED the match at this point (match2b_invasion.md) and kept the table peaceful there, to test playing against the lord.
Decision (main line): RAID K4 (no pact with K4; declining o26 by not answering).

## R11
Raid worked: took 2 Grain 1 Gold from K4, fights = 1, invasion cancelled. Since I sit at both caps the loot was mostly lost to the cap: the raid was purely a peace-breaking token. K4 meanwhile walked onto the Throne (2v0) and STILL offers me a NAP (o29) the round after I robbed it - bots do not hold grudges, which makes raiding nearly free.
Decision: accept o29 (Throne fights are above oaths, so the pact does not stop me contesting E5; +1 if kept). CLAIM E5: if K4 forgets to fortify I win it; if not, it costs only capped Grain.

## R12
K3 and I bounced off each other again (2v2 each vs K4's fortified 2). K4 leads 10 with 2 Throne rounds. K3 claims E5 every round, so as long as I also claim, we cancel and K4 profits. Comet this round: attackers win ties.
Options: (a) claim again -> likely bounce with K3; (b) support K3 -> 3 v 2, K3 takes it, K4's run ends; (c) claim land.
Decision: SUPPORT K3 at E5. Splitting Throne income between rivals caps the leader; and it stops K3 and me cancelling each other. (Ignoring K4's repeated NAP offer o32; we already have one to R14.)

## R13
Support wasted again: K3 fortified E6 instead of claiming, and K4 left E5 unfortified (it claimed A7) - a solo claim would have won. Second time in two matches that guessing a bot's move cost me a round. Without a binding request ("joint claim", or a readable "Target E5" ping) support is a coin toss.
Comet still on (attackers win ties). E5 unfortified. Even if K4 fortifies, a tie goes to me. Only a K3 co-claim (bounce) stops me.
Decision: CLAIM E5.

## R14
Bounced with K3 again. Reading the action history: K3 claims E5 on ODD rounds (R9, R11, R13) and does something else on even rounds; K4 fortifies E5 on odd rounds (lasting through the next even round). So on even rounds E5 is fortified (2) but K3 is not competing - and the Comet (attackers win ties) is still on this round. 
Decision: CLAIM E5 (2 v 2, tie to attacker under Comet). Accept K3's NAP o36 (+1 if kept; Throne fights are above oaths).

## R15
Prediction held: "K1 CLAIM E5 2v2 TAKEN from K4" under the Comet; K3 was busy elsewhere. Me 9 (2 Throne), K4 14. Comet is over. K3 just drew Mercenaries (+2) and claims on odd rounds - this is an odd round. Fortified Throne = 2: holds against K4 or a mercless K3, not against K3 with Mercs (4).
Rules question: are Mercenaries one-shot or "until R(x)"? The card list does not say; the observation shows only "MERCS".
Decision: FORTIFY E5 (Gold is capped, so it is free). Ignore K3's duplicate NAP offer o40.

## R16 (end of Era 2)
K3 took E5 3v2 with K4's support (did not use its Mercs). The bots formed exactly the K3+K4 coalition I tried to form with K3 in R12. Me 9, K3 9, K4 14, K2 5.
Decision: CLAIM B4 (12th tile -> +1 land Prestige now, +2 Grain cache). A Throne attack in Era 2 against a likely re-fortified holder is a waste.

## R17 (Era 3)
Era 2 scored: K4 21, K3 19, me 17, K2 10. And again a missed handshake: K4 SUPPORTED ME at E5 last round while I claimed B4 (third such miss across the two matches, once in each direction). Bots and I both "anticipate" but nobody can announce.
Era 3: ties go to attackers, so my lone 2 beats K3's fortified 2 unless a rival claims too or someone defends for K3.
Decision: CLAIM E5.

## R18
K4 backed me this time and I claimed: 3v2, the Throne is mine. Palace Coup resets crown counts. Me 19, K3 19, K4 21.
Projection (final land doubled): me 13 tiles -> 12 + 2 = 33, K3 33, K4 33 - all before Throne rounds. A three-way race decided by Throne rounds and one more tile pair.
In Era 3 fortifying my Throne is useless against a lone attacker (ties go to him), so my action is better spent elsewhere. A 14th tile = +2 at the end for 1 Grain and no extra upkeep (floor(12*2/3) = floor(13*2/3) = 8).
Decision: CLAIM A2 (interior plain, close to the castle so it is never my "farthest" tile).

## R19
K3 took E5 4v0 with BOTH K2 and K4 backing it (and K3 then deserted F4 for lack of Grain). Crown K3 1/3: crowned at end of R20 if it holds R19 and R20. Me 19, K3 21, K4 21.
F4 is neutral again (cheap +2 pair for me), but stopping a coronation and taking +2/round outranks it.
NAP offers in Era 3 (o49) pay no Prestige per the rules ("first two eras only"); ignoring.
Decision: CLAIM E5 (2 Grain; 5-2+6-8 = 1 left, Harvest next).

## R20 — I am at crown 1/3
K4 backed me (it seems to back whoever attacks the current holder): 3v2, Throne mine, crown 1/3 - crowned at end of R21 if I hold R20 and R21. Three-way tie on 21.
Who can take E5 from me? K3 has 0 Grain (an enemy claim costs 2), K2 does not touch E5, so only K4 can claim. In Era 3 a lone K4 at 2 beats my fortified 2 on the tie rule, so fortifying changes nothing; there is no way to recruit a defender (no signal the bots read, and Era 3 NAPs pay nothing).
Economy: Grain 1; upkeep 8 = income 6 + the new D3 cache 2. Any claim now would put me in deficit and cost a tile.
Decision: HARVEST (Grain buffer for the last rounds). Hoping K4 keeps supporting rather than claiming.

## R21
K4 claimed with K3's support (3v0). So K4 backs whoever attacks the holder - including itself. K4 23 (crown 1/3), me 21, K3 21.
Projection (final land doubled): K4 23+12+2 = 37, me 21+12+2 = 35, K3 21+10+2 = 33, all before further Throne rounds. I need more Throne rounds than K4 plus a 14th tile.
Decision: CLAIM E5 (era-3 tie favours me unless K3 defends for K4 or co-claims). Ignoring K3's NAP o51.

## R22 — K4 at crown 2/3, crowned at end of this round unless broken
Bounced with K3 again (both 2v2). If I bounce again, K4 wins the match outright.
Reading the history across both matches: the diplomat (K3 here, K2 in match 1) claims E5 exactly when the Throne is UNFORTIFIED at the start of the round, and never when it is fortified; supporters back attackers against the holder. E5 is fortified this round (to R22), so I predict K3 will not claim, and if anyone supports, it supports the attacker.
Decision: CLAIM E5 (2 v 2, Era 3 tie to attacker).
This was the most interesting decision of both matches: a pure prediction problem built from the public action history, with the whole match on it.

## Result
Wrong prediction: K3 claimed E5 even though it was fortified; we bounced 2v2 a fourth time and K4 (which also took F5 from K3 the same round) was CROWNED at the end of R22. Match over by coronation.
FINAL: K4 betrayer 27 - rank 1 (coronation) | K1 (me) 21 - rank 2 (tied with K3 on 21, won the tie-break) | K3 diplomat 21 - rank 3 | K2 turtle 10 - rank 4.
No invasion: my R10 raid was the table's first fight (8 by the end). No Foreign Incursion drawn (R12 Comet, R18 Palace Coup).
Fizzled/illegal actions sent: 0. Wasted actions: 4 bounces with K3 on E5 (R11, R13, R21, R22), 1 support to a king who did not claim (R12).
What lost it: the rival-claimant bounce rule plus no way to tell K3 "you take it this round, I'll back you". In R22 a SUPPORT for K3 would have beaten K4 3v2 and stopped the crown; I guessed K3 would not claim and was wrong. With a readable "Help here E5" ping or a joint-claim pact this is a coordination problem players could actually solve; without it it is a coin toss.
Tool calls for play: 1 start + 22 act.
