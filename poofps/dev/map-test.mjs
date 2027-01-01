// node poofps/dev/map-test.mjs : the map kernel (CONTRACT.md section 4). Hand cases, fuzz of the painted plane, trace against brute force, slide walks.
import { level, sectorAt, trace, sight, gap, linesIn, slide, stand, loadLevel } from '../js/map/index.js';
import { rng } from '../js/core/util.js';
import { checkMap } from '../js/map/check.js';
let passed = 0, failed = 0; const t00 = performance.now();
const ok = (v, what) => { if (v) passed++; else { failed++; if (failed < 30) console.log('  FAIL ' + what); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const group = (name, f) => { const t = performance.now(), p = passed, q = failed; f(); console.log(`${failed > q ? 'FAIL' : 'ok  '} ${name}: ${passed - p} checks, ${Math.round(performance.now() - t)} ms`); };
const kit = (o) => level({ id: 't', ...o });
const A = { floor: 0, ceil: 128, light: 200, wall: 'tile_white', ftex: 'floor_check', ctex: 'ceil_plaster' };
const at = (map, x1, y1, x2, y2) => map.lines.find((l) => (l.x1 === x1 && l.y1 === y1 && l.x2 === x2 && l.y2 === y2) || (l.x1 === x2 && l.y1 === y2 && l.x2 === x1 && l.y2 === y1));
const sideOf = (map, l, s) => (l.front.sector === s ? l.front : l.back && l.back.sector === s ? l.back : null);
const mistakes = (f) => { try { f(); } catch (e) { return e.message; } return ''; };
const area = (s) => { let a = 0; for (let i = 0; i < s.tris.length; i += 6) a += (s.tris[i + 2] - s.tris[i]) * (s.tris[i + 5] - s.tris[i + 1]) - (s.tris[i + 3] - s.tris[i + 1]) * (s.tris[i + 4] - s.tris[i]); return a / 2; };

/** what must hold of every compiled map */
function sound(map, tag) {
  for (const l of map.lines) {
    const mx = (l.x1 + l.x2) / 2, my = (l.y1 + l.y2) / 2, e = 0.01;
    ok(near(l.nx, -l.dy / l.len) && near(l.ny, l.dx / l.len), `${tag}: normal of line ${l.i}`);
    const f = find(map, mx + l.nx * e, my + l.ny * e), b = find(map, mx - l.nx * e, my - l.ny * e);
    ok(f.length === 1 && f[0] === l.front.sector, `${tag}: front of line ${l.i} (${l.x1},${l.y1})-(${l.x2},${l.y2}) is ${f}, says ${l.front.sector}`);
    ok(l.back ? b.length === 1 && b[0] === l.back.sector : b.length === 0, `${tag}: back of line ${l.i} (${l.x1},${l.y1})-(${l.x2},${l.y2}) is ${b}, says ${l.back && l.back.sector}`);
    ok(sectorAt(map, mx + l.nx * e, my + l.ny * e)?.i === l.front.sector, `${tag}: sectorAt in front of line ${l.i}`);
  }
  for (let i = 0; i < map.lines.length; i++) for (let j = i + 1; j < map.lines.length; j++) {
    const a = map.lines[i], b = map.lines[j], c = (l, x, y) => l.dx * (y - l.y1) - l.dy * (x - l.x1);
    const p = c(a, b.x1, b.y1), q = c(a, b.x2, b.y2), r = c(b, a.x1, a.y1), s = c(b, a.x2, a.y2);
    let bad = p * q < 0 && r * s < 0; if (p === 0 && q === 0) { const u = (x, y) => (x - a.x1) * a.dx + (y - a.y1) * a.dy, lo = Math.min(u(b.x1, b.y1), u(b.x2, b.y2)), hi = Math.max(u(b.x1, b.y1), u(b.x2, b.y2)); bad = lo < a.dx * a.dx + a.dy * a.dy && hi > 0; }
    else for (const [l, x, y] of [[a, b.x1, b.y1], [a, b.x2, b.y2], [b, a.x1, a.y1], [b, a.x2, a.y2]]) { const t = (x - l.x1) * l.dx + (y - l.y1) * l.dy; if (c(l, x, y) === 0 && t > 0 && t < l.dx * l.dx + l.dy * l.dy) bad = true; }
    if (bad) ok(false, `${tag}: lines ${i} and ${j} touch or overlap`);
  }
  for (const s of map.sectors) { for (let i = 0; i < s.tris.length; i += 6) { const t = s.tris; if (!((t[i + 2] - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 3] - t[i + 1]) * (t[i + 4] - t[i]) > 0)) ok(false, `${tag}: a triangle the wrong way round in ${s.i}`); } ok(s.tris.length > 0, `${tag}: triangles in ${s.i}`); }
}
function find(map, x, y) {      // every sector with a triangle there, the slow way
  const r = []; for (const s of map.sectors) { const t = s.tris; for (let i = 0; i < t.length; i += 6) if ((t[i + 2] - t[i]) * (y - t[i + 1]) - (t[i + 3] - t[i + 1]) * (x - t[i]) > 0 && (t[i + 4] - t[i + 2]) * (y - t[i + 3]) - (t[i + 5] - t[i + 3]) * (x - t[i + 2]) > 0 && (t[i] - t[i + 4]) * (y - t[i + 5]) - (t[i + 1] - t[i + 5]) * (x - t[i + 4]) > 0) r.push(s.i); } return r;
}

group('the kit by hand', () => {
  let L = kit(), a = L.room(A, L.box(0, 0, 512, 384)), map;
  L.solid(L.box(224, 160, 64, 64)); L.solid(L.box(64, 64, 32, 32), { wall: 'brick_red' });
  const dais = L.room({ ...a.props, floor: 16, step: 'step_edge' }, L.ngon(400, 192, 48, 8));
  const door = L.door({ ...a.props, wall: 'doortrack', face: 'door_red' }, L.box(512, 160, 16, 64), { key: 'red' });
  const far = L.room({ ...A, ceil: 96, wall: 'brick_grey', drop: 'metal_panel' }, L.box(528, 100, 200, 200));
  L.thing('player', 128, 128); L.thing('penguin', 300, 300, { skill: 2, ambush: true }); L.thing('key_red', 40, 200); map = L.done(); sound(map, 'room');
  ok(map.sectors.length === 4, 'four sectors'); ok(near(area(map.sectors[a.id]), 512 * 384 - 4096 - 1024 - area(map.sectors[dais.id])), 'the hall has its holes');
  ok(at(map, 224, 160, 288, 160).front.mid === 'tile_white', 'a pillar takes the room wall'); ok(at(map, 64, 64, 96, 64).front.mid === 'brick_red', 'a pillar with its own wall');
  const rim = map.lines.find((l) => l.back && [l.front.sector, l.back.sector].includes(dais.id)); ok(sideOf(map, rim, a.id).lower === 'step_edge' && sideOf(map, rim, dais.id).lower === null && sideOf(map, rim, a.id).upper === null, 'a riser is seen from below only');
  const d = map.sectors[door.id], face = at(map, 512, 160, 512, 224); ok(d.ceil === 0 && d.ceil0 === 0 && d.machine.open === 128 && d.machine.key === 'red' && d.machine.by === 'use', 'a door starts shut'); ok(sideOf(map, face, a.id).upper === 'door_red' && sideOf(map, at(map, 528, 160, 528, 224), far.id).upper === 'door_red', 'the face is on both sides');
  const jamb = at(map, 512, 160, 528, 160); ok(jamb.front.mid === 'doortrack' && jamb.front.peg === 'bottom' && !jamb.back, 'tracks are pegged to the floor'); ok(at(map, 0, 0, 512, 0).front.peg === 'top', 'plain walls are pegged to the ceiling');
  ok(sideOf(map, at(map, 528, 160, 528, 224), door.id).upper === 'metal_panel', 'what is over the door from inside it once open'); const w1 = at(map, 512, 0, 512, 160), w2 = at(map, 512, 224, 512, 384);
  ok(w1 && w2 && w1.front.xoff === 224 + 0 && w2.front.xoff === 0 && sideOf(map, face, a.id).xoff === 160, `the columns run on across a doorway (${w2.front.xoff}, ${sideOf(map, face, a.id).xoff}, ${w1.front.xoff})`);
  ok(w1.front.u2 === w1.front.xoff && w1.front.u1 === w1.front.xoff + 160 && face.back.u1 === face.back.xoff, 'u1 and u2');
  ok(map.sectors[a.id].near.includes(dais.id) && map.sectors[a.id].near.includes(door.id) && !map.sectors[a.id].near.includes(far.id), 'near'); ok(map.stats.friends.join() === '0,1,1' && map.stats.items === 1, 'stats'); ok(map.things.length === 3 && map.things[1].ambush && map.things[1].skill === 2, 'things');
  ok(map.sectors[a.id].box.join() === '0,0,512,384', 'box');

  // same, painted over, lines, dressing
  L = kit(); a = L.room(A, L.box(0, 0, 256, 256)); const again = L.room({ same: a }, L.box(256, 0, 256, 256)), apart = L.room({ same: a }, L.box(1000, 0, 64, 64)); L.room(A, L.box(600, 0, 64, 64)); const top = L.room(A, L.box(592, -8, 80, 80));
  L.line([0, 128], [512, 128], { mid: 'bars', block: true, name: 'fence' }); L.line([100, 200], [140, 200], { block: 'body' }); L.trigger([64, 0], [64, 64], { tag: 'x' });
  L.wall([128, 256], [192, 256], { tex: 'poster_wash', yoff: 8 }); L.switch([0, 32], [0, 96], { tag: 'x', once: true }); map = L.done({ loose: true }); sound(map, 'same');
  ok(again === a && apart === a && map.sectors.length === 2 && near(area(map.sectors[0]), 2 * 65536 + 4096), 'one sector in three places'); ok(top.id === 1 && map.warnings.length === 1, 'a room painted over is dropped, with a warning');
  ok(!map.lines.some((l) => l.x1 === 256 && l.x2 === 256), 'no line between two parts of one sector'); const fence = map.lines.filter((l) => l.name === 'fence'); ok(fence.length === 1 && fence[0].len === 512 && fence[0].front.mid === 'bars' && fence[0].back.mid === 'bars' && fence[0].block === true && fence[0].front.sector === fence[0].back.sector, 'the fence is one line');
  ok(map.lines.filter((l) => l.block === 'body').length === 1, 'a railing that ends in the middle of the floor'); const post = at(map, 128, 256, 192, 256); ok(post && post.front.mid === 'poster_wash' && post.front.xoff === 0 && post.front.yoff === 8, 'a poster cuts the wall'); ok(at(map, 192, 256, 256, 256)?.front.mid === 'tile_white' && at(map, 0, 256, 128, 256), 'the wall on either side of it stays');
  const sw = at(map, 0, 32, 0, 96); ok(sw.front.mid === 'switch_off' && sw.act.on === 'use' && sw.act.tag === 'x' && sw.act.once && sw.act.done === false, 'a switch'); ok(at(map, 64, 0, 64, 64).act.on === 'walk', 'a trigger'); ok(at(map, 0, 0, 0, 32).front.mid === 'tile_white', 'the wall under a switch');

  // dressing sides and parts, lift, machines, sky
  L = kit(); a = L.room({ ...A, ctex: 'sky' }, L.box(0, 0, 128, 128)); const b = L.room({ ...A, floor: 48, ceil: 200, ctex: 'sky', wall: 'brick_red' }, L.box(128, 0, 128, 128)), lift = L.lift({ ...A, floor: 48, step: 'lift_side' }, L.box(256, 0, 64, 64), { low: 0 }), shut = L.room({ ...A, machine: { type: 'floor', to: 0 }, tag: 'm', floor: 128 }, L.box(0, 128, 64, 64));
  const low = L.room({ ...A, ceil: 100 }, L.box(320, 0, 64, 64)); L.wall([128, 0], [128, 128], { tex: 'vent', part: 'lower', side: 'left' }); map = L.done({ loose: true }); sound(map, 'parts');
  let l = at(map, 128, 0, 128, 128); ok(sideOf(map, l, a.id).lower === 'vent' && sideOf(map, l, b.id).upper === 'sky', 'dressed on the left side; between two skies the upper part is sky'); l = at(map, 256, 0, 256, 64); ok(sideOf(map, l, lift.id).lower === 'brick_red' && sideOf(map, l, b.id).lower === null, 'the shaft wall is there for when the lift is down');
  l = at(map, 320, 0, 320, 64); ok(sideOf(map, l, low.id).lower === 'lift_side' && sideOf(map, l, lift.id).upper === 'tile_white', 'the lift has a side'); ok(at(map, 256, 0, 320, 0).front.peg === 'top', 'the shaft stands still while the lift moves'); ok(map.sectors[lift.id].machine.high === 48 && map.sectors[lift.id].machine.low === 0, 'lift heights');
  l = at(map, 0, 128, 64, 128); ok(sideOf(map, l, a.id).lower === 'tile_white', 'a closet that will open');
  const g = gap(map, l); ok(g.bottom === 128 && g.top === 128, 'gap shut'); map.sectors[shut.id].floor = 0; ok(gap(map, l).bottom === 0, 'gap is live');
});

group('mistakes are told', () => {
  const say = (f, want, what) => { const m = mistakes(() => { const L = kit(); L.room(A, L.box(0, 0, 512, 512)); f(L); L.thing('player', 64, 64); L.done(); }); ok(want.test(m), `${what}: ${m || 'nothing was said'}`); };
  say(() => {}, /^$/, 'a good level says nothing'); say((L) => L.room(A, [[0, 0], [64, 64], [64, 0], [0, 64]]), /map-test\.mjs:\d+ L\.room: its polygon crosses itself/, 'crossing'); say((L) => L.room(A, [[0, 0], [64, 0], [32, 0]]), /turns straight back/, 'spike'); say((L) => L.room(A, [[0, 0], [64, 0]]), /three or more/, 'two points');
  say((L) => L.thing('penguin', 900, 0), /map-test\.mjs:\d+ L\.thing\('penguin'\): \(900, 0\) is in solid/, 'solid'); say((L) => { L.room({ ...A, ceil: 40 }, L.box(0, 0, 200, 200)); }, /no headroom/, 'headroom'); say((L) => L.thing('badger', 9, 9), /unknown thing "badger"/, 'thing'); say((L) => L.room({ ...A, wall: 'tile_wite' }, L.box(0, 0, 32, 32)), /unknown wall texture "tile_wite"/, 'texture');
  say((L) => L.room({ ...A, celing: 4 }, L.box(0, 0, 32, 32)), /does not know "celing"/, 'typo'); say((L) => L.trigger([100, 0], [100, 99], { tag: 'q' }), /calls tag "q", but no sector/, 'tag unanswered'); say((L) => L.room({ ...A, tag: 'q', machine: { type: 'light', to: 9 } }, L.box(200, 200, 64, 64)), /has the tag "q", but nothing calls it/, 'tag uncalled');
  say((L) => L.door(A, L.box(600, 600, 64, 16)), /touches no other room/, 'door alone'); say((L) => L.door(A, L.box(512, 0, 16, 64), { by: 'tag' }), /nobody can work it/, 'door without tag'); say((L) => L.door(A, L.box(512, 0, 16, 64), { key: 'green' }), /unknown key/, 'key'); say((L) => L.lift({ ...A, floor: 8 }, L.box(0, 0, 64, 64)), /needs "low"/, 'lift without low');
  say((L) => L.wall([90, 90], [120, 90], { tex: 'vent' }), /no wall lies between/, 'wall on nothing'); say((L) => L.trigger([600, 0], [700, 0], { exit: true }), /lies in solid/, 'line in solid'); say((L) => L.trigger([0, 0], [512, 0], { exit: true }), /runs along a solid wall/, 'line on a wall'); say((L) => L.trigger([9, 9], [99, 99], { teleport: 'x' }), /no spot with that name/, 'teleport'); say((L) => L.trigger([9, 9], [99, 99], {}), /does nothing/, 'idle trigger');
  say((L) => L.thing('player', 99, 99), /2 players/, 'two players'); ok(/no player/.test(mistakes(() => { const L = kit(); L.room(A, L.box(0, 0, 99, 99)); L.done(); })), 'no player'); say((L) => { L.door(A, L.box(600, 0, 16, 64)); L.solid(L.box(590, -9, 90, 90)); }, /painted over completely/, 'door painted over'); say((L) => L.trigger([99, 9], [99, 99], { wake: 'w' }), /wakes tag "w"/, 'wake');
});

// ---- random paint
function paint(r, kind) {
  const L = kit(), list = [], n = 4 + r.int(14), g = kind === 'box' ? 8 : 1, w = 512, q = (v) => Math.round(v / g) * g;
  for (let i = 0; i < n; i++) {
    let p; const how = kind === 'box' ? 0 : r.int(4);
    if (how === 0) p = L.box(q(r() * w), q(r() * w), q(8 + r() * 240) || 8, q(8 + r() * 240) || 8);
    else if (how === 1) p = L.ngon(q(r() * w), q(r() * w), 10 + r.int(120), 3 + r.int(9), r() * 6);
    else if (how === 2) { const cx = r() * w, cy = r() * w, m = 3 + r.int(7), rr = 30 + r() * 180; p = Array.from({ length: m }, (_, k) => { const a = (k + r() * 0.8) / m * Math.PI * 2, d = rr * (0.25 + 0.75 * r()); return [Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d)]; }); }
    else { const x = q(r() * w), y = q(r() * w), d = 8 * (1 + r.int(20)), e = 8 * (1 + r.int(20)); p = [[x, y], [x + d, y + d], [x + d - e, y + d + e], [x - e, y + e]]; }
    if (r() < 0.3) p.reverse(); const solid = r() < 0.25; let id = -1;
    const probe = kit(); probe.room(A, p); if (mistakes(() => probe.done({ loose: true }))) { i--; continue; }
    if (solid) L.solid(p); else if (r() < 0.15 && list.some((s) => s.h)) { const o = r.pick(list.filter((s) => s.h)); L.room({ same: o.h }, p); id = o.h; } else id = L.room({ ...A, floor: i }, p);
    list.push({ p, h: solid ? null : id });
  }
  if (kind !== 'box') for (let i = 0; i < 2; i++) { const a = [r.int(w), r.int(w)], b = [r.int(w), r.int(w)]; if (a[0] !== b[0] || a[1] !== b[1]) L.line(a, b, { name: 'l' + i }); }
  let map; try { map = L.done({ loose: true }); } catch (e) { if (/lies in solid|runs along/.test(e.message)) return null; throw e; }
  return { map, list };
}
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const edgeGap = (p, x, y) => { let d = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1], t = Math.max(0, Math.min(1, ((x - p[j][0]) * dx + (y - p[j][1]) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - p[j][0] - dx * t, y - p[j][1] - dy * t)); } return d; };
const topmost = (list, x, y) => { for (let i = list.length - 1; i >= 0; i--) if (inPoly(list[i].p, x, y)) return list[i].h ? list[i].h.id : -1; return -1; };
for (const [kind, N] of [['box', 250], ['mixed', 450]]) group(`${N} random paintings (${kind})`, () => {
  const r = rng(kind === 'box' ? 5 : 77);
  for (let k = 0; k < N; k++) {
    let got; try { got = paint(r, kind); } catch (e) { ok(false, `${kind} ${k}: ${e.message}`); continue; } if (!got) continue; const { map, list } = got; sound(map, `${kind} ${k}`);
    const want = new Float64Array(map.sectors.length); let bad = 0;
    if (kind === 'box') for (let y = 4; y < 800; y += 8) for (let x = 4; x < 800; x += 8) { const s = topmost(list, x, y); if (s >= 0) want[s] += 64; }
    else for (let y = -199.863; y < 1100; y += 1) for (const side of [0]) { const xs = [-400]; for (const s of list) for (let i = 0, j = s.p.length - 1; i < s.p.length; j = i++) if ((s.p[i][1] > y - 200) !== (s.p[j][1] > y - 200)) xs.push((s.p[j][0] - s.p[i][0]) * (y - 200 - s.p[i][1]) / (s.p[j][1] - s.p[i][1]) + s.p[i][0]); xs.sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > 1e-9) { const s = topmost(list, (xs[i] + xs[i - 1]) / 2, y - 200); if (s >= 0) want[s] += xs[i] - xs[i - 1]; } }
    for (const s of map.sectors) { const a = area(s), edge = s.lines.reduce((v, i) => v + map.lines[i].len, 0); ok(near(a, want[s.i], kind === 'box' ? 1e-3 : 4 + edge * 0.12), `${kind} ${k}: sector ${s.i} covers ${a}, painted ${want[s.i]}`); }
    for (let i = 0; i < 300; i++) {
      const x = r.range(-150, 800), y = r.range(-150, 800); if (Math.min(...list.map((s) => edgeGap(s.p, x, y))) < 0.2) continue; const w = topmost(list, x, y), f = find(map, x, y), s = sectorAt(map, x, y);
      if (!(s ? s.i === w : w < 0) || f.length > 1 || (f.length === 1 && f[0] !== w)) bad++;
    }
    ok(bad === 0, `${kind} ${k}: ${bad} places in the wrong sector`);
  }
});

// ---- trace against a dumb one
function dumb(map, x0, y0, z0, x1, y1, z1) {      // tiny steps, then the exact wall it went through
  const n = 6000, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; let s = sectorAt(map, x0, y0);
  for (let i = 1; i <= n; i++) { const t = i / n, z = z0 + dz * t, q = sectorAt(map, x0 + dx * t, y0 + dy * t); if (!q) return t; if (q !== s && (z < q.floor || z > q.ceil || q.ceil <= q.floor)) return t; s = q; if (z < s.floor || z > s.ceil) return t; }
  return null;
}
group('trace against brute force', () => {
  const r = rng(9); let hits = 0;
  for (let k = 0; k < 120; k++) {
    const got = paint(r, k % 2 ? 'box' : 'mixed'); if (!got) continue; const { map } = got; for (const s of map.sectors) { s.floor = r.int(5) * 16; s.ceil = s.floor + (r() < 0.1 ? 0 : 40 + r.int(8) * 16); }
    for (let i = 0; i < 40; i++) {
      const x0 = r.range(0, 700), y0 = r.range(0, 700), s = sectorAt(map, x0, y0); if (!s || s.ceil <= s.floor) continue; const z0 = r.range(s.floor + 1, s.ceil - 1), a = r() * 7, d = r.range(20, 900), x1 = x0 + Math.cos(a) * d, y1 = y0 + Math.sin(a) * d, z1 = z0 + (r() < 0.3 ? 0 : r.range(-200, 200));
      const h = trace(map, x0, y0, z0, x1, y1, z1), w = dumb(map, x0, y0, z0, x1, y1, z1); if (h) hits++;
      // the dumb one may step over a corner thinner than its stride, never the other way round
      const fine = h ? (w === null ? thin(map, h, x1 - x0, y1 - y0, z1 - z0) : w >= h.t - 1e-6 && (w - h.t <= 2 / 6000 || thin(map, h, x1 - x0, y1 - y0, z1 - z0))) : w === null; ok(fine, `trace ${k}/${i}: says ${h && h.t}, brute force ${w}`);
      ok(sight(map, x0, y0, z0, x1, y1, z1) === !h, 'sight agrees'); if (!h) continue; const along = h.nx * (x1 - x0) + h.ny * (y1 - y0) + h.nz * (z1 - z0); ok(along <= 1e-9 && near(Math.hypot(h.nx, h.ny, h.nz), 1), 'the normal looks back');
      if (h.kind === 'wall') { const l = h.line, n = (h.side ? l.back : l.front); ok(near((h.x - l.x1) * l.nx + (h.y - l.y1) * l.ny, 0, 1e-4) && map.sectors[n.sector] === h.sector, 'the hit is on its line, from its sector'); const o = h.side ? l.front : l.back; if (o) { const b = map.sectors[o.sector]; ok(h.part === 'lower' ? h.z < b.floor + 1e-6 : h.part === 'upper' && h.z > b.ceil - 1e-6, 'the right part'); } else ok(h.part === 'mid', 'a whole wall is mid'); }
      else ok(near(h.z, h.kind === 'floor' ? h.sector.floor : h.sector.ceil, 1e-6) && h.line === null, 'on the floor or ceiling');
    }
  }
  ok(hits > 300, 'enough hits: ' + hits);
});
function thin(map, h, dx, dy, dz) { const d = Math.hypot(dx, dy, dz); for (let i = 1; i < 200; i++) { const t = i * 0.005 / 1; const x = h.x + dx / d * t, y = h.y + dy / d * t, z = h.z + dz / d * t, s = sectorAt(map, x, y); if (s && z >= s.floor && z <= s.ceil && s.ceil > s.floor) return true; } return false; }

group('trace by hand, linesIn', () => {
  const L = kit(); L.room({ ...A, ctex: 'sky' }, L.box(0, 0, 256, 256)); L.room({ ...A, floor: 32, ceil: 96 }, L.box(256, 0, 256, 256)); L.line([128, 0], [128, 256], { mid: 'bars', block: true }); L.line([64, 0], [64, 256], { block: 'body' }); const map = L.done({ loose: true });
  let h = trace(map, 32, 32, 40, 400, 32, 40); ok(h.line.front.mid === 'bars' && h.part === 'mid' && near(h.x, 128), 'bars stop a shot'); ok(sight(map, 32, 32, 40, 400, 32, 40) && !sight(map, 32, 32, 40, 400, 32, 40, { shots: true }), 'bars do not stop a look'); h = trace(map, 32, 32, 40, 400, 32, 40, { bodies: true }); ok(near(h.x, 64), 'a railing stops a body');
  h = trace(map, 200, 32, 10, 400, 32, 10); ok(h.part === 'lower' && near(h.x, 256) && h.nx === -1, 'a riser'); h = trace(map, 200, 32, 110, 400, 32, 110); ok(h.part === 'upper', 'a lintel'); h = trace(map, 200, 32, 40, 200, 32, 400); ok(h.kind === 'ceil' && h.sky && near(h.z, 128) && h.nz === -1, 'straight up into the sky'); h = trace(map, 200, 32, 40, 220, 32, -40); ok(h.kind === 'floor' && near(h.x, 210) && !h.sky, 'down to the floor'); ok(trace(map, 200, 32, 40, 200, 32, 40) === null, 'no way at all'); ok(near(trace(map, 200, 32, 40, 200, 300, 40).y, 256), 'a wall'); ok(trace(map, 200, 200, 40, 200, 256, 40)?.t === 1, 'a wall just at the end');
  const r = rng(4); for (let i = 0; i < 300; i++) { const { map: m } = i % 50 ? { map } : paint(r, 'box'), x = r.range(-50, 600), y = r.range(-50, 600), w = r() * 300, q = r() * 300, got = []; linesIn(m, x, y, x + w, y + q, (l) => got.push(l.i)); const want = m.lines.filter((l) => Math.max(l.x1, l.x2) >= x && Math.min(l.x1, l.x2) <= x + w && Math.max(l.y1, l.y2) >= y && Math.min(l.y1, l.y2) <= y + q).map((l) => l.i); ok(got.sort((a, b) => a - b).join() === want.join(), 'linesIn ' + i); }
});

// ---- bodies
const wallNear = (map, b, z, ledges = false) => {      // how far inside its radius is the nearest wall it may not pass? the slow way
  let worst = 0, which = null; const s = stand(map, b.x, b.y, b.r, z, b.step, b.h);
  for (const l of map.lines) {
    const front = l.nx * (b.x - l.x1) + l.ny * (b.y - l.y1) >= 0; if (!l.back && !front) continue;
    if (l.back && !l.block) { if (l.front.sector === l.back.sector) continue; const p = map.sectors[l.front.sector], q = map.sectors[l.back.sector], bottom = Math.max(p.floor, q.floor), top = Math.min(p.ceil, q.ceil); if (top - bottom >= b.h && bottom - Math.max(z, s.floor) <= b.step && top - Math.max(z, bottom) >= b.h && !(ledges && Math.abs(p.floor - q.floor) > b.drop)) continue; }
    const t = Math.max(0, Math.min(1, ((b.x - l.x1) * l.dx + (b.y - l.y1) * l.dy) / (l.len * l.len))), d = Math.hypot(b.x - l.x1 - l.dx * t, b.y - l.y1 - l.dy * t); if (b.r - d > worst) { worst = b.r - d; which = l; }
  }
  return [worst, which];
};
group('slide by hand', () => {
  const L = kit(); L.room(A, L.box(0, 0, 512, 256)); L.room({ ...A, wall: 'brick_red' }, L.box(128, 256, 64, 64)); L.room({ ...A, floor: 16 }, L.box(256, 0, 64, 128)); L.room({ ...A, floor: 64 }, L.box(400, 0, 112, 128)); L.line([0, 200], [100, 200], { name: 'n' }); L.solid(L.box(300, 240, 60, 16)); const map = L.done({ loose: true }), body = (x, y, o) => ({ x, y, z: 0, r: 16, h: 60, step: 20, drop: Infinity, ...o });
  let p = slide(map, body(30, 30), -100, 0); ok(near(p.x, 16, 1e-3) && p.y === 30 && p.hit && !p.hit.back, 'stops at a wall'); p = slide(map, body(30, 16), 100, -20); ok(near(p.x, 130, 1e-3) && near(p.y, 16, 1e-3), 'slides along a wall at full speed'); p = slide(map, body(50, 190), 0, 20); ok(p.crossed.length === 1 && p.crossed[0].name === 'n' && near(p.y, 210) && !p.hit, 'crosses a line once');
  let b = body(30, 240); for (let i = 0; i < 12; i++) { p = slide(map, b, 8, 2); b = { ...b, x: p.x, y: p.y }; } ok(near(b.x, 126, 1e-3), `no snag along a wall with a doorway in it (${b.x})`); p = slide(map, body(230, 60), 40, 0); ok(near(p.x, 270) && stand(map, p.x, p.y, 16, 0, 20, 60).floor === 16, 'walks up a step'); p = slide(map, body(360, 60), 60, 0); ok(near(p.x, 384, 1e-3), 'not up a ledge'); p = slide(map, body(430, 60, { z: 64 }), -80, 0); ok(near(p.x, 350), 'down a ledge'); p = slide(map, body(430, 60, { z: 64, drop: 24 }), -80, 0); ok(near(p.x, 416, 1e-3), 'not down a ledge with a short drop');
  p = slide(map, body(160, 200), 0, 400); ok(near(p.y, 304, 1e-3), 'through a doorway and no further, however fast'); p = slide(map, body(60, 60), 2000, 900); ok(sectorAt(map, p.x, p.y), 'very fast');
  b = body(8, 100); for (let i = 0; i < 6; i++) { p = slide(map, b, 0, 1); b = { ...b, x: p.x, y: p.y }; } ok(near(b.x, 16, 1e-3), 'eased out of a wall it was put in');
});
const walk = (map, name, walks, steps, seed) => {
  const r = rng(seed), rooms = map.sectors.filter((s) => s.ceil - s.floor >= 60), sizes = [[16, 60, Infinity], [14, 44, 24], [22, 64, 24], [30, 84, 24], [38, 96, 24], [16, 50, Infinity]]; let solid = 0, close = 0, leap = 0, worst = 0, whose = '', done = 0, stuck = 0, where = '';
  for (let k = 0; k < walks; k++) {
    const [rad, h, drop] = r.pick(sizes), b = { x: 0, y: 0, z: 0, r: rad, h, step: 20, drop }; let s, tries = 0;
    do { const q = r.pick(rooms), i = r.int(q.tris.length / 6) * 6, t = q.tris, u = r(), v = r() * (1 - u); b.x = t[i] + (t[i + 2] - t[i]) * u + (t[i + 4] - t[i]) * v; b.y = t[i + 1] + (t[i + 3] - t[i + 1]) * u + (t[i + 5] - t[i + 1]) * v; s = sectorAt(map, b.x, b.y); b.z = s ? stand(map, b.x, b.y, rad, s.floor, 20, h).floor : 0; } while ((!s || s.ceil - b.z < h || wallNear(map, b, b.z, true)[0] > 0) && ++tries < 200);
    if (tries >= 200) continue; done++; const sx = b.x, sy = b.y; let a = r() * 7, far = 0;
    for (let i = 0; i < steps; i++) {
      if (r() < 0.08) a = r() * 7; const d = r() < 0.05 ? 60 : r.range(1, 20), p = slide(map, b, Math.cos(a) * d, Math.sin(a) * d); if (Math.hypot(p.x - b.x, p.y - b.y) > d * 1.6 + 8.1) leap++; b.x = p.x; b.y = p.y; if (!sectorAt(map, b.x, b.y)) { solid++; break; }
      b.z = stand(map, b.x, b.y, rad, p.z, 20, h).floor; if (i % 4 === 0 || i === steps - 1) { const [w, l] = wallNear(map, b, b.z); if (w > 0.01) close++; if (w > worst) { worst = w; whose = `line ${l.i} at ${b.x.toFixed(1)},${b.y.toFixed(1)} z ${b.z} r ${rad}`; } } far = Math.max(far, Math.hypot(b.x - sx, b.y - sy));
    }
    // never stuck for good: from where it ended some way out is open
    let free = false; for (let i = 0; i < 16 && !free; i++) { const q = slide(map, b, Math.cos(i / 16 * 6.283) * 6, Math.sin(i / 16 * 6.283) * 6); free = Math.hypot(q.x - b.x, q.y - b.y) > 2; } if (!free) { stuck++; where = `${b.x.toFixed(1)},${b.y.toFixed(1)} r ${rad} z ${b.z}`; }
  }
  if (walks > 99) ok(done > walks * 0.9, `${name}: places to start (${done} of ${walks})`); ok(!solid, `${name}: ${solid} ended in solid`); ok(!close, `${name}: ${close} times closer than its radius, worst ${worst.toFixed(3)} (${whose})`); ok(!stuck, `${name}: ${stuck} stuck for good (${where})`); ok(!leap, `${name}: ${leap} leaps`); passed += done;
};

group('the checker', () => {
  const look = (f, want, what) => { const L = kit(); const hall = L.room(A, L.box(0, 0, 512, 256)); L.thing('player', 64, 64); f(L, hall); const c = checkMap(L.done()), said = [...c.errors, ...c.warnings].join(' | '); ok(want.test(said), `${what}: ${said || 'nothing was said'}`); return c; };
  const exit = (L) => L.exitSwitch([0, 64], [0, 128]), door = (L, o) => { L.door({ ...A, ceil: 96, face: 'door_red' }, L.box(512, 64, 16, 64), o); L.room(A, L.box(528, 0, 256, 256)); };
  look((L) => exit(L), /^$/, 'one room and an exit'); look(() => {}, /there is no exit/, 'no exit'); look((L) => { door(L, {}); L.exitSwitch([784, 64], [784, 128]); }, /^$/, 'through a door');
  look((L) => { door(L, { key: 'red' }); exit(L); L.thing('key_red', 700, 100); }, /red key at \(700, 100\) cannot be reached: is it behind its own door/, 'a key behind its own door'); look((L) => { door(L, { key: 'red' }); L.exitSwitch([784, 64], [784, 128]); L.thing('key_red', 300, 100); }, /^$/, 'a key before its door'); look((L) => { door(L, { key: 'red' }); exit(L); }, /there is none in the level/, 'no key');
  look((L) => { exit(L); L.room({ ...A, floor: -64 }, L.box(200, 64, 100, 100)); }, /no way out: from/, 'a pit'); look((L) => { exit(L); L.room({ ...A, floor: -64 }, L.box(200, 64, 128, 128)); for (let i = 0; i < 4; i++) L.room({ ...A, floor: -48 + i * 16 }, L.box(232 + i * 24, 64, 24, 64)); }, /^$/, 'a pit with stairs'); look((L) => { exit(L); L.room({ ...A, floor: 64, secret: true }, L.box(300, 64, 128, 128)); }, /the secret sector .* cannot be entered/, 'a secret too high');
  look((L) => { exit(L); L.room({ ...A, floor: 64 }, L.box(528, 0, 128, 256)); L.lift({ ...A, floor: 64 }, L.box(512, 64, 16, 64), { low: 0 }); L.thing('roll', 600, 100); }, /^(?!.*cannot).*$/, 'up a lift'); look((L) => { exit(L); L.room({ ...A, floor: 64 }, L.box(560, 0, 128, 256)); L.lift({ ...A, floor: 64 }, L.box(512, 64, 48, 64), { low: 0, by: 'walk' }); L.thing('roll', 600, 100); }, /roll at .* cannot be reached/, 'a lift that only goes when you are on it is no way up');
  look((L) => { exit(L); L.line([256, 0], [256, 256], { mid: 'bars', block: true }); L.thing('roll', 400, 100); }, /roll at \(400, 100\) cannot be reached/, 'behind bars'); look((L) => { exit(L); L.line([256, 0], [256, 256], { mid: 'bars', block: true }); L.thing('roll', 400, 100, { unreachable: true }); }, /^$/, 'behind bars on purpose'); look((L) => { exit(L); L.room(A, L.box(512, 100, 64, 24)); L.room(A, L.box(576, 64, 128, 128)); L.thing('roll', 640, 100); }, /cannot be reached/, 'a gap he does not fit'); look((L) => { exit(L); L.room(A, L.box(512, 100, 128, 48)); }, /only 48 wide at/, 'a narrow corridor');
  look((L) => { L.room(A, L.box(512, 0, 16, 256)); L.room({ ...A, floor: 128, tag: 'c', machine: { type: 'floor', to: 0 } }, L.box(528, 0, 16, 256)); L.room(A, L.box(544, 0, 128, 256)); L.exitSwitch([672, 64], [672, 128]); L.switch([0, 64], [0, 128], { tag: 'c' }); }, /^$/, 'a wall that sinks'); look((L) => { exit(L); L.room({ ...A, light: 40 }, L.box(512, 0, 128, 128)); }, /nearly dark/, 'dark'); look((L) => { exit(L); L.thing('cow', 500, 100); }, /cow at \(500, 100\) stands in a wall: 12 away/, 'a cow in a wall');
  const teleport = look((L) => { L.room(A, L.box(1000, 0, 256, 256)); L.trigger([300, 0], [300, 256], { teleport: 'x' }); L.thing('spot', 1100, 100, { name: 'x' }); L.exitSwitch([1256, 64], [1256, 128]); }, /^$/, 'by teleport'); ok(teleport.reached.size === 2, 'both rooms');
});

const t0 = performance.now(), test = await loadLevel('test'), first = performance.now() - t0;
group('the test level', () => {
  sound(test, 'test'); const c = checkMap(test); ok(!c.errors.length, 'the checker: ' + c.errors.join(' | ')); ok(test.sectors.length >= 30 && test.sectors.length <= 60, 'sectors: ' + test.sectors.length);
  const kinds = new Set(test.sectors.filter((s) => s.machine).map((s) => s.machine.type)); ok(['door', 'lift', 'floor', 'ceil', 'crusher', 'light'].every((k) => kinds.has(k)), 'every machine');
});
group('10000 walks in the test level', () => walk(test, 'test level', 10000, 40, 3));
group('walks with the machines moved', () => { for (const s of test.sectors) if (s.machine) { const m = s.machine; if (m.type === 'door') s.ceil = m.open; if (m.type === 'lift') s.floor = m.low; if (m.type === 'floor') s.floor = m.to; if (m.type === 'ceil') s.ceil = m.to; } walk(test, 'machines moved', 1500, 60, 8); });
group('walks in random paintings', () => { const r = rng(21); for (let k = 0; k < 200; k++) { const got = paint(r, k % 2 ? 'box' : 'mixed'); if (!got) continue; for (const s of got.map.sectors) { s.floor = r.int(6) * 8; s.ceil = 200; } walk(got.map, 'painting ' + k, 30, 120, k + 1); } });
const times = []; for (let i = 0; i < 15; i++) { const { default: build } = await import('../js/levels/test.js'), t = performance.now(); build({ level }); times.push(performance.now() - t); } times.sort((a, b) => a - b);
console.log(`compile of the test level: first ${first.toFixed(0)} ms with loading, then ${times[7].toFixed(1)} ms (middle of 15)`);
console.log(`${failed ? 'FAILED' : 'passed'}: ${passed} checks, ${failed} failures, ${((performance.now() - t00) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
