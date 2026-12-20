#!/usr/bin/env node
// Generates the game-factory-lines brand kit (cyan swimlane/DAG emblem): docs/assets/{logo,icon,social}.svg, assets/logo.svg, docs/assets/icons/icon-*.svg, then PNGs via inkscape.
// Usage: node tools/brand/gen.mjs [--no-png]
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const C = { bg: '#070d1c', bg2: '#0b1530', cy: '#00e5ff', sky: '#38bdf8', gn: '#00ff9d', mg: '#ff4fd8', am: '#ffb02e', tx: '#e6f4ff', dim: '#7aa2c8' };
const MONO = "'JetBrains Mono','DejaVu Sans Mono','Menlo','Consolas',monospace";
const f = (n) => +n.toFixed(2);

const defs = `<defs>
  <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="tglow" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg2}"/><stop offset="1" stop-color="${C.bg}"/></linearGradient>
  <linearGradient id="top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff6ff"/><stop offset="1" stop-color="${C.cy}"/></linearGradient>
  <linearGradient id="left" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.gn}"/><stop offset="1" stop-color="#00a86b"/></linearGradient>
  <linearGradient id="right" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.mg}"/><stop offset="1" stop-color="#9a1f86"/></linearGradient>
</defs>`;

const hex = (cx, cy, r, rot = -90) => Array.from({ length: 6 }, (_, i) => { const a = (rot + i * 60) * Math.PI / 180; return `${f(cx + r * Math.cos(a))},${f(cy + r * Math.sin(a))}`; }).join(' ');
// emblem centred on (cx,cy) with outer hexagon radius R: three parallel swimlanes with station nodes joined as a DAG
function emblem(cx, cy, R) {
  const k = R / 190, sw = (w) => f(w * k);
  const lanes = [-62, 0, 62].map((y) => `<line x1="${f(cx - 94 * k)}" y1="${f(cy + y * k)}" x2="${f(cx + 96 * k)}" y2="${f(cy + y * k)}"/>`).join('');
  const P = (x, y) => [f(cx + x * k), f(cy + y * k)];
  const nodes = [[-80, -62, C.gn], [-20, -62, C.cy], [50, -62, C.cy], [-80, 0, C.gn], [10, 0, C.am], [80, 0, C.cy], [-50, 62, C.gn], [30, 62, C.mg], [85, 62, C.cy]];
  const edges = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [1, 4], [4, 7], [3, 1], [2, 5], [6, 4]];
  const E = edges.map(([a, b]) => { const [x1, y1] = P(nodes[a][0], nodes[a][1]), [x2, y2] = P(nodes[b][0], nodes[b][1]); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
  const N = nodes.map(([x, y, c]) => { const [px, py] = P(x, y); return `<circle cx="${px}" cy="${py}" r="${sw(11)}" fill="${C.bg}" stroke="${c}" stroke-width="${sw(5)}"/><circle cx="${px}" cy="${py}" r="${sw(4)}" fill="${c}"/>`; }).join('');
  const vtx = hex(cx, cy, R).split(' ').map((p) => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="${sw(9)}" fill="${C.bg}" stroke="${C.cy}" stroke-width="${sw(4)}"/>`; }).join('');
  return `<g filter="url(#glow)">
    <polygon points="${hex(cx, cy, R)}" fill="url(#bgg)" stroke="${C.cy}" stroke-width="${sw(6)}" stroke-linejoin="round"/>
    <polygon points="${hex(cx, cy, R * 0.86, -60)}" fill="none" stroke="${C.sky}" stroke-width="${sw(3)}" stroke-dasharray="${sw(14)} ${sw(9)}" opacity=".8"/>
    <g stroke="${C.sky}" stroke-width="${sw(6)}" stroke-linecap="round" opacity=".45">${lanes}</g>
    <g stroke="${C.cy}" stroke-width="${sw(4)}" stroke-linecap="round" opacity=".9">${E}</g>
    ${N}${vtx}
  </g>`;
}
const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${extra}>\n${defs}\n${body}\n</svg>\n`;
const grid = (w, h, step, op = 0.07) => { let d = ''; for (let x = 0; x <= w; x += step) d += `M${x},0V${h}`; for (let y = 0; y <= h; y += step) d += `M0,${y}H${w}`; return `<path d="${d}" stroke="${C.cy}" stroke-width="1" opacity="${op}" fill="none"/>`; };

// ---- square icon (no text) ----
const iconSvg = svg(512, 512, `<rect width="512" height="512" rx="96" fill="url(#bgg)"/>${grid(512, 512, 32)}<rect x="6" y="6" width="500" height="500" rx="90" fill="none" stroke="${C.cy}" stroke-width="4" opacity=".6"/>${emblem(256, 256, 190)}`);

// ---- three swimlanes with station nodes (decorative strip) ----
function lanes(x, y, w) {
  const cols = [C.gn, C.cy, C.am, C.mg];
  let s = '';
  for (let r = 0; r < 3; r++) {
    const yy = y + r * 14;
    s += `<line x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}" stroke="${C.sky}" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
    for (let i = 0, cx = x + 24 + r * 30; cx < x + w - 16; i++, cx += 96) s += `<circle cx="${cx}" cy="${yy}" r="5.5" fill="${C.bg}" stroke="${cols[(i + r) % 4]}" stroke-width="2.5"/>`;
  }
  return s;
}
const chip = (x, y, t, col) => `<g><rect x="${x}" y="${y}" width="${t.length * 13 + 24}" height="30" rx="8" fill="${C.bg}" stroke="${col}" stroke-width="2"/><text x="${x + 12}" y="${y + 21}" font-family="${MONO}" font-size="16" font-weight="700" fill="${col}" letter-spacing="1.5">${t}</text></g>`;
const chips = (x, y, items) => { let cx = x, s = ''; for (const [t, col] of items) { s += chip(cx, y, t, col); cx += t.length * 13 + 24 + 14; } return s; };
const CHIPS = [['VALIDATE', C.gn], ['PROJECT', C.cy], ['ADAPT', C.am], ['VIEW', C.mg]];

// ---- hero banner 1200x360 ----
const heroSvg = svg(1200, 360, `<rect width="1200" height="360" fill="url(#bgg)"/>${grid(1200, 360, 40)}
${emblem(190, 170, 132)}
<text x="360" y="150" font-family="${MONO}" font-size="76" font-weight="800" fill="${C.tx}" letter-spacing="4" filter="url(#tglow)">GAME-FACTORY</text>
<text x="360" y="232" font-family="${MONO}" font-size="84" font-weight="800" fill="${C.cy}" letter-spacing="6" filter="url(#tglow)">LINES</text>
<text x="364" y="268" font-family="${MONO}" font-size="19" fill="${C.dim}" letter-spacing="1.5">FLX flx/1 · events become swimlanes · ontology-grounded</text>
${chips(364, 288, CHIPS)}
${lanes(870, 316, 300)}
<g opacity=".9"><text x="1170" y="64" text-anchor="end" font-family="${MONO}" font-size="15" fill="${C.dim}" letter-spacing="2">ZERO DEPS · NODE 20+ · ESM</text>
<text x="1170" y="90" text-anchor="end" font-family="${MONO}" font-size="15" fill="${C.cy}" letter-spacing="2">append-only · deterministic</text></g>`);

// ---- social card 1280x640 ----
const socialSvg = svg(1280, 640, `<rect width="1280" height="640" fill="url(#bgg)"/>${grid(1280, 640, 40)}
${emblem(640, 230, 150)}
<text x="640" y="450" text-anchor="middle" font-family="${MONO}" font-size="68" font-weight="800" fill="${C.tx}" letter-spacing="6" filter="url(#tglow)">GAME-FACTORY <tspan fill="${C.cy}">LINES</tspan></text>
<text x="640" y="500" text-anchor="middle" font-family="${MONO}" font-size="24" fill="${C.dim}" letter-spacing="2">the FLX format, validator, projector and swimlane view</text>
${chips(398, 530, CHIPS)}
${lanes(240, 596, 800)}`);

// ---- subsystem icons 64x64 ----
const glyphs = {
  format: [`<path d="M20 16h18l8 8v24H20z"/><path d="M38 16v8h8"/><path d="M26 32h4M26 38h4M34 32h6M34 38h6"/>`, C.cy],
  vocab: [`<path d="M18 46V22l6-2v26M26 46V18h8v28M36 46V22l8 2v22"/><path d="M14 46h36"/>`, C.sky],
  validator: [`<path d="M32 16l14 5v10c0 9-6 14-14 17-8-3-14-8-14-17V21z"/><path d="M25 32l5 5 9-10" stroke="${C.gn}"/>`, C.gn],
  projector: [`<path d="M16 22h20M16 32h32M16 42h14"/><circle cx="40" cy="22" r="3" fill="${C.cy}"/><circle cx="26" cy="42" r="3" fill="${C.am}"/><path d="M44 40l4 4 6-8" stroke="${C.gn}"/>`, C.cy],
  adapters: [`<path d="M14 20h12l8 12M14 32h20M14 44h12l8-12"/><path d="M34 32h14"/><path d="M44 27l5 5-5 5"/>`, C.am],
  mechanics: [`<path d="M20 44l22-22M38 18l8 0 0 8"/><path d="M22 20l6 6M18 24l6 6"/><circle cx="44" cy="44" r="5"/>`, C.mg],
  swimlanes: [`<path d="M14 22h36M14 32h36M14 42h36" opacity=".55"/><circle cx="22" cy="22" r="3.5" fill="${C.gn}" stroke="${C.gn}"/><circle cx="34" cy="32" r="3.5" fill="${C.am}" stroke="${C.am}"/><circle cx="46" cy="42" r="3.5" fill="${C.cy}" stroke="${C.cy}"/><path d="M22 22l12 10 12 10"/>`, C.sky],
  cli: [`<rect x="15" y="19" width="34" height="26" rx="4"/><path d="M22 28l5 4-5 4M31 37h8"/>`, C.gn],
};
const iconSvgs = Object.fromEntries(Object.entries(glyphs).map(([name, [body, col]]) => [name, svg(64, 64, `<rect x="4" y="4" width="56" height="56" rx="12" fill="${C.bg}" stroke="${col}" stroke-width="2"/><path d="M20 4v56M36 4v56M52 4v56M4 20h56M4 36h56M4 52h56" stroke="${col}" stroke-width=".5" opacity=".12"/><g fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`)]));

// ---- write ----
const out = (rel, s) => { const p = join(ROOT, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); return p; };
const png = process.argv.includes('--no-png') ? () => {} : (rel, w) => { const p = join(ROOT, rel); execFileSync('inkscape', [p, '--export-type=png', `--export-filename=${p.replace(/\.svg$/, '.png')}`, `--export-width=${w}`], { stdio: 'ignore' }); };
for (const [rel, s, w] of [['assets/logo.svg', iconSvg, 512], ['docs/assets/icon.svg', iconSvg, 512], ['docs/assets/logo.svg', heroSvg, 1200], ['docs/assets/social.svg', socialSvg, 1280]]) { out(rel, s); png(rel, w); }
for (const [n, s] of Object.entries(iconSvgs)) { const rel = `docs/assets/icons/icon-${n}.svg`; out(rel, s); png(rel, 128); }
console.log(`brand kit written: 4 hero/icon/social + ${Object.keys(iconSvgs).length} subsystem icons`);
