// Records the lumps a game's figure code makes, instead of drawing them. Two recorders with the games' own modelling calls:
//   recordCast()     what poofighter/js/clay/lumps.js and angrypoop/js/figure/lumps.js offer (radians, quaternions, linear colours)
//   recordFlushed()  what Clay() in sketches/flushed/climb/sprites.js offers (degrees, 0..255 colours)
// A lump: { t: 'ball' | 'box' | 'disc' | 'tube', col: '#rrggbb', mat, k (how widely it blends), cut, tag, ... } in the picture's axes: x right, y up, z to us.
// tube: pts, a chain of quadratic curves [{ a, b, c, r0, r1 }], ring: true when it is closed.
import { qmul, qrot } from '../../angrypoop/js/figure/lumps.js';

const ID = [0, 0, 0, 1], hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const hexOf = (c) => '#' + c.map(hex2).join('');
const fromLin = (c) => hexOf(c.map((v) => 255 * Math.pow(Math.max(0, v), 1 / 2.2)));
const lerp = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);

function core(list, frame, colour) {
  const place = (v) => { const f = frame(), r = qrot(f.q, v[0] * f.s[0], v[1] * f.s[1], v[2] * f.s[2]); return [r[0] + f.p[0], r[1] + f.p[1], r[2] + f.p[2]]; };
  const mean = () => { const s = frame().s; return (s[0] + s[1] + s[2]) / 3; };
  const push = (o, l) => { list.push({ ...l, mat: (o && o.mat) || 0, k: ((o && o.k) || 0) * mean(), cut: !!(o && o.cut) }); };
  const solid = (t, c, r, round, col, o, q) => { const f = frame(); push(o, { t, c: place(c), r: r.map((v, i) => v * f.s[i]), round: round * mean(), q: q ? qmul(f.q, q) : f.q, col: colour(col) }); };
  const seg = (a, b, c, r0, r1) => ({ a: place(a), b: place(b), c: place(c), r0: r0 * mean(), r1: r1 * mean() });
  return { place, push, solid, seg };
}

const nameOfCaller = (depth) => { const s = new Error().stack.split('\n').slice(depth), out = []; for (const l of s) { const m = /at (?:Object\.|Array\.)?([\w$<>.]+) /.exec(l); out.push(m ? m[1] : ''); } return out; };

/** For the eight. tagger(names, lump) gives each lump its tag from the names of the functions that made it. */
export function recordCast(tagger) {
  const L = []; let F = { p: [0, 0, 0], q: ID, s: [1, 1, 1] };
  const c = core(L, () => F, fromLin);
  const tag = (from) => { const names = nameOfCaller(4); for (let i = from; i < L.length; i++) L[i].tag = tagger(names, L[i]); };
  const k = {
    list: L, get n() { return L.length; }, reset() { L.length = 0; return k.on(); },
    on(p, q, s) { F = { p: p || [0, 0, 0], q: q || ID, s: s || [1, 1, 1] }; return k; }, pt: c.place,
    ball(p, r, col, o) { const n = L.length; c.solid('ball', p, typeof r === 'number' ? [r, r, r] : r, 0, col, o, o && o.rot); tag(n); return k; },
    box(p, h, round, col, o) { const n = L.length; c.solid('box', p, h, round, col, o, o && o.rot); tag(n); return k; },
    ring(p, R, r, col, o) { const n = L.length; ringOf(c, L, p, R, r, fromLin(col), o); tag(n); return k; },
    coil(a, b, e, r0, r1, col, o) { const n = L.length; c.push(o, { t: 'tube', pts: [c.seg(a, b, e, r0, r1)], col: fromLin(col) }); tag(n); return k; },
    rope(p, r0, r1, col, o) { const n = L.length, N = p.length - 2, pts = []; let a = p[0]; for (let i = 1; i <= N; i++) { const e = i === N ? p[i + 1] : lerp(p[i], p[i + 1], 0.5); pts.push(c.seg(a, p[i], e, r0 + (r1 - r0) * (i - 1) / N, r0 + (r1 - r0) * i / N)); a = e; } c.push(o, { t: 'tube', pts, col: fromLin(col) }); tag(n); return k; },
  };
  return k;
}
function ringOf(c, L, p, R, r, col, o, rot) {
  const n = 8, pts = [], at = (a, q = 1) => { let v = [Math.cos(a) * R * q, Math.sin(a) * R * q, 0]; if (rot) v = qrot(rot, ...v); return [p[0] + v[0], p[1] + v[1], p[2] + v[2]]; }, h = Math.PI / n;
  for (let i = 0; i < n; i++) pts.push(c.seg(at(i * 2 * h), at((i * 2 + 1) * h, 1 / Math.cos(h)), at((i + 1) * 2 * h), r, r));
  c.push(o, { t: 'tube', pts, ring: true, col });
}

const quat = (r) => { if (!r) return ID; const [x, y, z] = r.map((v) => v * Math.PI / 360); return qmul(qmul([0, 0, Math.sin(z), Math.cos(z)], [0, Math.sin(y), 0, Math.cos(y)]), [Math.sin(x), 0, 0, Math.cos(x)]); };
/** For the hero and the monkey: they are tagged afterwards, by the order they are modelled in (figures.mjs). */
export function recordFlushed() {
  const L = []; let F = { p: [0, 0, 0], q: ID, s: [1, 1, 1] };
  const c = core(L, () => F, hexOf);
  const k = {
    list: L, L,
    on(p, rot, s) { s = s || 1; F = p ? { p, q: quat(rot), s: [s, s, s] } : { p: [0, 0, 0], q: ID, s: [1, 1, 1] }; return k; },
    ball(p, r, col, o) { c.solid('ball', p, Array.isArray(r) ? r : [r, r, r], 0, col, o, quat(o && o.rot)); return k; },
    box(p, h, round, col, o) { c.solid('box', p, h, round, col, o, quat(o && o.rot)); return k; },
    disc(p, R, h, round, col, o) { c.solid('disc', p, [R, R, h], round, col, o, quat(o && o.rot)); return k; },
    ring(p, R, r, col, o) { ringOf(c, L, p, R, r, hexOf(col), o, quat(o && o.rot)); return k; },
    coil(a, b, e, r0, r1, col, o) { c.push(o, { t: 'tube', pts: [c.seg(a, b, e, r0, r1)], col: hexOf(col) }); return k; },
    rod(a, e, r0, r1, col, o) { return k.coil(a, lerp(a, e, 0.5), e, r0, r1, col, o); },
    rope(p, r, col, o) { const pts = []; for (let i = 0; i < p.length - 2; i++) pts.push(c.seg(i ? lerp(p[i], p[i + 1], 0.5) : p[0], p[i + 1], i === p.length - 3 ? p[i + 2] : lerp(p[i + 1], p[i + 2], 0.5), r, r)); c.push(o, { t: 'tube', pts, col: hexOf(col) }); return k; },
  };
  return k;
}
