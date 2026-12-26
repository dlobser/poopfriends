// The paint module: strokes, dripping, rewet and dry for paint items. See CONTRACT.md, "paint".
// Everything about how paint moves is in sim.js; this file keeps it in step with the store.
import { findItem, PAINT_LIMIT } from '../core/doc.js';
import { newPaintSet } from '../core/particles.js';
import { fieldEmpty } from '../core/field.js';
import { DT, createState, attach, follow, substep, frameOf, setAll, tidy, rewet, createStroke, strokeBegin, strokeMove, strokeHold, smearRest, owes, bakeSlice, bakeAll, bakeClock } from './sim.js';

const BAKE_MS = 3.5;   // the most baking one step or one pointer event does; up to twice that when paint comes faster than it bakes

export function init(app) {
  const S = app.store, states = new Map();
  let stroke = null, target = null, clock = 0;

  const itemOf = id => { const f = findItem(S.doc, id); return f && f.item.type === 'paint' ? f.item : null; };
  /** The up-to-date simulation state of an item, or null when it is gone or has no paint. */
  function stateOf(id, item = itemOf(id)) {
    const set = S.paint.get(id); if (!set || !item) { states.delete(id); return null; }
    let st = states.get(id); if (!st) states.set(id, st = createState());
    if (attach(st, set, item) === 0) st.time = item.drip.time;
    return st;
  }
  const wetIn = id => { const st = stateOf(id); return st ? st.nw : 0; };
  /** Live blobs one item keeps; past that its oldest paint is baked. */
  const limit = () => S.doc.paint?.limit || PAINT_LIMIT.def;
  /** Others see one new version per step, however many substeps it took. */
  function publish(st) { tidy(st); if (st.moved) { st.moved = false; st.version = ++st.set.version; } }
  function touch(id, st) { tidy(st); st.moved = false; S.touchPaint(id); st.version = st.set.version; }

  /** Work on what one item owes. The part of a smear that baked paint has not followed yet comes first, or fresh baked paint would get it twice. */
  function bakeSome(id, st, item, ms) {
    if (!owes(st, limit())) return 0;
    if (stroke && id === target) smearRest(stroke, st, item);
    return bakeSlice(st, limit(), ms * Math.min(2, Math.max(1, st.set.n / limit() - 0.25)));
  }
  /** The same from a pointer event. Several of them can come in one frame: they share one slice, unless paint is laid faster than that bakes. */
  function bakeInStroke(st, item) { if (st.set.n > limit() * 1.25 || performance.now() - bakeClock.end > 6) bakeSome(target, st, item, BAKE_MS); }

  /** n substeps, then baking for `ms` milliseconds in all (Infinity: until nothing is owed). */
  function advanceBy(n, ms) {
    if (stroke && !stateOf(target)) stroke = target = null;
    const run = [];
    for (const id of S.paint.keys()) {
      const item = itemOf(id), st = item && stateOf(id, item); if (!st || (!st.nw && id !== target && !owes(st, limit()))) continue;
      follow(st, item); run.push({ id, item, st, f: frameOf(item), was: st.nw > 0 || st.moved || st.owe });
    }
    for (let k = 0; k < n; k++) {
      let busy = !!stroke;
      for (const r of run) {
        if (stroke && r.id === target) strokeHold(stroke, r.st, r.item);
        substep(r.st, r.f); if (r.st.nw) busy = true;
        if (ms === Infinity && (k & 31) === 31) bakeSome(r.id, r.st, r.item, ms);
      }
      if (!busy) break;
    }
    const end = performance.now() + ms;
    for (const r of run) { const left = end - performance.now(); if (left > 0) bakeSome(r.id, r.st, r.item, left); }
    for (const r of run) if (!r.st.nw && r.was && r.id !== target && !owes(r.st, limit())) touch(r.id, r.st); else publish(r.st);
  }

  const api = {
    get active() { if (stroke) return true; for (const id of S.paint.keys()) { const st = stateOf(id); if (st && (st.nw || owes(st, limit()))) return true; } return false; },
    step(dt) {
      if (!(dt > 0)) return;
      clock += Math.min(dt, 0.25); const n = Math.floor(clock / DT + 1e-6);
      clock = Math.max(0, clock - n * DT); advanceBy(n, BAKE_MS);
    },
    advance(seconds) { const n = Math.round(Math.max(0, seconds) / DT); if (n) advanceBy(n, Infinity); app.requestRender?.(); },

    begin(itemId, brush, x, y, pressure = 1) {
      if (stroke) api.end();
      const item = itemOf(itemId); if (!item) return false;
      if (!S.paint.has(itemId)) S.paint.set(itemId, newPaintSet());
      const st = stateOf(itemId, item); if (st.nw) follow(st, item);
      stroke = createStroke(brush, x, y, pressure, st.set.n); target = itemId;
      strokeBegin(stroke, st, item); bakeInStroke(st, item); publish(st); app.requestRender?.(); return true;
    },
    move(x, y, pressure = 1, dt = 1 / 60) {
      if (!stroke) return; const item = itemOf(target), st = stateOf(target, item); if (!st) { stroke = target = null; return; }
      strokeMove(stroke, st, item, x, y, pressure, dt); bakeInStroke(st, item); publish(st); app.requestRender?.();
    },
    end() {
      if (!stroke) return; const id = target, k = stroke, item = itemOf(id); stroke = target = null; const st = stateOf(id, item); if (st) { smearRest(k, st, item); touch(id, st); }
      app.requestRender?.();
    },

    /** Returns how many blobs run again (0 = nothing done, no undo step). Baked paint has set for good. */
    rewet(itemId, seconds, opts = {}) {
      const item = itemOf(itemId), st = stateOf(itemId, item); if (!st || !st.set.n) return 0;
      const sec = seconds == null ? item.drip.time : +seconds, fr = opts && opts.fraction != null ? Math.min(1, +opts.fraction) : 1;
      if (!item.drip.on || !(sec > 0) || !(fr > 0)) return 0;
      S.checkpointPaint('Rewet paint', [itemId]); st.time = item.drip.time; const n = rewet(st, sec, fr); touch(itemId, st); app.requestRender?.(); return n;
    },
    dry(itemId = null) {
      const ids = (itemId == null ? [...S.paint.keys()] : [itemId]).filter(id => wetIn(id) > 0); if (!ids.length) return 0;
      S.checkpointPaint('Dry paint', ids); let n = 0;
      for (const id of ids) { const st = stateOf(id); n += setAll(st); touch(id, st); }
      app.requestRender?.(); return n;
    },
    wetCount(itemId = null) { if (itemId != null) return wetIn(itemId); let n = 0; for (const id of S.paint.keys()) n += wetIn(id); return n; },

    /** Fold every set blob into baked paint now, as one undo step. Returns how many (0 = nothing done, no undo step). */
    bake(itemId = null) {
      const ids = (itemId == null ? [...S.paint.keys()] : [itemId]).filter(id => { const st = stateOf(id); if (st) tidy(st); return st && st.set.n > st.nw; }); if (!ids.length) return 0;
      if (stroke && ids.includes(target)) smearRest(stroke, stateOf(target), itemOf(target));
      S.checkpointPaint('Bake paint', ids); let n = 0;
      for (const id of ids) { const st = stateOf(id); n += bakeAll(st); touch(id, st); }
      app.requestRender?.(); return n;
    },
    stats(itemId = null) {
      const o = { live: 0, wet: 0, baked: false };
      for (const id of itemId == null ? S.paint.keys() : [itemId]) { const st = stateOf(id); if (!st) continue; tidy(st); o.live += st.set.n; o.wet += st.nw; if (!fieldEmpty(st.set.baked)) o.baked = true; }
      return o;
    },
  };
  return api;
}
