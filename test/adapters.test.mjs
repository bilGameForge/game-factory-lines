import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptTrackerData } from '../src/adapters/tracker.mjs';
import { adaptGamePipelineData } from '../src/adapters/game-pipeline.mjs';
import { adaptAudioBuildData, detectAudioBuild } from '../src/adapters/audio-build.mjs';
import { validateEvents, validateFactory } from '../src/validate.mjs';
import { project } from '../src/project.mjs';

const HOME = ['', 'home', 'alice'].join('/');
const HOME2 = ['', 'home', 'bob'].join('/');
const errs = (r) => r.issues.filter((i) => i.severity === 'error');
const jl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n');

function check(res) {
  const f = validateFactory(res.factory);
  assert.deepEqual(errs(f), [], JSON.stringify(f.issues.slice(0, 3)));
  const v = validateEvents(res.events, { factory: res.factory });
  assert.deepEqual(errs(v), [], JSON.stringify(v.issues.slice(0, 3)));
  return project({ factory: res.factory, events: res.events });
}

test('IT-TRK-01 tracker: states map, host is never copied, home paths scrubbed, ids deterministic', () => {
  const input = {
    plan: { project: 'demo', phases: [{ id: 'build' }], agents: [{ id: 'dev', phase: 'build', name: 'Dev', model: 'sonnet' }] },
    agents: {
      dev: jl([
        { t: '2026-03-01T10:00:00Z', agent: 'dev', host: 'secret-host', state: 'start', msg: `reading ${HOME}/proj/file.txt` },
        { t: '2026-03-01T10:00:05Z', agent: 'dev', host: 'secret-host', state: 'progress', pct: 50 },
        { t: '2026-03-01T10:00:09Z', agent: 'dev', host: 'secret-host', state: 'done', pct: 100 },
        { t: '2026-03-01T10:00:10Z', agent: 'dev', host: 'secret-host', state: 'note', msg: 'hi' },
      ]),
    },
  };
  const a = adaptTrackerData(input, { factory: 'demo' });
  const b = adaptTrackerData(input, { factory: 'demo' });
  assert.deepEqual(a.events, b.events, 'deterministic');
  const text = JSON.stringify(a);
  assert.ok(!text.includes('secret-host'), 'host not copied');
  assert.ok(!text.includes(HOME), 'home path scrubbed');
  const state = check(a);
  assert.equal(state.stations.find((s) => s.id === 'dev').state, 'succeeded');
});

test('IT-TRK-02 tracker: malformed lines and bad times are skipped with warnings', () => {
  const r = adaptTrackerData({ agents: { dev: 'not json\n' + jl([{ t: 'garbage', state: 'start' }, { t: '2026-03-01T10:00:00Z', state: 'start' }]) } }, { factory: 'demo' });
  assert.ok(r.warnings.length >= 2);
  assert.equal(r.events.length, 1);
});

test('IT-GP-01 game-pipeline: stage lifecycle, cost and run events', () => {
  const events = jl([
    { t: '2026-03-01T10:00:00Z', event: 'run_start', run_id: 'r1', mode: 'real', todo: ['sprite', 'music'] },
    { t: '2026-03-01T10:00:01Z', event: 'stage_start', stage: 'sprite', type: 'audio_bank' },
    { t: '2026-03-01T10:00:09Z', event: 'stage_done', stage: 'sprite', cost_usd: 0.25 },
    { t: '2026-03-01T10:00:10Z', event: 'stage_failed', stage: 'music', error: `boom at ${HOME2}/x` },
    { t: '2026-03-01T10:00:11Z', event: 'run_end', status: 'failed' },
  ]);
  const a = adaptGamePipelineData({ events }, { factory: 'gp-demo' });
  assert.deepEqual(a.events, adaptGamePipelineData({ events }, { factory: 'gp-demo' }).events);
  assert.ok(!JSON.stringify(a).includes(HOME2));
  const s = check(a);
  assert.equal(s.stations.find((x) => x.id === 'sprite').state, 'succeeded');
  assert.equal(s.stations.find((x) => x.id === 'music').state, 'failed');
  assert.ok(a.events.some((e) => e.type === 'flx:run.started'));
});

test('IT-AB-01 audio-build: plan, report and lock are detected and adapted', () => {
  const plan = { assets: [{ id: 'a1', action: 'build', reason: 'new' }, { id: 'a2', action: 'skip' }] };
  const report = { assets: [{ id: 'a1', status: 'built' }, { id: 'a2', status: 'failed' }], built: 1 };
  const lock = { schema: 1, assets: { a1: { sha256: 'abc', path: 'out/a1.ogg', bytes: 10 } } };
  assert.equal(detectAudioBuild(plan), 'plan');
  assert.equal(detectAudioBuild(report), 'report');
  assert.equal(detectAudioBuild(lock), 'lock');
  assert.equal(detectAudioBuild({ nope: 1 }), null);
  const p = adaptAudioBuildData(plan, { factory: 'ab-demo', at: '2026-03-01T10:00:00Z' });
  assert.equal(check(p).stations.find((s) => s.id === 'a1').state, 'queued');
  const r = adaptAudioBuildData(report, { factory: 'ab-demo', at: '2026-03-01T10:00:00Z' });
  const rs = check(r);
  assert.equal(rs.stations.find((s) => s.id === 'a1').state, 'succeeded');
  assert.equal(rs.stations.find((s) => s.id === 'a2').state, 'failed');
  const l = adaptAudioBuildData(lock, { factory: 'ab-demo', at: '2026-03-01T10:00:00Z' });
  assert.equal(check(l).stations.find((s) => s.id === 'a1').state, 'succeeded');
  assert.throws(() => adaptAudioBuildData({ nope: 1 }, {}), /not an audio-build/);
});

test('IT-GP-02 game-pipeline: with the ledger, cost comes from ledger rows only (no double counting)', () => {
  const events = jl([
    { t: '2026-03-01T10:00:00Z', event: 'run_start', run_id: 'r1', mode: 'real', todo: ['sprite'] },
    { t: '2026-03-01T10:00:01Z', event: 'stage_start', stage: 'sprite', type: 'audio_bank' },
    { t: '2026-03-01T10:00:09Z', event: 'stage_done', stage: 'sprite', cost_usd: 0.25 },
  ]);
  const ledger = jl([{ t: '2026-03-01T10:00:09Z', project: 'demo', stage: 'sprite', cost_usd: 0.25, status: 'ok', provider: 'p' }]);
  const plain = check(adaptGamePipelineData({ events }, { factory: 'gp-demo' }));
  assert.equal(plain.cost.usd, 0.25);
  const withLedger = check(adaptGamePipelineData({ events, ledger }, { factory: 'gp-demo', ledger: true }));
  assert.equal(withLedger.cost.usd, 0.25);
});
