# 12 Architecture decision records

Format: context, decision, consequences. Status is `accepted` unless noted.

## ADR-001 JSON and JSONL, not RDF-native

**Context.** The ontology angle suggests storing everything as RDF (Turtle, JSON-LD, a triple store).
**Decision.** Store plain JSON documents and JSONL streams with a documented JSON-LD context; export to Turtle and
Scene IR on demand.
**Consequences.** Agents and humans edit and diff files with ordinary tools; the zero-dependency Node validator is
small; append-only JSONL fits one-writer-per-file. We give up native SPARQL and reasoning; the exports and the P5
SHACL and OntoLogic work recover them. Revisit at P5.

## ADR-002 Own format, with CloudEvents and PROV-O mappings, not adopting either

**Context.** CloudEvents describes event envelopes; OpenTelemetry describes traces and metrics; PROV-O describes
provenance.
**Decision.** Define FLX events and map to CloudEvents and PROV-O (05, sections 6 and 7); do not use OpenTelemetry as
the format.
**Consequences.** FLX needs states, stations and a factory graph that none of them model: a station is a long-lived
position with a state machine, not a span, and a "run" is rarely one trace. The mapping tables keep FLX interoperable
for bus transport and provenance queries. An OpenTelemetry exporter (spans per station execution) is a P5 option.

## ADR-003 One writer per file, append-only

**Context.** Several agents and tools write concurrently, and repos are shared through git.
**Decision.** Each writer owns one JSONL file; lines are never edited; readers merge.
**Consequences.** No locking, trivial merges, a tamper-evident history in git. Corrections are new events or records.
Readers pay a merge and sort cost, handled by `project()` and later snapshots.

## ADR-004 Deterministic projection

**Context.** A dashboard that shows different states on reload erodes trust.
**Decision.** `flx.state` is a pure function of the factory and events; no wall clock; order by `(effT, id)` after a
per-writer monotone clamp; duplicates dropped by id.
**Consequences.** Replay, tests and caching are easy. A writer with a skewed clock can reorder its own events relative
to others; the clamp and the `future_event` anomaly bound the damage.

## ADR-005 Zero-dependency validator over a JSON Schema subset

**Context.** Siblings are zero-dependency Node ESM and want to vendor validation.
**Decision.** Ship JSON Schema 2020-12 files, restricted to a documented subset, and a small validator (src/schema.mjs, about 130 lines) for it;
semantic checks (references, vocabulary, transitions) are code in `validate.mjs`.
**Consequences.** Schemas still work with full validators (Ajv) for third parties. A subset conformance test guards
drift. Cross-field rules live in code, so they are documented in 02 rather than in the schema.

## ADR-006 OntoLogic export is deferred

**Context.** OntoLogic could consume a FOL view of the core.
**Decision.** Specify it (05, section 8.3), implement in P5.
**Consequences.** No P0 to P3 dependency on OntoLogic; the state machine table is already in a form that translates.

## ADR-007 Station is a function, state is a quality of an execution

**Context.** Naming a station "running" mixes a persistent design element with a transient process.
**Decision.** Map `Station` under `bfo:BFO_0000034` (function), `Run` and `Event` under process, `ExecutionState`
under quality (03, section 2).
**Consequences.** The model stays correct when the same station runs many times; adds a small conceptual cost for
newcomers, offset by the projector hiding it (`attempts`, `startedAt`).

## ADR-008 Numeric tiers in Scene IR, string tiers in vocab documents

**Context.** The visualizer's Scene IR uses tiers 1 to 4; the shared brief used names.
**Decision.** Keep names (`bfo|middle|domain|instance`) in `flx.vocab` for readability and convert at export.
**Consequences.** One conversion table (`TIER_NUM`) and a test on export. Siblings must not emit numeric tiers into
vocab packs.

## ADR-009 Mechanics are a vocabulary pack and a document kind, not a separate system

**Context.** The user asked that the factory structure track the game itself, with primitives for combat, defense and
other actions.
**Decision.** Add the `gm` pack and the `flx.game` kind; map concepts to game-factory primitive modules by reference
(`implementedBy`); telemetry reuses `flx.event`; coverage is a pure function over the document.
**Consequences.** One toolchain, one validator, one visualizer for both factory and game. Statuses are claims
checked for consistency and file existence, not for passing tests. Ability balance data stays in the game's own
files; `params` records only the numbers worth tracking.

## ADR-010 Honest statuses over green dashboards

**Context.** A mechanics model that says "tested" for library code that no mission uses misleads.
**Decision.** Statuses describe the game as shipped. Library-only modules are `implemented` with a note; designed-only
items have no counters and show as gaps.
**Consequences.** The example coverage reports contain real gaps (Pallet Runner: four hazard kinds; Shinobi-Rx: boss
zone attack). That is the intended signal.

## ADR-011 Anomalies instead of failures in the projector

**Context.** Real event streams contain mistakes.
**Decision.** `project()` never throws on data problems; it records anomalies with codes.
**Consequences.** Dashboards always render; strict checking is `flx validate`'s job.
