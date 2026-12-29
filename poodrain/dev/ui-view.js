// Every screen and the HUD on made-up data: no rules, no stage, no sound. ?s=<name below> opens one; &nobar hides the buttons. window.app.log lists what the UI asked for.
import * as catalog from '../js/core/catalog.js';
import { createUI } from '../js/ui/index.js';
const { VIEW, ZONES } = catalog, P = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), sheet = $('sheet'), overlay = $('overlay'), ctx = overlay.getContext('2d');
const app = window.app = { catalog, log: [], save: { best: {}, vol: { music: 0.7, fx: 0.8 }, quality: 1, seen: P.has('seen') ? { waggle: 1 } : {}, last: { mode: 'one', diff: 'easy', cpu: 1, size: 'normal', friend: 'rabbit', friend2: 'penguin', seed: 0 } }, art: { icons: {} }, view: {}, race: null, stage: null, game: null, result: null };
const say = (n) => (...a) => { app.log.push([n, ...a]); };
for (const n of ['saveNow', 'steer', 'skip', 'setVolume', 'setQuality']) app[n] = say(n);
app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];
const W = innerWidth, H = innerHeight, up = H > W * 1.15; VIEW.w = up ? 900 : 1600; VIEW.h = up ? Math.max(1035, Math.min(2000, Math.round(900 * H / W))) : 900;
const k = Math.min(W / VIEW.w, H / VIEW.h); app.view = { left: (W - VIEW.w * k) / 2, top: (H - VIEW.h * k) / 2, width: VIEW.w * k, height: VIEW.h * k, scale: k, dpr: 1, upright: up };
Object.assign(sheet.style, { left: app.view.left + 'px', top: app.view.top + 'px', width: app.view.width + 'px', height: app.view.height + 'px' }); sheet.style.setProperty('--u', k + 'px'); overlay.width = app.view.width; overlay.height = app.view.height; document.documentElement.classList.toggle('is-upright', up);

function fake(mode, phase) {
  const one = up && mode === 'one', S = 76, R = one ? [[0, 0, VIEW.w, VIEW.h]] : up ? [[0, 0, VIEW.w, (VIEW.h - S) / 2], [0, (VIEW.h + S) / 2, VIEW.w, (VIEW.h - S) / 2]] : [[0, 0, (VIEW.w - S) / 2, VIEW.h], [(VIEW.w + S) / 2, 0, (VIEW.w - S) / 2, VIEW.h]];
  const views = R.map(([x, y, w, h], player) => ({ player, x, y, w, h, ax: x + w / 2, ay: y + h * 0.3, cam: { x: 0, y: 0, rot: 0, zoom: 1 }, dim: 0 })), zones = []; let f = 0; for (const z of ZONES) { zones.push({ id: z.id, from: f, to: f += z.share }); }
  const G = one ? { x: VIEW.w - 46, y: 250, w: 26, h: VIEW.h - 580, upright: true } : up ? { x: 120, y: views[0].h + 24, w: VIEW.w - 240, h: 28, upright: false } : { x: views[0].w + 24, y: 120, w: 28, h: 740, upright: true };
  const poop = (friend, more) => ({ friend, lives: 3, shield: false, boost: 0, small: 0, flush: 0, state: 'swim', depth: 0.4, ...more }), mid = (v, a, b) => ({ view: v, x: views[v].x + views[v].w * a, y: views[v].y + views[v].h * b });
  app.race = { diff: 'easy', time: phase === 'count' ? -2 : 1, state: { phase, count: 2, leader: 0, gap: 100, winner: null, why: null }, poops: [poop('rabbit', phase === 'run' ? { lives: 2, shield: true, boost: 1.4, small: 5 } : {}), poop('penguin', phase === 'run' ? { lives: 1, flush: 2 } : {})] };
  app.stage = { views, state: { busy: false, scene: 'run' }, layout: { upright: up, pause: one ? { x: VIEW.w - 50, y: 50 } : up ? { x: VIEW.w - 50, y: VIEW.h / 2 } : { x: VIEW.w / 2, y: 56 }, views, gauge: { ...G, zones, pips: [{ player: 0, f: 0.46, stuck: false }, { player: 1, f: 0.4, stuck: false }] } }, texts: phase === 'count' ? views.map((v, i) => ({ kind: 'count', text: '2', t: 0.3, player: i, ...mid(i, 0.5, 0.3) })) : [{ kind: 'zone', text: 'Under the Street', t: 0.4, player: 0, ...mid(0, 0.5, 0.2) }, { kind: 'hit', text: 'Ow', t: 0.3, player: 0, ...mid(0, 0.3, 0.45) }, { kind: 'pick', text: 'Chili', t: 0.3, player: 0, ...mid(0, 0.7, 0.5) }, ...(views[1] ? [{ kind: 'lead', text: 'In front', t: 0.3, player: 1, ...mid(1, 0.5, 0.45) }, { kind: 'stuck', text: 'Stuck', t: 0.3, player: 1, ...mid(1, 0.5, 0.6) }] : [])] };
  app.game = { mode, friends: ['rabbit', 'penguin'], cpu: 1, diff: 'easy', size: 'normal', seed: 48213 };
}
const result = (more) => ({ mode: 'one', diff: 'easy', size: 'normal', seed: 48213, friends: ['rabbit', 'penguin'], winner: 0, why: 'out', poops: [{ state: 'done', time: 66.42, hits: 1, depth: 1 }, { state: 'swim', time: 0, hits: 2, depth: 0.93 }], best: { time: 66.42, fresh: true }, ...more });
const frame = (n = 1) => { for (let i = 0; i < n; i++) app.ui.update(app.race, app.stage, 1 / 60); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, VIEW.w, VIEW.h); for (const v of app.stage.views) { ctx.fillStyle = '#6f5a4a'; ctx.fillRect(v.x, v.y, v.w, v.h); ctx.fillStyle = '#2d6d78'; ctx.fillRect(v.x + v.w * 0.35, v.y, v.w * 0.3, v.h); } app.ui.overlay(ctx, app.race, app.stage, app.view); };
app.frame = frame;
const S = {
  loading: () => { app.ui.show('loading'); app.ui.progress(0.4, 'Filling the cistern'); }, title: () => app.ui.show('title'), one: () => app.ui.show('setup', { mode: 'one' }), two: () => app.ui.show('setup', { mode: 'two' }), how: () => app.ui.show('how'), settings: () => app.ui.show('settings'),
  count1: () => { fake('one', 'count'); app.ui.show('play', app.game); frame(); }, count2: () => { fake('two', 'count'); app.ui.show('play', app.game); frame(); }, run1: () => { fake('one', 'run'); app.ui.show('play', app.game); frame(); }, run2: () => { fake('two', 'run'); app.ui.show('play', app.game); frame(); },
  pause: () => { S.run2(); app.ui.show('pause', app.game); frame(); }, won: () => { S.run1(); app.ui.show('result', app.result = result()); frame(); }, lost: () => { S.run1(); app.ui.show('result', app.result = result({ winner: 1, poops: [{ state: 'out', hits: 3, depth: 0.62 }, { state: 'done', time: 71.2, hits: 2, depth: 1 }], best: { time: 66.4, fresh: false } })); frame(); },
  both: () => { S.run2(); app.ui.show('result', app.result = result({ mode: 'two', diff: 'hard', winner: 1, why: 'further', poops: [{ state: 'out', hits: 1, depth: 0.41 }, { state: 'out', hits: 1, depth: 0.62 }], best: { time: 0, fresh: false } })); frame(); },
};
app.start = async (o) => { app.log.push(['start', o]); fake(o.mode, 'count'); app.game = { ...app.game, ...o }; app.ui.show('play', app.game); frame(); return app.race; };
app.again = () => app.start(app.game); app.next = () => app.start({ ...app.game, seed: 7 }); app.menu = (s = 'title') => { app.log.push(['menu', s]); app.race = app.stage = app.game = null; app.ui.show(s); }; app.pause = (on) => { app.log.push(['pause', on]); app.ui.show(on ? 'pause' : 'play', app.game); };
app.ui = createUI(app); app.screens = S;
addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT' && app.ui.key(e)) e.preventDefault(); }); addEventListener('keyup', (e) => app.ui.key(e));
if (P.has('nobar')) $('bar').hidden = true, $('bar').style.display = 'none'; for (const n in S) { const b = document.createElement('button'); b.textContent = n; b.onclick = S[n]; $('bar').append(b); }
(S[P.get('s')] || S.title)();
