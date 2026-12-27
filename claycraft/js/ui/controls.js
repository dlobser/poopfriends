// Reusable controls. Each builder returns { el, refresh }: refresh() reads the value again and never touches a control
// that is being typed in or dragged. `get` may return MIXED when the selected things disagree.
// `set(value, opts)`: opts.coalesce is given while dragging, so a whole drag is one undo step.
import { el, clamp, round, focused, readJSON, writeJSON, setText } from './util.js';
import { TRACK, toTrack, fromTrack, toLog, fromLog } from './calc.js';
import { toggleColour } from './colour.js';
import { ICONS } from './icons.js';
import { LIMITS } from '../core/doc.js';

export const MIXED = Symbol('mixed');
let store = null, seq = 0;
export function bindStore(s) { store = s; }
/** What may be typed into a slider's number box, from the document's own table of hard limits (core/doc.js LIMITS): { lo, hi } to spread into a slider's options.
 *  The slider's ends (min, max) stay where they are useful; a typed number may go past them, and it is kept. */
export const typed = k => ({ lo: LIMITS[k][0], hi: LIMITS[k][1] });

/** The common value of a list, or MIXED. */
export function common(list, fn) { if (!list.length) return undefined; const a = fn(list[0]); for (let i = 1; i < list.length; i++) if (fn(list[i]) !== a) return MIXED; return a; }

const val = v => typeof v === 'function' ? v() : v;
const decimalsOf = step => { const s = String(step), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };

export function row(label, title, ...controls) {
  const lbl = el('label', { class: 'lbl', text: label });
  return { el: el('div', { class: 'row', title }, [lbl, el('div', { class: 'ctl' }, controls)]), lbl };
}
function name(input, label) { input.setAttribute('aria-label', label); return input; }

/**
 * Slider and number box.
 * opts: min, max (the slider's ends), lo, hi (what may be typed; default min, max; see typed() above), step, pow (> 1 gives more room to small values),
 *       log (a logarithmic track; min must be above 0),
 *       late (a drag shows the number and sets the value once, when it ends: for what is costly or cannot be taken back halfway),
 *       def (double-click on the label: a value or a function), title, auto (adds an Auto checkbox: ticked = null), range: false leaves the slider out,
 *       enabled() (false: greyed out), gap (values between -gap and gap do not exist: the arrow keys step across them).
 */
export function slider(label, get, set, opts = {}) {
  const { step = 0.01, pow = 1, title = '', auto = false } = opts, key = 'ctl' + ++seq, dec = decimalsOf(step);
  const min = () => val(opts.min ?? 0), max = () => val(opts.max ?? 1), lo = () => val(opts.lo ?? opts.min ?? 0), hi = () => val(opts.hi ?? opts.max ?? 1);
  const range = opts.range === false ? null : name(el('input', { type: 'range', min: 0, max: TRACK, step: 1 }), label), num = name(el('input', { type: 'number', step: 'any', class: 'num' }), label);
  const toT = v => opts.log ? toLog(v, min(), max()) : toTrack(v, min(), max(), pow), fromT = t => opts.log ? fromLog(t, min(), max(), step) : fromTrack(t, min(), max(), step, pow);
  const unit = v => opts.log && step < 1 ? Math.max(step, 10 ** (Math.floor(Math.log10(Math.max(v, step))) - 1)) : step;   // what an arrow key changes: on a logarithmic track, more for larger values
  const put = (v, o) => { if (get() !== v) set(v, o || {}); };
  const step1 = (v, d) => { let n = v + d; const g = opts.gap; if (g && Math.abs(n) < g) n = Math.abs(v) > g + 1e-3 ? Math.sign(v) * g : Math.sign(d) * g; return round(clamp(n, lo(), hi()), 6); };
  const off = () => !!opts.enabled && !opts.enabled();
  let dragging = false, lastValue = null, pending = null;
  const autoBox = auto ? name(el('input', { type: 'checkbox' }), label + ' automatic') : null;
  let past = ''; try { if (range && isFinite(lo()) && isFinite(hi()) && (lo() < min() || hi() > max())) past = `${title ? '\n' : ''}Type a number to go past the slider: ${lo()} to ${hi()}.`; } catch { /* ends that depend on a document that is not there yet */ }
  const r = row(label, title + past + (opts.def !== undefined ? `${title || past ? '\n' : ''}Double-click the label for the default.` : ''),
    auto ? el('label', { class: 'auto-box', title: opts.autoTitle }, [autoBox, el('span', { text: 'Auto' })]) : null, range, num);

  if (range) {
    const end = () => { if (!dragging) return; dragging = false; if (pending !== null) { const v = pending; pending = null; put(v); } range.blur(); removeEventListener('pointerup', later, true); removeEventListener('pointercancel', later, true); store.endGesture(); refresh(); };
    const later = () => setTimeout(end, 0);
    range.addEventListener('pointerdown', e => { if (e.button || range.disabled) return; dragging = true; store.beginGesture(key); addEventListener('pointerup', later, true); addEventListener('pointercancel', later, true); });
    range.addEventListener('input', () => { const v = fromT(+range.value); num.value = String(v); if (opts.late && dragging) pending = v; else put(v, { coalesce: key }); });
    range.addEventListener('change', end);
    range.addEventListener('keydown', e => {                       // the arrow keys move by one step of the value, not of the track
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); const v = get(); if (typeof v !== 'number') return;
      put(step1(v, d * unit(v) * (e.shiftKey ? 10 : 1)), { coalesce: key }); refresh();
    });
  }
  num.addEventListener('change', () => { if (num.value !== '' && isFinite(+num.value)) { put(clamp(+num.value, lo(), hi())); const v = get(); if (typeof v === 'number') show(v); } });   // the box shows at once what was kept: a number past the slider's ends stays, one past the hard limits lands on the limit
  num.addEventListener('blur', () => refresh());
  num.addEventListener('focus', () => num.select());
  num.addEventListener('keydown', e => {
    if (e.key === 'Enter') num.blur();
    else if (e.key === 'Escape') { show(get()); num.blur(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); const v = num.value === '' ? get() : +num.value; if (typeof v === 'number') { const n = step1(v, (e.key === 'ArrowUp' ? 1 : -1) * unit(v) * (e.shiftKey ? 10 : 1)); put(n, { coalesce: key }); show(n); }
    } else return;
    e.stopPropagation();
  });
  if (autoBox) autoBox.addEventListener('change', () => put(autoBox.checked ? null : clamp(lastValue ?? opts.autoStart ?? min(), lo(), hi())));
  if (opts.def !== undefined) r.lbl.addEventListener('dblclick', () => { if (off() || r.lbl.closest('fieldset:disabled')) return; put(val(opts.def)); refresh(); });

  const show = v => { num.value = typeof v === 'number' ? String(round(v, Math.max(dec, 2))) : ''; };
  function refresh() {
    const v = get(), mixed = v === MIXED, none = v === null || v === undefined, no = off();
    r.el.classList.toggle('off', no);
    if (typeof v === 'number') lastValue = v;
    if (autoBox) { autoBox.disabled = no; autoBox.indeterminate = mixed; autoBox.checked = !mixed && none; }
    if (range) { range.disabled = none || no; range.classList.toggle('mixed', mixed); if (!dragging && typeof v === 'number') { const t = String(Math.round(toT(v))); if (range.value !== t) range.value = t; } }
    num.disabled = none || no; num.placeholder = mixed ? 'mixed' : none && auto ? 'auto' : '';
    if (!focused(num)) show(pending ?? v);
  }
  return { el: r.el, refresh, setLabel: s => setText(r.lbl, s) };
}

export function textInput(label, get, set, { title } = {}) {
  const inp = name(el('input', { type: 'text', spellcheck: 'false' }), label), r = row(label, title, inp);
  const refresh = () => { if (focused(inp)) return; const v = get(); inp.placeholder = v === MIXED ? 'mixed' : ''; inp.value = v === MIXED ? '' : v ?? ''; };
  inp.addEventListener('change', () => { const v = inp.value.trim(); if (v && v !== get()) set(v); });
  inp.addEventListener('blur', refresh);
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); else if (e.key === 'Escape') { const v = get(); inp.value = v === MIXED ? '' : v ?? ''; inp.blur(); } });
  return { el: r.el, refresh, input: inp };
}

/** A swatch that opens the colour popover (colour.js). opts.nullable adds a checkbox: off = null. opts.start() gives the colour to begin with when it is switched on. */
export function colorInput(label, get, set, { title, nullable = false, nullTitle, start } = {}) {
  const key = 'ctl' + ++seq, fill = el('span', { class: 'color-fill' }), tag = el('span', { class: 'color-text' });
  const btn = name(el('button', { class: 'color-btn', 'aria-haspopup': 'dialog', onclick: () => toggleColour(btn, { label, key, get, start, set: (v, o) => { set(v, o); refresh(); } }) }, fill), label);
  const on = nullable ? name(el('input', { type: 'checkbox', title: nullTitle }), label + ' on') : null, r = row(label, title, on, btn, tag);
  let shown = '#7f7f7f';
  if (on) on.addEventListener('change', () => set(on.checked ? (start && start()) || shown : null, {}));
  const refresh = () => {
    const v = get(), mixed = v === MIXED, none = v === null || v === undefined;
    if (on) { on.indeterminate = mixed; on.checked = !mixed && !none; btn.disabled = none; }
    btn.classList.toggle('mixed', mixed); setText(tag, mixed ? 'mixed' : none ? '' : v);
    const c = mixed ? '#7f7f7f' : none ? (start && start()) || '#7f7f7f' : v; if (shown !== c || !fill.style.background) fill.style.background = shown = c;
  };
  return { el: r.el, refresh };
}

/** options: array (or a function returning one) of { value, label }. */
export function selectInput(label, options, get, set, { title } = {}) {
  const s = name(el('select'), label), r = row(label, title, s); let sig = '';
  const refresh = () => {
    const v = get(), list = val(options), k = list.map(o => o.value + '\n' + o.label).join('\n') + (v === MIXED);
    if (k !== sig) { sig = k; s.replaceChildren(...(v === MIXED ? [el('option', { value: '__mixed', text: 'mixed', disabled: true })] : []), ...list.map(o => el('option', { value: o.value, text: o.label }))); }
    s.value = v === MIXED ? '__mixed' : v ?? '';
  };
  s.addEventListener('change', () => { const v = s.value; s.blur(); if (v !== get()) set(v, {}); });
  return { el: r.el, refresh };
}

export function checkInput(label, get, set, { title, enabled } = {}) {
  const c = name(el('input', { type: 'checkbox' }), label), r = row(label, title, c);
  c.addEventListener('change', () => set(c.checked, {}));
  return { el: r.el, refresh: () => { const v = get(); c.indeterminate = v === MIXED; c.checked = v === true; if (enabled) { c.disabled = !enabled(); r.el.classList.toggle('off', c.disabled); } } };
}

/** Segmented choice. options: [{ value, label, title }]. label may be empty. */
export function segs(label, options, get, set, { title } = {}) {
  const btns = options.map(o => el('button', { class: 'seg', text: o.label, title: o.title, onclick: () => { if (get() !== o.value) set(o.value, {}); } }));
  const box = el('div', { class: 'segs', role: 'group', 'aria-label': label || title }, btns);
  return { el: label ? row(label, title, box).el : box, refresh: () => { const v = get(); options.forEach((o, i) => { const on = v === o.value; btns[i].classList.toggle('on', on); btns[i].setAttribute('aria-pressed', on); }); } };
}

/** A button whose disabled state (and switched-on state) follows functions. */
export function button(label, title, run, { enabled, on, cls = '', icon } = {}) {
  const b = el('button', { class: (icon ? 'icon ' : '') + cls, title, onclick: run, 'aria-label': icon ? title : null, ...(icon ? { html: ICONS[icon] } : { text: label }) });
  return { el: b, refresh: () => { if (enabled) b.disabled = !enabled(); if (on) { const v = !!on(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } } };
}
export function buttonRow(...btns) { return { el: el('div', { class: 'row buttons' }, btns.map(b => b.el)), refresh: () => btns.forEach(b => b.refresh()) }; }
export function when(ctl, shown) { return { el: ctl.el, refresh: () => { const s = shown(); ctl.el.hidden = !s; if (s) ctl.refresh(); } }; }

// ---- collapsible sections that remember whether they are open ----
const SKEY = 'claycraft.sections';
let states = null;
/** opts: open (default state), actions (elements at the right of the heading), shown(), enabled(), title() */
export function section(key, title, controls, { open = true, actions = [], shown, enabled, heading, cls = '' } = {}) {
  states = states || readJSON(SKEY, {});
  let isOpen = typeof states[key] === 'boolean' ? states[key] : open;
  const text = el('span', { class: 'sec-title', text: title }), head = el('button', { class: 'sec-toggle', html: ICONS.arrow }); head.append(text);
  const body = el('fieldset', { class: 'sec-body' }, controls.map(c => c.el || c));
  const box = el('section', { class: 'sec ' + cls, 'data-section': key }, [el('div', { class: 'sec-head' }, [head, ...actions.map(a => a.el || a)]), body]);
  const apply = () => { box.classList.toggle('closed', !isOpen); head.setAttribute('aria-expanded', isOpen); body.hidden = !isOpen; };
  const refresh = () => {
    if (shown) { const s = !!shown(); box.hidden = !s; if (!s) return; }
    if (heading) setText(text, heading());
    for (const a of actions) if (a.refresh) a.refresh();
    if (!isOpen) return;
    if (enabled) body.disabled = !enabled();
    for (const c of controls) if (c.refresh) c.refresh();
  };
  head.addEventListener('click', () => { isOpen = !isOpen; states[key] = isOpen; writeJSON(SKEY, states); apply(); refresh(); });
  apply();
  return { el: box, refresh, body };
}
