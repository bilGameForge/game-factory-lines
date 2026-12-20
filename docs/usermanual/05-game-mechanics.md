# 5. Game mechanics

[Root README](../../README.md) | [Manual index](README.md) | previous: [Adapters](04-adapters.md) | next: [Swimlane view and export](06-swimlane-view-and-export.md)

`flx.game` records what a game is made of so "which attacks have no counter, which abilities have no test" is a
command. Specification: [SPEC/07](../../SPEC/07-game-mechanics-ontology.md).

## The model

A game has `entities` (player, enemies, items), `abilities`, optional `modes`, `levels`, `rules` and `objectives`.
An ability names one `ActionType` concept and a status:

```json
{"id":"walk","action":"gm:action.movement.walk","label":"Walk","status":"tested","params":{"walkSpeed":2.2},
 "implementedBy":[{"module":"gf:locomotion3d","ref":"walk","file":"shinobi-rx/game/scripts/locomotion/locomotion_core.gd"}],
 "tests":["shinobi-rx/game/tests/locomotion/test_core.gd::test_state_ladder_and_speeds"]}
```

### The taxonomy

![gm ActionType taxonomy](../diagrams/mechanics/08_actiontype_tree.png)

### Statuses

| Status | Meaning | Required |
|---|---|---|
| `idea` | named | nothing |
| `designed` | specified | nothing |
| `implemented` | in the code | `implementedBy` |
| `tested` | a test covers it | `implementedBy` and `tests` |
| `tuned` | balanced in play | same as tested |
| `cut` | out of scope | nothing; excluded from coverage |

A status is a claim. Keep it honest: if a feature is not wired in, leave it `implemented`, not `tested`.

## Coverage

![Mechanics coverage flow](../diagrams/mechanics/09_coverage_flow.png)

```sh
flx game coverage examples/shinobi-rx/game.json
```

```text
shinobi-rx: 13 abilities, 100% implemented, 77% tested
  Movement                     5  tested:5
  Offense                      2  implemented:2
  Defense                      1  implemented:1
  Stealth                      2  tested:2
  Interaction                  3  tested:3
  Traversal and environment    0  
  Social and narrative         0  
  gap OFFENSE_NO_COUNTER: offense "boss-zone-attack" has no live defense or evasion counter
  gap EMPTY_BRANCH: no abilities in Traversal and environment
  gap EMPTY_BRANCH: no abilities in Social and narrative
```

| Gap | Meaning | Blocks `--strict` |
|---|---|---|
| `OFFENSE_NO_COUNTER` | a live offense ability with no live counter | yes |
| `ABILITY_NO_TESTS` | implemented, tested or tuned without tests | yes |
| `EMPTY_BRANCH` | no abilities in a branch | no (info) |

Treat `OFFENSE_NO_COUNTER` as a design question, not a lint to silence. `flx validate path/to/game.json` reports
structural problems first (`STATUS_WITHOUT_IMPL`, `DANGLING_COUNTER`, `UNKNOWN_TERM` and others).

Gameplay telemetry uses ordinary events with `gm:` types (`gm:hit`, `gm:dodged`); projection counts them by type and
by ability in `telemetry`.
