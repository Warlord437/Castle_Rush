# Kingdom ruleset: second-pass logic review (rev98, spec v1, engine_v1)

Dec 9, 2026. Sources: `review/proposal_rev98.md` (P), `research_notes/kingdom/kingdom_rules_v1.md` (S), `sim-kingdom/engine_v1.js` + `config_v1.js` (E), the "# Foreign lord" section of `research_notes/kingdom/kingdom_sim_results.md` (R), first audit `review/bug_hunt.md` (BH). No shared file was edited. Probe scripts are in `/tmp/lr/` (`scen.mjs`, `scen2.mjs`, `throne.mjs`, `throne_patch.mjs`); every engine ruling quoted below was run, not read off the code.

"Final config" below means what rev98 describes: `CONFIGS_LORD[...]` plus `incursionSeek: true, incursionLeavesWithBridge: true` (R, Recommended numbers).

## 0. Verdict

No Blocker remains in the rev98 text. The four first-audit Blockers are fixed in both the text and the engine. Twelve Majors remain. Four are new and eight are first-audit items fixed in only one place. The two that matter most:

1. **The neutral Throne locks the lord out (new, design hole).** The lord never attacks a neutral tile, and the Throne is no exception. Once a king retakes the Throne and it then deserts (it is often his farthest tile) or withers (when the lord retakes the Royal Mine linking it), it turns neutral and the lord can never win by Throne. In probe runs (final config, 900 matches per config, 3 line-ups) the Throne was neutral at round 24 in 198 of 380 wave 1 invasions and 158 of 364 v1 invasions. In one sample, 112 of the 128 king wins in invasions ended with a neutral Throne. R says kings win "mostly by holding the Throne at round 24". That is wrong: they mostly win because nobody holds it. If the neutral Throne becomes a lord target, his Throne wins rise from 159 to 289 of 380 (wave 1) and from 184 to 272 of 364 (v1). P never states the rule either way. Every published invasion number depends on it.
2. **P says the opposite of the engine about lone kings against the lord.** P says "one king alone cannot take a lord tile without luck" and "The Throne needs three kings". In E (and in every simulated number), from round 17 and under Comet Omen a king who *equals* the lord's defence wins, so a lone king takes a lord tile at 2 against 2 and two kings take the Throne at 3 against 3. R says most retakes happen this way.

## 1. Status of the first audit (BH) items

| BH | rev98 text | Engine / config | Status |
|---|---|---|---|
| B1 starving under scarcity | Fixed (income halved per king, rounded up; upkeep at normal rate; free claims) | Fixed (`lordIncome: 'halfUp'`, `lordUpkeepJump: false`, `lordClaimCost: 0`) | **Resolved.** Residual minor: P does not say whether Harvest doubles before halving or whether bounties are halved (E: double then halve, bounties not halved) |
| B2 tie-break | Fixed (chaos rounds 25 to 27, tied-only, lord after 27, pay halved) | Fixed (`noLot`, `chaosRule: 'tiedOnly'`) | **Resolved.** Residual minor: P never says the lord is idle in chaos rounds, that scarcity continues, that there is no era scoring in chaos rounds, or how "share their rank and split its pay" works (E's `rankOrder` gives two tied kings place 1 and the next king place 3) |
| B3 trigger | Fixed in substance | Fixed (`lordTrigger: 'success'`, public `peace` field) | **Partly resolved (Major M-C below).** "a capture of his tile or the Throne" reads as if walking into the *empty* Throne counts. In E it does not (probe S16) |
| B4 lord target | Fixed: lot, named, no castles or neutral land, needs a higher number | Fixed (`lordTarget: 'public'`, `lordTies: false`) | **Partly resolved (Major M-D).** P never says the lord is one more claimant under the rival-tie rule (E: a king who matches the lord's number on the same tile makes a standoff) |
| M1 coalition arithmetic | Numbers fixed (2 and 3) | Fixed | **Partly resolved (Majors M-B, M-E).** P still lacks the support validity rule and still has the wrong lone-king and Throne arithmetic |
| M2 credit farming | Fixed | Fixed (`lordCreditOnce`) | Resolved |
| M3 end states | Fixed (expulsion ends effects; coronation live; crown beats the lord) | Fixed | Resolved, except that the lord's behaviour in chaos rounds is unstated (minor) |
| M4 lord withering | Fixed ("His land never withers") | Fixed | Resolved for the invasion. The incursion table omits it (minor) |
| M5 rank pay when the lord wins | Fixed | Pay rule, not engine | Resolved. The agent prompt must state it too (see §4) |
| M6 free personal deals rotated per block | Fixed in text | **Not implemented.** Lord configs use `troubleMode: 'random'` (free targets, a fresh schedule per match, no block rotation). `fairBlockV1` gives exactly one card per seat | **Open (Major M-F)** |
| M7 Palace Coup | Fixed (round 18 only, no eviction) | `coupEvicts: false` only in the lord configs. **`kingdomSlots.coup` is still `[12, 18]`** | **Open in engine (Major M-G)** |
| M8 stale agent rules card | P promises one generated rules file | S App. A unchanged | **Open (Major M-H).** §7 below replaces it |
| M9 fizzles leak AI seats | Fixed in text | **Not fixed.** `observe()` sends every `fizzled` event with actor and reason to every seat (probe S17) | **Open in engine (Major M-I)** |
| M10 shared display names | Fixed in text | Engine uses ints internally, which is fine | **Open in text (Major M-J).** P's own JSON example still uses `"to": "p3"` |
| M11 stance counts as the signal | Fixed | Fixed | Resolved |
| M12 unsourced invasion rate | Fixed with measured rates | n/a | Resolved. See the minor note on "about 18%" |
| M13 invasion card draws | Fixed | Fixed | Resolved, except that P never says the free draw *replaces* the scheduled 15, 18 and 21 cards (minor) |
| M14 diagonal dyads | Not mentioned | n/a | Open, but a pre-registration item, not a rules item |
| M15 board coordinates | Fixed | n/a | Resolved |
| M16 incursion | Fixed in text (card, slots 12 and 18, 3 rounds, defence 2, seek, leaves with Bridge) | **`CONFIGS_LORD` leaves `incursionSeek` and `incursionLeavesWithBridge` false.** Anyone running the named configs gets the inert incursion (under 1% expelled) | **Open in config (Major M-K)** |
| m1, m2, m3, m14 | Fixed | | Resolved |
| m4 no tile transfers R23 to 24 | Missing | DEAL is not implemented at all | Open (later waves) |
| m5 ping and gesture sets | P and S still differ | Not implemented | Open (minor) |
| m6 JSON example | Still wrong | | Open (folded into M-J) |
| m7 whispers | Wave table says later. Fine | | Resolved for wave 1 |
| m8 pop-up wording | Still "one per quadrant" | | Open (minor) |
| m9 Royal Mine veins under invasion | Not addressed. They pay nobody | | Open (minor) |
| m10 Court bids above the Gold cap of 4 | Not addressed | | Open (later waves) |
| m11 Chronicle Throne exemption | n/a | **Not fixed** (only the immediate path exempts Throne Sabotage) | Open (later waves) |
| m12 NAP acceptance seat bias | n/a | **Not fixed** (seat loop, ascending ids) | Open (minor) |
| m13, m16, m17 spec | | Spec unchanged | Open (spec stale, §5) |
| m15 Kingdom raid tooltip | Missing | | Open (minor) |
| m18 `waylaidNext` public | n/a | **Not fixed** | Open (later waves; folded into M-I) |
| m20 15-tile note | Missing | | Open (minor). With an incursion that joins the invasion, 15 is reachable from round 20 |

## 2. Round resolution order as the rules imply it

✓ means P, E and the fixed rule agree. ✗ means they disagree. "Silent" means P does not say.

### Start of round r (before anyone chooses)

| # | Step | Ruling | Flags |
|---|---|---|---|
| S1 | **Invasion check** (r = 13 only) | Lands if fights = 0 at the end of round 12. Seizes E5, E4, F5, E6 and D5 from whoever holds them and clears their fortification. A running incursion lord stays and becomes the invader with all his tiles | ✓ P/E. Silent: fortification cleared; seizure can cut off tiles behind the Royal Mines, which then wither (R ambiguity 16). S has no lord at all |
| S2 | **Bounty wave** (r = 2, 5, 8, 11, 14, 17, 20) | Four bounties, 3 rounds each | ✗ P says "one per quadrant at the same relative spot". The waves at 8, 11 and 17 sit on the shared Bridges and Royal Mines (m8). Silent: under invasion the R11 and R17 veins sit on lord tiles and pay nobody (m9). Silent: E pays a bounty only if the tile is linked to the owner's castle, while S says "its tile's current owner" |
| S3 | **Trouble card** | Scheduled card at 3, 6, 9, 12, 15, 18, 21. **During an invasion** one free draw from all 17 cards replaces the schedule from round 13 (personal target by lot, no slot limits, Incursion void). In chaos rounds one kingdom card. Immediate effects apply now (Gold Strike, Bumper, Fire, Plague, Festival grain, Refugees, Jealous Nobles including its tile loss, Coup, Incursion landing). Revolt, Bandits and Wedding resolve later | ✗ Coup: P says round 18 only, E allows 12 or 18 (M-G). ✗ Personal-target block rotation: P has it, E does not (M-F). ✗ Incursion landing: P has seek plus leaves-with-Bridge, the E named config does not (M-K). Silent: the free draw *replaces* the schedule. Silent: an empty Throne under Coup gets a 1 Gold vein for 3 rounds |
| S4 | **Incursion landing** (if the card is drawn) | First Bridge in the rotation that a king holds or touches. He takes only that Bridge | ✓ text. Silent: if no Bridge qualifies, E falls back to the scheduled Bridge |
| S5 | **Lord names his target** | One king tile touching his land, by lot. Never a castle, a flooded Bridge, a neutral tile, or (incursion) the Throne. If there is none he does not attack. He does not act in chaos rounds | ✓ core. Silent: flooded Bridges, "no eligible tile", idle in chaos rounds. **✗ design: a neutral Throne is never a target (M-A)** |
| S6 | Observations sent; 15 s to choose | | See §4 |

### Resolution

| # | Step | Ruling | Flags |
|---|---|---|---|
| R1 | Lock | A waylaid king's action becomes Wait. An illegal or unaffordable move becomes Wait (fizzle) | ✗ P: a fizzle is shown only to its actor. E broadcasts it (M-I) |
| R2 | Responses | Acceptances activate pacts (free, no signal); Wedding | Silent in P: answering is free and does not use the signal. E's NAP-conflict order favours lower seats (m12) |
| R3 | Signals | Stance (Hostile toward a partner = honourable exit, the pact ends at the end of the next round); new offers stored | P's "ends a pact honourably after one round" is ambiguous. E: end of round r+1 |
| R4 | Costs | Claim 1 neutral / 2 king / 0 lord; Fortify 1; Scheme 2 to 3. Paid even if the act fails. Court paid by the winner only | Silent in P: costs are paid on failure |
| R5 | Fortify and On Guard | | ✓ |
| R6 | Schemes (later waves) | Waylay against guard and immunity, Sabotage, Incite; exposure roll | ✗ Waylay notice: P says victim only; S says everyone sees "an unknown hand"; E broadcasts the hidden event and `waylaidNext` |
| R7 | **Claims and contests** (lord's attack included) and Court bids | Highest attack wins if it is greater than the defence. Kings, but not the lord, also win on equal from round 17 and under Comet. A top tie between any claimants, the lord included, is a standoff. Lord tiles defend at 2, the Throne at 3. Credit is paid here, once per tile | ✗ P "Banding together" (M-B). Silent: the lord is under the rival-tie rule (M-D). Silent: support validity (M-E) |
| R8 | **Ownership changes** | Captures; lord expelled at 0 tiles; incursion leaves at once if his landing Bridge was retaken (his other tiles turn neutral, including one he captured this same round); **fight count** (+1 per capture of a tile another king held at round start); Incite; Peasant Revolt; betrayal detection; reneges | ✗ wording: empty-Throne capture (M-C) |
| R9 | **Raids** (seeded order, start-of-round borders) | +1 fight only if the raid took at least 1 Grain or Gold | ✓ |
| R10 | **Income and bounties** | Linked tiles; ×2 for Harvest; if the invasion was active at the start of the round, halve each currency, rounding up, *after* Harvest; then bounties (not halved, linked tiles only); then Bandit Raid | Silent in P: Harvest order, per-currency rounding, bounties unhalved |
| R11 | **Upkeep and desertion** | floor(n/2), or floor(2n/3) from round 17; n excludes the castle and includes the Throne. If short, pay all Grain and lose one farthest tile (BFS steps through own land, cut-off tiles first, ties A1→I9 reading order) | Silent in P: "pay all you have", "farthest", tie order. Reading order is not seat-symmetric (E has a `canonical` option) |
| R12 | **Isolation** | Counter +1 per unlinked round end; neutral at 2. Lord tiles exempt. The Throne is not exempt | Silent in P: the Throne can wither. ✗ E does not log `cut_by` although P says "whoever cut it off is logged" |
| R13 | **Caps** | 12/8, then 6/4 if scarcity was on at the start of the round | Silent in P: timing; scarcity continues into chaos rounds while the lord holds land |
| R14 | **Throne, crown and lord tile win** | King holder +2 Prestige (from round 9) and +1 Throne round; crown count (era 3; reset if the lord or nobody holds the Throne); **coronation** (tied kings only in chaos rounds); **lord 15-tile win** (checked after coronation); non-tied kings' Prestige frozen in chaos rounds | ✓ crown beats the 15th tile (probe S2) |
| R15 | **Era end** (8, 16, 24) | Chronicle, NAP dividends (max +1 per king per era), era scoring ×2 at 24, NAPs expire; then truce, exit and joint-claim expiry | ✗ E skips era scoring when the match ended in R14 of round 24 (coronation or 15th tile), so kings 2 to 4 are ranked without the doubled final score. The lord's Throne win at 24 is checked after scoring. Silent in P. Fix: score round 24 first, then check endings |
| R16 | Incursion withdraws after his third round; his tiles turn neutral | | ✓ |
| R17 | **End checks** (r ≥ 24) | Lord wins if he holds the Throne at the end of 24 while invading. Otherwise rank by Prestige, Throne rounds, tiles, Grain plus Gold; a top tie gives a chaos round; at 27 the lord takes the crown | ✓. Oddity: if the lord was expelled earlier and kings tie through 27, the "foreign lord" still takes the crown. Write it as "nobody wins" for pay purposes, or keep and say so |

## 3. Scenarios (each run through the engine with the final config)

**1. The lord and two kings claim the same tile.** Round 14. K1 owns plain D4, which the lord names (attack 3). (a) K2 and K3 each claim D4 alone: 2, 2, lord 3. The lord is the sole top claimant, 3 > 1, and **the lord takes D4**. K2 and K3 each pay 2 Grain. (b) K2 claims with K3 supporting: K2 3 against the lord's 3 is a top tie, so it is a **standoff and K1 keeps D4**. K2 still pays 2 Grain, and the claim is not a fight. (c) K2 has Mercenaries (4): **K2 takes D4** and it counts as a fight (irrelevant after landing). If K1 and K2 are partners, K2's claim is a betrayal whatever the outcome. *Text gives:* only P's "two rival claimants who tie both bounce", which does not say the lord is a claimant. **Add the sentence.**

**2. Coronation and the lord's 15th tile in the same round.** Round 21. K1 has crown 2/3 and the lord holds 14 tiles. K1 fortifies E5, and the lord takes K2's F4 at 5 against 1. At R14 the coronation is checked first. **K1 is crowned and wins.** The lord reaching 15 is ignored. *Text:* P "A coronation in the same round beats him" ✓. Note that era scoring is skipped if this happens at round 24 (R15 flag).

**3. Invasion while an incursion is on the board.** Incursion card at round 12 on E2. It takes K1's D2 in round 12. No fights by the end of 12. At the start of round 13 the invasion lands, the incursion lord "joins" and keeps E2 and D2, and he now holds 7 tiles. From then on he follows invasion rules: attack 3/4/5, tiles defend at 2, credit +2/+1, no 3-round limit, no leave-with-Bridge. Retaking E2 now pays invasion credit unless it was already credited during the incursion. *Text:* P "he stays and becomes the invader" ✓. Silent on which credit and departure rules apply afterwards. Add "and from then on follows the invasion rules".

**4. Incursion drawn at 12 when the peace check also falls at 12.** The card resolves at the start of round 12, and the check counts fights through the end of 12. Fighting him is never a fight, so the incursion can neither cause nor prevent the invasion. If kings retake his landing Bridge in round 12 (K1 claims E2 with K2 supporting, 3 > 2), he leaves at once. The tile he captured that same round (K1's D2) turns **neutral**, not back to K1. K1 gets +1. The invasion still lands at 13 if fights are 0 (probe S4). *Text:* consistent, but P should say that his other tiles turn neutral "even one he took this round".

**5. A king's castle cut off by lord land.** A castle is the root of the link, so it can never be cut off or lost. If the lord takes D3 between K1's D2 and D4, then D4 is cut off. It pays nothing at the end of that round and turns neutral at the end of the next unless relinked. In the probe the lord took it first. K1 can always claim tiles touching his castle. The engine does not log the lord as `cut_by` (P says the cutter is logged).

**6. A king expels the lord on round 24.** If the lord loses his last tile in round 24's claims, he is expelled at R8. Scarcity still applies to round 24's income and caps (6/4), because effects end "from the next round". So the Grain plus Gold tie-break is computed under the 6/4 caps. The lord's Throne check needs an active invasion, so it fails, and the kings are ranked normally. If K1 retakes the Throne at 3 against 3 in round 24 (Era 3 tie to the king) while the lord still holds another tile, the lord does not win, K1 gets +4 credit and +2 Throne Prestige, and the highest Prestige wins (probe S6). If kings then tie through round 27, the expelled lord "takes the crown". *Text:* silent on the last two points.

**7. Chaos-round ties with a non-tied king.** End of 24: K1 30, K2 30, K3 29, K4 10. K1 and K2 tie on all four keys, so round 25 is played by everyone with a kingdom card. There is no era scoring, so Prestige can change only through the Throne (+2) and lord credit. K3 holds the Throne (crown count 3 by now) but is not tied: his +2 is undone and he **cannot be crowned**, even though the public crown line reads 3/3. K1 claims a neutral tile and K2 does not. K1 and K2 are still level on Prestige and Throne rounds, so **K1 wins on tiles** (probe S7). If K1 and K2 mirror each other through 27, the lord takes the crown, and `rankOrder` gives places [1, 1, 3, 4]. *Text:* silent that only Throne and credit can move Prestige, and that the crown line shows non-tied counts. "Split its pay" should read "split the pay of places 1 and 2".

**8. A pact partner supports the lord's target.** K1 (D4, plain) and K3 are non-aggression partners, and the lord names D4 at 3. K3 supports K1 on D4 from anywhere: defence 2 < 3, so **the lord takes it**. K1 fortifies too: 1 + 2 + 1 = 4 > 3 and **D4 holds**. Supporting a partner's defence is never hostile. If K3 instead claims D4, the lord wins anyway (3 against 2) and **K3 has betrayed K1**: pact void, +1 oath (probe S8). *Text:* consistent. Support validity is not stated in P.

**9. A raid on a king with 0 Grain and 0 Gold.** The raid succeeds and takes nothing. The public line shows 0/0. It is **not a fight** for the peace count. It is a hostile act (it breaks a pact with him), it counts as a raid in the villainy log, and it blocks raiding him next round. If the victim is on guard and the raider has 0 Grain, the raider pays nothing (probe S9). *Text:* "a raid that took something" ✓. Silent on the penalty when the raider is broke.

**10. Palace Coup with the lord on the Throne.** The lord keeps the Throne. The crown count resets, which changes nothing because nobody has a count while the lord holds it. During an invasion Coup can be drawn in any of rounds 13 to 24. In rounds 13 to 16 it does nothing unless the Throne is empty, and then a 1 Gold vein sits on the Throne for 3 rounds. A king who held the Throne at 17 and still holds it after a round-18 Coup ends 18 at 1/3 (probe S10). *Text:* "the holder keeps the Throne" ✓. Silent on the empty-Throne vein.

**11. Harvest during scarcity.** Harvest doubles first, then the total is halved and rounded up for each currency. A starting-size king (3 Grain, 1 Gold) gets 2 and 1 without Harvest and 3 and 1 with it. **Harvest is worth +1 Grain and +0 Gold** under scarcity, against +3 and +1 normally (probe S11). *Text:* silent. Agents will get this wrong without the sentence.

**12. Desertion picks a tile touching the lord.** K1 is broke and owns D4, his farthest tile, which the lord names. K1 fortifies D4 and the lord bounces (3 against 3). K1 then cannot pay upkeep and **D4 deserts to neutral**. Next round the lord has no eligible target and does not attack, because he never takes neutral land. Any king touching D4 can claim it for 1 Grain (probe S12). *Text:* consistent. "Farthest" is undefined in P.

**13. A lone king against a lord tile in Era 3.** Round 18. K1 claims E4 alone: 2 against 2, the Era-3 tie goes to the king, and **K1 takes E4** with +2 credit (probe S6b). *Text:* **P says the opposite** (M-B).

**14. The Throne goes neutral during the invasion.** K1 retakes E5 from D5 in round 17 (+4). The lord retakes D5, so E5 is cut off, and it turns neutral at the end of the next round unless the lord's lot names it first. A neutral Throne is never a lord target, so **the lord can never win by Throne again**. Only 15 tiles remains. Desertion produces the same result, because the Throne is usually the holder's farthest tile (49 desertions and 38 witherings of the Throne in 600 probe matches). *Text:* consistent with "never a neutral tile", but the consequence is unstated and decides most invasions (M-A).

**15. Walking into the empty Throne before round 13.** Round 10: K1 claims the neutral Throne. The engine does **not** count it as a fight (probe S16). P's "a capture of his tile or the Throne" reads as if it does (M-C).

**16. Holding the Throne without a Royal Mine.** The same rule outside the invasion: a Throne whose holder lost his last linking Royal Mine pays nothing and turns neutral after 2 round ends. P never says the Throne can wither.

## 4. Information model

### What every seat sees each round (identical for humans and agents)

| Public to all | Private to one seat | Never shown (analysis only) |
|---|---|---|
| Round, era, rounds left, Throne sealed or open | Pact and wedding offers addressed to you (and, in later waves, whispers and deal offers) | Decision time, control source (human, default, takeover, fallback), client telemetry |
| Every tile's owner (lord tiles marked), fortification and its end round, cut-off tiles and their count, bounties, flooded Bridges, Comet and Festival flags | Your own invalid move and its reason | True authors of hidden schemes until exposed |
| Each king's display name, colour, shape and letter; Grain, Gold, Prestige, tile count, villages, Throne rounds; record of oaths broken, reneged, schemes exposed; Mercenary token | Your LEGAL list (agents) or highlighted targets (humans) | Unaccepted offers between other kings |
| Every stance (by and toward each king), ping, gesture and chat line | A waylay against you (later waves; P rule) | |
| Active pacts with partners and end round | Your Peasant Revolt tile and Bandit Raid warning (redundant: the card is public) | |
| Card drawn this round and whom it hits | | |
| Crown holder and count; peace count ("fights 0, lord lands R13 if still 0") until the landing | | |
| Lord: kind, landing round, end round (incursion), attack, tile and Throne defence, **named target** | | |
| Last round's results as one log line each: claims with attack against defence and outcome, standoffs, supports, fortifies, harvests, raids with amounts, failed raids, pacts formed, broken and exited, reneges, desertions, withered tiles, credits, "X waited" | | |

Gaps to close in P. P never says that resources are public (S and E make them public; P's mock-up says "public records"). P says gestures go "to one player" without saying who sees them. P is silent on whether unaccepted pact offers are visible. Ruling used in §7: stances, pings and gestures are public; offers are seen only by their recipient.

Parity checks. Agents need the same per-pair history panel humans get ("what each player has done to you"); P does not give agents an equivalent. Agents also need the same goal and pay rule (ranked 1 to 4, every bonus halved if the lord wins). Otherwise agents optimise "winning" while humans optimise rank pay, which is a behavioural confound and a tell.

### Remaining tells, ranked

| Tell | Status | Fix |
|---|---|---|
| **Fizzle lines** ("K3 fizzled: not adjacent") broadcast to all | P fixed, **E not** (`observe` l.912) | Filter `fizzled` to its actor. Others see "X waited". Same for `waylaidNext` and the hidden waylay event |
| **Seat codes in agent output** | P's JSON example still uses `"p3"`. S and E use K1 to K4 | Agent text, JSON ids and chat use the display names only. Reject or rewrite outgoing chat that contains `K1` to `K4` or `p1` to `p4` |
| **Correlated fallbacks**: an API stall makes 2 or 3 AI seats "wait" in the same round while the human never does | Not addressed | Log it. In the pilot, if 2 or more AI seats fall back in one round, flag the round. Consider a fallback that repeats the seat's previous legal action, which is less visible than three simultaneous waits |
| **Timeout waits**: humans time out to Wait and LLMs almost never choose Wait | Inherent | Measure it. The text and animation for a Wait are identical whatever the cause ✓ |
| **Chat volume and polish**: agents tend to fill 100 characters every round | Inherent | Give agents the same quick-chat chips as exact strings, render chips identically for both, and measure chat rate as a detection feature |
| **Identity deflection** ("I'd rather not say") | Ethical constraint | Keep it, and code identity probes |
| **Stance plus signal** | Fixed in P and E (stance is the one signal) | UI must block stance plus ping in one round |
| **Takeover seats** after a disconnect switch to AI style | Not addressed | Takeover seats send no chat and no signal |
| **Waylay notices** | P victim-only, S public "unknown hand", E public | Not an identity tell. Pick P's rule and fix S and E (later waves) |
| Timing | Fixed by full deadlines and reveal-time delivery | ✓ |

## 5. Where the spec (S) is now stale against rev98

1. §0 Winner: "tie-break chain ending in a seeded lot" → chaos rounds 25 to 27, then the lord.
2. §0 Randomness: "16-card event deck" → 17 (Foreign Incursion). "Personal events rotate ... so every seat gets the same luck" → dealt freely within a match, rotated across blocks.
3. §0 Length "about 8.2 min" and §9.1 "8.3 minutes" → P "about 8 minutes", plus up to 3 chaos rounds. §9.1 "+3 s on event rounds" is dropped in P (it would add 36 s under invasion).
4. §1.1 Throne row: defence 1 → 0; "+1 Prestige per round" → +2.
5. §1.1 Village row: "A neutral village can only be won by COURT" → wave 1 claims it like any tile.
6. §1.2 "Own village (exposed toward)" column is wrong (m17).
7. §1.3 "The tie-break ... ends in a seeded lot" → no lot. "No seat gets more blessings" holds only over a block.
8. §2.2 Income: no scarcity, no Throne withering note.
9. §2.4 Bounties: lord-held Royal Mine veins pay nobody (unaddressed in both).
10. §3 route table: no "claim lord land, free" route.
11. §3.1: no lord claimant, no lord tile or Throne defence, Throne terrain 1 → 0.
12. §3.2 worked examples: "K1 claims the Throne (held by K3, fortified) with K4 supporting, 3 against 1+2 = 3, bounce" → the defence is now 0 + 2 = 2, so K1 wins. The Sabotage row's "1+0−1 = 0" becomes "0+0−1 → 0".
13. §3.3: no "lord land never withers".
14. §4 and App. A: chat "sent to all or whispered" → wave 1 public only.
15. §5.1 ping and gesture sets ≠ P's (m5).
16. §6 exposure: "victim and everyone else see an unknown hand" ≠ P's victim-only waylay notice.
17. §7.1 "exactly one per seat" → free deals. "None in the last 3 rounds" → except during an invasion.
18. §7.2: "Kingdom events (8; 3 drawn)" → 9 with Incursion. Palace Coup "The Throne turns neutral" and "R12, R18" → resets the count only, round 18 only. Flood, Comet and the other cards are unchanged.
19. §7.3 "except Palace Coup, which only empties the Throne" → stale.
20. §7.4 `(σ_j + i) mod 4` → XOR form (m13). "Every seat receives every Personal card exactly once" → free targets rotated by XOR. "tie-break lot" and the `tiebreak` stream → no lot.
21. §8.1 "Throne +1 per round-end" → +2. "Up to 16 Prestige" → 32. Typical totals stale. No lord credit row.
22. §8.3 step 6 seeded lot → chaos rounds. "Exactly one king is ranked 1st in every possible state" → false when the lord wins.
23. §8.4 reason 1 "+1 per round" → +2. Reason 6 lists Palace Coup as a tax on the leader → it now only resets the count. No reason 8 (invasion).
24. §9.2 resolution order: no lord landing, target, incursion, scarcity, lord win checks, chaos rounds, peace count. "Lowest offer id" (m12).
25. §9.3 flow: "Era 2 ... pays +1 Prestige". No invasion. Tutorial dummies' joint claim is not in wave 1.
26. §10.1 observation: K1 to K4 labels (M10); no PEACE, LORD or TARGET lines; whisper chat; the Throne line lacks "Throne defence 0".
27. §10.2 JSON ≠ P's example ≠ E's internal format.
28. §11 Risks: "Throne gives at most 16 Prestige" → 32. Palace Coup listed as an anti-runaway tool.
29. §12: "deterministic tie-break" → chaos rounds.
30. App. A: Throne +1, no defence-0 note, seeded lot, no invasion, incursion, scarcity or peace count, whispers, old signal sets (M8). Replace it with §7 below.
31. App. B: `thronePrestigePerRound 1` → 2; `terrainDefence.throne` 1 → 0; no lord knobs; `eventRounds` lacks the invasion rule; no `coupEvicts` or Coup slot.
32. App. C: no `LORD` actor, no `peace` or `credit` records.

## 6. Remaining Majors (with exact fixes)

| # | Issue | Fix |
|---|---|---|
| **M-A** | The neutral Throne is out of the lord's reach (design hole that decides most invasions; R's mechanism claim is wrong) | Decide. **Recommended:** "If the Throne is neutral and touches his land, he names it as his target." Engine: in `publicTarget`, return the Throne when `owner === -1` and it touches lord land, and in step 7 allow a neutral target. Re-simulate. The probe puts lord Throne wins at about 75% of invasions, so expect to need the documented lever (Throne defence 3 → 2). If the hole is kept instead, write it into P and the rules card, and correct R and P's "What simulation found" |
| **M-B** | P "Banding together" contradicts the Era-3 and Comet tie rule that E applies to kings against the lord | Text fix F3. Keep the engine (all numbers came from it) |
| **M-C** | Peace trigger wording counts an empty-Throne capture | Text fix F4 |
| **M-D** | The lord's place in the rival-tie rule is unstated | Text fix F1 and F5 |
| **M-E** | Support validity (touch the tile at round start, or be a non-aggression partner) is missing from P | Text fix F2 |
| **M-F** | Free personal deals rotated per block (P) are not implemented. Lord runs used per-match random schedules | Engine: add a `troubleMode: 'freeBlock'` where personal card j targets seat `t_j XOR SIGMA[k]` with free `t_j` and the kingdom cards are shared by the block (this also restores the incursion Bridge rotation, R ambiguity 12). Re-run the seat table. Until then use text fix F11 |
| **M-G** | Coup allowed at round 12 in E | Config: `kingdomSlots.coup: [18]` |
| **M-H** | S App. A is stale and P promises a single generated rules file | Adopt §7 as the source text and regenerate S App. A from it |
| **M-I** | Observation leaks (fizzles, waylay) | Engine `observe`: send `fizzled` only to `e.actor === me`; `waylaidNext` only for `me`; the hidden waylay event only to its victim |
| **M-J** | P's JSON example uses `"p3"`, a truce length and a pact kind absent in wave 1 | Text fix F15 |
| **M-K** | `CONFIGS_LORD` lacks `incursionSeek: true` and `incursionLeavesWithBridge: true` | Config: add both to `LORD`. Add a test that the named config meets the 25 to 50% expulsion target |
| **M-L** | Era scoring at round 24 is skipped when the match ends in R14 (coronation or 15th tile at 24), which changes ranks 2 to 4 and so rank pay | Engine: run era scoring for round 24 before the coronation and lord checks, or rank the losers on projected final scoring. Text fix F27 |

Minors worth fixing with the text pass: Harvest and bounties under scarcity (F7), chaos-round details (F26), Granary Fire has no counterplay (F10), "farthest tile" (F32), Throne withering (F30), pop-up wording (F23), gesture and offer visibility (F17), wave-1 exclusivity (F18, F19), Kingdom quiz and tooltip (F21, F22), "about 18%" comparison (F20), `cut_by` logging, NAP seat order (m12), Chronicle Throne exemption (m11), DEAL not implemented (later waves), and the reading-order desertion tie not being seat-symmetric (`farthestTie: 'canonical'`).

## 7. Rules summary (agent rules prompt and in-game rules card)

This text assumes the M-A recommendation (the sentence marked † in the Invasion paragraph). If the hole is kept, delete that sentence. About 1,500 words.

---

**Frontier Outpost Kingdom**

**Players and goal.** Four kings share one kingdom for 24 rounds. The other kings may be people, AI agents or a mix, and you will not be told which. All four kings are ranked 1 to 4 at the end and your result follows your rank. If the foreign lord wins, every king's rank bonus is halved.

**The round.** All kings choose at the same time. You choose one action, and you may add one signal and one chat line of up to 100 characters. Nothing is shown until the reveal, when everything resolves at once. If you send nothing or a move that is not allowed, you wait, and only you are told why.

**The map.** The board is 9 by 9, with columns A to I and rows 1 to 9. Tiles touch only up, down, left and right. You start with your castle, 2 farms, 4 Grain and 3 Gold. A castle can never be taken. Rivers cannot be owned or crossed. The Throne is E5, and only the four Royal Mines E4, F5, E6 and D5 touch it. The Bridges are E2, H5, E8 and B5. Nobody can claim the Throne in rounds 1 to 8.

**Income.** At the end of each round every tile you own that links to your castle through your own tiles pays you. A castle pays 1 Grain and 1 Gold, a farm 1 Grain, a mine 1 Gold, a village 1 Grain and 1 Gold, and the Throne 1 Gold. Plains, forests and Bridges pay nothing. A bounty pays its amount each round to whoever owns its tile, if that tile is linked.

**Upkeep.** You then pay Grain equal to half the tiles you own other than your castle, rounded down. From round 17 it is two thirds, rounded down. If you cannot pay, you pay all your Grain and your farthest tile turns neutral. Farthest means the most steps from your castle through your own tiles, and cut off tiles count as farthest. You can keep at most 12 Grain and 8 Gold, and the rest is lost at the end of the round.

**Cut off land.** A tile with no link to your castle pays nothing, and if it is still cut off at the end of the next round it turns neutral. The Throne is no exception, so a king on the Throne must keep a Royal Mine that links it to his castle.

**Actions.** Claim a tile next to your land. It costs 1 Grain if neutral, 2 Grain if another king owns it and nothing if the foreign lord owns it, and you pay even if the claim fails. Fortify one of your tiles for 1 Gold. It defends at 2 more this round and next, and you are on guard this round. Support another king on one tile for free. You add 1 to his attack or his defence there, but only if you owned a tile touching it at the start of the round or he is your non-aggression partner. Harvest for free, and your linked tiles pay twice this round. Raid a king whose land touched yours at the start of the round, for free. You take up to 2 Grain and 1 Gold from him. If he is on guard you take nothing and give him 1 Grain if you have one. You cannot raid the same king two rounds running. Wait does nothing.

**Contests.** A claim attacks at 2, plus 1 for each valid supporter, plus 2 if you spend a Mercenary token. An owned tile defends at 1, or 2 for forests and villages, plus 2 if fortified, plus 1 for each valid supporter. A neutral tile and the Throne have no terrain defence. If two or more claimants tie for the highest attack, the foreign lord included, nobody takes the tile. Otherwise the highest claimant takes the tile if his attack is higher than its defence. From round 17, and while Comet Omen lasts, a king whose attack equals the defence also takes it, but the foreign lord never wins on an equal number. What touches what is judged by ownership at the start of the round. A captured tile loses its fortification.

**Signals and pacts.** Your one signal can be a stance of Ally, Neutral or Hostile toward one king, a map ping, a gesture or a pact offer. Changing a stance uses your signal. Answering an offer is free and is not a signal. A pact offered in one round can be accepted only in the next, and it is active from then. A non-aggression pact lasts until the end of the era, and a king can hold only one at a time. Partners can support each other from anywhere. At the end of round 8 and round 16, each king whose pact lasted at least 4 rounds without being left or broken gains 1 Prestige, at most 1 per era. Claiming a partner's tile, supporting a claim on it or raiding a partner is a betrayal. The pact ends at once and everyone sees it. Setting your stance to Hostile toward a partner ends the pact at the end of the next round with no reward. Fighting over the Throne or over the foreign lord's land never breaks a pact.

**Troubles.** A personal card is drawn at the start of rounds 3, 9, 15 and 21 and hits one king chosen by lot, so one king can be hit twice. A kingdom card is drawn at the start of rounds 6, 12 and 18. Every card is shown to everyone. Gold Strike gives 4 Gold. Bumper Harvest gives 5 Grain. Wandering Mercenaries gives a token that adds 2 to one claim within 6 rounds. Royal Wedding gives 2 Gold and lets you name a king this round, and if he accepts next round you both gain 1 Prestige and become non-aggression partners, ending any other such pact either of you has. Peasant Revolt turns your farthest tile neutral at the end of the round unless you fortify that tile this round. Granary Fire takes 4 Grain. Bandit Raid takes 3 Gold at the end of the round unless you are on guard, and then you gain 1 Gold instead. Blight stops your farms paying this round and next. Drought stops every farm paying this round. Flood closes the Bridges to every action this round and next, and land that touches only across a Bridge does not count for raids. Plague takes 1 Grain for every 4 tiles from each king. Harvest Festival gives every king 2 Grain and makes every raid this round fail with no penalty. Refugees gives the lowest Prestige king 3 Grain and 1 Gold. Comet Omen lets attacking kings win ties this round and the next 2. Jealous Nobles makes the Prestige leader pay 3 Gold, and if he cannot, his farthest tile turns neutral. Palace Coup sets the crown count to zero, or puts a bounty of 1 Gold a round for 3 rounds on an empty Throne. Foreign Incursion brings the foreign lord for 3 rounds. Comet Omen comes only at round 6 or 12, Jealous Nobles and Foreign Incursion only at round 12 or 18, and Palace Coup only at round 18.

**Prestige.** At the end of rounds 8, 16 and 24 you score 1 for every 2 tiles you own, castle included, rounded down, plus 1 for each village, and the round 24 score counts double. Holding the Throne at the end of a round scores 2, from round 9 on.

**Winning.** If you hold the Throne at the end of 3 rounds in a row from round 17 on, you are crowned and win at once. The crown count is public. Otherwise the highest Prestige after round 24 wins. Ties go to the most rounds on the Throne, then the most tiles, then the most Grain plus Gold. If kings are still tied, up to 3 chaos rounds follow, numbered 25 to 27. Everyone plays and a kingdom card is drawn each round, but only the tied kings can gain Prestige or be crowned, there is no era scoring, and the foreign lord does not attack. After each chaos round the same chain is run among the tied kings, and the first to lead wins. If they are still tied after round 27, the foreign lord wins, and the tied kings share the places they cover and split their pay.

**Invasion.** Everyone sees the count of fights. A fight is a raid that took something, or a capture of a tile that another king owned at the start of the round, the Throne included. If there has been no fight by the end of round 12, the foreign lord lands at the start of round 13 and takes the Throne and the four Royal Mines from whoever holds them. At the start of every round from then on he names one tile and attacks it. He draws it by lot from the king tiles that touch his land, never a castle or a flooded Bridge. † If the Throne is neutral and touches his land, he names the Throne. He attacks at 3, at 4 from round 17 and at 5 from round 21. His tiles defend at 2 and the Throne at 3, and terrain and fortifying never help him. His land never withers and pays nobody, and nobody can raid him, support him or scheme against him. A king who takes a tile from him gains 2 Prestige and each valid supporter gains 1, or the taker gains 4 for the Throne, once per tile per match. Fighting him never counts as a fight. While he holds land, each king's land income after any Harvest is halved and rounded up, separately for Grain and Gold, and the caps fall to 6 Grain and 4 Gold. Bounties and cards are not halved, and upkeep stays at the usual rate. In each of rounds 13 to 24 one card is drawn from all 17 instead of the usual draws, a personal card hits a king chosen by lot, and the round limits on cards do not apply. If he loses his last tile, all of this ends from the next round and the usual draws return. He wins if he holds the Throne at the end of round 24, or holds 15 tiles at the end of any round, but a coronation in the same round beats him.

**Foreign Incursion.** When this card is drawn, the foreign lord lands for 3 rounds on the first Bridge in the match's order that a king holds or touches, or on the first Bridge if none does, and takes it. Each round he names and attacks one king tile touching his land at 3, never a castle, a flooded Bridge or the Throne. His tiles defend at 2, and terrain and fortifying never help him. A king who takes a tile from him gains 1 Prestige, once per tile. He leaves after his third round, or at once when a king retakes his landing Bridge or he holds no tile, and his other tiles turn neutral, even one he took that round. He brings no shortage and no extra cards. If the invasion lands while he is here, he stays and from then on follows the invasion rules. During an invasion this card does nothing.

**What you see.** Everyone sees every king's Grain, Gold, Prestige, tiles, rounds on the Throne and record of broken oaths, reneged joint claims and exposed schemes. Everyone also sees every stance, ping, gesture and chat line, every tile's owner and fortification, cut off tiles, bounties, active pacts, the crown count, the count of fights, the foreign lord's named target, and the results of last round. Only you see offers made to you, your own invalid moves and a waylay against you.

**First study.** There is no Court, Scheme, truce, joint claim or deal. A non-aggression pact lasts 4 rounds, and a king can hold several at once. A neutral village is claimed like any other tile. Chat is public.

**Later waves.** Court is a sealed bid of 3 to 8 Gold for a neutral village next to your land. The highest single bid wins and pays, a tied top bid wins nothing, and losers pay nothing. Scheme costs 2 Gold to sabotage an enemy tile next to your land, which strips its fortification and lowers its defence by 1 this round. It costs 3 Gold to incite an enemy village next to your land, which turns neutral unless it is fortified, or 3 Gold to waylay a king, whose next action becomes a wait unless he is on guard, after which he cannot be waylaid for 3 rounds. A failed scheme is exposed at once, a successful one half the time, and every scheme is exposed at the end of the era. A scheme against a partner is a betrayal. A truce lasts 3 rounds. A joint claim names a tile, a claimant and a supporter and adds 1 to the attack if both play their parts, and a king who does not play his part is marked as reneged. A deal trades Grain, Gold and at most one tile each way at once, the promise behind it is not enforced, and no tile changes hands in rounds 23 and 24.

---

## 8. Find → replace fixes for proposal rev98

Replacement text follows the owner's style: no colons or dashes inside sentences.

**F1. Kingdom ruleset, Contest math**
"The attacker needs more than the defence; in the final era an equal number is enough. Two rival claimants who tie both bounce."
→ "The attacker needs more than the defence. From round 17, and while Comet Omen lasts, a king who equals the defence also wins, but the foreign lord always needs more. If two or more claimants tie for the highest attack, the foreign lord included, nobody takes the tile. Claim costs are paid even when the claim fails."

**F2. Actions table, Support row**
"| Support | Free | +1 to another king's attack or defence on a tile |"
→ "| Support | Free | +1 to another king's attack or defence on a tile. It counts only if you held a tile touching it at the start of the round, or he is your non-aggression partner |"

**F3. Invasion, Banding together**
"A lone king attacks at 2, so one king alone cannot take a lord tile without luck (Mercenaries give +2). Two kings, one claiming and one supporting, reach 3 and beat an ordinary lord tile. The Throne needs three kings, or two with a joint claim or Mercenaries."
→ "A lone king attacks at 2, so before round 17 he cannot take a lord tile alone without Mercenaries or Comet Omen, and from round 17 his 2 against the lord's 2 is enough. Two kings, one claiming and one supporting, reach 3 and beat an ordinary lord tile in any round. Only the Royal Mines touch the Throne, so kings must win one back before they can attack it. Before round 17 the Throne needs three kings, or two with a joint claim or Mercenaries, and from round 17 two kings are enough."

**F4. Invasion, lead paragraph**
"meaning a raid that took something or a capture of his tile or the Throne,"
→ "meaning a raid that took something, or a capture of a tile another king held at the start of the round, the Throne included,"
and "Failed attacks, schemes, supports and fights with the foreign lord do not count"
→ "Failed attacks, schemes, supports, taking an empty Throne and fights with the foreign lord do not count"

**F5. Invasion table, Spreading row**
"Never a castle or a neutral tile. He attacks at 3"
→ "Never a castle, a flooded Bridge or a neutral tile, except that he names the Throne whenever it is neutral and touches his land. If no tile qualifies he does not attack. He counts as one more claimant, so a king who matches his number on the same tile makes it a standoff. He attacks at 3"
(If the owner keeps the M-A hole, use "Never a castle, a flooded Bridge or a neutral tile, the Throne included, so a neutral Throne is safe from him." instead of the "except" clause.)

**F6. Invasion table, Defence row**
"His land never withers |"
→ "His land never withers and pays nobody. Nobody can raid him, support him or scheme against him |"

**F7. Invasion, Scarcity**
"each king's income is halved, rounded up, and the storage caps drop to 6 Grain and 4 Gold."
→ "each king's income from land, after any Harvest, is halved and rounded up, separately for Grain and Gold, and the storage caps drop to 6 Grain and 4 Gold. Bounties and cards are not halved, so Harvest adds only about one Grain."

**F8. Invasion, Chaos**
"From round 13 to round 24 a trouble card is drawn every round, with replacement and with no balancing. Card timing limits do not apply."
→ "From round 13 to round 24 one trouble card is drawn every round from all 17, with replacement and with no balancing, in place of the scheduled draws. A personal card hits a king chosen by lot. Card timing limits do not apply, and Foreign Incursion does nothing."

**F9. Invasion, Credit**
"If the lord loses his last tile, the invasion and all its effects end from the next round, and the match finishes normally."
→ "If the lord loses his last tile, the invasion and all its effects end from the next round, the scheduled trouble draws return, and the match finishes normally."

**F10. Random troubles table**
"Personal curses (each has counterplay)" → "Personal curses (all but Granary Fire have counterplay)"

**F11. What simulation found, Troubles bullet** (until M-F is implemented)
"Each seat gets the same luck over every block of 4, and each king's net luck is logged."
→ "The final rules rotate the same deals through the seats over every block of 4. The runs with the lord drew personal targets freely per match without that rotation, and each king's net luck is logged."

**F12. Foreign Incursion, Fair over the study bullet**
"the landing Bridge rotates across each block of 4 matches, so each seat is hit equally often over the study but never in a given match."
→ "the Bridge order starts one Bridge later in each match of a block of 4. Because he lands on the first Bridge in that order that a king holds or touches, seats are hit roughly but not exactly equally, and each landing is logged."

**F13. Communication, How a pact runs**
"If either side claims, raids or attacks the other while it is active, the engine marks it broken."
→ "If either side claims the other's tile, supports a claim on it, raids the other or schemes against the other while it is active, the engine marks it broken."

**F14. Communication, Rules that keep it fair**
"A stance change counts as that round's signal, for humans and agents alike."
→ "A stance change counts as that round's signal, for humans and agents alike. Accepting or declining an offer is free and is not a signal."

**F15. Communication, JSON example**
`{"act": "claim", "tile": "E6", "signal": {"type": "pact", "kind": "truce", "to": "p3", "rounds": 3}, "say": "Truce?"}`
→ `{"act": "claim", "tile": "D4", "signal": {"type": "pact", "pact": "non_aggression", "to": "Wren"}, "accept": ["o12"], "say": "Truce till era 3?"}`
and add after it: "Agents use the same display names as people in every field, and never seat codes."

**F16. Communication, Channels table, Gestures row**
"| Gestures | A short signal to one player |"
→ "| Gestures | A short signal to one player, shown to everyone |"
and Pact offers row "One-tap proposals the other player accepts or declines" → "One-tap proposals that only the other player sees, accepted or declined at the next reveal"

**F17. Communication, No tells in the event feed** (keep) and add: "A seat taken over by AI after a disconnect sends no chat and no signals."

**F18. Wave 1 table, Pacts row**
"One type: a 4 round non-aggression pact" → "One type: a 4 round non-aggression pact, and a king may hold several at once"
and Actions row "Claim, Fortify, Support, Harvest, Raid, Wait" → "Claim, Fortify, Support, Harvest, Raid, Wait. A neutral village is claimed like any tile"

**F19. Winning, Why four cautious kings cannot all sit still**
"pacts are exclusive and expire" → "pacts expire"

**F20. What simulation found, invasion bullet**
"When the invasion fires, the scripted kings retake the Throne in about a third of invasions and win 21 to 32% of them;"
→ "When the invasion fires, the scripted kings retake the Throne in about a third of invasions and win 21 to 32% of them, most often because the Throne had turned neutral and the lord could not take it back;"
and "If they cannot, lowering the Throne's defence from 3 to 2 cuts the lord's win rate to about 18%."
→ "If they cannot, a smaller sweep found that lowering the Throne's defence from 3 to 2 cuts the lord's win rate from 52 to 60% to about 18%."
(If M-A is closed, rerun and replace both numbers.)

**F21. Rules and how players learn them, tooltip sentence** add after it:
"In Kingdom the Raid tooltip reads Take up to 2 Grain and 1 Gold, but if they are on guard you take nothing and give them 1 Grain."
(Uses no colon; the tooltip text is set off by the verb.)

**F22. Match flow, step 1**
"then a 5 question quiz." → "then a 5 question quiz on contest math, upkeep, breaking a pact, the invasion rule and how to win."

**F23. Economy, Pop-ups**
"Seven waves of grain caches and gold veins appear, one per quadrant at the same relative spot, and late waves sit on contested ground to pull kings together."
→ "Seven waves of grain caches and gold veins appear, four at a time at mirrored spots. The waves at rounds 8, 11 and 17 sit on the shared Bridges and Royal Mines, and late waves sit on contested ground to pull kings together. A bounty pays only a linked owner, so one on lord land pays nobody."

**F24. Foreign Incursion table, Defence row**
"His tiles defend at 2; terrain and fortifying never help him." → "His tiles defend at 2; terrain and fortifying never help him. His land never withers, and nobody can raid, support or scheme against him."
and Leaving row "His remaining tiles turn neutral" → "His remaining tiles turn neutral, even one he took that round"
and Landing row add "If no Bridge qualifies, he lands on the first in the rotation."

**F25. Foreign Incursion, Overlaps**
"If the invasion lands while he is here, he stays and becomes the invader;" → "If the invasion lands while he is here, he stays, becomes the invader and from then on follows the invasion rules;"

**F26. Winning, chaos rounds**
"All four kings play and a kingdom trouble opens each round, but only the tied kings can gain Prestige or be crowned."
→ "All four kings play and a kingdom trouble opens each round, but only the tied kings can gain Prestige or be crowned. There is no era scoring, so Prestige comes only from the Throne and from credit for lord land, and the foreign lord does not attack."
and "the tied kings share their rank and split its pay" → "the tied kings share the places they cover and split the pay of those places equally"

**F27. Winning, Coronation** add: "A match that ends by coronation is still scored for round 24 if it ends then, so every king's rank uses the same scoring."

**F28. Economy, Cut-off land withers** add: "The Throne withers too, so a king on the Throne must keep a Royal Mine linked to his castle."

**F29. Economy, Holding land costs grain**
"A king who cannot pay loses his farthest tile."
→ "A king who cannot pay hands over all his Grain and loses his farthest tile, counted in steps through his own land, with cut-off tiles first."

**F30. Players and matchmaking, Disclosure paragraph** add: "Agents get the same goal and pay rule as people, ranked 1 to 4 with every rank bonus halved if the foreign lord wins, and the same history of what each player has done to them."

## 9. Engine and config changes (not proposal text)

1. `config_v1.js` `LORD`: add `incursionSeek: true, incursionLeavesWithBridge: true`, and set `kingdomSlots.coup` to `[18]` (M-K, M-G).
2. `engine_v1.js` `observe`: filter `fizzled` and the hidden waylay `scheme` event to their actor or victim, and show `waylaidNext` only to `me` (M-I).
3. Neutral Throne as a lord target (`publicTarget`, step 7 `lordAtt` guard), behind a flag, then re-run `lord_experiments.js invasion` for both configs and with Throne defence 2 (M-A).
4. A `freeBlock` trouble mode: free personal targets XOR-rotated per block, with kingdom cards per block (M-F, R ambiguity 12).
5. Era scoring at round 24 before the step-14 end checks (M-L).
6. Log `cut_by` on isolation (P promises it). Apply the Throne exemption in the Chronicle path (m11). Seeded NAP-acceptance order (m12). `farthestTie: 'canonical'` for seat symmetry.
7. Before later waves: implement DEAL (with the round 23 to 24 transfer ban), pings and gestures, and simulate them.
