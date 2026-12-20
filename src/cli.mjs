// flx CLI core. run(argv, {out, err, cwd}) -> exit code. Envelope {ok,data,error,next}; exit 0 ok, 1 failed, 2 usage/BAD_INPUT, 3 NOT_FOUND, 4 CONFLICT.
import { existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, basename, dirname } from 'node:path';
import { FlxError, readJsonFile, readJsonlFile, readFlxDir, writeJson, writeJsonl } from './io.mjs';
import { validateDocument, validateEvents, validateRecords, validateGame, validateState } from './validate.mjs';
import { project } from './project.mjs';
import { bundledRegistry, loadBundledPackFiles } from './vocab.mjs';
import { adaptTracker } from './adapters/tracker.mjs';
import { adaptGamePipeline } from './adapters/game-pipeline.mjs';
import { adaptAudioBuild } from './adapters/audio-build.mjs';
import { toSceneIr, checkScene } from './export/scene-ir.mjs';
import { coverage, blockingGaps } from './game.mjs';

export const VERSION = '0.1.0';
const BOOL = new Set(['json', 'lenient', 'strict', 'ledger', 'state', 'properties', 'force', 'help', 'version', 'no-validate']);
// Flags that are switches for some commands and take a path for others.
const VALUED_FOR = { state: new Set(['export']) };

export function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split(/=(.*)/s);
      if (BOOL.has(k) && !VALUED_FOR[k]?.has(pos[0])) flags[k] = true;
      else if (inline !== undefined) flags[k] = inline;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
      else throw new FlxError('BAD_INPUT', `flag --${k} needs a value`, 2);
    } else pos.push(a);
  }
  return { pos, flags };
}

const HELP = `flx ${VERSION} - Factory Line eXchange (flx/1) tools
usage: flx <command> [args] [--json]
  validate <file|dir>...        validate FLX documents (.json, .jsonl, or a .flx directory)   [--factory f.json] [--lenient]
  project <dir>                 project <dir>/.flx events into a flx.state document            [--out state.json]
  adapt <tracker|game-pipeline|audio-build> <path>   convert tool output to FLX events        [--factory id] [--out dir] [--at ISO] [--ledger] [--state]
  export scene-ir <factory.json>  export vocab + factory to ontology-graph-visualizer Scene IR [--state state.json] [--out file]
  game coverage <game.json>     mechanics coverage per ActionType branch                       [--strict]
  init [dir]                    create a .flx/ skeleton                                        [--factory id] [--force]
  serve                         visualizer server (planned: http://127.0.0.1:4790)
exit codes: 0 ok, 1 failed, 2 usage/BAD_INPUT, 3 NOT_FOUND, 4 CONFLICT`;

const envelope = (ok, data, error, next = []) => ({ ok, data, error, next });

function summarizeIssues(files) {
  const lines = [];
  for (const f of files) {
    lines.push(`${f.ok ? 'ok  ' : 'FAIL'} ${f.file} (${f.kind ?? 'unknown'})`);
    for (const i of f.issues) lines.push(`  ${i.severity === 'error' ? 'error' : 'warn '} ${i.code} ${i.path ?? ''}${i.line ? ` line ${i.line}` : ''}: ${i.message}`);
  }
  return lines.join('\n');
}

function findSiblingFactory(file) {
  let d = dirname(resolve(file));
  for (let i = 0; i < 3; i++) {
    const f = join(d, 'factory.json');
    if (existsSync(f)) return f;
    d = dirname(d);
  }
  return null;
}

// ---------------------------------------------------------------- commands
function cmdValidate({ pos, flags }) {
  if (!pos.length) throw new FlxError('BAD_INPUT', 'validate needs at least one file or directory', 2);
  const registry = bundledRegistry();
  const results = [];
  const factoryOverride = flags.factory ? readJsonFile(flags.factory) : null;
  const lenientTransitions = !!flags.lenient;
  for (const target of pos) {
    if (!existsSync(target)) throw new FlxError('NOT_FOUND', `not found: ${target}`, 3);
    if (statSync(target).isDirectory()) {
      const d = readFlxDir(target);
      const factory = factoryOverride ?? d.factory;
      const push = (file, kind, r, extra = []) => results.push({ file: `${target}/${file}`, kind, ok: r.ok && !extra.some((i) => i.severity === 'error'), issues: [...extra, ...r.issues] });
      if (d.factory) push('factory.json', 'flx.factory', validateDocument(d.factory, { registry }));
      if (d.game) push('game.json', 'flx.game', validateDocument(d.game, { registry }));
      if (d.lock) push('vocab.lock.json', 'flx.lock', validateDocument(d.lock, { registry }));
      const parse = d.issues;
      if (d.events.length || parse.some((i) => i.file?.startsWith('events'))) push('events/*.jsonl', 'flx.event', validateEvents(d.events, { registry, factory, game: d.game, lenientTransitions }), parse.filter((i) => i.file?.startsWith('events')));
      if (d.records.length || parse.some((i) => i.file?.startsWith('records'))) push('records/*.jsonl', 'flx.record', validateRecords(d.records, { registry, factory }), parse.filter((i) => i.file?.startsWith('records')));
      continue;
    }
    if (target.endsWith('.jsonl')) {
      const { entries, issues: parse } = readJsonlFile(target);
      const writer = basename(target).replace(/\.jsonl$/, '');
      const wrapped = entries.map((e) => ({ ...e, writer }));
      const factory = factoryOverride ?? (() => { const f = findSiblingFactory(target); return f ? readJsonFile(f) : null; })();
      const kind = entries[0]?.doc?.kind;
      const r = kind === 'flx.record' ? validateRecords(wrapped, { registry, factory }) : validateEvents(wrapped, { registry, factory, lenientTransitions });
      results.push({ file: target, kind: kind ?? 'flx.event', ok: r.ok && !parse.length, issues: [...parse, ...r.issues] });
      continue;
    }
    const doc = readJsonFile(target);
    const r = validateDocument(doc, { registry });
    results.push({ file: target, kind: r.kind, ok: r.ok, issues: r.issues });
  }
  const errors = results.reduce((n, f) => n + f.issues.filter((i) => i.severity === 'error').length, 0);
  const warnings = results.reduce((n, f) => n + f.issues.filter((i) => i.severity === 'warning').length, 0);
  const ok = errors === 0;
  return {
    ok,
    data: { files: results, errors, warnings },
    error: ok ? null : { code: 'VALIDATION_FAILED', message: `${errors} error(s) in ${results.filter((f) => !f.ok).length} file(s)` },
    next: ok ? [] : ['fix the reported issues and re-run: flx validate <file>'],
    text: `${summarizeIssues(results)}\n${errors} error(s), ${warnings} warning(s)`,
  };
}

function cmdProject({ pos, flags }) {
  if (pos.length !== 1) throw new FlxError('BAD_INPUT', 'usage: flx project <dir>', 2);
  const d = readFlxDir(pos[0]);
  if (d.issues.length) throw new FlxError('BAD_INPUT', `${d.issues.length} unreadable event/record line(s): first: ${d.issues[0].file} line ${d.issues[0].line}`, 2);
  const state = project({ factory: d.factory, events: d.events, now: flags.now ? Date.parse(flags.now) : null });
  const check = validateState(state);
  if (!check.ok) throw new FlxError('INTERNAL', `projection failed schema: ${check.issues[0].message}`, 1);
  if (d.records.length) state.x_records = d.records.length;
  if (flags.out) writeJson(flags.out, state);
  const s = state;
  const counts = {};
  for (const st of s.stations) counts[st.state] = (counts[st.state] || 0) + 1;
  return { ok: true, data: state, error: null, next: ['flx export scene-ir <factory.json> --state <state.json>', 'flx serve'], text: `${s.factory}: ${s.stations.length} stations (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}), ${s.eventCount} events, $${s.cost.usd.toFixed(2)}, ${s.anomalies.length} anomalies` };
}

function cmdAdapt({ pos, flags }) {
  if (pos.length !== 2) throw new FlxError('BAD_INPUT', 'usage: flx adapt <tracker|game-pipeline|audio-build> <path>', 2);
  const [system, path] = pos;
  const opts = { factory: flags.factory, line: flags.line, at: flags.at, ledger: !!flags.ledger, state: !!flags.state };
  let res;
  try {
    if (system === 'tracker') res = adaptTracker(path, opts);
    else if (system === 'game-pipeline') res = adaptGamePipeline(path, opts);
    else if (system === 'audio-build') res = adaptAudioBuild(path, opts);
    else throw new FlxError('BAD_INPUT', `unknown adapter "${system}" (tracker|game-pipeline|audio-build)`, 2);
  } catch (e) {
    if (e instanceof FlxError) throw e;
    throw new FlxError(e.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'BAD_INPUT', e.message, e.code === 'NOT_FOUND' ? 3 : 2);
  }
  const files = [];
  if (flags.out) {
    for (const [writer, evs] of Object.entries(res.byWriter)) {
      const f = join(flags.out, 'events', `${writer.replace(/[^A-Za-z0-9_.-]/g, '-')}.jsonl`);
      writeJsonl(f, evs);
      files.push(f);
    }
    if (res.factory && !existsSync(join(flags.out, 'factory.json'))) {
      writeJson(join(flags.out, 'factory.json'), res.factory);
      files.push(join(flags.out, 'factory.json'));
    }
  }
  const data = { adapter: system, events: flags.out ? res.events.length : res.events, eventCount: res.events.length, factory: res.factory, warnings: res.warnings, files };
  return { ok: true, data, error: null, next: flags.out ? [`flx validate ${flags.out}`, `flx project ${flags.out}`] : ['re-run with --out <dir> to write .flx files'], text: `${system}: ${res.events.length} events${flags.out ? ` -> ${flags.out}` : ''}${res.warnings.length ? `\nwarnings: ${res.warnings.join('; ')}` : ''}` };
}

function cmdExport({ pos, flags }) {
  if (pos[0] !== 'scene-ir' || pos.length !== 2) throw new FlxError('BAD_INPUT', 'usage: flx export scene-ir <factory.json>', 2);
  const factory = readJsonFile(pos[1]);
  const v = validateDocument(factory);
  if (!v.ok || factory.kind !== 'flx.factory') throw new FlxError('BAD_INPUT', `${pos[1]} is not a valid flx.factory: ${v.issues.find((i) => i.severity === 'error')?.message}`, 2);
  const state = flags.state ? readJsonFile(flags.state) : null;
  const scene = toSceneIr(factory, { state, includeProperties: !!flags.properties });
  const problems = checkScene(scene);
  if (problems.length) throw new FlxError('INTERNAL', `scene failed visualizer rules: ${problems[0]}`, 1);
  if (flags.out) writeJson(flags.out, scene);
  return { ok: true, data: scene, error: null, next: ['load the Scene IR JSON in ontology-graph-visualizer'], text: `scene ${scene.id}: ${scene.graphs.length} graphs, ${scene.nodes.length} nodes, ${scene.edges.length} edges` };
}

function cmdGame({ pos, flags }) {
  if (pos[0] !== 'coverage' || pos.length !== 2) throw new FlxError('BAD_INPUT', 'usage: flx game coverage <game.json> [--strict]', 2);
  const game = readJsonFile(pos[1]);
  const registry = bundledRegistry();
  const v = validateGame(game, { registry });
  if (!v.ok) return { ok: false, data: { issues: v.issues }, error: { code: 'VALIDATION_FAILED', message: `${pos[1]} is not a valid flx.game` }, next: [`flx validate ${pos[1]}`], text: summarizeIssues([{ file: pos[1], kind: 'flx.game', ok: false, issues: v.issues }]) };
  const cov = coverage(game, { registry });
  if (flags.root) {
    const miss = [];
    for (const a of game.abilities) for (const f of [...(a.tests || []), ...(a.implementedBy || []).map((x) => x.file).filter(Boolean)]) if (!existsSync(join(flags.root, f.split('::')[0]))) miss.push({ ability: a.id, file: f });
    cov.missingFiles = miss;
  }
  const blocking = blockingGaps(cov);
  const failing = flags.strict && (blocking.length > 0 || (cov.missingFiles?.length ?? 0) > 0);
  const text = [`${cov.game}: ${cov.totals.abilities} abilities, ${cov.totals.implementedPct}% implemented, ${cov.totals.testedPct}% tested`,
    ...cov.branches.map((b) => `  ${b.label.padEnd(26)} ${String(b.abilities).padStart(3)}  ${Object.entries(b.statuses).map(([k, n]) => `${k}:${n}`).join(' ')}`),
    ...cov.gaps.map((g) => `  gap ${g.code}: ${g.message}`)].join('\n');
  return { ok: !failing, data: cov, error: failing ? { code: 'COVERAGE_GAPS', message: `${blocking.length} gap(s)` } : null, next: blocking.length ? ['add counters/tests for the listed abilities, then re-run'] : [], text };
}

function cmdInit({ pos, flags }) {
  const root = resolve(pos[0] ?? '.');
  const dir = join(root, '.flx');
  if (existsSync(dir) && !flags.force) throw new FlxError('CONFLICT', `${dir} already exists (use --force to add missing files)`, 4);
  const id = String(flags.factory ?? basename(root)).toLowerCase().replace(/[^a-z0-9_.-]+/g, '-').replace(/^[^a-z]+/, '') || 'game';
  mkdirSync(join(dir, 'events'), { recursive: true });
  mkdirSync(join(dir, 'records'), { recursive: true });
  const created = [];
  const put = (rel, text) => {
    const p = join(dir, rel);
    if (!existsSync(p)) {
      writeFileSync(p, text);
      created.push(rel);
    }
  };
  const factory = { flx: 1, kind: 'flx.factory', id, title: id, vocab: [{ prefix: 'flx', version: '1.0.0' }], lines: [{ id: 'main', label: 'Main line', type: 'flx:line.code' }], stations: [{ id: 'example', line: 'main', type: 'flx:station.task', label: 'Example station' }], edges: [], artifacts: [] };
  put('factory.json', `${JSON.stringify(factory, null, 2)}\n`);
  const lock = { flx: 1, kind: 'flx.lock', packs: loadBundledPackFiles().filter((p) => p.pack.prefix === 'flx').map((p) => ({ prefix: p.pack.prefix, version: p.pack.version, sha256: p.sha256 })) };
  put('vocab.lock.json', `${JSON.stringify(lock, null, 2)}\n`);
  put('events/.gitkeep', '');
  put('records/.gitkeep', '');
  return { ok: true, data: { dir, created, factory: id }, error: null, next: [`flx validate ${dir}`, `flx adapt tracker .tracker --out ${dir}`], text: `created ${created.length} file(s) in ${dir}` };
}

function cmdServe() {
  return { ok: true, data: { planned: 'http://127.0.0.1:4790', status: 'stub', routes: ['GET /', 'GET /api/state', 'GET /api/stream', 'GET /healthz'] }, error: null, next: ['open web/index.html and load a state.json produced by `flx project --out state.json`', 'see SPEC/06-visualizer.md'], text: 'flx serve is not implemented yet (roadmap P4). Planned: http://127.0.0.1:4790\nstatic preview: open web/index.html and load a state.json from `flx project <dir> --out state.json`.' };
}

const COMMANDS = { validate: cmdValidate, project: cmdProject, adapt: cmdAdapt, export: cmdExport, game: cmdGame, init: cmdInit, serve: cmdServe };

export function run(argv, { out = (s) => process.stdout.write(s), err = (s) => process.stderr.write(s) } = {}) {
  let json = argv.includes('--json');
  let env;
  let exit = 0;
  let text = '';
  try {
    const { pos, flags } = parseArgs(argv);
    json = !!flags.json;
    if (flags.version) {
      out(`${VERSION}\n`);
      return 0;
    }
    const [cmd, ...rest] = pos;
    if (!cmd || flags.help || cmd === 'help') {
      out(`${HELP}\n`);
      return cmd || flags.help ? 0 : 2;
    }
    const fn = COMMANDS[cmd];
    if (!fn) throw new FlxError('BAD_INPUT', `unknown command "${cmd}" (try: flx help)`, 2);
    const res = fn({ pos: rest, flags });
    env = envelope(res.ok, res.data, res.error ?? null, res.next ?? []);
    text = res.text ?? '';
    exit = res.ok ? 0 : 1;
  } catch (e) {
    const known = e instanceof FlxError;
    env = envelope(false, null, { code: known ? e.code : 'INTERNAL', message: e.message }, known && e.exit === 2 ? ['flx help'] : []);
    exit = known ? e.exit : 1;
    text = `error [${env.error.code}]: ${e.message}`;
  }
  if (json) out(`${JSON.stringify(env)}\n`);
  else {
    (exit === 0 ? out : err)(`${text}\n`);
    if (env.next.length && exit === 0) out(`next: ${env.next.join(' | ')}\n`);
  }
  return exit;
}
