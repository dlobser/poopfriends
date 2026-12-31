// The rows a drawer is made of. Each knows how to read the card again (refresh), so a drag on the card moves the slider too.
import { PALETTE } from '../core/catalog.js';
import { el } from './dom.js';

export function createControls() {
  let all = []; const add = (f) => { all.push(f); try { f(); } catch { /* the thing it is about has gone */ } };
  const C = {
    clear() { all = []; }, refresh() { for (const f of all) try { f(); } catch { /* as above */ } }, watch: add,
    row: (label, ...kids) => el('div.row', {}, el('span.pf-label', {}, label), ...kids),
    slider(label, { min, max, step = 0.01, get, set, done, col = 'pink' }) {
      const i = el('input.pf-slider.' + col, { type: 'range', min, max, step, 'aria-label': label, oninput: () => { held = true; set(+i.value); }, onchange: () => { held = false; done?.(); } }); let held = false;
      add(() => { if (!held) i.value = get(); }); return el('label.row', {}, el('span.pf-label', {}, label), i);
    },
    toggle(label, { get, set }) { const b = el('button.pf-toggle', { 'aria-label': label, onclick: () => { set(!get()); C.refresh(); } }); add(() => b.setAttribute('aria-pressed', String(!!get()))); return el('div.row.tog', {}, el('span.pf-label', {}, label), b); },
    /** opts: [[value, words], ...] */
    seg(label, opts, { get, set }) { const bs = opts.map(([v, w]) => el('button.pf-btn', { onclick: () => { set(v); C.refresh(); } }, w)), s = el('div.pf-seg', { role: 'group', 'aria-label': label || '' }, bs); add(() => { const v = get(); bs.forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === v))); }); return label ? el('div.row.segs', {}, el('span.pf-label', {}, label), s) : s; },
    /** a line of clay beads. none: words for "no colour of its own" */
    colors(label, { get, set, list = PALETTE, none, done }) {
      const beads = [], box = el('div.beads', { role: 'group', 'aria-label': label });
      if (none) { const b = el('button.bead.none', { title: none, 'aria-label': none, onclick: () => { set(null); C.refresh(); } }); beads.push([null, b]); box.append(b); }
      const any = el('input', { type: 'color', 'aria-label': 'Any colour', oninput: () => { set(any.value.toUpperCase(), true); C.refresh(); }, onchange: () => done?.() }), anyB = el('label.bead.any', { title: 'Any colour' }, any); box.append(anyB);
      for (const c of [...new Set(list)]) { const b = el('button.bead', { title: c, 'aria-label': 'Colour ' + c, style: { '--c': c }, onclick: () => { set(c); C.refresh(); } }); beads.push([c.toUpperCase(), b]); box.append(b); }
      add(() => { const v = get(), V = v ? v.toUpperCase() : null; let hit = false; for (const [c, b] of beads) { const on = c === V; hit ||= on; b.classList.toggle('on', on); } anyB.classList.toggle('on', !hit && !!V); if (V) any.value = V.toLowerCase(); });
      return el('div.colors', {}, label && el('span.pf-label', {}, label), box);
    },
  };
  return C;
}
