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
| `kings` | Each seat: number, name, and `human` or `bot:<strategy>` |
| `rounds` | Per round: the actions every king actually played and every event (claims won or repelled, income, upkeep, scoring, cards) |
| `over`, `result` | Final places, Prestige, the winner and why the match ended |

A test replays a saved file through the engine and checks it reaches the same result.

## Next: collected centrally (needs a server)

When the game runs on a server, every match is logged without the player doing anything (`docs/AGENT_SPEC.md`, "Logging and replay"; `apps/server`):

- **One append-only JSONL file per match**, gzipped when the match ends and stored in object storage.
- **Tamper evident.** Each line carries the SHA-256 of the line before it, so a removed or edited line breaks the chain.
- **What is recorded.** The state hash and every seat's resolved action each round; signals, chat and events; every submit and change of mind with its timing; for AI seats, every model call: model version, prompt version, rules hash, the observation sent, the raw reply, the parsed action, validation, latency, tokens and cost.
- **Size.** About 150 to 200 records a match, roughly 2.3 GB per 10,000 agent-only matches before compression.
- **Privacy.** Human and agent data are kept in separate tables so a person's data can be deleted on request without touching the rest. Chat is filtered for personal data and links before anyone sees it. No keys or secrets are ever written to a log.

Central collection is not switched on yet; it starts when the server is deployed.
