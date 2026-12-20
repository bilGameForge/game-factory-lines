// File helpers: JSON/JSONL reading with line numbers, .flx/ directory loading, JSONL/JSON writing.
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';

export class FlxError extends Error {
  constructor(code, message, exit = 1) {
    super(message);
    this.code = code;
    this.exit = exit;
  }
}

export function readJsonFile(path) {
  if (!existsSync(path)) throw new FlxError('NOT_FOUND', `not found: ${path}`, 3);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new FlxError('BAD_INPUT', `${path}: invalid JSON (${e.message})`, 2);
  }
}

/** Returns { entries: [{line, doc}], issues } for a JSONL file; blank lines skipped, bad lines reported. */
export function readJsonlFile(path) {
  if (!existsSync(path)) throw new FlxError('NOT_FOUND', `not found: ${path}`, 3);
  const entries = [];
  const issues = [];
  readFileSync(path, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    try {
      entries.push({ line: i + 1, doc: JSON.parse(raw) });
    } catch (e) {
      issues.push({ severity: 'error', code: 'JSON_PARSE', path: '$', line: i + 1, message: `invalid JSON: ${e.message}` });
    }
  });
  return { entries, issues };
}

/** Resolves `<root>` or `<root>/.flx` to the directory holding factory.json / events/. */
export function resolveFlxDir(dir) {
  if (!existsSync(dir)) throw new FlxError('NOT_FOUND', `not found: ${dir}`, 3);
  const nested = join(dir, '.flx');
  if (existsSync(nested) && statSync(nested).isDirectory()) return nested;
  if (existsSync(join(dir, 'factory.json')) || existsSync(join(dir, 'events')) || existsSync(join(dir, 'game.json'))) return dir;
  throw new FlxError('NOT_FOUND', `no .flx directory under ${dir}`, 3);
}

export function readFlxDir(dir) {
  const root = resolveFlxDir(dir);
  const issues = [];
  const out = { root, factory: null, game: null, lock: null, events: [], records: [], issues };
  if (existsSync(join(root, 'factory.json'))) out.factory = readJsonFile(join(root, 'factory.json'));
  if (existsSync(join(root, 'game.json'))) out.game = readJsonFile(join(root, 'game.json'));
  if (existsSync(join(root, 'vocab.lock.json'))) out.lock = readJsonFile(join(root, 'vocab.lock.json'));
  for (const [sub, key] of [['events', 'events'], ['records', 'records']]) {
    const d = join(root, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).sort()) {
      if (!f.endsWith('.jsonl')) continue;
      const writer = f.slice(0, -6);
      const { entries, issues: bad } = readJsonlFile(join(d, f));
      for (const i of bad) issues.push({ ...i, writer, file: `${sub}/${f}` });
      for (const e of entries) out[key].push({ writer, line: e.line, doc: e.doc });
    }
  }
  return out;
}

export function writeJson(path, doc) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
}

export function writeJsonl(path, docs) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, docs.map((d) => JSON.stringify(d)).join('\n') + (docs.length ? '\n' : ''));
}

export { basename };
