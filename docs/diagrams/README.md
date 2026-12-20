# Diagram gallery

[Root README](../../README.md) | [docs index](../README.md)

Every figure is generated from code (`docs/diagrams/<area>/NN_name.py`, theme `cyber_slate`) with
[diagrams-as-code](https://github.com/bsommers/diagrams-as-code). Regenerate with `docs/diagrams/render.sh` and lint with
`docs/diagrams/render.sh docs/diagrams --lint`.

| # | Figure | Source | Caption |
|---|---|---|---|
| 1 | ![System context](system/01_system_context.png) | [01_system_context.py](system/01_system_context.py) | flx sits between the tools that emit facts and the views that show them |
| 2 | ![Architecture](system/02_architecture.png) | [02_architecture.py](system/02_architecture.py) | pure core in the middle; only io, cli and adapter wrappers touch the filesystem |
| 3 | ![Document kinds](system/03_document_kinds.png) | [03_document_kinds.py](system/03_document_kinds.py) | vocab, lock, factory, game, event, record and the derived state |
| 4 | ![State machine](flow/04_state_machine.png) | [04_state_machine.py](flow/04_state_machine.py) | the nine canonical station states and their main transitions |
| 5 | ![Projection](flow/05_projection_pipeline.png) | [05_projection_pipeline.py](flow/05_projection_pipeline.py) | events to state, with the per-writer clock clamp |
| 6 | ![Adapters](flow/06_adapters_fan_in.png) | [06_adapters_fan_in.py](flow/06_adapters_fan_in.py) | tracker, game-pipeline and audio-build fan in to one event stream |
| 7 | ![Sequence](flow/07_project_sequence.png) | [07_project_sequence.py](flow/07_project_sequence.py) | adapt, validate, project, view |
| 8 | ![ActionType tree](mechanics/08_actiontype_tree.png) | [08_actiontype_tree.py](mechanics/08_actiontype_tree.py) | the gm ActionType taxonomy: 7 branches, 55 leaves |
| 9 | ![Coverage flow](mechanics/09_coverage_flow.png) | [09_coverage_flow.py](mechanics/09_coverage_flow.py) | from flx.game to coverage report and strict gate |

SVG versions sit beside each PNG. Brand assets are in [../assets/](../assets/).

![Icons](../assets/icons/icon-format.svg) ![](../assets/icons/icon-vocab.svg) ![](../assets/icons/icon-validator.svg)
![](../assets/icons/icon-projector.svg) ![](../assets/icons/icon-adapters.svg) ![](../assets/icons/icon-mechanics.svg)
![](../assets/icons/icon-swimlanes.svg) ![](../assets/icons/icon-cli.svg)
