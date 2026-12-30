// What is drawn in the world but belongs to the HUD: floating numbers, bars over heads, whose turn, the pulling hand,
// the ring round a poo whose trick is ready. The context arrives in sheet units (VIEW.w x VIEW.h, live), cleared by main.
import { PLAYER_COLORS, WARS, VIEW } from '../core/catalog.js';
import { num, clamp01, rgb, fmt } from './dom.js';

const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';
const INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff5fa2', TEAL = '#4fd6cf', RED = '#ff5a46', GREEN = '#8be36a';
const OURS = /^(swish!|\d+ bounces?!)$/i;      // the world writes these too; handle() says it once, from the plop event
const LOOK = {       // size, colour, seconds, importance (the least important makes room when it is crowded)
  score: [36, BONE, 1.2, 1], toilet: [78, GOLD, 2.1, 9], trick: [44, PINK, 1, 3], damage: [56, RED, 1.35, 6], heal: [46, GREEN, 1.35, 4], extra: [48, PINK, 2, 8], swish: [54, TEAL, 2, 7],
};
const MOST = 5, APART = 0.09, WAIT = 0.8, RISE = 34;      // labels at once; seconds between two new ones; how long one waits for room; units it drifts up

function word(g, s, x, y, size, fill, al, k, tilt = 0) {
  g.save();
  g.translate(x, y); g.rotate(tilt); g.scale(k, k); g.globalAlpha = al;
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = Math.max(7, size * 0.22);
  g.strokeText(s, 0, size * 0.07); g.strokeText(s, 0, 0);
  g.fillStyle = fill; g.fillText(s, 0, 0);
  g.restore();
}
/** Pops in, overshoots, settles. */
const pop = (t) => (t < 0.09 ? 0.4 + t / 0.09 * 0.7 : t < 0.2 ? 1.1 - (t - 0.09) / 0.11 * 0.1 : 1);
const fade = (t) => (t > 0.72 ? clamp01((1 - t) / 0.28) : 1);
const keep = (v, a, b) => (v < a ? a : v > b ? b : v);

function bar(g, x, y, w, h, f, color, ghost) {
  const r = h / 2, box = (ww, c) => { g.fillStyle = c; g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y, Math.max(h, ww), h, r); else g.rect(x - w / 2, y, ww, h); g.fill(); };
  g.fillStyle = 'rgba(19,17,20,.75)'; g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2 - 5, y - 5, w + 10, h + 10, r + 5); else g.rect(x - w / 2 - 5, y - 5, w + 10, h + 10); g.fill();
  if (ghost > f) box(w * ghost, '#fffaf0');
  if (f > 0) { box(w * f, color); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - w / 2 + r, y + h * 0.18, Math.max(0, w * f - h), h * 0.2); }
}

function hand(g, x, y, k, shut) {      // a clay glove, pointing finger at (x, y)
  g.save(); g.translate(x, y); g.scale(k, k); g.rotate(-0.35);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const shape = () => { g.beginPath(); g.moveTo(-9, 4); g.quadraticCurveTo(0, -10, 9, 4); g.lineTo(11, 34); g.quadraticCurveTo(34, 30, 42, 42); g.lineTo(40, 78); g.quadraticCurveTo(14, 98, -14, 80); g.lineTo(-32, 52); g.quadraticCurveTo(-30, 38, -14, 48); g.lineTo(-9, shut ? 30 : 4); g.closePath(); };
  shape(); g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.fillStyle = '#fbf5e8'; g.fill();
  g.strokeStyle = '#cbbc9f'; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 40); g.lineTo(13, 56); g.moveTo(26, 42); g.lineTo(26, 56); g.stroke();
  g.fillStyle = PINK; g.fillRect(-14, 80, 44, 12);
  g.restore();
}

/** Floating texts. The world says every little thing; here small ones are summed, new ones come one after another, and no two ever overlap. */
function createLabels(app) {
  let live = [], queue = [], seen = new Map(), since = 1;
  const hits = (l, r, t, b, o) => l < o[2] && r > o[0] && t < o[3] && b > o[1];
  const clear = (x, y, L, boxes) => x - L.w >= 6 && x + L.w <= VIEW.w - 6 && y - L.h >= 30 && y + L.h <= VIEW.h - 6 && !boxes.some((o) => hits(x - L.w, x + L.w, y - L.h, y + L.h, o));
  /** The nearest free place: against the edge of something that is in the way. Null if there is none. */
  function place(x, y, L, boxes) {
    x = keep(x, 6 + L.w, VIEW.w - 6 - L.w); y = keep(y, 30 + L.h, VIEW.h - 6 - L.h);
    if (clear(x, y, L, boxes)) return [x, y];
    const xs = [x], ys = [y]; let best = null, cost = 1e9;
    for (const o of boxes) { xs.push(o[0] - L.w - 0.5, o[2] + L.w + 0.5); ys.push(o[1] - L.h - 0.5, o[3] + L.h + 0.5); }
    for (const a of xs) for (const b of ys) { const c = Math.abs(a - x) * 1.3 + Math.abs(b - y); if (c < cost && clear(a, b, L, boxes)) { cost = c; best = [a, b]; } }
    return cost < 420 ? best : null;
  }
  const show = (L) => { L.text = L.kind === 'snack' ? `+${L.sum} snack${L.sum > 1 ? 's' : ''}` : L.sum == null ? L.text : (L.plus ? '+' : '') + fmt(L.sum); L.w = 0; };
  function add(t, dy = 0) {
    let kind = t.kind, text = String(t.text == null ? '' : t.text), sum = null, plus = false;
    if (!text || kind === 'combo' || (kind === 'trick' && OURS.test(text))) return;       // the chain is already on the badge at the top
    const m = /^(\+?)(\d+)( snack)?$/.exec(text);
    if (m) { sum = +m[2]; plus = !!m[1]; if (m[3]) kind = 'snack'; }
    const look = LOOK[kind === 'snack' ? 'heal' : kind] || LOOK.score, all = live.concat(queue), x = num(t.x), y = num(t.y);
    let same = all.filter((L) => L.kind === kind && L.player === t.player && L.plus === plus && (sum == null ? L.text === text : L.sum != null) && L.t < 1.7);
    if (kind === 'toilet') same = [];
    if (kind === 'score' && same.length < 2) same = same.filter((L) => Math.hypot(L.x - x, L.y - y) < 420);       // two sums at most, if they are far apart
    if (same.length) {
      const L = same.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b));
      if (sum != null) { L.sum += sum; show(L); }
      L.life = Math.min(2.7, Math.max(L.life, L.t + look[2] * 0.8)); L.bump = 0; return;
    }
    const L = { kind, text, sum, plus, player: t.player, x, y, dy: dy * (app.uiBig || 1), size: look[0] * (app.uiBig || 1), col: look[1], life: look[2], pri: look[3], t: 0, bump: 1, wait: 0, ox: 0, oy: 0, w: 0, h: 0 };
    if (sum != null) show(L); queue.push(L);
  }
  return {
    add, reset() { live = []; queue = []; seen = new Map(); since = 1; },
    get any() { return live.length + queue.length > 0; },
    read(texts) { const now = new Map(); for (const t of texts) { const was = seen.get(t), a = num(t.t); if (was === undefined || a < was) add(t); now.set(t, a); } seen = now; },
    draw(g, dt, two, boxes) {
      since += dt;
      for (const L of live) { L.t += dt; L.bump += dt; } live = live.filter((L) => L.t < L.life);
      for (const L of queue) L.wait += dt;
      if (queue.length && since >= APART) {
        queue.sort((a, b) => b.pri - a.pri);
        const L = queue[0]; let room = live.length < MOST;
        if (!room) { const low = live.reduce((a, b) => (b.pri < a.pri ? b : a)); if (low.pri < L.pri) { live.splice(live.indexOf(low), 1); room = true; } }
        if (room) { queue.shift(); live.push(L); since = 0; }
      }
      queue = queue.filter((L) => L.wait < WAIT + dt);
      const taken = boxes.slice(), shown = [];
      for (const L of live) {
        if (!L.w) { g.font = `900 ${L.size}px ${FONT}`; L.w = g.measureText(L.text).width / 2 + L.size * 0.13 + 5; L.h = L.size * 0.62 + 3; }
        const [sx, sy] = app.toScreen(L.x, L.y), up = 1 - (1 - clamp01(L.t / 0.7)) ** 3, bx = sx, by = sy + L.dy - RISE * up;
        const p = place(bx + L.ox, by + L.oy, L, taken);
        if (!p) continue;                                  // no room anywhere near: better nothing than a smear
        const cx = keep(bx, 6 + L.w, VIEW.w - 6 - L.w), cy = keep(by, 30 + L.h, VIEW.h - 6 - L.h);       // the edge of the sheet is not a push to remember
        L.ox = Math.abs(p[0] - cx) < 0.01 ? 0 : p[0] - bx; L.oy = Math.abs(p[1] - cy) < 0.01 ? 0 : p[1] - by;
        taken.push([p[0] - L.w, p[1] - L.h, p[0] + L.w, p[1] + L.h]); shown.push({ text: L.text, box: taken[taken.length - 1] });
        const mine = two && (L.kind === 'score' || L.kind === 'toilet') && (L.player === 0 || L.player === 1);
        word(g, L.text, p[0], p[1], L.size, mine ? rgb(PLAYER_COLORS[L.player], L.player ? 1.35 : 1.1) : L.col, fade(L.t / L.life), pop(L.t) * (1 + 0.08 * clamp01(1 - L.bump / 0.15)));
      }
      if (app.debug) app.uiLabels = { shown, boxes };
    },
  };
}

/** The other one is out of the picture (always, on a phone held upright): an arrow at the edge, at his height, with his name. */
function edge(g, x, y, p, name, k) {
  if (x > -10 && x < VIEW.w + 10) return; const right = x > 0, d = right ? 1 : -1, X = right ? VIEW.w - 26 : 26, Y = keep(y, 420, VIEW.h * 0.62); if (!name) return;
  g.save(); g.translate(X, Y); g.fillStyle = rgb(PLAYER_COLORS[p], 1.1); g.strokeStyle = INK; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-d * 34 * k, -26 * k); g.lineTo(0, 0); g.lineTo(-d * 34 * k, 26 * k); g.closePath(); g.stroke(); g.fill();
  g.font = `900 ${26 * k}px ${FONT}`; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'middle'; g.strokeText(name, -d * 44 * k, 0); g.fillStyle = BONE; g.fillText(name, -d * 44 * k, 0); g.restore();
}

export function createOverlay(app) {
  let blown = 0;
  /** The wind, as scraps of toilet paper: the harder it blows the faster and the more of them. */
  function scraps(g, st, dt, k) {
    const w = num(st.wind) / WARS.windMax; if (Math.abs(w) < 0.04 || st.phase === 'intro' || st.phase === 'over') return; blown += w * dt * 620; const n = Math.round(5 + 13 * Math.abs(w)), W = VIEW.w + 120;
    g.save(); g.lineWidth = 2; g.strokeStyle = 'rgba(70,32,63,.45)'; g.fillStyle = '#fffaf0';
    for (let i = 0; i < n; i++) { const far = 0.6 + 0.4 * ((i * 0.618) % 1), x = ((((i * 397.3 + blown * far) % W) + W) % W) - 60, y = VIEW.h * (0.2 + 0.44 * ((i * 0.381966) % 1)) + Math.sin(x * 0.011 + i * 2) * 22, a = Math.sin(x * 0.017 + i) * 0.8, s = 9 * k * far; g.setTransform(g.base); g.globalAlpha = 0.55 + 0.35 * far; g.translate(x, y); g.transform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a) * (0.45 + 0.4 * Math.abs(Math.sin(x * 0.02 + i))), 0, 0); g.beginPath(); g.rect(-s * 1.2, -s, s * 2.4, s * 2); g.fill(); g.stroke(); }
    g.restore();
  }
  let clock = 0, ghost = [1, 1], ringT = 0;
  const labels = createLabels(app);
  return {
    reset() { labels.reset(); ghost = [1, 1]; ringT = 0; },
    handle(events, world) {
      for (const e of events) if (e.type === 'plop' && !e.extra && e.swish) labels.add({ x: num(e.x), y: num(e.y) - 60, text: 'swish!', kind: 'swish' }, -80);
    },
    /** info: { dt, hand (show how to pull), sling: {x, y}, trick (ready, a person's), boxes() (what the HUD covers), names, big (upright: things are drawn bigger) } */
    draw(g, world, info) {
      g.base = g.getTransform();
      const st = world.state || {}, to = app.toScreen, zoom = num(world.cam && world.cam.zoom, 1), turn = st.turn === 1 ? 1 : 0;
      const dt = num(info.dt), bars = [], big = info.big ? 1.35 : num(app.uiBig, 1); clock += dt; scraps(g, st, dt, big);
      const figs = world.figures || [];

      // bars over heads , and an arrow over whoever's turn it is
      const quiet = st.phase === 'over';
      for (let i = 0; i < figs.length; i++) {
        const f = figs[i], p = f.player === 1 ? 1 : 0;
        const head = f.id === 'elephant' ? 200 : 168, [x, y0] = to(f.x, f.y - head * num(f.scale, 1));
        const y = y0 - 26 * big;
        if (st.hp) {
          const hp = clamp01(num(st.hp[p]) / WARS.hp);
          ghost[p] = ghost[p] > hp ? Math.max(hp, ghost[p] - dt * 0.35) : hp;
          if (x > -80 && x < VIEW.w + 80 && y > -20) bar(g, x, y, 126 * big, 17 * big, hp, rgb(PLAYER_COLORS[p], 1.1), ghost[p]);
          bars.push([x - 70 * big, y - 8, x + 70 * big, y + 26 * big]);
          if (p !== turn && (st.phase === 'aim' || st.phase === 'pull' || st.phase === 'walk')) edge(g, x, y0, p, (info.names || [])[p], big);
        }
        if (info.two && p === turn && !quiet && (st.phase === 'aim' || st.phase === 'walk')) {
          const by = y - 14 - Math.abs(Math.sin(clock * 3.4)) * 14, a = 27 * big;
          g.fillStyle = rgb(PLAYER_COLORS[p], 1.1); g.strokeStyle = INK; g.lineWidth = 7; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(x - a, by - a * 1.3); g.lineTo(x + a, by - a * 1.3); g.lineTo(x, by); g.closePath(); g.stroke(); g.fill();
          bars.push([x - a, y - 90, x + a, y]);
        }
      }

      // the poo is in the air and its trick is ready: a ring says "now"
      if (info.trick) {
        ringT += dt;
        for (let i = 0; i < num(world.itemN); i++) {
          const it = world.items[i];
          if (!it || it.layer !== 2 || typeof it.s !== 'string' || !it.s.startsWith('poo.') || it.s.endsWith('.s')) continue;
          const [x, y] = to(it.x, it.y), q = (ringT * 1.6) % 1, r = 34 * Math.max(0.6, zoom) + q * 46;
          g.globalAlpha = (1 - q) * 0.9; g.strokeStyle = BONE; g.lineWidth = 8 * (1 - q) + 2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
          break;
        }
      } else ringT = 0;

      // the first lesson: a hand that shows the pull
      if (info.hand && info.sling) {
        const [x0, y0] = to(info.sling.x, info.sling.y), dir = info.sling.face === -1 ? 1 : -1, q = (clock % 2.6) / 2.6;
        const s = q < 0.18 ? 0 : q < 0.62 ? (q - 0.18) / 0.44 : 1, e = s * s * (3 - 2 * s), al = q < 0.1 ? q / 0.1 : q > 0.78 ? clamp01((0.92 - q) / 0.14) : 1;
        const len = 165 * keep(zoom, 0.6, 1.4), x = x0 + dir * len * 0.93 * e, y = y0 + len * 0.38 * e;
        g.globalAlpha = al * 0.9;
        g.strokeStyle = BONE; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([2, 17]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
        g.strokeStyle = BONE; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2); g.stroke();
        hand(g, x, y, 0.95, q > 0.1 && q < 0.72);
        g.globalAlpha = 1;
      }

      labels.read((world.fx && world.fx.texts) || []);
      if (labels.any) labels.draw(g, dt, info.two, bars.concat(info.boxes ? info.boxes() : []));
    },
  };
}
