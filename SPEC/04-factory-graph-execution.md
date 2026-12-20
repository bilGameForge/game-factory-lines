# 04 Factory graph and execution

## 1. Model

A **factory** is a directed acyclic graph of **stations** grouped into **lines**. Edges carry artifacts
(`flx:dataflow`) or control (`flx:dependsOn`, `flx:feeds`) between ports. A **run** is one execution of some or all of
the stations. An **event** is one fact about a run or a station at one time. The **state** is a fold of the events over
the graph.

```mermaid
flowchart LR
  subgraph art[Line art]
    cs[concept_sheet] --> sp[runner_sprites]
    sp --> ds[drum_sprites]
  end
  subgraph build[Line build]
    wb[web_bundle]
  end
  sp -->|sheet to sprites| wb
```

Stations do not have to appear in the plan to be tracked (adapters often discover them), but they are then reported as
`inPlan: false`, and with a loaded factory the projector adds an `unknown_station` anomaly.

## 2. The event contract

An executor (agent, pipeline, gateway job, CI) that wants to be visible MUST:

1. Append events to its own file `.flx/events/<writer>.jsonl` and never edit existing lines.
2. Give every event a fresh monotonic ULID (live writers) or a deterministic ULID (adapters).
3. Emit `flx:run.started` when a run begins and `flx:run.finished` with a final state when it ends.
4. Emit `flx:station.state` on every state change, with the canonical state, `run`, `line`, `station` and `actor`.
5. Emit `flx:station.progress` with `pct` while running, at most once per second per station.
6. Emit `flx:cost.incurred`, or a `cost` on the state event that incurred it, exactly once per cost.
7. Emit `flx:artifact.produced` with `data.artifact` when an artifact is written.
8. Emit `flx:check.reported` for pass, fail, running, skip results.
9. Never put secrets, hostnames, absolute home paths or full prompts in `msg` or `data`.

A writer that crashes leaves a station `running`. That is correct: the projection shows what was last said. A watchdog
or the gateway SHOULD close it with a `failed` or `cancelled` event.

## 3. Projection algorithm

`project({factory, events, now?, futureSkewMs?})` in `src/project.mjs`. Input events are `{writer, line, doc}` entries
(bare documents are accepted and get an empty writer). The algorithm is a pure function:

1. **Normalize** entries.
2. **Dedupe by id.** The first copy is kept. If a later copy differs in content, the anomaly `id_conflict` is recorded.
   An identical later copy is silently dropped: this is what makes re-importing an adapter's output idempotent.
3. **Per-writer monotone clamp.** Iterate each writer's entries in file order. Keep `prev`, the effective time of the
   previous entry of that writer. If `t < prev`, record `writer_clock_regression` and use `effT = prev`; else
   `effT = t`.
4. **Order.** Sort all kept events by `(effT, id)`. ULIDs are time-prefixed, so ties break by creation time, then
   lexicographically. This order does not depend on the order files were read.
5. **Initialise** every station of the factory as `planned`, pct 0, `inPlan: true`.
6. **Fold.** For each event in order:
   - `gm:*` events increment the telemetry counters.
   - A `cost` adds to the total, to the run (if `run`), and to the station and its line (if `station`).
   - `flx:run.started` creates or resets the run to `running`. `flx:run.finished` sets the final state and `endedAt`
     (a bad state yields `bad_run_state`).
   - `flx:station.state` and `flx:station.progress` resolve the station (creating an unplanned one and recording
     `unknown_station` when a factory is loaded), then apply the state. A progress event without a state implies
     `running`. An illegal transition is applied anyway and recorded as `illegal_transition`. Missing state is
     `missing_state`.
   - `flx:artifact.produced` and `flx:check.reported` update their maps (`bad_artifact_event`, `bad_check_event`).
   - If `now` is supplied and `effT > now + futureSkewMs` (default 5 minutes) the anomaly `future_event` is recorded.
7. **Apply a state.** When the state changes: close the open timeline segment, open a new one; on `running` increment
   `attempts`, set `startedAt`, reset `pct` to 0; on `queued` reset `pct`, `startedAt`, `endedAt`; on a terminal state
   set `endedAt` (and `startedAt` when it never ran); `succeeded` and `cached` force `pct` to 100.
8. **Roll up** each line: `state = rollup(stationStates)`, `pct` = mean over non-skipped stations of (100 for
   succeeded or cached, `pct` for running, 0 otherwise), `counts` by state, summed cost.
9. **Emit** `asOf` as the last effective time (null for no events) so the output never depends on the wall clock.

### Rollup precedence

```
failed > running > blocked > all done (succeeded | cached | skipped) > cancelled-or-skipped only
> some done (reported as running) > queued > planned
```

All-skipped gives `skipped`, all cached or skipped gives `cached`, otherwise all-done gives `succeeded`.

### Anomaly codes

`id_conflict`, `writer_clock_regression`, `unknown_station`, `illegal_transition`, `missing_station`, `missing_state`,
`bad_run_state`, `bad_artifact_event`, `bad_check_event`, `future_event`. An anomaly is information, not an error:
the projection always completes.

## 4. Idempotency

- Adapters generate `deterministicUlid(t, seed)` where the seed contains the adapter name, factory id, and the raw
  source line (plus a discriminator for derived events such as the initial `queued` state of a todo stage). Running an
  adapter twice yields byte-identical events; appending both outputs to one file or to two writers projects the same.
- Re-running `flx project` is a pure function of the files.
- `flx adapt --out dir` writes `events/<writer>.jsonl` by overwriting that file (`writeJsonl`), never by appending, so
  an adapter file is always a full re-derivation of its source.

## 5. Replay

Because the state is a fold, replay for any instant `T` is `project({events: events.filter(e => e.t <= T)})`. The
timeline segments (`{station, state, start, end, run}`) are the Gantt source. Retention: events are never deleted by
FLX; a repo MAY archive old JSONL files to `.flx/events/archive/` and project from a snapshot `flx.state` plus later
events in a future `flx/1.x` (see roadmap P4).

## 6. Multi-writer merge

Each file has one writer, so merging two clones of a repo is a union of files, and a git conflict can occur only
if two clones appended to the same writer file. In that case the merge result is the union of lines; duplicates are
removed by id at read time (step 2). Writers SHOULD include a stable machine-independent id (`agent-art`, `ci`, not
a hostname) so merged clones do not collide.

## 7. Clock skew

FLX never trusts that writers' clocks agree.

| Situation | Handling |
|---|---|
| A writer's own clock goes backwards | clamp to its previous time, anomaly `writer_clock_regression` |
| Writers disagree by seconds | no handling needed; ties and cross-writer order are by `(effT, id)` |
| A writer is hours ahead | with `now`, `future_event` flags it after the 5 minute tolerance; consumers SHOULD surface it |
| ULID time differs from `t` by over 24 h | validator warning `ULID_TIME_MISMATCH` |
| Missing milliseconds, epoch floats | adapters normalise to ISO with milliseconds |

A causal order that clock order violates (a station `succeeded` before it `running`) shows up as an
`illegal_transition`-free but odd timeline; the projection stays deterministic and the consumer decides how to
present it.

## 8. Runs

A run is a set of station state events sharing a `run` id. `runs[]` carries `state`, `startedAt`, `endedAt`,
`actor`, per-state `counts`, and cost. A run left `running` with no recent events is stale; the visualizer shows a
"stale" badge when `asOf` is older than a configurable threshold (default 15 minutes) relative to the viewer's clock.
That is the one place the wall clock is used, and it is in the client, not in the projection.

## 9. Cost accounting

`cost.usd`, `cost.credits` and `cost.tokens.*` are additive. A `cost` on a state event and a separate
`flx:cost.incurred` for the same spend double count; writers MUST pick one. Adapters that see both (game-pipeline's
stage_done cost and its ledger row) use the state event as the source and skip the ledger unless `--ledger` is given,
in which case they emit `flx:cost.incurred` and drop the cost from the state event.
