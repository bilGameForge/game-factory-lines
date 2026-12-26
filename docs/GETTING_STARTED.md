# Getting started

Back to the [root README](../README.md) | [docs index](README.md)

## Prerequisites

| Need | Check | Expected |
|---|---|---|
| Node.js 20 or newer | `node --version` | `v20.x` or higher |
| npm (only to run the scripts) | `npm --version` | any recent version |

There are no packages to install: the library has zero dependencies. A browser is needed only for the swimlane page.
To regenerate diagrams or brand PNGs you also need `uv` plus a diagrams-as-code checkout, and `inkscape`
(see [architecture.md](architecture.md#regenerating-diagrams-and-brand-assets)).

## Install

```sh
git clone https://github.com/bilGameForge/game-factory-lines.git
cd game-factory-lines
npm link            # optional: puts `flx` on your PATH
```

Without `npm link`, use `node bin/flx` everywhere you see `flx`.

## Verify

```sh
npm run verify
```

This runs the hygiene check and then the test suite. The ending should look like this:

```text
check: ok (137 files scanned)
...
ℹ tests 61
ℹ suites 0
ℹ pass 61
ℹ fail 0
```

(The number of files scanned changes as docs are added.) A non-zero exit means something is wrong; do not continue
until it is green.

## First run

Validate the bundled Pallet Runner example (a factory, events from five writers, and records from two):

```sh
node bin/flx validate examples/pallet-runner
```

```text
ok   examples/pallet-runner/factory.json (flx.factory)
ok   examples/pallet-runner/events/*.jsonl (flx.event)
ok   examples/pallet-runner/records/*.jsonl (flx.record)
0 error(s), 0 warning(s)
```

Project the events into a state document:

```sh
node bin/flx project examples/pallet-runner --out state.json
```

```text
pallet-runner: 12 stations (succeeded 8, running 1, planned 2, cached 1), 41 events, $2.00, 0 anomalies
next: flx export scene-ir <factory.json> --state <state.json> | flx serve
```

Open `web/index.html` in a browser, choose `state.json` in the file picker, and you get one swimlane per line with a
chip per station coloured by state. Nothing leaves the browser. Do not commit `state.json`; it is generated.

Finally, look at what the game's mechanics model says about itself:

```sh
node bin/flx game coverage examples/shinobi-rx/game.json
```

```text
shinobi-rx: 13 abilities, 100% implemented, 77% tested
  Movement                     5  tested:5
  Offense                      2  implemented:2
  ...
  gap OFFENSE_NO_COUNTER: offense "boss-zone-attack" has no live defense or evasion counter
```

## Next steps

- Turn your own tracker output into FLX: [how-to.md](how-to.md#convert-tracker-output-to-flx) and
  [usermanual chapter 4](usermanual/04-adapters.md).
- Learn the vocabulary: [usermanual chapter 2](usermanual/02-the-flx-model.md).
- Understand the states: [usermanual chapter 3](usermanual/03-events-and-state.md).
- Check the exact flags: [running.md](running.md).
