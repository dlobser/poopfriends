// The CPU player: a decent kid, not a machine. Once per logic step it looks at game.state (a little late),
// and returns the buttons it would be holding.
//
//   reflexes   dig out, run from a cloud, side-step a lob, jump a boulder
//   act        the thing it has committed to: lob, squat, slam jump, ability. Runs until done or timed out
//   goal       where to walk: food, a spot to lob from, somewhere else. Reconsidered several times a second
//   watchdog   nothing achieved for a second or so: do something silly instead
import { createRng } from '../core/rng.js';
import { num, clamp, height, width, face, signOr, gravity as fallG } from './util.js';
import { platUnder, buildNav, clearDrop, speedFor, arcClear, arcLand } from './nav.js';
import { TUNING } from '../game/tuning.js';

const DT = 1 / 60;
const LEVELS = [
  { delay: 24, think: 0.45, aim: 0.17, ability: 0.10, pause: 0.9,  slam: 0.25, bomb: 0.25, dodge: 0.05, greedy: 1, mash: 8, lead: 0.2 },
  { delay: 13, think: 0.24, aim: 0.075, ability: 0.34, pause: 0.35, slam: 0.5,  bomb: 0.6,  dodge: 0.4,  greedy: 2, mash: 6, lead: 0.6 },
  { delay: 6,  think: 0.12, aim: 0.03, ability: 0.7,  pause: 0.08, slam: 0.75, bomb: 0.9,  dodge: 0.8,  greedy: 3, mash: 5, lead: 0.95 },
];
const HIST = 32;
const RAD = Math.PI / 180;
const BUTTONS = ['left', 'right', 'up', 'down', 'poop', 'a', 'b'];
/** How much it wants each kind, before the situation is looked at. */
const TASTE = { pellets: 1, log: 1, softserve: 1.05, mush: 1.15, squirts: 1.05, boulder: 0.95, gas: 0.55 };
const THREAT = new Set(['pelletStorm', 'jet', 'trunk', 'propeller']);

export function makeBot(app, i, level, abilities) {
  const L = LEVELS[clamp(Math.round(num(level, 1)), 0, 2)];
  const rng = createRng(((app && app.rng && app.rng.next ? num(app.rng.next(), 0.5) : Math.random()) * 4294967296 + i * 7919) >>> 0);
  const out = {};
  const blank = () => { for (const b of BUTTONS) out[b] = false; return out; };
  blank();

  // what it saw of the enemy, a few steps back
  const hist = Array.from({ length: HIST }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  const en = {};              // the enemy as the bot believes it to be now
  const c = { tick: 0 };      // the view the abilities' ai functions get
  let tick = 0, seen = 0, thinkT = 0, restT = 0;
  let act = null, goal = null, nav = null, navLevel = null, plats = [];
  let dropPlan = '';
  let upHeld = 0, wasMash = 0, lastX = 0, blockT = 0, dropT = 0, airWant = false, airPlan = '';
  let mark = { x: 0, y: 0, loads: 0, score: 0, t: 0 }, idle = 0, dodgeT = 0, dodgeDir = 1, dodgeRoll = false, lastMoveKey = '';
  const avoid = new Map();    // food id -> tick until which it is not worth trying again

  const go = (dir) => { if (dir > 0) out.right = true; else if (dir < 0) out.left = true; };
  const gravity = () => {
    const env = app.catalog && app.catalog.ENV;
    return num(env && env.gravity && env.gravity[1], 1500);
  };
  const fighterG = () => fallG(app.game && app.game.ctx);
  const lobT = () => { const T = app.game && app.game.ctx && app.game.ctx.TUNING; return (T && T.lob) || TUNING.lob; };
  const HOT = () => { const T = app.game && app.game.ctx && app.game.ctx.TUNING; return num(T && T.hotSpeed, TUNING.hotSpeed); };
  const pooOf = (load) => (load && app.catalog && app.catalog.POO && app.catalog.POO[load.poo]) || null;
  const loads = (p) => (p.gut ? p.gut.length : 0);

  /* ── seeing ── */
  function look(S, me, foe) {
    const h = hist[tick % HIST];
    h.x = foe.x; h.y = foe.y; h.vx = num(foe.vx); h.vy = num(foe.vy);
    if (seen < HIST) seen++;
    const o = hist[(tick - Math.min(L.delay, seen - 1) + HIST * 2) % HIST];
    const late = Math.min(L.delay, seen - 1) * DT * L.lead;
    en.x = clamp(o.x + o.vx * late, 20, 1580); en.y = o.y; en.vx = o.vx; en.vy = o.vy;
    en.h = height(foe); en.w = width(foe); en.onGround = foe.onGround !== false;
    en.stun = num(foe.stun); en.squash = num(foe.squash); en.slime = num(foe.slime); en.buried = num(foe.buried); en.invuln = num(foe.invuln);
    en.gut = foe.gut; en.move = foe.move; en.facing = foe.facing;

    c.me = me; c.en = en; c.state = S; c.tick = tick; c.facing = face(me);
    c.dx = en.x - me.x; c.dy = en.y - me.y; c.adx = Math.abs(c.dx); c.dir = signOr(c.dx, 1);
    c.dist = Math.hypot(c.dx, c.dy);
    c.myPlat = platUnder(plats, me.x, me.y); c.enPlat = platUnder(plats, en.x, en.y);
    c.sameTier = Math.abs(c.dy) < 46;
    c.clearDrop = clearDrop(plats, me.x, me.y, en.y);
    const aimedAtMe = signOr(me.x - foe.x, 1) === -face(foe);
    c.incoming = c.adx < 900 && ((!!foe.move && foe.move.id === 'lob' && aimedAtMe && (foe.move.firing || num(foe.move.charge) > 0.35))
      || (!!foe.ability && THREAT.has(foe.ability.id) && c.adx < 620));
    c.cloud = null;
    for (const k of S.clouds || []) if (k.owner !== i && Math.hypot(k.x - me.x, k.y - (me.y - 40)) < num(k.r, 100) + 20) c.cloud = k;
    c.inCloud = !!c.cloud;
  }

  function levelChanged(S, me) {
    navLevel = S.level; plats = S.level.platforms || [];
    const jump = num(me.char && me.char.jump, 1150), speed = num(me.char && me.char.speed, 380), g = fighterG();
    const one = jump * jump / (2 * g), extra = num(me.char && me.char.airJumps);
    // a normal jump always reaches the next tier (the level promises it), whatever the numbers say
    const rise = Math.max(235, one * (1 + 0.75 * Math.min(2, extra)));
    nav = buildNav(plats, rise, speed * (2 * jump / g) * 0.85 * (1 + 0.5 * Math.min(2, extra)));
    act = null; goal = null; seen = 0; avoid.clear();
  }

  /* ── getting about ── */
  /** Press jump: a fresh press, then held for the full height. */
  function jumpNow() { if (upHeld === 0) upHeld = 1; }
  function holdJump(me) {
    if (upHeld > 0) {
      // a held button gives the full height; let go at the top so the next press counts
      if (upHeld < 5 || (num(me.vy) < -30 && upHeld < 40)) { out.up = true; upHeld++; } else upHeld = -3;
    } else if (upHeld < 0) upHeld++;
  }
  function dropDown(me) {
    if (dropT > 0) return;
    if (me.groundKind && me.groundKind !== 'platform') { jumpNow(); return; } // on a pile: hop off it first
    dropT = 5; upHeld = 0;
  }

  function travel(me, tx, ty, stop = 14) {
    const from = c.myPlat, to = platUnder(plats, tx, ty);
    const speed = num(me.char && me.char.speed, 380);
    if (!me.onGround) { // steer for whatever this jump is for
      let x = tx;
      if (goal && goal.hop >= 0 && plats[goal.hop]) {
        const q = plats[goal.hop];
        x = clamp(tx, q.x + 26, q.x + q.w - 26);
        // still under the edge at the top of the jump: use another one if there is one
        if (me.y > q.y - 4 && num(me.vy) > -60 && num(me.char && me.char.airJumps) > 0 && upHeld === 0) jumpNow();
      }
      const d = x - me.x - num(me.vx) * 0.06;
      if (Math.abs(d) > stop) go(d);
      return false;
    }
    if (from < 0 || to < 0 || from === to || !nav) {
      if (goal) goal.hop = -1;
      const d = tx - me.x;
      if (Math.abs(d) <= stop) return true;
      go(d);
      return false;
    }
    const hop = nav.next[from][to];
    if (hop < 0) { if (goal) goal.dead = true; go(tx - me.x); return false; }
    if (goal) goal.hop = hop;
    const A = plats[from], B = plats[hop];
    const lo = B.x + 28, hi = B.x + B.w - 28;
    const wantX = clamp(tx, lo, hi), direct = clamp(me.x, lo, hi);
    if (B.y > A.y + 8) { // down
      const under = platUnder(plats, me.x, A.y + 30, 0) === hop;
      if (A.kind !== 'floor' && A.oneWay !== false && under) { dropDown(me); return false; }
      // walk to where the way down is: over the target, or off the end
      if (me.x > B.x - 10 && me.x < B.x + B.w + 10 && !under) go(wantX - me.x || 1);
      else go(direct - me.x);
      return false;
    }
    // up, or across a gap: from underneath if possible, else from the near edge with a run-up
    const overlapLo = Math.max(A.x + 10, lo), overlapHi = Math.min(A.x + A.w - 10, hi);
    if (overlapHi >= overlapLo) {
      const x = clamp(clamp(tx, lo, hi), overlapLo, overlapHi), d = x - me.x;
      const lead = Math.min(150, speed * 0.3);
      const inside = me.x > overlapLo - 4 && me.x < overlapHi + 4;
      if (inside || Math.abs(d) < lead) { if (upHeld === 0 && dropT === 0) jumpNow(); }
      if (Math.abs(d) > 10) go(d);
    } else {
      const edge = B.x > A.x ? A.x + A.w : A.x;
      const dir = B.x > A.x ? 1 : -1;
      go(dir);
      if ((edge - me.x) * dir < Math.max(24, Math.abs(num(me.vx)) * 0.07)) jumpNow();
    }
    return false;
  }

  /** Walking into a heap or a boulder and getting nowhere: hop over it. */
  function unblock(me) {
    if ((out.left !== out.right) && me.onGround && Math.abs(me.x - lastX) < 0.8) blockT += DT; else blockT = Math.max(0, blockT - DT * 2);
    lastX = me.x;
    if (blockT > 0.2 || (num(me.stuck) > 0.55 && blockT > 0.05)) { blockT = 0; jumpNow(); }
  }

  /* ── deciding ── */
  /** Can the front load be lobbed at them from (x, y)? -> {dir, angle, speed} or null */
  function lobFrom(me, x, y, load) {
    const P = pooOf(load);
    if (!P || P.id === 'gas') return null;
    const g = gravity(), dir = signOr(en.x - x, 1), LT = lobT();
    const bx = x + dir * width(me) * 0.45, by = y - height(me) * 0.6, ty = en.y - en.h * 0.75;
    // one strength: is there an angle on the swing that gets it there? (the swing passes the flat ones first)
    const v = LT.speedMin * P.speed * (load && load.hot ? HOT() : 1), lo = LT.angleMin * RAD, hi = LT.angleMax * RAD;
    let was = 0;
    for (let a = lo; a <= hi + 1e-6; a += 0.03) {
      const t = Math.abs(en.x - bx) / Math.max(200, v * Math.cos(a));
      const tx = clamp(en.x + en.vx * Math.min(t, 0.8) * L.lead * 0.7, 20, 1580);
      const need = speedFor((tx - bx) * dir, ty - by, a, g), d = need ? need - v : 0;
      if (need && (Math.abs(d) < v * 0.02 || (was && (was < 0) !== (d < 0)))
        && arcClear(plats, bx, by, dir * v * Math.cos(a), -v * Math.sin(a), g, tx, ty)) return { dir, angle: a, speed: v };
      was = d;
    }
    return null;
  }

  function foodScore(me, f) {
    const F = app.catalog && app.catalog.FOOD_BY_ID && app.catalog.FOOD_BY_ID[f.food];
    if (!F) return 0;
    if ((avoid.get(f.id) || 0) > tick) return 0;
    let v;
    if (F.special === 'wipe') v = num(me.slime) > 0.3 ? 1.6 * me.slime : 0;
    else {
      if (loads(me) >= num(me.char && me.char.gut, 3)) return 0;
      v = num(TASTE[F.poo], 1) * num(F.mult, 1);
      if (F.poo === 'boulder' && c.dy > 120) v *= 1.5;           // something to drop on them
      if (F.poo === 'gas' && c.dy < -300) v *= 1.6;              // a lift
      if (F.poo === 'pellets' && c.adx > 700) v *= 1.3;          // the one that carries
    }
    const p = platUnder(plats, f.x, f.y);
    const hops = nav && c.myPlat >= 0 && p >= 0 ? nav.cost[c.myPlat][p] : 1;
    if (!Number.isFinite(hops)) return 0;
    const time = Math.abs(f.x - me.x) / num(me.char && me.char.speed, 380) + hops * 0.55;
    // no point racing for one they are already standing on
    const theirs = Math.abs(f.x - en.x) < 90 && Math.abs(f.y - en.y) < 60 && time > 0.5 ? 0.4 : 1;
    return v * theirs / (0.5 + time);
  }
  function bestFood(S, me) {
    let best = null, top = 0;
    for (const f of S.foods || []) {
      const s = foodScore(me, f);
      if (s > top) { top = s; best = f; }
    }
    return best ? { food: best, score: top } : null;
  }

  const setGoal = (g) => { if (!goal || goal.kind !== g.kind || goal.id !== g.id) goal = { hop: -1, born: tick, ...g }; else { goal.x = g.x; goal.y = g.y; } };
  function roam() {
    if (goal && goal.kind === 'roam' && tick - goal.born < 150) return;
    const q = plats.length ? rng.pick(plats.filter((k) => k.kind !== 'wall')) : null;
    goal = null;
    if (q) setGoal({ kind: 'roam', id: tick, x: rng.range(q.x + 30, q.x + q.w - 30), y: q.y });
    else setGoal({ kind: 'roam', id: tick, x: rng.range(100, 1500), y: 860 });
  }
  const begin = (kind, o) => { act = { kind, t: 0, phase: 0, ...o }; };

  function tryAbility(me) {
    if (!me.char || !me.char.abilities || me.ability || me.move) return false;
    let best = null, top = 0.2;
    for (let s = 0; s < 2; s++) {
      if (!me.cd || num(me.cd[s]) > 0) continue;
      const a = abilities[me.char.abilities[s].id];
      if (!a || !a.ai) continue;
      const v = num(a.ai.good(c));
      if (v > top) { top = v; best = { slot: s, ai: a.ai }; }
    }
    if (!best || rng.next() > L.ability * (0.5 + top)) return false;
    begin('ability', best);
    return true;
  }

  function think(S, me) {
    if (tryAbility(me)) return;
    if (!me.onGround) return;
    const n = loads(me), snack = bestFood(S, me);
    const helpless = en.stun > 0.3 || en.slime > 0.45 || en.squash > 0.3;
    // slimed or dizzy: go and sit on them
    if (restT <= 0 && !(en.invuln > 0.6) && c.adx < (helpless ? 420 : 200) && c.dy > -50 && c.dy < 60 && c.adx > 30
      && rng.next() < L.slam * (helpless ? 0.7 : 0.12) * (n ? 1 : 0.5)) { begin('hopslam', {}); return; }
    // or over their heads with something falling out
    if (restT <= 0 && n && c.sameTier && c.adx > 40 && c.adx < 230 && rng.next() < L.bomb * 0.22) { begin('hopslam', { bomb: true }); return; }
    // they are right below this ledge: drop through it and let go
    const under = plats[c.myPlat];
    if (n && under && under.oneWay && c.dy > 150 && c.dy < 460 && c.adx < 130 && me.groundKind === 'platform'
      && clearDrop(plats, me.x, under.y + 8, en.y) && rng.next() < L.bomb * 0.6) {
      goal = null; dropDown(me); airPlan = rng.next() < L.slam * 0.6 ? 'slam' : 'bomb'; dropPlan = airPlan;
      return;
    }
    if (!n) { if (snack) setGoal({ kind: 'food', id: snack.food.id, x: snack.food.x, y: snack.food.y }); else roam(); return; }

    const front = me.gut[0], kind = front && front.poo;
    // a snack on the way
    if (snack && (snack.score > (n < L.greedy ? 0.75 : 1.4))) { setGoal({ kind: 'food', id: snack.food.id, x: snack.food.x, y: snack.food.y }); return; }

    if (restT <= 0) {
      const lob = c.adx > (kind === 'boulder' ? 150 : 110) ? lobFrom(me, me.x, me.y, front) : null;
      if (lob) { begin('lob', { ...lob, err: 1 + clamp(rng.gauss(), -2, 2) * L.aim }); return; }
      if (c.sameTier && c.adx < 135) {
        // too close to lob: lay it where they are, or make room
        if (kind === 'gas' || rng.next() < 0.45) { begin('squat', { dir: -c.dir }); return; }
        const away = me.x < 170 ? 1 : me.x > 1430 ? -1 : -c.dir;
        goal = null; setGoal({ kind: 'spot', id: tick, x: clamp(me.x + away * 320, 60, 1540), y: me.y });
        return;
      }
      // a wall or a slick in the way of someone coming
      if (c.sameTier && c.adx < 260 && en.vx * c.dir < -120 && rng.next() < 0.2) { begin('squat', { dir: -c.dir }); return; }
    }
    if (kind === 'gas') { setGoal({ kind: 'chase', id: 0, x: en.x, y: en.y }); return; }
    // find somewhere to do it from
    if (goal && goal.kind === 'spot' && tick - goal.born < 100 && Math.abs(goal.x - me.x) > 24) return;
    let best = null, top = Infinity;
    for (let k = 0; k < plats.length; k++) {
      const q = plats[k];
      if (q.kind === 'wall') continue;
      const hops = nav && c.myPlat >= 0 ? nav.cost[c.myPlat][k] : 1;
      if (!Number.isFinite(hops)) continue;
      for (const off of [-440, -280, 280, 440]) {
        const x = clamp(en.x + off, q.x + 30, q.x + q.w - 30);
        if (Math.abs(x - en.x) < 130) continue;
        const cost = Math.abs(x - me.x) / 380 + hops * 0.6 + rng.next() * 0.3;
        if (cost < top && lobFrom(me, x, q.y, front)) { top = cost; best = { x, y: q.y }; }
      }
    }
    goal = null;
    if (best) setGoal({ kind: 'spot', id: tick, x: best.x, y: best.y });
    else setGoal({ kind: 'chase', id: 0, x: en.x, y: en.y });
  }

  /* ── doing ── */
  const done = (rest = L.pause) => { act = null; restT = rest * rng.range(0.6, 1.4); thinkT = 0; };
  /** Turn to face `dir`. True when it does. */
  function turn(me, dir) { if (face(me) === dir) return true; go(dir); return false; }

  const ACTS = {
    lob(me) {
      if (act.phase === 0) { // bum to the target
        if (!me.onGround || act.t > 0.6 || !loads(me)) return done(0);
        if (!turn(me, -act.dir)) return undefined;
        act.phase = 1; act.hold = 0; act.settle = 2; act.was = 0;
        return undefined;
      }
      if (act.phase === 1) {
        if (act.settle-- > 0) return undefined;
        const m = me.move;
        if ((m && m.id !== 'lob') || (!me.onGround && act.hold > 0.1)) return done(0);
        if (!m && act.hold > 0.25) return done(0); // it never took
        act.hold += DT;
        out.poop = true;
        const P = pooOf(me.gut && me.gut[0]) || { speed: 1 };
        const aim = me.aim, g = gravity(), LT = lobT();
        // the arc swings by itself, flat to steep and back: no steering, only letting go at the right moment
        let speed = LT.speedMin * P.speed, angle = m && Number.isFinite(m.angle) ? m.angle : LT.angleMin * RAD;
        let bx = me.x + act.dir * width(me) * 0.45, by = me.y - height(me) * 0.6;
        if (aim && Number.isFinite(aim.vx) && Number.isFinite(aim.vy)) {
          bx = num(aim.x, bx); by = num(aim.y, by);
          speed = Math.hypot(aim.vx, aim.vy); angle = Math.atan2(-aim.vy, Math.abs(aim.vx));
        }
        if (!m) return undefined;
        if (act.hold < 0.06) return undefined;
        // letting go takes about five steps to take, and the arc keeps swinging meanwhile: judge where it WILL point
        if (!m.manual && Number.isFinite(m.t)) angle = (LT.angleMin + (LT.angleMax - LT.angleMin) * (0.5 - 0.5 * Math.cos(Math.PI * (m.t + 5 * DT) / LT.sweep))) * RAD;
        const flight = Math.abs(en.x - bx) / Math.max(200, speed * Math.cos(angle));
        const tx = clamp(en.x + en.vx * Math.min(0.8, flight) * L.lead * 0.7, 20, 1580), ty = en.y - en.h * 0.75;
        const need = speedFor((tx - bx) * act.dir, ty - by, angle, g) * act.err, d = need ? need - speed : 0;
        // right when the strength this angle would need passes the strength it has
        if (need && (Math.abs(d) < speed * 0.012 || (act.was && (act.was < 0) !== (d < 0)))) {
          const clear = arcClear(plats, bx, by, act.dir * speed * Math.cos(angle), -speed * Math.sin(angle), g, tx, ty, 70);
          if (clear || act.hold > LT.sweep * 1.2) act.phase = 2;       // blocked on the flat pass: wait for the steep one
        }
        act.was = d;
        if (act.hold > LT.sweep * 2.6) act.phase = 2;                  // a whole swing and more: let it go anyway
        act.wait = 0;
        return undefined;
      }
      // let go; it takes a moment to come out
      act.wait += DT;
      if ((!me.move && act.wait > 0.12) || act.wait > 1.6) return done();
      return undefined;
    },
    squat(me) {
      if (act.phase === 0) {
        if (!me.onGround || !loads(me) || act.t > 0.5) return done(0);
        if (!turn(me, act.dir)) return undefined;
        act.phase = 1; act.had = loads(me);
      }
      if (act.t < 0.08) { out.down = true; return undefined; }
      out.down = true; out.poop = true;
      if (loads(me) < act.had || act.t > 1.5 || (act.t > 0.5 && !me.move)) return done(L.pause * 1.5);
      return undefined;
    },
    /** run, jump, sit on their head */
    hopslam(me) {
      const g = fighterG(), v = num(me.char && me.char.jump, 1150), tTop = v / g;
      if (act.phase === 0) {
        if (!me.onGround || act.t > 1.4 || Math.abs(c.dy) > 90) return done(0);
        go(c.dir);
        const speed = Math.max(140, Math.abs(num(me.vx)));
        if (c.adx < speed * tTop * 1.15 + 20) { jumpNow(); act.phase = 1; act.up = 0; }
        return undefined;
      }
      if (act.phase === 1) {
        act.up += DT;
        if ((me.onGround && act.up > 0.15) || act.up > 1.3) return done(0.2);
        const d = en.x + en.vx * 0.1 - me.x - num(me.vx) * 0.08;
        if (Math.abs(d) > 10) go(d);
        const above = en.y - en.h - me.y;
        if (act.bomb) {
          if (above > 10 && Math.abs(d) < (width(me) + en.w) * 0.45 && num(me.vy) > -350) { act.phase = 3; act.down = 0; }
          return undefined;
        }
        if (above > 25 && Math.abs(en.x - me.x) < (width(me) + en.w) * 0.3) { act.phase = 2; act.down = 0; }
        else if (num(me.vy) > 0 && above < 10) return done(0.1);
        return undefined;
      }
      act.down += DT;
      if (act.phase === 3) {
        out.poop = true;
        if (Math.abs(c.dx) > 14) go(c.dir);
        if ((me.onGround && act.down > 0.1) || !loads(me) || act.down > 1.1 || (act.down > 0.2 && !me.move)) return done();
        return undefined;
      }
      if (act.down > DT * 1.5) out.poop = true; // DOWN first, so it is a slam and not a bomb
      out.down = true;
      if ((me.onGround && act.down > 0.1) || act.down > 1) return done(0.3);
      return undefined;
    },
    ability(me) {
      const ai = act.ai;
      if (act.phase === 0) {
        if (act.t > 0.5 || num(me.cd && me.cd[act.slot]) > 0) return done(0);
        if (ai.face === 'away' && !turn(me, -c.dir)) return undefined;
        if (ai.face === 'toward' && !turn(me, c.dir)) return undefined;
        out[act.slot ? 'b' : 'a'] = true;
        act.phase = 1; act.wait = 0; c.run = 0;
        return undefined;
      }
      act.wait += DT;
      if (me.ability) { if (ai.steer) ai.steer(c, out); else if (!ai.face && c.adx > 60) go(c.dir); }
      if ((!me.ability && act.wait > 0.1) || act.wait > 4) return done(0.15);
      return undefined;
    },
    /** the watchdog's idea of a plan */
    fidget(me) {
      go(act.dir);
      if (act.t > 0.05 && !act.jumped) { act.jumped = true; jumpNow(); }
      if ((act.dir > 0 && me.x > 1560) || (act.dir < 0 && me.x < 40)) act.dir = -act.dir;
      if (act.t > act.len) { if (loads(me) && me.onGround && rng.next() < 0.4) begin('squat', { dir: -act.dir }); else done(0); }
    },
  };

  /** In the air with something underneath worth pooping on. */
  function airAttack(me) {
    if (me.onGround) { airWant = false; airPlan = ''; return false; }
    if (!airPlan && dropPlan) { airPlan = dropPlan; dropPlan = ''; }
    if (!airPlan) { const r = rng.next(); airPlan = r < L.bomb ? (rng.next() < L.slam * 0.6 ? 'slam' : 'bomb') : 'none'; }
    if (airPlan === 'none' || act || (en.invuln > 0.3)) return false;
    if (me.move) { // keep it coming while they are under it
      if (me.move.id === 'bomb') { if (c.adx < 110) out.poop = true; if (c.adx > 20) go(c.dir); return true; }
      if (me.move.id === 'slam') { out.down = true; out.poop = true; return true; }
      return false;
    }
    const gap = c.dy - en.h;
    if (gap < 20 || !c.clearDrop || upHeld > 0) return false;
    const t = gap / 750, miss = Math.abs(en.x + en.vx * t - me.x - num(me.vx) * t * 0.8);
    if (airPlan === 'slam' && gap < 420 && miss < 34) { out.down = true; if (airWant) out.poop = true; airWant = true; return true; }
    if (airPlan === 'bomb' && loads(me) && miss < 55 && gap < 650) { out.poop = true; return true; }
    if (miss < 260 && !(goal && goal.kind === 'food')) { go(en.x - me.x); return true; }
    return false;
  }

  function reflexes(S, me, foe) {
    // out of the fart
    if (c.cloud && me.onGround && !(act && act.kind === 'ability')) {
      act = null;
      const k = c.cloud;
      go(me.x < 110 ? 1 : me.x > 1490 ? -1 : signOr(me.x - k.x, 1));
      return true;
    }
    if (act && act.phase > 0) return false;
    if (dodgeT > 0) { dodgeT -= DT; go(dodgeDir); return true; }
    // one roll of the dice per attack, not one per step
    const key = foe.move ? foe.move.id : foe.ability ? foe.ability.id : '';
    if (key !== lastMoveKey) { lastMoveKey = key; dodgeRoll = rng.next() < L.dodge; }
    if (!me.onGround) return false;
    if (dodgeRoll && foe.move && foe.move.id === 'lob' && foe.move.firing && foe.aim) {
      const x = arcLand(num(foe.aim.x, foe.x), num(foe.aim.y, foe.y - 50), num(foe.aim.vx), num(foe.aim.vy), gravity(), me.y - 30);
      if (Math.abs(x - me.x) < 70) { dodgeRoll = false; dodgeDir = me.x < 150 ? 1 : me.x > 1450 ? -1 : signOr(me.x - x, rng.next() < 0.5 ? 1 : -1); dodgeT = 0.35; act = null; return true; }
    }
    // a shock wave only gets those on the ground
    if (dodgeRoll && foe.ability && (foe.ability.id === 'bellyFlop' || foe.ability.id === 'thump') && num(foe.vy) > 500 && c.adx < 280 && me.y - foe.y < 190 && me.y >= foe.y) { dodgeRoll = false; jumpNow(); return true; }
    if (dodgeRoll && foe.ability && (foe.ability.id === 'stampede' || foe.ability.id === 'bellySlide') && c.sameTier && c.adx < 260) { dodgeRoll = false; jumpNow(); return true; }
    for (const b of S.boulders || []) {
      const dx = b.x - me.x, v = num(b.vx);
      if (b.owner !== i && Math.abs(v) > 110 && dx * v < 0 && Math.abs(dx) < b.r + 60 + Math.abs(v) * 0.16 && Math.abs(b.y - me.y) < b.r + 40 && rng.next() < L.dodge * 0.35) { jumpNow(); return true; }
    }
    return false;
  }

  function watchdog(me) {
    const moved = Math.abs(me.x - mark.x) + Math.abs(me.y - mark.y) > 70;
    if (moved || loads(me) !== mark.loads || num(me.score) !== mark.score || me.ability || (me.move && mark.t < 2)) {
      mark.x = me.x; mark.y = me.y; mark.loads = loads(me); mark.score = num(me.score); mark.t = 0;
    } else mark.t += DT;
    let any = false;
    for (const b of BUTTONS) if (out[b]) any = true;
    idle = any ? 0 : idle + DT;
    if (mark.t > 1.5 || idle > 0.9) {
      if (goal && goal.kind === 'food') avoid.set(goal.id, tick + 240);
      mark.t = 0; idle = 0; goal = null; blockT = 0;
      begin('fidget', { dir: me.x < 200 ? 1 : me.x > 1400 ? -1 : rng.next() < 0.5 ? -1 : 1, len: rng.range(0.4, 0.9) });
    }
  }

  function step() {
    const S = app.game && app.game.state;
    blank();
    if (!S || S.phase !== 'play' || !S.players || !S.players[i] || !S.players[1 - i]) { act = null; goal = null; seen = 0; return out; }
    const me = S.players[i], foe = S.players[1 - i];
    if (!Number.isFinite(me.x) || !Number.isFinite(foe.x)) return out;
    tick++;
    if (S.level && S.level !== navLevel) levelChanged(S, me);
    look(S, me, foe);
    if (restT > 0) restT -= DT;

    if (num(me.buried) >= 1) { // mash, a different key each time
      act = null; goal = null; upHeld = 0;
      const k = Math.floor(tick / L.mash);
      if (k !== wasMash && tick % L.mash < Math.ceil(L.mash / 2)) out[['left', 'right', 'up', 'poop'][k % 4]] = true;
      return out;
    }
    if (num(me.stun) > 0 || num(me.squash) > 0) { act = null; upHeld = 0; dropT = 0; mark.t = 0; idle = 0; return out; }

    if (!reflexes(S, me, foe)) {
      thinkT -= DT;
      if (!act && thinkT <= 0) { thinkT = L.think * rng.range(0.7, 1.3); think(S, me); }
      if (act) { act.t += DT; const a = act; ACTS[a.kind](me); }
      else if (!airAttack(me) && goal) {
        if (goal.kind === 'chase') { goal.x = en.x; goal.y = en.y; }
        if (goal.dead || tick - goal.born > 270) { if (goal.kind === 'food') avoid.set(goal.id, tick + 240); goal = null; thinkT = 0; }
        else if (travel(me, goal.x, goal.y)) { goal = null; thinkT = Math.min(thinkT, 0.05); }
      }
    }
    if (dropT > 0) { dropT--; out.left = out.right = false; out.down = true; if (dropT < 3) out.up = true; } else {
      if (!act || act.kind !== 'lob') unblock(me);
      if (!act || act.kind !== 'lob' || act.phase === 0) holdJump(me);
    }
    if (out.left && out.right) out.left = out.right = false;
    watchdog(me);
    return out;
  }

  return function bot() {
    try { return step(); } catch (err) {
      if (!bot.failed) { bot.failed = true; console.warn('[cast] bot', err); }
      act = null; goal = null;
      return blank();
    }
  };
}
