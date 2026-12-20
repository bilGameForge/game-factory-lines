// FLX (vocab packs + factory [+ state]) -> ontology-graph-visualizer Scene IR (schemaVersion "1.0.0").
// Tiers are numeric in the Scene IR: 1 bfo, 2 middle, 3 domain, 4 instance. See SPEC/05-adapters.md "Scene IR export".
import { bundledRegistry, splitCurie } from '../vocab.mjs';

export const TIER_NUM = { bfo: 1, middle: 2, domain: 3, instance: 4 };
const TIER_LABEL = { 1: 'Tier 1 - BFO', 2: 'Tier 2 - Middle', 3: 'Tier 3 - Domain', 4: 'Tier 4 - Factory instance' };
const BFO_LABELS = {
  BFO_0000001: 'entity', BFO_0000002: 'continuant', BFO_0000003: 'occurrent', BFO_0000004: 'independent continuant',
  BFO_0000015: 'process', BFO_0000019: 'quality', BFO_0000020: 'specifically dependent continuant', BFO_0000023: 'role',
  BFO_0000027: 'object aggregate', BFO_0000031: 'generically dependent continuant', BFO_0000034: 'function', BFO_0000040: 'material entity',
};
const humanize = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const LIMITS = { maxNodes: 10_000, maxEdges: 40_000 };

export function expand(registry, curie) {
  const sp = splitCurie(curie);
  if (!sp) return undefined;
  const pack = registry.packs.get(sp.prefix);
  const base = pack?.iri ?? registry.externalPrefixes.get(sp.prefix);
  return base ? `${base}${sp.local}` : undefined;
}

/**
 * toSceneIr(factory, { registry?, state?, includeProperties?, includeTaxonomy? }) -> Scene IR document.
 * Vocab part: classes of every pack pinned in factory.vocab (tier from class.tier), subClassOf + mapping edges,
 *   external anchors (BFO tier 1, CCO and others tier 2).
 * Instance part (tier 4): factory, lines, stations, machines, artifacts; edges for containment, typing, dataflow.
 * Taxonomy concepts referenced by the factory (and their broader chain) appear at tier 3.
 */
export function toSceneIr(factory, opts = {}) {
  const registry = opts.registry ?? bundledRegistry();
  const stateById = new Map((opts.state?.stations || []).map((s) => [s.id, s]));
  const graphs = new Map();
  const nodes = new Map();
  const edges = [];
  const edgeKeys = new Set();

  const graph = (id, label, tier, description) => {
    if (!graphs.has(id)) graphs.set(id, { id, label, tier, ...(description ? { description } : {}) });
    return id;
  };
  const node = (n) => {
    if (!nodes.has(n.id)) nodes.set(n.id, n);
    return nodes.get(n.id);
  };
  const edge = (source, target, predicate, label) => {
    if (source === target || !nodes.has(source) || !nodes.has(target)) return;
    const key = `${source}\0${predicate}\0${target}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ id: `e${edges.length + 1}`, source, target, predicate, ...(label ? { label } : {}), directed: true });
  };

  const anchor = (curie) => {
    const sp = splitCurie(curie);
    if (!sp) return null;
    const tier = sp.prefix === 'bfo' ? 1 : 2;
    const gid = graph(`ext-${sp.prefix}`, `${sp.prefix.toUpperCase()} (external)`, tier);
    return node({ id: curie, uri: expand(registry, curie), label: sp.prefix === 'bfo' ? BFO_LABELS[sp.local] ?? sp.local : humanize(sp.local), tier, graphId: gid, kind: 'class' });
  };

  const pinned = factory.vocab.map((v) => registry.packs.get(v.prefix)).filter(Boolean);
  for (const pack of pinned) {
    for (const c of pack.classes || []) {
      const curie = `${pack.prefix}:${c.id}`;
      const tier = TIER_NUM[c.tier];
      const gid = graph(`${pack.prefix}-${c.tier}`, `${pack.title ?? pack.id} (${c.tier})`, tier);
      node({ id: curie, uri: expand(registry, curie), label: c.label, tier, graphId: gid, kind: 'class', ...(c.description ? { description: c.description } : {}) });
    }
  }
  for (const pack of pinned) {
    for (const c of pack.classes || []) {
      const curie = `${pack.prefix}:${c.id}`;
      for (const p of c.subClassOf || []) {
        if (!nodes.has(p)) anchor(p);
        edge(curie, p, 'rdfs:subClassOf');
      }
      for (const m of c.mappings || []) {
        if (!nodes.has(m.term)) anchor(m.term);
        edge(curie, m.term, `skos:${m.rel}`);
      }
    }
    if (opts.includeProperties) {
      for (const p of pack.properties || []) {
        const curie = `${pack.prefix}:${p.id}`;
        const tier = 3;
        node({ id: curie, uri: expand(registry, curie), label: p.label ?? p.id, tier, graphId: graph(`${pack.prefix}-properties`, `${pack.title ?? pack.id} (properties)`, tier), kind: 'property', ...(p.description ? { description: p.description } : {}) });
      }
      for (const p of pack.properties || []) {
        const curie = `${pack.prefix}:${p.id}`;
        if (nodes.has(p.domain)) edge(curie, p.domain, 'rdfs:domain');
        if (nodes.has(p.range)) edge(curie, p.range, 'rdfs:range');
      }
    }
  }

  // taxonomy concepts referenced by the factory
  const conceptNode = (curie) => {
    if (nodes.has(curie)) return curie;
    const t = registry.resolve(curie);
    if (!t) return null;
    if (t.kind === 'class') return curie;
    const sp = splitCurie(curie);
    const gid = graph(`${sp.prefix}-taxonomy`, `${registry.packs.get(sp.prefix)?.title ?? sp.prefix} (taxonomy)`, 3);
    node({ id: curie, uri: expand(registry, curie), label: t.def.label, tier: 3, graphId: gid, kind: 'class', ...(t.def.definition ? { description: t.def.definition } : {}) });
    for (const b of t.def.broader || []) {
      const bn = conceptNode(b);
      if (bn) edge(curie, bn, 'skos:broader');
    }
    return curie;
  };

  // ---- instances (tier 4)
  const factoryNode = `factory:${factory.id}`;
  const fg = graph(`inst-${factory.id}`, factory.title, 4, 'Factory instance');
  node({ id: factoryNode, label: factory.title, tier: 4, graphId: fg, kind: 'instance', properties: { 'flx:id': factory.id } });
  if (nodes.has('flx:Factory')) edge(factoryNode, 'flx:Factory', 'rdf:type');

  for (const l of factory.lines) {
    const gid = graph(`line-${l.id}`, l.label, 4, `Line ${l.id}`);
    const ln = `line:${l.id}`;
    node({ id: ln, label: l.label, tier: 4, graphId: gid, kind: 'instance', properties: { 'flx:id': l.id, 'flx:type': l.type } });
    edge(factoryNode, ln, 'flx:hasLine');
    if (nodes.has('flx:Line')) edge(ln, 'flx:Line', 'rdf:type');
    const ct = conceptNode(l.type);
    if (ct) edge(ln, ct, 'flx:type');
  }
  for (const s of factory.stations) {
    const st = stateById.get(s.id);
    const props = { 'flx:id': s.id, 'flx:type': s.type, ...(st ? { 'flx:state': st.state, 'flx:pct': st.pct } : {}) };
    const sn = `station:${s.id}`;
    node({ id: sn, label: s.label, tier: 4, graphId: `line-${s.line}`, kind: 'instance', properties: props, ...(s.description ? { description: s.description } : {}) });
    edge(`line:${s.line}`, sn, 'flx:hasStation');
    if (nodes.has('flx:Station')) edge(sn, 'flx:Station', 'rdf:type');
    const ct = conceptNode(s.type);
    if (ct) edge(sn, ct, 'flx:type');
    if (s.machine) {
      const mn = `machine:${s.machine.service}/${s.machine.capability}`;
      node({ id: mn, label: `${s.machine.service}/${s.machine.capability}`, tier: 4, graphId: fg, kind: 'instance', properties: { 'flx:service': s.machine.service, 'flx:capability': s.machine.capability } });
      if (nodes.has('flx:Machine')) edge(mn, 'flx:Machine', 'rdf:type');
      edge(sn, mn, 'flx:boundTo');
    }
  }
  for (const e of factory.edges || []) {
    const from = e.from.slice(0, e.from.lastIndexOf('.'));
    const to = e.to.slice(0, e.to.lastIndexOf('.'));
    edge(`station:${from}`, `station:${to}`, e.type, e.label ?? `${e.from.slice(from.length + 1)} -> ${e.to.slice(to.length + 1)}`);
  }
  for (const a of factory.artifacts || []) {
    const an = `artifact:${a.id}`;
    node({ id: an, label: a.id, tier: 4, graphId: fg, kind: 'instance', properties: { 'flx:id': a.id, 'flx:type': a.type, ...(a.path ? { 'flx:path': a.path } : {}) } });
    const ct = conceptNode(a.type);
    if (ct) edge(an, ct, 'flx:type');
    const sid = a.producedBy.includes('.') && !factory.stations.some((s) => s.id === a.producedBy) ? a.producedBy.slice(0, a.producedBy.lastIndexOf('.')) : a.producedBy;
    edge(an, `station:${sid}`, 'prov:wasGeneratedBy');
  }

  const graphList = [...graphs.values()].sort((a, b) => a.tier - b.tier || (a.id < b.id ? -1 : 1));
  return {
    schemaVersion: '1.0.0',
    id: `flx-${factory.id}`,
    title: `${factory.title} (FLX factory graph)`,
    graphs: graphList.map(({ ...g }) => ({ ...g, label: g.label || TIER_LABEL[g.tier] })),
    nodes: [...nodes.values()],
    edges,
  };
}

/** Local mirror of ontology-graph-visualizer validateSceneDocument rules; returns string[] of problems. */
export function checkScene(doc, limits = LIMITS) {
  const errs = [];
  if (doc.schemaVersion !== '1.0.0') errs.push('INVALID_SCHEMA_VERSION');
  if (doc.nodes.length > limits.maxNodes) errs.push('NODE_LIMIT_EXCEEDED');
  if (doc.edges.length > limits.maxEdges) errs.push('EDGE_LIMIT_EXCEEDED');
  const gt = new Map();
  for (const g of doc.graphs) {
    if (!g.id.trim()) errs.push('UNKNOWN_GRAPH_ID: empty graph id');
    if (gt.has(g.id)) errs.push(`UNKNOWN_GRAPH_ID: duplicate graph ${g.id}`);
    gt.set(g.id, g.tier);
    if (![1, 2, 3, 4].includes(g.tier)) errs.push(`INVALID_TIER: graph ${g.id}`);
  }
  const ids = new Set();
  for (const n of doc.nodes) {
    if (!n.id.trim()) errs.push('EMPTY_NODE_ID');
    if (ids.has(n.id)) errs.push(`DUPLICATE_NODE_ID: ${n.id}`);
    ids.add(n.id);
    if (!n.label?.trim()) errs.push(`EMPTY_LABEL: ${n.id}`);
    if (!gt.has(n.graphId)) errs.push(`UNKNOWN_GRAPH_ID: node ${n.id} -> ${n.graphId}`);
    else if (gt.get(n.graphId) !== n.tier) errs.push(`NODE_GRAPH_TIER_MISMATCH: ${n.id}`);
  }
  const eids = new Set();
  const triples = new Set();
  for (const e of doc.edges) {
    if (eids.has(e.id)) errs.push(`DUPLICATE_EDGE_ID: ${e.id}`);
    eids.add(e.id);
    if (!ids.has(e.source)) errs.push(`DANGLING_SOURCE: ${e.id}`);
    if (!ids.has(e.target)) errs.push(`DANGLING_TARGET: ${e.id}`);
    if (e.source === e.target) errs.push(`SELF_LOOP_EDGE: ${e.id}`);
    if (!e.predicate?.trim()) errs.push(`EMPTY_PREDICATE: ${e.id}`);
    const k = `${e.source}\0${e.predicate}\0${e.target}`;
    if (triples.has(k)) errs.push(`DUPLICATE_TRIPLE_EDGE: ${e.id}`);
    triples.add(k);
  }
  return errs;
}
