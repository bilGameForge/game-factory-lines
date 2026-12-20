# 4. Adapters

[Root README](../../README.md) | [Manual index](README.md) | previous: [Events and state](03-events-and-state.md) | next: [Game mechanics](05-game-mechanics.md)

Adapters turn the output of tools you already run into FLX events plus a skeleton factory, without touching the source.

![Adapters fan in](../diagrams/flow/06_adapters_fan_in.png)

| Adapter | Reads | Notes |
|---|---|---|
| `tracker` | `.tracker/plan.json`, `.tracker/events/<agent>.jsonl`, `.tracker/checks/*.json` | one line per phase, one station per agent; `host` is never copied |
| `game-pipeline` | `build/events.jsonl`, optional `build/ledger.jsonl` and `build/state/` | stages become stations; `--ledger` and `--state` add cost and artifacts |
| `audio-build` | an audio-build plan, report or lock | a plan is a forecast (stamped with `--at`), a report is a run |

## Tracker example

```sh
flx adapt tracker .tracker --out .flx
```

```text
tracker: 4 events -> .flx
next: flx validate .flx | flx project .flx
```

That wrote `.flx/events/<agent>.jsonl` (one file per tracker agent, which is the writer id) and `.flx/factory.json`
(only if it did not exist). Your edited `factory.json` is never overwritten; event files always are, because an
adapter's file is a full re-derivation of its source.

Without `--out`, nothing is written; add `--json` to see the events and the factory in the envelope.

## Properties of every adapter

- **Deterministic:** ULIDs are derived from adapter name, factory id and the source line. Running twice gives
  byte-identical files, and appending both outputs projects the same.
- **Scrubbing:** home-directory prefixes are removed from free text; absolute artifact paths are dropped.
- **Warnings:** a bad line is skipped with a warning (`warnings` in the envelope), not a crash.
- **Missing input:** a path that does not exist exits 3.

```sh
flx adapt game-pipeline nonexist
```

```text
error [NOT_FOUND]: not found: nonexist
```

The native-state tables (for example audio-build exit code 3 is `blocked`, 7 is `skipped`) are in
[SPEC/05](../../SPEC/05-adapters.md). Adapters for ai-audio, Plane and foreman are specified but not implemented.
