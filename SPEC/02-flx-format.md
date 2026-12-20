# 02 FLX format `flx/1` (normative)

## 1. General rules

1. A document is a JSON object. A stream is JSONL: one document per line, UTF-8, `\n` separated, no blank lines
   required but tolerated.
2. Every document MUST carry `"flx": 1` and a `kind`. A reader that sees another `flx` value MUST reject the document
   with `FLX_VERSION`.
3. Unknown top-level fields are rejected unless they match `^x_[a-z0-9_]{1,64}$` (extension fields). Extension fields
   MUST be ignored by consumers that do not know them and MUST be preserved by tools that rewrite documents.
4. `@context` MAY appear on any document (see section 9).
5. Schemas live in `schemas/flx.<kind>.v1.json` (JSON Schema 2020-12). Validation is implemented zero-dependency in
   `src/schema.mjs`, a documented subset: `type`, `enum`, `const`, `required`, `properties`, `patternProperties`,
   `additionalProperties`, `items`, `minItems`, `maxItems`, `uniqueItems`, `minLength`, `maxLength`, `pattern`,
   `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `minProperties`, `oneOf`, `allOf`, and local `$ref` to
   `#/$defs/...`. Schemas MUST use only this subset.

### Document kinds

| kind | Form | Written by | Purpose |
|---|---|---|---|
| `flx.vocab` | JSON | pack author | A vocabulary pack: classes, properties, taxonomies, state mappings |
| `flx.lock` | JSON | `flx` tooling | Pins packs by version and sha256 for a repo |
| `flx.factory` | JSON | humans, gateway | Factory graph for one game |
| `flx.event` | JSONL | any writer | One thing that happened |
| `flx.record` | JSONL | foreman, humans | A register entry: finding, decision, learning |
| `flx.game` | JSON | humans, tools | Game mechanics model |
| `flx.state` | JSON | `flx project` only | Derived projection |

## 2. Identifiers

| Kind of id | Grammar | Scope |
|---|---|---|
| Entity id (line, station, artifact, port owner, ability, entity, run) | `^[a-z][a-z0-9_.-]{0,127}$` | unique within its document, kind by kind |
| Port id | `^[a-z][a-z0-9_-]{0,63}$` | unique within its station and direction |
| Port ref | `<stationId>.<portId>` | factory |
| Prefix | `^[a-z][a-z0-9]{1,15}$` | global, owned by one pack |
| CURIE | `prefix:local`, local `^[A-Za-z][A-Za-z0-9_.-]{0,127}$` | global |
| Event, record id | ULID, 26 chars Crockford base32, first char `0-7` | global |
| Run id | entity id | factory |
| Writer id | file stem under `events/` or `records/` | repo |

Reserved prefixes (a pack MUST NOT claim them): the reference schemes `event record artifact station line run file git
plane url http https urn mailto` and the well-known externals `bfo cco skos prov rdf rdfs owl xsd dcterms`.

### References (`refs`, `links[].ref`, `evidence`)

A reference is one of: `event:<ULID>`, `record:<ULID>`, a bare ULID, `artifact:<id>`, `station:<id>`, `line:<id>`,
`run:<id>`, `file:<path>`, `git:<rev>`, `plane:<id>`, an `http(s)://` URL, or a CURIE whose prefix is registered. The
validator reports `BAD_REF` for anything else.

### ULIDs

Producers generating live events MUST use a monotonic ULID generator (`ulid()` in `src/ulid.mjs`: within one
millisecond the random part increments). Adapters MUST use `deterministicUlid(ms, seed)`: the timestamp part is the
event time, the random part is the first 80 bits of `sha256(seed)`. The same source line therefore always yields the
same event id, which makes re-import idempotent. A mismatch between the ULID time and `t` of more than 24 hours is the
warning `ULID_TIME_MISMATCH` (clock errors, not precision, are what it catches).

## 3. Time

`t` fields are ISO-8601 UTC with exactly three fractional digits and a `Z`: `2026-03-01T10:00:00.000Z`. Adapters MUST
convert epoch seconds, offsets and missing milliseconds. `t` is the writer's claim of when the thing happened. See
04-factory-graph-execution.md for clock skew handling.

## 4. `flx.vocab`

| Field | R/O | Notes |
|---|---|---|
| `id` | R | pack id, e.g. `flx-core` |
| `version` | R | semver |
| `prefix` | R | the one prefix this pack owns |
| `iri` | R | base IRI used when expanding CURIEs, ends in `#` or `/` |
| `title`, `description` | O | |
| `extends[]` | O | `{prefix, range}`, a semver range such as `^1.0.0`; the pack uses terms of that prefix |
| `externalPrefixes[]` | O | `{prefix, iri, label?}` for external anchors such as `bfo`, `cco` |
| `classes[]` | O | `{id, label, tier, subClassOf[], description?, mappings[]?}`; `tier` in `bfo|middle|domain|instance`; `mappings` are `{rel, term, note?}` with `rel` in `exactMatch|closeMatch|relatedMatch|broadMatch|narrowMatch` |
| `properties[]` | O | `{id, label, domain, range, description?}` |
| `schemes[]` | O | `{id, label, closed?, description?, concepts[]}`; concept `{id, label, broader[], definition?, aliases[], implementedBy[]?}` |
| `stateMappings[]` | O | `{system, native, canonical, note?}`; `canonical` MUST be a `flx:StationState` concept |

Rules (each is a validator code):

- A pack MAY define terms only under its own prefix (`VOCAB_REDEFINITION`).
- `localName` in a class, property, scheme or concept id is the local part, optionally written `prefix:local` where the
  prefix equals the pack prefix.
- A term id is unique within the registry (a second definition is reported as `VOCAB_REDEFINITION`); two packs with one prefix are `DUPLICATE_PREFIX`.
- `extends` MUST name a loaded prefix in range (`MISSING_EXTENDS`).
- A `closed` scheme uses bare concept ids; open schemes MAY be extended by other packs.
- A state mapping with a non-canonical target is `BAD_CANONICAL_STATE`; two mappings for the same `(system, native)`
  with different targets are `STATE_MAPPING_CONFLICT`.
- `implementedBy` values on concepts are primitive refs `prefix:module#feature`.

## 5. `flx.factory`

| Field | R/O | Notes |
|---|---|---|
| `id` | R | the game or factory id |
| `title` | R | |
| `vocab[]` | R | `{prefix, version}` pins; each prefix used in the document MUST be pinned |
| `lines[]` | R | `{id, label, type, description?}`; `type` is a `flx:LineType` concept (or an extension's) |
| `stations[]` | R | `{id, line, type, label, description?, machine?, params?, ports?}` |
| `edges[]` | O | `{id, from, to, type, label?}`; `from` and `to` are port refs |
| `artifacts[]` | O | `{id, type, producedBy, path?, description?}`; `producedBy` is a port ref |
| `meta` | O | `{repo?, engine?, owner?}` |

`machine` is `{service, capability}`: the gateway service and capability that realise the station. `ports` is
`{in: Port[], out: Port[]}` with `Port = {id, type?, optional?}`. Every station has two implicit ports not listed in
`ports`: `start` (in) and `done` (out). They carry control flow only (`flx:dependsOn`, `flx:feeds`), and a station that
declares a port named `start` or `done` is `RESERVED_PORT`.

Edge types: `flx:dataflow` (artifact flows from an out port to an in port; port types SHOULD match, else warning
`PORT_TYPE_MISMATCH`), `flx:dependsOn` (control: the target needs the source `done`), `flx:feeds` (soft input without a
hard dependency). The edge graph MUST be acyclic (`CYCLE`); self-loops are `SELF_LOOP`; unknown stations or ports are
`DANGLING_EDGE` or `UNKNOWN_PORT`. Dataflow into an input port that is not `optional` and has no edge is not an error
(factories are drawn incrementally) but the projector reports the station `inPlan: true` and the visualizer shows it
unconnected.

Other codes: `DUPLICATE_ID`, `UNKNOWN_LINE`, `UNKNOWN_PREFIX`, `UNDECLARED_PREFIX`, `UNKNOWN_TERM`, `BAD_TYPE` (term
exists but has the wrong role, e.g. a station typed with a line type), `BAD_DATAFLOW`.

## 6. `flx.event`

| Field | R/O | Notes |
|---|---|---|
| `id` | R | ULID |
| `t` | R | ISO time |
| `factory` | R | factory id; MUST equal the loaded factory's id (`FACTORY_MISMATCH`) |
| `actor` | R | `{kind: agent|human|ide|ci|service, id, model?, persona?}` |
| `type` | R | CURIE of an `EventType` (`flx:`, `gf:`, `gp:`, `gw:` ...) or a `gm:` gameplay event |
| `run` | O | run id |
| `line`, `station` | O | entity ids; `station` MUST exist in the factory (`UNKNOWN_STATION`) and `line` MUST match its line (`LINE_MISMATCH`) |
| `state` | O | canonical state, required for `flx:station.state` |
| `pct` | O | integer 0..100 |
| `msg` | O | at most 4000 chars |
| `cost` | O | `{usd?, tokens?{in,out,cacheRead,cacheWrite}, credits?}` |
| `refs[]` | O | references, at most 64 |
| `data` | O | free object; extension packs document their keys |

Core event types (`flx:EventType`):

| type | Required fields | Effect on the projection |
|---|---|---|
| `flx:run.started` | `run` | opens a run |
| `flx:run.finished` | `run`, `state` in succeeded|failed|cancelled | closes a run |
| `flx:station.state` | `station`, `state` | sets the station state (transition rules, section 7) |
| `flx:station.progress` | `station`, `pct` | sets pct; implies `running` if the station was queued or planned |
| `flx:artifact.produced` | `data.artifact` (artifact id); `station` SHOULD be set | adds to artifacts (type and path default to the factory's declaration) |
| `flx:cost.incurred` | `cost` | adds to cost totals (event with `station` also adds to that station and line) |
| `flx:check.reported` | `data.name`, `data.status` in pass|fail|running|skip | adds to checks |
| `flx:note` | `msg` | no state change; `state` on a note is `NOTE_WITH_STATE` |

A `state` field on an extension event type (for example `gw:job.completed`) is allowed and honoured. On a `flx:` event
type that does not use state it is ignored with warning `STATE_IGNORED`.

## 7. State machine

States (`flx:StationState`): `planned, queued, blocked, running, succeeded, cached, skipped, failed, cancelled`.

Terminal states: `succeeded, cached, skipped, failed, cancelled`. Done-OK: `succeeded, cached, skipped`.

Allowed transitions (a station with no previous state may enter any state, and a same-state event is always allowed):

| From | To |
|---|---|
| planned | queued, blocked, running, cached, skipped, cancelled |
| queued | running, blocked, cached, skipped, cancelled, succeeded, failed |
| blocked | queued, running, skipped, cancelled, failed |
| running | succeeded, failed, blocked, cancelled, queued |
| succeeded | queued, running, cached |
| cached | queued, running |
| skipped | queued, running |
| failed | queued, running, skipped, cancelled |
| cancelled | queued, running, planned |

```mermaid
stateDiagram-v2
  [*] --> planned
  planned --> queued
  planned --> running
  planned --> cached
  queued --> running
  queued --> blocked
  blocked --> queued
  running --> succeeded
  running --> failed
  running --> blocked
  succeeded --> queued: rerun
  failed --> queued: retry
  succeeded --> cached
  cancelled --> planned
```

A violation is `ILLEGAL_TRANSITION`: an error in strict validation, a warning with `--lenient`. The projector never
fails on it; it applies the event and records the anomaly `illegal_transition`.

A station that re-enters `running` from a terminal state starts a new attempt (`attempts` increments).

## 8. `flx.record`

| Field | R/O | Notes |
|---|---|---|
| `id`, `t` | R | ULID, ISO time |
| `type` | R | `fm:Operation|Pitfall|Learning|Improvement|Decision|Incident|Metric|Review` or another record class |
| `title` | R | 1..200 chars |
| `author` | R | `{kind, id, persona?, model?}` |
| `status` | R | `proposed|accepted|in_progress|applied|verified|rejected|superseded` |
| `body` | O | markdown, at most 20000 chars |
| `factory` | O | factory id |
| `scope` | O | `{repo?, line?, station?, machine?}` |
| `tags[]` | O | CURIEs of taxonomy concepts |
| `severity` | O | `low|medium|high|critical` |
| `links[]` | O | `{rel: causedBy|fixes|supersedes|relatesTo|evidence, ref}` |
| `evidence[]` | O | references |

Records are append-only. A change is a new record with `links: [{rel: "supersedes", ref: "record:<ULID>"}]`. The
validator checks that a superseded id exists (`SUPERSEDES_UNKNOWN`), is older (`SUPERSEDES_ORDER`) and is not itself
superseded twice by different records (`SUPERSEDES_FORK`, warning).

## 9. `flx.game`

Specified in 07-game-mechanics-ontology.md. It is a normal JSON document kind with schema
`schemas/flx.game.v1.json`.

## 10. `flx.state`

Derived. Fields: `factory`, `title`, `asOf` (the latest effective event time, or null), `eventCount`, `writers[]`,
`stations[]`, `lines[]`, `runs[]`, `cost`, `artifacts[]`, `checks[]`, `timeline[]`, `anomalies[]`, and optional
`telemetry` (`{events, byType, byAbility}`, present only when `gm:` events exist) and `x_records` (count of records read). Station entries carry `id, line, type, label, state, pct, attempts, run, actor,
msg, lastEventId, lastT, startedAt, endedAt, inPlan, cost`. A consumer MUST NOT write to a state document.

## 11. `flx.lock`

`{flx:1, kind:"flx.lock", packs:[{prefix, version, sha256, source?}]}`. `sha256` is the hash of the exact pack file
bytes. `flx validate` warns `VOCAB_VERSION` when a pinned range is not satisfied by the loaded pack.

## 12. Versioning and extension

- `flx` (integer) changes only for breaking changes of document structure. `flx/1` additions are backward compatible:
  new optional fields, new document kinds, new vocabulary terms.
- Packs version by semver. Removing or retyping a term is a major change. Adding terms is minor. Docs fixes are patch.
- Extension points, in order of preference: (1) a new pack with a new prefix; (2) new concepts in an open scheme of an
  existing pack, shipped by that pack; (3) `x_*` fields; (4) `data` keys on events, documented by the owning pack.
- Readers MUST ignore unknown `x_*` fields and unknown `data` keys, and MUST NOT ignore unknown CURIE prefixes in
  strict mode (`UNKNOWN_PREFIX`); `--lenient` downgrades only transition errors.

## 13. JSON-LD mapping

`schemas/flx.context.jsonld` maps every field to an IRI so any document with `"@context": "<IRI of the context>"` is
valid JSON-LD. Principles: `kind` maps to `@type` (`flx.event` to `flx:Event`); `id` to `@id` (entity ids are relative
to the factory base, ULIDs become `urn:ulid:<id>`); CURIE-valued fields are typed `@vocab`/`@id`; `t` is
`xsd:dateTime`. The mapping is lossless for the structural fields and lossy for `data` (kept as `rdf:JSON`).

## 14. Limits

Schema-enforced: 64 `refs`, 64 `links`, 64 `evidence`, 32 `tags`, 4000-char `msg`, 20000-char record `body`, 2000 entities
and 5000 abilities per game. Recommended (not enforced): keep a JSON file under 5 MiB and a JSONL line under 1 MiB so
browsers and agents can load a repo's FLX files without streaming.
