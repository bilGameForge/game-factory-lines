import test from 'node:test';
import assert from 'node:assert/strict';
import { ulid, isUlid, encodeTime, decodeTime, deterministicUlid, isoZ, parseT, T_RE } from '../src/ulid.mjs';
import { validateSchema } from '../src/schema.mjs';
import { compare, satisfies } from '../src/semver.mjs';
import { checkTransition, rollup, TRANSITIONS, STATES } from '../src/states.mjs';

test('UT-ULID-01 ulid is monotonic, 26 chars, and decodes to its time', () => {
  const a = ulid(1_700_000_000_000), b = ulid(1_700_000_000_000);
  assert.ok(isUlid(a) && isUlid(b));
  assert.ok(a < b, 'same millisecond stays strictly increasing');
  assert.equal(decodeTime(a), 1_700_000_000_000);
  assert.equal(encodeTime(1234).length, 10);
});

test('UT-ULID-02 deterministic ulid is stable per seed and differs across seeds', () => {
  assert.equal(deterministicUlid(1000, 'x'), deterministicUlid(1000, 'x'));
  assert.notEqual(deterministicUlid(1000, 'x'), deterministicUlid(1000, 'y'));
  assert.equal(decodeTime(deterministicUlid(5000, 'x')), 5000);
});

test('UT-TIME-01 timestamps are ISO-8601 UTC with 3 fractional digits', () => {
  assert.match(isoZ(0), T_RE);
  assert.equal(parseT('2026-03-01T10:00:00.000Z'), Date.parse('2026-03-01T10:00:00.000Z'));
});

test('UT-SCHEMA-01 schema subset: required, type, enum, pattern, $ref, oneOf, uniqueItems', () => {
  const s = {
    type: 'object', required: ['a'], additionalProperties: false,
    properties: { a: { $ref: '#/$defs/id' }, b: { enum: [1, 2] }, c: { type: 'array', uniqueItems: true, items: { type: 'string' } }, d: { oneOf: [{ type: 'string' }, { type: 'integer' }] } },
    $defs: { id: { type: 'string', pattern: '^[a-z]+$' } },
  };
  assert.deepEqual(validateSchema(s, { a: 'ok', b: 1, c: ['x'], d: 3 }), []);
  assert.ok(validateSchema(s, {}).length);
  assert.ok(validateSchema(s, { a: 'BAD' }).length);
  assert.ok(validateSchema(s, { a: 'ok', b: 3 }).length);
  assert.ok(validateSchema(s, { a: 'ok', c: ['x', 'x'] }).length);
  assert.ok(validateSchema(s, { a: 'ok', d: 1.5 }).length);
  assert.ok(validateSchema(s, { a: 'ok', z: 1 }).length);
});

test('UT-SEMVER-01 compare and satisfies', () => {
  assert.equal(compare('1.2.3', '1.10.0') < 0, true);
  assert.ok(satisfies('1.2.3', '*'));
  assert.ok(satisfies('1.2.3', '^1.0.0'));
  assert.ok(!satisfies('2.0.0', '^1.0.0'));
  assert.ok(satisfies('1.2.9', '~1.2.0'));
  assert.ok(!satisfies('1.3.0', '~1.2.0'));
  assert.ok(satisfies('1.2.3', '>=1.0.0'));
  assert.ok(satisfies('1.2.3', '1.2.3'));
});

test('UT-STATE-01 transition table: allowed, forbidden, same-state, from none', () => {
  assert.equal(STATES.length, 9);
  assert.ok(checkTransition(undefined, 'running'));
  assert.ok(checkTransition('running', 'running'));
  assert.ok(checkTransition('planned', 'queued'));
  assert.ok(!checkTransition('succeeded', 'failed'));
  assert.ok(!checkTransition('planned', 'failed'));
  for (const from of Object.keys(TRANSITIONS)) for (const to of TRANSITIONS[from]) assert.ok(STATES.includes(to));
});

test('UT-STATE-02 line rollup precedence', () => {
  assert.equal(rollup(['succeeded', 'failed', 'running']), 'failed');
  assert.equal(rollup(['succeeded', 'running']), 'running');
  assert.equal(rollup(['succeeded', 'blocked']), 'blocked');
  assert.equal(rollup(['succeeded', 'cached', 'skipped']), 'succeeded');
  assert.equal(rollup(['planned', 'planned']), 'planned');
  assert.equal(rollup(['succeeded', 'planned']), 'running');
  assert.equal(rollup(['queued', 'planned']), 'queued');
});
