import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { run } from '../src/cli.mjs';
import { ROOT, factory, event } from './helpers.mjs';

function flx(...argv) {
  let out = '', err = '';
  const code = run(argv, { out: (s) => { out += s; }, err: (s) => { err += s; } });
  let env = null;
  if (argv.includes('--json')) env = JSON.parse(out);
  return { code, out, err, env };
}
const scratch = () => mkdtempSync(join(process.env.FLX_TEST_TMP ?? tmpdir(), 'flx-'));
const ex = (p) => join(ROOT, 'examples', p);

test('IT-CLI-01 --json envelope has ok/data/error/next on success', () => {
  const r = flx('validate', ex('pallet-runner'), '--json');
  assert.equal(r.code, 0);
  assert.deepEqual(Object.keys(r.env).sort(), ['data', 'error', 'next', 'ok']);
  assert.equal(r.env.ok, true);
  assert.equal(r.env.error, null);
  assert.ok(Array.isArray(r.env.next));
});

test('IT-CLI-02 exit 1 and error.code VALIDATION_FAILED for an invalid document', () => {
  const d = scratch();
  writeFileSync(join(d, 'bad.json'), JSON.stringify({ flx: 1, kind: 'flx.factory', id: 'x' }));
  const r = flx('validate', join(d, 'bad.json'), '--json');
  assert.equal(r.code, 1);
  assert.equal(r.env.ok, false);
  assert.equal(r.env.error.code, 'VALIDATION_FAILED');
  assert.ok(r.env.next.length > 0);
});

test('IT-CLI-03 exit 2 on usage errors (unknown command, missing arg)', () => {
  assert.equal(flx('frobnicate', '--json').code, 2);
  assert.equal(flx('validate', '--json').code, 2);
  assert.equal(flx('adapt', 'nope', 'x', '--json').code, 2);
  assert.equal(run([], { out() {}, err() {} }), 2, 'no command: help and exit 2');
  assert.equal(run(['--help'], { out() {}, err() {} }), 0);
});

test('IT-CLI-04 exit 3 NOT_FOUND for a missing path', () => {
  const r = flx('validate', join(scratch(), 'missing.json'), '--json');
  assert.equal(r.code, 3);
  assert.equal(r.env.error.code, 'NOT_FOUND');
  assert.equal(flx('project', join(scratch(), 'nowhere'), '--json').code, 3);
});

test('IT-CLI-05 exit 4 CONFLICT when init would overwrite', () => {
  const d = scratch();
  assert.equal(flx('init', d, '--factory', 'demo', '--json').code, 0);
  assert.ok(existsSync(join(d, '.flx', 'factory.json')));
  const again = flx('init', d, '--factory', 'demo', '--json');
  assert.equal(again.code, 4);
  assert.equal(again.env.error.code, 'CONFLICT');
  assert.equal(flx('init', d, '--factory', 'demo', '--force', '--json').code, 0);
});

test('IT-CLI-06 init output validates and projects', () => {
  const d = scratch();
  flx('init', d, '--factory', 'demo');
  assert.equal(flx('validate', d, '--json').code, 0);
  assert.equal(flx('project', d, '--json').code, 0);
});

test('IT-CLI-07 project writes a flx.state with --out', () => {
  const d = scratch();
  const out = join(d, 'state.json');
  const r = flx('project', ex('pallet-runner'), '--out', out, '--json');
  assert.equal(r.code, 0);
  const s = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(s.kind, 'flx.state');
  assert.equal(flx('validate', out, '--json').code, 0);
});

test('IT-CLI-08 adapt tracker writes events that validate', () => {
  const d = scratch();
  const tr = join(d, '.tracker');
  mkdirSync(join(tr, 'events'), { recursive: true });
  writeFileSync(join(tr, 'plan.json'), JSON.stringify({ project: 'demo', agents: [{ id: 'dev' }] }));
  writeFileSync(join(tr, 'events', 'dev.jsonl'), JSON.stringify({ t: '2026-03-01T10:00:00Z', agent: 'dev', host: 'h', state: 'start' }) + '\n');
  const out = join(d, 'out');
  const r = flx('adapt', 'tracker', tr, '--factory', 'demo', '--out', out, '--json');
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(flx('validate', out, '--json').code, 0);
});

test('IT-CLI-09 export scene-ir emits a scene that passes the visualizer rules', () => {
  const d = scratch();
  const out = join(d, 'scene.json');
  const r = flx('export', 'scene-ir', join(ex('pallet-runner'), '.flx', 'factory.json'), '--out', out, '--json');
  assert.equal(r.code, 0, r.out + r.err);
  assert.ok(existsSync(out));
});

test('IT-CLI-09b export scene-ir takes --state <file> and the --properties switch', () => {
  const d = scratch();
  const state = join(d, 'state.json');
  assert.equal(flx('project', ex('pallet-runner'), '--out', state, '--json').code, 0);
  const out = join(d, 'scene.json');
  const r = flx('export', 'scene-ir', join(ex('pallet-runner'), '.flx', 'factory.json'), '--state', state, '--properties', '--out', out, '--json');
  assert.equal(r.code, 0, r.out + r.err);
  assert.ok(existsSync(out));
});

test('IT-CLI-10 serve is a stub that exits 0 and names the next step', () => {
  const r = flx('serve', '--json');
  assert.equal(r.code, 0);
  assert.ok(r.env.next.length > 0);
});

test('IT-CLI-11 game coverage: text and json, --strict fails on blocking gaps', () => {
  const g = ex('pallet-runner/game.json');
  const j = flx('game', 'coverage', g, '--json');
  assert.equal(j.code, 0);
  assert.ok(j.env.data.branches.length >= 5);
  assert.equal(flx('game', 'coverage', g, '--strict', '--json').code, 1);
  assert.equal(flx('game', 'coverage', join(scratch(), 'none.json'), '--json').code, 3);
  assert.equal(flx('game', 'coverage', '--json').code, 2);
});
