# 11 Roadmap

Each phase has exit criteria that can be checked by a command or a test. Dates are not promised; order is.

## P0 Foundation (this repository's first commit)

Delivers: the specification; schemas for all seven document kinds; eight vocabulary packs (`flx gf gp ab aa fm gw gm`);
zero-dependency validator, projector, ULID, semver and state machine; adapters for tracker, game-pipeline, audio-build;
Scene IR export; `flx.game` validation and mechanics coverage; CLI with envelope and exit codes; Pallet Runner factory,
events, records and game example; Shinobi-Rx game example; static swimlane page; tests.

Exit criteria:

- `npm run verify` is green.
- `flx validate examples/pallet-runner` reports 0 issues.
- `flx game coverage examples/pallet-runner/game.json` and the Shinobi example report only true gaps.
- An adapter run over real tracker, pipeline and audio-build data validates and projects.

## P1 Adoption by the siblings

Delivers: gateway and foreman vendor the validator and vocab with drift checks (IT-DRIFT-01); tracker dual-write
(`track.mjs --flx`); `flx.validate` and `flx.project` capabilities in game-factory; ai-audio, plane-sync and skills
INDEX adapters; `vocab.lock.json` generation (`flx lock`).

Exit criteria:

- The gateway writes `gateway.jsonl` that validates against a real factory.
- The foreman writes records that validate and are listed by the register.
- A game repo produces events from at least two different tools into one `.flx/` and the projection shows them
  together.

## P2 Visualizer

Delivers: `flx serve` on 127.0.0.1:4790 with `/api/state` and SSE; overview, station graph, timeline, cost panel;
screenshots script; accessibility checks; property tests (PROP-01..03); pipeline `--flx-events` native emission.

Exit criteria:

- Changing an event file updates the browser within 3 seconds with no reload.
- Axe-style contrast and keyboard checks pass; screenshots regenerate from one command.
- The Pallet Runner example renders in all four views.

## P3 Game mechanics tracking at scale

Delivers: game-factory `mechanics.catalog` and `mechanics.check` capabilities and the `track-game-mechanics` skill;
mechanics view in the visualizer; telemetry sampling guidance and a reference emitter for Godot and web games;
Turtle export; `flx game diff` (coverage change between two commits).

Exit criteria:

- Both example games keep their `game.json` current in CI via `mechanics.check`.
- A telemetry run of Shinobi-Rx or Pallet Runner lands `gm:*` events and the coverage view shows hit counts per
  ability.
- Foreman records are created from coverage gaps.

## P4 Scale and history

Delivers: snapshots (`flx.state` as a checkpoint plus events after it), event archive and compaction, multi-factory
indexes, incremental projection for large event sets, a retention policy.

Exit criteria:

- Projecting 1 million events completes in under 10 seconds with snapshots; incremental updates under 50 ms.

## P5 Reasoning and interchange

Delivers: OntoLogic `.logic` export of the core classes and state machine; SHACL shapes for the schemas; optional
CloudEvents and OpenTelemetry exporters; RDF-native storage evaluated again (ADR-001 review).

Exit criteria:

- The OntoLogic output compiles to OWL and SHACL and the SHACL validates the example factory.
- A CloudEvents sink receives the example events unchanged.

## Cross-cutting backlog

- `flx fmt` (canonical key order for diff stability).
- Pack registry file (`packs.json`) with signed hashes.
- A JSON Schema conformance suite for the subset validator.
