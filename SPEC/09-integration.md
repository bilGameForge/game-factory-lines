# 09 Integration proposals

This repo modifies no sibling repo. Each section is a proposal for the owner repo, ordered by the roadmap phase in
which it becomes useful.

## 1. game-factory (capability registry, tracker, skills)

1. **Tracker dual-write (P1).** `track.mjs --flx` appends the same event to `.flx/events/<agentId>.jsonl` using the
   tracker mapping in 05 (start and progress to running, done to succeeded, note to `flx:note`). No `host` field.
   Until then `flx adapt tracker .tracker` derives it.
2. **Capability `flx.validate` and `flx.project` (P1).** Thin wrappers over this repo's library, risk `read`, so agents
   can check and read state through the standard registry, CLI, HTTP and MCP surfaces.
3. **Capabilities `mechanics.catalog` and `mechanics.check` (P3).** See 07, section 7. `mechanics.catalog` lists gm
   concepts with their primitive modules; `mechanics.check` validates a game's `flx.game`, runs coverage and verifies
   that files and tests exist.
4. **Skill `track-game-mechanics` (P3).** Teaches agents to maintain `.flx/game.json` as code and tests land. Listed in
   `skills/INDEX.json` and mapped to a `gf:Skill` instance.
5. **Pipeline capabilities (branch `feat/game-pipeline-capabilities`).** `pipeline.run` passes `--flx-events` (below)
   and returns the events path in `data`.
6. **Vocabulary pack `gf`** is owned by game-factory; this repo ships a bundled copy. A CI step compares
   `vocab.lock.json` hashes.

## 2. game-pipeline

- **`--flx-events <path>` (P2).** Writes native FLX events (`gp` mapping in 05) next to `build/events.jsonl`, with the
  same writer id every run. Until then `flx adapt game-pipeline build/ --factory <game>`.
- Add to the manifest an optional `flx: {line}` per stage to override the default line.

## 3. audio-build-subsys and ai-audio-pipeline

- **audio-build.** A wrapper `flx adapt audio-build <report.json> --factory <game> --at <ISO>` in CI after each build;
  natively, an `--flx-events` flag later. Plans become forecasts, reports become runs, locks become provenance.
- **ai-audio.** Each dispatcher command already returns bare JSON plus an exit code; a wrapper emits one
  `flx:station.state` per command (`aa:<command>` station type) with the exit mapping of 05. Error codes go into
  `data.error_code`.

## 4. game-factory-gateway

- Vendors `schemas/`, `src/validate.mjs`, `src/vocab.mjs`, `src/states.mjs`, `src/ulid.mjs`, `src/schema.mjs`,
  `src/semver.mjs` and `vocab/`, with a drift check (sha256 against this repo's tagged release).
- **Reads** `flx.factory` as the orchestration graph: a station's `machine {service, capability}` selects the routed
  capability; edges define job dependencies.
- **Writes** events as writer `gateway`: `gw:job.dispatched`, `gw:job.completed` with `state` per the `gateway.job`
  mapping, `gw:policy.denied`, `gw:budget.exceeded`, `gw:approval.requested|granted`, and `flx:cost.incurred` per job.
- **Routes** worth adding: `GET /v1/flx/state` (projection), `GET /v1/flx/factory`, `POST /v1/flx/events` (append to the
  gateway writer file, schema validated).
- Gateway exit code 4 (policy) maps to `blocked`.

## 5. game-factory-foreman

- Vendors the same files as the gateway.
- **Records** are `flx.record` in `.flx/records/foreman.jsonl` (or its own register). Persona ids from `fm:Persona`.
  Designer and Analyst personas also read `flx.state` and mechanics coverage: an `OFFENSE_NO_COUNTER` gap becomes an
  `fm:Improvement` record scoped to the game; a repeated failure becomes an `fm:Pitfall`.
- **Ingest** of `docs/LEARNINGS*.md`: `##` heading to `fm:Learning` title, bullets to `body`, `file:<path>#L<line>` to
  `evidence`, `tags` from the `fm` taxonomies, deterministic ids so re-ingest is idempotent.
- The register aggregates many repos' `.flx/records` by reading them; it never writes into them.

## 6. Plane (plane-sync)

Work items map to stations of type `gf:agent_task` (id from `external_id`), Plane state groups to canonical states via
the `plane` mapping. Foreman improvements may create Plane items; the `plane:<id>` ref links record and item.

## 7. ontology-graph-visualizer and OntoLogic

- Scene IR export (05, section 8.1) feeds the visualizer directly.
- OntoLogic: later optional `.logic` export of the core classes and the state machine (P5).

## 8. Adoption path for a new game repo

1. `flx init . --factory <game>` creates `.flx/`.
2. Fill `factory.json` (or `flx adapt` to seed it).
3. Wire writers: tracker dual-write, pipeline flags, wrappers.
4. Add `.flx/game.json`; run `flx game coverage .flx/game.json`.
5. `flx validate .` in CI; `flx project . --out state.json` for the visualizer.

## Game Factory Console

The project owns `design/project.json`. The factory ontology validates its entities. Use these mappings when joining design intent to FLX.

| Project concept | FLX vocabulary |
| --- | --- |
| beat, nextBeat, features, locatedIn | gm:StoryBeat, gm:nextBeat, gm:featuresCharacter, gm:occursInLevel |
| loop, usesAction | gm:GameplayLoop, gm:usesAction |
| task and station binding | gf:DesignTask, gf:tracksStation |
| target and its emulator profiles | gf:BuildTarget, gf:hasLaunchProfile, gf:LaunchProfile |

These are vocabulary additions in gm and gf 1.1.0. They do not extend the wire schema. Continue to validate mechanics in `.flx/game.json`. Never infer implemented or tested abilities from design notes. Use the factory and station ids in `.flx/events/*.jsonl` to report observed work. A full state projection remains authoritative for history.
