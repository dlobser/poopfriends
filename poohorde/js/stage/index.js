// The stage: turns a run (js/game) into what is on the screen (CONTRACT.md section 4). Pure: no DOM. In the order things happen in a step:
//   the run's events -> the friends -> the camera -> the paint -> zones, furniture, cleaners, corn, shots, jets -> particles, words -> the list the renderer draws.
// Layer 0 (flat), 2 (flying) and 3 are built afresh; layer 1 (standing) is a list that lives on and is only put in order again (parts.js, Stand). What is out of the picture is not listed.
import { VIEW, WAVES, ROOMS, BOSSES, FOODS } from '../core/catalog.js';
import { Fx, Layer, Stand, createChance, clamp, num, DROP, PUFF, STAR } from './parts.js';
import { Camera } from './camera.js';
import { Floor } from './floor.js';
import { Friend } from './friends.js';
import { Cleaners, sparks } from './cleaners.js';
import { Things } from './things.js';
import { Words } from './words.js';

const NONE = Object.freeze([]), WON = 4.2, LOST = 2.8;
const STATE = { phase: 'intro' };

export function createStage({ run, point = null } = {}) {
  run = run || {}; run = Array.isArray(run.players) ? run : Object.assign(Object.create(run), { players: [] });
  const seed = num(run.seed, 1) * 7919 + 17, evPool = [], events = [], items = [];
  const C = {
    run, point, R: createChance(seed), fx: new Fx(seed), flat: new Layer(0), air: new Layer(2), stand: new Stand(), bands: [], friends: [], time: 0, frame: 0, scene: 'intro', lost: false, quiet: false, slow: 1, slowT: 0, headroom: 0, boss: null, exit: null, stride: 380, sinceKill: 9, streak: 0, arena: run.arena || { w: 2400, h: 1500 },
    DROP, BLORT: ['BLOOORT!', 'KER-PLOP!', 'BRAAAP!', 'SPLOOSH!', 'FWOOMPH!'],
    emit(type, x, y, p) { let o = evPool[events.length]; if (!o) o = evPool[events.length] = { type: '', x: 0, y: 0, p: -1 }; o.type = type; o.x = x; o.y = y; o.p = p; events.push(o); },
    see(x, y, m) { const v = C.view; return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m; },
    /** does a thing this big, standing here, stand in front of a friend? Then it is let through a little: you must always see yourself */
    hides(x, foot, w, h) { const F = C.friends; for (let i = 0; i < F.length; i++) { const f = F[i], d = foot - f.y; if (d > 0 && d < h - 24 && Math.abs(x - f.x) < w * 0.5 + 10) return true; } return false; },
    rings: (x, y, r, life, tint, al) => C.things.ring(x, y, r, life, tint, al), propJolt(k) { C.things.joltV += 3.2 * k; },
  };
  const camera = C.camera = new Camera(C), floor = C.floor = new Floor(C), cleaners = new Cleaners(C), words = C.words = new Words(C), things = C.things = new Things(C); C.cam = camera.cam; C.view = camera.view;
  for (let i = 0; i < Math.min(2, run.players.length); i++) if (run.players[i]) C.friends.push(new Friend(C, i));
  // how far a waddle goes: the figure module says (in a page only; under node there is none)
  if (typeof document !== 'undefined') import('../figure/index.js').then((m) => { const w = m && m.STRIDE && m.STRIDE.waddle; if (w > 20) C.stride = w; }).catch(() => {});

  const S = {
    run, cam: camera.cam, arena: C.arena, room: run.room || 'bathroom', items, itemN: 0, figures: C.friends.map((f) => f.fig), fx: { parts: C.fx.parts, partN: 0, bands: C.bands, texts: words.texts }, paint: floor.paint, shake: camera.shake,
    state: { busy: false, scene: 'intro', low: [0, 0] }, layout: words.layout, events, get headroom() { return C.headroom; }, set headroom(v) { C.headroom = num(v); },
    toSheet: (x, y) => [(x - C.cam.x) * C.cam.zoom + VIEW.w / 2, (y - C.cam.y) * C.cam.zoom + VIEW.h / 2],
    toFloor: (sx, sy) => [(sx - VIEW.w / 2) / C.cam.zoom + C.cam.x, (sy - VIEW.h / 2) / C.cam.zoom + C.cam.y],
    resize() { camera.fresh = true; tick(0); }, step, debug: C,
  };
  let phase = '', room = S.room, wave = -1, sceneT = 0, over = 0;

  const waveNo = () => clamp(num(run.wave) + 1, 1, WAVES.length), roomName = () => (ROOMS[run.room] || ROOMS.bathroom).name;
  function enter(ph, st) {
    sceneT = 0; C.scene = ph === 'won' || ph === 'lost' ? 'end' : ph === 'wave' || ph === 'sweep' || ph === 'break' ? ph : 'intro'; C.lost = ph === 'lost';
    if (ph === 'intro') { const first = phase === '' || st.newRoom || wave < 0; if (first) for (const f of C.friends) f.walkIn(); words.add('wave', `Wave ${waveNo()}: ${roomName()}`, VIEW.w / 2, VIEW.h * 0.3, -1, true); if (first) words.add('call', (ROOMS[run.room] || ROOMS.bathroom).text, VIEW.w / 2, VIEW.h * 0.3 + 64, -1, true); }
    else if (ph === 'break') { for (const f of C.friends) f.eatT = 9; }
    else if (ph === 'won') { over = WON; } else if (ph === 'lost') { over = LOST; camera.jolt(0.5); }
    wave = num(run.wave);
  }
  function newRoom() { room = S.room = run.room; floor.reset(); C.fx.partN = 0; C.quiet = true; camera.fresh = true; }

  const typeOf = (e) => (typeof e.enemy === 'string' ? e.enemy : e.enemy && e.enemy.type) || '';
  function hear(e, n) {
    const x = num(e.x), y = num(e.y), f = C.friends[e.p], fx = C.fx, seen = C.see(x, y, 40);
    switch (e.type) {
      case 'hit': if (seen) { if (e.kind !== 'mess' && n.hit++ < 6) sparks(C, x, y, e.crit); if (e.dmg >= 1) words.damage(x, y, e.dmg, e.crit); } break;
      case 'kill': C.sinceKill = 0; C.streak++; break;
      case 'fire': if (f) { f.kick(e.weapon === 'corn' || e.weapon === 'log' ? -2.4 : -0.8); if (e.weapon === 'corn' && fx.q > 0.3) fx.burst(PUFF, f.x + f.dx * 26, f.y - 26, 2, 60, 0.25, 0.2, 0.5, 0xfff2c0, 0, 2, 0.5, 0, 2); } break;
      case 'blast': if (seen) { const r = num(e.r, 90); camera.jolt(clamp(r / 420, 0.12, 0.4)); things.ring(x, y, r, 0.3, 0xffffff, 0.55); if (n.blast++ < 4) { const c = f ? num(run.players[e.p].color) : floor.last; fx.burst(DROP, x, y - 8, 12, 300, 0.45, 1.1, 0.5, c, 800, 0, 1, 200, 2, y + 40); fx.burst(PUFF, x, y - 8, 3, 90, 0.35, 0.5, 1.2, 0xe9dfc8, 0, 2, 0.4, 0, 2); } } break;
      case 'splat': if (seen && n.splat++ < 5) fx.burst(DROP, x, y - 6, num(e.r) > 40 ? 5 : 2, 130, 0.3, 0.7, 0.35, floor.last, 700, 0, 0.95, 120, 2, y + 12); break;
      case 'big': if (f) f.big(num(run.players[e.p].color)); break;
      case 'gutfull': if (f) { f.kick(5); things.ring(f.x, f.y, 90, 0.4, 0xffffff, 0.8); } break;
      case 'hurt': if (f) { f.kick(-6); camera.jolt(clamp(0.25 + num(e.dmg) / 60, 0.25, 0.6)); fx.burst(STAR, f.x, f.y - 50, 3, 190, 0.45, 0.4, 0.25, 0, 300, 0, 1, 80, 3); } break;
      case 'down': if (f) { camera.jolt(0.7); C.slowT = 0.25; words.add('call', C.friends.length > 1 ? 'Help!' : 'Oh no...', f.x, f.y - f.tall, e.p); } break;
      case 'revive': if (f) { things.ring(f.x, f.y, 110, 0.5, 0xffffff, 1); fx.burst(['heart'], f.x, f.y - 50, 6, 140, 0.8, 0.45, 0.3, 0, -40, 1.5, 1, 60, 3); words.add('call', 'Up you get!', f.x, f.y - f.tall, e.p); } break;
      case 'corn': words.gain('corn', num(e.p), num(e.n, 1)); break;
      case 'pickup': if (f) { if (e.kind === 'donut') words.gain('heal', e.p, 25); else if (e.kind === 'magnet') words.add('call', 'All the corn!', f.x, f.y - f.tall - 14, e.p); else if (e.kind === 'beancan') words.add('call', 'Beans!', f.x, f.y - f.tall - 14, e.p); else if (e.kind === 'lunchbox') words.add('call', 'A lunchbox!', f.x, f.y - f.tall - 14, e.p); fx.burst(STAR, f.x, f.y - 50, 5, 160, 0.6, 0.35, 0.2, 0, 100, 0, 1, 90, 3); } break;
      case 'levelup': for (const g of C.friends) { things.ring(g.x, g.y, 120, 0.5, 0xf6c434, 0.9); fx.burst(STAR, g.x, g.y - 50, 6, 220, 0.7, 0.5, 0.25, 0, 200, 0, 1, 160, 3); } if (C.friends[0]) { const g = C.friends[0]; words.add('level', '+1 to choose!', g.x, g.y - g.tall - 50); } break;
      case 'dash': if (seen) C.emit('whoosh', x, y, -1); break;
      case 'bossin': { const id = typeof e.boss === 'string' ? e.boss : typeOf(e); cleaners.arrive = 0.5; const B = BOSSES[id] || (run.state && run.state.boss && BOSSES[run.state.boss.type]); if (B) words.add('boss', B.name, VIEW.w / 2, VIEW.h * 0.3, -1, true); break; }
      case 'bossout': cleaners.out = 0.2; break;
      case 'bossrage': camera.jolt(0.8); break;
      case 'slam': if (seen) { camera.jolt(0.8); things.ring(x, y, num(e.r, 160), 0.4, 0xffffff, 0.9); C.propJolt(0.8); } break;
      case 'suds': if (seen) fx.burst(['bubble.0', 'bubble.1'], x, y, 8, 160, 0.7, 0.4, 0.8, 0, -60, 2, 0.9, 30, 2); break;
      case 'squirt': if (seen && fx.q > 0.3) fx.burst(['bubble.0'], x, y - 60, 3, 110, 0.4, 0.3, 0.5, 0, 0, 2, 0.8, 0, 2); break;
      case 'sweep': for (const g of C.friends) g.kick(6); break;
      case 'card': if (f) f.eat(e.kind === 'food' || FOODS[e.id] ? 'eat' : 'cheer'); break;
      case 'room': if (run.room !== room) newRoom(); break;
    }
  }
  const N = { hit: 0, blast: 0, splat: 0 };

  function tick(dt) {
    const st = run.state || STATE, ph = st.phase || 'wave'; C.time += dt; C.frame++; C.arena = S.arena = run.arena || C.arena; C.sinceKill += dt; if (C.sinceKill > 1.2) C.streak = 0;
    if (C.slowT > 0) { C.slowT -= dt; C.slow = 0.22; } else C.slow = Math.min(1, C.slow + dt * 5);
    C.flat.n = C.air.n = 0; const n = num(run.enemyN); C.fx.q = clamp(1.15 - n / 260, 0.3, 1) * (C.fx.partN > 420 ? 0.4 : 1);
    if (run.room && run.room !== room) newRoom();
    sceneT += dt; if (ph !== phase || (ph === 'intro' && num(run.wave) !== wave)) { enter(ph, st); phase = ph; }
    N.hit = N.blast = N.splat = 0; if (dt > 0) { const E = run.events || NONE; for (let i = 0; i < E.length; i++) if (E[i]) hear(E[i], N); }
    for (const f of C.friends) f.step(dt); camera.step(dt); S.state.low[0] = C.friends[0] ? C.friends[0].low : 0; S.state.low[1] = C.friends[1] ? C.friends[1].low : 0;
    things.zones(dt); things.furniture(dt); cleaners.step(dt); things.corn(dt); if (dt > 0) floor.step(dt); things.shots(); things.jets(); C.fx.step(dt * C.slow); words.step(dt);
    if (C.scene === 'end') { if (over > 0) { over -= dt; if (!C.lost && !C.exit && C.R.next() < dt * 9) { const v = C.view, p = C.fx.part(C.R.next() < 0.5 ? 'star' : 'bubble.1', C.R.range(v.x0, v.x1), v.y0, 0, 160, 2.6, 0.6, 0.6, 0, 40, 0, 1, 3); p.av = 2; } } S.state.busy = over > 0 || !!C.exit; } else S.state.busy = false;
    S.state.scene = C.scene; C.quiet = false;
    // the list
    C.stand.sort(); let k = 0; const F = C.flat, L = C.stand, A = C.air; for (let i = 0; i < F.n; i++) items[k++] = F.l[i]; for (let i = 0; i < L.n; i++) if (L.l[i].on) items[k++] = L.l[i]; for (let i = 0; i < A.n; i++) items[k++] = A.l[i]; S.itemN = k; S.fx.partN = C.fx.partN;
  }
  function step(dt) { events.length = 0; tick(clamp(num(dt), 0, 0.1)); }
  tick(0); return S;
}
