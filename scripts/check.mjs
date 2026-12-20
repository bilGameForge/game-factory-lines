// Repo hygiene gate: every JSON parses, the bundled vocab registry is clean, the examples validate,
// and no private paths or machine names leak into published files.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBundledPackFiles, buildRegistry, loadBundledPacks } from '../src/vocab.mjs';
import { loadSchemas, validateDocument, validateVocabPack } from '../src/validate.mjs';
import { readFlxDir } from '../src/io.mjs';
import { validateFactory, validateEvents, validateRecords } from '../src/validate.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];
const bad = (m) => problems.push(m);
const SKIP = new Set(['.git', 'node_modules']);

function walk(dir, acc = []) {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, acc); else acc.push(p);
  }
  return acc;
}

// Built from parts so this file does not itself contain the strings it forbids.
const LEAKS = [new RegExp(['', 'home', '[a-z][\\w-]*', ''].join('\\/')), /\/Users\/[a-z][\w-]*\//, new RegExp('\\b' + 'o' + 'm1\\b', 'i'), new RegExp('id_' + 'monster'), new RegExp(['', 'data' + 'napps'].join('\\/') + '\\b')];
const SELF = new Set(['scripts/check.mjs']);
const files = walk(root);
for (const f of files) {
  const rel = relative(root, f);
  const ext = extname(f);
  if (!['.json', '.jsonl', '.md', '.mjs', '.html', '.jsonld', ''].includes(ext)) continue;
  const text = readFileSync(f, 'utf8');
  if (ext === '.json' || ext === '.jsonld') { try { JSON.parse(text); } catch (e) { bad(`${rel}: invalid JSON (${e.message})`); } }
  if (ext === '.jsonl') text.split('\n').forEach((l, i) => { if (l.trim()) { try { JSON.parse(l); } catch { bad(`${rel}:${i + 1}: invalid JSONL`); } } });
  if (rel.startsWith('docs/') || SELF.has(rel)) continue;
  for (const re of LEAKS) if (re.test(text)) bad(`${rel}: matches private pattern ${re}`);
}

const schemas = loadSchemas();
for (const k of ['flx.vocab', 'flx.factory', 'flx.event', 'flx.record', 'flx.state', 'flx.lock', 'flx.game']) if (!schemas[k]) bad(`schema missing for ${k}`);

const reg = buildRegistry(loadBundledPacks());
for (const i of reg.issues ?? []) bad(`registry: ${i.code} ${i.message}`);
for (const { file, pack } of loadBundledPackFiles()) {
  for (const i of validateVocabPack(pack).issues) if (i.severity === 'error') bad(`${file}: ${i.code} ${i.message}`);
}

const ex = join(root, 'examples');
if (existsSync(ex)) {
  for (const d of readdirSync(ex)) {
    const dir = join(ex, d);
    const g = join(dir, 'game.json');
    if (existsSync(g)) {
      for (const i of validateDocument(JSON.parse(readFileSync(g, 'utf8'))).issues.filter((x) => x.severity === 'error')) bad(`examples/${d}/game.json: ${i.code} ${i.message}`);
    }
    if (existsSync(join(dir, '.flx'))) {
      const r = readFlxDir(dir);
      const all = [...validateFactory(r.factory).issues, ...validateEvents(r.events, { factory: r.factory }).issues, ...validateRecords(r.records, { factory: r.factory }).issues];
      for (const i of all) if (i.severity === 'error') bad(`examples/${d}: ${i.code} ${i.path} ${i.message}`);
    }
  }
}

if (problems.length) {
  console.error(problems.map((p) => `check: ${p}`).join('\n'));
  console.error(`check: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`check: ok (${files.length} files scanned)`);
