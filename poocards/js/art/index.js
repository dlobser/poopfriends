// Card Shop: the clay that is not a friend. From poostudio/js/art/index.js: the same sculptures (things.js), sets (rooms.js, places.js) and darkroom (clay.js), but no atlas.
// Every sticker is photographed by itself, lit, on a clear ground, as big as it is wanted; every set is baked for the shape and sharpness it is wanted in and put together in plain 2D.
//   art = createArt()
//   art.sticker(name, [r, g, b] | null, px, box, face) -> Promise<canvas>      face: one of the FACES of the catalog, or null for its own. box: [left, up, right, down] units round the sculpture's own origin that are in the picture; px: pixels to a unit
//   art.set(theme, W, H, fine, w, h) -> Promise<canvas>                    W x H: the stage in units; fine: 1 as sharp as the Studio's; w x h: the finished picture
// One darkroom (a WebGL context of its own) is opened when it is needed and put away a few seconds later.
import { solid, sum, createDarkroom } from './clay.js';
import { thingOf, faceSpot } from './things.js';
import { roomOf, hasSet } from './rooms.js';

const stands = /^(prop|pile|poo)\./, flat = /^(poo\.(splat|heart)|prop\.(sign|chili|donut|duck|fly|flower|roll|beans))/, white = /^(splat|drop)/;
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
/** what a thing is made of, and how it is turned to the camera: what stands on the floor is seen a little from above */
function sculpture(name, color, face) {
  const b = thingOf(name, face); if (!b) return null; const pile = /^(pile|poo)\./.test(name), big = name === 'pile.huge';
  const look = { cell: big ? 60 : pile ? 30 : name.startsWith('prop') ? 30 : 22, lump: big ? 3 : name.startsWith('puff') || name === 'steam' ? 1.4 : pile ? 0.9 : 0.6, rot: name === 'prop.toilet' || !stands.test(name) ? undefined : [flat.test(name) ? 5 : 11, 0, 0], seed: 1.3 + (hash(name) % 97) * 0.37 };
  const o = (at, more) => { const s = solid(color && !white.test(name) ? (k) => b(k, color) : b, at, { ...look, ...more }); if (color && white.test(name)) { const c = color.map((v) => Math.pow(v / 255, 2.2)); for (let i = 0; i < s.n; i++) for (let j = 0; j < 3; j++) s.L[i * 24 + 12 + j] = c[j]; } return s; };      // the splashes are modelled in white only: dyed here
  return o;
}
const canvasOf = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------------ the cupboard (IndexedDB): finished sets, as JPEG (a few hundred KB each). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poocards-art', 1); q.onupgradeneeded = () => { if (q.result.objectStoreNames.contains('pics')) q.result.deleteObjectStore('pics'); q.result.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
const MANY = 80; let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false;
    try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); if (!r || r.key !== key) return null;
      const im = await createImageBitmap(r.blob), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d', { alpha: false }).drawImage(im, 0, 0); im.close(); return c; } finally { db.close(); }
  } catch { return null; }
}
async function keep(name, key, canvas) {
  if (stuck) return; try { const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.93)); if (!blob) return; const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'), st = t.objectStore('pics'); t.oncomplete = t.onerror = t.onabort = () => db.close();
    const n = st.count(); n.onsuccess = () => { if (n.result > MANY) st.clear(); st.put({ key, blob }, name); }; } catch { /* it will bake again next time */ }
}

/* one darkroom at a time, put away when nobody has needed it for a while */
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 5000); }
}

/** what a set is baked from, at `fine` of its full sharpness; `fronts`: with what stands close to the lens */
const plot = (theme, shape, W, H, fine = 1, fronts = true) => {
  const R = roomOf(theme, shape, W, H), L = R.lens; if (!fronts) R.layers = R.layers.filter((l) => !l.front); if (fine !== 1) for (const l of R.layers) l.scene.px *= fine;
  const walls = R.layers.filter((l) => !l.front && l.z >= L.zw), behind = R.layers.indexOf(walls[walls.length - 1]), near = R.floor.near ? R.layers.findIndex((l) => !l.front && l.z < L.zw) : -1;
  const floor = { px: 1.25 * fine, ss: 2, blur: [46, 50, 11], ...R.floor, lens: L, feet: R.feet.map(([x, rx, rz, z = 0]) => [x, L.zw - z, rx, rz]) };
  const key = sum(R.layers.flatMap((l) => l.scene.objs), R.layers.map((l) => ({ ...l.scene, objs: 0, wall: l.scene.wall && { ...l.scene.wall, far: 0 }, feet: l.feet })), { ...floor, lens: [L.W, L.H, L.D, L.zw] });
  const bake = () => withRoom(async (r) => { r.start('WALL', 'FLOOR', 'LENS'); const out = []; for (const l of R.layers) out.push(await r.picture(l.scene)); out.push((await r.floor(floor, { im: out[behind], rect: R.layers[behind].rect }, near < 0 ? null : { im: out[near], rect: R.layers[near].rect, z: R.layers[near].z })).im); return out; });
  const finish = (ims) => { const y = Math.floor(L.line(L.zw)) - 6; return { lens: L, sky: R.sky, open: !!R.open, gloss: R.floor.mirror || 0, floor: { canvas: laid(canvasOf(ims[ims.length - 1]), R.floor.over, L, y, floor.px), y, h: L.H - y }, layers: R.layers.map((l, i) => ({ canvas: shine(stand(canvasOf(ims[i]), l), l), z: l.z, rect: l.rect, front: !!l.front })) }; };
  return { key, bake, finish };
};

export function createArt() {
  return {
    has: (name) => !!thingOf(name), hasSet, faceSpot,
    async sticker(name, color, px, [l, u, r, d], face = null) {
      const make = sculpture(name, color, face); if (!make) return null;
      return canvasOf(await withRoom((room) => room.picture({ w: l + r, h: u + d, px, ss: 2, objs: [make([l, u, 0])], key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 })));
    },
    async set(theme, W, H, fine, w, h) {
      const shape = W > H * 1.2 ? 'wide' : H > W * 1.2 ? 'upright' : 'square', name = `set.${theme}.${W}x${H}.${w}`, T = plot(theme, shape, W, H, fine); let c = await kept(name, T.key);
      if (!c) { c = putTogether(T.finish(await T.bake()), w, h); keep(name, T.key, c); } return c;
    },
    close() { clearTimeout(timer); if (room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } },
  };
}
/** a set as the camera sees it at rest, on one canvas */
function putTogether(b, w, h) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false }), L = b.lens; c.width = w; c.height = h; g.scale(w / L.W, h / L.H); g.imageSmoothingQuality = 'high';
  const v = g.createLinearGradient(0, 0, 0, L.H * 0.8); b.sky.forEach((s, i) => v.addColorStop(i, `rgb(${s})`)); g.fillStyle = v; g.fillRect(0, 0, L.W, L.H);
  const put = (l) => { const q = L.grow(l.z), [x, top, lw, lh] = l.rect; g.drawImage(l.canvas, L.W / 2 + x / q, L.eye + (L.floor - top - L.eye) / q, lw / q, lh / q); };
  b.layers.filter((l) => l.z >= L.zw).forEach(put); g.drawImage(b.floor.canvas, 0, b.floor.y, L.W, b.floor.h); b.layers.filter((l) => l.z < L.zw).forEach(put); return c;
}
/** light laid over a finished picture: what the set wants to draw itself (in the picture's units, from the middle and the floor, y down), then bright things bleed. bloom: [how much, how far] */
function shine(c, l) {
  const g = c.getContext('2d'), q = l.scene.px; if (l.over) { g.save(); g.setTransform(q, 0, 0, q, -l.rect[0] * q, l.rect[1] * q); l.over(g); g.restore(); }
  if (l.bloom) { const [much, far] = l.bloom, w = Math.max(8, Math.round(c.width / Math.max(2, far * q * 0.4))), h = Math.max(8, Math.round(c.height * w / c.width)), s = document.createElement('canvas'), t = document.createElement('canvas'), a = s.getContext('2d'), b = t.getContext('2d'); s.width = t.width = w; s.height = t.height = h;
    a.imageSmoothingQuality = b.imageSmoothingQuality = g.imageSmoothingQuality = 'high'; b.drawImage(c, 0, 0, w, h); a.drawImage(t, 0, 0); a.globalCompositeOperation = 'multiply'; a.drawImage(t, 0, 0); a.drawImage(t, 0, 0);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, y] of [[-0.35, -0.2], [0.35, 0.2], [-0.2, 0.35], [0.2, -0.35]]) { g.globalAlpha = much / 4; g.drawImage(s, x * c.width / w, y * c.height / h, c.width, c.height); } g.restore(); }
  return c;
}
/** the same for a floor: over(g, pool), pool(x, z, half width, half depth, colour, how much) lies flat on it */
function laid(c, over, L, y, q) {
  if (!over) return c; const g = c.getContext('2d'); g.save(); g.scale(c.width / L.W, q);
  over(g, (x, z, rx, rz, col, a) => { const k = 1 / L.grow(z), v = L.line(z), h = (L.line(z - rz) - L.line(z + rz)) / 2; g.save(); g.translate(L.W / 2 + x * k, v - y); g.scale(rx * k, Math.max(4, h)); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${col},${a})`); r.addColorStop(0.55, `rgba(${col},${a * 0.6})`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); });
  g.restore(); return c;
}
/** a soft dark place on the floor under what stands in a picture of its own */
function stand(c, l) {
  if (!l.feet) return c; const g = c.getContext('2d'), q = l.scene.px; g.globalCompositeOperation = 'destination-over';
  for (const [x, r] of l.feet) { g.save(); g.translate((x + r * 0.12 - l.rect[0]) * q, l.rect[1] * q); g.scale(r * 1.35 * q, 13 * q); const v = g.createRadialGradient(0, 0, 0, 0, 0, 1); v.addColorStop(0, 'rgba(24,10,20,.72)'); v.addColorStop(0.6, 'rgba(24,10,20,.42)'); v.addColorStop(1, 'rgba(24,10,20,0)'); g.fillStyle = v; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
  return c;
}
