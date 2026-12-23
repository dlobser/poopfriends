// Small DOM helpers shared by the shell and the feature modules.

// An art icon as an <svg> element, with optional extra classes.
export function iconEl(art, name, cls = '') {
  const t = document.createElement('template');
  t.innerHTML = art.iconSVG(name).trim();
  const svg = t.content.firstElementChild;
  if (svg && cls) svg.classList.add(...cls.split(' ').filter(Boolean));
  return svg;
}

// Fills a sticker button (.btn) with its face and one icon, or two for an off/on pair
// (the second shows when the matching body class is set; see app.css).
export function fillBtn(art, btn, name, onName = null) {
  const face = document.createElement('span');
  face.className = 'face';
  face.append(iconEl(art, name, onName ? 'i-a' : ''));
  if (onName) face.append(iconEl(art, onName, 'i-b'));
  btn.append(face);
  return face;
}

// Restart a one-shot CSS animation class.
export function kick(el, cls, ms = 0) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  if (ms) {
    clearTimeout(el[`_${cls}`]);
    el[`_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
  }
}

// "There is no room left on this device", as a picture: a stuffed sack under a cross and an arrow
// to the bin (throw something away). Shows for a moment over everything. Used wherever a recording,
// a photo or a band file could not be stored (blobs.put rejected, see js/core/blobs.js).
export function noRoom(art) {
  let el = document.querySelector('body > .noroom');
  if (!el) {
    el = document.createElement('div');
    el.className = 'noroom';
    el.setAttribute('role', 'alert');
    el.setAttribute('aria-label', 'There is no room left on this device. Throw something away to make room.');
    const sack = document.createElement('span');
    sack.className = 'nr-sack';
    sack.append(iconEl(art, 'sack'), iconEl(art, 'cross', 'nr-x'));
    el.append(sack, iconEl(art, 'arrowRight', 'nr-arrow'), iconEl(art, 'trash', 'nr-bin'));
    document.body.append(el);
  }
  kick(el, 'show', 3400);
}

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Take a part of the page out of play, or put it back: no taps, no keyboard focus, nothing for a
// screen reader. Where the browser knows the `inert` attribute (Safari 15.5, Firefox 112, Chrome 102)
// that does it all. Everywhere, so that the others get the same: aria-hidden, the class .is-inert
// (css/app.css: no pointer events) and, below, focus that lands inside is given straight back.
const NATIVE_INERT = typeof HTMLElement !== 'undefined' && 'inert' in HTMLElement.prototype;
let focusGuard = false;
export function setInert(el, off) {
  off = !!off;
  if (!el || el.classList.contains('is-inert') === off) return;
  if (off && el.contains(document.activeElement)) document.activeElement.blur();
  el.classList.toggle('is-inert', off);
  if (off) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');
  if (NATIVE_INERT) { el.inert = off; return; }
  if (focusGuard) return;
  focusGuard = true;
  document.addEventListener('focusin', (e) => { if (e.target.closest?.('.is-inert')) e.target.blur(); });
}
