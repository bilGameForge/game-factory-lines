# 1. Getting started

[Root README](../../README.md) | [Manual index](README.md) | next: [The FLX model](02-the-flx-model.md)

FLX needs Node.js 20 or newer and nothing else.

```sh
node --version          # v20 or higher
git clone https://github.com/bilGameForge/game-factory-lines.git
cd game-factory-lines
npm run verify          # hygiene check + 61 tests, must end with "fail 0"
npm link                # optional: puts `flx` on your PATH
```

Try the bundled example:

```sh
flx validate examples/pallet-runner
flx project examples/pallet-runner --out state.json
```

```text
0 error(s), 0 warning(s)
pallet-runner: 12 stations (succeeded 8, running 1, planned 2, cached 1), 41 events, $2.00, 0 anomalies
```

Open `web/index.html` in a browser and pick `state.json`. You will see one swimlane per line (Art, Audio, Levels,
Build and release, QA) with a coloured chip per station.

The full first-run walkthrough, including expected output of every step, is in
[GETTING_STARTED.md](../GETTING_STARTED.md). The shape of the loop you will use from now on:

![Tracker to swimlanes](../diagrams/flow/07_project_sequence.png)
