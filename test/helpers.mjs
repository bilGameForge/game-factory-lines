import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ulid, deterministicUlid } from '../src/ulid.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

export const T0 = Date.parse('2026-03-01T10:00:00.000Z');
export const iso = (ms) => new Date(ms).toISOString();

export const factory = (extra = {}) => ({
  flx: 1, kind: 'flx.factory', id: 'demo', title: 'Demo',
  vocab: [{ prefix: 'flx', version: '1.0.0' }, { prefix: 'gf', version: '1.0.0' }],
  lines: [{ id: 'art', type: 'flx:line.art', label: 'Art' }],
  stations: [
    { id: 'concept', line: 'art', type: 'flx:station.generate', label: 'Concept', ports: { in: [{ id: 'i' }], out: [{ id: 'o' }] } },
    { id: 'sprites', line: 'art', type: 'flx:station.generate', label: 'Sprites', ports: { in: [{ id: 'i' }], out: [{ id: 'o' }] } },
  ],
  edges: [{ id: 'e1', from: 'concept.o', to: 'sprites.i', type: 'flx:dataflow' }],
  ...extra,
});

let n = 0;
export const event = (over = {}) => {
  const ms = over.ms ?? T0 + 1000 * ++n;
  const { ms: _ms, ...rest } = over;
  return {
    flx: 1, kind: 'flx.event', id: deterministicUlid(ms, `t${n}`), t: iso(ms), factory: 'demo',
    actor: { kind: 'agent', id: 'a1' }, type: 'flx:station.state', station: 'concept', line: 'art', state: 'running',
    ...rest,
  };
};
export { ulid };
