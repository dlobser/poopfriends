// The stage: turns a race (js/game) into what is on the screen (CONTRACT.md section 4).
//   path.js    the drain as angles and what lies under which bridge      camera.js  one camera a poop: rides the middle line, turns with the pipe ahead
//   layout.js  the rectangles, the gauge, how close a view looks         poop.js    the poops        things.js  what lies in the pipes
//   scenes.js  the bowl and the end                                      util.js    springs, the draw list, the particles
import { TUNE, ZONES, THINGS } from '../core/catalog.js';
import { DrawList, Fx, SPLAT, DROP, BUB, clamp, num } from './util.js';
import { createPath } from './path.js';
import { createLayout, speedOf } from './layout.js';
import { Camera, MOUTH, endZoom } from './camera.js';
import { Poop } from './poop.js';
import { Things } from './things.js';
import { Bowl, End } from './scenes.js';

const MARKS = 40, NONE = [], PICKED = { roll: 'One more life!', bubble: 'Bubble!', chili: 'Chili!', prune: 'Small!', flush: 'Whoosh!', clog: 'Hairball thrown!' }, OUCH = ['Splat!', 'Bonk!', 'Ow!', 'Squish!'];

export function createStage({ race, drain, mode = 'one', steady = true } = {}) {
  drain = drain || race.drain; const path = createPath(drain), cams = [new Camera(path), new Camera(path)].map((c) => { c.steady = steady !== false; return c; }), fx = new Fx(drain.seed | 0), draw = new DrawList();
  const S = { views: [], ghost: [[], []], items: draw.items, itemN: 0, parts: fx.parts, partN: 0, texts: [], layout: null, events: [], state: { busy: false, scene: 'bowl' },
    // for the stage's own parts
    race, drain, path, fx, draw, time: 0, poops: [], marks: [], cams };
  const pool = [], zoneOf = [-1, -1], calm = [0, 0], led = [-9, -9]; let started = false, gone = false, counted = 0, oops = 0;
  S.poops = [new Poop(S, 0), new Poop(S, 1)]; const things = new Things(S), bowl = new Bowl(S), end = new End(S); let markN = 0;

  /* ---- what can be seen ---- */
  S.seenIn = (v, x, y, r) => { const V = S.views[v], c = V.cam, z = c.zoom, dx = x - c.x, dy = y - c.y, co = Math.cos(c.rot), si = Math.sin(c.rot), sx = V.ax + z * (co * dx - si * dy), sy = V.ay + z * (si * dx + co * dy), m = r * z; return sx > V.x - m && sx < V.x + V.w + m && sy > V.y - m && sy < V.y + V.h + m; };
  S.seen = (x, y, r) => { for (let v = 0; v < S.views.length; v++) if (S.seenIn(v, x, y, r)) return true; return false; };
  const viewOf = (p) => { for (let v = 0; v < S.views.length; v++) if (S.views[v].player === p) return v; return -1; };

  /* ---- words: a place in a view as parts of its width and height, so a new shape of sheet moves them along ---- */
  S.say = (v, kind, text, fx0, fy, size, life, player) => {
    if (v < 0 || v >= S.views.length) return; const T = S.texts; let o = null; for (let i = 0; i < T.length; i++) if (T[i].view === v && (T[i].kind === kind || (T[i].fy === fy && kind !== 'out'))) o = T[i];      // one of a kind in a view, and never two on one spot
    if (!o) { o = pool.pop() || {}; T.push(o); } o.kind = kind; o.text = text; o.fx = fx0; o.fy = fy; o.want = size; o.life = life; o.t = 0; o.view = v; o.player = player; o.x = o.y = 0; o.size = size; word(o);
  };
  function word(o) { const V = S.views[o.view]; if (!V) return; o.x = V.x + V.w * o.fx; o.y = V.y + V.h * o.fy; o.size = o.want * clamp(Math.min(V.w / 700, V.h / 620), 0.6, 1.35); }
  function words(dt) { const T = S.texts; let k = 0; for (let i = 0; i < T.length; i++) { const o = T[i]; o.t += dt / o.life; if (o.t < 1 && o.view < S.views.length) { word(o); T[k++] = o; } else pool.push(o); } T.length = k; }

  /* ---- what the race says ---- */
  function handle(e) {
    const p = e.p === 1 ? 1 : 0, P = S.poops[p], q = race.poops[p], v = viewOf(p);
    switch (e.type) {
      case 'count': count(e.n); break;
      case 'go': go(); break;
      case 'lean': P.turned(); break;
      case 'hit': if (e.soft) { P.squash = Math.max(P.squash, 0.45); mark(e, p); S.events.push({ type: 'scrape', p }); fx.burst(DROP, num(e.x, q.x), num(e.y, q.y), 6, 170, 0.4, 0.8, 0.3, 0.8, P.tint, 3, P.up); S.say(v, 'hit', 'Scrape!', 0.5, 0.17, 40, 0.6, p); break; }
        P.hit(); mark(e, p); fx.burst(DROP, num(e.x, q.x), num(e.y, q.y), 14, 260, 0.5, 1.2, 0.4, 0.95, P.tint, 3, P.up); if (e.lives > 0) S.say(v, 'hit', OUCH[fx.R.int(4)], 0.5, 0.17, 56, 0.9, p); break;
      case 'pop': fx.burst(BUB, q.x, q.y, 18, 280, 0.5, 1, 0.3, 0.9, 0, 3, P.up); S.say(v, 'hit', 'Pop!', 0.5, 0.17, 56, 0.9, p); break;
      case 'stuck': S.say(v, 'stuck', 'Stuck!', 0.5, 0.5, 76, e.free ? Math.min(2.2, e.free) : 2.2, p); break;
      case 'up': if (e.rescued) S.say(v, 'pick', 'Plunged free!', 0.5, 0.17, 46, 1.2, p); break;
      case 'pick': { let t = null; for (let i = 0; i < race.things.length; i++) if (race.things[i].id === e.id) t = race.things[i]; things.pop(t); S.say(v, 'pick', PICKED[e.kind] || THINGS[e.kind].name, 0.5, 0.17, 46, 1.1, p); break; }
      case 'effect': if (e.on && (e.kind === 'boost' || e.kind === 'flush')) S.events.push({ type: 'whoosh', p }); break;
      case 'clog': S.say(viewOf(e.to), 'pick', 'Hairball ahead!', 0.5, 0.17, 46, 1.4, e.to); fx.burst(DROP, num(e.x), num(e.y), 10, 200, 0.5, 1, 0.4, 0.8, 0xe6f7fa, 3, false); break;
      case 'near': S.events.push({ type: 'scrape', p }); fx.burst(BUB, q.x, q.y, 5, 120, 0.4, 0.5, 0.2, 0.8, 0, 3, P.up); break;
      case 'lead': if (S.time - led[p] > 4 && num(race.time) > 3) { led[p] = S.time; S.say(v, 'lead', 'In the lead!', 0.5, 0.17, 40, 1.2, p); } break;
    }
  }
  function count(n) { if (!(n > 0) || n === counted) return; counted = n; for (let v = 0; v < S.views.length; v++) S.say(v, 'count', String(n), 0.5, 0.42, 150, 0.95, S.views[v].player); }
  function go() { if (gone) return; gone = true; S.events.push({ type: 'plunge' }); for (let v = 0; v < S.views.length; v++) S.say(v, 'go', 'Flush!', 0.5, 0.7, 120, 0.8, S.views[v].player); }
  /** A hit leaves a splat there for the rest of the race; the oldest of forty makes room. */
  function mark(e, p) { const i = markN++ % MARKS, m = S.marks[i] || (S.marks[i] = {}), q = race.poops[p]; m.s = SPLAT[fx.R.int(4)]; m.x = num(e.x, q.x); m.y = num(e.y, q.y); m.a = num(e.a) + fx.R.range(-0.4, 0.4); m.k = fx.R.range(0.7, 1); m.tint = S.poops[p].mark; m.up = S.poops[p].up; }

  /* ---- a step ---- */
  S.step = (dt = 1 / 60) => {
    dt = clamp(num(dt), 0, 0.25); S.time += dt; S.events.length = 0; const st = race.state || NONE, time = num(race.time), over = st.phase === 'over', n = S.views.length;
    if (dt > 0 && !started) { started = true; if (st.phase === 'count') S.events.push({ type: 'swirl' }); }      // not on the step(0) nobody listens to
    if (dt > 0) for (const e of race.events || NONE) try { handle(e); } catch (err) { if (oops++ < 4) console.error('[stage]', e.type, err); }
    if (st.phase === 'count') count(st.count); else if (st.phase === 'run') go();
    if (over && !end.on) { while (S.texts.length) pool.push(S.texts.pop()); end.start(); S.state.busy = true; S.state.scene = 'end'; }
    if (!over) S.state.scene = st.phase === 'count' ? 'bowl' : 'run';
    end.step(dt);
    draw.start();
    for (let p = 0; p < 2; p++) {      // the cameras first (both poops', seen or not, so that turning a phone never finds one asleep), then what they show
      const q = race.poops[p], v = viewOf(p), V = v >= 0 ? S.views[v] : S.views[0], C = cams[p], won = end.on && end.w === p; C.step(dt, q, V, bowl, time, won && end.out ? end.at : null);
      C.dim += ((q.state === 'out' && !won ? 0.5 : over && !won ? 0.25 : 0) - C.dim) * (1 - Math.exp(-dt * 3)); if (v >= 0) V.dim = C.dim < 0.004 ? 0 : C.dim;
      if (gone && !over && q.state !== 'bowl' && q.zone !== zoneOf[p] && time > 1) { zoneOf[p] = q.zone; const z = ZONES[q.zone]; if (z) S.say(v, 'zone', z.name, 0.5, 0.09, 40, 2, p); }
      if (!over && Math.abs(C.rot.v) > 1.5 && S.time - calm[p] > 3) { calm[p] = S.time; S.events.push({ type: 'whoosh', p }); }
    }
    for (let p = 0; p < 2; p++) S.poops[p].step(dt, race.poops[p]);
    if (!gone || time < 0.6) bowl.draw(draw, time);
    const A = end.at; for (let v = 0; v < n; v++) if (S.seenIn(v, A.x, A.y, 900)) { const V = S.views[v], z = endZoom(V), o = draw.add('outfall', A.x, A.y, A.a - Math.PI / 2, 1, 0, false, v); o.kx = Math.max(1, V.w / z / 880); o.ky = Math.max(1, V.h * (1 - MOUTH) / z / 565); }      // stretched so the water fills this view, whatever its shape
    for (let i = 0; i < S.marks.length; i++) { const m = S.marks[i]; if (S.seen(m.x, m.y, 50)) { const o = draw.add(m.s, m.x, m.y, m.a, m.k, 0, m.up); o.tint = m.tint; o.al = 0.85; } }
    things.step(dt); for (let v = 0; v < n; v++) { const own = S.views[v].player; S.poops[1 - own].draw(draw, race.poops[1 - own], v, false); S.poops[own].draw(draw, race.poops[own], v, true); }      // in each view its own poop lies on top
    draw.end(); S.itemN = draw.n; fx.step(dt); S.partN = fx.n; words(dt);
    for (let v = 0; v < n; v++) { const g = S.ghost[v], q = race.poops[S.views[v].player]; g.length = 0; if (q.state !== 'bowl') { const w = Math.max(num(q.v), speedOf(q.zone) * 0.6); path.bridges(q.seg | 0, num(q.i), 40, w * 0.9, g); } }
    const f0 = num(race.poops[0].depth), f1 = num(race.poops[1].depth), low = Math.max(f0, f1) - TUNE.maxGap / (drain.length || 1);
    for (let p = 0; p < 2; p++) { const o = S.layout.gauge.pips[p]; o.f = clamp(Math.max(p ? f1 : f0, low), 0, 1); o.stuck = race.poops[p].state === 'out'; }
    if (end.done && S.state.busy) { S.state.busy = false; S.state.scene = 'result'; }
  };
  /** the camera stands still (true) or turns with the pipe (false): main, from the Camera setting */
  S.setSteady = (on) => { for (const c of cams) { c.steady = on !== false; c.settle(); } };
  S.resize = () => { S.layout = createLayout({ mode, drain, cams }); S.views = S.layout.views; S.ghost = S.views.map(() => []); for (const c of cams) c.settle(); };
  S.skip = () => { if (!S.state.busy) return; end.finish(); for (const c of cams) c.end = c.end > 0 || end.out ? 1 : 0; fx.clear(); S.step(0); S.state.busy = false; S.state.scene = 'result'; };
  S.resize(); S.step(0); return S;
}
