// flx.game coverage: per ActionType branch counts, status mix and gaps. See SPEC/07-game-mechanics-ontology.md.
import { bundledRegistry } from './vocab.mjs';

/** Gap codes: OFFENSE_NO_COUNTER, ABILITY_NO_TESTS, EMPTY_BRANCH (info). */
export function coverage(game, { registry = bundledRegistry() } = {}) {
  const topLevel = registry.concepts('ActionType').filter((c) => !(registry.resolve(c).def.broader || []).length);
  const branchOf = (action) => {
    for (const top of topLevel) if (registry.isA(action, top)) return top;
    return null;
  };
  const live = (a) => a.status !== 'cut';
  const gaps = [];
  const branches = topLevel.map((top) => {
    const members = game.abilities.filter((a) => branchOf(a.action) === top);
    const statuses = {};
    for (const a of members) statuses[a.status] = (statuses[a.status] || 0) + 1;
    const untested = members.filter((a) => live(a) && !(a.tests || []).length).map((a) => a.id);
    return { concept: top, label: registry.resolve(top).def.label, abilities: members.length, ids: members.map((a) => a.id), statuses, withoutTests: untested };
  });
  const byId = new Map(game.abilities.map((a) => [a.id, a]));
  for (const a of game.abilities) {
    if (!live(a)) continue;
    if (branchOf(a.action) === 'gm:action.offense') {
      const counters = (a.counters || []).map((c) => byId.get(c)).filter((c) => c && live(c));
      if (!counters.length) gaps.push({ code: 'OFFENSE_NO_COUNTER', ability: a.id, message: `offense "${a.id}" has no live defense or evasion counter` });
    }
    if (!(a.tests || []).length && ['implemented', 'tested', 'tuned'].includes(a.status)) gaps.push({ code: 'ABILITY_NO_TESTS', ability: a.id, message: `"${a.id}" is ${a.status} but has no tests` });
  }
  for (const b of branches) {
    if (!b.abilities) gaps.push({ code: 'EMPTY_BRANCH', ability: null, branch: b.concept, severity: 'info', message: `no abilities in ${b.label}` });
  }
  const unbranched = game.abilities.filter((a) => !branchOf(a.action)).map((a) => a.id);
  const byStatus = {};
  for (const a of game.abilities) byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  const liveAbilities = game.abilities.filter(live);
  const done = (st) => liveAbilities.filter((a) => st.includes(a.status)).length;
  const pct = (n) => (liveAbilities.length ? Math.round((n / liveAbilities.length) * 100) : 0);
  const modules = new Set();
  for (const a of game.abilities) for (const m of a.implementedBy || []) modules.add(m.module + (m.ref ? `#${m.ref}` : ''));
  return {
    game: game.id,
    totals: { abilities: game.abilities.length, entities: game.entities.length, byStatus, implementedPct: pct(done(['implemented', 'tested', 'tuned'])), testedPct: pct(done(['tested', 'tuned'])) },
    branches,
    unbranched,
    gaps,
    primitivesUsed: [...modules].sort(),
  };
}

/** Gaps that make `flx game coverage --strict` fail (everything except info-level). */
export const blockingGaps = (cov) => cov.gaps.filter((g) => g.severity !== 'info');
