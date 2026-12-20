# 01 Architecture

## Components

```mermaid
flowchart LR
  subgraph Sources
    T[.tracker events and checks]
    GP[game-pipeline build/events.jsonl]
    AB[audio-build plan, report, lock]
    AA[ai-audio results]
    GW[gateway jobs]
    FM[foreman register]
    GM[game code and tests]
  end
  subgraph Lines[game-factory-lines]
    AD[adapters]
    V[validate.mjs]
    P[project.mjs]
    G[game.mjs coverage]
    X[export scene-ir]
    W[web visualizer]
  end
  T --> AD
  GP --> AD
  AB --> AD
  AA --> AD
  GW -->|native flx events| V
  FM -->|native flx records| V
  GM -->|flx.game| G
  AD --> V
  V --> P
  P --> S[(flx.state)]
  S --> W
  S --> X
  X --> OGV[ontology-graph-visualizer]
  X -.later.-> OL[OntoLogic .logic]
```

## Layers and dependencies

```mermaid
flowchart TB
  vocab[vocab packs: flx gf gp ab aa fm gw gm] --> schema[JSON Schemas 2020-12]
  vocab --> validate
  schema --> validate[validate.mjs]
  validate --> project[project.mjs]
  validate --> game[game.mjs]
  project --> web[web and serve]
  project --> export[export/scene-ir.mjs]
  validate --> adapters[adapters]
```

Rules: `src/schema.mjs` has no imports. `src/vocab.mjs` imports only Node built-ins. `validate.mjs` may import `vocab`,
`states`, `project` (for event ordering), nothing else. Adapters only import `common.mjs` and `ulid.mjs`.

## Storage layout in a game repo

```
.flx/
  factory.json            one factory graph (flx.factory)
  game.json               optional mechanics model (flx.game)
  vocab.lock.json         pinned packs with sha256 (flx.lock)
  events/<writer>.jsonl   append-only, one writer per file
  records/<writer>.jsonl  append-only, one writer per file
```

The same rule as `.tracker/`: a file has exactly one writer, so concurrent agents never race on a file and git merges
are trivial. `flx project <dir>` reads `<dir>/.flx` (or `<dir>` itself when it already contains `factory.json`,
`events/` or `game.json`).

## Process view

```mermaid
sequenceDiagram
  participant A as Agent or tool
  participant L as .flx/events/agent.jsonl
  participant P as flx project
  participant S as state.json
  participant W as Visualizer
  A->>L: append flx.event (station.state running)
  A->>L: append flx.event (cost.incurred)
  P->>L: read all writers
  P->>P: dedupe, clamp, order, fold
  P->>S: write flx.state
  W->>S: poll or SSE
  W-->>A: (human reads, no write path)
```

## Repository roles

| Repo | Role | FLX relation |
|---|---|---|
| `game-factory-lines` (this) | Owns the format, validator, adapters, visualizer | canonical |
| `game-factory-gateway` | Service mesh, policy, orchestration | vendors schemas and validator, writes events |
| `game-factory-foreman` | Personas, machinery catalog, register | vendors schemas and validator, writes records |
| `game-factory` | Capability registry, tracker, skills | dual-writes tracker events as FLX (proposal) |
| `game-pipeline`, `audio-build-subsys`, `ai-audio-pipeline` | Executors | adapters, later native `--flx-events` |

## Design constraints

- Pure functions at the core: `validate*`, `project`, `coverage`, `toSceneIr` take data and return data.
- All I/O lives in `src/io.mjs`, `src/cli.mjs` and the adapters that read paths.
- No wall clock in `project()` unless `now` is passed.
- No network. The only server is the optional local `flx serve`, bound to loopback.
