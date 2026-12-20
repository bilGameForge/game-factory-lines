# Documentation index

Back to the [root README](../README.md).

## Reading order

1. [GETTING_STARTED.md](GETTING_STARTED.md): install, verify, first run (10 minutes).
2. [purpose.md](purpose.md): why FLX exists, its tenets and what it will not do.
3. [usermanual/README.md](usermanual/README.md): the task-oriented manual, chapters 1 to 7.
4. [how-to.md](how-to.md): recipes to copy.
5. [running.md](running.md): the CLI reference when you need an exact flag or exit code.
6. [architecture.md](architecture.md): how the library is built, with all system diagrams.
7. [diagrams/README.md](diagrams/README.md): every figure in one gallery.
8. [../SPEC/README.md](../SPEC/README.md): the normative specification (`SPEC/02-flx-format.md` wins any disagreement).

## Pages

| Page | Audience | What it gives you |
|---|---|---|
| [GETTING_STARTED.md](GETTING_STARTED.md) | everyone | prerequisites, verify gate, first validate and project |
| [purpose.md](purpose.md) | everyone | problem, tenets, non-goals, trust boundaries |
| [architecture.md](architecture.md) | contributors | layers, components, formats, decisions |
| [running.md](running.md) | users, scripts | every command and flag, exit codes, JSON envelope |
| [how-to.md](how-to.md) | users | recipes with real output |
| [usermanual/](usermanual/README.md) | users | seven chapters |
| [diagrams/](diagrams/README.md) | everyone | nine figures, sources and renders |
| `CHECKPOINT.md`, `HANDOFF.md` | contributors | session notes, not user documentation |

## Brand assets

`assets/` holds the hero logo, icon and social card; `assets/icons/` holds one icon per subsystem. Regenerate with
`node tools/brand/gen.mjs` (needs `inkscape` for PNGs; add `--no-png` to skip them).
