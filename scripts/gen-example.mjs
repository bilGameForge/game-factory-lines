// Regenerates examples/pallet-runner/.flx/{events,records}/*.jsonl with deterministic ids.
// Run: node scripts/gen-example.mjs   (output is committed; tests validate it)
import { writeFileSync, mkdirSync } from 'node:fs';
import { deterministicUlid, isoZ } from '../src/ulid.mjs';

const OUT = new URL('../examples/pallet-runner/.flx/', import.meta.url);
const F = 'pallet-runner';
const base = Date.parse('2026-12-18T14:00:00.000Z');
const min = (m, s = 0) => base + m * 60_000 + s * 1000;

const writers = {};
const records = {};
let n = 0;
const A = {
  art: { kind: 'agent', id: 'art-agent', model: 'sonnet' },
  audio: { kind: 'agent', id: 'audio-agent', model: 'haiku' },
  ci: { kind: 'ci', id: 'ci-linux' },
  human: { kind: 'human', id: 'bill' },
  gw: { kind: 'service', id: 'gateway' },
};
function ev(writer, ms, actor, type, f = {}) {
  const e = { flx: 1, kind: 'flx.event', id: deterministicUlid(ms, `${writer}:${n++}`), t: isoZ(ms), factory: F, ...f, actor, type };
  (writers[writer] ||= []).push(e);
}
const st = (writer, ms, actor, station, line, state, extra = {}) => ev(writer, ms, actor, 'flx:station.state', { run: 'run-001', line, station, state, ...extra });

// run 1 started by the gateway
ev('gateway', min(0), A.gw, 'flx:run.started', { run: 'run-001', msg: 'first full pass', data: { trigger: 'manual' } });
for (const [s, l] of [['runner_sprites', 'art'], ['drum_sprites', 'art'], ['warehouse_bg', 'art'], ['sfx_bank', 'audio'], ['music_loop', 'audio'], ['stage_layout', 'level'], ['hazard_catalog', 'level'], ['stage_validate', 'level']]) st('gateway', min(0, 1), A.gw, s, l, 'queued');

// art line (agent-art)
st('agent-art', min(2), A.art, 'runner_sprites', 'art', 'running', { pct: 0 });
ev('agent-art', min(6), A.art, 'flx:station.progress', { run: 'run-001', line: 'art', station: 'runner_sprites', pct: 60, msg: 'three runner builds drawn' });
st('agent-art', min(9), A.art, 'runner_sprites', 'art', 'succeeded', { pct: 100, cost: { usd: 0.42, tokens: { in: 41000, out: 9000, cacheRead: 120000 } } });
ev('agent-art', min(9, 1), A.art, 'flx:artifact.produced', { run: 'run-001', line: 'art', station: 'runner_sprites', data: { artifact: 'runner_sheet', path: 'src/ui/runner-sprites.js' } });
st('agent-art', min(10), A.art, 'drum_sprites', 'art', 'running', { pct: 0 });
st('agent-art', min(13), A.art, 'drum_sprites', 'art', 'succeeded', { pct: 100, cost: { usd: 0.18 } });
st('agent-art', min(14), A.art, 'warehouse_bg', 'art', 'running', { pct: 0 });
st('agent-art', min(19), A.art, 'warehouse_bg', 'art', 'failed', { msg: 'parallax layers exceed 960px budget', cost: { usd: 0.3 } });
ev('agent-art', min(20), A.art, 'flx:note', { run: 'run-001', line: 'art', station: 'warehouse_bg', msg: 'retrying with a tile-based background' });
st('agent-art', min(22), A.art, 'warehouse_bg', 'art', 'queued');
st('agent-art', min(23), A.art, 'warehouse_bg', 'art', 'running', { pct: 0 });
st('agent-art', min(30), A.art, 'warehouse_bg', 'art', 'succeeded', { pct: 100, cost: { usd: 0.21 } });

// audio line (agent-audio), one asset cached
st('agent-audio', min(3), A.audio, 'sfx_bank', 'audio', 'running', { pct: 0 });
st('agent-audio', min(5), A.audio, 'sfx_bank', 'audio', 'succeeded', { pct: 100, cost: { usd: 0.84, credits: 0 }, data: { assets: 11 } });
st('agent-audio', min(6), A.audio, 'music_loop', 'audio', 'blocked', { msg: 'missing credential for music provider' });
ev('human', min(12), A.human, 'flx:note', { run: 'run-001', line: 'audio', station: 'music_loop', msg: 'credential added to the local keystore' });
st('human', min(12, 30), A.human, 'music_loop', 'audio', 'queued');
st('agent-audio', min(13), A.audio, 'music_loop', 'audio', 'running', { pct: 0 });
ev('agent-audio', min(16), A.audio, 'flx:station.progress', { run: 'run-001', line: 'audio', station: 'music_loop', pct: 70 });

// level line (human + ci)
st('human', min(4), A.human, 'stage_layout', 'level', 'running', { pct: 0 });
st('human', min(15), A.human, 'stage_layout', 'level', 'succeeded', { pct: 100 });
st('ci', min(16), A.ci, 'hazard_catalog', 'level', 'running', { pct: 0 });
st('ci', min(16, 20), A.ci, 'hazard_catalog', 'level', 'succeeded', { pct: 100 });
st('ci', min(17), A.ci, 'stage_validate', 'level', 'running', { pct: 0 });
st('ci', min(17, 10), A.ci, 'stage_validate', 'level', 'succeeded', { pct: 100 });
ev('ci', min(17, 11), A.ci, 'flx:check.reported', { run: 'run-001', line: 'level', station: 'stage_validate', data: { name: 'unit-hazards', status: 'pass', detail: '14 tests' } });
ev('ci', min(31), A.ci, 'flx:check.reported', { run: 'run-001', line: 'qa', station: 'unit_tests', data: { name: 'unit-core', status: 'pass', detail: '212 tests' } });
st('ci', min(31), A.ci, 'unit_tests', 'qa', 'running', { pct: 0 });
st('ci', min(32), A.ci, 'unit_tests', 'qa', 'succeeded', { pct: 100 });
// build: second pass cached
st('ci', min(33), A.ci, 'web_bundle', 'build', 'cached', { msg: 'inputs unchanged' });
ev('gateway', min(34), A.gw, 'flx:cost.incurred', { run: 'run-001', cost: { usd: 0.05 }, data: { what: 'gateway overhead' } });

// second writer clock is a bit behind: an event with an earlier timestamp arrives later in its own file
st('agent-art', min(29, 55), A.art, 'warehouse_bg', 'art', 'succeeded', { pct: 100, msg: 'asset export verified' });

for (const [w, list] of Object.entries(writers)) list.sort((a, b) => (a.t < b.t ? -1 : 1));

// ---- records (register)
const rec = (writer, ms, author, type, f) => {
  const r = { flx: 1, kind: 'flx.record', id: deterministicUlid(ms, `rec:${n++}`), t: isoZ(ms), type, author, factory: F, ...f };
  (records[writer] ||= []).push(r);
  return r;
};
const FOREMAN = { kind: 'agent', id: 'foreman-agent', persona: 'foreman', model: 'sonnet' };
const DESIGNER = { kind: 'agent', id: 'designer-agent', persona: 'designer' };
const p1 = rec('foreman', min(40), FOREMAN, 'fm:Pitfall', { title: 'Background art blew the pixel budget on the first try', body: 'The parallax background was generated at full width and failed the 960px canvas budget. Retry with tiles cost another $0.21.', scope: { line: 'art', station: 'warehouse_bg' }, tags: ['fm:pitfall.cost', 'fm:pitfall.quality'], severity: 'low', status: 'accepted', evidence: [`file:out/previews/warehouse.png`] });
rec('foreman', min(41), FOREMAN, 'fm:Improvement', { title: 'Check canvas budget before generating backgrounds', body: 'Add a validate station ahead of warehouse_bg that rejects specs wider than the canvas.', scope: { line: 'art' }, tags: ['fm:area.automation'], status: 'proposed', links: [{ rel: 'fixes', ref: `record:${p1.id}` }] });
rec('foreman', min(42), FOREMAN, 'fm:Learning', { title: 'Credentials block audio lines silently', body: 'music_loop sat blocked until a human noticed. Surface blocked stations in the visualizer and page the owner.', scope: { line: 'audio', station: 'music_loop' }, tags: ['fm:pitfall.credentials', 'fm:area.observability'], status: 'accepted', links: [{ rel: 'evidence', ref: 'station:music_loop' }] });
rec('designer', min(50), DESIGNER, 'fm:Decision', { title: 'Three runners with different builds', body: 'Neo is fast, Kiko has a stun charge, Benkai auto-smashes small drums. Balance by botplay before adding more.', scope: { line: 'level' }, tags: ['gm:action.defense.stun_charge'], status: 'verified', evidence: ['file:test/sim/game.test.mjs'] });

mkdirSync(new URL('events/', OUT), { recursive: true });
mkdirSync(new URL('records/', OUT), { recursive: true });
for (const [w, list] of Object.entries(writers)) writeFileSync(new URL(`events/${w}.jsonl`, OUT), list.map((e) => JSON.stringify(e)).join('\n') + '\n');
for (const [w, list] of Object.entries(records)) writeFileSync(new URL(`records/${w}.jsonl`, OUT), list.map((e) => JSON.stringify(e)).join('\n') + '\n');
console.log(`events: ${Object.values(writers).flat().length}, records: ${Object.values(records).flat().length}`);
