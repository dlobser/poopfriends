// The stage: turns a match (js/game) into what is on the screen (CONTRACT.md section 4). Nothing in the rules is animated; everything here is.
import { VIEW, MATCH, THEMES, CELL } from '../core/catalog.js';
import { createLayout } from './layout.js';
import { DrawList, Fx, createChance, clamp, num, ease, rgb, shade, pooOf, FOODC, DROP } from './parts.js';
import { Well } from './well.js';
import { Goo } from './goo.js';
import { Friend } from './friends.js';
import { Ceremony } from './ceremony.js';
import { FOOD_IDS } from '../core/catalog.js';

const FOODN = FOOD_IDS.map((f) => `food.${f}`), NONE = [];

export function createStage({ match, players, theme = 'bathroom', point = null } = {}) {
  const who = players || (match && match.players) || [], ids = [0, 1].map((p) => (who[p] && who[p].friend) || (p ? 'goose' : 'rabbit')), seed = ((match && match.seed) | 0) * 7919 + 17;
  const S = {
    W: VIEW.w, H: VIEW.h, theme: THEMES[theme] ? theme : 'bathroom', cam: { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, items: null, itemN: 0, fx: null, figures: [], fluids: [], events: [], state: { busy: false, scene: 'play' }, layout: createLayout(),
    time: 0, ask: point, R: createChance(seed), boxShake: [0, 0], pooOf: (p) => pooOf(ids[p]),
  };
  const D = new DrawList(), fx = new Fx(seed), comets = []; let cometN = 0, slow = 0, wait = 0, pend = null, lastPhase = '', lastRound = 0, blink = 0, blinks = 0, cardT = 0, oops = 0;
  const box = { x: 0, y: 0, r: 40 }, q = { x: 0, y: 0 };
  // the modules below want the Fx object with its methods; the renderer wants its plain lists
  const inner = { layout: S.layout, fx, R: S.R, time: 0, ask: point, boxShake: S.boxShake, pooOf: S.pooOf, friends: null, goo: null, emit(type, p, x, y, more) { S.events.push({ type, p, x, y, ...more }); } };
  const wells = [0, 1].map((p) => new Well(p, inner, ids[p], ids[1 - p])), goo = inner.goo = [0, 1].map((p) => new Goo(pooOf(ids[1 - p]), S.R)), friends = inner.friends = [0, 1].map((p) => new Friend(p, ids[p], inner)), cer = new Ceremony(inner);
  S.items = D.items; S.fx = fx.out; S.figures = friends.map((f) => f.fig); S.fluids = [wells[0].liquid.fluid, wells[1].liquid.fluid, goo[0].fluid, goo[1].fluid]; S.ceremony = cer;

  /* ---------------------------------------------------------------- what is on its way to a tank */
  function send(from, e) {
    const to = num(e.to, 1 - from) ? 1 : 0, units = num(e.units), n = clamp(Math.ceil(units / 2), 2, 14), w = wells[from], d = last[from], T = S.layout.tanks[to], col = pooOf(ids[from]);
    for (let i = 0; i < n; i++) { const c = comets[cometN] || (comets[cometN] = {}); cometN++; c.x0 = d.x + S.R.range(-30, 30) * w.u; c.y0 = d.y + S.R.range(-30, 30) * w.u; c.x1 = T.x + T.w * S.R.range(0.25, 0.75); c.y1 = T.y + T.h * 0.4; c.h = S.R.range(60, 190); c.t = -i * 0.03; c.k = S.R.range(0.9, 1.7) * (0.6 + 0.4 * w.u); c.dur = S.R.range(0.42, 0.55); c.tint = rgb(col); c.to = to; }
    if (units >= 7) friends[from].react('strain', 0.75, 3, 'angry'); 
  }
  const last = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  function card(text, kind, size, life, dy = 0, p) { const c = S.layout.card; fx.text(c.x, c.y + dy, text, kind, p, size, life); }

  function handle(e) {
    if (!e || !e.type) return; const p = e.p === 1 ? 1 : e.p === 0 ? 0 : -1, w = p >= 0 ? wells[p] : null, me = p >= 0 ? friends[p] : null;
    switch (e.type) {
      case 'count': if (e.n === 3 || !cardT) round(); for (let i = 0; i < 2; i++) { const L = S.layout.wells[i]; fx.text(L.x + L.w / 2, L.y + L.h * 0.45, String(e.n), 'count', i, 150 * Math.max(0.6, wells[i].u), 0.78); } return;
      case 'go': cardT = 0; for (let i = 0; i < 2; i++) { const L = S.layout.wells[i]; fx.text(L.x + L.w / 2, L.y + L.h * 0.45, 'Go!', 'go', i, 150 * Math.max(0.6, wells[i].u), 0.7); friends[i].react('cheer', 0.7, 1, 'happy'); } return;
      case 'roundover': over(e.winner); return;
      case 'over': S.state.scene = 'result'; return;
      case 'digest': last[p].x = w ? w.X(num(e.col, 2.5) + 0.5) : 0; last[p].y = w ? w.Y(num(e.row, 4) + 0.5) : 0; if (num(e.step) >= 2) me.react('cheer', 0.9 + 0.12 * e.step, 2 + e.step * 0.2, 'happy'); break;
      case 'send': if (p >= 0) send(p, e); return;
      case 'offset': if (p >= 0) { const T = S.layout.tanks[p]; fx.burst(DROP, T.x + T.w / 2, T.y + T.h / 2, 8, 360, 0.5, 0.9, 0.3, rgb(wells[p].color), 1200, 0.4, 1, 60, w.u); } return;
      case 'pour': if (me) me.react('wince', 0.5 + clamp(num(e.time), 0.2, 1), num(e.units) >= 8 ? 4 : 2.5, 'scared'); break;
      case 'flush': if (me) me.react('cheer', 0.8, 2.6, 'happy'); break;
      case 'dead': if (me) me.react('lose', 9, 9, 'sad'); slow = Math.max(slow, 0.7); break;
    }
    if (w) w.handle(e);
  }
  function round() { cardT = 1; const st = (match && match.state) || {}; card(`Round ${num(st.round, 1)}`, 'round', 78, 2.2, S.layout.upright ? -70 : 0); }
  function over(winner) {
    S.state.busy = true; S.state.scene = 'ceremony'; slow = 0.75; const st = (match && match.state) || {};
    if (winner !== 0 && winner !== 1) { pend = { draw: true }; wait = 1.9; card('A draw!', 'round', 80, 1.8); friends[0].react('wince', 2, 9, 'sad'); friends[1].react('wince', 2, 9, 'sad'); return; }
    const need = Math.max(1, num(match && match.wins, MATCH.wins)), wins = num(st.wins && st.wins[winner], 1), lastOne = st.champion === winner || wins >= need; pend = { winner, last: lastOne, fill: clamp(wins / need, 0, 1) }; wait = 1.05;
    const L = S.layout.wells[1 - winner], V = S.layout.wells[winner]; fx.text(L.x + L.w / 2, L.y + L.h * 0.4, 'Backed up!', 'lose', 1 - winner, 64 * Math.max(0.6, wells[1 - winner].u), 2); fx.text(V.x + V.w / 2, V.y + V.h * 0.4, lastOne ? 'Winner!' : 'Round won!', 'win', winner, 64 * Math.max(0.6, wells[winner].u), 2);
    friends[winner].react('cheer', 3, 9, 'happy');
  }
  function began() { wells[0].newRound(); wells[1].newRound(); cometN = 0; friends[0].still(); friends[1].still(); S.state.scene = 'play'; }

  /* ---------------------------------------------------------------- a step */
  S.step = (dt = 1 / 60) => {
    S.events.length = 0; const st = (match && match.state) || {}, boards = (match && match.boards) || NONE; dt = clamp(num(dt, 1 / 60), 0, 0.05);
    let h = dt; if (slow > 0) { slow -= dt; h = dt * (slow > 0.2 ? 0.28 : 0.28 + (0.2 - Math.max(0, slow)) * 3.6); } S.time = inner.time = S.time + h; inner.layout = S.layout;
    const phase = st.phase || 'play', n = num(st.round, 1);
    if (phase !== lastPhase || n !== lastRound) { if (phase === 'ready' && lastPhase && lastPhase !== 'ready') { began(); cardT = 0; } if (phase === 'over') S.state.scene = S.state.busy ? S.state.scene : 'result'; if (phase === 'roundover' && !lastPhase) { S.state.scene = 'play'; } lastPhase = phase; lastRound = n; }
    for (const e of (match && match.events) || NONE) try { handle(e); } catch (err) { if (oops++ < 4) console.error('[stage]', e && e.type, err); }

    for (let p = 0; p < 2; p++) wells[p].step(boards[p], h);
    if (pend) { wait -= dt; if (wait <= 0) { const o = pend; pend = null; if (o.draw) { S.state.busy = false; friends[0].still(); friends[1].still(); } else cer.start(o.winner, o.last, o.fill); } }
    if (cer.on) { cer.step(h); if (!cer.on) { S.state.busy = false; S.state.scene = st.champion === 0 || st.champion === 1 ? 'result' : 'play'; } } else rest(boards, h, st);
    for (let p = 0; p < 2; p++) {
      const g = goo[p], b = S.layout.portraits[p], f = friends[p]; g.place(b); S.boxShake[p] *= Math.exp(-h * 8); if (S.boxShake[p] < 0.05) S.boxShake[p] = 0; g.fluid.x += shakeX(p); f.float(g.level, b.k, h); const a = f.point('head', q); box.x = clamp((a.x - b.cx) / b.k, -70, 70); box.y = clamp((b.floor - a.y) / b.k, 60, 235); box.r = clamp(f.headR() / b.k, 34, 78);
      g.fluid.layer = cer.on && cer.l === p && g.bn > 0 && cer.t < cer.B.relief + 0.5 ? 3 : 2; g.step(h, f.fig.layer === 3 ? null : box);
    }
    for (let i = 0; i < cometN; i++) { const c = comets[i]; c.t += h / c.dur; if (c.t >= 1) { wells[c.to].tankV = 1; fx.burst(DROP, c.x1, c.y1, 2, 200, 0.35, 0.6, 0.2, c.tint, 900, 0.4); const l = comets[--cometN]; comets[cometN] = c; comets[i] = l; i--; } }
    fx.step(h); draw(boards, st, h);
  };
  const shakeX = (p) => Math.sin(S.time * 77 + p) * S.boxShake[p] * S.layout.portraits[p].k * 0.6;
  /** Nobody is being pooped on: they live in their boxes. After the match the winner struts and the loser looks out through the top. */
  function rest(boards, h, st) {
    const champ = st.phase === 'over' || (st.phase === 'roundover' && !pend) ? st.champion : null;
    for (let p = 0; p < 2; p++) {
      const f = friends[p]; if (champ === 0 || champ === 1) { f.home(); f.fig.poseT += h; f.fig.look = p === champ ? (p ? -1 : 1) : 0; f.fig.lookY = 0; f.pose(p === champ ? 'win' : goo[p].fill > 0.9 ? 'sunk' : 'lose', p === champ ? 'happy' : 'sad'); } else f.play(boards[p], h);
    }
  }

  /* ---------------------------------------------------------------- the draw list */
  function draw(boards, st, h) {
    D.start(); fx.start(); const L = S.layout, t = S.time;
    for (let p = 0; p < 2; p++) wells[p].draw(D, boards[p]);
    for (let p = 0; p < 2; p++) {
      const b = L.portraits[p], k = b.k, x = b.cx + shakeX(p), y = b.y + b.h / 2; D.add('frame.back', x, y, 0, 0, k); const g = goo[p], full = g.fill > 0.93 && !(cer.on && cer.l === p && cer.t < cer.B.relief);
      if (full) {                                                    // two eyes at the surface
        blink -= h; if (blink < -0.14) { blink = blinks++ % 3 === 0 ? 0.22 : S.R.range(0.9, 2.4); } if (blink <= 0 && blink > -0.02 && blink + h > 0) S.events.push({ type: 'blink', p, x, y: b.floor - g.level * k });
        const hx = g.head.x, sy = g.surface(hx), o = D.add(blink > 0 ? 'eyes.open' : 'eyes.shut', x + (hx + Math.sin(t * 0.8) * 5) * k, b.floor - (sy - 13 + Math.sin(t * 1.7) * 2) * k, Math.sin(t * 0.9) * 0.04, 3, k * clamp(g.head.r / 44, 0.9, 1.35)); o.al = clamp((g.fill - 0.93) * 20, 0, 1);
        if (S.R.next() < h * 0.7) { const bx = S.R.range(-85, 85); fx.part(DROP[0], x + bx * k, b.floor - g.surface(bx) * k, 0, -10 * k, 0.5, 0.3 * k, 1.1 * k, shade(pooOf(ids[1 - p]), 0.25), 0, 0, 0.9, 3).av = 0; }
      }
      const f = D.add('frame', x, y, Math.sin(t * 60) * S.boxShake[p] * 0.002, 3, k); const d = boards[p] ? num(boards[p].danger) : 0; if (d > 0.6 && S.state.scene === 'play') f.tint = shade([255, 110, 90], 1 - (0.5 + 0.5 * Math.sin(t * 9)) * 0.6);
      const T = L.next[p]; D.add('nextbox', T.x + T.w / 2, T.y + T.h / 2, 0, 1, T.k); next(boards[p], p, T, h);
      const P = L.pips[p], need = Math.max(1, num(match && match.wins, MATCH.wins)), won = num(st.wins && st.wins[p]); for (let i = 0; i < need; i++) { const lit = i < won && !(pend && pend.winner === p && i === won - 1); pip[p] = i === won - 1 && lit ? Math.min(1, pip[p] + h * 3) : pip[p]; const o = D.add(lit ? 'pip.won' : 'pip', P.x + i * P.dx, P.y, 0, 1, P.k * (lit && i === won - 1 ? 1 + 0.5 * Math.sin(Math.min(1, pip[p]) * Math.PI) : 1)); o.glow = lit ? 0.25 : 0; } if (!won || (pend && pend.winner === p)) pip[p] = 0;
    }
    for (let i = 0; i < cometN; i++) { const c = comets[i]; if (c.t < 0) continue; const u = c.t, e = u * u * (3 - 2 * u), x = c.x0 + (c.x1 - c.x0) * e, y = c.y0 + (c.y1 - c.y0) * e - 4 * c.h * u * (1 - u), o = D.add(DROP[i & 1], x, y, Math.atan2(c.y1 - c.y0 - 4 * c.h * (1 - 2 * u), c.x1 - c.x0), 4, c.k * (1 - 0.3 * u)); o.tint = c.tint; o.kx = 1.25; o.ky = 0.85; }
    D.end(); fx.end(); S.itemN = D.n;
  }
  const pip = [0, 0], slide = [1, 1], front = [0, 0];
  /** The two pairs to come. When one goes in, the other slides up into its place. */
  function next(b, p, T, h) {
    const N = b && b.next; if (!N) return; const id = b.pair ? b.pair.ida : front[p]; if (id !== front[p]) { front[p] = id; slide[p] = 0; } slide[p] = Math.min(1, slide[p] + h * 4.5); const e = ease(slide[p]), x = T.x + T.w / 2;
    for (let i = 0; i < 2; i++) { const pr = N[i]; if (!pr) continue; const k = T.k * (i ? 0.74 : 0.74 + 0.16 * e), gap = 58 * k, y = T.y + T.h * (i ? 0.77 + 0.3 * (1 - e) : 0.29 + 0.46 * (1 - e)), al = i ? e : 1; for (let j = 0; j < 2; j++) { const v = pr[j], o = D.add(FOODN[v - 1] || (v === CELL.crust ? 'crust' : 'cube'), x, y + (j ? -gap : gap) / 2, Math.sin(S.time * 1.4 + i + j * 2) * 0.05, 1, k); o.al = al; } if (pr[0] === pr[1] && FOODN[pr[0] - 1]) { const o = D.add(`link.${FOOD_IDS[pr[0] - 1]}`, x, y, Math.PI / 2, 1, k); o.al = al; } }
  }

  S.resize = () => { S.W = VIEW.w; S.H = VIEW.h; S.cam.x = VIEW.w / 2; S.cam.y = VIEW.h / 2; S.layout = inner.layout = createLayout(); for (const w of wells) w.layout(); for (let p = 0; p < 2; p++) { goo[p].place(S.layout.portraits[p]); if (!cer.on) friends[p].home(); } cometN = 0; fx.clear(); draw((match && match.boards) || NONE, (match && match.state) || {}, 0); };
  S.skip = () => {
    if (!S.state.busy) return; slow = 0;
    if (pend) { const o = pend; pend = null; wait = 0; if (!o.draw) { cer.start(o.winner, o.last, o.fill); cer.finish(); } else { friends[0].still(); friends[1].still(); } } else if (cer.on) cer.finish();
    fx.clear(); S.state.busy = false; const c = match && match.state && match.state.champion; S.state.scene = c === 0 || c === 1 ? 'result' : 'play';
  };
  /** Test page only: a box's fill, 0..1, without a ceremony. */
  S.debug = { fill(p, f) { goo[p].fill = goo[p].to = f; goo[p].curlTo = f > 0 ? 1 : 0; goo[p].mound = f > 0.9 ? 1 : 0; goo[p].finish(); }, over, wells, goo, friends, cer };
  if (match && match.state && match.state.wins) for (let p = 0; p < 2; p++) S.debug.fill(p, clamp(num(match.state.wins[1 - p]) / Math.max(1, num(match.wins, MATCH.wins)), 0, 1));      // made in the middle of a match: what has already happened to them
  S.resize(); return S;
}
