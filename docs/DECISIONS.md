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
