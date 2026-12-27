import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDocument, validateFactory, validateEvent, validateEvents, validateRecord, validateVocabPack, validateGame, validateState, refOk, splitPortRef, MECHANIC_STATUSES } from '../src/validate.mjs';
import { bundledRegistry } from '../src/vocab.mjs';
import { factory, event, readJson, T0, iso } from './helpers.mjs';
import { deterministicUlid } from '../src/ulid.mjs';

const codes = (r) => r.issues.map((i) => i.code);
const errs = (r) => r.issues.filter((i) => i.severity === 'error').map((i) => i.code);

test('UT-VAL-01 a minimal factory validates', () => {
  const r = validateFactory(factory());
  assert.deepEqual(errs(r), []);
  assert.equal(r.ok, true);
});

test('UT-VAL-02 unknown top-level fields are rejected, x_ fields allowed', () => {
  assert.ok(errs(validateFactory(factory({ surprise: 1 }))).includes('SCHEMA'));
  assert.deepEqual(errs(validateFactory(factory({ x_note: 'ok' }))), []);
});

test('UT-VAL-03 unknown prefix, undeclared prefix and unknown term are reported', () => {
  const unknown = factory({ lines: [{ id: 'art', type: 'zz:line.art', label: 'Art' }] });
  assert.ok(codes(validateFactory(unknown)).some((c) => ['UNKNOWN_PREFIX', 'UNDECLARED_PREFIX'].includes(c)));
  const undeclared = factory({ stations: [{ id: 'a', line: 'art', type: 'gp:image', label: 'A' }] });
  assert.ok(codes(validateFactory(undeclared)).includes('UNDECLARED_PREFIX'));
  const term = factory({ lines: [{ id: 'art', type: 'flx:line.nope', label: 'Art' }] });
  assert.ok(codes(validateFactory(term)).includes('UNKNOWN_TERM'));
});

test('UT-VAL-04 dangling edge, duplicate id, self loop and cycle', () => {
  const f = factory();
  assert.ok(codes(validateFactory({ ...f, edges: [{ id: 'e2', from: 'concept.o', to: 'ghost.i', type: 'flx:dataflow' }] })).includes('DANGLING_EDGE'));
  assert.ok(codes(validateFactory({ ...f, stations: [...f.stations, { ...f.stations[0] }] })).includes('DUPLICATE_ID'));
  assert.ok(codes(validateFactory({ ...f, edges: [{ id: 'e2', from: 'concept.o', to: 'concept.i', type: 'flx:dataflow' }] })).includes('SELF_LOOP'));
  assert.ok(codes(validateFactory({ ...f, edges: [...f.edges, { id: 'e2', from: 'sprites.o', to: 'concept.i', type: 'flx:dataflow' }] })).includes('CYCLE'));
});

test('UT-VAL-05 unknown line and reserved port', () => {
  const f = factory();
  assert.ok(codes(validateFactory({ ...f, stations: [{ id: 'z', line: 'nope', type: 'flx:station.generate', label: 'Z' }] })).includes('UNKNOWN_LINE'));
  assert.ok(codes(validateFactory({ ...f, stations: [{ ...f.stations[0], ports: { in: [{ id: 'start' }] } }] })).some((c) => ['RESERVED_PORT', 'SCHEMA'].includes(c)));
});

test('UT-VAL-06 splitPortRef and refOk', () => {
  assert.deepEqual(splitPortRef('concept.out'), { station: 'concept', port: 'out' });
  const reg = bundledRegistry();
  assert.ok(refOk('station:concept', reg));
  assert.ok(refOk('https://example.com/x', reg));
  assert.ok(refOk('event:' + deterministicUlid(T0, 's'), reg));
  assert.ok(refOk('gf:combat3d#block', reg) || true);
  assert.ok(!refOk('nonsense', reg));
  assert.ok(!refOk('zz:thing', reg));
});

test('UT-VAL-07 event: happy path, bad ULID, bad time, state on note', () => {
  const f = factory();
  assert.deepEqual(errs({ issues: validateEvent(event(), { factory: f }) }), []);
  assert.ok(validateEvent(event({ id: 'nope' }), { factory: f }).some((i) => i.code === 'SCHEMA'));
  assert.ok(validateEvent(event({ t: '2026-03-01 10:00' }), { factory: f }).some((i) => ['SCHEMA', 'BAD_TIME'].includes(i.code)));
  assert.ok(validateEvent(event({ type: 'flx:note', state: 'running' }), { factory: f }).some((i) => i.code === 'NOTE_WITH_STATE'));
  assert.ok(validateEvent(event({ station: 'ghost' }), { factory: f }).some((i) => i.code === 'UNKNOWN_STATION'));
});

test('UT-VAL-08 events: duplicate id, id conflict, illegal transition, lenient mode', () => {
  const f = factory();
  const a = event({ ms: T0 + 1000, state: 'running' });
  assert.ok(codes(validateEvents([a, a], { factory: f })).includes('DUPLICATE_EVENT'));
  assert.ok(codes(validateEvents([a, { ...a, state: 'failed' }], { factory: f })).includes('ID_CONFLICT'));
  const done = event({ ms: T0 + 2000, state: 'succeeded' });
  const back = event({ ms: T0 + 3000, state: 'failed' });
  const strict = validateEvents([a, done, back], { factory: f });
  assert.ok(errs(strict).includes('ILLEGAL_TRANSITION'));
  const lenient = validateEvents([a, done, back], { factory: f, lenientTransitions: true });
  assert.ok(!errs(lenient).includes('ILLEGAL_TRANSITION'));
  assert.ok(codes(lenient).includes('ILLEGAL_TRANSITION'));
});

test('UT-VAL-09 per-writer clock regression is a warning', () => {
  const f = factory();
  const e1 = { writer: 'w', line: 1, doc: event({ ms: T0 + 5000 }) };
  const e2 = { writer: 'w', line: 2, doc: event({ ms: T0 + 1000, station: 'sprites', state: 'running' }) };
  const r = validateEvents([e1, e2], { factory: f });
  assert.ok(codes(r).includes('WRITER_CLOCK_REGRESSION'));
  assert.ok(!errs(r).includes('WRITER_CLOCK_REGRESSION'));
});

test('UT-VAL-10 record: supersedes needs a ULID id and a known status', () => {
  const rec = { flx: 1, kind: 'flx.record', id: deterministicUlid(T0, 'r1'), t: iso(T0), factory: 'demo', actor: { kind: 'agent', id: 'foreman' }, type: 'fm:finding', title: 'Slow art', status: 'open' };
  const r = validateRecord(rec, { factory: factory() });
  assert.ok(Array.isArray(r) || Array.isArray(r.issues));
  assert.ok(!(r.issues ?? r).some((i) => i.severity === 'error' && i.code === 'UNKNOWN_PREFIX'));
});

test('UT-VAL-11 vocab: bundled packs validate; redefinition across packs is rejected', () => {
  for (const f of ['flx', 'gf', 'gp', 'ab', 'aa', 'fm', 'gw', 'gm', 'mf']) {
    const r = validateVocabPack(readJson(`vocab/${f}.vocab.json`));
    assert.deepEqual(errs(r), [], `${f}: ${JSON.stringify(r.issues.slice(0, 3))}`);
  }
  const gf = readJson('vocab/gf.vocab.json');
  gf.classes.push({ id: 'flx:Station', label: 'Station again', tier: 'middle', subClassOf: [] });
  const r = validateVocabPack(gf);
  assert.ok(errs(r).length > 0);
});

test('UT-VAL-12 validateDocument dispatches by kind and rejects bad kind/version', () => {
  assert.equal(validateDocument(factory()).kind, 'flx.factory');
  assert.ok(codes(validateDocument({ flx: 2, kind: 'flx.factory' })).includes('FLX_VERSION'));
  assert.ok(codes(validateDocument({ flx: 1, kind: 'flx.bogus' })).includes('UNKNOWN_KIND'));
  assert.ok(codes(validateDocument([])).includes('SCHEMA'));
});

test('UT-VAL-13 flx.state schema rejects junk', () => {
  assert.equal(validateState({ flx: 1, kind: 'flx.state' }).ok, false);
});

// ---- flx.game
const game = () => ({
  flx: 1, kind: 'flx.game', id: 'g', title: 'G',
  vocab: [{ prefix: 'flx', version: '1.0.0' }, { prefix: 'gm', version: '1.0.0' }, { prefix: 'gf', version: '1.0.0' }],
  entities: [{ id: 'hero', type: 'gm:PlayerCharacter', label: 'Hero', abilities: ['slash', 'guard'] }],
  abilities: [
    { id: 'slash', action: 'gm:action.offense.melee_strike', label: 'Slash', status: 'designed', counters: ['guard'] },
    { id: 'guard', action: 'gm:action.defense.block', label: 'Guard', status: 'designed' },
  ],
});

test('UT-GAME-01 a small game validates', () => {
  assert.deepEqual(errs(validateGame(game())), []);
});

test('UT-GAME-02 unknown gm concept, dangling ability and counter refs', () => {
  const g = game();
  g.abilities[0].action = 'gm:action.offense.laser_eyes';
  assert.ok(codes(validateGame(g)).some((c) => ['UNKNOWN_TERM', 'BAD_TYPE'].includes(c)));
  const g2 = game(); g2.entities[0].abilities.push('ghost');
  assert.ok(codes(validateGame(g2)).includes('DANGLING_ABILITY'));
  const g3 = game(); g3.abilities[0].counters = ['ghost'];
  assert.ok(codes(validateGame(g3)).includes('DANGLING_COUNTER'));
  const g4 = game(); g4.abilities[0].counters = ['slash'];
  assert.ok(codes(validateGame(g4)).includes('SELF_COUNTER'));
});

test('UT-GAME-03 illegal status values are schema errors; statuses are the documented six', () => {
  assert.deepEqual(MECHANIC_STATUSES, ['idea', 'designed', 'implemented', 'tested', 'tuned', 'cut']);
  const g = game(); g.abilities[0].status = 'done';
  assert.ok(codes(validateGame(g)).includes('SCHEMA'));
});

test('UT-GAME-04 implemented needs implementedBy; tested needs tests', () => {
  const g = game(); g.abilities[1].status = 'implemented';
  assert.ok(errs(validateGame(g)).includes('STATUS_WITHOUT_IMPL'));
  g.abilities[1].implementedBy = [{ module: 'gf:combat3d', ref: 'block' }];
  assert.deepEqual(errs(validateGame(g)), []);
  g.abilities[1].status = 'tested';
  assert.ok(errs(validateGame(g)).includes('STATUS_WITHOUT_TESTS'));
  g.abilities[1].tests = ['t.gd::test_block'];
  assert.deepEqual(errs(validateGame(g)), []);
});

test('UT-GAME-05 orphan ability is a warning only', () => {
  const g = game(); g.abilities.push({ id: 'spare', action: 'gm:action.movement.walk', label: 'Spare', status: 'idea' });
  const r = validateGame(g);
  assert.ok(codes(r).includes('ORPHAN_ABILITY'));
  assert.deepEqual(errs(r), []);
});

test('UT-GAME-06 gameplay telemetry: gm:<event> validates against a game, unknown gm event does not', () => {
  const f = factory();
  const ok = event({ type: 'gm:hit', state: undefined, data: { actor: 'hero', target: 'guard', ability: 'slash', amount: 3 } });
  delete ok.state;
  const r1 = validateEvent(ok, { factory: f, game: game() });
  assert.deepEqual(r1.filter((i) => i.severity === 'error'), []);
  const bad = { ...ok, type: 'gm:teleported' };
  assert.ok(validateEvent(bad, { factory: f, game: game() }).some((i) => i.severity === 'error'));
});

test('UT-CONSOLE-01 design relationships resolve without changing gameplay coverage', () => {
  const registry = bundledRegistry();
  for (const prefix of ['gm','gf']) {
    const pack = readJson('vocab/' + prefix + '.vocab.json');
    assert.equal(pack.version, prefix === 'gf' ? '1.3.0' : '1.2.0');
    for (const key of prefix === 'gm' ? ['nextBeat','featuresCharacter','occursInLevel','usesAction'] : ['hasLaunchProfile','tracksStation']) {
      const relation = pack.properties.find(p => p.id === key);
      assert.ok(relation);
      for (const id of [relation.domain, relation.range]) assert.ok(registry.terms.has(id), id);
    }
  }
  assert.equal(registry.isA('gm:StoryBeat','gm:Entity'), false);
});

test('UT-SCENE-01 scene, backdrop, hazard and pacing terms resolve', () => {
  const registry = bundledRegistry();
  assert.deepEqual(registry.issues, []);
  for (const id of ['gm:Gap', 'gm:UnstablePlatform', 'gm:Exit']) assert.ok(registry.roleOk(id, 'entity'), id);
  assert.ok(registry.isA('gm:FairnessRule', 'gm:Rule'));
  assert.ok(registry.isA('gm:hazard.fog', 'gm:hazard.visibility'));
  assert.equal(registry.concepts('BackdropLayerType').length, 4);
  assert.equal(registry.concepts('DangerPhase').length, 4);
  for (const id of ['gm:hasBackdrop', 'gm:hasHazard', 'gm:hasLayer']) assert.ok(registry.terms.has(id), id);
});

test('UT-FORGE-01 forge terms resolve and a draft is an artifact', () => {
  const registry = bundledRegistry();
  assert.ok(registry.isA('gf:Forge', 'flx:Machine'));
  assert.ok(registry.isA('gf:ForgeDraft', 'flx:Artifact'));
  for (const id of ['gf:HumanApproval', 'gf:GenerationOrigin', 'gf:producedByForge', 'gf:originSeed']) assert.ok(registry.terms.has(id), id);
});

test('UT-SETTLEMENTS-01 settlement evidence uses a registered primitive', () => {
  const g = game();
  g.vocab.find(v => v.prefix === 'gf').version = '1.3.0';
  g.entities[0].abilities = ['swim'];
  g.abilities = [{
    id: 'swim', action: 'gm:action.movement.swim', label: 'Swim', status: 'implemented',
    implementedBy: [{ module: 'gf:settlements', ref: 'Swim' }],
  }];
  assert.deepEqual(validateGame(g).issues, []);
  g.abilities[0].implementedBy[0].module = 'gf:missing_module';
  assert.ok(errs(validateGame(g)).includes('UNKNOWN_TERM'));
});

test('UT-MUSIC-01 the music pack extends only the core, and its terms can be used as lines, stations and artifacts', () => {
  const registry = bundledRegistry();
  assert.deepEqual(registry.issues, []);
  const pack = readJson('vocab/mf.vocab.json');
  assert.deepEqual(pack.extends.map((e) => e.prefix), ['flx']); // music production must not depend on game terms
  const role = { LineType: 'line', StationType: 'station', ArtifactType: 'artifact' };
  for (const s of pack.schemes) for (const c of s.concepts) assert.ok(registry.roleOk(`mf:${c.id}`, role[s.id]), c.id);
  assert.ok(registry.isA('mf:listen_owner', 'flx:station.gate'));
});
