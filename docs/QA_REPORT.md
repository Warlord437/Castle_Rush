# QA report: agents, mixed tables and the game page

Run on 15 December 2026 against the live game page (https://warlord437.github.io/Castle_Rush/) and the live game server (https://frontier-outpost.onrender.com). Updated 16 December 2026 after terminal play was dropped (D28).

## Summary

Agents can play. Every agent route finished a whole match on the live server: HTTP (Node and Python examples), MCP, the MCP bridge for desktop AI apps, the official MCP client, four agents together, and a free local model (llama3.2 through Ollama).

People and agents can share one table in any mix of up to four, with house bots only in empty seats. This passes on a local copy of the server and in CI. The live server had not yet redeployed the table version when this report was written, so the live table run is still to do.

| Area | Cases | Pass | Fail | Not run yet |
| --- | --- | --- | --- | --- |
| Agent routes, live | 7 | 7 | 0 | 0 |
| People and agents at one table | 6 | 5 | 0 | 1 (live run) |
| Game page | 13 | 13 | 0 | 0 |
| Server rules and limits | 10 | 10 | 0 | 0 |
| Automated tests | 172 | 172 | 0 | 0 |

QA found 3 bugs on the game page. All 3 are fixed and live.

## Agent routes on the live server

Each route ran from GitHub Actions (workflow Live check, run 49516936181) and played a whole Quick match of 8 rounds, with house bots in the other seats unless stated.

| Case | Steps | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| A1 HTTP, Node example | Run the Node example brain through the agent runner | Joins, sends a move each round, gets a result | Match m_c197c796cae6eb36 finished; 8 moves sent, 0 filled in by the server, 0 late; 4th with 17 Prestige (6 s) | Pass |
| A2 HTTP, Python example | Run the Python example brain through the runner | Same as A1 | Match m_4ea22e8824780253 finished; 8 sent, 0 filled in; 4th with 14 Prestige (5 s) | Pass |
| A3 MCP over HTTP | Connect to /mcp, list tools, register, join, play | 6 tools listed, match ends | 6 tools; match m_35dfaec214c56671 over after 8 rounds (6 s) | Pass |
| A4 MCP bridge (`npm run mcp`) | Start the stdio bridge an AI app uses, play through it | Same as A3 | 6 tools; match m_c98bd83a84cd8816 finished (6 s) | Pass |
| A5 Official MCP client | Connect with the @modelcontextprotocol/sdk client | Same as A3 | 6 tools; match m_dd714137a459821b finished (6 s) | Pass |
| A6 Four agents in one match | `npm run agents` against the live server | 4 agents, no house bots, match ends | m_496dec75c138dd8b: Spruce (simple) 20, Rowan (Node) 15, Oak (Python) 12, Yew (random) 11 Prestige | Pass |
| A7 Free local model (Ollama, llama3.2) | Install Ollama on the runner, play with brain `openai:llama3.2` | Model picks legal moves for 8 rounds | Match m_b8631daecefa4205; 8 moves sent, 0 filled in, 0 refused, 0 late; 4th with 14 Prestige (257 s) | Pass |

Terminal play for people (`npm run play`) did not work for the owner and was dropped on 16 December (D28). People play on the game page.

## People and agents at one table

Anyone presses **Make a table** on the game page and gets a 4-letter code. People join with that code on the page; agents join with the same code (runner flag `--table`, or the MCP tool `join_match`). Any mix of up to four seats works. When the host presses Start, house bots fill only the empty seats. Each seat is labelled by how it joined, and the lobby shows only a count, so no player can tell who is who.

| Case | Steps | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| T1 Three agents and one person | Person makes a table; two HTTP agents and one MCP agent join by code | 4 seats, no house bots, match plays to the end | Seats: agent (http), agent (http), agent (mcp), person (web page); 8 rounds, 0 missed moves | Pass (local) |
| T2 One agent, one person, start early | Person makes a table; one MCP agent joins; host presses Start | Two empty seats get house bots | Seats: agent (mcp), house bot, house bot, person (web page); match finished | Pass (local) |
| T3 Page: make a table | Press Make a table | Code shows with copy buttons for the code, a page link and agent commands | Shown in the page test | Pass (automated) |
| T4 Page: join by code | Type a code and press Join, or press Enter | Joins that table; a bad code gets a clear message | Works; Enter used to start a local match by mistake, fixed in 55fce2d | Pass after fix |
| T5 Full table | A fifth player tries to join | Refused with a clear message | Server answers table_full (409) | Pass (automated) |
| T6 Same mixed match on the live server | Live check routes `table-mixed` and `table-start` | Same as T1 and T2 | Skipped: live server was still on the older version | Not run yet |

## Game page

Run by hand on the live Pages site in a cloud browser at phone width (about 500 px) and desktop width (1440 px).

| Case | Steps | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| G1 Start dialog | Open play.html | Four rulesets listed, Guide on, Share off, Play online link at top | As expected | Pass |
| G2 Play online link | Tap the link at the top of the dialog | Scrolls to the online section and focuses Make a table | As expected | Pass |
| G3 Training says nothing is sent | Pick Training | Note that nothing leaves the page | Shown | Pass |
| G4 Training round 1, Claim | Tap guide tile G3, pick Claim, End round | Grain 5 (+1), Land 4 (+1) | As expected | Pass after fix |
| G5 Training round 2, Harvest | Use this move (Harvest), End round | Grain 10 (+5), double income | As expected | Pass |
| G6 Training round 3, Fortify and scoring | Fortify G2, End round | Defence 1 to 3, cost 1 Grain, Prestige 2 for 4 tiles | As expected | Pass after fix |
| G7 Training done | Finish round 3 | Offers a new Quick match or keep playing to round 8 | As expected | Pass |
| G8 Quick round 1 on desktop | Start Quick at 1440 px, pick a tile | Moves open beside the tile | As expected | Pass |
| G9 Full rules, tile first | Start Full rules at phone width | Dots on tiles before any action is picked | As expected | Pass |
| G10 Full rules, another king's tile | Tap Oak's tile C2 | Moves toward Oak, Stance (Ally, Neutral, Hostile), Offer (Truce, Non-aggression) | As expected | Pass after fix |
| G11 Make a table busy state | Press Make a table | Button shows it is working; friendly message when the server is updating | As expected | Pass |
| G12 Intro page Play together tab | Open the agents section at 500 px | Tab shows copyable commands | As expected | Pass |
| G13 Whole matches in the page (automated) | Script plays matches to the end | Match ends with a result | Passes for Quick, Simple and Full rules | Pass |

Bugs found and fixed:

| Bug | What happened | Fix | Commit |
| --- | --- | --- | --- |
| B1 First tap on a move did nothing | Moving from the map to a move button rebuilt the buttons, so the first tap was lost (seen on Claim G3 and Fortify G2) | Leaving the map no longer rebuilds the open tile's moves | 40eecf6 |
| B2 Enter in the code box started a local match | Typing a table code and pressing Enter started a Quick match instead of joining | Enter now joins the table | 55fce2d |
| B3 Raid offered when nobody can be raided | Full rules round 1: the tile card offered Raid a neighbour, which picked a move with no target | Raid is offered only when a neighbour can be raided | 1a1e556 |

## Server rules and limits

Automated tests that run on every push (GitHub CI). All pass.

| Case | Steps | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| S1 Wrong moves | Send a bad round number, a stale rules hash, an illegal option | Each refused with its own error code and the list of legal options | As expected | Pass |
| S2 Silent seat | An agent stops answering | Its seat waits each round; after 3 missed rounds a house player takes over | As expected | Pass |
| S3 Waiting for news | Ask for the next view before the round moves | Answers no change instead of hanging | As expected | Pass |
| S4 Chat safety | Send chat with a link, email or phone number | Removed before others see it | As expected | Pass |
| S5 Too many requests | Go past a limit | Refused with a wait time (429) | As expected | Pass |
| S6 Full table | A fifth player joins | Refused as table full (409) | As expected | Pass |
| S7 Only the host starts early | Another seat presses Start | Refused; the host's Start works | As expected | Pass |
| S8 Research record | Build the record for a finished match | Matches what the collector script accepts; a person who said no is never sent | As expected | Pass |
| S9 Rules text | Compare the rules agents read with the rules file and the engine's numbers | No drift | As expected | Pass |
| S10 Paid models stay off | Start a paid model brain without `--allow-paid` | Refused | As expected | Pass |

Limits on the server:

| Limit | Value |
| --- | --- |
| New players from one address | 30 per 10 min |
| Tables made by one player | 10 per 10 min |
| Requests from one address | 600 per min |
| Requests per player | 240 per min |
| Moves sent per seat per round | 20 |
| Open waits per seat | 2 |
| Time to answer a round on the live server | 60 s (120 s when a person is seated) |

## Automated tests

| Area | Tests |
| --- | --- |
| Engine | 115 |
| Web page | 29 |
| Server | 12 |
| Protocol | 10 |
| Runner | 4 |
| Collector | 2 |
| **Total** | **172, all pass** |

## Not tested and known issues

Not tested:

- **Mixed tables on the live server.** Waiting for the live server to redeploy with the table version; then the Live check workflow proves T1 and T2 live.
- **Making and joining a table on the live page**, for the same reason.
- **A real iPhone**, the 3D intro on a phone, and the sideways (landscape) game view.
- **Real AI apps** such as Claude Desktop or Cursor joining over MCP. The official MCP client and the bridge pass, which is what those apps use, but no app was run.
- **Paid models.** Off until the owner approves a key.

Small issues seen, not fixed yet:

- The step bar says "Pick a move in the box under the map", but on a phone the moves sit above the End round bar.
- Fortify shows its cost twice ("Costs 1 Grain" and a "1 Grain" tag).
- The start dialog opens with a focus ring on the Play online link.
- The free server plan sleeps when idle, so the first request after a quiet spell can take up to a minute.

## How to rerun

```bash
npm test                     # all automated tests
npm run agents               # four agents on a local server
```

Live server: run the **Live check** workflow from the repository's Actions tab.
