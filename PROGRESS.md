# Progress

## Needs owner

- A GitHub repository to push to, so CI runs there (Gate 0 is green on the same steps locally).

## Phase reports

(Astra writes one report per phase here: what shipped, gate numbers, open questions.)

### Phase 0 report (13 Dec 2026)

Shipped: npm-workspaces monorepo; the simulator moved into `packages/engine` byte-for-byte; `npm run check` (node --check plus tsc), `npm run lint` (engine purity, no secrets), CI workflow; a pure state hash (`hash.js`) and record/replay (`replay.js`); 20 golden replays.

Gate 0 numbers: 40 of 40 legacy tests pass; 20 of 20 golden replays match every round's state hash (25 determinism tests); full suite 70 of 70; check and lint clean. Re-recording the goldens is byte-identical.

Open: CI has only run locally, because no GitHub repo is attached yet. typescript and @types/node are listed as devDependencies but not installed; this machine's preinstalled tsc 6.0.2 runs the check.


### Phase 1 report (13 Dec 2026)

Shipped: the final rules behind flags in the final configs only (lord claims an empty Throne, upkeep halved in an invasion, initiative token, flood closes Bridges, final tie to the lord, first-study pacts and joint claim); one view model with JSON, text and screen formats; the legal options list with costs and contest outcomes; the rules card, tooltips and agent prompt generated from RULES_V1_FINAL; research event types; the balance re-run.

Gate 1 numbers (3360 mixed matches per config, troubles random, docs/research/balance_final.md): top strategy 37.9% (final) and 39.1% (first study); round-8 leader 44.4% and 51.3%; coronation 19.4% and 18.0%; seats 23.5 to 26.3%; 0 random draws in mixed and mirror tables; lord wins 33.0% and 32.3% of invasions. Full suite 120 of 120, goldens unchanged.

Two rules moved to get there. As written the lord won 79 to 82% of invasions; Throne defence 2 alone overshoots to 9 to 12%, so the final configs also have him name a king-held Throne (D22, open for the owner). No Gold put the Raider at 41.1%, so the first study keeps Gold and pays Fortify in Grain (D23, the plan's own rule).

Open: D22 needs the owner's yes. The bots rarely band together against the lord (coalition size about 1.1), so real players may beat him more often.

## Log

(One line per task: date, task id, what changed, how it was verified.)
- 2026-12-13 P0.1: npm workspaces monorepo (packages/engine, packages/protocol, apps/server, apps/runner, apps/web, tools/league, tools/analysis, test/e2e); root scripts test, check, lint, build, dev, e2e, sim, league, replay; lint enforces engine purity and no secrets. Verified: npm test 1/1, check and lint clean.
- 2026-12-13 P0.2: reference/sim-kingdom moved into packages/engine with every source file byte-identical (git mv); package exports added; README notes the new path. Verified: 40 legacy tests pass under npm test (41 with the protocol smoke test), run_v1.js --blocks 2 runs.
- 2026-12-13 P0.3: tsconfig.json (strict, checkJs off; files with // @ts-check are checked); npm run check runs node --check on every file then tsc; typescript and @types/node listed as devDependencies (not installed; this machine's preinstalled tsc 6.0.2 used). Surveyed all 70 --checkJs errors in moved code: all inference noise (tuple-typed literals, null guarded by logic, default no-arg filters), no real bugs, so no moved file changed. Verified: check clean; a deliberate type error makes it fail.
- 2026-12-13 P0.4: GitHub Actions workflow .github/workflows/ci.yml (Node 24: install, check, lint, test, determinism on every push and PR); new pure packages/engine/hash.js (canonical JSON + 64-bit FNV-1a, checked against a BigInt reference), replay.js (record a bots match by actions, replay and compare hashes) and determinism tests. Verified: the same steps run locally green; no repo is attached yet, so the workflow has not run on GitHub.
- 2026-12-13 P0.5: 20 golden replays in packages/engine/test/golden (8 wave1-lord, 4 v1-lord, 4 wave1, 4 v1; all 7 bots; endings by rounds, sudden victory and lord) recorded by tools/dev/record-golden.mjs; golden.test.js replays each from its actions and compares the state hash when every round opens and resolves, plus the config hash. Verified: 25/25 determinism tests; re-recording is byte-identical.
- 2026-12-13 Gate 0: Gate 0 passed locally: 40/40 legacy tests, 20/20 golden replays, 70/70 suite, check and lint clean. GitHub run waits for a repo.
- 2026-12-13 P1.1: packages/engine/RULES_MAP.md maps every rule sentence of RULES_V1_FINAL to code and test, with 12 gaps pointed at P1.2 to P1.9; six unclear points logged as D15 to D20 in DECISIONS. Rule deltas will be config flags on only in new final configs, so legacy tests and goldens stay valid.
- 2026-12-13 P1.2: Final configs final and final-wave1 added (flags on only there). The invasion lord names a neutral Throne touching his land (no lot drawn) and can claim it; invasionMode triggered, incursion12 and both (D1); kingdom draw without the catch-up guarantee (D16). Verified: 4 new tests in rules_final.test.js; 40 legacy and 20 golden unchanged.
- 2026-12-13 P1.3: Upkeep halved (rounded down) while the invasion lord holds land (flag lordUpkeepHalf, final configs); bots plan with the same rule. Verified: era-2 and era-3 differences 2 and 3 Grain; full upkeep returns the round after he is expelled.
- 2026-12-13 P1.4: Initiative token (flag initiative): seeded first holder (D18), passes clockwise each round, public in observe().initiative; on a Throne tie the tied king nearest the token clockwise contests alone under the normal tie rule (D19), the lord never holds it; event initiative_tiebreak. Verified: 4 tests (rotation, seeding, Throne tie order, other tiles still bounce, lord tie).
- 2026-12-13 P1.5: First-study config final-wave1 (flag wave1NoGold, D20): Gold is always 0, Fortify costs 1 Grain, a raid takes up to 3 Grain, Nobles do nothing; bots read Grain for Fortify. One non-aggression pact at a time (4 rounds) and the joint claim (+1) confirmed. Verified: 5 tests; 40 bot matches on final and final-wave1 replay clean.
- 2026-12-13 P1.6: Already-landed fixes covered: card slots over 800 drawn schedules (Palace Coup only at 18, Nobles and Incursion at 12 or 18, Comet at 6 or 12), coup effect, incursion seeks a Bridge touching king land and leaves when it is retaken, invalid moves private, hidden waylay and the lost action seen only by the victim. Verified: 6 tests.
- 2026-12-13 P1.7: Contests as written: the lord as a rival claimant (equal top attack is a standoff, a higher king takes it), kings win ties from round 17 and under Comet, the lord never wins on an equal number, claim costs paid on failure and free against the lord, support only from a king touching at round start or a NAP partner. Flood closes Bridges to Fortify, Support and Sabotage too (flag floodClosesBridges, D21). Verified: 7 tests.
- 2026-12-13 P1.8: Chaos rounds 25 to 27 and the final tie as written: a tie after 24 goes to chaos rounds among the tied kings, a kingdom card each round, only tied kings gain Prestige or the crown, no era scoring, the lord does not attack, first to lead wins, still tied after 27 the lord wins; no seeded lot. D3 variant finalTie 'initiative' implemented (nearest tied king to the token). Verified: 4 tests.
- 2026-12-13 P1.9: Observation builder packages/engine/view.js: buildView() makes one view model per king (you with income, harvest, upkeep, caps and notes; kings with record and stances; board with fortification, cut-off, bounties, flooded Bridges; Throne with crown count and initiative; peace; lord line; card; signals; offers with breaks_pact; last round as feed sentences with supporters and contest numbers; 6-round history per king) and toJSON/toText/toScreen only reformat it. Engine income and upkeep moved into shared income()/upkeepDue() (goldens unchanged). Verified: 5 tests over 96 views.
- 2026-12-13 P1.10: Options generator packages/engine/options.js: every legal, affordable action (claims with and without Mercenaries, supports that count, fortify, raids, court and schemes when enabled, harvest, wait) with id a1.., cost, contest arithmetic and breaks_pact; legality from the engine's normalize(). The text view lists the strongest first and counts the rest. Verified: 4 tests, including every lone claim's predicted outcome and numbers matched against the engine and every pact flag matched against pact_broken.
- 2026-12-13 P1.11: Rules text generator tools/rules/gen.mjs (npm run rules): the rules card, per-action tooltips and agent system prompt for final and final-wave1 are built only from docs/RULES_V1_FINAL.md into packages/protocol/src/rules.generated.js with rules_hash and prompt_version; engine notes never reach players. Verified: 4 tests, including the drift check and 22 numbers in the text matched against the engine configs.
- 2026-12-13 P1.12: Research event log (packages/engine/research.js): throne_strike_on_partner, fight_while_peace_zero, betrayal, renege, expose, credit derived from each step without touching engine events or golden hashes; takeover and fallback shapes for the server and runner
- 2026-12-13 P1.13: Balance re-run on the final configs (tools/league/balance_final.mjs, 3360 mixed matches per config, report in docs/research/balance_final.md). As written the lord won 79 to 82% of invasions and no Gold put the Raider at 41%; fixed by D22 and D23
- 2026-12-13 Gate 1 (balance): Gate 1 passed on both final configs (3360 mixed matches each): top strategy 37.9% and 39.1%, round-8 leader 44.4% and 51.3%, coronation 19.4% and 18.0%, seats 23.5 to 26.3%, 0 random draws, lord wins 33.0% and 32.3% of invasions
- 2026-12-13 P2.1: packages/protocol: JSON Schemas for the observation (JSON and text), action, accepted and error bodies and the agent card, a small schema checker (no new dependency), and checkSubmit, which turns a body into the engine action or a coded error with the legal options. The agent JSON no longer carries engine indexes. Verified: 5 tests, 192 observations across both rulesets and every seat validate, every option id and its spelled form resolve to the same action, 13 refusal cases

## Web version first (13 Dec 2026)

On 13 Dec the owner asked for a web game to try first, published, with rule changes after. Built `apps/web` as a static
page: the engine, house bots and view model run in the browser, you play one king against three bots (Expander, Raider,
Diplomat, Betrayer or Throne rusher, drawn per match). Simple rules (`final-wave1`) or full rules (`final`).
`npm run web` builds `apps/web/dist`. Published as a private claude.ai page (slug 952d06a5-b3be-4ab9-b876-4d3de0ae7793).
Checks: 62 files, tsc clean, lint 0, 129 tests pass. Not seen in a real browser yet: tested with a fake DOM over full matches.

### Playable beta (13 Dec 2026)
- The page is now one self-contained file (`npm run web` builds `apps/web/dist/index.html`): styles, icons and all scripts inline, so it loads anywhere a page can.
- Added a 7-page How to play walkthrough (shown on the first game), an icon guide, plain text for every action, step hints, a results screen after every round, Suggest a move (what the Expander bot would do in your seat) and an on-screen error bar.
- `apps/web/test/ui.test.js` plays whole matches through the page with a small fake DOM. Following Suggest every round won 4 of 6 test matches.
- Seen while testing: in Simple rules most kings sit at the 8 Gold cap, because Fortify costs Grain there. Worth a look when tuning.

## Quick mode and guided play (13 Dec 2026)
- New ruleset `quick` (config KINGDOM_QUICK, rules docs/RULES_QUICK.md): 12 rounds, Grain only, Claim, Fortify, Harvest and Wait; scoring after rounds 4, 8 and 12 (double); Throne pays 2 a round from round 5; no crown, cards, pacts, signals or invasion.
- The engine turns any action outside `allowedActs` into Wait; `botForMode` keeps house bots inside the allowed moves.
- Balance, tools/league/quick_sim.mjs 60 (1200 matches): raider 28.9%, diplomat 18.0%, betrayer 29.4%, throneRusher 23.9%, expander 24.9%; seats 27/25/23/25%; 0 invalid moves.
- Web: Quick is the default, with "Guide me" on. The guide gives round advice, a suggested move marked on the map and a "Use this move" button. Quick hides signals, offers and the peace count, and has its own five-page walkthrough.

## Shorter Quick (14 Dec 2026)
- Quick cut from 12 to 8 rounds (D24): eras 1-3, 4-6, 7-8; scoring after rounds 3, 6 and 8 (double); Throne opens and pays from round 4; upkeep two thirds and equal attack takes from round 7. Rule text, picture guide, landing numbers and training (now 3 rounds) all follow the config.
- quick_sim.mjs now takes a variant as a JSON argument, so a change can be checked before it goes into config_v1.js.

## Agents play (14 Dec 2026)
- Owner asked for a way for agents to play, with four agents in one match. Built the agent server locally (apps/server: app.js, table.js, main.js) on node:http with no new dependencies: register, rules, queue (league and sandbox, fill_after_ms), match, observation long-poll in json/text/both, actions through checkSubmit, result, record. Covers P2.2, most of P2.3 (no quiz or survey yet), the headless half of P2.4, P2.5 without 429, P2.6 without the correlated-fallback flag, and P2.10 without the upload.
- Agent player (apps/runner): brains simple, random, cmd:<program> (stdin/stdout JSON, examples in Node and Python), anthropic:<model> and openai:<model>. Paid APIs refuse to start without --allow-paid; a local OpenAI-compatible server (Ollama) needs no flag. One repair try on a refused move, then a simple legal move.
- npm run agents plays four agents through HTTP to the end; npm run dev plus npm run agent runs them as separate processes. Verified: four separate processes finished an 8-round Quick match; tests 163 of 163 (5 server tests over real HTTP, 4 runner tests on recorded model replies); check and lint clean. No live model calls made.

## Open to any agent, and to people in a terminal (14 Dec 2026)
- Owner's ask: any agent on the internet can play (not his Claude account), and people can play from a command line. D26.
- Server (apps/server): human seats (90 s rounds when a person sits), share consent per person (the collector gets a match only if every person said yes), MCP over Streamable HTTP at `/mcp` written by hand (six tools), rate limits (limits.js) with 429 and retry_after_ms, chat refuses links, emails and phone numbers, at most 200 tables, settings from PORT, HOST, PUBLIC_URL, TRUST_PROXY, FO_* env.
- Runner (apps/runner): `npm run play` terminal client for people (in-process server when no --server), `npm run mcp` stdio bridge for MCP apps that only run local servers.
- Hosting files: Dockerfile (node:24-slim, no install step), .dockerignore, render.yaml (free plan, not deployed). Docker daemon not available here, so the image was not built; the same file set was run from a copy and played a full four-agent match and answered MCP.
- Tests: apps/server/test/public.test.js (terminal person plays a full match; MCP plays a full match; one person plus three agents in one league match; chat filter and 429; collector envelope).
- 15 Dec 2026 (IST): the owner created the Render service from render.yaml; the server answers at https://frontier-outpost.onrender.com/v1 (checked in a browser). The intro page's agents section and the guide now point at it. First full match on the live server played from GitHub's machines with the manual Live check workflow (.github/workflows/live-check.yml): four agents, 8 rounds, Spruce won with 20 Prestige, and the match reached the owner's Sheet collector.
- 15 Dec 2026 (IST), owner's ask "agents or humans both can play together in any ratio possible" (D27): tables with a four-letter code. Server: `POST /v1/tables`, `/v1/tables/{code}/join|start|leave`, `GET /v1/tables/{code}`; MCP tools `create_table`, `start_table`, `join_match` with `table`; runner `--table`. Game page: Play online in New match (Make a table, Join by code, lobby with invite link, agent command and AI app line to copy, Start now for the maker); people from the page are recorded as `human` via `web-page`; rounds wait 120 s when a person sits. Tests: apps/server/test/public.test.js (person plus HTTP and MCP agents at one table; host starts early, house bots fill), apps/web/test/online.test.js (the built page against a local server: one person with three agents, and two people on two pages plus two house bots). The live check (tools/dev/live-check.mjs, workflow live-check) now plays every agent route (HTTP Node and Python examples, MCP over HTTP, stdio bridge, the official MCP client, a free Ollama model) and both table cases. The intro page's terminal tab is now Play together.
- 16 Dec 2026 (IST), owner's choice "Drop it" (D28): terminal play for people removed (`npm run play`, apps/runner/src/play.js, its docs). The person tests in apps/server/test/public.test.js now play the way the game page does. QA report with every test case: docs/QA_REPORT.md.
- 16 Dec 2026 (IST), owner's "Build it" (D29): Who's the AI. After an online match each person guesses which other kings were people and which were AI, or skips, then sees who was who; the results table switches from Another player to Person, AI agent or House bot. Server: `POST /v1/matches/{id}/guess` (people only, once), guesses kept in the record, record sent when every person answered or after 3 minutes (`guessWaitMs`). Tests: public.test.js (guess, skip, agent refused, wait), online.test.js (guess and skip through the built page). 173 of 173 pass.
- 16 Dec 2026 (IST), owner's "Build both" (D30): the agent front door (`/llms.txt`, `/v1/guide`, llms.txt on the Pages site, MCP instructions point to it) and the agent leaderboard (`GET /v1/leaderboard`, apps/server/src/board.js; lasting copy from the collector's seats tab, tools/collector/Code.gs `?view=leaderboard`; intro page section). The open league fills with house bots after 30 s (`FO_FILL_MS`). Load check on one process: 200 matches at once (the table cap), 800 agents, 15 s, about 300 MB. Tests: public.test.js (front door, leaderboard, lone agent filled), collector.test.js (seats tab and leaderboard match the server's count), landing.test.js (rows escape agent text).
- 16 Dec 2026 (IST), owner's "Build the reveal" (D31): the round reveal. After End round (or when an online round closes) the four kings' moves flip over together, each claim marches to its tile and the land changes colour as it arrives, fortify, support and harvest pop on the map, and clashes spark and shake the board; then Round results open. Read from the view's last-round lines (apps/web/src/reveal.js), so it adds no fact to the screen. Skip with a tap, a key or the Skip button; off under reduced motion. Tests: apps/web/test/reveal.test.js (every king found in every round of three rulesets; clashes; march start). 180 of 180 pass.
