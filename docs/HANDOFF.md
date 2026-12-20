# Checkpoint

Branch: main. P0 complete and committed locally (no push, no remote).

State: `npm run verify` green (hygiene check + 61 tests). SPEC/00..13, schemas for 7 kinds, 8 vocab packs, CLI, adapters
(tracker, game-pipeline, audio-build), Scene IR export, mechanics coverage, examples (pallet-runner factory, events,
records, game; shinobi-rx game), web/index.html.

Decisions: numeric Scene IR tiers; events ordered by (effT, id) after a per-writer clamp; `flx serve` is a stub;
mechanics statuses are honest (Shinobi combat3d and boss3d are library-only; Pallet Runner has 4 designed-only hazards);
game-pipeline `--ledger` drops cost from state events to avoid double counting.

Dead ends: none outstanding.

Next: P1 (see SPEC/11-roadmap.md): flx lock command, ai-audio / plane-sync / skills INDEX adapters, drift checks.
Exact next command: `npm run verify`
