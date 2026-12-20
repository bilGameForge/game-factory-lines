# 3. Events and state

[Root README](../../README.md) | [Manual index](README.md) | previous: [The FLX model](02-the-flx-model.md) | next: [Adapters](04-adapters.md)

## Writing events

An event is one JSON line in your own writer file, `.flx/events/<writer>.jsonl`:

```json
{"flx":1,"kind":"flx.event","id":"01MA4QBAY0WG53T81WDN8W6PGP","t":"2026-12-18T14:02:00.000Z","factory":"pallet-runner","run":"run-001","line":"art","station":"runner_sprites","state":"running","pct":0,"actor":{"kind":"agent","id":"art-agent","model":"sonnet"},"type":"flx:station.state"}
```

Rules for writers (details in [SPEC/04](../../SPEC/04-factory-graph-execution.md)):

1. Append only to your own file; never edit old lines.
2. `id` is a fresh, increasing ULID. `t` is ISO-8601 UTC with three fractional digits and a `Z`.
3. Emit `flx:run.started` and `flx:run.finished`, and `flx:station.state` on every state change.
4. Emit `flx:station.progress` with `pct` while running (at most once a second per station).
5. Put cost on the event that incurred it, once.
6. Never put secrets, hostnames, home paths or full prompts in `msg` or `data`.

## The nine states

![Canonical station states](../diagrams/flow/04_state_machine.png)

| State | Meaning |
|---|---|
| `planned` | in the plan, nothing scheduled |
| `queued` | scheduled, waiting |
| `blocked` | cannot proceed (dependency, missing credential) |
| `running` | in progress |
| `succeeded` | finished OK |
| `cached` | satisfied from cache |
| `skipped` | deliberately not run |
| `failed` | finished with an error |
| `cancelled` | stopped on purpose |

An illegal move (for example `succeeded` straight to `failed`) is still applied, and the projection records an
`illegal_transition` anomaly. `flx validate --lenient` stops reporting those as errors.

## Projection

![Event to state projection](../diagrams/flow/05_projection_pipeline.png)

`flx project <dir>` produces a `flx.state` with `stations`, `lines`, `runs`, `cost`, `artifacts`, `checks`, `timeline`
(the Gantt source), `telemetry` and `anomalies`. Because the fold is deterministic, replaying files gives identical
output; there is no hidden clock. A writer that crashes leaves its station `running`, and that is correct: the state
shows what was last said. Close it with a `failed` or `cancelled` event.

### Anomalies

| Code | Meaning |
|---|---|
| `id_conflict` | the same event id with different content |
| `writer_clock_regression` | a writer's clock went backwards; its time was clamped |
| `unknown_station` | an event names a station that is not in the factory |
| `illegal_transition` | a state change outside the table |
| `missing_station`, `missing_state` | the event lacked a station or a state it needs |
| `bad_run_state`, `bad_artifact_event`, `bad_check_event` | malformed payloads |
| `future_event` | with `--now`, an event more than five minutes ahead |

Anomalies are information; the command still succeeds.

### Line rollup

A line's state is `failed` if any station failed, else `running`, else `blocked`, then `succeeded` when all stations
are done (`cached` if all cached or skipped, `skipped` if all skipped). Percent is the mean over non-skipped stations.
