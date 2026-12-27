// The touch layer: thumbs instead of keys and mouse. It only gathers input (main.js merges it in readInput) and lays the
// page out for a touch screen; the world never knows. Everything it adds is behind the class `touch` on <html> (touch.css),
// so with a mouse or a keyboard the page is exactly what it was.
//   left thumb   a stick that starts wherever the thumb lands (nothing is drawn before that): walk, push up = jump (or: up, for eating), down = drop faster, dive, aim down
//   right thumb  Jump; Eat, 1 and 2 are sticks too: hold = the way he faces, drag = that way
// One finger, one control: each keeps its own pointerId, so any number work together.
import { VIEW } from './consts.js';
const DEAD = 12, REACH = 44;                  // px of drag before a button has a direction; where the target is furthest out
const NEAR = 160, FAR = 440;                  // how far from him the target sits, level px
const WAIT = 7, PUFF = 6;                     // steps: a cannon waits this long for a drag before it fires straight ahead; a short tap fires this long
const STICK = 52, LEASH = 96, STEP = 8;        // how far the stick's knob goes; how far the thumb may go before the starting point comes after it; the least drag that walks (px)
const svg = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
const GLYPH = {
  jump: svg('<path d="M24 8 L40 26 H31 V39 H17 V26 H8 Z"/>'),
  eat: svg('<path d="M41 13 A19 19 0 1 0 41 35 L26 24 Z"/><circle cx="25" cy="13.500" r="2.800" class="hole"/>'),
  poop: svg('<path d="M25 5 C31 9 32 13 30 16 C36 17 38 22 35 26 C42 27 45 32 43 37 C42 41 38 42 34 42 H14 C9 42 5 40 5 35 C5 30 8 27 13 26 C10 21 13 17 18 16 C24 15 26 11 25 5 Z"/>'),
  pause: svg('<rect x="13" y="11" width="8" height="26" rx="3"/><rect x="27" y="11" width="8" height="26" rx="3"/>'),
  slots: svg('<rect x="5" y="17" width="11" height="14" rx="4"/><rect x="18.500" y="17" width="11" height="14" rx="4"/><rect x="32" y="17" width="11" height="14" rx="4"/>'),
};

export function createTouch({ stage, frame, resume }) {
  const root = document.documentElement, div = (cls, html, host) => { const e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; if (host) host.append(e); return e; };
  const layer = div('touchpad'); layer.id = 'touch'; layer.hidden = true;
  const probe = div('safeprobe', '', stage);                       // its padding is the notch and the home bar, in px
  const base = div('tstick', '<i></i>', layer), knob = base.firstElementChild, pad = div('tpad', '', layer);
  const small = (id, label, glyph) => { const b = document.createElement('button'); b.id = id; b.className = 'tsmall'; b.setAttribute('aria-label', label); b.innerHTML = glyph; layer.append(b); return b; };
  const pauseBtn = small('tpause', 'Pause', GLYPH.pause), cannonsBtn = small('tcannons', 'Your cannons', GLYPH.slots);
  const make = (name, r, html) => { const e = div('tbtn t-' + name, `<b>${html}</b>`, pad); return { name, el: e, cap: e.firstElementChild, size: r, x: 0, y: 0, r, id: null, sx: 0, sy: 0, dx: 0, dy: 0, ux: 0, uy: 0, far: NEAR, dragged: false, age: 0, puff: 0, seq: 0 }; };
  const jump = make('jump', 38, GLYPH.jump), eat = make('eat', 33, GLYPH.eat);
  const guns = [0, 1].map(i => make('fire' + (i + 1), 35, `<em>${i + 1}</em>${GLYPH.poop}<span><u></u><u></u><u></u></span>`)), btns = [jump, eat, ...guns];
  stage.append(layer);
  const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0, up: false }, look = { id: null, sx: 0, sy: 0, dx: 0, dy: 0 }, TOP = .45; let picW = 0;     // look: the finger that drags the view about; it lands in the top TOP of the glass
  let on = false, live = false, seq = 0, W = 0, H = 0, full = -1, linger = 0, lastTouch = -1e9;

  // ---- where everything goes. Run on a change of size only; nothing here is read or written per frame ----
  const put = (e, x, y) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  function layout() {
    if (!on) return;
    W = stage.clientWidth; H = stage.clientHeight; const cs = getComputedStyle(probe), px = k => parseFloat(cs[k]) || 0, sT = px('paddingTop'), sR = px('paddingRight'), sB = px('paddingBottom'), sL = px('paddingLeft');
    const uw = W - sL - sR, uh = H - sT - sB, up = VIEW.upright, wide = 16 / 9, stacked = !up && uh - uw / wide > 90;      // enough room under the picture for thumbs?
    let k = Math.max(.86, Math.min(1.2, Math.min(W, H) / 390)), w, h, x, y;
    if (up) { w = W; h = H; x = y = 0; k = Math.max(.9, Math.min(1.15, W / 340)); }                  // the picture is the whole screen
    else if (stacked) { w = uw; h = w / wide; const spare = uh - h; x = sL; y = sT + Math.max(0, (spare - 420) * .5); k = Math.max(.9, Math.min(k, (uh - (y - sT) - h - 28) / 160)); }
    else { h = Math.min(uh, uw / wide); w = h * wide; x = Math.max(sL, Math.min(W - w - sR, (W - w) * .3)); y = sT + (uh - h) / 2; }   // more of the spare width goes to the busier thumb
    picW = w; const S = root.style; S.setProperty('--fx', x + 'px'); S.setProperty('--fy', y + 'px'); S.setProperty('--fw', w + 'px');
    root.classList.toggle('stacked', stacked);
    const tall = stacked && uh - h > 420; if (tall) k = Math.max(k, Math.min(1.15, W / 340)); const right = W - sR - 12, foot = H - sB - (tall ? 30 : up ? 22 : 12);
    for (const b of btns) { b.r = b.size * k; b.el.style.width = b.el.style.height = b.r * 2 + 'px'; b.el.style.fontSize = 16 * k + 'px'; }
    const at = (b, cx, cy) => { b.x = cx; b.y = cy; put(b.el, cx - b.r, cy - b.r); };
    at(jump, right - jump.r, foot - jump.r); at(eat, jump.x - jump.r - eat.r - 12 * k, foot - eat.r - 3);
    at(guns[1], right - guns[1].r, jump.y - jump.r - guns[1].r - 10 * k); at(guns[0], guns[1].x - guns[1].r * 2 - 12 * k, guns[1].y + 5 * k);
    const edge = Math.min(eat.x - eat.r, guns[0].x - guns[0].r) - 14;
    if (stacked) { put(cannonsBtn, W / 2 - 54, y + h + 8); put(pauseBtn, W / 2 + 6, y + h + 8); }
    else if (up) { put(pauseBtn, W - sR - 54, sT + 6); put(cannonsBtn, W - sR - 104, sT + 6); }
    else { const free = W - sR - (x + w), top = sT + 8; put(pauseBtn, right - 48 + 4, top); if (free >= 106) put(cannonsBtn, right - 100 + 4, top); else put(cannonsBtn, right - 48 + 4, top + 54); }
    S.setProperty('--hintw', Math.round(tall || up ? W - 32 : Math.min(W - 2 * (W - edge) - 8, w * .62)) + 'px');
    S.setProperty('--aim', Math.max(1, Math.min(2.4, 21 / (w * .023))).toFixed(2));
  }

  // ---- fingers ----
  function press(e) {
    const x = e.clientX, y = e.clientY; let best = null, bd = 1e9;
    for (const b of btns) { const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < bd) { bd = d; best = b; } }
    if (best && bd < (x < W * .5 ? 1 : 1.45)) {      // a near miss still counts, but not in the stick's half: there only the button itself does
      if (best.id !== null) return; Object.assign(best, { id: e.pointerId, sx: x, sy: y, dx: 0, dy: 0, dragged: false, age: 0, puff: 0, seq: ++seq }); best.el.classList.add('down');
    } else if (y < H * TOP && look.id === null) { Object.assign(look, { id: e.pointerId, sx: x, sy: y, dx: 0, dy: 0 });      // the top of the glass: a finger there drags the view about
    } else if (y >= H * TOP && x < W * .5 && stick.id === null) { Object.assign(stick, { id: e.pointerId, ox: x, oy: y, dx: 0, dy: 0, up: false }); base.classList.add('down'); knob.style.transform = ''; put(base, x - STICK, y - STICK); }
  }
  function move(e) {
    if (look.id === e.pointerId) { look.dx = e.clientX - look.sx; look.dy = e.clientY - look.sy; return; }
    if (stick.id === e.pointerId) {
      let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy);
      if (d > LEASH) { const s = (d - LEASH) / d; stick.ox += dx * s; stick.oy += dy * s; dx -= dx * s; dy -= dy * s; put(base, stick.ox - STICK, stick.oy - STICK); }     // the start stays where it was put; only a thumb that has gone far pulls it along, so turning back stays quick
      stick.dx = dx; stick.dy = dy; { const c = Math.min(1, STICK * .8 / (Math.hypot(dx, dy) || 1)); put(knob, dx * c, dy * c); } return;
    }
    for (const b of btns) if (b.id === e.pointerId) {
      if (b === jump) return;
      b.dx = e.clientX - b.sx; b.dy = e.clientY - b.sy; const d = Math.hypot(b.dx, b.dy);
      if (d >= DEAD) { b.dragged = true; b.ux = b.dx / d; b.uy = b.dy / d; b.far = NEAR + (FAR - NEAR) * Math.min(1, (d - DEAD) / (REACH - DEAD)); b.seq = ++seq; }
      const c = Math.min(1, b.r * .25 / (d || 1)); put(b.cap, b.dx * c, b.dy * c); return;
    }
  }
  function letGo(b, clean) {
    if (b.id === null) return; b.id = null; b.el.classList.remove('down'); b.cap.style.transform = '';
    if (b === eat) linger = clean ? 3 : 0; else if (b !== jump) b.puff = clean && !b.dragged && b.age < WAIT ? PUFF : 0;
  }
  function lift(id, clean) {
    if (look.id === id) { look.id = null; look.dx = look.dy = 0; }
    if (stick.id === id) { stick.id = null; stick.dx = stick.dy = 0; stick.up = false; base.classList.remove('down'); }
    for (const b of btns) if (b.id === id) letGo(b, clean);
  }
  function release() { look.id = null; look.dx = look.dy = 0; if (stick.id !== null) lift(stick.id, false); for (const b of btns) { letGo(b, false); b.puff = 0; b.dragged = false; } linger = 0; }

  layer.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || e.target.closest('button')) return; e.preventDefault(); resume(); try { layer.setPointerCapture(e.pointerId); } catch { /* a made-up pointer in tests */ } press(e); });
  addEventListener('pointermove', e => { if (live) move(e); });
  addEventListener('pointerup', e => { if (e.pointerType !== 'touch') return; lastTouch = performance.now(); lift(e.pointerId, true); if (on) resume(); });     // a lifted finger is what browsers accept as permission for sound
  addEventListener('pointercancel', e => { if (e.pointerType === 'touch') lastTouch = performance.now(); lift(e.pointerId, false); });
  for (const t of ['touchstart', 'touchmove']) layer.addEventListener(t, e => { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }, { passive: false });     // no selection, no magnifier, no pull to refresh
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (on) e.preventDefault(); }, { passive: false });     // Safari's pinch
  stage.addEventListener('contextmenu', e => { if (on) e.preventDefault(); });
  addEventListener('blur', release); addEventListener('pagehide', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  let lw = 0; addEventListener('resize', () => { if (!on) return; if (stage.clientWidth !== lw) { lw = stage.clientWidth; release(); } layout(); }); addEventListener('orientationchange', () => { release(); setTimeout(layout, 250); });

  // ---- coming and going ----
  function set(v) {
    if (on === v) return; on = v; release(); root.classList.toggle('touch', v);
    for (const o of [...document.querySelectorAll('.over')]) (v ? stage : frame).append(o);       // the menus use the whole screen, not the picture
    if (v) { lw = stage.clientWidth; layout(); } else { root.classList.remove('stacked'); layer.hidden = true; live = false; }
    api.onmode && api.onmode(v);
  }
  let soon = 0;
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      lastTouch = performance.now(); if (on) return;
      if (e.target.closest && e.target.closest('.over, #dev')) { clearTimeout(soon); soon = setTimeout(() => set(true), 600); return; }      // let this tap reach the button it was meant for before anything moves
      set(true); api.refresh && api.refresh(); if (live) press(e);
    } else if (e.pointerType === 'mouse') away();
  }, true);
  const away = key => { clearTimeout(soon); if (on && (key || performance.now() - lastTouch > 800)) set(false); };      // a mouse right after a finger is the browser pretending
  addEventListener('pointermove', e => { if (on && e.pointerType === 'mouse' && (e.movementX || e.movementY)) away(); }, true);

  const api = {
    get on() { return on; }, set, away, release, layout, layer, pauseBtn, cannonsBtn, onmode: null, refresh: null,
    /** the thumbs, into the same object as the keys. Once a step */
    input(inp, world) {
      if (!live) return; const h = world.hero;
      const sx = stick.dx, sy = stick.dy, ax = Math.abs(sx), ay = Math.abs(sy), eating = eat.id !== null || h.auto;
      if (ax > STEP && ax > ay * .4) inp.x = Math.sign(sx);
      if (sy > STICK * .6 && ay > ax * .9) inp.y = 1;
      stick.up = sy < 0 && ay > ax * .85 && ay > STICK * (stick.up ? .45 : .68);
      if (stick.up) { if (eating) inp.y = -1; else inp.jump = true; }                 // two thumbs can jump and fire at once
      if (jump.id !== null) inp.jump = true;
      let a = null; const aims = b => { if (b.dragged && (!a || b.seq > a.seq)) a = b; };
      if (eat.id !== null) { inp.eat = true; aims(eat); } else if (h.auto) aims(eat); else if (linger > 0) { linger--; aims(eat); }
      let shot = null;
      guns.forEach((b, i) => { let fire = false; if (b.id !== null) { b.age++; fire = b.dragged || b.age >= WAIT; } else if (b.puff > 0) { b.puff--; fire = true; } if (fire) { inp['fire' + (i + 1)] = true; if (!shot || b.seq > shot.seq) shot = b; } });
      if (shot) a = shot.dragged ? shot : null;                                       // a cannon's direction goes before the mouth's
      inp.aim = a ? { x: h.x + a.ux * a.far, y: h.y - 28 + a.uy * a.far } : null;
      if (look.id !== null) { const k = VIEW.w / (picW || W); inp.look = { x: -look.dx * k, y: -look.dy * k }; }      // the view goes with the finger, as a page does
    },
    /** where to show the target: on the same line from him, but always inside the view */
    show(aim, world) {
      const h = world.hero, cy = world.cam.y, cx = world.cam.x || 0, VW = VIEW.w, VH = VIEW.h, x0 = h.x - cx, y0 = h.y - 28 - cy, dx = aim.x - cx - x0, dy = aim.y - cy - y0, m = 26; let s = 1;
      if (dx > 0) s = Math.min(s, (VW - m - x0) / dx); else if (dx < 0) s = Math.min(s, (m - x0) / dx); if (dy > 0) s = Math.min(s, (VH - m - y0) / dy); else if (dy < 0) s = Math.min(s, (m - y0) / dy);
      s = Math.max(0, s); return { x: x0 + dx * s, y: y0 + dy * s };
    },
    /** once a frame: is it on, how full is he. Writes to the page only when an answer changes */
    update(world, playing) {
      const want = on && playing; if (want !== live) { live = want; release(); layer.hidden = !want; }
      if (!live) return; const h = world.hero;
      let n = 0; for (const m of h.gut) if (m) n++; if (n !== full) { full = n; pad.classList.toggle('dry', !n); pad.style.setProperty('--gut', n / h.gut.length * 360 + 'deg'); }
      if (eat.auto !== !!h.auto) { eat.auto = !!h.auto; eat.el.classList.toggle('auto', eat.auto); }
    },
    /** what is loaded: small pictures on the two cannon buttons, a plain poop when there is nothing in it */
    cannons(list, url) { list.forEach((c, i) => { const e = guns[i].el; e.classList.toggle('plain', !c.some(Boolean)); [...e.querySelectorAll('u')].forEach((u, k) => { u.style.backgroundImage = c[k] ? `url(${url[c[k]]})` : ''; }); }); },
  };
  return api;
}
