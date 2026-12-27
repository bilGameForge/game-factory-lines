# Changelog

All notable changes to this project are documented here. Format follows Keep a Changelog; versions follow semver.
The FLX format version (`flx/1`) is separate from the package version.

## [Unreleased]

### Added
- gf 1.3.0 recognizes `gf:settlements` for isometric-builder ability evidence.
- mf 1.0.0, a pack for factories that make recorded music: album designs, takes, masters, listening reports and the
  stations of an album forge. `examples/album-forge` is the first example factory that makes no game.
- gm 1.2.0 describes scenes, biomes, walkable surfaces, gaps, entrances and exits, backdrops and their layers,
  hazard types, danger pacing, set pieces and level checks.
- gf 1.2.0 describes forges, forge drafts, human approval and generation origin (mapped to PROV-O).
- gm and gf 1.1.0 describe story beats, gameplay loops, design tasks, build targets and emulator profiles.

### Docs

- Full documentation suite: `docs/` (getting started, purpose, architecture, CLI reference, how-to, seven-chapter user
  manual, diagram gallery) and a rewritten root README.
- Nine diagrams-as-code figures under `docs/diagrams/` (document kinds, state machine, projection pipeline, adapters,
  gm ActionType tree, coverage flow, system context, architecture, sequence) with `render.sh`.
- Brand kit: `tools/brand/gen.mjs`, `docs/assets/` and `assets/logo.*` (cyan swimlane/DAG emblem), eight subsystem icons.
- `scripts/check.mjs` builds its forbidden patterns from parts so it no longer matches itself.

## [0.1.0] - 2026-12-20

### Added

- Specification `SPEC/` (00 to 13): vision, architecture, format, vocabulary, execution, adapters, visualizer,
  game mechanics ontology, interfaces, integration, test plan, roadmap, decisions, risks.
- JSON Schemas for `flx.vocab`, `flx.factory`, `flx.event`, `flx.record`, `flx.state`, `flx.lock`, `flx.game`, and
  the JSON-LD context.
- Vocabulary packs `flx`, `gf`, `gp`, `ab`, `aa`, `fm`, `gw`, `gm` (game mechanics).
- Zero-dependency library: schema subset validator, semantic validators, ULIDs, semver, state machine, deterministic
  projection with telemetry counters, mechanics coverage.
- Adapters for tracker, game-pipeline and audio-build; Scene IR export.
- CLI `flx` with `validate`, `project`, `adapt`, `export scene-ir`, `game coverage`, `init`, `serve` (stub), the
  `{ok,data,error,next}` envelope and exit codes 0 to 4.
- Static swimlane page `web/index.html`.
- Examples: Pallet Runner factory, events, records and game model; Shinobi-Rx game model.
- Test suite and repository hygiene check (`npm run verify`).
