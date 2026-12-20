# Running: CLI reference

Back to the [root README](../README.md) | [docs index](README.md)

Invoke as `flx` (after `npm link`) or `node bin/flx`. The text below is the real `flx --help`:

```text
flx 0.1.0 - Factory Line eXchange (flx/1) tools
usage: flx <command> [args] [--json]
  validate <file|dir>...        validate FLX documents (.json, .jsonl, or a .flx directory)   [--factory f.json] [--lenient]
  project <dir>                 project <dir>/.flx events into a flx.state document            [--out state.json]
  adapt <tracker|game-pipeline|audio-build> <path>   convert tool output to FLX events        [--factory id] [--out dir] [--at ISO] [--ledger] [--state]
  export scene-ir <factory.json>  export vocab + factory to ontology-graph-visualizer Scene IR [--state state.json] [--out file]
  game coverage <game.json>     mechanics coverage per ActionType branch                       [--strict]
  init [dir]                    create a .flx/ skeleton                                        [--factory id] [--force]
  serve                         visualizer server (planned: http://127.0.0.1:4790)
exit codes: 0 ok, 1 failed, 2 usage/BAD_INPUT, 3 NOT_FOUND, 4 CONFLICT
```

Global flags: `--json` (machine output), `--help` (or `flx help`, or no arguments), `--version` (prints `0.1.0`).
Running `flx` with no command prints the help and exits 2.

## Commands

### `flx validate <file|dir>...`

Validates one or more targets. A directory is read as an FLX tree (the directory itself or its `.flx/` child:
`factory.json`, `game.json`, `vocab.lock.json`, `events/*.jsonl`, `records/*.jsonl`). A `.jsonl` file is validated as
events or records (a sibling `factory.json` up to three directories above is found automatically). Any other `.json`
is validated by its `kind`.

| Flag | Meaning |
|---|---|
| `--factory <file>` | validate events and records against this factory instead of the discovered one |
| `--lenient` | do not report illegal station-state transitions as errors |

Exit 0 when there are no errors (warnings are allowed), 1 on validation errors, 3 if a target does not exist, 2 with no
target.

### `flx project <dir>`

Reads `<dir>/.flx` (or `<dir>` if it is one), folds all events into a `flx.state` document and validates it.

| Flag | Meaning |
|---|---|
| `--out <file>` | also write the state as JSON |
| `--now <ISO>` | wall-clock reference; enables `future_event` anomalies (default: no clock at all) |

Exit 2 if any event or record line is unreadable.

### `flx adapt <tracker|game-pipeline|audio-build> <path>`

Converts tool output to events and a skeleton factory. Without `--out` the events are printed (in `--json`) and nothing
is written. With `--out <dir>` it writes `<dir>/events/<writer>.jsonl` (overwriting) and `<dir>/factory.json` if that
does not exist yet.

| Flag | Meaning |
|---|---|
| `--factory <id>` | override the factory id |
| `--line <id>` | tracker: put every agent on this line instead of one line per phase |
| `--out <dir>` | write `.flx` files here |
| `--at <ISO>` | time to stamp on forecast-style input (for example an audio-build plan) |
| `--ledger` | game-pipeline: use the ledger for cost events |
| `--state` | game-pipeline: also emit artifact events from `build/state/` |

Mappings are in [SPEC/05](../SPEC/05-adapters.md).

### `flx export scene-ir <factory.json>`

Exports vocabulary plus factory as Scene IR JSON for the ontology graph visualizer. Flags: `--out <file>`,
`--state <state.json>`, `--properties` (include class properties). Prints `scene <id>: N graphs, N nodes, N edges`.
See [known issues](usermanual/07-troubleshooting-and-faq.md#known-issues) for the current behaviour of `--state` and
`--properties`.

### `flx game coverage <game.json>`

Validates a `flx.game` and prints coverage per `ActionType` branch plus gaps.

| Flag | Meaning |
|---|---|
| `--strict` | exit 1 if any non-info gap, or any missing file with `--root` |
| `--root <dir>` | also check that every `implementedBy.file` and `tests` path exists under this game repo |

Exit 0 on a valid game even with gaps; 1 on an invalid game or under `--strict` with gaps; 3 if the file is missing.

### `flx init [dir]`

Creates `<dir>/.flx/` with `factory.json` (one example station), `vocab.lock.json` (pins the bundled `flx` pack) and
empty `events/` and `records/`. `--factory <id>` sets the factory id (default: directory name, slugged). Exit 4 if
`.flx/` exists, unless `--force`, which only adds missing files.

### `flx serve`

A stub. Prints that the server is planned (`http://127.0.0.1:4790`) and points to `web/index.html`. Exit 0.

## Environment variables and config files

None. The CLI reads no environment variables and no configuration files; behaviour is set by flags and by the files in
`.flx/`.

## Exit codes

| Code | Name | Meaning |
|---|---|---|
| 0 | ok | success |
| 1 | failed | validation errors, strict coverage gaps, internal failure |
| 2 | BAD_INPUT | usage error, unknown command, bad flag, unreadable input lines |
| 3 | NOT_FOUND | a named file or directory does not exist |
| 4 | CONFLICT | `flx init` over an existing `.flx/` without `--force` |

## JSON envelope

With `--json`, every command prints one line:

```json
{"ok":true,"data":{...},"error":null,"next":[]}
```

`error` is `null` or `{"code": "...", "message": "..."}` (codes include `VALIDATION_FAILED`, `COVERAGE_GAPS`,
`BAD_INPUT`, `NOT_FOUND`, `CONFLICT`, `INTERNAL`). `next` lists suggested follow-up commands. Without `--json`, the
text goes to stdout on success and stderr on failure, followed by `next:` on success.

Example, validating a directory:

```sh
flx validate examples/pallet-runner --json
```

```json
{"ok":true,"data":{"files":[{"file":"examples/pallet-runner/factory.json","kind":"flx.factory","ok":true,"issues":[]},{"file":"examples/pallet-runner/events/*.jsonl","kind":"flx.event","ok":true,"issues":[]},{"file":"examples/pallet-runner/records/*.jsonl","kind":"flx.record","ok":true,"issues":[]}],"errors":0,"warnings":0},"error":null,"next":[]}
```

## npm scripts

| Script | Runs |
|---|---|
| `npm run verify` | `node scripts/check.mjs` then `node --test` (the pre-commit gate) |
| `npm test` | `node --test` |
| `npm run lint` | the hygiene check only |
