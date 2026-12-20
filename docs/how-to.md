# How-to recipes

Back to the [root README](../README.md) | [docs index](README.md)

Commands run from the repository root. Scratch output goes in a temporary directory outside the repo.

## Validate and project the bundled example

```sh
node bin/flx validate examples/pallet-runner
node bin/flx project examples/pallet-runner --out state.json
```

```text
ok   examples/pallet-runner/factory.json (flx.factory)
ok   examples/pallet-runner/events/*.jsonl (flx.event)
ok   examples/pallet-runner/records/*.jsonl (flx.record)
0 error(s), 0 warning(s)
pallet-runner: 12 stations (succeeded 8, running 1, planned 2, cached 1), 41 events, $2.00, 0 anomalies
```

## Convert tracker output to FLX

Given a `.tracker/` directory with `plan.json`, `events/<agent>.jsonl` and optional `checks/`:

```sh
flx adapt tracker .tracker --out .flx
flx validate .flx
flx project . --out state.json
```

```text
tracker: 4 events -> .flx
next: flx validate .flx | flx project .flx
ok   .flx/factory.json (flx.factory)
ok   .flx/events/*.jsonl (flx.event)
0 error(s), 0 warning(s)
demo-game: 2 stations (succeeded 1, running 1), 4 events, $0.00, 0 anomalies
```

Re-running the adapter produces byte-identical files, so it is safe to run on every build. The tracker's `host` field
is never copied.

## Start a fresh `.flx/` in your game repo

```sh
flx init . --factory my-game
```

```text
created 3 file(s) in <your-repo>/.flx
next: flx validate <your-repo>/.flx | flx adapt tracker .tracker --out <your-repo>/.flx
```

Running it again fails safely:

```text
error [CONFLICT]: <your-repo>/.flx already exists (use --force to add missing files)
```

(exit 4). The first run prints `created 4 file(s)` when `.flx/` did not exist at all.

## Catch an event that names an unknown station

```sh
flx validate .flx
```

```text
ok   .flx/factory.json (flx.factory)
FAIL .flx/events/*.jsonl (flx.event)
  error UNKNOWN_STATION $.station line 1: station "nope" is not in factory "demo-game"
2 error(s), 0 warning(s)
```

Exit code 1. Fix the writer or add the station to `factory.json`.

## Surface the mechanics gaps of a game

```sh
flx game coverage examples/pallet-runner/game.json
```

```text
pallet-runner: 10 abilities, 60% implemented, 60% tested
  Movement                     3  tested:3
  Offense                      5  tested:1 designed:4
  Defense                      2  tested:2
  ...
  gap OFFENSE_NO_COUNTER: offense "pallet-jack-contact" has no live defense or evasion counter
  gap EMPTY_BRANCH: no abilities in Stealth
```

Gate a CI job on it:

```sh
flx game coverage path/to/game.json --strict --root path/to/game-repo
```

This exits 1 if any non-info gap remains or a listed file or test path is missing.

## Read a result in a script

```sh
flx game coverage examples/shinobi-rx/game.json --json | node -e '
  const r = JSON.parse(require("fs").readFileSync(0, "utf8"));
  console.log(r.ok, r.data.totals.testedPct);'
```

```text
true 77
```

## Export for the ontology graph visualizer

```sh
flx export scene-ir examples/pallet-runner/.flx/factory.json --out scene.json
```

```text
scene flx-pallet-runner: 17 graphs, 78 nodes, 117 edges
next: load the Scene IR JSON in ontology-graph-visualizer
```

Load `scene.json` in the visualizer.

## Check for clock problems

```sh
flx project . --now 2026-03-01T10:00:00Z
```

Passing `--now` turns on `future_event` detection: events more than five minutes ahead of `--now` are listed under
`anomalies`. Without `--now`, the projection uses no clock at all.

## Regenerate figures and brand assets

See [architecture.md](architecture.md#regenerating-diagrams-and-brand-assets).
