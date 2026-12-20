# FLX specification index

FLX (Factory Line eXchange, `flx/1`) is a small, JSON-native format for describing a game factory (lines, stations,
machines), what happened on it (events), what people and agents decided about it (records), what the game itself is made
of (mechanics), and the state derived from all of that. This directory is the normative specification. The code in
`src/`, `schemas/` and `vocab/` is the reference implementation; where prose and code disagree, file an issue and treat
the schemas plus the tests in `test/` as the tie-breaker.

## Reading order

| # | Document | Read it to learn |
|---|---|---|
| 00 | [00-vision.md](00-vision.md) | Why FLX exists, goals, non-goals, who uses it |
| 01 | [01-architecture.md](01-architecture.md) | Components, data flow, storage layout, repo roles (Mermaid) |
| 02 | [02-flx-format.md](02-flx-format.md) | **Normative**: every document kind, fields, constraints, state machine, ids, time, versioning, JSON-LD |
| 03 | [03-vocabulary-and-taxonomies.md](03-vocabulary-and-taxonomies.md) | Core `flx` pack, 4-tier mapping, taxonomies, extension packs, governance |
| 04 | [04-factory-graph-execution.md](04-factory-graph-execution.md) | Runs, event contract, projection algorithm, idempotency, replay, merging, clock skew |
| 05 | [05-adapters.md](05-adapters.md) | Mapping tables from existing tools, CloudEvents and PROV-O, exports |
| 06 | [06-visualizer.md](06-visualizer.md) | Views, server, accessibility, screenshots plan |
| 07 | [07-game-mechanics-ontology.md](07-game-mechanics-ontology.md) | The `gm` pack, `flx.game`, telemetry, coverage algorithm, primitive mapping |
| 08 | [08-interfaces.md](08-interfaces.md) | Library API, CLI, envelope, exit codes, HTTP/SSE |
| 09 | [09-integration.md](09-integration.md) | Per-repo integration proposals (no sibling repo is modified by this repo) |
| 10 | [10-test-plan.md](10-test-plan.md) | Case ids and what each proves |
| 11 | [11-roadmap.md](11-roadmap.md) | Phases P0 to P5 with exit criteria |
| 12 | [12-decisions.md](12-decisions.md) | Architecture decision records |
| 13 | [13-risks.md](13-risks.md) | Risks and mitigations |

## Conventions used in the spec

- MUST, SHOULD and MAY follow RFC 2119.
- "Writer" is one process or actor that appends to exactly one JSONL file.
- Field tables list `R` (required) or `O` (optional).
- Every example in the specification is either taken from `examples/` or validated by a test; see `10-test-plan.md`.
