# Architecture

Back to the [root README](../README.md) | [docs index](README.md)

The normative text is in [SPEC/](../SPEC/README.md) (`02-flx-format.md` is the format; schemas and tests break ties).
This page is the map.

## System context

![System context](diagrams/system/01_system_context.png)

Tools that already produce facts (tracker, game-pipeline, audio-build) are converted by adapters. Gateway and foreman
are meant to write FLX natively. Outputs are the `flx.state` document (for the swimlane page) and Scene IR (for the
ontology graph visualizer). The `mechanics.check` capability in game-factory is a proposal in `SPEC/07` and
`SPEC/09`, not shipped.

## Layers and components

![Library architecture](diagrams/system/02_architecture.png)

| Layer | Files | Rule |
|---|---|---|
| Entry | `bin/flx`, `src/cli.mjs`, `web/index.html` | `cli.mjs` parses flags, calls pure functions, prints the envelope |
| Pure core | `src/validate.mjs`, `schema.mjs`, `project.mjs`, `states.mjs`, `game.mjs`, `vocab.mjs`, `semver.mjs`, `ulid.mjs` | no file access, no wall clock |
| Edges | `src/adapters/*`, `src/export/scene-ir.mjs`, `src/io.mjs` | `io.mjs` and the adapters' path wrappers are the only file access |
| Data | `schemas/`, `vocab/`, `.flx/` | schemas use only the validator's JSON Schema subset |

## Data formats

![FLX document kinds](diagrams/system/03_document_kinds.png)

| kind | Where | Notes |
|---|---|---|
| `flx.vocab` | `vocab/*.vocab.json` | one prefix per pack; terms only under that prefix; `stateMappings[]` hold native-to-canonical data |
| `flx.lock` | `.flx/vocab.lock.json` | pins pack versions and sha256 |
| `flx.factory` | `.flx/factory.json` | lines, stations, ports, edges (must be acyclic), artifacts |
| `flx.event` | `.flx/events/<writer>.jsonl` | ULID id, ISO time with milliseconds, `type`, optional `state`, `pct`, `cost` |
| `flx.record` | `.flx/records/<writer>.jsonl` | findings, decisions, learnings |
| `flx.game` | `.flx/game.json` | entities, abilities (an `ActionType` concept plus a status), rules, objectives |
| `flx.state` | generated | stations, lines, runs, cost, timeline, telemetry, anomalies |

## Station state machine

![Canonical station states](diagrams/flow/04_state_machine.png)

Nine canonical states; `succeeded`, `cached`, `skipped`, `failed` and `cancelled` are terminal, and the first three
count as "done OK". The transition table lives in `src/states.mjs` (`TRANSITIONS`). A station with no previous state
may enter any state. An illegal transition is applied anyway and recorded as `illegal_transition`; `flx validate
--lenient` relaxes the transition check. A line's state is a rollup: `failed > running > blocked > all done >
cancelled or skipped only > some done (running) > queued > planned`.

## Projection

![Event to state projection](diagrams/flow/05_projection_pipeline.png)

`project({factory, events, now?, futureSkewMs?})` normalizes entries, drops duplicate ids (`id_conflict` if contents
differ), clamps each writer's clock so it never goes backwards (`writer_clock_regression`), sorts by `(effT, id)`,
folds events onto the factory's stations, and rolls up lines. Anomaly codes: `id_conflict`,
`writer_clock_regression`, `unknown_station`, `illegal_transition`, `missing_station`, `missing_state`,
`bad_run_state`, `bad_artifact_event`, `bad_check_event`, `future_event`. Full algorithm:
[SPEC/04](../SPEC/04-factory-graph-execution.md).

## Adapters

![Adapters fan in](diagrams/flow/06_adapters_fan_in.png)

Adapters live in `src/adapters/` and return `{events, byWriter, factory, warnings}`. IDs are deterministic ULIDs seeded
from the adapter name, factory id and raw source line, so re-running is byte-identical and `--out` overwrites a
writer's file rather than appending. Mappings: [SPEC/05](../SPEC/05-adapters.md).

## The typical interaction

![Tracker to swimlanes](diagrams/flow/07_project_sequence.png)

## Game mechanics ontology (`gm`)

![gm ActionType taxonomy](diagrams/mechanics/08_actiontype_tree.png)

`ActionType` is an open scheme with seven branches and 55 leaf concepts, linked by `broader`. An ability in a
`flx.game` names one leaf; coverage groups abilities by branch.

![Mechanics coverage flow](diagrams/mechanics/09_coverage_flow.png)

`flx game coverage` validates the game, groups abilities by branch and reports gaps: `OFFENSE_NO_COUNTER`,
`ABILITY_NO_TESTS` and `EMPTY_BRANCH` (info). `--strict` exits 1 on any non-info gap. Details:
[SPEC/07](../SPEC/07-game-mechanics-ontology.md).

## Decisions

The decision log is [SPEC/12-decisions.md](../SPEC/12-decisions.md); risks are in
[SPEC/13-risks.md](../SPEC/13-risks.md). Key ones visible in the code: JSON-native with a restricted schema subset
(no schema dependency), ULIDs for ordering, data-driven state mappings in packs, and one writer per file so merges are
unions.

## Regenerating diagrams and brand assets

```sh
export DIAGRAMS_AS_CODE=/path/to/diagrams-as-code     # a checkout of github.com/bsommers/diagrams-as-code
docs/diagrams/render.sh                                # render every figure to SVG + PNG beside its source
docs/diagrams/render.sh docs/diagrams --lint           # lint all figures (must report zero findings)
node tools/brand/gen.mjs                               # regenerate docs/assets and assets/logo.* (needs inkscape; --no-png skips)
```

`render.sh` accepts a directory or a single script and also works with an installed `diagrams-as-code` package.
