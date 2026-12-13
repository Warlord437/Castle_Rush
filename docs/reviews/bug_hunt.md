# Kingdom ruleset bug hunt (proposal rev58, spec v1, engine_v1)

Dec 7, 2026. Sources: `review/proposal_rev58.md` (P), `research_notes/kingdom/kingdom_rules_v1.md` (S), `sim-kingdom/engine_v1.js` and `config_v1.js` (E), `review/qwen_review.md` F5.

Engine note: `engine_v1.js` changed while I was auditing it, going from 716 to 857 lines. The newer version adds the foreign lord (`LORD = 4`), the short incursion, chaos rounds and `noLot`, with configs `v1-lord` and `wave1-lord`. I audited that newer version. Line numbers refer to it.

Probe runs used the in-progress engine, the scripted bots and seeds 1000 to 1199. The scripts are in `/tmp/bh/` and no shared file was touched. The bots were not written to fight the lord, so read these numbers as lower bounds on how hard the lord is to beat.

| Config | Table | Invaded | Lord won, of invasions | Desertions per invasion |
|---|---|---|---|---|
| v1-lord | 4 turtle | 200/200 | 200/200 | 0.3 |
| v1-lord | 4 diplomat | 76/200 | 73/76 | 9.3 |
| v1-lord | turtle, diplomat, expander, betrayer | 53/200 | 53/53 | 6.8 |
| v1-lord | expander, raider, diplomat, throneRusher | 0/200 | – | – |
| wave1-lord | 4 diplomat | 71/200 | 71/71 | 8.8 |
| wave1-lord | turtle, diplomat, expander, betrayer | 28/200 | 28/28 | 6.9 |

During an invasion, 27 to 30% of king-rounds start with 0 Grain. In those rounds the king cannot pay to claim lord land. With `incursionRate: 1`, about 400 incursions were played and the lord was expelled in none of them. He leaves with 3.7 tiles on average, and kings win back about 0.2 tiles per match.

---

## (a) Bugs ranked by severity

### Blocker

| # | Where | What is wrong | Failing scenario | Fix (one line, exact numbers) |
|---|---|---|---|---|
| B1 | P Invasion "Scarcity"; E l.692, l.705 | Income is halved while upkeep jumps to the Era 3 rate at the same time. A king in deficit ends every round at 0 Grain, and claims cost Grain from the stock he starts the round with, so he can never pay to claim lord land. In the probes the lord wins 96 to 100% of invasions | K1 holds 13 tiles (n = 12) at round 13. Grain income is 6, halved to 3. Upkeep is floor(24/3) = 8. He pays everything and a tile deserts. In round 14 his claim on E4 needs 1 Grain and he has 0, so the claim fizzles. This repeats until n ≤ 4, around round 21 | Claims on lord land cost 0 Grain. Upkeep stays at the normal era rate during the invasion (no jump). Income is halved per king total, rounded up |
| B2 | P Winning; S §8.3; E `rank()`, l.765–784 | There are three tie-break rules. S ends in a seeded lot, the base configs flip a coin, and P plus `noLot` use chaos rounds that end with the lord. The chaos rounds also leave key points undefined: who acts, what "leads" means, ranks 2 to 4 when the lord takes the crown, and pay. Every kingdom card hits all kings alike, so no card can break a mirror tie | Four turtles reach round 24 tied. The chaos cards are Drought, Festival and Refugees, which give everyone the same, so all stay tied. The lord takes the crown, no ranks exist, and rank pay is undefined. In a separate case, a king who is 2nd and not tied holds the Throne in rounds 23 to 25 and is crowned in a chaos round (E l.733). That contradicts "until one [tied king] leads" | Use the rule in (c) item 3. All four kings play. Only tied kings can gain Prestige or be crowned. The full chain is rerun after each chaos round. If kings are still tied after round 27, the lord wins, those kings share their rank and its pay is split, and the rank bonuses are halved (see M5) |
| B3 | P summary ("stay at peace"), Winning ("not fought"), Invasion ("attacked … or raided"), Match flow ("nobody has fought"); E l.656 | The trigger is worded four ways. E counts any raid and any claim on another king's tile, failed ones included. So one free act cancels the invasion | During the Harvest Festival, K1 raids his ally K2. The raid fails at no cost, and the invasion is off for good. Another way: K2 fortifies (1 Gold), K1 raids him and fails, and K2 gains 1 Grain. The pair loses nothing | A fight is a successful raid, or a successful capture of a tile another king held at the start of the round (the Throne included). The invasion lands if there are 0 fights by the end of round 12. Show a public line `PEACE fights 0, lord lands R13 if still 0` |
| B4 | P Invasion "Spreading"; E `lordTarget` l.241, l.613 | The lord's attack is underspecified. P never says which tile he picks, whether the target is announced, whether he can take castles or neutral land, or who wins a tie between him and a rival claimant. E takes neutral tiles (`lordTakesNeutral: true`), but P says "from a king". In E the Era 3 and Comet tie rule also hands ties to the lord when he attacks (`o >= 0` is true when the owner is LORD = 4) | Round 17: the lord attacks a fortified plain of K2's at 4 against a defence of 3 and wins. In round 21 he attacks at 5 against forest + fortify + 1 support = 5, and the tie goes to him. Kings cannot see which tile is the target, so their counterplay is a guess | At the start of each round, name the lord's target tile in the observation and on the map. The target is chosen by seeded lot among king tiles next to his land, never a castle and never a neutral tile. He wins only with a strictly higher number. He is one more claimant in the usual rival-tie rule |

### Major

| # | Where | What is wrong | Failing scenario | Fix |
|---|---|---|---|---|
| M1 | P "Banding together" vs Wave 1 table | The joint-claim arithmetic assumes a JOINT_CLAIM pact, but wave 1 has none. Supporters must also touch the target tile or hold a NAP with the claimant, and every Throne neighbour belongs to the lord when he lands | Wave 1, Era 2: two kings make 2 + 1 = 3 against a lord tile defending at 3, and the claim bounces. The Throne needs 2 + 3 = 5, which is all four kings, and only NAP partners can support it until a Royal Mine is retaken | Lord tiles defend at 2 and the Throne at 3. Then two kings take a tile (3 > 2) and three take the Throne (4 > 3) in both v1 and wave 1 |
| M2 | P Credit; E l.616–620 | Credit is paid every time a tile is retaken. The lord retakes tiles, so a pair can farm the same tile again and again | Rounds 17 to 22: K1 and K2 retake E4 every other round and the lord takes it back in between. That is 3 × (2 + 1) = 9 Prestige. A Throne retaken twice pays 8. The median winning margin is 2 to 6 | Each tile pays credit once per match: +2 to the taker, +1 to each supporter, +4 for the Throne |
| M3 | P Invasion/Winning; E l.637–640, l.733, l.768 | Several end states are undefined. What happens after the lord is expelled (scarcity, chaos draws)? Is coronation live while he holds land? If a crown and the lord's 15th tile land in the same round, who wins? Does he act in chaos rounds? E answers some of these silently: it checks the 15-tile win in step 8, before coronation in step 14, and the lord keeps attacking during chaos rounds but can only win by Throne in round 24 | Round 21: K3 completes crown 3/3 and the lord reaches 15 tiles in the same round. E gives the match to the lord with no written rule behind it | Expelling the lord ends every invasion effect from the next round. Coronation stays live. A crown beats a lord win in the same round. The lord does not act in chaos rounds |
| M4 | P Invasion; S §3.3 | P never says whether lord land can be isolated. The lord has no castle, so read literally, every lord tile withers after 2 rounds. E exempts him without saying so | A reader applies "cut-off land withers" to the lord, and he loses everything in round 14 | Add the sentence "Lord land is never cut off and never withers" |
| M5 | P Players/Winning ("pay follows rank") | Nothing is paid differently when the lord wins, so only the leading king has a reason to fight him. Everyone else can free-ride or spoil | In round 20 the leader asks K3 and K4 to help retake the Throne. Their rank pay is the same whether the leader or the lord wins, so they decline. In the probes the lord won 99% of invasions | If the lord wins, every king's rank bonus is halved. Kings are still ranked 1 to 4 by the chain |
| M6 | P Random troubles ("drawn freely") vs S §7.1 ("exactly one per seat") vs E `fairBlockV1` | The owner wants luck to be unfair within a match. The default `troubleMode: 'fair'` instead gives each seat exactly one personal card per match, and every published simulation number uses that mode | No king is ever hit twice in any simulated match, so the "unfair in the match" claim has not been tested | In block match k, personal card j hits seat (t_j XOR SIGMA[k]), where the targets t_j are drawn freely with repeats allowed. Each seat still gets every drawn card once per block. Rerun the balance table |
| M7 | P Kingdom events (Palace Coup); E l.385, config | The base and tuned configs still evict the Throne holder. Only the LORD configs set `coupEvicts: false`, so every published tuned number uses the old Coup. Coup can also land in the round-12 slot, which is Era 2. There is no crown count then, so the softened card does nothing | The block draws Coup for round 12 and the Throne is held. Nothing happens. One of the three kingdom slots is wasted | Allow Coup only in the round-18 slot. Set `coupEvicts: false` in TUNE and rerun |
| M8 | S App. A rules card, §1.1, §8.1, §8.3 | The agent rules card is stale. It says the Throne pays +1 and defends at 1, ties end in a seeded lot, and there is no invasion. P says "one rules file generates the human card and the agent prompt", so agents would play under different rules from humans | An agent reads "throne +1" and "seeded lot" and plays the endgame differently. That is a parity confound and a possible tell | Regenerate App. A from the tuned and lord config: Throne +2 per round, defends at 0, chaos-round tie-break, invasion and incursion rules |
| M9 | E `observe()` l.841, l.498 | Every player's observation includes `fizzled` events with the actor and the reason. The human UI offers only legal moves, so in practice only AI seats ever fizzle. This leaks who is an AI | The human's log reads "K3 fizzled: not adjacent to your land" again and again, and never for anyone else, so K3 is an agent | Show a fizzle only to its actor. Everyone else sees "K3 waited" |
| M10 | P Communication (names "Ember", "Wren", id "p3"); S/E (K1–K4) | Humans see randomised names, but agents get K1–K4 or p3. Chat that uses a name the agent cannot map produces confused replies | A human writes "Wren, hit Ember". The agent answers "who is Wren?" and gives itself away | Use the same display name everywhere, in the agent text, the JSON ids and the UI. Use seat codes only in the research log |
| M11 | P "A stance change does not count toward the signal" vs S §5.1 and E (STANCE is the one signal) | Humans can set a stance and send another signal in the same round, but agents can send only one | A human sets Hostile and pings Target in one round. An agent has to choose one | "A stance change counts as that round's signal" (or allow `stance` as a separate field in both UI and JSON) |
| M12 | P Invasion "For the study" | The figures "8% of mixed tables, about half of four cooperative kings, every four passive" have no source. The sim report has no invasion run, and the probe gives 0 to 38% depending on the table | A reader cites 8% as a simulation result | Replace with the measured rates once the lord configs are run (see (c) item 10) |
| M13 | P Invasion "Chaos" vs P "Capped" vs S §7.2 slot rules; E `roundCards` | P draws a card every round during the invasion, including rounds 22 to 24, but also says there are "no events in the last 3 rounds". P never says whether the draw is with or without replacement, or whether the slot limits apply. E draws with replacement from all 16 cards, slot limits off. P's "+3 s banner on event rounds" then adds 36 s | In round 24 under invasion, Comet Omen (normally rounds 6 and 12 only) and Jealous Nobles both resolve | During an invasion one card is drawn each round from 13 to 24, with replacement. Slot limits and the last-3-rounds rule do not apply |
| M14 | P Board; research review rule 2 | The diagonal pairs (K1–K3, K2–K4) share no border until someone holds the Throne, and during an invasion they share none at all. They cannot raid or fight, the SRM dyads go missing, and the peace trigger effectively counts only 4 of the 6 pairs | Rounds 1 to 12: K1 and K3 cannot interact except by support | Accept it, write it down, and pre-register 4 bordering dyads + 2 Throne-only dyads |
| M15 | P Communication "columns A to J and rows 1 to 10" | This conflicts with the 9 by 9 board (F5 iii) | An agent told the board runs A to J writes J10, and the move is invalid | "columns A to I and rows 1 to 9" |
| M16 | Short incursion as coded (E `planIncursion`, l.230; config `incursionRounds: 2`, `incursionWindow: [9,20]`, `incursionRate`) | (1) The landing seizes the bridge and both neighbouring quadrant tiles without any contest. (2) He stays only 2 rounds, but a pact offered in the landing round only starts the next round, which leaves no time for a coalition. (3) The landing round can be 15 or 16, so he can hold tiles through era scoring at round 16. (4) The draw is a per-match probability with a random bridge, so seats are not balanced over a block | Incursion at bridge B5 in round 15. K1 loses B4 and K4 loses B6 at once. Era scoring in round 16 counts those tiles for nobody, and he leaves with 3.7 tiles on average. In 400 probe matches he was never expelled | Use the rule in (b): a card in the round-12 or round-18 slot only, landing on the bridge alone, staying 3 rounds, defending at 2, with the bridge rotated across each block |

### Minor

| # | Where | What is wrong | Fix |
|---|---|---|---|
| m1 | P Economy | There are no per-tile yields (F5 iv). S §1.1 has them | Add the row "Castle 1 Grain + 1 Gold, farm 1 Grain, mine 1 Gold, village 1 Grain + 1 Gold, Throne 1 Gold, others 0" |
| m2 | P Actions, Fortify | P says Fortify guards "against raids and schemes", but S says only raids, Waylay and Bandit Raid. Sabotage and Incite on other tiles still work | Use the wording in (c) item 13 |
| m3 | P Actions, Raid | P is missing "not the same king two rounds running" (S, E) | Add it |
| m4 | P How a king gains a tile | P is missing "no tile transfers in rounds 23–24" (S §3, kingmaking guard) | Add it |
| m5 | P Fixed vocabulary vs S §5.1 | The ping and gesture sets differ: P has Mine/Help/Danger/Target and Thanks/Truce?/Stop/Sorry/Angry, S has attack/defend/help/watch and thanks/sorry/warn/praise | Use S's sets in both. "Truce?" duplicates a pact offer |
| m6 | P agent JSON example | `{"act","say","to":"p3","rounds":3}` matches neither S nor E, and truce length is fixed | Use S §10.2 format |
| m7 | P "The game" chat is public; S allows whispers; P Wave table says whispers come later | The chat rules contradict each other | Wave 1 Kingdom chat: public only |
| m8 | P Pop-ups "one per quadrant" | The waves at rounds 8, 11 and 17 sit on shared bridges and Royal Mines, not one per quadrant | Use the wording in (c) item 15 |
| m9 | P Invasion | The round-11 gold vein (rounds 11–13) and the round-17 vein sit on Royal Mines held by the lord, so they pay nobody | Under invasion, move those veins to the 4 bridges |
| m10 | P Court 3–8 vs invasion Gold cap 4 | Bids of 5 to 8 become impossible | "During an invasion the highest bid is 4" |
| m11 | E l.745 Chronicle | A hidden Throne Sabotage against a partner counts as a betrayal when it is revealed at era end, but is exempt when revealed at once (l.460) | Apply the Throne exemption in the Chronicle path too |
| m12 | E l.~410 NAP acceptance; S §9.2 "lowest offer id" | Offer ids are given out in seat order, so "lowest id wins" favours K1, and the acceptance loop also runs in seat order | Break conflicts by a seeded order, or void all conflicting acceptances that round |
| m13 | S §7.4 vs E | S says (σ_j + i) mod 4 and E uses XOR. The code comment shows the mod form cannot balance strategies | Write the XOR form into S |
| m14 | P Edge cases 5 and 6 | "2 of 20 rounds" and "18 human rounds" are Scarcity numbers. Kingdom has 24 | "more than 2 of 24", "below 22 of 24" |
| m15 | P Rules section tooltip | "lose your next turn" is the Scarcity rule. A failed Kingdom raid costs 1 Grain instead | Add a Kingdom tooltip |
| m16 | S §8.1 | "Up to 16 Prestige from the Throne" is stale. It is now 32 | Update |
| m17 | S §1.2 | "D3 exposed toward K2" is wrong. D3 touches no tile K2 can hold without first crossing E4 and D4 | Use the wording in (c) item 16 |
| m18 | E `observe()` | `waylaidNext` is shown to everyone, which reveals the effect of a hidden Waylay before it is exposed | Show it only to the victim |
| m19 | P Coronation + endgame | Era 3 pacts carry no reward, so betraying in rounds 23 and 24 costs nothing. This is intended as a measure | Pre-register "betrayals in rounds 23–24" as a separate endgame measure (mirrors Scarcity rounds 19–20) |
| m20 | P Invasion "15 tiles" | He starts with 5 tiles and gains at most 1 a round, so 15 is reachable at round 22 at the earliest and only if no tile is ever retaken. In practice it is dead text | Keep it, but note that it is reachable only from round 22 |

### Checked and fine
- The map is exactly 4-fold symmetric. Each quadrant has 16 tiles, and there are 73 ownable tiles in all.
- The earliest coronation is round 19, so no coronation can end a match before the round-12 trigger.
- Holding the Throne by fortifying it forever is not degenerate. Fortify lasts 2 rounds, so it costs 0.5 Gold a round. In Era 3, though, a lone claimant at 2 ties the defence of 2 and wins.
- Exposure, waylay immunity, NAP dividends and the honourable exit all match between S and E.

### Qwen F5, item by item
- **(i) 8 personal cards vs blocks of 4: Refuted.** Each block draws 2 blessings and 2 curses. Each of those 4 cards hits each seat once per block (S §7.4, E `fairBlockV1`), so blocks of 8 are not needed. The real problem is M6: within a match the deal is fair, not unfair.
- **(ii) Oath penalty "being tested": Refuted (stale).** Rev58 has no such text. S §5.4 says "no other mechanical penalty", E v1 has no penalty field, and the v0 config has `pactBreakVP: 0`. The 4 VP test belongs to v0.
- **(iii) A–J/1–10 vs A–I/1–9: Confirmed** (M15).
- **(iv) Per-tile production missing: Confirmed for P only** (m1). S §1.1 and E have it.
- **Deck schedule:** P's rounds 3, 6, …, 21 are the same seven rounds as config personal 3/9/15/21 + kingdom 6/12/18, so there is no conflict. P just never says which slot is which. That fix is part of (c) item 7.

---

## (b) Short incursion: rulebook text

**Foreign Incursion (kingdom trouble).** This card can be drawn only at round 12 or round 18. It never comes in Era 1.

When it is drawn, the foreign lord lands on one Bridge at the start of that round. The Bridge is fixed by the match schedule. He takes it from whoever holds it. He stays for 3 rounds, the landing round and the next two.

Each round he attacks one king tile next to his land at strength 3. The tile is named to everyone at the start of the round. He never attacks a castle or a neutral tile. He takes the tile only if his 3 is higher than its defence. Terrain, fortifying and supporters defend it as usual.

His tiles defend at 2. Terrain and fortifying never help him. Claiming his land costs no Grain and never breaks a pact. Nobody can raid him, scheme against him, support him or deal with him. His land produces nothing, pays no bounty and never withers.

A king who takes a tile from him gains 1 Prestige. Each tile pays this credit once per match.

At the end of his third round he leaves, and every tile he still holds turns neutral. If he holds no tile at the end of any round, he leaves at once.

Fighting him does not count as a fight for the invasion rule. If the invasion lands while he is here, he stays and becomes the invader. If the invasion is already under way, this card has no effect.

He never touches the Throne, so the crown count carries on while he is here.

**Design notes (not rulebook text)**
- **Trigger.** It is a ninth kingdom card. It does not count as a catch-up card. Within a block the bridge for match k is (b0 + k) mod 4, so each bridge is hit once and each seat twice per block. That keeps luck unfair in the match and balanced over the study. It replaces `incursionRate`, `incursionWindow` and `incursionRounds: 2` with slot rounds 12 and 18, `incursionRounds: 3`, `incursionDefence: 2` and `incursionCredit: 1`.
- **Why a bridge and not the Throne.** A Throne incursion acts like Palace Coup, which was already the most decisive card (it changed the winner in 31 to 55% of matches). A bridge incursion hits two neighbours and pushes them to cooperate.
- **Why 3 rounds.** In round r kings see him land. In round r+1 a pact offered in r becomes active. Round r+2 is the first round a joint effort can be planned and played. With 2 rounds he cannot be fought in practice (probe: 0 expulsions).
- **Arithmetic.** For a lone neighbour, 2 against 2 bounces in Era 2 and wins in Era 3. Two neighbours make 3 against 2 and win in any era, wave 1 included. The lord's 3 against a fortified plain (3) fails, so 1 Gold of counterplay stops him. Total credit is at most 4 Prestige per incursion: the bridge plus 3 captures.
- **Overlaps.** The round-12 card resolves before the peace check, so the overlap rule above applies. The round-18 card cannot collide with Palace Coup (one card per slot) or with an era end (it leaves after round 20, scoring is at 24). The bridge bounty runs in rounds 8 to 10, before either slot. A Flood at round 12 cannot coincide with it.
- **Must be simulated** before any human plays. Targets: expelled in 25 to 50% of incursions, and the winner changes in under 30% of matches.

---

## (c) Rule-text changes for the proposal (find → replace)

1. Communication, Fixed vocabulary
   "Tiles are named like a chessboard, columns A to J and rows 1 to 10, so" → "Tiles are named like a chessboard, columns A to I and rows 1 to 9, so"

2. Communication, Rules that keep it fair
   "A stance change does not count toward the signal." → "A stance change counts as that round's signal."

3. Winning
   "There is no random draw: kings still tied play up to 3 chaos rounds, each with a kingdom trouble, until one leads, and if none does, the foreign lord takes the crown and no king wins. All four kings are ranked every match." → "There is no random draw. If kings are still tied, the match goes on for up to 3 chaos rounds, 25 to 27. All four kings play and a kingdom trouble opens each round, but only the tied kings can gain Prestige or be crowned. After each chaos round the whole chain is run again, and the first tied king to lead wins. If they are still tied after round 27, the foreign lord takes the crown, the tied kings share their rank and split its pay, and every king's rank bonus is halved. All four kings are ranked every match."

4. Invasion, lead paragraph
   "If no king has attacked another king's land or raided anyone by the end of round 12," → "If no king has won a fight against another king by the end of round 12, meaning a raid that took something or a capture of his tile or the Throne,"
   Add after "the clock is running.": "Failed attacks, schemes, supports and fights with the foreign lord do not count. Everyone sees how many fights have happened."

5. Invasion table
   - "Each round takes one tile next to his land from a king chosen at random. He attacks at 3, rising by 1 every 4 rounds" → "Each round he attacks one king tile next to his land, chosen by lot and named to everyone at the start of the round. Never a castle or a neutral tile. He attacks at 3, rising by 1 in rounds 17 and 21, and takes the tile only with a higher number"
   - "His tiles defend at 3 and the Throne at 4. Terrain and fortifying do not help him" → "His tiles defend at 2 and the Throne at 3. Terrain and fortifying do not help him. His land never withers"
   - "If he holds the Throne at the end of round 24, or ever holds 15 tiles. Then no king wins" → "If he holds the Throne at the end of round 24, or holds 15 tiles at the end of any round. Then no king wins, and every king's rank bonus is halved. A coronation in the same round beats him"

6. Invasion, Scarcity
   "every tile produces half (castles still give 1 Grain), the storage caps drop to 6 Grain and 4 Gold, and upkeep jumps at once to the final-era rate." → "each king's income is halved, rounded up, and the storage caps drop to 6 Grain and 4 Gold. Upkeep stays at the normal era rate."

7. Random troubles / Chaos
   - "Four are personal and drawn freely, so one king can be hit twice while another is blessed twice; three hit the whole kingdom." → "Four are personal, drawn at rounds 3, 9, 15 and 21 and dealt freely, so one king can be hit twice while another is blessed twice. Three hit the whole kingdom, at rounds 6, 12 and 18."
   - "A trouble card is drawn every round instead of every third round, freely and with no balancing." → "From round 13 to round 24 a trouble card is drawn every round, with replacement and with no balancing. Card timing limits do not apply."
   - "no events fall in the last 3 rounds" → "no events fall in the last 3 rounds, except during an invasion"
   - "Palace Coup (resets the coronation count; the holder keeps the Throne)" → "Palace Coup (round 18 only; resets the coronation count; the holder keeps the Throne)"
   - Add "Foreign Incursion (round 12 or 18; see Invasion)" to the Kingdom events row.

8. Invasion, Banding together
   "Two kings on a joint claim reach 4 and beat an ordinary lord tile. The Throne needs three kings, or two with Mercenaries. Fighting the lord never breaks a pact, and claiming his land costs 1 Grain." → "Two kings, one claiming and one supporting, reach 3 and beat an ordinary lord tile. The Throne needs three kings, or two with a joint claim or Mercenaries. Fighting the lord never breaks a pact, and claiming his land costs no Grain."

9. Invasion, Credit
   "The king who takes a lord tile gains 2 Prestige and each supporter 1; retaking the Throne is worth 4 to the taker. If the lord loses his last tile, the invasion ends and the match finishes normally." → "The king who takes a lord tile gains 2 Prestige and each supporter 1, and retaking the Throne is worth 4 to the taker. Each tile pays this credit once per match. If the lord loses his last tile, the invasion and all its effects end from the next round, and the match finishes normally. Coronation stays live throughout."

10. Invasion, For the study
   "In simulation the trigger fired in 8% of mixed tables, about half of tables of four cooperative kings, and every table of four passive kings." → "The invasion has not been simulated under the final rules. Its trigger rate and the lord's win rate are the first numbers the agent-only pilot must report."

11. Winning, last paragraph, and Match flow
   - "If the table still has not fought by round 12, a foreign lord invades." → "If no king has won a fight against another by the end of round 12, a foreign lord invades."
   - "If nobody has fought by the end of round 12, the foreign lord lands in round 13." → "If no king has won a fight against another by the end of round 12, the foreign lord lands in round 13."

12. Economy table: add the row "| Per tile each round | Castle 1, farm 1, village 1 | Castle 1, mine 1, village 1, Throne 1 |"

13. Actions table, Fortify
   "you are also on guard against raids and schemes this round" → "you are also on guard this round, so raids, Waylay and Bandit Raid against you fail"

14. Actions table, Raid: "Take 2 Grain and 1 Gold from a bordering king; if they are on guard it fails and you pay them 1 Grain" → "Take 2 Grain and 1 Gold from a bordering king; if they are on guard it fails and you pay them 1 Grain. Not the same king two rounds running"

15. Economy, Pop-ups
   "Seven waves of grain caches and gold veins appear, one per quadrant at the same relative spot, and late waves sit on contested ground" → "Seven waves of grain caches and gold veins appear, four at a time at mirrored spots. The waves at rounds 8, 11 and 17 sit on the shared Bridges and Royal Mines, and the late waves sit on contested ground"

16. Spec S §1.2: "D3 (toward K2)" → "D3 (reached by K2 via E4 and D4)". Apply the same change to the other three villages.

17. Wave 1 table, Troubles
   "Free draws rotated across matches, and the invasion" → "Free draws rotated across matches, the Foreign Incursion card, and the invasion"

18. Edge cases rows 5 and 6
   "more than 2 of 20 rounds" → "more than 2 of 24 rounds (Kingdom)"
   "below 18 human rounds" → "below 18 of 20 human rounds (Scarcity) or 22 of 24 (Kingdom)"

19. Rules and onboarding: after the Steal tooltip, add "In Kingdom: Raid takes 2 Grain and 1 Gold unless the target is on guard; then you pay them 1 Grain."

**Spec and engine follow-ups (not proposal text)**
- S §8.3 step 6, App. A "then a seeded lot" → the chaos-round text above. Regenerate App. A from config: Throne +2, Throne defence 0, the invasion, the incursion and the PEACE/LORD observation lines. Use `L` for lord tiles in the OWNERS grid.
- E: show `fizzled` and `waylaidNext` only to their actor or victim. Give the lord no tie wins (`o >= 0 && o < LORD`). Apply the once-per-tile credit. Free claims on lord land. No upkeep jump. Count only successful fights (l.656). Make the incursion a card with bridge-only landing and 3 rounds. Exempt the Throne in the Chronicle path. Use a seeded order for NAP conflicts. Set `coupEvicts: false` in TUNE. Rotate personal-card targets freely by XOR.
