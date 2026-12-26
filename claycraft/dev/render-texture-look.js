// Something to look at: await (await import('/claycraft/dev/render-texture-look.js')).look(bump, size, kind)
import { scene, disc, rect, line } from './render-test.js';
import { pic } from './render-texture-test.js';
const T = 6.2831853, h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** a tile of height 0..1 */
export const H = {
  cloth: (u, v) => { const n = 20, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), over = (i + j) & 1, a = Math.sin((x - i) * Math.PI), b = Math.sin((y - j) * Math.PI); return over ? a ** .6 * (.55 + .45 * b) : b ** .6 * (.55 + .45 * a); },
  stone: (u, v) => { const n = 6; let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = Math.floor(u * n) + i, y = Math.floor(v * n) + j, X = (x + n) % n, Y = (y + n) % n, d = Math.hypot(x + h2(X, Y) - u * n, y + h2(Y + 9, X + 4) - v * n); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = Math.min(1, (b - a) * 2.6); return Math.sqrt(e * (2 - e)) * .9 + .05 * Math.sin(T * (u * 23 + Math.sin(T * v * 3))) * Math.sin(T * v * 19); },
};
const COL = { cloth: (h, u, v) => { const k = .45 + .55 * h, r = (Math.floor(u * 20) + Math.floor(v * 20)) & 1; return r ? [70 * k, 105 * k, 165 * k] : [215 * k, 205 * k, 185 * k]; }, stone: h => [60 + 110 * h, 55 + 100 * h, 50 + 85 * h] };
/** colour, normal and height pictures. strong: height of the relief in tiles */
export async function set(kind, N = 512, strong = kind === 'cloth' ? .012 : .035) { const f = H[kind], e = 1 / N, g = async (n, fn) => pic(N, N, fn, kind + n); return { color: await g('c', (u, v) => COL[kind](f(u, v), u, v)), normal: await g('n', (u, v) => { const x = (f((u + e) % 1, v) - f((u - e + 1) % 1, v)) / 2 / e * strong, y = (f(u, (v + e) % 1) - f(u, (v - e + 1) % 1)) / 2 / e * strong, l = Math.hypot(x, y, 1); return [-x / l * 127 + 128, y / l * 127 + 128, 127 / l + 128]; }), height: await g('h', (u, v) => [255 * f(u, v), 255 * f(u, v), 255 * f(u, v)]) }; }
/** columns: cloth with its normal picture, cloth from its height picture, stone the same two; pillow above, a line and a bevelled tile below */
export async function look(bump = 1, size = 256, more) {
  const D = app.doc, c = await set('cloth'), s = await set('stone'), t = o => ({ ...D.DEFAULT_TEXTURE, size, bump, ...o }), M = o => ({ ...D.newMaterial('M', '#c08050', 'clay'), texture: t(o) }), mats = [M({ ...c, height: null }), M({ ...c, normal: null }), M({ ...s, height: null }), M({ ...s, normal: null })], it = [];
  mats.forEach((_, i) => { const x = 165 + i * 316; it.push([0, 'outline', { m: i, x, y: 185, paths: [disc(140)], surface: { height: 70 } }], [0, 'tube', { m: i, x: x - 70, y: 520, width: 50, paths: [line([[-50, 130], [-20, -20], [40, -130]])], surface: { height: 40 } }], [0, 'outline', { m: i, x: x + 65, y: 540, paths: [rect(70, 110)], surface: { height: 26, bevel: 14 } }]); });
  scene(it, [{}], mats, more); app.fitView(4); app.frame(); return app.renderer.gl.gl.getError();
}
