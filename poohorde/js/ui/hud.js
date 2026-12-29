// The HUD: light, at the edges, readable at a glance. Each friend's own (health, gut, weapons, foods) in a corner in their colour; what they share in the
// middle of the top (wave and room, time left, level and corn, picks banked, how much of the floor is covered); a boss across under it; pause. On a
// touch screen a Big One button each. update() runs every frame, compares with what it last wrote and touches the DOM only on a change.
import { WAVES, ROOMS, BOSSES } from '../core/catalog.js';
import { el, num, clamp01, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { picTag, setPic, fillPics, animalName } from './art.js';
import { paintHolds } from './holds.js';
import { createLessons } from './lessons.js';
import { createOverlay } from './overlay.js';

export const clock = (s) => { s = Math.max(0, Math.ceil(num(s) - 0.001)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const scale = (n, f) => { const s = f.toFixed(3); if (n._f !== s) { n._f = s; n.style.transform = `scaleX(${s})`; } };

export function createHud(app, act, keys, input) {
  const me = (p) => `<div class="sk-me is-p${p}"><i class="sk-pic sk-me-face"></i><div class="sk-hp"><i></i><b></b></div><div class="sk-gut"><i></i><b></b></div><div class="sk-holds"></div></div>`;
  const node = el(`<div class="sk-hud" hidden>${me(0)}${me(1)}
    <u class="sk-low"></u><u class="sk-low is-p1"></u><div class="sk-mid"><p class="sk-wave"></p><b class="sk-time"></b><div class="sk-corn"><i></i><b></b></div><p class="sk-mini"><span class="sk-floor">${picTag('poo')}<b></b></span><span class="sk-banked" hidden></span></p></div>
    <div class="sk-boss" hidden><b></b><div><i></i></div></div>
    <p class="pf-toast sk-hint is-p0" hidden></p><p class="pf-toast sk-hint is-p1" hidden></p><p class="pf-toast sk-hint is-all" hidden></p><p class="pf-toast sk-go" hidden></p>
    ${[0, 1].map((p) => `<button type="button" tabindex="-1" class="sk-bigbtn is-p${p}" data-big="${p}" aria-label="The Big One" hidden><u></u>${picTag('big')}<b>BIG ONE</b></button>`).join('')}
    <button type="button" tabindex="-1" class="pf-btn icon sk-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], hints = all('.sk-hint'), bigs = all('.sk-bigbtn'), go = q('.sk-go'), over = createOverlay(app, input);
  const mes = all('.sk-me').map((n) => ({ n, face: n.querySelector('.sk-me-face'), hp: n.querySelector('.sk-hp'), gut: n.querySelector('.sk-gut'), holds: n.querySelector('.sk-holds') }));
  const mid = { wave: q('.sk-wave'), time: q('.sk-time'), corn: q('.sk-corn'), floor: q('.sk-floor b'), banked: q('.sk-banked') }, boss = q('.sk-boss');
  let game = {}, run = null, time = 0, bossHp = '', bossName = '';

  const two = () => !!(game.two || (run && run.players && run.players.length > 1)), set = (p) => (two() ? p : input.set);
  const bigKey = (p) => (coarse() ? '' : input.padFor(p) ? 'A' : keys.of(set(p), 'big')), bigCap = (p) => (coarse() ? '<b>the big button</b>' : input.padFor(p) ? '<kbd class="pf-key">A</kbd>' : keys.cap(set(p), 'big'));
  const name = (p) => animalName(((run && run.players[p]) || {}).friend);
  const words = {
    walk: (p) => (coarse() ? `Drag ${two() ? 'on your half' : 'anywhere'} to walk.` : `${two() ? `<b>${name(p)}:</b> ` : ''}${input.padFor(p) ? '<b>Left stick</b>' : `${keys.walk(p)}${two() ? '' : ` or ${keys.walk(1)}`}`} to walk.`) + (two() ? '' : ' The rest happens by itself.'),
    full: (p) => (coarse() ? 'Gut full! Press <b>BIG ONE</b>' : `Gut full! ${bigCap(p)} lets it <b>all</b> go`), down: (p) => `${name(1 - p)} is down! Stand by them to get them up`,
    trail: () => 'Never stop walking. <b>Your trail hurts them:</b> lead them through it', corn: () => 'Walk near <b>corn</b> to eat it. It fills your gut', level: () => 'A level! You <b>choose something</b> after this wave',
    floor: () => 'The more floor you cover, the more corn you get', soak: () => 'That one <b>cleans up</b> your mess. Get it first',
    'boss.plunger': () => 'When it jumps, get out of the ring. <b>Hit it while it is stuck</b>', 'boss.sponge': () => 'It drinks the mess around it and heals. <b>Lead it somewhere clean</b>', 'boss.washer': () => 'Walk round <b>with</b> the arms of foam', 'boss.vacuum': () => 'When it sucks, walk out <b>sideways</b>',
  };
  const lessons = createLessons(app, words);
  const lows = [...node.querySelectorAll('.sk-low')];
  node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });

  function begin(r) {
    run = r; time = 0; bossHp = bossName = ''; input.fresh(); lessons.begin(two()); fillPics(node); setOn(node, 'is-two', two());
    for (const h of hints) setHidden(h, true); for (const m of mes) { m.holds._sig = m.holds._had = undefined; }
  }
  function friend(m, P, dt) {
    setHidden(m.n, !P); if (!P) return; const f = clamp01(num(P.hp) / Math.max(1, num(P.hpMax, 100))), g = clamp01(num(P.gut)), full = g >= 1 && !P.down;
    setPic(m.face, 'face.' + P.friend); setOn(m.n, 'is-down', P.down); setOn(m.n, 'is-hurt', num(P.hurtT, 9) < 0.35);
    scale(m.hp.firstElementChild, P.down ? clamp01(num(P.revive)) : f); setOn(m.hp, 'is-low', !P.down && f < 0.3); const h = P.down ? 'Down!' : `${Math.max(P.hp > 0 ? 1 : 0, Math.round(num(P.hp)))}`; setText(m.hp.lastElementChild, h);
    scale(m.gut.firstElementChild, g); setOn(m.gut, 'is-full', full); const html = full ? `BIG ONE! ${coarse() ? '' : `<kbd class="pf-key">${bigKey(m === mes[1] ? 1 : 0)}</kbd>`}` : 'gut', t = m.gut.lastElementChild; if (t._h !== html) { t._h = html; t.innerHTML = html; }
    paintHolds(m.holds, P);
  }

  function update(r, stage, dt) {
    if (r !== run) begin(r); const st = r.state || {}, P = r.players || [], W = WAVES[r.wave] || WAVES[0], ph = st.phase; dt = Math.max(0, Math.min(0.1, num(dt))); time += dt;
    for (const p of [0, 1]) friend(mes[p], P[p], dt);
    // the edge of the screen throbs when somebody is nearly done for: all of it for one player, each their own side for two
    const near = (stage && stage.state && stage.state.low) || [];
    for (const p of [0, 1]) { const Q = P[p], l = Q && !Q.down && ph === 'wave' ? clamp01(num(near[p])) : 0, o = l ? (l * (0.62 + 0.38 * Math.sin(time * (5 + 4 * l)))).toFixed(2) : '0'; if (lows[p]._o !== o) { lows[p]._o = o; lows[p].style.opacity = o; } }
    setText(mid.wave, `Wave ${num(r.wave) + 1} \u00b7 ${(ROOMS[r.room] || {}).name || ''}`); const B = ph === 'wave' && st.boss && num(st.boss.hp) > 0 ? st.boss : null;
    setText(mid.time, ph === 'wave' ? (W.boss ? 'BOSS' : clock(st.left)) : ph === 'intro' ? 'Ready?' : ph === 'sweep' ? 'Clean sweep!' : ph === 'won' ? 'Done!' : '...'); setOn(mid.time, 'is-word', ph !== 'wave' || !!W.boss); setOn(mid.time, 'is-late', ph === 'wave' && !W.boss && num(st.left) < 6);
    scale(mid.corn.firstElementChild, clamp01(num(st.corn) / Math.max(1, num(st.need, 1)))); setText(mid.corn.lastElementChild, `Level ${num(st.level, 1)}`);
    setText(mid.floor, `${Math.round(clamp01(num(r.mess && r.mess.covered)) * 100)}%`); const b = num(st.banked) | 0; setHidden(mid.banked, !b); if (b) setText(mid.banked, `+${b} to choose`);
    setHidden(boss, !B); if (B) { if (bossName !== B.type) { bossName = B.type; setText(boss.firstElementChild, (BOSSES[B.type] || {}).name || 'The boss'); } scale(boss.querySelector('i'), clamp01(num(B.hp) / Math.max(1, num(B.hpMax, 1)))); setOn(boss, 'is-rage', B.rage); }
    // the buttons for thumbs
    const touch = coarse(), playing = ph === 'wave' || ph === 'intro';
    for (const p of [0, 1]) { const n = bigs[p], Q = P[p], show = touch && !!Q && playing; setHidden(n, !show); if (!show) continue; const g = clamp01(num(Q.gut)), s = (g * 360).toFixed(0); if (n._g !== s) { n._g = s; n.style.setProperty('--g', s + 'deg'); } setOn(n, 'is-full', g >= 1 && !Q.down); setOn(n, 'is-go', ph === 'intro'); setText(n.lastElementChild, ph === 'intro' ? 'GO!' : 'BIG ONE'); }
    const g2 = ph === 'intro' && num(st.t) > 0.8 && !touch ? `${bigCap(0)}${two() ? ' or ' + bigCap(1) : ''} Go!` : ''; if (go._h !== g2) { go._h = g2; go.innerHTML = g2; } setHidden(go, !g2);
    const L = lessons.lines(r, dt); for (let i = 0; i < 3; i++) {
      const h = hints[i], one = !two() && i === 0, l = L[i], to = one ? hints[2] : h; if (one) { if (l) { setHidden(h, true); write(to, l); } continue; } if (i === 2 && !two() && L[0]) continue; if (l) write(h, l); else setHidden(h, true);
    }
  }
  function write(h, l) { if (h._h !== l.html) { h._h = l.html; h.innerHTML = l.html; } setHidden(h, false); }

  return {
    node, update,
    setGame(g) { game = g || {}; },
    forget() { run = null; game = {}; },
    overlay(g, r, stage) { over.draw(g, r, stage, { two: two(), label: bigKey, time }); },
  };
}
