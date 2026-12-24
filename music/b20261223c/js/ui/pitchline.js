// A pitch line: one note's pitch control, laid out as one straight row with the character itself in
// the middle as its home note (pitch 0) and as many rungs below it (left, cool colours, shorter bars)
// as above it (right, warm colours, taller bars). Used by the picker (one line for every note in the
// plate) and by the note settings strip (js/tools/notestrip.js).
//
// Where the row is wider than its box (nine finger-wide targets do not fit a phone's pop-up), the
// rungs scroll sideways inside their own strip, which starts centred on the note's pitch, and each
// edge with more beyond it fades out under a little arrow (edgeHints below). A scrolling
// strip takes taps only (a finger that moves is scrolling it); one that fits also lets a finger slide
// along the rungs, and one slide is one change.
//
//   pitchLine(app, inst)                  -> .pline[data-inst] element
//   showPitch(line, pitch, { tweaked })   light the rung (or the home head) that is the note's pitch
//   centrePitch(line)                     scroll the strip so the lit rung is in the middle
//   wirePitchLines(box, set, opts)        taps and slides on every line inside `box`:
//                                         set(line, pitch, first) changes the note; `first` is true
//                                         for the first change of a gesture (an undo step starts there).
//                                         opts.tapOnly: the lines sit in something that scrolls itself
//                                         (the settings strip), so only taps count
//   edgeHints(el, { axis, host })         fades and arrows on the edges of anything that scrolls

import { headBox, instLabel } from './sticker.js';
import { LADDER, pitchColor, clampRung, noteBadge } from '../tools/glyphs.js';

export function pitchLine(app, inst) {
  const line = document.createElement('div');
  line.className = 'pline';
  line.dataset.inst = inst.id;
  const strip = document.createElement('div');
  strip.className = 'pl-strip';
  const n = LADDER.max - LADDER.min;
  for (let p = LADDER.min; p <= LADDER.max; p++) {
    const b = document.createElement('button');
    b.dataset.p = p;
    if (p === 0) {
      b.className = 'rung home';
      b.setAttribute('aria-label', `Home note of the ${instLabel(app, inst)}`);
      b.append(headBox(app, inst));
    } else {
      b.className = 'rung';
      b.style.setProperty('--pc', pitchColor(p));
      b.style.setProperty('--h', ((p - LADDER.min) / n).toFixed(3));       // a xylophone: short and low on the left
      b.setAttribute('aria-label', `${Math.abs(p)} ${p > 0 ? 'higher' : 'lower'}`);
      b.append(document.createElement('i'));
    }
    if (p) b.classList.add(p < 0 ? 'lo' : 'hi');          // (the home rung is .home: never .mid, the board's own layout class)
    strip.append(b);
  }
  line.append(strip);
  edgeHints(strip, { host: line });
  return line;
}

// Hints that something scrolls: while there is more to see one way, that edge of the scroller fades
// out and its host shows a little arrow pointing there (css/tools.css: .hs-x / .hs-y on the scroller,
// .hint-x / .hint-y on the host; both get .more-a (more left / above) and .more-b (more right / below)).
// The scroller re-checks itself when it scrolls or changes size; call el._hints() after changing what
// is in it.
export function edgeHints(el, { axis = 'x', host = el.parentElement } = {}) {
  el.classList.add(`hs-${axis}`);
  host.classList.add(`hint-${axis}`);
  const upd = () => {
    const x = axis === 'x';
    const pos = x ? el.scrollLeft : el.scrollTop;
    const max = x ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    const a = max > 3 && pos > 1, b = max > 3 && pos < max - 1;     // (a few pixels of a ring sticking out are not more)
    for (const t of [el, host]) { t.classList.toggle('more-a', a); t.classList.toggle('more-b', b); }
  };
  el.addEventListener('scroll', upd, { passive: true });
  if (globalThis.ResizeObserver) new ResizeObserver(upd).observe(el);
  el._hints = upd;
  return upd;
}

export function showPitch(line, pitch, { tweaked = false } = {}) {
  const at = clampRung(pitch);
  for (const r of line.firstChild.children) {
    const on = +r.dataset.p === at;
    r.classList.toggle('on', on);
    r.setAttribute('aria-pressed', on);
  }
  const home = line.querySelector('.rung.home .hd');
  const has = home?.querySelector('.nb');
  if (tweaked && !has) home.append(noteBadge());
  else if (!tweaked && has) has.remove();
  line.dataset.p = at;
}

export function centrePitch(line) {
  const strip = line.firstChild, r = strip.querySelector('.rung.on') ?? strip.querySelector('.rung.home');
  if (r && strip.scrollWidth > strip.clientWidth + 1) strip.scrollLeft = r.offsetLeft + r.offsetWidth / 2 - strip.clientWidth / 2;
  strip._hints?.();
}

export function wirePitchLines(box, set, { tapOnly = false } = {}) {
  let slide = null;          // { pid, line, moved }
  const scrolls = (line) => tapOnly || line.firstChild.scrollWidth > line.firstChild.clientWidth + 1;
  box.addEventListener('pointerdown', (e) => {
    const rung = e.target.closest('.rung');
    if (!rung || e.button > 0) return;
    const line = rung.closest('.pline');
    if (scrolls(line)) { slide = null; return; }           // the click sets it, unless the finger scrolls
    slide = { pid: e.pointerId, line, moved: false, down: rung };
    slide.moved = !!set(line, +rung.dataset.p, true);
  });
  addEventListener('pointermove', (e) => {
    if (!slide || e.pointerId !== slide.pid) return;
    const rung = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rung');
    if (!rung || rung.closest('.pline') !== slide.line || rung.classList.contains('on')) return;
    if (set(slide.line, +rung.dataset.p, !slide.moved)) slide.moved = true;
  });
  const end = (e) => { if (slide && e.pointerId === slide.pid) slide.ended = performance.now(); };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', (e) => { if (slide && e.pointerId === slide.pid) slide = null; });
  box.addEventListener('click', (e) => {
    const rung = e.target.closest('.rung');
    if (!rung) return;
    const line = rung.closest('.pline');
    // a press that already set it (a line that does not scroll): the click that follows is not another change
    if (slide && slide.line === line && slide.ended && performance.now() - slide.ended < 600 && e.detail !== 0) { slide = null; return; }
    slide = null;
    set(line, +rung.dataset.p, true);
  });
}
