# Progress

## Needs owner

(none yet)

## Phase reports

(Astra writes one report per phase here: what shipped, gate numbers, open questions.)

## Log

(One line per task: date, task id, what changed, how it was verified.)
- 2026-12-13 P0.1: npm workspaces monorepo (packages/engine, packages/protocol, apps/server, apps/runner, apps/web, tools/league, tools/analysis, test/e2e); root scripts test, check, lint, build, dev, e2e, sim, league, replay; lint enforces engine purity and no secrets. Verified: npm test 1/1, check and lint clean.
- 2026-12-13 P0.2: reference/sim-kingdom moved into packages/engine with every source file byte-identical (git mv); package exports added; README notes the new path. Verified: 40 legacy tests pass under npm test (41 with the protocol smoke test), run_v1.js --blocks 2 runs.
