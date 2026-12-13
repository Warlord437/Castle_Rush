# Match 2b — invasion fork of match 2 (seed 202, identical through R9)
Researcher constraint: I keep the table peaceful (no successful raid or capture of a king's tile by me before end of R12) so the invasion can be tested. Every other decision is played to win.

## R10
Same position as the main line. Instead of raiding I accept K4's NAP (o26) and try the empty Throne again (+2/round until the lord seizes it at R13).
Preparing for the lord: per the rules he seizes the Throne and all four Royal Mines (my E4 included), then attacks one king tile next to his land each round at 3. A fortified plain (1+2=3) stops him. Under scarcity my income halves but upkeep does not, so I should not over-expand.
Decision: CLAIM E5; accept o26.

## R11
Bounced with K4 on the empty Throne. 0 fights, so the lord lands R13 unless a bot fights in R11-12. Holding E5 for R11-12 is worth up to +4 before he seizes it.
Decision: CLAIM E5 again (K4 might switch to something else).

## R12 (last round before the lord)
Bounced with K4 again; still 0 fights. Invasion will land R13.
Arithmetic for scarcity: my income 6 Grain halves to 3, upkeep stays floor(10/2)=5, Grain cap drops to 6 -> about -2 per round. So expansion now is a liability, and claiming lord land (free) still adds upkeep. Rules text says "a king squeezed by scarcity can still afford to fight back" but for an 11-tile king the squeeze is real.
After landing, my D4 (next to E4 and D5) will be his natural target. Fortify lasts this round and next, so fortifying D4 now covers R13 too.
Decision: FORTIFY D4.

## R13 — the lord lands
"FOREIGN LORD (invasion) LANDS: seizes E5 E4 F5 E6 D5" - the Throne plus all four Royal Mines, including my E4 (I am down to 10 tiles). His first target is D6 (K4's), named publicly. The PEACE line is gone.
Observation gaps now: no lord tile count (he wins at 15 tiles), no line saying scarcity is on (caps 6/4, halved income) - my Grain still shows 12. No reminder of credit values.
Rules ambiguity with real stakes: Comet ("attackers win ties") is active. Does it apply to kings attacking the lord's tiles (2 v 2)? The invasion text says nothing either way. Testing it.
Decision: CLAIM E4 (lord tile: free; lone 2 v 2; only succeeds if Comet applies). Bots may also support: K3 and K4 are next to his tiles too.

## R14
Comet DOES apply against the lord: "K1 CLAIM E4 2v2 TAKEN from Lord" (+2 credit, me 9). K3 took F5 with K4's support (bots do band together against him). The lord took D6 from K4 (3v1). Scarcity is now visible only indirectly: Grain 4 / Gold 4.
Lord holds D5, E5 (Throne, def 3), D6, E6. Comet still on this round. D5 touches only me among kings (K4 lost D6), so no bounce risk: lone 2 v 2 wins under Comet. The Throne (3) would need a supporter I cannot ask for.
Economy: income 3 vs upkeep 5 -> -2/round; Grain 4. Harvest due within two rounds.
Decision: CLAIM D5. Ignore K3's NAP offer o36 for now? No - accept: it costs nothing and NAP partners "can support each other from anywhere", which might matter against the lord.

## R15
D5 taken 2v2 (+2 credit): me 11, leading. K3 tried the Throne alone (2v3, failed) while K4 "supported" K3 at E6 - the bots miscoordinate too. The lord took F6 from K3. Plague drawn two rounds running (chaos deck: a card every round).
Grain 0. Income 3 (halved) vs upkeep floor(11/2)=5: without Harvest I desert a tile this round. Note LEGAL now lists only lord tiles, because they are the only free claims.
Decision: HARVEST (0 + 6 - 5 = 1).

## R16 (end of Era 2)
The lord took F5 from K3 and K3's F4 withered (cut off). Lord now holds 5 tiles (E5 F5 D6 E6 F6) - I have to count them myself; the observation has no lord tile count against his 15-tile win.
He names D5 (mine, terrain 1) as this round's target. Fortified D5 = 1+2 = 3 vs his 3: he needs higher, so it holds. Exactly the counterplay the rules describe; the public target makes this an easy, satisfying decision.
Decision: FORTIFY D5 (1 Gold).

## R17 (Era 3)
Fortify held D5 ("Lord CLAIM D5 3v3 failed"), but I miscounted Grain (1 + 3 - 5 = -1) and deserted E4, which went neutral. Era 2 scored: me 18, K3 14, K4 13, K2 10. The lord now attacks at 4.
Era 3 + scarcity is a squeeze the rules text undersells: income 3 (halved), upkeep floor(10*2/3)=6. Even a Harvest every round only breaks even (6 v 6). Equilibrium without Harvest is about 6 tiles. Every king will shed land; desertions turn tiles neutral, not to the lord, so they do not feed his 15-tile win.
Rules question: does the Era 3 "equal is enough" rule apply to kings attacking LORD tiles? The invasion section says "a lone king attacks at 2, so one king alone cannot take a lord tile without luck", which implies no. Comet did apply in R13-14. Testing in Era 3: a lord claim is free, and +2 credit beats the 1 tile I lose to upkeep either way.
Decision: CLAIM D6 (lord tile, lone 2 v 2).

## R18
Test inconclusive: K4 claimed D6 too and we bounced (2v2 each). Meanwhile K3 SUPPORTED ME AT E5 (the Throne) - a 3-king attack was available (me 2 + K3 1 = 3 v 3, and possibly the Era 3 tie) and I was looking at D6. Fourth missed handshake overall, and this one was the Throne against the lord, the single most valuable tile.
Desertion took D5, so I no longer touch any lord tile. LEGAL CLAIM is "none": Grain 0 means even neutral tiles are unaffordable. Lord holds 6 (E5 F5 D6 E6 F6 F7). Drought now.
Decision: HARVEST to stop the bleeding (income 3 x2 = 6 v upkeep 6).

## R19
Answer to the R17 question, from the bots' play: "K3 CLAIM F7 2v2 TAKEN from Lord" - a LONE king took a lord tile on a tie in Era 3. So the Era 3 tie rule applies against the lord, which contradicts the invasion section's "one king alone cannot take a lord tile without luck". A player who believed the text would never try it; I only learnt it by watching.
Even with Harvest I lost D4 (Drought must have cut income; the observation does not say by how much). I am down to 9 tiles, Grain 0, touching no lord tile, and every neutral claim costs 1 Grain I do not have. Nobody touches the Throne now; the lord will very likely hold it at R24 and win, which halves every rank bonus but still ranks the kings.
So my real objective is now rank among kings: I lead on 18 (K3 16, K4 13, K2 10). Harvest every round keeps 9 tiles stable (6 v 5 upkeep).
Decision: HARVEST; accept K3's NAP o49 (Era 3 NAPs pay no Prestige, but partners can support from anywhere, which could earn +1 supporter credits later).

## R20
K3 is farming lord tiles alone in Era 3 (G6 2v2, +2) and catching me: K3 18 = me 18. The Foreign Incursion card was drawn and voided (the invasion is on) - rule as written.
The new D3 cache (+2 Grain) means I break even without Harvesting this round (1 + 3 + 2 - 5 = 1). So my action is free for something else.
Idea: K3 and I are NAP partners to R22 and the rules say partners "can support each other from anywhere". K3 keeps attacking the lord's F7 from G7. Supporting it earns me +1 supporter credit per tile and makes K3's claim certain - but also feeds my closest rival +2. Net for rank: K3 +2, me +1. Bad for rank vs K3, good for the kings vs the lord. Rank wins: I will not feed K3.
Decision: CLAIM D4 instead? 10 tiles -> 5 pairs (+2 at the end) but upkeep rises to 6 -> 1-1+3+2-6 = -1 -> desertion. No. HARVEST (bank Grain for a D4 claim next round).

## R21
K3 retook F7 but gained nothing (credit is once per tile per match - rule as written, and the observation does not list which lord tiles have already paid out). Lord now attacks at 5. Grain 6 (cap).
Decision: CLAIM D4 (10 tiles -> 5 pairs = +2 at final scoring; 6-1+3+2-6 = 4 Grain left). D4 is not adjacent to any lord tile, so he cannot target it.

## R22
Peasant Revolt names my new D4. The proposal says every personal curse "has counterplay" but never says WHAT the counterplay is for any card (Revolt, Fire, Blight); only Bandit Raid's is given (being on guard). The observation does not say either. I have to guess.
Race for rank: K3 20 (+2 per fresh lord tile, it keeps finding new ones: G7 now), me 18. Projection: me 10 tiles -> 10 + village 2 = 30; K3 5 tiles -> 4 + 2 = 26 + more credits. Losing D4 drops me to 28.
Decision: FORTIFY D4 (guessing a garrison stops a revolt).

## R23
D4 survived the revolt (so Fortify seems to be the counterplay - inferred from the outcome, never stated). K3 22 (G8 credit), me 18.
Projection: me 18 + 10 (5 pairs x2) + 2 (village x2) = 30; K3 22 + 4 + 2 = 28 plus any fresh lord tile (+2). Tie-break after Prestige is Throne rounds (0 v 0), then tiles (10 v 5) -> me.
Any further claim puts me in upkeep deficit and the desertion takes my farthest tile; there is no reachable lord tile for credit. Holding is optimal.
Decision: HARVEST.

## R24 (final)
Nothing I can do changes my score: an 11th tile is still 5 pairs; no lord tile is reachable. HARVEST (keeps Grain non-negative so no desertion at the last upkeep, whose order against final scoring the rules do not state).
