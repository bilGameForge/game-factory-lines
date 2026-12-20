# Purpose

Back to the [root README](../README.md) | [docs index](README.md)

## The problem

A game factory is many tools working in parallel: a task tracker, an asset pipeline, an audio build, gateway jobs,
agents, humans. Each tool keeps its own log in its own format, with its own words for "running" and "done". Nobody can
answer "what is the state of the art line right now, and what has it cost?" without opening four tools. Separately,
"which of the game's attacks have no defense, and which abilities have no test?" is usually a hunch.

## What FLX does about it

FLX (`flx/1`) gives every tool one shared, small JSON format. Writers append events; a pure function folds them into
a state; viewers draw that state. A second, independent half (`flx.game`) records what the game itself is made of so
mechanics coverage becomes a command rather than a meeting.

![System context](diagrams/system/01_system_context.png)

## Tenets

1. **Append-only, one writer per file.** Merging two clones is a union of files; history is never edited.
2. **Deterministic projection.** The same files always give the same state. No wall clock unless you pass `--now`;
   no dependence on read order.
3. **Nine canonical states.** Every tool's native status maps onto `planned`, `queued`, `blocked`, `running`,
   `succeeded`, `cached`, `skipped`, `failed`, `cancelled` through data in the vocabulary packs.
4. **Anomalies are information.** A clock that goes backwards or an illegal transition is recorded and applied; the
   projection always completes.
5. **Ontology-grounded, not ontology-heavy.** Terms are CURIEs from small packs (`flx`, `gf`, `gp`, `ab`, `aa`, `fm`,
   `gw`, `gm`) under BFO and CCO anchors; a pack may define terms only under its own prefix.
6. **Zero dependencies.** Node 20 and ESM only, so any repo or CI job can vendor it.
7. **Honest status.** Mechanics statuses describe the real game. Coverage reports claims; it does not run tests.

## Non-goals

- FLX does not run builds, schedule work or execute stations. It records and shows.
- It is not a metrics or tracing system; telemetry volume belongs in a sampled stream.
- It does not verify that a test listed in `flx.game` passes. That is CI's job.
- `flx serve` (a live server) is not implemented; it is a stub that prints the next step.
- It does not edit sibling repositories. Integration points are specified in `SPEC/09-integration.md`.

## Trust boundaries and threat model

| Boundary | Risk | Mitigation |
|---|---|---|
| Tool output into adapters | secrets, hostnames, home paths leak into published events | adapters never copy `host`, scrub Linux and macOS home prefixes and drop absolute artifact paths |
| `.flx/` files into the validator | malformed or hostile JSON | the JSON Schema subset validator reports issues; unreadable lines become `BAD_INPUT` (exit 2), not crashes |
| Writers into the projection | clock skew, duplicate or conflicting ids | per-writer clamp, dedupe by id, `id_conflict` and `future_event` anomalies |
| State into the browser | untrusted state file | the static page reads a local file and sends nothing anywhere |
| Published repo | private paths or machine names | `scripts/check.mjs` (part of `npm run verify`) fails on home paths and private machine names in published files |

Writers MUST NOT put secrets, hostnames, absolute home paths or full prompts in `msg` or `data`
([SPEC/04](../SPEC/04-factory-graph-execution.md)). FLX files are plain text in git: treat them as public.
