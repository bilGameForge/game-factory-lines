// audio-build-subsys output -> FLX. See SPEC/05-adapters.md "audio-build".
//   plan JSON   (`audio-build plan --json`, assets[].action build|skip|blocked)   -> station.state queued|cached|blocked
//   report JSON (`audio-build build --json`, assets[].status built|skipped|failed) -> station.state succeeded|cached|failed
//   audio.lock.json (schema 1, assets{id:{files,hash,provenance}})                 -> station.state succeeded + cost + artifact.produced
// Bare payloads carry no timestamps; pass opts.at (ISO) or the CLI uses the file mtime. Absolute paths are reduced to basenames.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { basename, isAbsolute } from 'node:path';
import { slug, scrub, toMs, strictClock, makeEvent, sortEvents } from './common.mjs';

const ACTOR = { kind: 'service', id: 'audio-build' };
const PLAN_MAP = { build: 'queued', skip: 'cached', blocked: 'blocked' };
const REPORT_MAP = { built: 'succeeded', skipped: 'cached', failed: 'failed' };
const KIND_ARTIFACT = { song: 'flx:artifact.audio.music', music: 'flx:artifact.audio.music', stinger: 'flx:artifact.audio.music', sfx: 'flx:artifact.audio.sfx', ambience: 'flx:artifact.audio.sfx', speech: 'flx:artifact.audio.speech' };

const safePath = (p) => (typeof p === 'string' ? (isAbsolute(p) ? basename(p) : p) : undefined);
const errMsg = (e) => (e ? scrub(`${e.code ? `${e.code}: ` : ''}${e.message ?? ''}`.trim(), 1000) : undefined);

export function detectAudioBuild(doc) {
  if (doc && typeof doc === 'object') {
    if (doc.schema === 1 && doc.assets && !Array.isArray(doc.assets)) return 'lock';
    if (Array.isArray(doc.assets)) {
      if (doc.assets.some((a) => 'action' in a) || 'to_build' in doc) return 'plan';
      if (doc.assets.some((a) => 'status' in a) || 'built' in doc) return 'report';
    }
  }
  return null;
}

/** adaptAudioBuildData(doc, opts): opts { factory (required-ish), at (ISO|ms), line, run } */
export function adaptAudioBuildData(doc, opts = {}) {
  const warnings = [];
  const mode = opts.mode ?? detectAudioBuild(doc);
  if (!mode) throw Object.assign(new Error('not an audio-build plan, report or lock'), { code: 'BAD_INPUT' });
  const factoryId = slug(opts.factory ?? 'audio-build-project', 'game');
  const lineId = slug(opts.line ?? 'audio');
  const at = toMs(opts.at ?? Date.now());
  if (Number.isNaN(at)) throw Object.assign(new Error('opts.at is not a valid time'), { code: 'BAD_INPUT' });
  const clock = strictClock();
  const out = [];
  const stations = new Map();
  const touch = (id, kind) => {
    const sid = slug(id, 'a');
    if (!stations.has(sid)) stations.set(sid, { id: sid, line: lineId, type: 'ab:build_asset', label: String(id).slice(0, 120), kind });
    return sid;
  };
  const stamp = new Date(at).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '').toLowerCase();
  const run = mode === 'report' ? opts.run ?? `ab-${stamp}` : undefined; // a plan is a forecast, not a run

  if (mode === 'plan' || mode === 'report') {
    const map = mode === 'plan' ? PLAN_MAP : REPORT_MAP;
    const field = mode === 'plan' ? 'action' : 'status';
    if (mode === 'report') out.push(makeEvent({ ms: clock(at), seed: `ab\0${factoryId}\0${mode}\0${stamp}\0start`, factory: factoryId, run, actor: ACTOR, type: 'flx:run.started', data: { source: mode } }));
    for (const a of doc.assets || []) {
      const state = map[a[field]];
      if (!state) {
        warnings.push(`asset ${a.id}: unknown ${field} "${a[field]}"`);
        continue;
      }
      const st = touch(a.id);
      const data = { audio_build: a[field], reason: scrub(a.reason, 300), provider: a.provider, model: a.model };
      const files = (a.files || []).map(safePath).filter(Boolean);
      if (files.length) data.files = files;
      out.push(makeEvent({
        ms: clock(at), seed: `ab\0${factoryId}\0${mode}\0${stamp}\0${a.id}`, factory: factoryId, run, line: lineId, station: st, actor: ACTOR,
        type: 'flx:station.state', state, msg: errMsg(a.error) ?? scrub(a.reason, 300), data,
      }));
      if (mode === 'report' && state === 'succeeded' && files.length) {
        out.push(makeEvent({
          ms: clock(at), seed: `ab\0${factoryId}\0${mode}\0${stamp}\0${a.id}\0artifact`, factory: factoryId, run, line: lineId, station: st, actor: ACTOR,
          type: 'flx:artifact.produced', data: { artifact: st, path: files[0], files },
        }));
      }
    }
    if (mode === 'report') {
      if (typeof doc.estimated_usd === 'number' && doc.estimated_usd > 0) {
        out.push(makeEvent({ ms: clock(at), seed: `ab\0${factoryId}\0${mode}\0${stamp}\0cost`, factory: factoryId, run, actor: ACTOR, type: 'flx:cost.incurred', cost: { usd: doc.estimated_usd }, data: { basis: 'estimate' } }));
      }
      const failed = (doc.assets || []).some((a) => a.status === 'failed');
      out.push(makeEvent({ ms: clock(at), seed: `ab\0${factoryId}\0${mode}\0${stamp}\0end`, factory: factoryId, run, actor: ACTOR, type: 'flx:run.finished', state: failed ? 'failed' : 'succeeded', data: { built: doc.built, skipped: doc.skipped, failed: doc.failed } }));
    }
  } else {
    // lock
    for (const [id, a] of Object.entries(doc.assets || {}).sort(([x], [y]) => (x < y ? -1 : 1))) {
      const ms = toMs(a?.provenance?.created_at);
      const when = Number.isNaN(ms) ? at : ms;
      const st = touch(id, a?.provenance?.kind);
      const prov = a?.provenance || {};
      const cost = {};
      if (typeof prov.cost?.usd === 'number') cost.usd = prov.cost.usd;
      if (typeof prov.cost?.credits === 'number') cost.credits = prov.cost.credits;
      const files = (a.files || []).map(safePath).filter(Boolean);
      out.push(makeEvent({
        ms: clock(when), seed: `ab-lock\0${factoryId}\0${id}\0${a.hash}`, factory: factoryId, line: lineId, station: st, actor: ACTOR,
        type: 'flx:station.state', state: 'succeeded', pct: 100, ...(Object.keys(cost).length ? { cost } : {}),
        data: { provider: prov.provider, model: prov.model, kind: prov.kind, hash: a.hash, files: files.length ? files : undefined },
      }));
      if (files.length) {
        out.push(makeEvent({
          ms: clock(when), seed: `ab-lock\0${factoryId}\0${id}\0${a.hash}\0artifact`, factory: factoryId, line: lineId, station: st, actor: ACTOR,
          type: 'flx:artifact.produced', data: { artifact: st, type: KIND_ARTIFACT[prov.kind], path: files[0], sha256: a.hash },
        }));
      }
    }
  }

  const factory = {
    flx: 1,
    kind: 'flx.factory',
    id: factoryId,
    title: factoryId,
    vocab: [{ prefix: 'flx', version: '1.0.0' }, { prefix: 'ab', version: '1.0.0' }],
    lines: [{ id: lineId, label: lineId, type: 'flx:line.audio' }],
    stations: [...stations.values()].map(({ kind, ...s }) => s),
  };
  const events = sortEvents(out);
  return { events, byWriter: { 'audio-build': events }, factory, warnings, mode };
}

export function adaptAudioBuild(path, opts = {}) {
  if (!existsSync(path)) throw Object.assign(new Error(`not found: ${path}`), { code: 'NOT_FOUND' });
  let doc;
  try {
    doc = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw Object.assign(new Error(`${path}: ${e.message}`), { code: 'BAD_INPUT' });
  }
  // `audio-build --json` may wrap nothing (bare payload), but tolerate a {ok,data} envelope.
  if (doc?.ok !== undefined && doc.data && typeof doc.data === 'object') doc = doc.data;
  const at = opts.at ?? statSync(path).mtimeMs;
  return adaptAudioBuildData(doc, { ...opts, at });
}
