// .tracker/ (swarm tracker) -> FLX. See SPEC/05-adapters.md "tracker".
//   plan.json            -> factory skeleton (phases -> lines, agents -> stations of type gf:agent_task)
//   events/<agent>.jsonl -> flx:station.state / flx:station.progress / flx:note (writer = agent id)
//   checks/<name>.json   -> flx:check.reported (writer = "checks")
// Never copies the tracker's `host` field. Free text is scrubbed of home-directory paths.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { slug, scrub, toMs, strictClock, parseJsonl, makeEvent, sortEvents } from './common.mjs';

const STATE_MAP = { start: 'running', progress: 'running', done: 'succeeded', blocked: 'blocked', failed: 'failed' };

/**
 * adaptTracker({ plan, agents: {id: jsonlText}, checks: {name: obj} }, opts)
 * opts: { factory, line (default line id for agents without phase), lineType }
 */
export function adaptTrackerData({ plan = null, agents = {}, checks = {} }, opts = {}) {
  const warnings = [];
  const factoryId = slug(opts.factory ?? plan?.project ?? 'tracker-project', 'game');
  const defaultLine = slug(opts.line ?? 'swarm');
  const lineType = opts.lineType ?? 'flx:line.code';
  const planAgents = new Map((plan?.agents || []).map((a) => [slug(a.id, 'a'), a]));
  const phaseIds = new Map((plan?.phases || []).map((p) => [p.id, slug(p.id, 'phase')]));

  const lineOf = (agentId) => {
    const a = planAgents.get(agentId);
    return (a?.phase && phaseIds.get(a.phase)) || (a?.phase ? slug(a.phase, 'phase') : defaultLine);
  };

  const events = [];
  const stations = new Map();
  const ensureStation = (id) => {
    if (!stations.has(id)) stations.set(id, { id, line: lineOf(id), type: 'gf:agent_task', label: planAgents.get(id)?.name ?? id });
  };
  for (const id of planAgents.keys()) ensureStation(id);

  for (const [rawId, text] of Object.entries(agents)) {
    const { rows, bad } = parseJsonl(text);
    if (bad.length) warnings.push(`events/${rawId}.jsonl: skipped ${bad.length} malformed line(s)`);
    const agentId = slug(rows[0]?.row.agent ?? rawId, 'a');
    const station = slug(rawId, 'a');
    ensureStation(station);
    const model = planAgents.get(station)?.model;
    const actor = { kind: 'agent', id: agentId, ...(model ? { model: String(model).slice(0, 128) } : {}) };
    const clock = strictClock();
    for (const { raw, row } of rows) {
      const baseMs = toMs(row.t);
      if (Number.isNaN(baseMs)) {
        warnings.push(`events/${rawId}.jsonl: skipped line with bad "t"`);
        continue;
      }
      const ms = clock(baseMs);
      const native = typeof row.state === 'string' ? row.state : 'note';
      const mapped = STATE_MAP[native];
      const pct = Number.isInteger(row.pct) ? Math.max(0, Math.min(100, row.pct)) : undefined;
      const data = {};
      if (row.remote === true) data.remote = true;
      if (!mapped && native !== 'note') data.tracker_state = native.slice(0, 64);
      const common = { ms, seed: `tracker\0${factoryId}\0${rawId}\0${raw}`, factory: factoryId, line: stations.get(station).line, station, actor, msg: scrub(row.msg), data };
      let ev;
      if (!mapped) ev = makeEvent({ ...common, type: 'flx:note' });
      else if (native === 'progress') ev = makeEvent({ ...common, type: 'flx:station.progress', state: 'running', pct });
      else ev = makeEvent({ ...common, type: 'flx:station.state', state: mapped, pct: native === 'done' ? 100 : native === 'start' ? pct ?? 0 : pct });
      events.push({ writer: rawId, ev });
    }
  }

  const checkClock = strictClock();
  for (const [name, c] of Object.entries(checks).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const ms = toMs(c.t);
    const status = ['pass', 'fail', 'running', 'skip'].includes(c.status) ? c.status : 'skip';
    if (Number.isNaN(ms)) {
      warnings.push(`checks/${name}.json: skipped (bad "t")`);
      continue;
    }
    events.push({
      writer: 'checks',
      ev: makeEvent({
        ms: checkClock(ms),
        seed: `tracker-check\0${factoryId}\0${name}\0${JSON.stringify(c)}`,
        factory: factoryId,
        type: 'flx:check.reported',
        actor: { kind: 'ci', id: 'tracker' },
        msg: scrub(c.detail, 500),
        data: { name: String(c.name ?? name), status, ...(c.detail ? { detail: scrub(c.detail, 500) } : {}) },
      }),
    });
  }

  const lineIds = new Set([...stations.values()].map((s) => s.line));
  for (const p of plan?.phases || []) lineIds.add(phaseIds.get(p.id));
  const lines = [...lineIds].map((id) => {
    const ph = (plan?.phases || []).find((p) => phaseIds.get(p.id) === id);
    return { id, label: ph?.name ?? id, type: lineType };
  });
  const factory = {
    flx: 1,
    kind: 'flx.factory',
    id: factoryId,
    title: String(plan?.project ?? factoryId).slice(0, 200),
    vocab: [{ prefix: 'flx', version: '1.0.0' }, { prefix: 'gf', version: '1.0.0' }],
    lines: lines.length ? lines : [{ id: defaultLine, label: defaultLine, type: lineType }],
    stations: [...stations.values()],
  };
  const sorted = sortEvents(events.map((e) => e.ev));
  const per = {};
  for (const { writer, ev } of events) (per[writer] ||= []).push(ev);
  return { events: sorted, byWriter: per, factory, warnings };
}

/** Reads a .tracker directory (or a path to .tracker/events/<agent>.jsonl). */
export function adaptTracker(path, opts = {}) {
  if (!existsSync(path)) throw Object.assign(new Error(`not found: ${path}`), { code: 'NOT_FOUND' });
  const st = statSync(path);
  const data = { plan: null, agents: {}, checks: {} };
  if (st.isFile()) {
    data.agents[basename(path).replace(/\.jsonl$/, '')] = readFileSync(path, 'utf8');
    return adaptTrackerData(data, opts);
  }
  const planFile = join(path, 'plan.json');
  if (existsSync(planFile)) {
    try {
      data.plan = JSON.parse(readFileSync(planFile, 'utf8'));
    } catch {
      /* half-written plan: ignore like the tracker does */
    }
  }
  const evDir = join(path, 'events');
  if (existsSync(evDir)) for (const f of readdirSync(evDir).sort()) if (f.endsWith('.jsonl')) data.agents[f.slice(0, -6)] = readFileSync(join(evDir, f), 'utf8');
  const chDir = join(path, 'checks');
  if (existsSync(chDir)) {
    for (const f of readdirSync(chDir).sort()) {
      if (!f.endsWith('.json')) continue;
      try {
        data.checks[f.slice(0, -5)] = JSON.parse(readFileSync(join(chDir, f), 'utf8'));
      } catch {
        /* skip */
      }
    }
  }
  if (!data.plan && !Object.keys(data.agents).length && !Object.keys(data.checks).length) throw Object.assign(new Error(`no .tracker data under ${path}`), { code: 'NOT_FOUND' });
  return adaptTrackerData(data, opts);
}
