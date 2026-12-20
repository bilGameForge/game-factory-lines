// Shared helpers for adapters: id/time normalisation, scrubbing, deterministic event construction.
import { deterministicUlid, isoZ } from '../ulid.mjs';

/** Lowercase entity id `^[a-z][a-z0-9_.-]{0,127}$` from arbitrary text. */
export function slug(text, fallback = 'x') {
  let s = String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/^[a-z]/.test(s)) s = s ? `${fallback}-${s}` : fallback;
  return s.slice(0, 128).replace(/-+$/, '') || fallback;
}

/** Removes absolute home-directory prefixes and hostnames-looking user paths from free text. */
export function scrub(text, max = 4000) {
  if (text === undefined || text === null) return undefined;
  let s = String(text)
    .replace(/(?:\/home|\/Users)\/[^/\s'"]+/g, '~')
    .replace(/[A-Za-z]:\\Users\\[^\\\s'"]+/g, '~');
  if (s.length > max) s = `${s.slice(0, max - 1)}…`;
  return s;
}

/** epoch seconds (float) or ms, ISO strings with Z / +hh:mm / +hhmm -> epoch ms; NaN if unparseable. */
export function toMs(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v < 1e11 ? v * 1000 : v) : NaN;
  if (typeof v !== 'string') return NaN;
  const fixed = v.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  const ms = Date.parse(fixed);
  return Number.isNaN(ms) ? NaN : ms;
}

/** Makes ms strictly increasing per writer so deterministic ids sort in source order. */
export function strictClock() {
  let prev = -1;
  return (ms) => {
    prev = ms > prev ? ms : prev + 1;
    return prev;
  };
}

export function parseJsonl(text) {
  const rows = [];
  const bad = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    try {
      const v = JSON.parse(raw);
      if (v && typeof v === 'object' && !Array.isArray(v)) rows.push({ line: i + 1, raw, row: v });
      else bad.push(i + 1);
    } catch {
      bad.push(i + 1);
    }
  });
  return { rows, bad };
}

/** Build a flx.event with a deterministic ULID from (ms, seed). Drops undefined fields. */
export function makeEvent({ ms, seed, factory, type, actor, ...rest }) {
  const ev = { flx: 1, kind: 'flx.event', id: deterministicUlid(ms, seed), t: isoZ(ms), factory, ...rest, actor, type };
  for (const k of Object.keys(ev)) if (ev[k] === undefined) delete ev[k];
  if (ev.data) {
    for (const k of Object.keys(ev.data)) if (ev.data[k] === undefined || ev.data[k] === null) delete ev.data[k];
    if (Object.keys(ev.data).length === 0) delete ev.data;
  }
  return ev;
}

export const sortEvents = (events) => events.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Group events per writer name for file output. */
export function byWriter(eventsWithWriter) {
  const m = new Map();
  for (const { writer, ev } of eventsWithWriter) {
    if (!m.has(writer)) m.set(writer, []);
    m.get(writer).push(ev);
  }
  return m;
}
