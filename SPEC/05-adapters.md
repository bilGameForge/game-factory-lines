# 05 Adapters, mappings and exports

Adapters convert existing tool output into FLX events and a skeleton factory. They never modify the source, never copy
hostnames, and scrub Linux and macOS home-directory prefixes from free text. All of them are deterministic (see
04, section 4). Implemented in `src/adapters/`: `tracker`, `game-pipeline`, `audio-build`. The others are specified here
and scheduled in the roadmap.

Return shape of every `adapt*Data` function: `{ events, byWriter, factory, warnings }` (audio-build adds `mode`).
`events` is sorted by `(t, id)`; `byWriter` maps writer id to its events for writing `.flx/events/<writer>.jsonl`;
`factory` is a valid skeleton `flx.factory`.

## 1. Canonical state mappings (data in the packs)

| System | Native | Canonical |
|---|---|---|
| tracker (`gf`) | start, progress | running |
| | done | succeeded |
| | blocked | blocked |
| | failed | failed |
| | note | none (event is `flx:note`) |
| tracker.check (`gf`, `flx.check`) | pass, fail, running, skip | succeeded, failed, running, skipped |
| tracker.phase (`gf`) | pending, active, done | planned, running, succeeded |
| plane (`gf`) | backlog, unstarted, started, completed, cancelled | planned, queued, running, succeeded, cancelled |
| game-pipeline plan (`gp`) | CACHED | cached |
| | STALE, PENDING, WOULD_RUN | queued |
| | BLOCKED | blocked |
| | DISABLED | skipped |
| game-pipeline outcome (`gp`) | BUILT | succeeded |
| | FAILED | failed |
| | SKIPPED, SKIPPED_BUDGET | skipped |
| game-pipeline events (`gp`) | stage_start, stage_done, stage_failed, stage_skipped | running, succeeded, failed, skipped |
| audio-build plan (`ab`) | build, skip, blocked | queued, cached, blocked |
| audio-build report (`ab`) | built, skipped, failed | succeeded, cached, failed |
| audio-build exit (`ab`) | 0 | succeeded |
| | 1, 2, 4, 5, 6 | failed |
| | 3 (missing credential) | blocked |
| | 7 (budget) | skipped |
| | 130 | cancelled |
| ai-audio exit (`aa`) | 0 | succeeded |
| | 1 to 10 | failed |
| gateway exit (`gw`) | 0, 1, 2, 3, 4 | succeeded, failed, failed, failed, blocked |
| gateway job (`gw`) | accepted, running, done, failed, denied, awaiting_approval, cancelled | queued, running, succeeded, failed, blocked, blocked, cancelled |

## 2. `tracker`

Source: `.tracker/plan.json` (`{project, phases[{id,name,status}], agents[{id,name,role,model,phase,owns[]}]}`),
`.tracker/events/<agent>.jsonl` (`{t, agent, state, pct, msg, host?, remote?}`), `.tracker/checks/<name>.json`
(`{name, status, detail, t}`).

| Source | FLX |
|---|---|
| `plan.project` | factory `id` and `title` (slugged) |
| `plan.phases[]` | `lines[]` `{id: slug(phase.id), label: phase.name, type: flx:line.code}` (override with `--line`) |
| `plan.agents[]` | `stations[]` `{id: slug(agent.id), line: its phase's line, type: gf:agent_task, label: agent.name}` |
| each event line | `flx:station.state` (start, done, blocked, failed), `flx:station.progress` (progress), `flx:note` (note, or unknown state with `data.tracker_state`) |
| `pct` | `pct` (clamped 0..100); `done` forces 100 |
| `msg` | `msg`, scrubbed |
| `agent` | `actor {kind: agent, id, model?}` (model from the plan) |
| `remote` | `data.remote` |
| `host` | **never copied** |
| `checks/<name>.json` | `flx:check.reported`, writer `checks`, actor `{kind: ci, id: tracker}` |
| `t` | normalised to ISO ms; a bad `t` skips the line with a warning |

Writer id is the file stem of the agent file. Same-millisecond events of one writer are spaced by 1 ms (`strictClock`)
so their ULIDs order by file order.

## 3. `game-pipeline`

Source: `build/events.jsonl` (epoch-float `t`, `event`, `run_id`, `stage`, `type`, `provider`, `cost_usd`, `seconds`,
`error`, `reason`, `argv`), optional `build/ledger.jsonl` (`--ledger`), optional `build/state/<stage>.json` (`--state`).

| Source | FLX |
|---|---|
| manifest stage `type` | station `type` `gp:<type>` (unknown becomes `flx:station.task`), line by type: `image_to_3d`, `mesh_enhance`, `video` to `art`; `audio_bank`, `tts_speech` to `audio`; the procedural and `mask_to_spline` types to `level`; `npc_definitions` to `narrative`; `exec` and unknown types to `build` |
| `run_start` | `flx:run.started` with `run = gp-<run_id>`, `data{mode,dry_run,todo_count}`; unless `dry_run`, one `queued` state per `todo` stage |
| `stage_start` | `flx:station.state` running, pct 0 |
| `stage_done` | succeeded, pct 100, `cost.usd` from `cost_usd` (not with `--ledger`) |
| `stage_failed` | failed, `msg` scrubbed `error` |
| `stage_skipped` | skipped, `msg` scrubbed `reason` |
| `cost` | `flx:cost.incurred` |
| `exec` | `flx:note` with `data.exec` the program basename only (argv is dropped) |
| `resume` | `flx:note` with `data.resume` |
| `run_end` | `flx:run.finished`, failed when `ok === false` |
| ledger row | `flx:cost.incurred` with `data.source = ledger` (only with `--ledger`) |
| state outputs | `flx:artifact.produced` with `sha256`, `size`, `ext` (only with `--state`) |
| `trace` | dropped |

## 4. `audio-build`

Detection (`detectAudioBuild`): plan (assets with `action` or a `to_build` key), report (assets with `status` or a
`built` key), lock (`schema: 1` and `assets` an object).

| Document | FLX |
|---|---|
| plan | one `queued`, `cached`, or `blocked` state per asset at time `--at`; no run (a plan is a forecast) |
| report | `run.started`, one state per asset (`succeeded`, `cached`, `failed`), artifact events for built files, cost from `estimated_usd` (`data.basis = estimate`), `run.finished` |
| lock | one `succeeded` per asset at its provenance time, with `cost`, `data{provider,model,kind,hash}` and an artifact event |
| paths | made relative; absolute and home paths are dropped by `safePath` |

Station id is the slugged asset id on line `audio` of type `flx:line.audio`, station type `ab:build_asset`.

## 5. Specified, not yet implemented

| Source | Mapping |
|---|---|
| **ai-audio results** (`{ok?, ...}` bare JSON per command) | station type `aa:<command>`; exit code to state via `ai-audio.exit`; `error.code` to `data.error_code`; cost to `cost`; timing to the state event |
| **plane-sync** (Plane work items, `external_id = <repo>:agent-task:<key>`) | work item to station `gf:agent_task` id `<key>`; Plane state group via the `plane` mapping; `external_id` to `refs: ["plane:<id>"]`; labels to record tags |
| **skills `INDEX.json`** | each skill to a `gf:Skill` instance and optional station type `gf:skill_run`; used to populate the machinery catalog and `machine {service, capability}` hints |
| **foreman `LEARNINGS*.md`** | each `##` heading to an `fm:Learning` record, bullets to `body`, file and line to `evidence` (this is the foreman repo's ingest, shaped by this spec) |

## 6. CloudEvents mapping

FLX events map 1:1 to CloudEvents 1.0 structured JSON so they can ride existing buses.

| CloudEvents | FLX |
|---|---|
| `specversion` | `"1.0"` |
| `id` | `id` |
| `source` | `/flx/<factory>/<actor.kind>/<actor.id>` |
| `type` | `org.flx.<prefix>.<local>` (for example `org.flx.flx.station.state`) |
| `subject` | `station/<station>` or `run/<run>` |
| `time` | `t` |
| `datacontenttype` | `application/json` |
| `data` | the whole FLX event document |

## 7. PROV-O mapping

| FLX | PROV-O |
|---|---|
| `Run` | `prov:Activity` |
| `Station` execution (an event stream segment) | `prov:Activity`, `prov:wasInformedBy` the upstream station execution |
| `Artifact` | `prov:Entity`, `prov:wasGeneratedBy` its producing activity |
| `Actor` | `prov:Agent` (`prov:SoftwareAgent` for agent, ci, service; `prov:Person` for human) |
| `flx:artifact.produced` | `prov:wasGeneratedBy`, `prov:generatedAtTime` |
| edge `flx:dataflow` | `prov:used` on the consumer activity |
| record `supersedes` | `prov:wasRevisionOf` |
| record `causedBy` | `prov:wasInfluencedBy` |
| `gf:GenerationOrigin` | `prov:Generation`; author `prov:wasAttributedTo`, prompt `prov:used` |

Neither mapping is a storage format; they are views. See ADR-002.

## 8. Exports

### 8.1 Scene IR (ontology-graph-visualizer)

`flx export scene-ir <factory.json> [--state state.json] [--out scene.json] [--properties]`, implemented by
`toSceneIr(factory, {registry, state, includeProperties})` in `src/export/scene-ir.mjs`.

- Document: `{schemaVersion: "1.0.0", id, title, graphs[], nodes[], edges[]}`.
- **Tiers are numeric** in the exported Scene IR (1 bfo, 2 middle, 3 domain, 4 instance), because that is what the
  visualizer accepts. The FLX vocabulary documents themselves use the strings `bfo|middle|domain|instance`.
- Graphs: one per (pack, tier) for vocabulary classes (`flx-middle`, `gf-domain`, `gp-domain`, `ab-domain`, `aa-domain`);
  external anchor graphs `ext-bfo` (tier 1), `ext-cco` and `ext-prov` (tier 2); one taxonomy graph per pack at tier 3
  (`flx-taxonomy`, `ab-taxonomy`, ...); the factory graph `inst-<factory>` and one graph per line `line-<id>` at tier 4.
  A node's tier equals its graph's tier. Only packs the factory pins are exported.
- Nodes are `kind: class` (vocabulary classes, anchors, taxonomy concepts) and `kind: instance` (factory, lines,
  stations, machines, artifacts); `--properties` adds `kind: property` nodes.
- Edge predicates: `rdfs:subClassOf`, `skos:closeMatch` and `skos:relatedMatch` for class mappings, `skos:broader`
  for concepts, `rdf:type` and `flx:type` for typing, `flx:hasLine`, `flx:hasStation`, `flx:boundTo` (station to
  machine), `flx:dataflow`, `flx:dependsOn`, `flx:feeds` (one per edge type), `prov:wasGeneratedBy` (artifact to its
  producing station). With a `--state`, instance nodes carry their canonical state as a property.
- `checkScene(doc)` mirrors the visualizer's validation: no self-loops, no duplicate triples, no dangling endpoints,
  within node and edge limits. The test suite runs it on every export.

### 8.2 Turtle

`flx export turtle` (roadmap P3) walks the same registry and emits the `ogv:` namespace the visualizer's Turtle
exporter uses, with `flx:` terms expanded through each pack's `iri`. Round trip is checked by loading the Turtle in the
visualizer.

### 8.3 OntoLogic

An optional later export (P5): the `flx` core classes, properties and the state machine to a `.logic` file (FOL DSL
that OntoLogic compiles to OWL, SHACL, JSON Schema and others). The transitions table is a good first axiom set:
`forall x (running(x) -> succeeded(x) or failed(x) or blocked(x) or cancelled(x) or queued(x) in the next state)`.
It is deliberately out of scope for P0 to P3 (ADR-006).
