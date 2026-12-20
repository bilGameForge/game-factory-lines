# 7. Troubleshooting and FAQ

[Root README](../../README.md) | [Manual index](README.md) | previous: [Swimlane view and export](06-swimlane-view-and-export.md)

## Common errors

| Message | Cause | Fix |
|---|---|---|
| `error [BAD_INPUT]: usage: flx adapt ...` (exit 2) | wrong or missing arguments | check `flx --help` |
| `error [NOT_FOUND]: not found: <path>` (exit 3) | path does not exist | check the path, run from the repo root |
| `error [CONFLICT]: ... .flx already exists` (exit 4) | `flx init` over an existing tree | use `--force` to add missing files only |
| `UNKNOWN_STATION` | an event names a station not in the factory | add the station or fix the writer |
| `ID_CONFLICT` | one event id reused with different content | give each event a fresh ULID |
| `UNDECLARED_PREFIX` | a CURIE prefix is not in `vocab` | pin the pack in the document |
| `STATUS_WITHOUT_IMPL`, `STATUS_WITHOUT_TESTS` | a mechanic claims more than it links | add `implementedBy` or `tests`, or lower the status |
| `DANGLING_COUNTER`, `SELF_COUNTER` | a `counters` entry is unknown or self-referential | fix the ability id |
| `CYCLE` | factory edges form a loop | remove an edge |

Run `flx validate <dir> --json` for the machine-readable issue list.

## Known issues

- `flx export scene-ir ... --state <state.json>` and `--properties` currently fail with
  `flag --state needs a value` or `flag --properties needs a value`. The CLI parser treats `--state` as a switch (it
  is one for `adapt`) and `--properties` is not registered as a switch. Plain `flx export scene-ir <factory.json>
  [--out file]` works. The help text and README list the flags as intended behaviour; the fix belongs in
  `src/cli.mjs`.
- `flx serve` is a stub (roadmap P4).

## FAQ

**Do I have to install anything?** No. Node 20 and the repo are enough.

**Why does `flx project` print a different cost than I expect?** Cost is summed from events (and, for the audio-build
adapter, estimates are tagged `data.basis = estimate`). With `--ledger` the game-pipeline adapter uses the ledger
instead of per-stage cost to avoid double counting.

**Can two machines write the same file?** Do not. One writer per file keeps merges a union. Use a stable writer id
such as `agent-art` or `ci`, never a hostname.

**How do I re-run an adapter safely?** Just re-run it: output is deterministic and `--out` overwrites its own event
files.

**Is the state file the source of truth?** No. Events are. Delete `state.json` and regenerate it any time.

**Why is a failed station not turning green after a retry?** The retry must emit a new `queued` or `running` state
event. A station keeps its last stated state.

**Where do I report a gap in the spec?** In [SPEC/](../../SPEC/README.md); the schemas and tests break ties.
