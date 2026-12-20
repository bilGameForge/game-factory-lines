# 00 Vision

## The problem

A game is made by several production lines that rarely look at each other: art generation, audio builds, level design,
code, build and release, QA. Each line is run by different tools (a swarm tracker, a YAML game-pipeline, an audio build
tool, an AI audio dispatcher, a gateway) and each tool invented its own status words, its own log format and its own
notion of "done". Agents and humans add to the mix and nobody can answer simple questions:

- Which stations of the Pallet Runner factory are running, blocked or failed right now?
- What did the audio line cost this week and which station spent it?
- Which finding did the foreman record about that flaky export, and was it ever fixed?
- Which gameplay abilities of the game exist, are implemented, and have a test?

## The idea

One small shared format, FLX, with three layers:

1. **Vocabulary** (`flx.vocab`): a typed, versioned ontology plus SKOS-like taxonomies. Core terms live in the `flx`
   pack; each tool or domain adds a pack with its own prefix (`gf`, `gp`, `ab`, `aa`, `fm`, `gw`, `gm`).
2. **Plan, history and mechanics** (`flx.factory`, `flx.event`, `flx.record`, `flx.game`): what the factory is, what
   happened, what was decided, and what the game's mechanics are.
3. **Projection** (`flx.state`): derived, never hand-written. A pure function of a factory graph and its events.

The visualizer, the gateway, the foreman and the adapters all read and write only these documents.

## Goals

1. **Boring and diffable.** JSON and JSONL, append-only, one writer per file. Safe in git, safe under concurrent agents.
2. **Zero dependencies.** Node >= 20 ESM, no packages, so every sibling repo can vendor the validator.
3. **Deterministic.** The same events always project to the same state, whatever the file order and wall clock.
4. **Ontology-grounded.** Core classes are mapped under BFO, with CCO anchors, so factory models can be exported to
   graph tools and, later, to OntoLogic.
5. **Adopt, do not replace.** Adapters turn existing tool output (tracker, game-pipeline, audio-build) into FLX without
   changing those tools.
6. **Track the game, not just the factory.** `flx.game` and the `gm` pack describe abilities, effects, counters and
   their implementation and test status, so "which defenses counter which attacks" is a query, not folklore.

## Non-goals

- Not a workflow engine. FLX records and projects execution; the gateway and pipelines still execute.
- Not a metrics store or tracing backend. Events can be mapped to CloudEvents or OpenTelemetry (see 12-decisions).
- Not RDF-native. JSON-LD and Turtle are exports, not the storage format (ADR-001).
- Not a game engine schema. `flx.game` points at implementation primitives, it does not replace them.

## Users

| User | Uses |
|---|---|
| Game developer | `flx validate`, `flx project`, visualizer to see the factory and the mechanics coverage |
| Agent (Claude, Cursor, swarm member) | Appends events and records, reads `flx.state` to avoid repeating work |
| Foreman and designer personas | Records (`fm:*`), mechanics coverage gaps as work items |
| Gateway | Writes events for routed jobs, policy denials and budgets |
| Tool maintainers | Write an adapter or emit native events behind a flag |

## Success criteria

- An existing `.tracker/`, `build/` or audio-build output converts to valid FLX in one command.
- The Pallet Runner example validates with zero issues and projects to a state the visualizer renders.
- The coverage command reports real gaps in the real games, and the gaps are true.
