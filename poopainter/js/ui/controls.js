// Tiles, squishy sliders and the hover / long-press labels.
import { h, clamp } from './dom.js';
import { icon } from './icons.js';

/** A pad of clay with a picture on it. */
export function tile(id, label, onclick, o = {}) {
  return h('button', {
    type: 'button', class: 'pf-btn pp-tile ' + (o.cls || ''), 'aria-label': label, 'data-tip': label,
    'data-blurb': o.blurb, 'data-key': o.key, html: o.html || icon(id), onclick,
  });
}

/**
 * A fat slider: paste in a groove with a rubber ball on it. It lies down or stands up by itself:
 * whichever way its groove is longer is the way it slides.
 * o: {label, get, set, say(v) -> words, step, onInput}
 */
export function slider(ui, o) {
  const ball = h('span', { class: 'pp-ball' });
  const groove = h('div', {
    class: 'pp-groove', role: 'slider', tabindex: '0', 'aria-label': o.label,
    'aria-valuemin': '0', 'aria-valuemax': '100',
  }, h('span', { class: 'pp-paste' }), ball);
  const words = h('span', { class: 'pp-say' });
  const el = h('div', { class: 'pp-slider ' + (o.cls || '') }, h('div', { class: 'pp-slabel' }, h('b', null, o.label), words), groove);
  let last = 0, lastT = 0, squishTimer = 0, tick = -1;

  const refresh = () => {
    const v = clamp(o.get());
    el.style.setProperty('--v', v.toFixed(4));
    const w = o.say ? o.say(v) : '';
    words.textContent = `${w} ${Math.round(v * 100)}`;
    groove.setAttribute('aria-valuenow', Math.round(v * 100));
    groove.setAttribute('aria-valuetext', w || Math.round(v * 100) + ' percent');
  };
  const put = (v) => {
    v = clamp(v);
    const t = Math.floor(v * 10);
    if (t !== tick) { tick = t; ui.sfx('tick', { pitch: 0.7 + v * 0.8, gain: 0.5 }); }
    o.set(v);
  };
  const fromEvent = (e) => {
    const r = groove.getBoundingClientRect();
    const upright = r.height > r.width, pad = 14;
    const v = upright ? 1 - (e.clientY - r.top - pad) / (r.height - pad * 2) : (e.clientX - r.left - pad) / (r.width - pad * 2);
    // the ball flattens in the direction it is thrown, then settles
    const now = performance.now(), speed = Math.abs(clamp(v) - last) / Math.max(8, now - lastT) * 1000;
    last = clamp(v); lastT = now;
    const k = clamp(speed * 0.16, 0, 0.45);
    ball.style.setProperty('--sx', upright ? 1 - k * 0.6 : 1 + k);
    ball.style.setProperty('--sy', upright ? 1 + k : 1 - k * 0.6);
    clearTimeout(squishTimer);
    squishTimer = setTimeout(() => { ball.style.removeProperty('--sx'); ball.style.removeProperty('--sy'); }, 60);
    put(v);
  };
  groove.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    try { groove.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    groove.classList.add('held');
    last = clamp(o.get()); lastT = performance.now();
    fromEvent(e);
  });
  groove.addEventListener('pointermove', (e) => { if (groove.classList.contains('held')) fromEvent(e); });
  const up = () => groove.classList.remove('held');
  groove.addEventListener('pointerup', up);
  groove.addEventListener('pointercancel', up);
  groove.addEventListener('lostpointercapture', up);
  groove.addEventListener('keydown', (e) => {
    const s = e.shiftKey ? 0.1 : 0.02, v = o.get();
    const to = { ArrowRight: v + s, ArrowUp: v + s, ArrowLeft: v - s, ArrowDown: v - s, Home: 0, End: 1, PageUp: v + 0.1, PageDown: v - 0.1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation();
    put(to);
  });
  el.addEventListener('wheel', (e) => { // a wheel over a slider turns the slider, not the panel
    if (!groove.contains(e.target)) return;
    e.preventDefault(); put(o.get() - Math.sign(e.deltaY) * 0.03);
  }, { passive: false });
  refresh();
  return { el, refresh, groove };
}

/** One of several: a row of tiles acting as radio buttons. options: [{id, label, blurb, html}] */
export function radios(ui, { label, options, get, set, cls = '' }) {
  const btns = options.map((op) => h('button', {
    type: 'button', role: 'radio', class: 'pf-btn pp-tile', 'aria-label': op.label, 'data-tip': op.label, 'data-blurb': op.blurb, 'data-key': op.key,
    html: op.html, onclick: () => { ui.sfx('click'); set(op.id); },
  }));
  const el = h('div', { class: 'pf-seg pp-radios ' + cls, role: 'radiogroup', 'aria-label': label }, btns);
  el.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const i = (btns.indexOf(document.activeElement) + d + btns.length) % btns.length;
    btns[i].focus(); btns[i].click();
  });
  const refresh = () => {
    const v = get(); let any = false;
    btns.forEach((b, i) => { const on = options[i].id === v; any = any || on; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    if (!any) btns[0].tabIndex = 0;
  };
  refresh();
  return { el, refresh, btns };
}

/** Labels: hover with a mouse, hold with a finger. Works for anything with data-tip. */
export function createTips(ui) {
  const name = h('b'), key = h('kbd', { class: 'pf-key' }), blurb = h('span');
  const el = h('div', { class: 'pf-toast pur pp-tip', 'aria-hidden': 'true' }, h('div', null, name, key), blurb);
  ui.root.append(el);
  let timer = 0, hideTimer = 0, held = null, down = null;

  function show(t, ms) {
    name.textContent = t.dataset.tip;
    const k = ui.pad && ui.pad.pointing ? t.dataset.pad : t.dataset.key; // a controller's button, for whoever holds one
    key.textContent = k || ''; key.hidden = !k;
    blurb.textContent = t.dataset.blurb || ''; blurb.hidden = !t.dataset.blurb;
    el.classList.add('on');
    const r = t.getBoundingClientRect(), W = innerWidth, H = innerHeight, w = el.offsetWidth, hh = el.offsetHeight, g = 9;
    // beside things on the side rails, above things at the bottom, below everything else
    let x, y;
    if (r.right < W * 0.22 && !ui.is('port')) { x = r.right + g; y = r.top + r.height / 2 - hh / 2; }
    else if (r.left > W * 0.72 && r.top > 64 && !ui.is('port')) { x = r.left - w - g; y = r.top + r.height / 2 - hh / 2; }
    else { x = r.left + r.width / 2 - w / 2; y = r.top - hh - g > 6 && (r.top > H * 0.3) ? r.top - hh - g : r.bottom + g; }
    el.style.transform = `translate(${Math.round(clamp(x, 6, Math.max(6, W - w - 6)))}px, ${Math.round(clamp(y, 6, Math.max(6, H - hh - 6)))}px)`;
    clearTimeout(hideTimer);
    if (ms) hideTimer = setTimeout(hide, ms);
  }
  const hide = () => { clearTimeout(timer); el.classList.remove('on'); };

  ui.root.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const t = e.target.closest('[data-tip]');
    if (!t) return hide();
    clearTimeout(timer);
    timer = setTimeout(() => t.isConnected && show(t), el.classList.contains('on') ? 40 : 380);
  });
  ui.root.addEventListener('pointerleave', hide);
  ui.root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('[data-tip]');
    hide(); held = null; down = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
    if (t && down) timer = setTimeout(() => { held = t; show(t, 3200); }, 420);
  });
  ui.root.addEventListener('pointermove', (e) => { // scrolling the rail is not a long press
    if (down && !held && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) clearTimeout(timer);
  });
  const end = () => { if (!held) clearTimeout(timer); down = null; };
  ui.root.addEventListener('pointerup', end);
  ui.root.addEventListener('pointercancel', () => { clearTimeout(timer); down = null; });
  // holding asks "what is this?"; letting go must not press it
  ui.root.addEventListener('click', (e) => {
    if (held && held.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
    held = null;
  }, true);
  ui.root.addEventListener('focusin', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t && t.matches(':focus-visible')) show(t, 2600);
  });
  ui.root.addEventListener('focusout', hide);
  return { show, hide };
}
