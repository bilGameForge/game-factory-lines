import test from 'node:test';
import assert from 'node:assert/strict';
import { project } from '../src/project.mjs';
import { validateState } from '../src/validate.mjs';
import { factory, event, T0 } from './helpers.mjs';

const st = (state, id) => state.stations.find((s) => s.id === id);

const sample = () => [
  { writer: 'a', line: 1, doc: event({ ms: T0 + 1000, state: 'running', station: 'concept' }) },
  { writer: 'a', line: 2, doc: event({ ms: T0 + 2000, state: 'succeeded', station: 'concept', cost: { usd: 0.5, tokens: { in: 10, out: 5 } } }) },
  { writer: 'b', line: 1, doc: event({ ms: T0 + 1500, state: 'running', station: 'sprites', actor: { kind: 'agent', id: 'a2' } }) },
];

test('UT-PROJ-01 projection reflects the latest state per station and validates against flx.state', () => {
  const s = project({ factory: factory(), events: sample() });
  assert.equal(st(s, 'concept').state, 'succeeded');
  assert.equal(st(s, 'sprites').state, 'running');
  assert.equal(s.lines[0].state, 'running');
  assert.equal(s.cost.usd, 0.5);
  assert.deepEqual(s.anomalies, []);
  const v = validateState(s);
  assert.deepEqual(v.issues, []);
});

test('UT-PROJ-02 determinism: result does not depend on input order', () => {
  const a = project({ factory: factory(), events: sample() });
  const b = project({ factory: factory(), events: [...sample()].reverse() });
  assert.deepEqual(a, b);
});

test('UT-PROJ-03 duplicate events are idempotent; same id different body is an id_conflict anomaly', () => {
  const ev = sample();
  const once = project({ factory: factory(), events: ev });
  const twice = project({ factory: factory(), events: [...ev, ev[0], ev[1]] });
  assert.equal(twice.stations.find((s) => s.id === 'concept').state, 'succeeded');
  assert.equal(twice.cost.usd, once.cost.usd, 'cost is not double counted');
  const conflict = project({ factory: factory(), events: [...ev, { writer: 'a', line: 9, doc: { ...ev[0].doc, state: 'failed' } }] });
  assert.ok(conflict.anomalies.some((a) => a.type === 'id_conflict' || a.code === 'id_conflict'));
});

test('UT-PROJ-04 per-writer clock regression is clamped and flagged', () => {
  const ev = [
    { writer: 'a', line: 1, doc: event({ ms: T0 + 5000, state: 'running', station: 'concept' }) },
    { writer: 'a', line: 2, doc: event({ ms: T0 + 1000, state: 'succeeded', station: 'concept' }) },
  ];
  const s = project({ factory: factory(), events: ev });
  assert.ok(s.anomalies.some((a) => (a.type ?? a.code) === 'writer_clock_regression'));
  assert.ok(['running', 'succeeded'].includes(st(s, 'concept').state), 'ties at the clamped time break by event id (documented)');
});

test('UT-PROJ-05 unknown station and illegal transition become anomalies, not crashes', () => {
  const ev = [
    { writer: 'a', line: 1, doc: event({ ms: T0 + 1000, station: 'ghost' }) },
    { writer: 'a', line: 2, doc: event({ ms: T0 + 2000, state: 'succeeded', station: 'concept' }) },
    { writer: 'a', line: 3, doc: event({ ms: T0 + 3000, state: 'failed', station: 'concept' }) },
  ];
  const s = project({ factory: factory(), events: ev });
  const kinds = s.anomalies.map((a) => a.type ?? a.code);
  assert.ok(kinds.includes('unknown_station'));
  assert.ok(kinds.includes('illegal_transition'));
});

test('UT-PROJ-06 future events are flagged only when now is supplied', () => {
  const ev = [{ writer: 'a', line: 1, doc: event({ ms: T0 + 3_600_000 * 24, state: 'running', station: 'concept' }) }];
  const withNow = project({ factory: factory(), events: ev, now: T0 });
  assert.ok(withNow.anomalies.some((a) => (a.type ?? a.code) === 'future_event'));
  const noNow = project({ factory: factory(), events: ev });
  assert.ok(!noNow.anomalies.some((a) => (a.type ?? a.code) === 'future_event'));
});

test('UT-PROJ-07 a failed station fails its line; planned stations stay planned', () => {
  const ev = [{ writer: 'a', line: 1, doc: event({ ms: T0 + 1000, state: 'failed', station: 'concept' }) }];
  const s = project({ factory: factory(), events: ev });
  assert.equal(s.lines[0].state, 'failed');
  assert.equal(st(s, 'sprites').state, 'planned');
});

test('UT-PROJ-08 gameplay telemetry (gm: events) is counted by type and ability and validates', () => {
  const mk = (ms, type, ability) => ({ writer: 'game', line: ms, doc: event({ ms: T0 + ms, type, state: undefined, station: undefined, line: undefined, data: { ability, actor: 'hero' } }) });
  const evs = [mk(1000, 'gm:hit', 'slash'), mk(2000, 'gm:hit', 'slash'), mk(3000, 'gm:blocked', 'guard')];
  for (const e of evs) { delete e.doc.state; delete e.doc.station; delete e.doc.line; }
  const s = project({ factory: factory(), events: evs });
  assert.deepEqual(s.telemetry, { events: 3, byType: { 'gm:blocked': 1, 'gm:hit': 2 }, byAbility: { guard: 1, slash: 2 } });
  assert.deepEqual(validateState(s).issues, []);
  assert.equal(project({ factory: factory(), events: sample() }).telemetry, undefined);
});
