// The pictures: heads for stickers, three poses each, what lies over a photograph's edge, and the clay things. Made on demand, at once, from
// the same clay as the live figures; kept for the life of the page. The sheets' measures are the art contract's: a head on 100 x 100, a pose on
// 200 x 260 with the feet at (100, 250).
import { createLumps, turn, qrot } from './lumps.js';
import { sculpt, badge, dims, dressed, rest, FACE } from './figure.js';
import { STRIDE } from './lumps.js';
import { PROPS } from './props.js';
import { paint } from './flat.js';

export const POSE = { w: 200, h: 260 }, FEET = [100, 250], POSES = ['idle', 'play1', 'play2'];
const HEAD_PX = 3.2, POSE_PX = 2.4;                 // picture pixels per sheet unit
const k = createLumps(), R1 = (v) => Math.round(v * 10) / 10;

/** The three poses. */
function pose(name) {
  const p = rest(); p.fxL = p.fxR = 1.05; p.aoL = p.aoR = 0.5; p.auL = p.auR = -0.74; p.np = -0.04;
  if (name === 'head') { p.mouth = 'grin'; p.np = 0; p.tk = -1; return p; }
  if (name === 'idle') return p;
  const s = name === 'play1' ? 1 : -1, up = s > 0 ? 'R' : 'L', dn = s > 0 ? 'L' : 'R'; p.hy = -0.10; p.hx = s * 0.28; p.hr = s * 0.10; p.lx = -s * 0.09; p.nr = s * 0.10; p.sq = 0.05; p.mouth = name === 'play1' ? 'grin' : 'o'; p.eyes = name === 'play1' ? 'happy' : 'wide'; p.tk = 0.8;
  p['ao' + up] = 0.72; p['au' + up] = 0.95; p['af' + up] = 0.2; p['ao' + dn] = 0.85; p['au' + dn] = -0.12; p['af' + dn] = 0.3; p['fy' + dn] = 0.16; p['fx' + dn] = 1.35; p['fp' + dn] = 0.3; return p;
}
/** The box round every lump on the picture, figure units. */
function box() {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < k.n; i++) { if (k.data[i * STRIDE + 17] > 0.5) continue; for (let j = 0, e = i * 12; j < k.discN[i]; j++, e += 3) { const x = k.discs[e], y = k.discs[e + 1], r = k.discs[e + 2]; a = Math.min(a, x - r); c = Math.max(c, x + r); b = Math.min(b, y - r); d = Math.max(d, y + r); } } return [a, b, c, d];
}
const model = (id, where, o) => (where === 'head' ? badge(k, id, pose('head'), o) : sculpt(k, id, pose(where), o));

/** Where a figure lies on its sheet, and where the photograph goes. Arithmetic only: no picture is made for it. */
const LAY = new Map();
export function layout(id, where) {
  const key = id + where; if (LAY.has(key)) return LAY.get(key);
  let l; const face = (h, s, x, y) => { const v = qrot(h.q, 0, FACE.y * h.r, 0.3 * h.r); return { cx: R1(x + (h.c[0] + v[0]) * s), cy: R1(y - (h.c[1] + v[1]) * s), r: R1(FACE.rx * h.r * s), o: R1(FACE.rx * h.r * s * 1.34) }; };
  if (where === 'head') { const h = model(id, 'head', {}).head, b = box(), s = Math.min(93 / (b[2] - b[0]), 93 / (b[3] - b[1])), x = 50 - (b[0] + b[2]) / 2 * s, y = 50 + (b[1] + b[3]) / 2 * s; l = { s, x, y, face: face(h, s, x, y) }; }
  else {
    // one scale for his three poses; small ones are brought a little nearer
    let fit = 9; for (const n of POSES) { model(id, n, {}); const b = box(); fit = Math.min(fit, 97 / Math.max(-b[0], b[2]), 245 / b[3]); } const s = Math.min(fit, 1.62 * Math.pow(100 / dims(id).tall, 0.25));
    l = { s, x: FEET[0], y: FEET[1], face: face(model(id, where, {}).head, s, FEET[0], FEET[1]) };
  }
  LAY.set(key, l); return l;
}

const URLS = new Map();
/** A canvas as a URL, at once: a blob where possible (short, and the bytes are held once). */
function toURL(c) {
  const u = c.toDataURL('image/png'); try { const b = atob(u.slice(u.indexOf(',') + 1)), n = new Uint8Array(b.length); for (let i = 0; i < n.length; i++) n[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([n], { type: 'image/png' })); } catch { return u; }
}
const kept = (key, fn) => { let u = URLS.get(key); if (!u) { u = toURL(fn()); URLS.set(key, u); } return u; };

export function createStills(cam) {
  const shot = (w, h, s, x, y, o) => { if (cam && cam.ok) { const c = cam.still(k, w, h, s, x, y, o); if (c) return c; } const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), k, x, y, s, o && o.hole); return c; };
  const live = () => (cam && cam.ok ? '' : '~');                     // drawn flat before (or without) the camera: asked again, it is made anew
  function picture(id, where, hue, hole) {
    const l = layout(id, where), P = where === 'head' ? HEAD_PX : POSE_PX, [W, H] = where === 'head' ? [100, 100] : [POSE.w, POSE.h], m = model(id, where, { L: dressed(id, hue), photo: hole });
    if (!hole) { const c = shot(W * P, H * P, l.s * P, l.x * P, l.y * P, { head: m.head }); if (where !== 'head') ground(c, P, dims(id).L.st * l.s); return c; }
    // only the square round the hole, fading out at its edge so that no seam shows
    const f = l.face, n = Math.round(f.o * 2 * P), c = shot(n, n, l.s * P, (l.x - f.cx + f.o) * P, (l.y - f.cy + f.o) * P, { head: m.head, hole: true }), x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, n * 0.42, n / 2, n / 2, n * 0.5); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, n, n); return c;
  }
  function ground(c, P, st) { const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.translate(100 * P, 250.5 * P); x.scale(1, 0.12); const r = (st * 1.5 + 16) * P, g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(40,18,40,.42)'); g.addColorStop(0.6, 'rgba(40,18,40,.22)'); g.addColorStop(1, 'rgba(40,18,40,0)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); }
  /* What the stage will want in the middle of a song is made while nothing is going on: one thing at a time, in idle moments after the page has loaded.
     These are the sizes js/stage/props.js asks for. */
  const AHEAD = Object.keys(PROPS).map((n) => [n, { mop: 420, fly: 72, pellet: 72 }[n] ?? 160]);
  const idle = (fn) => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
  const api = {
    ahead() { if (!AHEAD.length || !cam || !cam.ok) return; idle(() => { try { api.prop(...AHEAD.shift()); } catch (err) { console.error('[band]', err); } api.ahead(); }); },
    head: (id, hue) => kept(`h|${id}|${hue}${live()}`, () => picture(id, 'head', hue, false)),
    pose: (id, name, hue) => kept(`p|${id}|${name}|${hue}${live()}`, () => picture(id, name, hue, false)),
    over: (id, where, hue) => kept(`o|${id}|${where}|${hue}${live()}`, () => picture(id, where, hue, true)),
    /** px square, the thing standing on the bottom edge, in the middle. */
    prop(name, px = 128) {
      const n = Object.hasOwn(PROPS, name) ? name : 'poo.1'; px = Math.max(16, Math.min(512, Math.round(px / 16) * 16));
      return kept(`x|${n}|${px}${live()}`, () => { k.reset(); k.root([0, 0, 0], turn(0.30, 0, 0)); PROPS[n](k); const b = box(), s = Math.min((px - 4) / (b[2] - b[0]), (px - 4) / (b[3] - b[1])); return shot(px, px, s, px / 2 - (b[0] + b[2]) / 2 * s, px - 2 + b[1] * s, {}); });
    },
  };
  return api;
}
