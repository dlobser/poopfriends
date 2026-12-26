// A sample document for building and testing (?demo): every item type, two layers, a cut, a ring, wet and dry paint.
import { newDoc, newItem, newLayer } from './doc.js';
import { newPaintSet, growPaint } from './particles.js';

const N = (x, y, ix = 0, iy = 0, ox = -ix, oy = -iy, c = 0, w = 1) => ({ x, y, ix, iy, ox, oy, c, w });
function blob(r, n, wob, seed) {
  const nodes = []; let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, rr = r * (1 + (rnd() - 0.5) * wob), k = rr * 4 / 3 * Math.tan(Math.PI / (2 * n)); nodes.push(N(Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(a) * k, -Math.cos(a) * k)); }
  return { closed: true, nodes };
}

export function demoDoc() {
  const doc = newDoc(), m = doc.materials, paint = new Map();
  doc.name = 'Demo';
  const back = doc.layers[0]; back.name = 'Back';
  const front = newLayer('Front', { z: 10 }); doc.layers.push(front);

  back.items.push(newItem('outline', { name: 'Slab', material: m[1].id, x: 640, y: 400, surface: { height: 14, bevel: 16, round: 1, fuse: 0 },
    paths: [{ closed: true, nodes: [N(-420, -220, 0, 60, 60, 0), N(420, -220, -60, 0, 0, 60), N(420, 220, 0, -60, -60, 0), N(-420, 220, 60, 0, 0, -60)] }] }));
  back.items.push(newItem('outline', { name: 'Plum blob', material: m[0].id, op: 'add', x: 420, y: 380, surface: { height: 46, bevel: null, round: 1, fuse: 14 }, paths: [blob(150, 7, 0.35, 11)] }));
  back.items.push(newItem('outline', { name: 'Teal blob', material: m[2].id, op: 'add', x: 590, y: 450, surface: { height: 36, bevel: null, round: 1, fuse: 14 }, paths: [blob(100, 6, 0.3, 5)] }));
  back.items.push(newItem('outline', { name: 'Thumb hole', material: m[0].id, op: 'subtract', x: 400, y: 350, surface: { height: 30, bevel: 22, round: 1, fuse: 8 }, paths: [blob(44, 5, 0.2, 3)] }));
  back.items.push(newItem('outline', { name: 'Pink tile', material: m[4].id, x: 900, y: 300, rot: 12, surface: { height: 26, bevel: 8, round: 0.3, fuse: 0 },
    paths: [{ closed: true, nodes: [N(-80, -60, 0, 0, 0, 0, 1), N(80, -60, 0, 0, 0, 0, 1), N(80, 60, 0, 0, 0, 0, 1), N(-80, 60, 0, 0, 0, 0, 1)] }] }));
  back.items.push(newItem('outline', { name: 'Glazed ring', material: m[5].id, x: 900, y: 520, surface: { height: 30, bevel: null, round: 1, fuse: 0 }, paths: [blob(90, 8, 0, 1), blob(46, 8, 0, 1)] }));

  front.items.push(newItem('tube', { name: 'Swirl', material: m[3].id, x: 640, y: 360, width: 44, caps: 'taper', surface: { height: 40, bevel: null, round: 1, fuse: 4 },
    paths: [{ closed: false, nodes: [N(-360, 120, 0, 0, 60, -80, 0, 0.6), N(-180, -60, -70, 30, 70, -30, 0, 1), N(20, 60, -70, -40, 70, 40, 0, 1.3), N(200, -80, -60, 50, 60, -50, 0, 1), N(360, 40, -40, -60, 0, 0, 0, 0.5)] }] }));
  front.items.push(newItem('tube', { name: 'Loop', material: m[4].id, x: 250, y: 560, width: 22, caps: 'round', surface: { height: 22, bevel: null, round: 1, fuse: 0 }, paths: [blob(60, 6, 0.1, 9)] }));

  const p = newItem('paint', { name: 'Splat', material: m[3].id, x: 0, y: 0, surface: { height: 18, bevel: null, round: 1, fuse: 6 } });
  const set = growPaint(newPaintSet(), 400); let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const a = rnd() * 6.2832, d = Math.pow(rnd(), i < 260 ? 0.7 : 0.3) * (i < 260 ? 70 : 170), j = set.n++;
    set.x[j] = 1040 + Math.cos(a) * d; set.y[j] = 180 + Math.sin(a) * d * 0.8; set.r[j] = i < 260 ? 7 + rnd() * 9 : 2 + rnd() * 5;
    set.seed[j] = rnd(); set.life[j] = i < 40 ? 3 : 0; set.cr[j] = 94; set.cg[j] = 54; set.cb[j] = 29;
  }
  paint.set(p.id, set); front.items.push(p);
  return { doc, paint };
}
