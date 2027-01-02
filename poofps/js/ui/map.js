// The map over the picture (Tab, Select): every line Kengo has seen, from above. Drawn into the bar's canvas, so it is as chunky as the rest. The game keeps running under it.
import { KEYCOL, words } from './pix.js';
import { num, clamp } from './dom.js';
const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0, hex = (s) => rgba(parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16));
const WALL = hex('#fff1cf'), STEP = hex('#4fa3a8'), DOOR = hex('#f09a3c'), EXIT = [hex('#7cf08a'), hex('#2f9a4a')], GATE = hex('#b9a0d8'), ME = hex('#ff8fc0'), EDGE = hex('#1d1226'), BACK = rgba(10, 42, 52, 205), GOOD = hex('#ffdc6b'), GONE = hex('#5d7f86');
const KEY = Object.fromEntries(Object.entries(KEYCOL).map(([k, v]) => [k, hex(v[1])]));
/** units of the world in one pixel: near, middle, far */
export const ZOOMS = [4, 7, 12];

export function createMap() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); let img = null, px = null, W = 0, H = 0;
  const api = { on: false, turn: true, scale: ZOOMS[1], shown: 0, zoom, cycle, toggle() { api.on = !api.on; }, draw, what };
  function zoom(dir) { api.scale = clamp(api.scale * (dir > 0 ? 1 / 1.3 : 1.3), 2, 24); }
  /** one button for everything: near, middle, far, and round again the other way up */
  function cycle() { const i = ZOOMS.findIndex((z) => z > api.scale + 0.01); if (i < 0) { api.scale = ZOOMS[0]; api.turn = !api.turn; } else api.scale = ZOOMS[i]; }
  function dot(x, y, col) { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = col; }
  function line(x0, y0, x1, y1, col) {
    // cut to the picture first: a long wall far outside must cost nothing
    let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
    for (const [p, q] of [[-dx, x0 + 1], [dx, W - x0], [-dy, y0 + 1], [dy, H - y0]]) { if (!p) { if (q < 0) return; continue; } const r = q / p; if (p < 0) { if (r > t1) return; if (r > t0) t0 = r; } else { if (r < t0) return; if (r < t1) t1 = r; } }
    const ax = x0 + dx * t0, ay = y0 + dy * t0, bx = x0 + dx * t1, by = y0 + dy * t1, n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let i = 0; i <= n; i++) dot(Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n), col);
  }
  /** what a line is on the map: [colour, fat] or null when there is nothing worth drawing */
  function what(l, S, blink = 0) {
    if (l.act && (l.act.exit || l.act.secretExit)) return l.act.exit ? [EXIT[blink], true] : [WALL, false];        // the other way out is not given away
    if (!l.back) return [WALL, false];
    const a = S[l.front.sector], b = S[l.back.sector]; if (!a || !b) return [WALL, false];
    const door = [a, b].map((s) => s.machine).find((m) => m && m.type === 'door'); if (door) return [KEY[door.key] || DOOR, !!door.key];
    if (l.block) return [GATE, false];
    return a.floor !== b.floor || a.ceil !== b.ceil ? [STEP, false] : null;
  }
  function draw(out, map, p, w, h, title, time) {
    if (!map || !map.lines) return;
    if (w !== W || h !== H) { W = c.width = w; H = c.height = h; img = g.createImageData(w, h); px = new Uint32Array(img.data.buffer); }
    px.fill(BACK); const cx = w >> 1, cy = Math.round(h * (api.turn ? 0.6 : 0.5)), a = api.turn ? Math.PI / 2 - num(p.angle) : 0, co = Math.cos(a) / api.scale, si = Math.sin(a) / api.scale, blink = Math.floor(num(time) * 2) & 1; api.shown = 0;
    const X = (x, y) => cx + (x - p.x) * co - (y - p.y) * si, Y = (x, y) => cy - ((x - p.x) * si + (y - p.y) * co);
    const late = []; const put = (l, [col, fat]) => { const x1 = X(l.x1, l.y1), y1 = Y(l.x1, l.y1), x2 = X(l.x2, l.y2), y2 = Y(l.x2, l.y2); line(x1, y1, x2, y2, col); if (fat) { const flat = Math.abs(x2 - x1) > Math.abs(y2 - y1); line(x1 + !flat, y1 + flat, x2 + !flat, y2 + flat, col); } api.shown++; };
    for (const l of map.lines) { if (!l.seen) continue; const q = what(l, map.sectors, blink); if (!q) continue; if (q[0] === STEP) put(l, q); else late.push([l, q]); }
    for (const [l, q] of late) put(l, q);
    if (map.marks) for (const [x, y, on] of map.marks()) { const a = Math.round(X(x, y)), b = Math.round(Y(x, y)), c = on ? GOOD : GONE; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) dot(a + i, b + j, c); }      // 1 v 1: what lies there, and what is still to come back
    // Kengo: an arrow with a dark edge
    const d = api.turn ? Math.PI / 2 : num(p.angle), tip = (r, t) => [Math.round(cx + Math.cos(d + t) * r), Math.round(cy - Math.sin(d + t) * r)], A = tip(7, 0), B = tip(6, 2.5), C = tip(6, -2.5), M = tip(2, Math.PI);
    for (const col of [EDGE, ME]) for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { if (col === ME && (ox || oy)) continue; for (const [s, e] of [[A, B], [B, M], [M, C], [C, A]]) line(s[0] + ox, s[1] + oy, e[0] + ox, e[1] + oy, col); }
    g.putImageData(img, 0, 0); out.drawImage(c, 0, 0);
    if (title) out.drawImage(words(title, ['#bff0e6', '#7fd3cc']), 6, h - 13);
  }
  return api;
}
