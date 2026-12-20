# game-factory-lines

FLX (Factory Line eXchange, `flx/1`): a small, JSON-native format for describing a game factory (lines, stations,
machines), what happened on it (events), what was decided about it (records), what the game itself is made of
(mechanics), and the state derived from all of that. This repo owns the format, a zero-dependency validator and
projector, adapters for existing tools, and the visualizer.

- Zero dependencies. Node >= 20, ESM.
- Append-only, one writer per file, deterministic projection.
- Ontology-grounded: core classes sit under BFO with CCO anchors; extension packs for game-factory (`gf`),
  game-pipeline (`gp`), audio-build (`ab`), ai-audio (`aa`), foreman (`fm`), gateway (`gw`) and game mechanics (`gm`).

Specification: [SPEC/README.md](SPEC/README.md).

## Quick start

```sh
npm run verify                                   # hygiene check + tests
node bin/flx validate examples/pallet-runner     # validate the example factory, events and records
node bin/flx project examples/pallet-runner --out state.json
node bin/flx game coverage examples/pallet-runner/game.json
node bin/flx game coverage examples/shinobi-rx/game.json
```

Open `web/index.html` in a browser and load `state.json` to see the line swimlanes.

Link the CLI with `npm link`, or call `node bin/flx`.

## CLI

```
flx validate <file|dir>...   [--factory f.json] [--lenient]
flx project <dir>            [--out state.json] [--now ISO]
flx adapt <tracker|game-pipeline|audio-build> <path>  [--factory id] [--out dir] [--at ISO] [--line id] [--ledger] [--state]
flx export scene-ir <factory.json>  [--state state.json] [--out file] [--properties]
flx game coverage <game.json> [--strict] [--root dir]
flx init [dir]               [--factory id] [--force]
flx serve                    (stub; planned http://127.0.0.1:4790)
```

Every command takes `--json` and then prints one line `{ok, data, error, next}`. Exit codes: 0 ok, 1 failed,
2 usage or bad input, 3 not found, 4 conflict.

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
docs/       checkpoint notes for contributors
```

## Status

P0 is complete (see [SPEC/11-roadmap.md](SPEC/11-roadmap.md)). `flx serve` and the richer visualizer views are planned.

## License

Apache-2.0. Copyright 2026 Bill Sommers.
