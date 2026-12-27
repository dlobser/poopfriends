// node dev/phys-test.mjs [-v]     proves the "must hold" lines of CONTRACT.md section 3, and the rest of the physics API
import { SHAPES, MATERIALS, GADGETS, TOILETS } from '../js/core/catalog.js';
const { createPhys } = await import(process.env.PHYS || '../js/phys/index.js');

const DT = 1 / 120;
let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${info !== '' ? '   ' + info : ''}`); };
const head = (s) => console.log('\n' + s);
const run = (p, s, each) => { const n = Math.round(s * 120); for (let i = 0; i < n; i++) { p.step(DT); if (each) each(i, i * DT); } };
const floor = (p, y = 1000, o = {}) => p.addChain([[-20000, y], [20000, y]], o);
const block = (p, m, s, x, y, o = {}) => p.addBody({ ...SHAPES[s], ...pickMat(m), x, y, ...o });
const pickMat = (m) => ({ density: MATERIALS[m].density, friction: MATERIALS[m].friction, restitution: MATERIALS[m].restitution });
const drift = (list, from) => Math.max(...list.map((b, i) => Math.hypot(b.x - from[i][0], b.y - from[i][1])));
const pos = (l) => l.map((b) => [b.x, b.y]);
const deg = Math.PI / 180;

function pyramid(p, m = 'wood', x = 1000, y = 1000, rows = 6, gap = 170) {
  const l = []; for (let r = 0; r < rows; r++) for (let c = 0; c < rows - r; c++) l.push(block(p, m, 'plank', x + c * gap + r * gap / 2, y - 12 - 24 * r)); return l;
}
function tower(p, m = 'wood', x = 400, y = 1000, n = 12, s = 'square') { const l = [], h = SHAPES[s].h; for (let i = 0; i < n; i++) l.push(block(p, m, s, x, y - h / 2 - h * i)); return l; }
/** Two posts and a beam, `n` storeys: what levels are made of. */
function house(p, x, y, n, m = 'wood', top = 'plank') {
  const l = [];
  for (let i = 0; i < n; i++) {
    const b = y - i * 184;
    l.push(block(p, m, 'plank', x - 60, b - 80, { a: Math.PI / 2 }), block(p, m, 'plank', x + 60, b - 80, { a: Math.PI / 2 }), block(p, m, top, x, b - 160 - SHAPES[top].h / 2));
  }
  return l;
}

head('standing still (20 s each)');
for (const [name, make] of [
  ['pyramid of 21 planks', (p) => pyramid(p)], ['tower of 12 squares', (p) => tower(p)],
  ...Object.keys(MATERIALS).filter((m) => m !== 'rubber').map((m) => [`tower of 12 ${m} squares`, (p) => tower(p, m)]),
  ['tower of 8 big', (p) => tower(p, 'tile', 400, 1000, 8, 'big')], ['house, 3 storeys', (p) => house(p, 500, 1000, 3)], ['glass house, 4 storeys', (p) => house(p, 500, 1000, 4, 'glass')],
  ['iron slab on cardboard posts', (p) => [block(p, 'card', 'square', 400, 972), block(p, 'card', 'square', 560, 972), block(p, 'iron', 'slab', 480, 928), block(p, 'iron', 'big', 480, 864)]],
  ['wedges back to back with a plank on them', (p) => [block(p, 'wood', 'wedge', 400, 972), block(p, 'wood', 'wedge', 320, 972, { a: 0 }), block(p, 'wood', 'plank', 330, 932)]],
]) {
  const p = createPhys(); floor(p); const l = make(p), from = pos(l); let asleep = -1, worst = 0;
  run(p, 20, (i, t) => { const d = drift(l, from); if (d > worst) worst = d; if (asleep < 0 && p.stats.awake === 0) asleep = t; if (p.stats.awake) asleep = -1; });
  ok(name, worst < 2 && asleep >= 0 && asleep <= 4, `drift ${worst.toFixed(3)}, asleep at ${asleep.toFixed(2)} s`);
}
{ // the same without sleeping: it must be the solver that is calm, not the freezer
  const p = createPhys({ sleep: false }); floor(p); const l = [...pyramid(p), ...tower(p)], from = pos(l); run(p, 20);
  ok('both, sleeping switched off', drift(l, from) < 2, `drift after 20 s ${drift(l, from).toFixed(3)}, fastest ${Math.max(...l.map((b) => Math.hypot(b.vx, b.vy))).toFixed(3)} u/s`);
}
{ // on lumpy ground made of 6-unit segments, on a static box, and on a two-sided and one-sided chain
  for (const oneSided of [false, true]) {
    const p = createPhys(), pts = []; for (let x = 0; x <= 2400; x += 6) pts.push([x, 1000 + (x < 1200 ? 0 : 3 * Math.sin(x * 0.7))]); p.addChain(pts, { oneSided });
    const l = [...tower(p, 'wood', 300, 1000, 8), ...tower(p, 'wood', 1700, 996, 5)]; run(p, 3); const from = pos(l); run(p, 10);
    ok(`towers on bumpy 6-unit ground, oneSided ${oneSided}`, drift(l, from) < 2 && p.stats.awake === 0 && l[12].y < 900, `drift ${drift(l, from).toFixed(3)}, awake ${p.stats.awake}, top at ${l[12].y.toFixed(0)}`);
  }
}

head('toppling');
{
  const p = createPhys(); floor(p); const l = tower(p), py = pyramid(p); run(p, 2); const from = pos(l), was = p.stats.awake;
  const b = p.addBody({ shape: 'circle', r: 24, density: 1.2, x: 60, y: 560, vx: 1600, vy: -120, bullet: true, rolling: 0.05 }); let first = null;
  run(p, 8, () => { for (let i = 0; i < p.contactN; i++) { const c = p.contacts[i]; if (!first && c.began && (c.a === b || c.b === b)) first = { ...c }; } });
  const moved = l.filter((o, i) => Math.hypot(o.x - from[i][0], o.y - from[i][1]) > 30).length;
  ok('a ball at 1600 u/s knocks a sleeping tower down', was === 0 && moved >= 6, `${moved} of 12 moved, first knock speed ${first.speed.toFixed(0)}, impulse / ball mass ${(first.impulse / b.mass).toFixed(0)}`);
  ok('and all comes to rest', p.stats.awake === 0, `awake ${p.stats.awake}`);
  ok('nothing fell through the floor', [...l, ...py, b].every((o) => o.y < 1000));
  const q = createPhys(); floor(q); const t = tower(q, 'wood', 400, 1000, 6); run(q, 2); q.removeBody(t[0]); run(q, 2);
  ok('taking the bottom block out lets the tower fall', Math.abs(t[5].y - (1000 - 56 * 4.5)) < 2 || t[5].y > 800, `top was ${(1000 - 56 * 5.5).toFixed(0)}, is ${t[5].y.toFixed(0)}`);
  const s = createPhys(); floor(s); const u = tower(s, 'wood', 400, 1000, 6); s.sleepAll(); s.step(DT); const still = s.stats.awake; s.removeBody(u[0]); run(s, 2);
  ok('sleepAll before the first step, then the same', still === 0 && u[5].y > 1000 - 56 * 5, `awake after sleepAll ${still}, top is ${u[5].y.toFixed(0)}`);
  const w = createPhys(); floor(w); const e = block(w, 'wood', 'plank', 500, 1000 - 80, { a: Math.PI / 2 + 0.2 }); run(w, 3); const lying = Math.abs(Math.sin(e.a));
  ok('a leaning plank falls over', lying < 0.02, `|sin a| ${lying.toFixed(3)}`);
}

head('no tunnelling');
{
  let through = 0, shots = 0; const fails = [];
  const shoot = (label, build, passed, speeds = [2400, 4800], shapes = [{ shape: 'circle', r: 18 }]) => {
    for (const v of speeds) for (const sh of shapes) for (let k = 0; k < 40; k++) {
      const p = createPhys(), extra = build(p), ang = (k % 5 - 2) * 0.2;
      const b = p.addBody({ density: 1.1, ...sh, x: 100 + k * 0.51, y: 500 - Math.tan(ang) * 400, vx: v * Math.cos(ang), vy: v * Math.sin(ang), bullet: true, gravityScale: 0 });
      let gone = false; for (let i = 0; i < 60; i++) { p.step(DT); if (passed(b, extra)) gone = true; }
      shots++; if (gone) { through++; fails.push(`${label} v${v} k${k}`); }
    }
  };
  const all = [{ shape: 'circle', r: 18 }, { shape: 'circle', r: 8 }, { shape: 'box', w: 42, h: 42, density: 2.2 }, { shape: 'circle', r: 46, density: 1.6 }];
  const run1 = (label, ...a) => { const t0 = through, s0 = shots; shoot(label, ...a); ok(label, through === t0, `${shots - s0} shots, ${through - t0} through`); };
  run1('24-thick static box', (p) => p.addBody({ shape: 'box', w: 24, h: 1200, x: 520, y: 500, type: 'static' }), (b) => b.x > 520, [2400, 4800], all);
  run1('chain, two-sided', (p) => p.addChain([[520, -200], [520, 1200]]), (b) => b.x > 520, [2400, 4800], all);
  run1('chain of 6-unit pieces', (p) => { const l = []; for (let y = 1200; y >= -200; y -= 6) l.push([520 + 2 * Math.sin(y), y]); return p.addChain(l); }, (b) => b.x > 523, [2400, 4800], all);
  run1('chain, one-sided', (p) => p.addChain([[520, 1200], [520, -200]], { oneSided: true }), (b) => b.x > 520, [2400, 4800], all);
  // a free box can be knocked away and passed round its end, but the ball must never be on its far side while level with it
  const beyond = (b, e) => { const c = Math.cos(e.a), s = Math.sin(e.a), x = (b.x - e.x) * c + (b.y - e.y) * s, y = -(b.x - e.x) * s + (b.y - e.y) * c; return x > 0 && Math.abs(y) < e.h / 2; };
  run1('16-thick dynamic box (light, 600 tall)', (p) => p.addBody({ shape: 'box', w: 16, h: 600, x: 520, y: 500, density: 0.35, gravityScale: 0 }), beyond, [2400, 4800], all);
  run1('16-thick dynamic box (iron)', (p) => p.addBody({ shape: 'box', w: 16, h: 600, x: 520, y: 500, density: 3, gravityScale: 0 }), beyond, [2400, 4800], all);
  run1('16-thick box coming the other way at 900', (p) => p.addBody({ shape: 'box', w: 16, h: 600, x: 760, y: 500, vx: -900, density: 1, gravityScale: 0 }), beyond, [2400, 4800], all);
  if (fails.length) console.log('     ' + fails.slice(0, 6).join('; '));
  // blocks that are not bullets, thrown hard at the ground
  const p = createPhys(); floor(p); const l = []; for (let i = 0; i < 40; i++) l.push(block(p, 'wood', ['plank', 'short', 'square', 'ball', 'wedge'][i % 5], i * 200 - 3000, 500, { vy: 1800, vx: 200, av: i - 20 })); run(p, 4);
  ok('blocks thrown at the ground at 1800 u/s stay above it', l.every((b) => (b._n ? Math.max(...b._wy) : b.y + b.r) < 1001));
}

head('bouncing');
{
  const drop = (e, type) => { const p = createPhys(); if (type === 'chain') floor(p); else p.addBody({ shape: 'box', w: 2000, h: 40, x: 0, y: 1020, type: 'static' }); const b = p.addBody({ shape: 'circle', r: 20, x: 0, y: 580, restitution: e, bullet: true }); let hit = false, top = 1e9; run(p, 3, () => { if (p.contactN) { if (hit) return; hit = true; } if (hit && b.vy < 0) top = Math.min(top, b.y); }); return (980 - top) / 400; };
  for (const t of ['chain', 'box']) { const h = drop(0.85, t); ok(`restitution 0.85 from 400 on a ${t}`, h >= 0.6 && h <= 0.9, `back to ${(h * 100).toFixed(1)}% (0.85 squared is 72.3%)`); }
  const h = drop(GADGETS.bouncer.restitution, 'chain'); ok('restitution 1.12 gains height', h > 1, `${(h * 100).toFixed(1)}%`);
  const p = createPhys(), pad = p.addBody({ shape: 'box', w: 130, h: 30, x: 500, y: 900, type: 'static', restitution: 1.12 }), b = p.addBody({ ...SHAPES.square, x: 500, y: 857 }); run(p, 3);
  ok('a block lying on a bouncer lies still', b.asleep && Math.abs(b.y - 857) < 1, `y ${b.y.toFixed(2)}`); void pad;
  const q = createPhys(); const wall = q.addBody({ shape: 'box', w: 40, h: 1000, x: 700, y: 500, type: 'static' }), c = q.addBody({ shape: 'circle', r: 20, x: 300, y: 500, vx: 1000, vy: 1000, gravityScale: 0, friction: 0, restitution: 1, bullet: true }); run(q, 0.6);
  ok('a frictionless mirror bounce keeps its angle', Math.abs(c.vx + 1000) < 1 && Math.abs(c.vy - 1000) < 1, `${c.vx.toFixed(1)}, ${c.vy.toFixed(1)}`); void wall;
}

head('slopes');
{
  const slope = (fr, def, cf = fr) => { const p = createPhys(), n = 60, pts = []; for (let i = 0; i <= n; i++) pts.push([i * 40, 200 + i * 40 * Math.tan(30 * deg)]); p.addChain(pts, { friction: cf }); const b = p.addBody({ ...def, friction: fr, restitution: 0, x: 200 + 28 * Math.sin(30 * deg), y: 200 + 200 * Math.tan(30 * deg) - 28 * Math.cos(30 * deg) - 1, a: 30 * deg }); const x = b.x, a = b.a; run(p, 2); return { b, d: Math.hypot(b.x - x, (b.y - (200 + 200 * Math.tan(30 * deg) - 28 * Math.cos(30 * deg) - 1))), turn: b.a - a }; };
  const s = slope(0.3, SHAPES.square), want = 0.5 * 1400 * (Math.sin(30 * deg) - 0.3 * Math.cos(30 * deg)) * 4;
  ok('a box slides at friction 0.3', s.d > want * 0.93 && s.d < want * 1.05 && Math.abs(s.turn) < 0.05, `${s.d.toFixed(0)} units in 2 s, theory ${want.toFixed(0)}, turned ${s.turn.toFixed(3)}`);
  const t = slope(0.7, SHAPES.square); ok('and stays at 0.7', t.d < 2, `moved ${t.d.toFixed(2)}, asleep ${t.b.asleep}`);
  const t2 = slope(0.5, SHAPES.square, 0.7), t3 = slope(0.5, SHAPES.square, 0.3); ok('the same with a default box (0.5) on 0.7 and 0.3 chains', t2.d < 2 && t3.d > 200, `${t2.d.toFixed(2)}, ${t3.d.toFixed(0)}`);
  const c = slope(0.7, { shape: 'circle', r: 28 }), cw = 0.5 * 1400 * Math.sin(30 * deg) * (2 / 3) * 4;
  ok('a circle rolls', Math.abs(c.d / cw - 1) < 0.06 && Math.abs(c.turn * 28 / c.d - 1) < 0.05, `${c.d.toFixed(0)} units, theory ${cw.toFixed(0)}, rolled ${(c.turn * 28).toFixed(0)}`);
}

head('chains do not snag');
{
  for (const oneSided of [false, true]) for (const bullet of [false, true]) {
    const p = createPhys(), pts = []; for (let x = 0; x <= 5000; x += 23) pts.push([x, 1000 + (x % 46 ? 0.02 : 0)]); p.addChain(pts, { friction: 0.6, oneSided });
    const b = p.addBody({ shape: 'circle', r: 18, x: 100, y: 981.7, vx: 700, av: 700 / 18, bullet, rolling: 0 }); let hop = 0, began = 0; run(p, 5, () => { hop = Math.max(hop, 982 - b.y); for (let i = 0; i < p.contactN; i++) if (p.contacts[i].began) began++; });
    ok(`ball rolling flat over 150 vertices (oneSided ${oneSided}, bullet ${bullet})`, b.vx > 690 && hop < 1.5 && began <= 1, `speed 700 -> ${b.vx.toFixed(1)}, hop ${hop.toFixed(2)}, began ${began}`);
    const q = createPhys(); q.addChain(pts, { friction: 0, oneSided }); const s = q.addBody({ ...SHAPES.square, x: 100, y: 971.7, vx: 700, friction: 0, bullet }); run(q, 5);
    ok('   box sliding without friction over the same', s.vx > 690 && Math.abs(s.a) < 0.02, `speed ${s.vx.toFixed(1)}, turned ${s.a.toFixed(4)}`);
  }
  // down a hill, through a round valley, up the other side
  const p = createPhys(), pts = []; for (let i = 0; i <= 80; i++) pts.push([i * 25, 600 - 400 * Math.sin(Math.PI * i / 80) * -1]);
  p.addChain(pts, { friction: 0.6 }); const b = p.addBody({ shape: 'circle', r: 20, x: 130, y: 640, bullet: true, restitution: 0 }); let far = 0, y0 = b.y, top = 0; run(p, 6, () => { if (b.x > far) { far = b.x; top = b.y; } });
  ok('ball in a round valley climbs back', top - y0 < 60 && far > 1700, `let go at y ${y0}, reached x ${far.toFixed(0)}, y ${top.toFixed(0)}`);
  // a box pushed over a sharp ridge from either side of a two-sided chain
  const q = createPhys({ gravity: 0 }); q.addChain([[0, 500], [500, 500], [560, 440], [620, 500], [1200, 500]]); const u = q.addBody({ ...SHAPES.square, x: 200, y: 560, vx: 500, vy: -30, friction: 0, restitution: 0 }); run(q, 2);
  ok('a box under a two-sided chain stays under it', u.y > 520, `x ${u.x.toFixed(0)}, y ${u.y.toFixed(0)}`);
  const w = createPhys(); w.addChain([[0, 1000], [600, 1000], [600, 400]]); const v = w.addBody({ shape: 'circle', r: 18, x: 200, y: 981.7, vx: 900, av: 50, bullet: true, restitution: 0.5 }); let hits = [];
  run(w, 1, () => { for (let i = 0; i < w.contactN; i++) if (w.contacts[i].began) hits.push([w.contacts[i].nx.toFixed(1), w.contacts[i].speed.toFixed(0)]); });
  ok('a wall of the same chain counts as a new contact', hits.length >= 2 && hits[1][0] === '1.0' && Math.abs(hits[1][1] - 900) < 30, JSON.stringify(hits)); void v;
}

head('joints');
{
  const p = createPhys(); floor(p); const saw = p.addBody({ ...SHAPES.plank, w: 320, h: 20, x: 500, y: 900 }), j = p.addJoint({ type: 'hinge', a: saw, x: 500, y: 900, min: -0.35, max: 0.35 });
  const load = block(p, 'iron', 'big', 620, 800); let off = 0, most = 0; run(p, 5, () => { off = Math.max(off, Math.hypot(saw.x - 500, saw.y - 900)); most = Math.max(most, Math.abs(j.angle)); });
  ok('hinge with limits under an iron block', off < 2 && most < 0.40 && j.angle > 0.3 && load.x > 640, `pivot off by at most ${off.toFixed(2)}, angle ${j.angle.toFixed(3)}, most ${most.toFixed(3)}`);
  const m = createPhys(), bar = m.addBody({ shape: 'box', w: 280, h: 24, x: 500, y: 500, density: 0.75 }); m.addJoint({ type: 'hinge', a: bar, x: 500, y: 500, motorSpeed: 1.6, maxTorque: 5e8 }); run(m, 3);
  ok('hinge motor', Math.abs(bar.av - 1.6) < 0.01, `speed ${bar.av.toFixed(3)}`);
  const r = createPhys(), bob = r.addBody({ shape: 'circle', r: 30, x: 800, y: 300, density: 3 }), rj = r.addJoint({ type: 'rope', a: bob, ax: 800, ay: 300, bx: 500, by: 300, length: 300 }); let long = 0; run(r, 10, () => { long = Math.max(long, Math.hypot(bob.x - 500, bob.y - 300)); });
  ok('rope: a heavy bob swinging for 10 s', long < 303 && Math.hypot(bob.x - 500, bob.y - 300) > 295, `longest ${long.toFixed(2)} of 300, pull ${(rj.force / bob.mass / 1400).toFixed(2)} g`);
  const rr = createPhys(), links = []; let prev = null; for (let i = 0; i < 12; i++) { const k = rr.addBody({ shape: 'box', w: 30, h: 8, x: 515 + i * 30, y: 300 }); rr.addJoint({ type: 'hinge', a: k, b: prev, x: 500 + i * 30, y: 300 }); links.push(k); prev = k; }
  const ball = rr.addBody({ shape: 'circle', r: 30, x: 860, y: 300, density: 1 }); rr.addJoint({ type: 'hinge', a: ball, b: prev, x: 860, y: 300 }); let gap = 0; run(rr, 10, () => { gap = Math.max(gap, Math.hypot(ball.x - 500, ball.y - 300)); });
  ok('a chain of 12 links with a ball 12 times a link', gap < 372, `longest ${gap.toFixed(1)} of 360`);
  const w = createPhys(); floor(w); const a = block(w, 'wood', 'plank', 500, 700), b = block(w, 'wood', 'square', 608, 700); w.addJoint({ type: 'weld', a, b, x: 580, y: 700 }); w.addBody({ ...SHAPES.big, ...pickMat('iron'), x: 640, y: 400 }); let bend = 0, apart = 0;
  run(w, 5, () => { bend = Math.max(bend, Math.abs(a.a - b.a)); apart = Math.max(apart, Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 108)); });
  ok('weld, hit by a falling iron block', bend < 0.12 && apart < 4 && Math.abs(a.a - b.a) < 0.01, `bent at most ${bend.toFixed(3)} rad, apart ${apart.toFixed(2)}, at rest ${Math.abs(a.a - b.a).toFixed(4)}`);
  const beam = createPhys(), k1 = block(beam, 'wood', 'plank', 580, 300), k2 = block(beam, 'wood', 'plank', 740, 300); beam.addJoint({ type: 'weld', a: k1, x: 500, y: 300 }); beam.addJoint({ type: 'weld', a: k2, b: k1, x: 660, y: 300 }); run(beam, 5);
  ok('two planks welded end to end to the world stick out level', Math.abs(k2.y - 300) < 6, `the far one sags ${(k2.y - 300).toFixed(2)}`);
  const br = createPhys(); const bb = br.addBody({ ...SHAPES.square, x: 0, y: 0 }), bj = br.addJoint({ type: 'weld', a: bb, x: 0, y: 0, breakForce: bb.mass * 2000 }); run(br, 1); const held = bj.alive; br.applyImpulse(bb, bb.mass * 500, 0); run(br, 0.5);
  ok('breakForce holds the weight and gives under a knock', held && bj.broken && !br.joints.length && bb.y > 50);
}

head('sensors and kinematic bodies');
{
  const p = createPhys(); floor(p); const s = p.addBody({ shape: 'box', w: 100, h: 60, x: 500, y: 600, type: 'static', sensor: true }), b = p.addBody({ shape: 'circle', r: 18, x: 500, y: 300, vx: 0, bullet: true }); let first = -1, n = 0, imp = 0, began = 0;
  run(p, 2, (i) => { for (let k = 0; k < p.contactN; k++) { const c = p.contacts[k]; if (c.a === s || c.b === s) { if (first < 0) first = i; n++; imp += c.impulse; if (c.began) began++; } } });
  const free = Math.sqrt(2 * (580 + 1e-9 - 18 - 300 - 30 + 38) / 1400); void free; ok('sensor sees a ball pass and does not touch it', n > 5 && imp === 0 && began === 1 && b.y > 970, `${n} steps, began ${began}`);
  const q = createPhys(); const lift = q.addBody({ shape: 'box', w: 200, h: 28, x: 500, y: 600, type: 'kinematic', vx: 120, friction: 0.6 }), r = block(q, 'wood', 'square', 500, 558), r2 = block(q, 'wood', 'square', 500, 502); let slip = 0;
  run(q, 12, (i, t) => { lift.vx = Math.floor(t / 2) % 2 ? -120 : 120; slip = Math.max(slip, Math.abs(r.x - lift.x), Math.abs(r2.x - lift.x)); });
  ok('a lift going to and fro carries two blocks', slip < 45 && Math.abs(r2.y - 502) < 2, `slipped ${slip.toFixed(1)}`);
  const u = createPhys(); const up = u.addBody({ shape: 'box', w: 200, h: 28, x: 500, y: 600, type: 'kinematic' }), o = block(u, 'wood', 'square', 500, 558); run(u, 2); const slept = o.asleep; up.vy = -120; run(u, 1);
  ok('a lift that starts wakes what sleeps on it', slept && Math.abs(o.y - (up.y - 42)) < 1.5, `gap ${(up.y - o.y).toFixed(2)}`);
  const w = createPhys(); floor(w); const spin = w.addBody({ shape: 'box', w: 280, h: 24, x: 500, y: 850, type: 'kinematic', av: 1.6 }), l = tower(w, 'card', 620, 1000, 3); run(w, 8);
  ok('a spinning bar sweeps blocks away and keeps turning', Math.abs(spin.a - 1.6 * 8) < 1e-6 && spin.x === 500 && l.some((k) => Math.abs(k.x - 620) > 60) && l.every((k) => k.y < 1000));
  const f = createPhys(); floor(f); const T = TOILETS.toilet; for (const [x0, y0, x1, y1] of T.solids) f.addBody({ shape: 'box', w: x1 - x0, h: y1 - y0, x: 1000 + (x0 + x1) / 2, y: 905 + (y0 + y1) / 2, type: 'static' });
  const sz = f.addBody({ shape: 'box', w: T.sensor[2] - T.sensor[0], h: T.sensor[3] - T.sensor[1], x: 1000 + (T.sensor[0] + T.sensor[2]) / 2, y: 905 + (T.sensor[1] + T.sensor[3]) / 2, type: 'static', sensor: true }); const poo = f.addBody({ shape: 'circle', r: 21, x: 1016, y: 400, vx: 0, bullet: true }); let inIt = false; run(f, 3, () => { for (let k = 0; k < f.contactN; k++) if (f.contacts[k].a === sz || f.contacts[k].b === sz) inIt = true; });
  ok('a poo dropped into the toilet of the catalog stays in it', inIt && poo.x > 962 && poo.x < 1075 && poo.y > 900 && poo.y < 960, `at ${(poo.x - 1000).toFixed(1)}, ${(poo.y - 905).toFixed(1)}`);
}

head('questions, masks, changes from outside');
{
  const p = createPhys(); const ch = floor(p), a = p.addBody({ ...SHAPES.square, x: 500, y: 500 }), w = p.addBody({ ...SHAPES.wedge, x: 900, y: 500, type: 'static' }), c = p.addBody({ shape: 'circle', r: 30, x: 700, y: 500, type: 'static' });
  const h = p.raycast(0, 500, 2000, 500), g = p.raycast(600, 500, 2000, 500), d = p.raycast(300, 0, 300, 2000);
  ok('raycast', h.body === a && Math.abs(h.x - 472) < 1e-6 && h.nx === -1 && g.body === c && Math.abs(g.x - 670) < 1e-6 && d.chain === ch && d.ny === -1 && p.raycast(0, 0, 10, 0) === null);
  ok('pointBody and query', p.pointBody(500, 510) === a && p.pointBody(870, 520) === w && p.pointBody(930, 480) === null && p.query(480, 480, 720, 520).length === 2);
  ok('wedge: mass and centre', Math.abs(p.addBody({ ...SHAPES.wedge }).mass - 80 * 56 / 2) < 1e-6 && Math.abs(w._cx - (900 - 40 / 3)) < 1e-6);
  a.x = 1500; a.y = 200; p.wake(a); ok('a body put elsewhere is found there', p.pointBody(1500, 200) === a);
  const q = createPhys(); floor(q, 1000, { cat: 2 }); const g1 = q.addBody({ ...SHAPES.square, x: 0, y: 900, mask: 1 }), g2 = q.addBody({ ...SHAPES.square, x: 300, y: 900 }); run(q, 2); ok('cat / mask', g1.y > 1200 && g2.y < 1000);
  const f = createPhys(); floor(f); const l = []; for (let i = 0; i < 60; i++) l.push(block(f, 'wood', 'square', (i % 10) * 60, 900 - 60 * (i / 10 | 0))); let i = 0; run(f, 4, () => { if (++i % 7 === 0 && l.length) f.removeBody(l.splice((i * 31) % l.length, 1)[0]); }); run(f, 1);
  ok('bodies removed one after another out of a pile', f.bodies.length === l.length && l.every((b) => b.y < 1000 && b.x === b.x));
  const z = createPhys(); const zc = floor(z), zb = z.addBody({ ...SHAPES.square, x: 0, y: 972 }); run(z, 2); const s0 = zb.asleep; z.removeChain(zc); run(z, 1); ok('taking the ground away drops what slept on it', s0 && zb.y > 1200);
  const o = createPhys(); for (const def of [undefined, {}, { shape: 'poly' }, { shape: 'poly', pts: [[0, 0], [0, 0], [0, 0]] }, { shape: 'box', w: NaN, x: NaN }, { shape: 'circle', r: 0 }]) o.addBody(def); o.addChain([]); o.addChain([[0, 0]]); o.addJoint({}); o.removeBody(null); run(o, 0.5); ok('nonsense input does no harm', o.bodies.every((b) => b.y === b.y && b.x === b.x));
}

function heap(p, n = 150) {
  p.addChain([[0, -3000], [0, 1000], [1400, 1000], [1400, -3000]]); const kinds = ['square', 'plank', 'short', 'ball', 'wedge', 'square', 'short', 'big'], mats = Object.keys(MATERIALS).filter((m) => m !== 'rubber'), l = [];
  for (let i = 0; i < n; i++) l.push(block(p, mats[i % mats.length], kinds[i % kinds.length], 110 + (i % 8) * 165 + (i * 37) % 23, 920 - 110 * (i / 8 | 0), { a: ((i * 53) % 17) * 0.05 }));
  return l;
}
const print = (l) => { const f = new Float64Array(l.length * 6); l.forEach((b, i) => f.set([b.x, b.y, b.a, b.vx, b.vy, b.av], i * 6)); return Buffer.from(f.buffer).toString('base64'); };

head('rough handling: 60 blocks and big fast poos on dug-up dirt, 12 s each');
{
  const ground = (x) => 1000 + 60 * Math.sin(x * 0.006) + 25 * Math.sin(x * 0.031);
  for (const kind of ['open two-sided', 'open one-sided', 'loop two-sided', 'loop one-sided']) {
    let lost = 0, nan = 0, awake = 0, deep = 0, worst = 0;
    for (let seed = 0; seed < 24; seed++) {
      const p = createPhys(), pts = []; for (let x = 0; x <= 2400; x += 6) { let y = ground(x); const d = Math.abs(x - 700 - (seed % 12) * 60); if (d < 46) y += Math.sqrt(46 * 46 - d * d); pts.push([x, x === 0 || x === 2400 ? -9000 : Math.round(y * 2) / 2]); }
      if (kind.startsWith('loop')) pts.push([2500, -9000], [2500, 1600], [-100, 1600], [-100, -9000]);
      p.addChain(pts, { loop: kind.startsWith('loop'), oneSided: kind.endsWith('one-sided') });
      const mats = Object.keys(MATERIALS), kinds = Object.keys(SHAPES), l = []; for (let i = 0; i < 60; i++) l.push(block(p, mats[(i * 5 + seed) % mats.length], kinds[(i * 3 + seed) % kinds.length], 500 + (i % 6) * 250, 850 - 110 * (i / 6 | 0), { a: (i % 9) * 0.3 }));
      run(p, 12, (i) => { if (i % 120 === 60 && i < 700) l.push(p.addBody({ shape: 'circle', r: i % 240 === 60 ? 46 : 18, density: i % 240 === 60 ? 4.8 : 1, x: 150, y: 200, vx: 2000 + i, vy: 600, bullet: true, rolling: 0.05 })); worst = Math.max(worst, p.stats.ms); });
      for (const b of l) { if (!(b.x === b.x)) nan++; else if (b.y > 1500 || b.x < 0 || b.x > 2400) lost++; else if (b.y > ground(b.x) + 50) deep++; }
      awake += p.stats.awake;
    }
    ok(kind, lost + nan + deep === 0, `${lost} lost, ${deep} under the dirt, ${nan} NaN of 1584; ${awake} still awake in 24 levels; slowest step ${worst.toFixed(1)} ms`);
  }
}

head('determinism');
{
  const script = () => { const p = createPhys(), l = heap(p, 90); run(p, 3, (i) => { if (i % 60 === 10) l.push(p.addBody({ shape: 'circle', r: 20, x: 200, y: -300, vx: 900, vy: 500, bullet: true })); if (i === 200) p.removeBody(l.splice(5, 1)[0]); }); return print(l); };
  ok('the same script twice, to the last bit', script() === script());
  const p = createPhys(), l = heap(p, 90); block(p, 'wood', 'plank', 700, -900); p.addJoint({ type: 'rope', a: l[80], bx: 700, by: -800 }); run(p, 1.5); const s = p.save(), at = print(l);
  const go = () => { const b = p.addBody({ shape: 'circle', r: 30, density: 3, x: 100, y: 100, vx: 1500, bullet: true }); run(p, 1); p.removeBody(l[3]); run(p, 1.5); return print([...l, b]); };
  const one = go(); p.load(s); const back = print(l) === at && p.bodies.length === 91 && l[3].alive; const two = go(); ok('save, play, load, play again: the same, to the last bit', back && one === two);
}

head('speed');
{
  const p = createPhys({ sleep: false }), l = heap(p); const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  run(p, 1); const fall = [], rest = []; run(p, 3, () => fall.push(p.stats.ms)); run(p, 3); run(p, 10, () => rest.push(p.stats.ms));
  const mf = med(fall), mr = med(rest), p99 = rest[Math.floor(rest.length * 0.99)];
  ok('150 bodies in a heap, never asleep: a step under 1.2 ms', mr < 1.2 && mf < 1.2, `falling ${mf.toFixed(3)} ms, at rest ${mr.toFixed(3)} ms, 99% under ${p99.toFixed(3)} ms, contacts ${p.stats.contacts}`);
  ok('the heap is in the box and above the ground', l.every((b) => b.y < 1000 && b.x > 0 && b.x < 1400));
  const q = createPhys(); heap(q); let t = -1; run(q, 15, (i, s) => { if (t < 0 && q.stats.awake === 0) t = s; }); ok('with sleeping on it goes to sleep', t > 0, `at ${t.toFixed(1)} s, then ${q.stats.ms.toFixed(4)} ms a step`);
  if (globalThis.gc) { run(p, 20); gc(); const h0 = process.memoryUsage().heapUsed; run(p, 20); const h1 = process.memoryUsage().heapUsed; ok('next to no garbage (under 3 kB a step)', (h1 - h0) / 2400 < 3000, `${((h1 - h0) / 2400).toFixed(0)} bytes a step`); }
}
console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exitCode = bad ? 1 : 0;
