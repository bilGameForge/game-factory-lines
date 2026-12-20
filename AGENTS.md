# Agent guide

Read `SPEC/README.md` first. `SPEC/02-flx-format.md` is normative; the schemas and tests are the tie-breaker.

## Commands

- `npm run verify` runs the hygiene check (`scripts/check.mjs`) and then `node --test`. It must pass before a commit.
- `node --test test/validate.test.mjs` runs one file. Use `node --test`, not `node --test test/`.
- `node bin/flx --help` lists the CLI.

## Rules

- Zero dependencies. Node >= 20, ESM only. Do not add packages.
- Pure functions in `src/` (validate, project, coverage, export); file access only in `src/io.mjs`, `src/cli.mjs`
  and the path-reading adapter wrappers.
- `project()` must stay deterministic: no wall clock unless `now` is passed, no dependence on input order.
- Adapters must be idempotent (deterministic ULIDs), must never copy hostnames, and must scrub home-directory paths.
- Vocabulary packs own one prefix and may add terms only under it. Add state mappings as data in the packs.
- Schemas use only the validator's JSON Schema subset (see `SPEC/02-flx-format.md`, section 1).
- Published files must not contain home-directory paths, machine names or private scratch paths
  (`scripts/check.mjs` enforces it; `docs/` is exempt).
- Never edit the sibling repos from here. Integration is specified in `SPEC/09-integration.md`.
- Mechanics statuses in `examples/*/game.json` must describe the real game. Do not turn a gap green to please the
  report; fix the game or leave the gap.
- Every new validator code, adapter mapping or document field needs a test with a case id in `SPEC/10-test-plan.md`.

## Where things are

| Task | Start here |
|---|---|
| Add a vocabulary term | `vocab/<prefix>.vocab.json`, then `npm run verify` |
| Add a validator code | `src/validate.mjs`, test in `test/validate.test.mjs`, row in the spec's code table |
| Add an adapter | `src/adapters/`, mapping table in `SPEC/05-adapters.md`, test in `test/adapters.test.mjs` |
| Add a CLI command | `src/cli.mjs` (`COMMANDS`), envelope and exit code tests in `test/cli.test.mjs` |
| Change a schema | `schemas/`, then validate all examples |

## Temp output

Write scratch output outside the repository (for example under a temp directory you create); never commit generated
`state.json` files except as test fixtures.
