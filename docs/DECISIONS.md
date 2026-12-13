# Decisions log

Open choices for the owner, with the default the builder must use until the owner decides. Add new entries at the bottom in the same format. When the owner decides, write the decision and the date under the entry and remove "Open".

| # | Question | Options | Default to build | Status |
| --- | --- | --- | --- | --- |
| D1 | How does the foreign lord's invasion fire in the first study? | (a) table-triggered only (no successful fight by round 12); (b) a Foreign Incursion at round 12 in every match, Bridge rotated; (c) both | Build all three behind `invasionMode: 'triggered' \| 'incursion12' \| 'both'`; default `triggered` plus the normal incursion card | Open |
| D2 | Does the first paid study test people treating people? | (a) labelled versus unlabelled AI first, people versus people in a second wave; (b) half the participants at 2-human tables | Matchmaker supports both via the composition schedule; default (a) | Open |
| D3 | Final tie after chaos rounds | (a) lord takes the crown (current rules); (b) initiative token decides | (a), behind `finalTie: 'lord' \| 'initiative'` | Open |
| D4 | First study without Gold (`wave1NoGold`) | Keep if Gate 1 passes; otherwise Gold stays and only Fortify is paid in Grain | Build the flag; Gate 1 decides | Open |
| D5 | What are the "10M Astra credits"? | API dollars, API tokens, ChatGPT workspace credits | Verify with a one-cent call (P9.1); Haiku-only if not API credits | Open |
| D6 | Fallback when an agent misses a round | Wait, or repeat its last legal action | Wait; flag correlated fallbacks | Recommended |
| D7 | Outside agents in studies | Never; league only; later waves | League only until wave 2 | Recommended |
| D8 | Agents get chat in the first study | Yes; signals only | Yes, same 100 character limit | Recommended |
| D9 | `reasoning` field for agents | Required, optional, off | Optional | Recommended |
| D10 | House models at a human's table | One family; two families mixed | Two families mixed, once the agent pilot has measured collusion | Recommended |
| D11 | MCP for house agents | In-process only; also over MCP | In-process; MCP for outside agents | Recommended |
| D12 | Webhook transport | Version 1 or later | Later | Recommended |
| D13 | Which Astra snapshot | GPT-6 Astra ($10/$50 per M) or GPT-6.2 Astra ($8/$40) | Pin one in config and record why; prices checked 7 Dec 2026 | Open |
| D14 | Hidden end versus fixed 24 rounds | Fixed 24 (current rules); hidden end between 22 and 26 | Fixed 24 | Recommended |
| D15 | Bounty waves: the simulator puts 7 timed bounties on the board (rounds 2 to 20); the final rules only say a bounty pays its owner and that Palace Coup can create one | Keep the waves (as balanced); drop them (text only) | Keep the `bountyWaves` list as simulated (an empty list drops them); the rules text needs a sentence if kept. Logged by the builder, 13 Dec 2026 | Open |
| D16 | Catch-up guarantee: the simulator redraws until the 3 kingdom cards include Plague, Refugees, Nobles or Coup; the text has no such rule | Keep the guarantee; uniform draw within the slot limits | Uniform draw, as the text says (`catchUpGuarantee: false` in `final` configs); Gate 1 re-checks balance. Logged 13 Dec 2026 | Open |
| D17 | Deals (later waves) are described but have no engine support | Build with the later-wave work; build now | Later wave; not in phase 1. Logged 13 Dec 2026 | Recommended |
| D18 | Who holds the initiative token in round 1 | Oak always; seeded per match | Seeded per match from its own random stream, so every seat holds it equally often across matches; it is public from round 1. Logged 13 Dec 2026 | Open |
| D19 | Initiative on a Throne tie: must the chosen king's attack beat the defence, or does the round-17 and Comet equal-number rule apply to him too | Strictly beat; same tie rule as a lone claimant | Same rule as a lone claimant (equal wins from round 17 and under Comet), so the Throne contest reads one way. Logged 13 Dec 2026 | Open |
| D20 | `wave1NoGold`: "every Gold amount on a tile or card is ignored" | Read as zero | Every Gold gain and loss is zero: Gold Strike, the Wedding gift, Bandit Raid, Refugees' Gold and gold bounties do nothing; Jealous Nobles costs nothing and never forces a lost tile; Gold is not shown. Logged 13 Dec 2026 | Open |
| D21 | Flood "closes the Bridges to every action" | Which actions | Claim, Fortify, Support and Sabotage on a Bridge tile are invalid while it floods; the lord never names a flooded Bridge; land that touches only across a Bridge does not count for raids. Owning a Bridge still counts as touching for support. Flag `floodClosesBridges`, final configs only. Logged 13 Dec 2026 | Open |
| D22 | The lord won 79 to 82% of invasions in the Gate 1 re-run (target 25 to 50%). The named lever (Throne defence 2) alone drops it to 9 to 12%, because kings then retake the Throne and he never takes it back | (a) Throne defence 2 only; (b) Throne defence 2 and he names the Throne whenever a king holds it and it touches his land; (c) leave as written | (b), flags `lordThroneDefence: 2` and `lordSeeksThrone: true`, final configs only: he wins 33% (final) and 32% (first study) of invasions over 503 and 465 invasions; every other target still met. This is a rule change beyond the plan's lever and needs the owner's yes. Logged 13 Dec 2026 | Open |
| D23 | `wave1NoGold` put the Raider at 41.1% in mixed tables (target 40%) | As the plan says: turn it off, keep Fortify in Grain | First study keeps Gold (start 3, raid takes 2 Grain and 1 Gold) and pays Fortify 1 Grain, flag `fortifyInGrain`. The no-Gold rule stays in the engine behind `wave1NoGold`, off. Top strategy then Expander 39.1%. Logged 13 Dec 2026 | Decided by the plan's Gate 1 rule |
