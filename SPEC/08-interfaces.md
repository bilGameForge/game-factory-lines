# 08 Interfaces

## 1. Library (`src/`, zero dependency Node ESM, Node >= 20)

Consumers vendor `src/` (or the subset they need) and `schemas/` and `vocab/`. A drift check compares sha256 of the
vendored files against this repo's release (see 09).

### `src/validate.mjs` exports

| Export | Signature | Returns |
|---|---|---|
| `validateSchema` / `validate` | `(schema, value, path?)` | `string[]` of messages (empty is valid) |
| `loadSchemas` | `()` | map of kind to schema object (`flx.vocab`, `flx.factory`, `flx.event`, `flx.record`, `flx.state`, `flx.lock`, `flx.game`) |
| `validateDocument` | `(doc, opts?)` | `{ok, kind, issues}`; dispatches on `doc.kind` |
| `validateVocabPack` | `(pack)` | `{ok, kind, issues}`; also builds the registry with the bundled packs |
| `validateFactory` | `(factory, {registry?})` | `{ok, kind, issues}` |
| `validateEvent` | `(event, {registry?, factory?, game?})` | `issues[]` for one event |
| `validateEvents` | `(entries, {registry?, factory?, game?, lenientTransitions?})` | `{ok, kind, issues}`; entries are documents or `{writer, line, doc}` |
| `validateRecord` | `(record, {registry?, factory?})` | `issues[]` |
| `validateRecords` | `(entries, opts)` | `{ok, kind, issues}` |
| `validateState` | `(state)` | `{ok, kind, issues}` |
| `validateLock` | `(lock)` | `{ok, kind, issues}` |
| `validateGame` | `(game, {registry?})` | `{ok, kind, issues}` |
| `checkTransition` | `(from, to)` | boolean |
| `STATES`, `TRANSITIONS` | | the canonical states and transition table |
| `refOk` | `(ref, registry)` | boolean |
| `splitPortRef` | `(ref)` | `{station, port}` or null |
| `MECHANIC_STATUSES` | | `["idea","designed","implemented","tested","tuned","cut"]` |
| `CURIE_RE` | | regex |

Issue shape: `{severity: "error"|"warning"|"info", code, path, message, line?, writer?, eventId?}`.

### Other modules

| Module | Exports |
|---|---|
| `src/project.mjs` | `project`, `orderEvents`, `normalizeEntries` |
| `src/vocab.mjs` | `buildRegistry`, `bundledRegistry`, `loadBundledPacks`, `loadBundledPackFiles`, `splitCurie`, `CANONICAL_STATES`, `RESERVED_PREFIXES` |
| `src/states.mjs` | `STATES`, `TERMINAL`, `DONE_OK`, `TRANSITIONS`, `checkTransition`, `rollup`, `RUN_FINAL` |
| `src/ulid.mjs` | `ulid`, `deterministicUlid`, `isUlid`, `encodeTime`, `decodeTime`, `isoZ`, `parseT`, `ULID_RE`, `T_RE` |
| `src/semver.mjs` | `parse`, `compare`, `satisfies` |
| `src/game.mjs` | `coverage`, `blockingGaps` |
| `src/io.mjs` | `readJsonFile`, `readJsonlFile`, `readFlxDir`, `resolveFlxDir`, `writeJson`, `writeJsonl`, `FlxError` |
| `src/adapters/*.mjs` | `adaptTracker(Data)`, `adaptGamePipeline(Data)`, `adaptAudioBuild(Data)`, `detectAudioBuild` |
| `src/export/scene-ir.mjs` | `toSceneIr`, `checkScene`, `expand`, `TIER_NUM` |

## 2. CLI `flx`

```
flx validate <file|dir>...   [--factory f.json] [--lenient] [--json]
flx project <dir>            [--out state.json] [--now ISO] [--json]
flx adapt <tracker|game-pipeline|audio-build> <path>
                             [--factory id] [--out dir] [--at ISO] [--line id] [--ledger] [--state] [--json]
flx export scene-ir <factory.json> [--state state.json] [--out file] [--properties] [--json]
flx game coverage <game.json> [--strict] [--root dir] [--json]
flx init [dir]               [--factory id] [--force] [--json]
flx serve                    (stub; planned http://127.0.0.1:4790)
flx help | --version
```

`validate` accepts `.json` documents, `.jsonl` streams (every line is validated, errors carry the line number) and
`.flx` directories (factory, game, lock, every events and records file, with cross-checks against the factory).

### Envelope

Every command with `--json` prints exactly one line of JSON on stdout:

```json
{"ok":true,"data":{},"error":null,"next":["flx project ."]}
```

`error` is `{code, message}` when `ok` is false. Codes: `VALIDATION_FAILED`, `BAD_INPUT`, `NOT_FOUND`, `CONFLICT`,
`INTERNAL`. `next` is a list of suggested commands. Without `--json` the same information is printed as text (errors
on stderr).

### Exit codes

| Code | Meaning |
|---|---|
| 0 | ok |
| 1 | failed (validation errors, strict coverage gaps, internal error) |
| 2 | usage or `BAD_INPUT` (unknown command, missing argument, bad flag value) |
| 3 | `NOT_FOUND` (path or directory missing) |
| 4 | `CONFLICT` (for example `init` would overwrite) |

These match game-factory's capability envelope and exit codes, so the gateway can normalise `flx` like any other
subsystem.

## 3. HTTP and SSE (planned `flx serve`)

See 06, section 4. Read-only, loopback only.

## 4. Files

| Path | Writer |
|---|---|
| `.flx/factory.json`, `.flx/game.json` | humans and tools; atomic write (temp file and rename) |
| `.flx/vocab.lock.json` | `flx` tooling |
| `.flx/events/<writer>.jsonl`, `.flx/records/<writer>.jsonl` | exactly one writer per file; append one line per write with a single `write` call |
