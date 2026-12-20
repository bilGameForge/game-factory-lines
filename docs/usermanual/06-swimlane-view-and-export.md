# 6. Swimlane view and export

[Root README](../../README.md) | [Manual index](README.md) | previous: [Game mechanics](05-game-mechanics.md) | next: [Troubleshooting and FAQ](07-troubleshooting-and-faq.md)

## The static page

`web/index.html` is a single file with no dependencies. Produce a state, then open the page:

```sh
flx project . --out state.json
```

Open `web/index.html` in a browser and choose `state.json`, or open it with `?state=path.json` when serving files over
HTTP. The page shows:

- a header with the game title and the `asOf` time;
- one lane per line: label, state badge, percent, a progress bar;
- one chip per station coloured by state, showing its state and percent; hover shows the last message;
- a footer with total cost, event count, writers, and the first anomaly codes.

Colours: planned grey, queued blue, blocked amber, running cyan, succeeded green, cached lime, skipped violet, failed
red, cancelled light grey. Nothing is uploaded; the page reads the file locally.

`flx serve` (live updates) is a stub. The station graph, Gantt timeline and cost panel are specified in
[SPEC/06](../../SPEC/06-visualizer.md) but not built yet.

## Scene IR export

```sh
flx export scene-ir examples/pallet-runner/.flx/factory.json --out scene.json
```

```text
scene flx-pallet-runner: 17 graphs, 78 nodes, 117 edges
next: load the Scene IR JSON in ontology-graph-visualizer
```

`scene.json` contains the vocabulary and the factory graph. Load it in the ontology graph visualizer. Exports are
checked against the visualizer's rules before writing; a failure is exit 1 with `INTERNAL`.
