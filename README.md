<p align="center"><img src="docs/assets/logo.svg" alt="game-factory-lines: FLX flx/1, events become swimlanes" width="900"></p>

# game-factory-lines

> **Bootstrap first.** Before using Game Factory tools in any game, read the [Game Factory Handbook](https://github.com/bilGameForge/game-factory-handbook#readme) and its [agent instructions](https://github.com/bilGameForge/game-factory-handbook/blob/main/AGENTS.md). Use its catalog to select tools, then follow the local setup instructions.

<!-- game-skills:start -->
## Game skills: everything stays coordinated

This applies to people and AI agents alike. Skills for this game factory live in [game-skills](https://github.com/bilGameForge/game-skills). Planned skill: `track-factory-events`, built on FLX.

When you change a command, flag, format, paid behaviour or workflow here, update the skills that describe it in [game-skills](https://github.com/bilGameForge/game-skills) and this repo's [handbook](https://github.com/bilGameForge/game-factory-handbook) page in the same working session. If you cannot, write "game-skills update needed" or "Handbook update needed" in your pull request or checkpoint.

Check the [skill catalog](https://github.com/bilGameForge/game-skills/blob/HEAD/docs/CATALOG.md) before writing a new skill. New game skills go in game-skills, not here.
<!-- game-skills:end -->

FLX (Factory Line eXchange, `flx/1`) is a small, JSON-native format for describing a game factory (lines, stations,
machines), what happened on it (events), what was decided about it (records), what the game itself is made of
(mechanics), and the state derived from all of that. This repo owns the format, a zero-dependency validator and
projector, adapters for existing tools, the `flx` CLI and a static swimlane view.

- Zero dependencies. Node >= 20, ESM.
- Append-only, one writer per file, deterministic projection.
- Ontology-grounded: core classes sit under BFO with CCO anchors; extension packs for game-factory (`gf`),
  game-pipeline (`gp`), audio-build (`ab`), ai-audio (`aa`), foreman (`fm`), gateway (`gw`) and game mechanics (`gm`).

<p align="center"><a href="docs/diagrams/flow/05_projection_pipeline.png"><img src="docs/diagrams/flow/05_projection_pipeline.png" alt="Event to state projection pipeline" width="900"></a></p>

## Getting Started

```sh
npm run verify                                   # hygiene check + 61 tests
node bin/flx validate examples/pallet-runner     # validate the example factory, events and records
node bin/flx project examples/pallet-runner --out state.json
node bin/flx game coverage examples/pallet-runner/game.json
```

Open `web/index.html` in a browser and load `state.json` to see the line swimlanes. Link the CLI with `npm link`, or
call `node bin/flx`. The full walkthrough is in [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md).

## Documentation

| Read | For |
|---|---|
| [docs/README.md](docs/README.md) | index and reading order |
| [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md) | prerequisites, install, verify, first run |
| [docs/purpose.md](docs/purpose.md) | problem, tenets, non-goals, trust boundaries |
| [docs/architecture.md](docs/architecture.md) | layers, components, formats, decisions, all system diagrams |
| [docs/running.md](docs/running.md) | CLI reference, exit codes, JSON envelope |
| [docs/how-to.md](docs/how-to.md) | copy-pasteable recipes |
| [docs/usermanual/README.md](docs/usermanual/README.md) | seven-chapter user manual |
| [docs/diagrams/README.md](docs/diagrams/README.md) | gallery of every figure |
| [SPEC/README.md](SPEC/README.md) | the normative specification |

## Document kinds

| kind | Stored at | Purpose |
|---|---|---|
| `flx.vocab` | `vocab/*.vocab.json` | ontology and taxonomy packs |
| `flx.factory` | `.flx/factory.json` | lines, stations, edges, artifacts |
| `flx.event` | `.flx/events/<writer>.jsonl` | what happened |
| `flx.record` | `.flx/records/<writer>.jsonl` | findings, decisions, learnings |
| `flx.game` | `.flx/game.json` | game mechanics model and its implementation status |
| `flx.state` | generated | projection |
| `flx.lock` | `.flx/vocab.lock.json` | pinned packs with sha256 |

## Layout

```
SPEC/       the specification (start at SPEC/README.md)
schemas/    JSON Schema 2020-12 files and the JSON-LD context
vocab/      bundled vocabulary packs
src/        library: validate, project, vocab, game coverage, adapters, export
bin/flx     CLI entry point
web/        static swimlane page
examples/   pallet-runner (factory, events, records, game), shinobi-rx (game)
scripts/    repository hygiene check
test/       node --test suite
tools/      brand kit generator
docs/       user and system documentation, diagrams, brand assets
```

## Family

Part of the game-factory family: the [handbook](https://github.com/bilGameForge/game-factory-handbook) is the guided
tour; siblings are [game-factory](https://github.com/bilGameForge/game-factory),
[game-factory-foreman](https://github.com/bilGameForge/game-factory-foreman) and
[game-factory-gateway](https://github.com/bilGameForge/game-factory-gateway).

## Status

P0 is complete (see [SPEC/11-roadmap.md](SPEC/11-roadmap.md)). `flx serve` and the richer visualizer views are planned.

## License

Apache-2.0. Copyright 2026 Bill Sommers.

<!-- game-factory-handbook:start -->
## Game toolchain

From the parent of both checkouts, use the [handbook bootstrap](https://github.com/bilGameForge/game-factory-handbook/tree/docs/game-bootstrap/bootstrap) with Node 20+ to check this repository offline.

`node game-factory-handbook/scripts/bootstrap.mjs status --repo game-factory-lines`

Inside this checkout, follow these steps.

Use `bin/flx --help` to explore FLX validation and projection. Run `npm run verify` before changing a vocabulary or adapter.
<!-- game-factory-handbook:end -->
