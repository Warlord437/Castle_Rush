# Frontier Outpost Kingdom: Quick mode rules

Quick mode is the first study cut down for new players (13 Dec 2026; cut from 12 to 8 rounds on 14 Dec 2026). Engine config `quick` in packages/engine/config_v1.js; balance checked with tools/league/quick_sim.mjs. Rule text for the Quick mode card, tooltips and agent prompt is written only here.

---

**Players and goal.** Four kings share one kingdom for 8 rounds. The other kings may be people, AI agents or a mix, and you will not be told which. The king with the most Prestige after round 8 wins, and all four kings are ranked 1 to 4.

**The round.** All kings choose at the same time. You choose one action. Nothing is shown until the reveal, when everything resolves at once. If you send nothing or a move that is not allowed, you wait, and only you are told why.

**The map.** The board is 9 by 9, with columns A to I and rows 1 to 9. Tiles touch only up, down, left and right. You start with your castle, 2 farms and 4 Grain. A castle can never be taken. Rivers cannot be owned or crossed. The Bridges E2, H5, E8 and B5 cross the river. The Throne is E5, and only the four Royal Mines E4, F5, E6 and D5 touch it. Nobody can claim the Throne in rounds 1 to 3.

**Grain.** Grain is the only resource. At the end of each round every tile you own that links to your castle through your own tiles pays you: a castle, a farm or a village pays 1 Grain. Other tiles pay nothing. You then pay upkeep in Grain equal to half the tiles you own other than your castle, rounded down, and two thirds from round 7. If you cannot pay, you pay all your Grain and your farthest tile turns neutral. You can keep at most 12 Grain. A tile with no link to your castle pays nothing, and if it is still cut off at the end of the next round it turns neutral.

**Actions.** Claim a tile next to your land. It costs 1 Grain if neutral and 2 Grain if another king owns it, and you pay even if the claim fails. Fortify one of your tiles for 1 Grain. It defends at 2 more this round and next. Harvest for free, and your linked tiles pay twice this round. Wait does nothing.

**Contests.** A claim attacks at 2. An owned tile defends at 1, or 2 for forests and villages, plus 2 if fortified. A neutral tile and the Throne have no terrain defence. If two or more kings claim the same tile with the same attack, nobody takes it. Otherwise the claimant takes the tile if his attack is higher than its defence. From round 7 an attack equal to the defence also takes it. What touches what is judged by ownership at the start of the round. A captured tile loses its fortification.

**Prestige.** At the end of rounds 3, 6 and 8 you score 1 for every 2 tiles you own, castle included, rounded down, plus 1 for each village, and the round 8 score counts double. Holding the Throne at the end of a round scores 2, from round 4 on. Ties go to the most rounds on the Throne, then the most tiles, then the most Grain, then by lot.

**What you see.** Everyone sees every king's Grain, Prestige and tiles, every tile's owner and fortification, cut off tiles and the results of last round.
