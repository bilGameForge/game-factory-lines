# 07 Game mechanics ontology (`gm`) and `flx.game`

The factory half of FLX tracks how a game is made. This half tracks what the game is: entities, the abilities they
have, how those abilities relate (an attack and what counters it), where they are implemented, and whether they are
tested. The goal is that "which attacks have no defense, and which abilities have no test" is a command, not a hunch.

## 1. The `gm` pack (`vocab/gm.vocab.json`, prefix `gm`, extends `flx` and `gf`)

### 1.1 Classes (tier domain)

| Class | `subClassOf` | Meaning |
|---|---|---|
| `Game` | `bfo:BFO_0000031` (generically dependent continuant) | The design of one game |
| `Mode` | same | A play mode (mission, climb) |
| `Level` | same | A level or stage |
| `Entity` | `bfo:BFO_0000004` (independent continuant) | Anything that exists in play |
| `Character` | `gm:Entity` | An entity that acts |
| `PlayerCharacter`, `NPC`, `Enemy` | `gm:Character` | |
| `Boss` | `gm:Enemy` | |
| `Item`, `Hazard`, `Prop`, `Projectile` | `gm:Entity` | |
| `Ability` | `bfo:BFO_0000017` (realizable entity) | What an entity can do: realised in play as an Action |
| `Action` | `bfo:BFO_0000015` (process) | One performance of an ability |
| `Effect` | process | A change an action causes |
| `Resource` | `bfo:BFO_0000019` (quality) | A quantity an entity holds (health, stamina) |
| `Rule` | `bfo:BFO_0000031` | A design rule |
| `Objective` | same | A goal |
| `Outcome` | `bfo:BFO_0000003` (occurrent) | A result of play |
| `GameplayEvent` | process | A telemetry-level occurrence |

| `Scene`, `Biome`, `Backdrop`, `BackdropLayer`, `LightingVariant`, `SetPiece` | `bfo:BFO_0000031` | A playable stretch of a level, its setting and scenery, and authored sequences |
| `WalkableSurface`, `Entrance`, `Exit` | `gm:Prop` | Ground to move on, ways in and out |
| `Gap` | `gm:Hazard` | A drop to cross |
| `UnstablePlatform` | `gm:WalkableSurface`, `gm:Hazard` | Falls after bearing weight |
| `PlayabilityCheck` | process | A check that a scene or level can be completed |
| `FairnessRule` | `gm:Rule` | A rule for treating the player fairly |
| `BotPlayer` | `flx:Machine` | An automated player used for checks |

Level structure properties: `hasScene`, `inBiome`, `hasBackdrop`, `hasLayer`, `layerType`, `hasLightingVariant`,
`hasHazard`, `hazardType`, `hasDangerPhase`, `checksScene`. These are vocabulary only: `flx.game` has no scene fields
yet.

Properties: `hasAbility` (Entity to Ability), `realizesAction` (Ability to Action), `hasEffect` (Ability to Effect),
`counteredBy` (Ability to Ability), `consumes` (Ability to Resource), `holdsResource` (Entity to Resource), `pursues`
(Mode to Objective), `implementedBy` (Ability to `flx:Machine`, in practice a primitive).

### 1.2 Schemes

| Scheme | Closed | Concepts |
|---|---|---|
| `ActionType` | no | 7 branches (`action.movement`, `offense`, `defense`, `stealth`, `interaction`, `traversal`, `narrative`) and 55 leaf concepts (see 3) |
| `EffectType` | no | damage, heal, kill, stun, hitstun, blockstun, knockback, stagger, status, poison, burn, slow, buff, debuff, invulnerable |
| `DamageType` | no | physical, fire, water, toxic, lethal |
| `ResourceType` | no | health, poise, stamina, energy, ammo, inventory_slot, currency, score, combo, alert_level, time, meter, charges |
| `GameplayEventType` | no | hit, blocked, parried, whiffed, ko, death, respawn, detected, alerted, lost_track, pickup, crafted, delivered, objective_completed, mission_won, mission_failed, unlock_applied, fell, stunned, hazard_smashed, jumped, climbed, dodged |
| `MechanicStatus` | yes | idea, designed, implemented, tested, tuned, cut |
| `BackdropLayerType` | no | layer.sky, far, middle, front |
| `HazardType` | no | hazard.slowing_terrain, visibility (fog, darkness), force, drop, crumbling, hostile_creature, contact, projectile |
| `DangerPhase` | no | pacing.quiet, warning, threat, rest |
| `Genre` | no | platformer, arcade_climber, stealth, action_adventure, fighter, beat_em_up, boss_rush, puzzle, investigation, rpg, shooter, racing, sim |
| `ObjectiveKind` | no | gather, deliver, reach, survive, defeat, extract, solve |

Concept ids are `action.<branch>.<name>`, `effect.<name>`, `damage.<name>`, `resource.<name>`, `genre.<name>`,
`objective.<name>`; gameplay event and status ids are bare. The CURIE adds the prefix: `gm:action.defense.block`,
`gm:hit`.

`broader` makes the ActionType scheme a tree: `gm:action.defense.block` is under `gm:action.defense`.

## 2. The `flx.game` document

Stored at `.flx/game.json`, schema `schemas/flx.game.v1.json`.

| Field | R/O | Notes |
|---|---|---|
| `id`, `title` | R | |
| `vocab[]` | R | pins; MUST include every prefix used (`gm`, usually `flx` and `gf`) |
| `entities[]` | R | `{id, type, label, description?, resources?, abilities[]?, file?}`; `type` is a subclass of `gm:Entity`; `resources` maps `gm:resource.*` ids to `{max?, start?, regen?, note?}` |
| `abilities[]` | R | see below |
| `description`, `repo`, `genre[]` | O | `genre` are `gm:genre.*` |
| `modes[]` | O | `{id, label, description?}` |
| `levels[]` | O | `{id, label, mode?, file?}` |
| `rules[]` | O | `{id, text, status, implementedBy[]?, tests[]?}` |
| `objectives[]` | O | `{id, kind, label, mode?, status, tests[]?, file?}`; `kind` is `gm:objective.*` |
| `coverage` | O | a cache of a past coverage run; never authoritative |

Ability:

| Field | R/O | Notes |
|---|---|---|
| `id` | R | unique within the game |
| `action` | R | an `ActionType` concept |
| `label` | R | |
| `status` | R | one of the six statuses |
| `effects[]` | O | `{type, damageType?, amount?, duration?, resource?}`; `type` an `EffectType`, `damageType` a `DamageType`, `resource` a `ResourceType` |
| `counters[]` | O | ids of abilities that answer this one |
| `params` | O | the numbers that matter (speeds, windows), free object |
| `implementedBy[]` | O | `{repo?, module, ref?, file?}`; `module` a `gf:PrimitiveModule`; `ref` the feature within the module; `file` a path relative to the game repo |
| `tests[]` | O | strings `path` or `path::test name`, relative to the game repo |
| `notes` | O | |

### 2.1 Status meaning and invariants

| Status | Meaning | Required |
|---|---|---|
| `idea` | named, not designed | nothing |
| `designed` | specified (numbers, behaviour), not coded | nothing |
| `implemented` | in the game code (or linked library) | `implementedBy` |
| `tested` | covered by a test that runs | `implementedBy` and `tests` |
| `tuned` | numbers balanced in play | same as `tested` |
| `cut` | removed from scope | nothing; excluded from coverage |

Rules and abilities share these invariants; objectives need `tests` for `tested` and `tuned`.
A status is a claim: tools do not verify that a listed test passes (that is CI's job). The repo's own tests do verify
that every listed file exists (see 10, case EX-GAME-files).

### 2.2 Validator codes (`validateGame`)

| Code | Severity | Meaning |
|---|---|---|
| `SCHEMA` | error | structure, illegal status value, unknown field |
| `UNKNOWN_PREFIX`, `UNDECLARED_PREFIX` | error | prefix not loaded, or used but not pinned in `vocab` |
| `UNKNOWN_TERM`, `BAD_TYPE` | error | unknown gm concept, or a concept of the wrong scheme (for example a DamageType used as an action) |
| `DUPLICATE_ID` | error | repeated id within modes, levels, entities, abilities, rules, objectives |
| `DANGLING_ABILITY` | error | an entity lists an ability that does not exist (also used by telemetry) |
| `DANGLING_COUNTER` | error | `counters` names an unknown ability |
| `SELF_COUNTER` | error | an ability counters itself |
| `STATUS_WITHOUT_IMPL` | error | implemented, tested or tuned without `implementedBy` |
| `STATUS_WITHOUT_TESTS` | error | tested or tuned without `tests` |
| `UNKNOWN_MODE` | error | a level or objective names an unknown mode |
| `ORPHAN_ABILITY` | warning | no entity lists the ability |
| `VOCAB_VERSION` | warning | pinned range not satisfied |

## 3. Mapping: gm concept to game-factory primitive

`implementedBy` on a concept is the default primitive for that concept; an ability's own `implementedBy` states what
the game actually uses. Primitives are the modules specified in game-factory's `spec/v4/` (`combat3d.md`,
`fighter2d.md`, `locomotion3d.md`, `ai3d.md`, `boss3d.md`, `limb3d.md`, `camera3d.md`, `level3d.md`) and its
`hazard-kit` and `platformer-physics` specs. A ref `gf:combat3d#block` is read as module `combat3d`, feature `block`
(a field or section of the module's schema).

Games using the optional isometric-builder template can declare `gf:settlements` on their own abilities.
Its `Walk` and `Swim` choices charge land and water movement. The `take` and `eat` transitions
collect and spend food. Reference only the rules used by the game. A separate free-roaming controller
needs its own evidence, even when both modes share a map.

| gm concept | Primitive refs | Field or behaviour in the primitive |
|---|---|---|
| `action.movement.walk` | `gf:locomotion3d#walk`, `gf:fighter2d#walk` | `ground.walkSpeed` |
| `action.movement.run` | `gf:locomotion3d#run`, `gf:platformer_physics#run` | `ground.runSpeed`, `runThreshold` |
| `action.movement.sprint` | `gf:locomotion3d#sprint` | `ground.sprintSpeed` |
| `action.movement.jump` | `gf:locomotion3d#jump`, `gf:platformer_physics#jump`, `gf:fighter2d#jump` | `jump.speed`, `coyoteTime`, `bufferTime`, `cutMultiplier` |
| `action.movement.double_jump` | `gf:locomotion3d#airJumps` | `jump.airJumps`, `airJumpSpeed` |
| `action.movement.climb` | `gf:platformer_physics#ladder`, `#rope` | ladder and rope surfaces |
| `action.movement.crouch` | `gf:fighter2d#crouch` | crouch stance |
| `action.movement.dodge_roll` | `gf:locomotion3d#dodge` | `dodge.distance`, `duration`, `iframeStart`, `iframeEnd`, `cooldown` |
| `action.movement.dash` | `gf:locomotion3d#dodge`, `gf:fighter2d#dash` | dash move |
| `action.movement.swim` | `gf:locomotion3d#swim` | `swim.*` |
| `action.offense.melee_strike` | `gf:combat3d#move`, `gf:fighter2d#normals` | move with startup, active, recovery frames and hitboxes |
| `action.offense.combo` | `gf:combat3d#cancels`, `gf:fighter2d#comboScale` | cancel windows, combo scaling |
| `action.offense.heavy_attack` | `gf:combat3d#poiseDamage`, `gf:fighter2d#heavy` | poise damage |
| `action.offense.charged_attack` | `gf:fighter2d#chargeMotion` | charge input |
| `action.offense.ranged_shot`, `projectile_throw` | `gf:combat3d#projectile`, `gf:fighter2d#projectile` | projectile kinds straight, arc, homing |
| `action.offense.grab_throw` | `gf:fighter2d#throw`, `#grab` | throw data |
| `action.offense.area_attack` | `gf:boss3d#zone` | boss zones |
| `action.offense.special_move`, `finisher` | `gf:fighter2d#specials`, `#super` | specials and supers |
| `action.offense.hazard_contact` | `gf:hazard_kit#patroller`, `#roller` | hazard kinds |
| `action.defense.block` | `gf:combat3d#block`, `gf:fighter2d#blockstun` | block arc, chip, guard |
| `action.defense.parry` | `gf:combat3d#parryWindow` | parry window frames |
| `action.defense.dodge_iframes` | `gf:combat3d#iframes`, `gf:locomotion3d#dodge` | i-frames |
| `action.defense.armor_superarmor` | `gf:combat3d#armor` | armor |
| `action.defense.evade` | `gf:locomotion3d#dodge`, `gf:platformer_physics#jump` | evasion by movement |
| `action.defense.guard_break_resist` | `gf:combat3d#guardBreak` | guard break |
| `action.defense.counter` | `gf:combat3d#cancels` | counter cancel |
| `action.defense.auto_smash` | `gf:hazard_kit#registry` | smashable hazard handling |
| `action.stealth.hide_in_cover`, `sneak`, `distract` | `gf:ai3d#perception` | sight and hearing perception |
| `action.stealth.detection_alert` | `gf:ai3d#perception`, `#threat` | alert meter, threat |
| `action.interaction.talk` | `gf:dialog#tree` | dialog tree |
| `action.interaction.activate` | `gf:level3d#triggers` | level triggers |
| `action.traversal.hazard_avoid` | `gf:hazard_kit#registry`, `gf:platformer_physics#jump` | hazard avoidance |
| `action.traversal.platform_ride` | `gf:platformer_physics#movingPlatform` | moving platforms |
| `action.narrative.dialog_choice` | `gf:dialog#choice` | choices |
| `action.narrative.reveal_clue`, `accuse` | `gf:mystery#clue`, `#accusation` | mystery case |
| `effect.damage` | `gf:combat3d#damage` | damage types physical, fire, water, toxic with resist |
| `effect.hitstun`, `blockstun` | `gf:combat3d#hitstun`, `#blockstun` (and fighter2d) | stun frames |
| `effect.knockback` | `gf:combat3d#knockback`, `gf:locomotion3d#applyImpulse` | knockback vector |
| `effect.stagger` | `gf:combat3d#poise` | poise and stagger |
| `effect.poison`, `burn`, `slow` | `gf:combat3d#statuses` | status effects |
| `effect.invulnerable` | `gf:combat3d#iframes` | i-frames |
| `effect.stun` | `gf:locomotion3d#stun` | locomotion stun |

The authoritative list is `vocab/gm.vocab.json`; `registry.concepts('ActionType')` enumerates it. Concepts with no
primitive (for example `action.movement.glide`, `action.defense.shield`, `action.stealth.takedown`) exist so a game
can record an ability before any primitive supports it: that is itself a finding, because the proposed
`mechanics.catalog` capability (below) lists concepts without a primitive.

## 4. Telemetry

Gameplay telemetry is ordinary `flx.event` with `type: "gm:<GameplayEventType id>"`. No new document kind.

```json
{"flx":1,"kind":"flx.event","id":"01K0...","t":"2026-03-01T10:00:03.250Z","factory":"shinobi-rx",
 "actor":{"kind":"service","id":"game-client"},"type":"gm:hit",
 "data":{"actor":"player","target":"guard","ability":"melee-strike","amount":3}}
```

`data` keys: `actor`, `target`, `ability` (strings), `amount` (number). With a game loaded (`validateEvent(ev,
{game})`) an `ability` that does not exist is `DANGLING_ABILITY`; a wrong type is `BAD_TELEMETRY`; an event type that
is not a `GameplayEventType` fails the role check. `flx.state.telemetry` counts events by type and by ability, so
`gm:hit` counts against `melee-strike` appear next to its coverage row. Telemetry events have no `station`, so they never
change station state, and they SHOULD be written by a separate writer (`game-client`) with their own file.

Volume: telemetry from play can be large. Writers SHOULD sample or aggregate (one `gm:hit` batch per second with
`data.count`) and MUST NOT put player-identifying data in events.

## 5. Coverage algorithm (`coverage(game, {registry})`, `flx game coverage`)

Input: a validated `flx.game`. Let `live(a)` mean `a.status != "cut"`.

1. `topLevel` = every ActionType concept with no `broader`. `branchOf(action)` is the top-level concept that
   `action` is a (transitive) `broader` descendant of.
2. For each branch: `abilities` (count), `ids`, `statuses` (count per status), `withoutTests` (live abilities with an
   empty `tests`).
3. Gap `OFFENSE_NO_COUNTER`: for each live ability in the offense branch, if none of its `counters` resolves to a live
   ability, report it. (Whether the counter is itself a defense ability is not enforced; the author declares it.)
4. Gap `ABILITY_NO_TESTS`: a live ability with status `implemented`, `tested` or `tuned` and no `tests`. (For
   `tested` and `tuned` the validator already rejects this; the gap catches `implemented`.)
5. Gap `EMPTY_BRANCH` (severity `info`): a branch with no abilities.
6. `unbranched`: abilities whose action is not under any branch (a vocab extension that did not use `broader`).
7. Totals: ability and entity counts, `byStatus`, `implementedPct` = share of live abilities with status in
   {implemented, tested, tuned}, `testedPct` = share in {tested, tuned}. `primitivesUsed` is the sorted set of
   `module#ref` from every ability's `implementedBy`.

Result:

```json
{"game":"pallet-runner","totals":{"abilities":10,"entities":8,"byStatus":{"tested":6,"designed":4},"implementedPct":60,"testedPct":60},
 "branches":[{"concept":"gm:action.offense","label":"Offense","abilities":5,"ids":["..."],"statuses":{"tested":1,"designed":4},"withoutTests":["..."]}],
 "unbranched":[],"gaps":[{"code":"OFFENSE_NO_COUNTER","ability":"shuriken-contact","message":"..."}],
 "primitivesUsed":["gf:hazard_kit#registry"]}
```

CLI: `flx game coverage <game.json> [--strict] [--json]`. Text output is one line per branch plus gaps. Exit 0 when the
document is valid (even with gaps); `--strict` exits 1 when any non-info gap exists; an invalid document exits 1 with
the validation issues; a missing file exits 3. With `--root <game repo>` it also checks that every `implementedBy.file` and test path exists
under that root and reports `missingFiles`; with `--strict` any missing file also exits 1.

## 6. Worked examples (in `examples/`)

| Game | File | Result |
|---|---|---|
| Pallet Runner | `examples/pallet-runner/game.json` | 10 abilities, 60% implemented, 60% tested. Drum contact has four live counters (jump, ladder climb, Kiko's stun charge, Benkai's auto-smash). Pallet jack, toxin spark, shuriken and powder keg are in the hazard catalogue but have no behaviour: four `OFFENSE_NO_COUNTER` gaps, which are true. The time-limit rule is `implemented` with no test. |
| Shinobi-Rx | `examples/shinobi-rx/game.json` | 13 abilities, 100% implemented, 77% tested. Movement, stealth and interaction are tested through the mission and locomotion tests. combat3d and boss3d are library modules with deterministic tests but are **not wired into the mission scene**; their abilities are `implemented`, and the boss zone attack has no player counter yet. |

Paths in these files are relative to the game repo and are checked against a sibling checkout when present.

## 7. Integration proposals for game-factory

These live in game-factory and are proposals here (see 09).

- **Capability `mechanics.catalog`**: returns the `gm` concepts, their primitives (`implementedBy`), and for each
  primitive module whether game-factory's schema for it exists. Read-only, risk `read`.
- **Capability `mechanics.check`**: input a path to `flx.game` (and optionally the game repo root); runs the
  validator and coverage, checks that `implementedBy.file` and `tests` paths exist, and returns `{ok, data:
  {validation, coverage, missingFiles}, error, next}`. Read-only.
- **Skill `track-game-mechanics`**: a skill that tells an agent how to keep `.flx/game.json` honest: when adding an
  ability, add it with status `designed`; when code lands, link `implementedBy` and move to `implemented`; when a test
  lands, add `tests` and move to `tested`; run `mechanics.check` before finishing; treat `OFFENSE_NO_COUNTER` as a
  design question to surface to the user.
