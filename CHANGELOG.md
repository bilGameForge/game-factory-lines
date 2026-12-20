# Changelog

All notable changes to this project are documented here. Format follows Keep a Changelog; versions follow semver.
The FLX format version (`flx/1`) is separate from the package version.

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
