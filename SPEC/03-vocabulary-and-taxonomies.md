# 03 Vocabulary and taxonomies

## 1. Why an ontology at all

A flat status field would be enough for a dashboard. FLX uses a small ontology because three things need shared
meaning across tools: what a *station* is versus what its *execution* is, what a *state* qualifies, and how factory
concepts relate to general upper-level categories so a graph tool can lay them out and an OWL/FOL tool can reason about
them later. Taxonomies (SKOS-like concept schemes) carry the long tail: line types, station types, asset kinds,
pitfall categories, action types.

## 2. Four tiers

The tiers match the ontology-graph-visualizer.

| Tier | Number | Content | Where it lives |
|---|---|---|---|
| BFO | 1 | Upper-level categories: `bfo:BFO_0000004` independent continuant, `BFO_0000015` process, `BFO_0000019` quality, `BFO_0000023` role, `BFO_0000027` object aggregate, `BFO_0000031` generically dependent continuant, `BFO_0000034` function, `BFO_0000040` material entity | external anchors, referenced by `subClassOf` |
| Middle | 2 | Domain-neutral production concepts: Factory, Line, Station, Machine, Port, Artifact, Run, Actor, Event, Record, ExecutionState (plus CCO anchors) | `flx` pack |
| Domain | 3 | Game production and tool concepts: gf Capability and Skill, gp Stage, ab Asset, gm Ability and Effect; also all taxonomy concepts | `gf gp ab aa fm gw gm mf` packs, schemes |
| Instance | 4 | One factory: its lines, stations, machines, artifacts; one game's abilities | `flx.factory`, `flx.game` documents |

### 2.1 Core class mapping

Citations: Arp, Smith, Spear, *Building Ontologies with Basic Formal Ontology* (MIT Press, 2015); ISO/IEC 21838-2
(BFO); Jensen et al., *Common Core Ontologies* (CCO), 2019 onwards. IRIs follow the OBO pattern `http://purl.obolibrary.org/obo/BFO_<n>`.

| `flx` class | Tier | `subClassOf` (BFO) | CCO match | Rationale |
|---|---|---|---|---|
| `Factory` | middle | independent continuant `BFO_0000004` | `cco:Facility` (closeMatch) | A designed production system persisting through time |
| `Line` | middle | object aggregate `BFO_0000027` | `cco:ObjectAggregate` (closeMatch) | An aggregate of stations yielding one family of artifacts |
| `Station` | middle | function `BFO_0000034` | `cco:ArtifactFunction` (closeMatch), `cco:PlannedAct` (relatedMatch) | A designated step position, modelled as the function a machine realises there; executions are processes |
| `Machine` | middle | material entity `BFO_0000040` | `cco:Artifact` | The tool, service or agent bound to a station |
| `Port` | middle | independent continuant `BFO_0000004` | `cco:Artifact` | An interface of a station where artifacts enter or leave |
| `Artifact` | middle | generically dependent continuant `BFO_0000031` | `cco:InformationContentEntity` | The information produced (an image, a plan, a build) |
| `Run` | middle | process `BFO_0000015` | `cco:Process` | One execution of all or part of a factory |
| `Actor` | middle | role `BFO_0000023` | `cco:Agent` role | The agent, human, CI job or service that performs something |
| `Event` | middle | process `BFO_0000015` | `cco:ProcessBoundary` (closeMatch) | A recorded occurrence in a run |
| `Record` | middle | generically dependent continuant `BFO_0000031` | `cco:InformationContentEntity` | A register entry about the factory |
| `ExecutionState` | middle | quality `BFO_0000019` | | The state of a station execution: a quality of the process, not of the station function |

The exact `mappings` live in `vocab/flx.vocab.json` and are the source of truth.

### 2.2 Why Station is a function

A station that "is running" would make a continuant change type. Modelling `Station` as a function that a `Machine`
is bound to realise, and each `Run` as a process in which the machine and the artifacts participate, keeps the
station stable across runs while `ExecutionState` qualifies each execution. The projector's `attempts`, `startedAt`
and `endedAt` are the observable shadow of these processes.

## 3. The core `flx` pack

Properties: `hasLine`, `hasStation`, `boundTo`, `hasPort`, `produces`, `inRun`, `atStation`, `performedBy`,
`reportsOn`, `inState`, `precedes`, `recordAbout`.

Schemes in `flx`:

| Scheme | Concepts | Open or closed |
|---|---|---|
| `StationState` | planned, queued, blocked, running, succeeded, cached, skipped, failed, cancelled | closed |
| `LineType` | line.art, line.audio, line.level, line.code, line.narrative, line.build-release, line.qa, line.marketing | open |
| `StationType` | station.generate, transform, validate, build, review, gate, publish, task | open |
| `ArtifactType` | artifact.image (.sprite, .texture), artifact.model (.mesh, .animation), artifact.audio (.music, .sfx, .speech), video, level, code, build, package, report, document, data (18 concepts) | open |
| `ActorKind` | agent, human, ide, ci, service | closed |
| `EventType` | run.started, run.finished, station.state, station.progress, artifact.produced, cost.incurred, check.reported, note | open |
| `EdgeType` | dataflow, dependsOn, feeds | closed |
| `Severity` | low, medium, high, critical | closed |
| `RecordStatus` | proposed, accepted, in_progress, applied, verified, rejected, superseded | closed |
| `LinkRel` | causedBy, fixes, supersedes, relatesTo, evidence | closed |

Concept ids in `flx` use bare names with dots (`line.art`); the CURIE is `flx:line.art`.

### Taxonomy structure

A scheme is a SKOS `ConceptScheme`; a concept has `id`, `label`, `broader[]` (SKOS `broader`), optional `definition`
and `aliases[]` (SKOS `altLabel`). Concept ids within a scheme are unique. `broader` MUST NOT form a cycle
(`SUBCLASS_CYCLE` is reused for concept cycles). A `closed` scheme can only be extended by its own pack.

## 4. Extension packs

Every pack owns exactly one prefix and may add terms only under it. Packs may `extend` other packs (use their terms in
`subClassOf`, `broader` and `domain/range`) with a semver range.

| Prefix | Pack | Owner repo | Content |
|---|---|---|---|
| `gf` | game-factory | game-factory | Classes Capability, Skill, Kit, SwarmAgent; StationType (agent_task, capability_call, skill_run); RiskClass (risk.read, write, exec, net); Forge, ForgeDraft, HumanApproval, GenerationOrigin; EventType capability.invoked; `PrimitiveModule` (combat3d, fighter2d, locomotion3d, ai3d, boss3d, limb3d, camera3d, level3d, dialog, mystery, hazard_kit, platformer_physics, settlements); state mappings for tracker, tracker.check, tracker.phase, plane |
| `gp` | game-pipeline | game-pipeline | Stage, Provider; StationType per node type (image_to_3d, mask_to_spline, mesh_enhance, procedural_env, procedural_scatter, procedural_water, video, audio_bank, tts_speech, npc_definitions, exec); Mode; state mappings for plan status and events |
| `ab` | audio-build | audio-build-subsys | Asset, Provider; AssetKind (song, music, stinger, sfx, ambience, speech); StationType build_asset; mappings for plan, report and exit codes |
| `aa` | ai-audio | ai-audio-pipeline | Track; the nine dispatcher commands as StationType; TrackKind; exit 0 to succeeded, else failed |
| `fm` | foreman | game-factory-foreman | Record classes (Operation, Pitfall, Learning, Improvement, Decision, Incident, Metric, Review, Machinery); Persona, PitfallCategory, ImprovementArea |
| `gw` | gateway | game-factory-gateway | Service, Route, Policy, Job, Approval; EventType (job.dispatched, job.completed, policy.denied, budget.exceeded, approval.requested, approval.granted); mappings for gateway exit codes and job states |
| `gm` | game mechanics | this repo | Game, Mode, Level, Entity ... Ability, Action, Effect, Resource, Rule, Objective; schemes ActionType, EffectType, DamageType, ResourceType, BackdropLayerType, HazardType, DangerPhase, GameplayEventType, MechanicStatus, Genre, ObjectiveKind (see 07) |
| `mf` | music factory | this repo | Classes AlbumDesign, GenreProfile, Take, TrackMaster, ListeningReport; LineType (composition, recording, artwork, listening); StationType for an album forge (write_design, generate_take, listen_blind, listen_owner and others); ArtifactType. Extends `flx` only |

The core pack says nothing about games, so a factory for another product adds its own pack beside `flx` and does not
extend `gm` or `gf`. `mf` is the first. Note that `gf:Forge` is a component inside a factory that turns a spec into a
part. An album forge is a whole factory, so it is a `flx.factory` document and not a `gf:Forge`.

State mappings are data in the packs, not code: `stateMappings: [{system, native, canonical}]`. `registry.stateFor(
system, native)` returns the canonical state; adapters that read native tool output look it up. Mapping tables are in
05-adapters.md.

## 5. The registry

`buildRegistry(packs)` (src/vocab.mjs) is the single loader. It returns `{packs, externalPrefixes, terms, issues,
resolve(curie), isA(curie, classCurie), inScheme(curie, schemeLocal), concepts(schemeCurie), stateFor(system, native),
roleOk(curie, role)}`.

`roleOk(curie, role)` answers "may this term be used as a ...?" for the validator:

| Role | Rule |
|---|---|
| `line` | concept of a `LineType` scheme |
| `station` | concept of a `StationType` scheme, or a class that is a subclass of `flx:Station` |
| `edge` | concept of `EdgeType` |
| `artifact` | concept of an `ArtifactType` scheme |
| `event` | concept of `EventType` or `GameplayEventType` |
| `record` | class that is a subclass of `flx:Record` (the `fm` record classes are) |
| `tag` | any concept |
| `action`, `effect`, `damage`, `resource`, `genre`, `objective` | concept of `ActionType`, `EffectType`, `DamageType`, `ResourceType`, `Genre`, `ObjectiveKind` |
| `module` | concept of `PrimitiveModule` |
| `entity` | class that is a subclass of `gm:Entity` |

Registry issue codes: `DUPLICATE_PREFIX`, `RESERVED_PREFIX`, `UNKNOWN_PREFIX`, `UNKNOWN_TERM`, `MISSING_EXTENDS`,
`VOCAB_REDEFINITION`, `STATE_MAPPING_CONFLICT`, `BAD_CANONICAL_STATE`, `SUBCLASS_CYCLE`.

## 6. Governance and versioning

1. **Ownership.** Each pack has one owner repo. Changes arrive by pull request to the owner repo; this repo vendors
   bundled copies under `vocab/`, and a CI check in the owner repos compares the sha256 in `vocab.lock.json`.
2. **Compatibility.** Semver on packs. A factory pins `{prefix, version}`; a loaded pack that does not satisfy the
   caret range yields `VOCAB_VERSION` (warning). Consumers keep old concepts as aliases when renaming.
3. **Adding a term.** Add under your prefix, give it a label and a definition, map state-like terms in
   `stateMappings`, add a test case id in 10-test-plan.md.
4. **Adding a pack.** New prefix, not reserved, 2 to 16 lowercase alphanumerics; declare `extends`; ship `iri`; run
   `flx validate vocab/<prefix>.vocab.json`.
5. **Deprecation.** Keep the concept, add `aliases`/`broader` to the replacement, and note it in the pack's CHANGELOG.
   Removal is a major version.
6. **Review checklist.** Does the term belong to this pack's domain? Is there a core term already? Does a state mapping
   target a canonical state? Is the label in singular, human readable form?
