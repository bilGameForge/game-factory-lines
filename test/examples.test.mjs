import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readFlxDir } from '../src/io.mjs';
import { validateFactory, validateEvents, validateRecords, validateGame, validateState, validateDocument } from '../src/validate.mjs';
import { project } from '../src/project.mjs';
import { coverage, blockingGaps } from '../src/game.mjs';
import { toSceneIr, checkScene } from '../src/export/scene-ir.mjs';
import { bundledRegistry } from '../src/vocab.mjs';
import { ROOT, readJson } from './helpers.mjs';

const errs = (r) => r.issues.filter((i) => i.severity === 'error');
const dir = join(ROOT, 'examples/pallet-runner');

test('EX-PR-01 pallet-runner factory, events and records validate with no errors or warnings', () => {
  const d = readFlxDir(dir);
  const f = validateFactory(d.factory);
  assert.deepEqual(f.issues, []);
  const e = validateEvents(d.events, { factory: d.factory });
  assert.deepEqual(e.issues.filter((i) => i.severity !== 'info'), []);
  const r = validateRecords(d.records, { factory: d.factory });
  assert.deepEqual(errs(r), []);
  assert.equal(d.issues.length, 0);
});

test('EX-PR-02 pallet-runner covers art, audio, level, build lines and has multiple writers', () => {
  const d = readFlxDir(dir);
  assert.deepEqual(d.factory.lines.map((l) => l.id).sort(), ['art', 'audio', 'build', 'level', 'qa']);
  assert.ok(new Set(d.events.map((e) => e.writer)).size >= 4);
  assert.ok(d.records.length >= 2);
});

test('EX-PR-03 pallet-runner projects to a valid, anomaly-free flx.state', () => {
  const d = readFlxDir(dir);
  const s = project({ factory: d.factory, events: d.events, records: d.records });
  assert.deepEqual(validateState(s).issues, []);
  assert.deepEqual(s.anomalies, []);
  assert.ok(s.cost.usd > 0);
  assert.ok(s.stations.some((x) => x.state === 'succeeded'));
  assert.ok(s.stations.some((x) => x.state === 'running'));
  assert.ok(s.stations.some((x) => x.state === 'cached'));
});

test('EX-PR-04 scene IR export of the example satisfies the visualizer rules', () => {
  const d = readFlxDir(dir);
  const s = project({ factory: d.factory, events: d.events });
  const scene = toSceneIr(d.factory, { registry: bundledRegistry(), state: s });
  const issues = checkScene(scene);
  assert.deepEqual(issues, []);
  assert.ok(scene.graphs.some((g) => g.tier === 4));
  assert.ok(scene.graphs.some((g) => g.tier === 1));
});

for (const name of ['pallet-runner', 'shinobi-rx']) {
  test(`EX-GAME-${name} game.json validates clean`, () => {
    const g = readJson(`examples/${name}/game.json`);
    assert.deepEqual(validateGame(g).issues, []);
    assert.equal(validateDocument(g).ok, true);
  });
}

test('EX-GAME-cov-pallet-runner coverage reports the designed-only hazards as gaps', () => {
  const g = readJson('examples/pallet-runner/game.json');
  const cov = coverage(g);
  const nocounter = cov.gaps.filter((x) => x.code === 'OFFENSE_NO_COUNTER').map((x) => x.ability ?? x.id ?? x.message);
  assert.equal(nocounter.length, 4);
  const offense = cov.branches.find((b) => b.concept === 'gm:action.offense');
  assert.equal(offense.abilities, 5);
  assert.equal(offense.statuses.designed, 4);
  assert.equal(blockingGaps(cov).length, 4);
  assert.ok(cov.primitivesUsed.length > 0);
});

test('EX-GAME-cov-shinobi coverage: stealth and interaction tested, boss area attack lacks a counter', () => {
  const g = readJson('examples/shinobi-rx/game.json');
  const cov = coverage(g);
  const gap = cov.gaps.filter((x) => x.code === 'OFFENSE_NO_COUNTER');
  assert.equal(gap.length, 1);
  assert.match(JSON.stringify(gap[0]), /boss-zone-attack/);
  assert.equal(cov.gaps.filter((x) => x.code === 'ABILITY_NO_TESTS').length, 0);
});

// Honesty check against the real game repos, only when they sit next to this one (sibling checkout).
for (const [name, base] of [['shinobi-rx', '../Shinobi-Rx'], ['pallet-runner', '../Shinobi-Rx/pallet-runner']]) {
  const root = resolve(ROOT, base);
  test(`EX-GAME-files-${name} referenced files exist in the sibling repo`, { skip: !existsSync(root) }, () => {
    const g = readJson(`examples/${name}/game.json`);
    const files = new Set();
    const add = (p) => p && files.add(p);
    g.levels?.forEach((l) => add(l.file));
    g.entities.forEach((e) => add(e.file));
    for (const a of g.abilities) {
      a.implementedBy?.forEach((i) => add(i.file));
      a.tests?.forEach((t) => add(t.split('::')[0]));
    }
    for (const k of ['rules', 'objectives']) g[k]?.forEach((x) => { x.implementedBy?.forEach((i) => add(i.file)); x.tests?.forEach((t) => add(t.split('::')[0])); add(x.file); });
    const missing = [...files].filter((f) => !existsSync(join(root, f)) && !existsSync(join(root, '..', f)));
    assert.deepEqual(missing, []);
  });
}

test('EX-MUSIC-01 the album forge is a valid factory, and nothing is released before the owner has listened', () => {
  const factory = readJson('examples/album-forge/.flx/factory.json');
  assert.deepEqual(validateFactory(factory).issues, []);
  const gate = factory.stations.find((s) => s.type === 'mf:listen_owner');
  const publish = factory.stations.filter((s) => s.type === 'mf:release_album');
  assert.ok(publish.length > 0);
  for (const p of publish) {
    assert.ok(factory.edges.some((e) => e.type === 'flx:dependsOn' && e.from === `${gate.id}.done` && e.to === `${p.id}.start`));
  }
  assert.equal(gate.machine, undefined); // a person, so no machine is bound
  const by = Object.fromEntries(factory.stations.map((s) => [s.id, s.params?.persona]));
  assert.ok(Object.values(by).every(Boolean));
  assert.notEqual(by.blind_listen, by.takes); // the listener did not make what it hears
});
