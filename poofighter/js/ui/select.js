import { CAST, spareKeys } from '../core/catalog.js';
import { el, ART, cap, capText, capSpare, rgb } from './dom.js';
import { WORLDS } from '../game/level.js';
import { worldStill } from '../look/stills.js';

const COLS = 4, ROWS = 2;
const FOES = [['Second player', 'on this keyboard'], ['CPU: easy', 'Constipated'], ['CPU: normal', 'Regular'], ['CPU: hard', 'Explosive']];
const TARGETS = [[50, 'Quick one'], [100, 'Proper sit-down'], [150, 'Marathon']];
// where: '' is a surprise. ?world=<id> in the address chooses one from the start
const PLACES = [{ id: '', name: 'Surprise me', line: 'Never the same one twice running' }, ...WORLDS];
// pad buttons no fighter uses, so they are free here: Back / Select turns the world, the left trigger changes who is on the right,
// a stick pressed in changes the score to play to. Their names show beside the keys' while a pad is plugged in.
const PAD_NEXT = 8, PAD_FOE = 6, PAD_TARGET = [10, 11];
const span = (f) => { const v = CAST.map(f); return [Math.min(...v), Math.max(...v)]; };
const BARS = [['Speed', (c) => c.speed], ['Jump', (c) => c.jump], ['Weight', (c) => c.weight], ['Gut', (c) => c.gut]]
  .map(([name, f]) => ({ name, f, r: span(f) }));
const COUNT_STEP = 0.45;

export function createSelect(app, act, sound) {
  const { store } = app;
  const side = (i) => `<aside class="pf-slab pf-side pf-p${i}" data-side="${i}">
      <header class="pf-plate pf-who"><b data-who></b><span data-lockhint></span></header>
      <div class="pf-side-pic"><canvas width="480" height="300"></canvas><em class="pf-stamp">Locked in</em></div>
      <h2 data-name></h2><h3 data-title></h3>
      <div class="pf-bars">${BARS.map((b) => `<span>${b.name}</span><i><b></b></i>`).join('')}</div>
      <div data-abil></div>
      <p class="pf-fact" data-fact></p></aside>`;
  const node = el(`<section class="pf-screen pf-table veil pf-select">
    ${side(0)}
    <div class="pf-mid">
      <h1 class="pf-plate big">Choose your bum</h1>
      <div class="pf-grid">
        ${CAST.map((c, k) => `<button tabindex="-1" class="pf-btn pf-cell" data-k="${k}" style="--c:${rgb(c.accent)}"><canvas width="240" height="240"></canvas><b>${c.name}</b></button>`).join('')}
        <div class="pf-cur pf-p0"><b>P1</b></div><div class="pf-cur pf-p1"><b>P2</b></div>
      </div>
      <div class="pf-opt"><label>${capText('Tab')}<span data-pad hidden> ${capText('L2')}</span> Who is on the right?</label>
        <div class="pf-seg" data-seg="foe">${FOES.map((f, k) => `<button tabindex="-1" class="pf-btn" data-v="${k}">${f[0]}<small>${f[1]}</small></button>`).join('')}</div></div>
      <div class="pf-opt"><label>${capText('T')}<span data-pad hidden> ${capText('L3')}</span> First to</label>
        <div class="pf-seg" data-seg="target">${TARGETS.map((t) => `<button tabindex="-1" class="pf-btn" data-v="${t[0]}">${t[0]}<small>${t[1]}</small></button>`).join('')}</div></div>
      <div class="pf-opt pf-world"><label>${capSpare('world', 0)} ${capSpare('world', 1)}<span data-pad hidden> ${capText('Select')}</span> World</label>
        <div class="pf-slab sunk pf-world-pick"><button tabindex="-1" class="pf-btn icon" data-world="-1" aria-label="Previous world">&#8249;</button><canvas width="184" height="104"></canvas><b><span data-wname></span><small data-wline></small></b><button tabindex="-1" class="pf-btn icon" data-world="1" aria-label="Next world">&#8250;</button></div></div>
      <div class="pf-foot"><button tabindex="-1" class="pf-btn" data-go="title">${capText('Esc')} Back</button>
        <button tabindex="-1" class="pf-btn" data-go="how">${capText('H')} How to play</button>
        <button tabindex="-1" class="pf-btn" data-go="keys">${capSpare('keys')} Keys</button>
        <button tabindex="-1" class="pf-btn" data-go="mute">${capText('0')} <span data-sound></span></button></div>
      <div class="pf-slab yel pf-ready" hidden><span>Assume the position</span><b></b></div>
    </div>
    ${side(1)}</section>`);

  const cells = [...node.querySelectorAll('.pf-cell')];
  const curs = [...node.querySelectorAll('.pf-cur')];
  const ready = node.querySelector('.pf-ready'), readyN = ready.querySelector('b');
  const sides = [...node.querySelectorAll('.pf-side')].map((n) => ({
    n, who: n.querySelector('[data-who]'), hint: n.querySelector('[data-lockhint]'), pic: n.querySelector('canvas'),
    name: n.querySelector('[data-name]'), title: n.querySelector('[data-title]'), bars: [...n.querySelectorAll('.pf-bars i b')],
    abil: n.querySelector('[data-abil]'), fact: n.querySelector('[data-fact]'), drawn: '',
  }));
  const cur = [0, 1], locked = [false, false];
  let t = 0, shown = 0;

  const place = { pic: node.querySelector('.pf-world-pick canvas'), name: node.querySelector('[data-wname]'), line: node.querySelector('[data-wline]') };
  const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('world') : '';
  store.set('options.world', WORLDS.some((w) => w.id === asked) ? asked : '');
  let padWas = false;
  function paintWorld() {
    const w = PLACES.find((x) => x.id === store.state.options.world) || PLACES[0], g = place.pic.getContext('2d');
    place.name.textContent = w.name; place.line.textContent = w.line;
    g.clearRect(0, 0, 184, 104);
    if (!w.id) { g.font = '900 84px "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ee4290'; g.fillText('?', 92, 58); return; }
    worldStill(w.id).then((cv) => { if (cv && store.state.options.world === w.id) g.drawImage(cv, 0, 0, 184, 104); });
  }
  function turnWorld(d) {
    const k = PLACES.findIndex((x) => x.id === store.state.options.world);
    store.set('options.world', PLACES[(Math.max(0, k) + d + PLACES.length) % PLACES.length].id);
    sound('tick'); paintWorld();
  }
  /** these pad buttons are read here: js/core/input.js has no names for them */
  let padFoe = false, padTarget = false, padSeen = null;
  function padTurn() {
    let now = false, f = false, t = false, any = false;
    try {
      for (const p of navigator.getGamepads ? navigator.getGamepads() : []) {
        if (!p || !p.connected) continue; any = true; const B = (n) => !!(p.buttons[n] && p.buttons[n].pressed);
        if (B(PAD_NEXT)) now = true; if (B(PAD_FOE)) f = true; if (PAD_TARGET.some(B)) t = true;
      }
    } catch (e) { /* not allowed: no pad */ }
    if (now && !padWas) turnWorld(1);
    if (f && !padFoe) { sound('tick'); setFoe((foe() + 1) % FOES.length); }
    if (t && !padTarget) { sound('tick'); nextTarget(); }
    padWas = now; padFoe = f; padTarget = t;
    if (any !== padSeen) { padSeen = any; node.querySelectorAll('[data-pad]').forEach((e) => { e.hidden = !any; }); }
  }
  function nextTarget() { const at = TARGETS.findIndex((x) => x[0] === store.state.options.target); setTarget(TARGETS[(at + 1) % TARGETS.length][0]); }

  const cpu = () => !!store.state.options.cpu[1];
  const foe = () => (cpu() ? store.state.options.cpuLevel + 1 : 0);

  function setFoe(k) {
    store.set('options.cpu', [false, k > 0]);
    if (k > 0) store.set('options.cpuLevel', k - 1);
    // whoever owns the right-hand cursor has changed, so ask again
    locked[1] = false;
    paint();
  }
  const setTarget = (v) => { store.set('options.target', v); paint(); };

  function paintSide(i) {
    const s = sides[i], c = CAST[cur[i]], bot = i === 1 && cpu(), who = bot ? 0 : i;
    s.n.classList.toggle('is-locked', locked[i]);
    s.n.classList.toggle('is-waiting', bot && !locked[0]);
    s.who.textContent = bot ? 'P2 is the computer' : `Player ${i + 1}`;
    s.hint.innerHTML = locked[i] ? `${cap(who, 'a')} undo`
      : bot && !locked[0] ? 'P1 picks first'
        : `${cap(who, 'poop')} lock ${cap(who, 'b')} random`;
    const key = c.id + (locked[i] ? '!' : '');
    if (s.drawn === key) return;
    const fresh = s.drawn.replace('!', '') !== c.id;
    s.drawn = key;
    ART.portrait(s.pic, c.id, { pose: locked[i] ? 'win' : 'idle', facing: i ? -1 : 1, bg: true });
    if (!fresh) return;
    s.name.textContent = c.name;
    s.title.textContent = `${c.animal}. ${c.title}.`;
    BARS.forEach((b, k) => { s.bars[k].style.transform = `scaleX(${0.18 + 0.82 * (b.f(c) - b.r[0]) / (b.r[1] - b.r[0] || 1)})`; });
    s.abil.innerHTML = c.abilities.map((a, k) => `<div class="pf-abil">${cap(i, k ? 'b' : 'a')}<div><b>${a.name}</b><p>${a.text}</p></div></div>`).join('');
    s.fact.innerHTML = `<b>True fact.</b> ${c.fact}`;
    if (s.pic.animate) s.pic.animate([{ transform: 'scale(.88) rotate(-3deg)' }, { transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }

  function paint() {
    for (let i = 0; i < 2; i++) {
      const col = cur[i] % COLS, row = Math.floor(cur[i] / COLS);
      curs[i].style.transform = `translate(${col * 100}%, ${row * 100}%)`;
      curs[i].classList.toggle('is-locked', locked[i]);
      paintSide(i);
    }
    curs[1].firstElementChild.textContent = cpu() ? 'CPU' : 'P2';
    curs[1].classList.toggle('is-waiting', cpu() && !locked[0]);
    const now = { foe: foe(), target: store.state.options.target };
    for (const seg of node.querySelectorAll('[data-seg]')) {
      for (const b of seg.children) b.setAttribute('aria-pressed', Number(b.dataset.v) === now[seg.dataset.seg]);
    }
    const both = locked[0] && locked[1];
    if (ready.hidden === both) { ready.hidden = !both; t = 0; shown = 0; }
  }

  function lock(i, on) {
    if (locked[i] === on) return;
    locked[i] = on;
    sound(on ? 'plop' : 'pop');
    paint();
  }
  function random(i) {
    cur[i] = (cur[i] + 1 + Math.floor(Math.random() * (CAST.length - 1))) % CAST.length;
    sound('pop');
    paint();
  }
  /** p = pressed edges of whoever drives cursor i */
  function drive(i, p) {
    if (locked[i]) return;
    let c = cur[i] % COLS, r = Math.floor(cur[i] / COLS);
    if (p.left) c = (c + COLS - 1) % COLS;
    if (p.right) c = (c + 1) % COLS;
    if (p.up || p.down) r = (r + 1) % ROWS;
    const k = r * COLS + c;
    if (k !== cur[i]) { cur[i] = k; sound('tick'); paint(); }
    if (p.b) random(i);
    if (p.poop) lock(i, true);
  }

  cells.forEach((b) => b.addEventListener('click', () => {
    const i = !locked[0] ? 0 : !locked[1] ? 1 : -1;
    if (i < 0) return;
    cur[i] = Number(b.dataset.k);
    locked[i] = true;
    sound('plop');
    paint();
  }));
  sides.forEach((s, i) => s.n.addEventListener('click', () => lock(i, false)));
  node.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]'), v = e.target.closest('[data-v]'), w = e.target.closest('[data-world]');
    if (w) turnWorld(Number(w.dataset.world));
    if (go) act(go.dataset.go);
    if (v) (v.parentElement.dataset.seg === 'foe' ? setFoe : setTarget)(Number(v.dataset.v));
  });

  return {
    node,
    enter(from) {
      if (from !== 'how' && from !== 'keys') {
        locked[0] = locked[1] = false;
        store.state.picks.forEach((id, i) => { cur[i] = Math.max(0, CAST.findIndex((c) => c.id === id)); });
      }
      // sprites may have finished loading since the last visit, so draw them again
      sides.forEach((s) => { s.drawn = ''; });
      cells.forEach((b, k) => ART.portrait(b.firstElementChild, CAST[k].id, { pose: 'idle', facing: k % COLS < COLS / 2 ? 1 : -1, bg: true }));
      paint(); paintWorld();
    },
    input(e) {
      const [prev, next] = spareKeys('world');
      if (e.keys.has(next)) turnWorld(1);
      if (e.keys.has(prev)) turnWorld(-1);
      if (e.keys.has('Tab')) { sound('tick'); setFoe((foe() + 1) % FOES.length); }
      if (e.keys.has('KeyT')) {
        sound('tick'); nextTarget();
      }
      if (e.keys.has('KeyH')) { act('how'); return; }
      if (e.keys.has(spareKeys('keys')[0])) { act('keys'); return; }
      if (e.back && !e.p[0].a && !e.p[1].a) {
        if (locked[1]) lock(1, false); else if (locked[0]) lock(0, false); else act('title');
        return;
      }
      if (cpu()) {
        // one person drives both cursors, one after the other. Arrows and Enter count as player 1 too.
        // (a lone pad belongs to player 2 until the fight starts, so both players' buttons count here)
        const both = {}; for (const k of new Set([...Object.keys(e.p[0]), ...Object.keys(e.p[1])])) both[k] = e.p[0][k] || e.p[1][k];
        const p = merge(both, e.arrows, e.enter);
        if (p.a) lock(locked[1] ? 1 : 0, false);
        else drive(locked[0] ? 1 : 0, p);
      } else {
        // the arrows are on the right of the keyboard, so they belong to the player on the right
        const p = [e.p[0], merge(e.p[1], e.arrows, e.enter)];
        for (let i = 0; i < 2; i++) { if (p[i].a) lock(i, false); else drive(i, p[i]); }
      }
    },
    update(dt) {
      padTurn();
      if (!locked[0] || !locked[1]) return;
      t += dt;
      const n = 3 - Math.floor(t / COUNT_STEP);
      if (n !== shown && n > 0) {
        shown = n;
        readyN.textContent = n;
        sound('tick');
        if (readyN.animate) readyN.animate([{ transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
      }
      if (n <= 0) {
        locked[0] = locked[1] = false;
        store.set('picks', [CAST[cur[0]].id, CAST[cur[1]].id]);
        act('start');
      }
    },
  };
}

function merge(p, arrows, enter) {
  return { ...p, left: p.left || arrows.left, right: p.right || arrows.right, up: p.up || arrows.up, down: p.down || arrows.down, poop: p.poop || enter };
}
