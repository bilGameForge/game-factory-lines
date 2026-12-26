# Agent guide

> **Bootstrap first.** Before using Game Factory tools in any game, read the [Game Factory Handbook](https://github.com/bilGameForge/game-factory-handbook#readme) and its [agent instructions](https://github.com/bilGameForge/game-factory-handbook/blob/main/AGENTS.md). Use its catalog to select tools, then follow the local setup instructions.

<!-- game-skills:start -->
## Game skills: everything stays coordinated

This applies to people and AI agents alike. Skills for this game factory live in [game-skills](https://github.com/bilGameForge/game-skills). Planned skill: `track-factory-events`, built on FLX.

When you change a command, flag, format, paid behaviour or workflow here, update the skills that describe it in [game-skills](https://github.com/bilGameForge/game-skills) and this repo's [handbook](https://github.com/bilGameForge/game-factory-handbook) page in the same working session. If you cannot, write "game-skills update needed" or "Handbook update needed" in your pull request or checkpoint.

Check the [skill catalog](https://github.com/bilGameForge/game-skills/blob/HEAD/docs/CATALOG.md) before writing a new skill. New game skills go in game-skills, not here.
<!-- game-skills:end -->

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

## Docs, diagrams and brand

- User and system docs: `README.md` and `docs/` (index in `docs/README.md`; user manual in `docs/usermanual/`).
  Command output in docs is real; re-run the command and paste when the CLI changes.
- Diagrams are code: `docs/diagrams/<area>/NN_name.py` (diagrams-as-code, theme `cyber_slate`). Regenerate with
  `DIAGRAMS_AS_CODE=<checkout> docs/diagrams/render.sh`; lint with `docs/diagrams/render.sh docs/diagrams --lint`
  (zero findings required). Commit the SVG and PNG beside each source.
- Brand kit: `node tools/brand/gen.mjs` writes `docs/assets/` (logo, icon, social, `icons/`) and `assets/logo.*`
  (needs `inkscape` for PNG; `--no-png` skips).
- `docs/CHECKPOINT.md` and `docs/HANDOFF.md` are session notes; keep them free of absolute home paths and hostnames.

<!-- game-factory-handbook:start -->
## Game toolchain

From the parent of both checkouts, use the [handbook bootstrap](https://github.com/bilGameForge/game-factory-handbook/tree/docs/game-bootstrap/bootstrap) with Node 20+ to check this repository offline.

`node game-factory-handbook/scripts/bootstrap.mjs status --repo game-factory-lines`

Inside this checkout, follow these steps.

Use `bin/flx --help` to explore FLX validation and projection. Run `npm run verify` before changing a vocabulary or adapter.
<!-- game-factory-handbook:end -->
