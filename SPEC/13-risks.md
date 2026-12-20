# 13 Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Format drift between vendored copies in the sibling repos | Medium | High | sha256 drift checks against tagged releases (IT-DRIFT-01); one repo owns the format; additive-only changes within `flx/1` |
| R2 | Writers emit events but forget run or station ids, so state looks empty | High | Medium | validator codes (`UNKNOWN_STATION`, `MISSING_FIELD`); adapters set them; the event contract in 04 section 2 |
| R3 | Clock skew produces odd orderings | Medium | Low | per-writer clamp, `(effT, id)` order, `future_event`, documented in 04 section 7 |
| R4 | Secret or private path leaks into events or `msg` | Medium | High | adapters scrub and drop `host`, `trace`, argv; `scripts/check.mjs` scans published files; the contract forbids secrets; a `flx redact` command is a P1 candidate |
| R5 | Over-engineering the ontology so nobody maintains it | Medium | Medium | small core, most meaning in taxonomies; governance in 03 section 6; the packs are data, not code |
| R6 | JSON Schema subset diverges from full validators | Low | Medium | schemas use only the subset; conformance test planned; third parties can still use Ajv |
| R7 | Mechanics file goes stale and shows false statuses | High | Medium | `mechanics.check` in CI (file and test existence); skill `track-game-mechanics`; coverage output lists untested items; statuses are reviewed with PRs |
| R8 | Gameplay telemetry volume floods event files | Medium | Medium | sample or batch (`data.count`); separate writer file; archive in P4; no player-identifying data |
| R9 | Scene IR changes in the visualizer | Low | Medium | `checkScene` mirrors the rules; version string `schemaVersion`; one place to change |
| R10 | One-writer-per-file broken by two processes sharing a writer id | Medium | Low | writer id includes the role, not the host; duplicates removed by id; `id_conflict` anomaly if contents differ |
| R11 | Large repos make `flx project` slow | Low (now) | Medium | single pass, O(n log n); snapshots and incremental projection in P4 |
| R12 | A state mapping is wrong (for example audio-build "skip" means cached) | Medium | Low | mappings are data in the packs with notes; owners review; adapters warn on unknown native values |
| R13 | `flx serve` exposes data on a network | Low | High | loopback only, read-only, no CORS, no write routes; planned test IT-SRV-03 |
| R14 | Library-only mechanics get reported as shipped | Medium | Medium | ADR-010; `notes` required by convention; coverage shows `implemented` vs `tested` separately |
