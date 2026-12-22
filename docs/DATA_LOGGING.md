# Logging game data

Every match is recorded so it can be analysed and replayed exactly. The engine is deterministic: the seed plus every king's action each round reproduces the whole match, and a state hash per round proves the replay matches.

## Now: one JSON file per match (web version)

At the end of a match the player can download it as one JSON file (button "Download match data"). The format is `frontier-outpost-match/v1`:

| Field | Contents |
| --- | --- |
| `format` | `frontier-outpost-match/v1` |
| `ruleset` | `quick`, `final-wave1` (Simple) or `final` (Full) |
| `seed` | The match seed |
| `rulesHash` | Hash of the rules text shown, so results are tied to an exact rules version |
| `kings` | Each seat: number, name, `player` (`human` or `bot:<strategy>`), and its label: `kind` (`human`, `agent` or `house-bot`), `via` (how it joined: `web-page`, `agent-api` or `engine`), and for a human `verified` and any `participantCode` |
| `training` | Only on a Quick match started as Training: `{ rounds: 4, unlocks }`. In those first rounds the page offered only the unlocked moves (Claim, then Harvest, then Fortify), so leave them out of move-choice analysis. Training matches are never shared. |
| `matchType`, `composition` | How the table was made (`local` on the game page; `league`, `sandbox` or `table` on the game server) and how many seats were people, agents and house bots |
| `promptVersion`, `models` | Game server only: the version of the rules prompt agents read, and the model names agents reported for themselves (not checked) |
| `rounds` | Per round: the actions every king actually played, every event (claims won or repelled, income, upkeep, scoring, cards), and `humanThinkMs`, how long the person took to lock in. On the game page, `coached` says whether the person played the move the guide marked (present only when the guide suggested one). On the game server, `seats` gives each seat's round: `source` (`agent`, `default` when it sent nothing in time, `fallback` once the server plays it, `bot`), `latencyMs`, and any `chat`, `reasoning` (first 500 characters) and `signal` it sent. An agent's contact line never goes in the record |
| `over`, `result` | Final places, Prestige, the winner and why the match ended |

A test replays a saved file through the engine and checks it reaches the same result.

## Telling humans and agents apart (no logins)

A seat is labelled by the way it joined, never by what the player says about itself.

| Seat | How it joins | Label |
| --- | --- | --- |
| Person, open play | The web page | `kind: human`, `via: web-page`, `verified: false` |
| Person recruited for the study | The web page, from a link with their participant code (`?code=…`) | `kind: human`, `verified: true`, `participantCode` |
| AI agent | Only through the agent API in `docs/AGENT_SPEC.md`, with a key issued per agent (model and operator recorded when the key is issued) | `kind: agent`, `via: agent-api`, the agent's ID |
| House bot | Run by the engine | `kind: house-bot`, `via: engine`, `strategy` |

The known gap is an agent driving the web page through a browser. Participant codes give a verified human group, and `humanThinkMs` per round lets unusual play be checked afterwards. The participant codes are checked against the study's list when matches are collected, not in the page.

## Sharing matches from the web page (built, waiting for a collector)

The page can send each finished match to one collection point, before any login exists.

- **Consent first.** When a collector is set, the start screen shows a "Share my match for research" box. It starts unticked, and the choice is remembered in that browser. Without a tick, nothing leaves the page.
- **What is sent.** One envelope per match, format `frontier-outpost-upload/v1`: a random match ID, a random player ID kept in that browser (so one person's matches can be grouped without knowing who they are), the time sent, and the full match record above. No name, email, IP-derived data or device details are added by the page.
- **Nothing is lost.** The envelope goes into an outbox in the browser first. If the send fails (offline, collector down), it stays there and is sent the next time the page loads. The outbox holds at most 50 matches. The collector should ignore a match ID it already has.
- **Where it goes.** A Google Apps Script in your own account (`tools/collector/Code.gs`, set up as in `docs/COLLECTOR_SETUP.md`) adds each match as one line to a monthly `matches-YYYY-MM.jsonl` file in your Drive and one row to a Sheet. The build reads the collector address from `FO_COLLECT_URL` (a GitHub Actions variable for the Pages build). It is empty today, so the published page sends nothing and the Share box is hidden. Until it is set, nothing is collected.
- **Reading it.** The owner's private console (`tools/console`, set up as in `docs/CONSOLE_SETUP.md`) is a read-only Apps Script page in the same Google account, open to him alone. It shows the matches and seats tabs and the agents' chat and reasoning from the newest monthly files.
- **Code:** `apps/web/src/collect.js`, tested in `apps/web/test/collect.test.js` and `apps/web/test/ui.test.js`.

## Next: collected centrally (needs a server)

When the game runs on a server, every match is logged without the player doing anything (`docs/AGENT_SPEC.md`, "Logging and replay"; `apps/server`):

- **One append-only JSONL file per match**, gzipped when the match ends and stored in object storage.
- **Tamper evident.** Each line carries the SHA-256 of the line before it, so a removed or edited line breaks the chain.
- **What is recorded.** The state hash and every seat's resolved action each round; signals, chat and events; every submit and change of mind with its timing; for AI seats, every model call: model version, prompt version, rules hash, the observation sent, the raw reply, the parsed action, validation, latency, tokens and cost.
- **Size.** About 150 to 200 records a match, roughly 2.3 GB per 10,000 agent-only matches before compression.
- **Privacy.** Human and agent data are kept in separate tables so a person's data can be deleted on request without touching the rest. Chat is filtered for personal data and links before anyone sees it. No keys or secrets are ever written to a log.

Central collection is not switched on yet; it starts when the server is deployed.
