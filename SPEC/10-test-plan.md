# 10 Test plan

Run: `npm test` (`node --test`) and `npm run verify` (hygiene check, then tests). Node >= 20; the suite has no
dependencies and takes about a second.

Case ids: `UT` unit, `IT` integration, `EX` example. Each id appears in a test title in `test/`.

| Id | File | Proves |
|---|---|---|
| UT-ULID-01, 02 | primitives | monotonic ULIDs, round-trip of time, deterministic ULIDs stable per seed |
| UT-TIME-01 | primitives | ISO time format with three fractional digits |
| UT-SCHEMA-01 | primitives | the schema subset: required, enum, pattern, `$ref`, `oneOf`, `uniqueItems`, additional properties |
| UT-SEMVER-01 | primitives | compare and ranges (`^`, `~`, `>=`, exact, `*`) |
| UT-STATE-01, 02 | primitives | transition table; rollup precedence |
| UT-VAL-01..05 | validate | factory happy path; unknown fields and `x_`; unknown or undeclared prefix and term; dangling edge, duplicate id, self-loop, cycle; unknown line, reserved port |
| UT-VAL-06 | validate | port refs and reference grammar |
| UT-VAL-07..10 | validate | events: schema, unknown station, note with state; duplicates, id conflict, illegal transition, `--lenient`; clock regression as warning; records |
| UT-SETTLEMENTS-01 | validate | Settlement actions resolve to the shared module and unknown modules fail |
| UT-CONSOLE-01 | validate | Console vocabulary relations resolve and design beats stay distinct from runtime entities |
| UT-SCENE-01 | validate | Scene, backdrop, hazard type and danger phase terms resolve; gaps and exits are entities |
| UT-FORGE-01 | validate | Forge terms resolve; a forge draft is an artifact |
| UT-MUSIC-01 | validate | The music pack extends only `flx`; its concepts work as lines, stations and artifacts |
| UT-VAL-11 | validate | all nine bundled packs validate; cross-pack redefinition is rejected |
| UT-VAL-12, 13 | validate | `validateDocument` dispatch, bad kind and version; state schema |
| UT-GAME-01..06 | validate | `flx.game`: happy path; unknown gm concept, dangling ability and counter, self counter; illegal status; status invariants; orphan warning; telemetry events |
| UT-PROJ-01..08 | project | projection correctness and schema validity; determinism under reordering; idempotent duplicates and `id_conflict`; clock clamp; unknown station and illegal transition as anomalies; `future_event` only with `now`; failed line rollup; telemetry counters |
| IT-TRK-01, 02 | adapters | tracker mapping, no host, scrubbed paths, determinism; malformed input |
| IT-GP-01, 02 | adapters | game-pipeline lifecycle, cost, no double counting with the ledger |
| IT-AB-01 | adapters | audio-build plan, report, lock detection and mapping |
| IT-CLI-01..11 | cli | envelope, exit codes 0 to 4, init, project, adapt, export, serve stub, game coverage |
| EX-PR-01..04 | examples | Pallet Runner factory, events and records validate with no issues; lines and writers; anomaly-free projection; Scene IR passes the visualizer rules |
| EX-GAME-* | examples | both game files validate; coverage gaps are exactly the true ones; referenced files exist in sibling checkouts (skipped when absent) |
| EX-MUSIC-01 | examples | The album forge validates, and release depends on the owner having listened |

## Repository hygiene (`scripts/check.mjs`, part of `verify`)

- Every `.json`, `.jsonld` and `.jsonl` file parses.
- All schemas load; the bundled registry has no issues; every bundled pack validates.
- Every example validates.
- No published file contains a home-directory path, a machine name or a private scratch path.

## Planned cases (not yet implemented)

| Id | Phase | Proves |
|---|---|---|
| IT-SRV-01..04 | P2 | `flx serve` routes, SSE push on file change, loopback bind, path traversal rejected |
| UT-WEB-01..03 | P2 | swimlane render of the example state, keyboard navigation, no colour-only state |
| IT-AA-01, IT-PLN-01, IT-SKL-01 | P1 | ai-audio, plane-sync and skills INDEX adapters |
| IT-TTL-01 | P3 | Turtle export loads in the visualizer |
| IT-DRIFT-01 | P1 | vendored copies in the sibling repos match this repo's release hashes |
| PROP-01..03 | P2 | property tests: projection is invariant under event permutation and duplication; adapters are idempotent |

## Fixtures

Inline fixtures are preferred. Real samples, if copied into `test/fixtures/`, MUST be stripped of hostnames,
usernames and absolute paths first; the hygiene check enforces the last part.
