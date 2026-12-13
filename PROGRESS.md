# Progress

## Needs owner

(none yet)

## Phase reports

(Astra writes one report per phase here: what shipped, gate numbers, open questions.)

## Log

(One line per task: date, task id, what changed, how it was verified.)
- 2026-12-13 P0.1: npm workspaces monorepo (packages/engine, packages/protocol, apps/server, apps/runner, apps/web, tools/league, tools/analysis, test/e2e); root scripts test, check, lint, build, dev, e2e, sim, league, replay; lint enforces engine purity and no secrets. Verified: npm test 1/1, check and lint clean.
- 2026-12-13 P0.2: reference/sim-kingdom moved into packages/engine with every source file byte-identical (git mv); package exports added; README notes the new path. Verified: 40 legacy tests pass under npm test (41 with the protocol smoke test), run_v1.js --blocks 2 runs.
- 2026-12-13 P0.3: tsconfig.json (strict, checkJs off; files with // @ts-check are checked); npm run check runs node --check on every file then tsc; typescript and @types/node listed as devDependencies (not installed; this machine's preinstalled tsc 6.0.2 used). Surveyed all 70 --checkJs errors in moved code: all inference noise (tuple-typed literals, null guarded by logic, default no-arg filters), no real bugs, so no moved file changed. Verified: check clean; a deliberate type error makes it fail.
- 2026-12-13 P0.4: GitHub Actions workflow .github/workflows/ci.yml (Node 24: install, check, lint, test, determinism on every push and PR); new pure packages/engine/hash.js (canonical JSON + 64-bit FNV-1a, checked against a BigInt reference), replay.js (record a bots match by actions, replay and compare hashes) and determinism tests. Verified: the same steps run locally green; no repo is attached yet, so the workflow has not run on GitHub.
- 2026-12-13 P0.5: 20 golden replays in packages/engine/test/golden (8 wave1-lord, 4 v1-lord, 4 wave1, 4 v1; all 7 bots; endings by rounds, sudden victory and lord) recorded by tools/dev/record-golden.mjs; golden.test.js replays each from its actions and compares the state hash when every round opens and resolves, plus the config hash. Verified: 25/25 determinism tests; re-recording is byte-identical.
