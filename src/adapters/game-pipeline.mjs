// game-pipeline build/ -> FLX. See SPEC/05-adapters.md "game-pipeline".
//   events.jsonl       -> run.started/finished, station.state (queued/running/succeeded/failed/skipped), cost, notes
//   ledger.jsonl       -> flx:cost.incurred (only with opts.ledger; stage_done already carries cost_usd)
//   state/<stage>.json -> flx:artifact.produced per output (only with opts.state)
// Dropped on purpose: stage_failed.trace, exec argv (only the program basename is kept), provider keys beyond sha.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { slug, scrub, toMs, strictClock, parseJsonl, makeEvent, sortEvents } from './common.mjs';

const LINE_OF_TYPE = {
  image_to_3d: 'art', mesh_enhance: 'art', video: 'art',
  audio_bank: 'audio', tts_speech: 'audio',
  procedural_env: 'level', procedural_scatter: 'level', procedural_water: 'level', mask_to_spline: 'level',
  npc_definitions: 'narrative', exec: 'build',
};
const LINE_TYPE = { art: 'flx:line.art', audio: 'flx:line.audio', level: 'flx:line.level', narrative: 'flx:line.narrative', build: 'flx:line.build-release' };
const ACTOR = { kind: 'service', id: 'game-pipeline' };

/**
 * adaptGamePipelineData({ events: text, ledger?: text, state?: {stage: obj} }, opts)
 * opts: { factory, lineOverride: {stage: lineId}, ledger: bool, state: bool }
 */
export function adaptGamePipelineData({ events: eventsText = '', ledger = '', state = {} }, opts = {}) {
  const warnings = [];
  const { rows, bad } = parseJsonl(eventsText);
  if (bad.length) warnings.push(`events.jsonl: skipped ${bad.length} malformed line(s)`);
  const ledgerRows = opts.ledger ? parseJsonl(ledger).rows : [];
  const project = ledgerRows[0]?.row.project ?? parseJsonl(ledger).rows[0]?.row.project;
  const factoryId = slug(opts.factory ?? project ?? 'game-pipeline-project', 'game');

  // pass 1: stage -> node type
  const typeOf = new Map();
  for (const { row } of rows) if (row.event === 'stage_start' && row.stage && row.type) typeOf.set(row.stage, row.type);
  for (const { row } of ledgerRows) if (row.stage && row.type && !typeOf.has(row.stage)) typeOf.set(row.stage, row.type);
  const lineOfStage = (stage) => opts.lineOverride?.[stage] ?? LINE_OF_TYPE[typeOf.get(stage)] ?? 'build';
  const stationId = (stage) => slug(stage, 's');

  const out = [];
  const clock = strictClock();
  let run = null;
  const base = (row, extra) => {
    const ms = clock(toMs(row.t));
    return { ms, factory: factoryId, actor: ACTOR, ...(run ? { run } : {}), ...extra };
  };

  const stations = new Map();
  const touch = (stage) => {
    const id = stationId(stage);
    if (!stations.has(id)) {
      const type = typeOf.get(stage);
      stations.set(id, { id, line: lineOfStage(stage), type: type ? `gp:${type}` : 'flx:station.task', label: stage.slice(0, 120) });
    }
    return id;
  };

  for (const { raw, row } of rows) {
    if (Number.isNaN(toMs(row.t))) {
      warnings.push('events.jsonl: skipped line with bad "t"');
      continue;
    }
    const seed = `gp\0${factoryId}\0${raw}`;
    const stage = typeof row.stage === 'string' ? row.stage : null;
    const st = stage ? touch(stage) : undefined;
    const lineId = stage ? lineOfStage(stage) : undefined;
    const at = (type, extra = {}) => out.push(makeEvent({ ...base(row, { seed, type, ...(st ? { station: st, line: lineId } : {}) }), ...extra }));
    switch (row.event) {
      case 'run_start': {
        run = `gp-${slug(row.run_id ?? `run-${toMs(row.t)}`, 'r')}`;
        const todo = Array.isArray(row.todo) ? row.todo.filter((x) => typeof x === 'string') : [];
        out.push(makeEvent({ ...base(row, { seed, type: 'flx:run.started' }), data: { mode: row.mode, dry_run: !!row.dry_run, todo_count: todo.length } }));
        if (!row.dry_run) {
          for (const s of todo) {
            out.push(makeEvent({ ...base(row, { seed: `${seed}\0queued\0${s}`, type: 'flx:station.state', station: touch(s), line: lineOfStage(s) }), state: 'queued' }));
          }
        }
        break;
      }
      case 'stage_start':
        at('flx:station.state', { state: 'running', pct: 0, data: { provider: row.provider, node: row.type, key: row.key } });
        break;
      case 'stage_done':
        at('flx:station.state', {
          state: 'succeeded', pct: 100,
          ...(typeof row.cost_usd === 'number' && !opts.ledger ? { cost: { usd: row.cost_usd } } : {}),
          data: { seconds: row.seconds },
        });
        break;
      case 'stage_failed':
        at('flx:station.state', { state: 'failed', msg: scrub(row.error), data: {} });
        break;
      case 'stage_skipped':
        at('flx:station.state', { state: 'skipped', msg: scrub(row.reason), data: {} });
        break;
      case 'cost': {
        const usd = typeof row.cost_usd === 'number' ? row.cost_usd : typeof row.usd === 'number' ? row.usd : null;
        if (usd !== null) at('flx:cost.incurred', { cost: { usd }, data: {} });
        break;
      }
      case 'exec':
        at('flx:note', { msg: 'exec', data: { exec: Array.isArray(row.argv) && row.argv[0] ? basename(String(row.argv[0])) : undefined } });
        break;
      case 'resume':
        at('flx:note', { msg: 'resume', data: { resume: true, provider_task_id: row.tripo_task_id } });
        break;
      case 'run_end':
        out.push(makeEvent({ ...base(row, { seed, type: 'flx:run.finished' }), state: row.ok === false ? 'failed' : 'succeeded', data: { spent_usd: row.spent_usd } }));
        run = null;
        break;
      default:
        at('flx:note', { msg: `game-pipeline event ${String(row.event).slice(0, 64)}`, data: { gp_event: String(row.event).slice(0, 64) } });
    }
  }

  if (opts.ledger) {
    const lc = strictClock();
    for (const { raw, row } of ledgerRows) {
      const ms = toMs(row.t);
      if (Number.isNaN(ms) || typeof row.cost_usd !== 'number' || !row.stage) continue;
      out.push(makeEvent({
        ms: lc(ms), seed: `gp-ledger\0${factoryId}\0${raw}`, factory: factoryId, actor: ACTOR,
        type: 'flx:cost.incurred', station: touch(row.stage), line: lineOfStage(row.stage),
        cost: { usd: row.cost_usd }, data: { source: 'ledger', status: row.status, provider: row.provider },
      }));
    }
  }
  if (opts.state) {
    const sc = strictClock();
    for (const [stage, s] of Object.entries(state).sort(([a], [b]) => (a < b ? -1 : 1))) {
      const ms = toMs(s.finished_at);
      if (Number.isNaN(ms)) continue;
      for (const [name, o] of Object.entries(s.outputs || {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
        out.push(makeEvent({
          ms: sc(ms), seed: `gp-state\0${factoryId}\0${stage}\0${name}\0${o?.sha256}`, factory: factoryId, actor: ACTOR,
          type: 'flx:artifact.produced', station: touch(stage), line: lineOfStage(stage),
          data: { artifact: `${stationId(stage)}.${slug(name, 'o')}`, sha256: o?.sha256, size: o?.size, ext: o?.ext },
        }));
      }
    }
  }

  const lineIds = [...new Set([...stations.values()].map((s) => s.line))];
  const factory = {
    flx: 1,
    kind: 'flx.factory',
    id: factoryId,
    title: factoryId,
    vocab: [{ prefix: 'flx', version: '1.0.0' }, { prefix: 'gp', version: '1.0.0' }],
    lines: lineIds.map((id) => ({ id, label: id, type: LINE_TYPE[id] ?? 'flx:line.build-release' })),
    stations: [...stations.values()],
  };
  const events = sortEvents(out);
  return { events, byWriter: { 'game-pipeline': events }, factory, warnings };
}

/** Accepts a build dir (with events.jsonl) or an events.jsonl path. */
export function adaptGamePipeline(path, opts = {}) {
  if (!existsSync(path)) throw Object.assign(new Error(`not found: ${path}`), { code: 'NOT_FOUND' });
  const isDir = statSync(path).isDirectory();
  const evFile = isDir ? join(path, 'events.jsonl') : path;
  if (!existsSync(evFile)) throw Object.assign(new Error(`no events.jsonl in ${path}`), { code: 'NOT_FOUND' });
  const dir = isDir ? path : join(path, '..');
  const data = { events: readFileSync(evFile, 'utf8'), ledger: '', state: {} };
  const lf = join(dir, 'ledger.jsonl');
  if (existsSync(lf)) data.ledger = readFileSync(lf, 'utf8');
  const sd = join(dir, 'state');
  if (opts.state && existsSync(sd)) {
    for (const f of readdirSync(sd)) {
      if (!f.endsWith('.json')) continue;
      try {
        data.state[f.slice(0, -5)] = JSON.parse(readFileSync(join(sd, f), 'utf8'));
      } catch {
        /* skip */
      }
    }
  }
  return adaptGamePipelineData(data, opts);
}
