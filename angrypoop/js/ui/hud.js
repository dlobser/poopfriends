// The HUD. update() runs every frame, compares with what it last wrote and touches the DOM only on a change (the same
// habit as poofighter/js/ui/hud.js). Nothing in here takes the pointer except its own buttons: the player drags on the canvas.
import { ANIMALS, FOOD, WARS, THEMES } from '../core/catalog.js';
import { el, num, clamp01, fmt, esc, any, coarse, words, setText, setOn, setHidden, safely, ICON } from './dom.js';
import { setPic, foodName, animalName, picTag } from './art.js';
import { hintFor } from './hints.js';
import { createOverlay } from './overlay.js';

const SLOTS = 3, FACES = 7;
export const RANKS = ['Nervous Dribbler', 'Plopper', 'Flinger', 'Splatterer', 'Stinkslinger', 'Poo Baron', 'Lord of the Bog'];
const ROMAN = ['', 'I', 'II', 'III'];
/** What a card does at the level you would get. */
const CARD = {
  chili: ['Bigger blast and crater.', 'A much bigger blast and crater.', 'The biggest blast there is. Stand back.'],
  coffee: ['More reach: shots fly faster.', 'Even more reach.', 'Shots leave before you let go. Nearly.'],
  sprinkles: ['Two poos every shot.', 'Three poos every shot.', 'Four poos every shot.'],
  nut: ['Hits harder.', 'Hits a lot harder.', 'Hits like a falling piano.'],
  gum: ['Bounces once before it bursts.', 'Bounces twice before it bursts.', 'Bounces three times before it bursts.'],
  marshmallow: ['Bigger and floatier.', 'Bigger still, floatier still.', 'As big and floaty as they come.'],
  magnet: ['Curves toward the other player.', 'Curves harder toward them.', 'Hunts them down.'],
  lemon: ['Digs a deep hole.', 'Digs a deeper hole.', 'Digs halfway to Australia.'],
  prune: ['Leaves a slick they slide on.', 'A longer, slidier slick.', 'The slick to end all slicks.'],
  nugget: ['Double experience, every shot.', 'Triple experience, every shot.', 'Four times the experience, every shot.'],
};
/** What the same food does as a snack in Poo Wars: one level more, for one shot. */
const SNACK = {
  chili: 'A bigger bang, this shot only.', coffee: 'This shot flies further.', sprinkles: 'One more poo this shot.', nut: 'This shot hits harder.', gum: 'This shot bounces once more.',
  marshmallow: 'This shot is bigger and floatier.', magnet: 'This shot curves toward them.', lemon: 'This shot digs deep.', prune: 'This shot leaves a slick.', nugget: 'More experience for this shot.',
};
const YOU_LINES = ['Make it smell.', 'Show it who is boss.', 'Aim for the face.', 'Do your worst.'];

const panel = (i) => `<div class="ap-panel ap-p${i}">
  <div class="ap-panel-top"><i class="ap-pic ap-panel-face"></i><b class="ap-panel-name"></b><b class="ap-score">0</b></div>
  <div class="ap-war" hidden>
    <div class="ap-hp"><u></u><i></i><b></b></div>
    <div class="ap-xp"><i></i></div>
    <div class="ap-rank"></div><div class="ap-perks"></div>
  </div></div>`;

export function createHud(app, act) {
  const node = el(`<div class="ap-hud" hidden>
    ${panel(0)}${panel(1)}
    <div class="ap-queue"><div class="ap-now"><i class="ap-pic"></i><span><b></b><small></small></span></div><div class="ap-next"></div></div>
    <div class="ap-mid"><div class="ap-toilets"></div>
      <div class="ap-wind" hidden><small></small><svg viewBox="0 0 200 40" aria-hidden="true"><g><path d="M22 20h150M150 6l24 14-24 14" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g></svg><b></b></div>
      <div class="ap-combo" hidden></div></div>
    <div class="ap-tools">
      <button type="button" tabindex="-1" class="ap-round" data-act="pause" aria-label="Pause">${ICON.pause}</button>
      <button type="button" tabindex="-1" class="ap-round" data-act="retry" aria-label="Start again">${ICON.retry}</button>
      <button type="button" tabindex="-1" class="ap-round" data-zoom="-1" aria-label="Zoom in">${ICON.plus}</button>
      <button type="button" tabindex="-1" class="ap-round" data-zoom="1" aria-label="Zoom out">${ICON.minus}</button></div>
    <div class="ap-walk" hidden><button type="button" tabindex="-1" class="ap-round is-big" data-walk="KeyA" aria-label="Shuffle left">${ICON.left}</button><span><b>Shuffle</b><u><i></i></u></span><button type="button" tabindex="-1" class="ap-round is-big" data-walk="KeyD" aria-label="Shuffle right">${ICON.right}</button></div>
    <div class="ap-tray">${Array.from({ length: SLOTS }, (_, k) => `<button type="button" tabindex="-1" class="ap-slot" data-slot="${k}"><kbd>${k + 1}</kbd><i class="ap-pic"></i><b></b><small></small></button>`).join('')}</div>
    <div class="ap-toast" hidden><i class="ap-pic"></i><span><b></b><small></small></span></div>
    <div class="ap-hint"><b></b><small></small></div>
    <div class="ap-banner" hidden><b></b><span></span></div>
    <div class="ap-cards" hidden><h2></h2><p>It stays with you for the rest of the match.</p><div></div></div>
  </div>`);
  const q = (s) => node.querySelector(s), qa = (s) => [...node.querySelectorAll(s)];
  const panels = qa('.ap-panel').map((n) => ({ n, face: n.querySelector('.ap-panel-face'), name: n.querySelector('.ap-panel-name'), score: n.querySelector('.ap-score'), war: n.querySelector('.ap-war'),
    hp: n.querySelector('.ap-hp i'), hpGhost: n.querySelector('.ap-hp u'), hpN: n.querySelector('.ap-hp b'), xp: n.querySelector('.ap-xp i'), rank: n.querySelector('.ap-rank'), perks: n.querySelector('.ap-perks'), shown: 0, perkKey: '' }));
  const nowEl = q('.ap-now'), nowPic = q('.ap-now .ap-pic'), nowName = q('.ap-now b'), nowTrick = q('.ap-now small'), nextEl = q('.ap-next'), queueEl = q('.ap-queue');
  const toilets = q('.ap-toilets'), wind = q('.ap-wind'), windArrow = q('.ap-wind g'), windName = q('.ap-wind b'), windTop = q('.ap-wind small'), combo = q('.ap-combo');
  const walk = q('.ap-walk'), walkBar = q('.ap-walk u i'), tray = q('.ap-tray'), slots = qa('.ap-slot').map((n) => ({ n, pic: n.querySelector('.ap-pic'), name: n.querySelector('b'), does: n.querySelector('small') }));
  const toast = q('.ap-toast'), hint = q('.ap-hint'), hintB = q('.ap-hint b'), hintS = q('.ap-hint small'), banner = q('.ap-banner'), cards = q('.ap-cards'), cardRow = q('.ap-cards>div');
  for (let k = 0; k < FACES; k++) nextEl.append(el('<i class="ap-pic" hidden></i>'));
  const faces = [...nextEl.children];
  const over = createOverlay(app);

  let world = null, info = {}, players = [], fired = 0, lastPhase = '', turnSeen = -1, turns = 0, held = [[], []], fedN = 0, queueKey = '', toiletKey = '', cardKey = '', fell = -1, fresh1 = 0, comboN = 0;
  let walkId = null, zoomId = null, covered = null;
  let aimT = 0, bannerT = 0, waiting = [], toastT = 0, idle = 0, walking = '', zooming = 0, frame = 0, pullNow = 0, lastDt = 0;
  const two = () => !!world && world.mode !== 'solo';
  const cpuAt = (i) => !!(players[i] && players[i].cpu > 0);
  const nameOf = (i) => (cpuAt(i) ? 'Computer' : (players[i] && players[i].name) || `Player ${i + 1}`);

  /* ---- a big announcement, one at a time ---- */
  function shout(text, sub = '', cls = '', secs = 2.3) { waiting.push({ text, sub, cls, secs }); }
  function runBanner(dt) {
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) setHidden(banner, true); return; }
    const b = waiting.shift();
    if (!b) return;
    banner.className = 'ap-banner ' + b.cls;
    banner.firstElementChild.textContent = b.text;
    banner.lastElementChild.textContent = b.sub;
    banner.hidden = false; bannerT = b.secs; covered = null;
    banner.style.animation = 'none'; void banner.offsetWidth; banner.style.animation = '';
  }
  function say(pic, title, text) {
    toast.className = `ap-toast ap-p${num(world.state.turn)}`;
    setPic(toast.querySelector('.ap-pic'), pic);
    setText(toast.querySelector('b'), title); setText(toast.querySelector('small'), text);
    toast.hidden = false; toastT = 3.4; covered = null;
    toast.style.animation = 'none'; void toast.offsetWidth; toast.style.animation = '';
  }

  const about = (id) => (world.mode === 'wars' ? SNACK[id] : (FOOD[id] || {}).text) || '';

  /** A supercharge flies from its slot to whoever eats it. */
  function flyFood(id, slot) {
    const f = (world.figures || []).find((x) => num(x.player) === world.state.turn) || (world.figures || [])[0], s = slingAt();
    const p = f ? app.toScreen(f.x, f.y - 110) : s ? app.toScreen(s.x, s.y) : null;
    if (!p || !node.animate) return;
    const n = el('<i class="ap-pic ap-flying"></i>');
    setPic(n, 'food.' + id); node.append(n);
    const s0 = slots[slot].n, k0 = 1600 / (node.offsetWidth || 1600), x0 = (tray.offsetLeft + s0.offsetLeft + s0.offsetWidth / 2) * k0, y0 = (tray.offsetTop + s0.offsetTop + s0.offsetHeight / 2) * k0, half = n.offsetWidth / 2, X = (v) => `${(v / k0 - half).toFixed(1)}px`;
    const at = (x, y, k) => ({ transform: `translate(${X(x)},${X(y)}) scale(${k})` });
    const mid = [(x0 + p[0]) / 2, Math.min(y0, p[1]) - 190];
    const a = n.animate([at(x0, y0, 1), { ...at(mid[0], mid[1], 1.3), offset: 0.5 }, at(p[0], p[1], 0.35)], { duration: 620, easing: 'ease-in-out' });
    a.onfinish = a.oncancel = () => n.remove();
    setTimeout(() => n.remove(), 1500);          // a hidden tab may never finish it
  }
  function slingAt() {
    const f = (world.figures || []).find((x) => num(x.player) === num(world.state.turn));
    if (world.mode === 'wars') return world.sling ? { x: num(world.sling.x), y: num(world.sling.y), face: f ? f.face : 1 } : null;
    const s = world.sling || (world.level && world.level.sling);
    return s ? { x: num(s.x), y: num(s.y), face: 1 } : null;
  }

  /* ---- its own buttons ---- */
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act],[data-slot],[data-card]');
    if (!b || !world) return;
    if (b.dataset.act) act(b.dataset.act);
    else if (b.dataset.slot) safely(() => world.useFood(+b.dataset.slot));
    else choose(+b.dataset.card);
  });
  function choose(i) {
    if (!world || world.state.phase !== 'cards' || cpuAt(num(world.state.turn))) return;      // no waiting time: a click has to begin and end on a card, so the last tap cannot pick one
    safely(() => world.pickCard(i));
  }
  const stopWalk = () => { if (walking && world) safely(() => world.key(walking, false)); walking = ''; walkId = null; };
  const stopZoom = () => { zooming = 0; zoomId = null; };
  node.addEventListener('pointerdown', (e) => {
    if (!world) return;
    const w = e.target.closest('[data-walk]'), z = e.target.closest('[data-zoom]');
    if (w) { stopWalk(); walkId = e.pointerId; walking = w.dataset.walk; safely(() => world.key(walking, true)); }
    if (z) { zoomId = e.pointerId; zooming = +z.dataset.zoom; zoom(zooming * 120); }
  });
  const zoom = (d) => { const c = world && world.cam; if (c) safely(() => world.wheel(d, c.x, c.y)); };
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (e.pointerId === walkId) stopWalk(); if (e.pointerId === zoomId) stopZoom(); });       // only the finger that holds it: another may lift meanwhile
  window.addEventListener('blur', () => { stopWalk(); stopZoom(); });

  function buildCards(st, turn) {
    setText(cards.querySelector('h2'), `${two() && !cpuAt(1 - turn) ? nameOf(turn) + ', ' : ''}${two() && !cpuAt(1 - turn) ? 'level up!' : 'Level up!'} Pick one.`);
    cards.className = `ap-cards ap-p${turn}`;
    cardRow.textContent = '';
    st.cards.forEach((id, i) => {
      const lv = Math.min(3, num(((st.perks || [])[turn] || {})[id]) + 1), f = FOOD[id] || { name: id, wars: '' };
      const n = el(`<button type="button" class="ap-card" data-card="${i}"><i class="ap-pic"></i><b>${esc(f.name)}</b><span>${lv > 1 ? `Level ${ROMAN[lv]}` : 'New!'}</span><p>${esc((CARD[id] || [])[lv - 1] || f.wars)}</p></button>`);
      setPic(n.querySelector('.ap-pic'), 'food.' + id);
      cardRow.append(n);
    });
  }

  function updatePanel(p, i, st, dt) {
    const target = num((st.score || [])[i]);
    if (p.shown !== target) {
      const d = target - p.shown;
      p.shown = Math.abs(d) < 2 || d < 0 ? target : p.shown + Math.max(1, d * (1 - Math.exp(-dt * 7)));
      setText(p.score, fmt(p.shown));
      setOn(p.score, 'is-up', p.shown !== target);
    }
    if (world.mode !== 'wars') return;
    const hp = num((st.hp || [])[i], WARS.hp), f = clamp01(hp / WARS.hp);
    if (p.f !== f) { p.f = f; p.hp.style.transform = p.hpGhost.style.transform = `translateX(${(f - 1) * 100}%)`; setText(p.hpN, String(Math.max(0, Math.ceil(hp)))); setOn(p.n, 'is-low', f <= 0.3); }
    const xp = num((st.xp || [])[i]);
    if (p.x !== xp) {
      p.x = xp;
      let r = 0; while (r < WARS.xp.length && xp >= WARS.xp[r]) r++;
      const a = r ? WARS.xp[r - 1] : 0, b = WARS.xp[r];
      p.xp.style.transform = `translateX(${(b ? clamp01((xp - a) / (b - a)) - 1 : 0) * 100}%)`;
      setText(p.rank, RANKS[Math.min(r, RANKS.length - 1)]);
    }
    const perks = (st.perks || [])[i] || {}, key = Object.keys(perks).map((k) => k + perks[k]).join();
    if (key !== p.perkKey) {
      p.perkKey = key; p.perks.textContent = '';
      for (const id of Object.keys(perks)) { if (!perks[id]) continue; const n = el(`<span title="${esc(foodName(id))}"><i class="ap-pic"></i><b>${ROMAN[Math.min(3, perks[id])]}</b></span>`); setPic(n.firstElementChild, 'food.' + id); p.perks.append(n); }
    }
  }

  function begin(w) {
    world = w;
    over.reset(); fired = 0; lastPhase = ''; turnSeen = -1; turns = 0; held = [[], []]; fedN = 0; queueKey = toiletKey = cardKey = '\0'; comboN = 0; idle = 0; frame = 0; pullNow = 0; fell = -1; fresh1 = 0;
    waiting = []; bannerT = 0; toastT = 0; walking = ''; zooming = 0;
    banner.hidden = toast.hidden = cards.hidden = combo.hidden = true;
    players = info.players || w.players || [];
    node.dataset.mode = w.mode || 'solo';
    for (let i = 0; i < 2; i++) {
      const p = panels[i], pl = players[i] || {};
      p.shown = 0; p.f = p.x = -1; p.perkKey = '\0'; setText(p.score, '0');
      setHidden(p.n, i === 1 && !two()); setHidden(p.war, w.mode !== 'wars'); setHidden(p.score, w.mode === 'wars');
      setText(p.name, two() ? nameOf(i) : 'Score');
      setHidden(p.face, !two()); if (two() && pl.animal) setPic(p.face, 'face.' + pl.animal);
    }
    setHidden(q('[data-act=retry]'), w.mode === 'wars');       // too easy to hit by mistake in a duel; it is in the pause menu
    setHidden(toilets, w.mode === 'wars'); setHidden(wind, w.mode !== 'wars'); setHidden(queueEl, w.mode === 'wars');
    const L = w.level || {}, place = (THEMES[w.theme] || {}).name || '';
    if (w.mode === 'wars') shout('Poo Wars', `${place}. First to win ${Math.ceil(WARS.rounds / 2)} rounds.`, 'is-level', 2.2);
    else if (L.name) shout(L.name, L.hint ? words(L.hint) : place, 'is-level', 2.4);
  }

  function announceTurn(st, turn) {
    if (!two() || turn === turnSeen || !['walk', 'aim', 'pull'].includes(st.phase)) return;
    turnSeen = turn; turns++;
    const cls = `is-turn ap-p${turn}`;
    waiting = []; bannerT = 0;                      // whose go it is matters more than whatever is still up
    if (fresh1) {
      const r = st.rounds || [0, 0], go = cpuAt(turn) ? 'The computer starts.' : cpuAt(1 - turn) ? 'You start.' : `${nameOf(turn)} starts.`, n = fresh1; fresh1 = 0;
      shout(`Round ${n}`, `${num(r[0]) === 1 && num(r[1]) === 1 ? 'Winner takes all.' : 'Fresh dirt.'} ${go}`, cls, 2.3); return;
    }
    if (cpuAt(turn)) shout('The computer\'s go.', 'Look innocent.', cls, 1.7);
    else if (cpuAt(1 - turn)) shout('Your go!', any(YOU_LINES), cls, 1.7);
    else shout(`${nameOf(turn)}: your go.`, turns === 1 ? (coarse() ? 'You start. Grab the screen.' : 'You start. Grab the mouse.') : coarse() ? 'Pass the screen.' : 'Pass the mouse.', cls, 2.3);
  }

  /** What the HUD covers right now, in sheet units, for the floating texts to keep clear of. Asked for only while there are any. */
  const solid = [...panels.map((p) => p.n), queueEl, q('.ap-mid'), q('.ap-tools'), walk, tray, toast, hint, banner];
  function boxes() {
    if (covered) return covered;                     // measuring makes the browser lay out: only after something has moved
    const k = 1600 / (node.offsetWidth || 1600), out = [];
    for (const n of solid) {
      const w = n.offsetWidth * k, h = n.offsetHeight * k; if (!w || !h) continue;
      const x = n.offsetLeft * k - ((n === hint && !(n['_is-beside'] && app.uiBig > 1)) || n === banner ? w / 2 : 0), y = n.offsetTop * k; out.push([x - 6, y - 6, x + w + 6, y + h + 6]);
    }
    return (covered = out);
  }

  const shape = () => (toast.hidden ? 0 : 1) + (banner.hidden ? 0 : 2) + (tray.hidden ? 0 : 4) + (walk.hidden ? 0 : 8) + (hint.hidden ? 0 : 16) + (combo.hidden ? 0 : 32) + (hintB._t || '') + (hintS._t || '') + queueKey + tray.className;
  let shaped = '';

  function update(w, dt) {
    if (w !== world) begin(w);
    dt = lastDt = app.paused ? 0 : Math.max(0, num(dt));       // game time as main counts it, however many steps that was: banners and toasts must not outstay it
    const st = w.state || {}, turn = st.turn === 1 ? 1 : 0, ph = st.phase, human = !cpuAt(turn);
    frame++;
    if (ph !== lastPhase) {
      if (ph === 'flight') { fired++; if (world.mode === 'wars') toastT = Math.min(toastT, 0.01); }       // the camera is about to bring people under it
      if (ph !== 'aim') stopWalk();
      if (ph === 'aim') aimT = 0;
      if (ph === 'pull' || ph === 'flight') { waiting = []; bannerT = Math.min(bannerT, 0.05); }        // nor anything in front of a pull
      lastPhase = ph; idle = 0;
    }
    idle += dt;
    announceTurn(st, turn);
    if (ph === 'aim') { aimT += dt; if (aimT >= 0.3) { waiting = []; bannerT = Math.min(bannerT, 0.001); } }        // no banner in front of somebody aiming
    runBanner(dt);
    if (toastT > 0 && (toastT -= dt) <= 0) setHidden(toast, true);
    if (zooming && frame % 5 === 0) zoom(zooming * 60);

    for (let i = 0; i < 2; i++) { if (i && !two()) break; updatePanel(panels[i], i, st, dt); setOn(panels[i].n, 'is-turn', two() && i === turn); setOn(panels[i].n, 'is-off', two() && i !== turn); }

    // who is shooting, who comes next (Poo Wars has no queue)
    if (w.mode !== 'wars') {
      const line = (st.queue && st.queue[turn]) || [], key = turn + (st.shooter || '-') + line.join();
      if (key !== queueKey) {
        queueKey = key;
        queueEl.className = `ap-queue ap-p${turn}`;
        setHidden(nowEl, !st.shooter);
        if (st.shooter) { const a = ANIMALS[st.shooter] || {}; setPic(nowPic, 'face.' + st.shooter); setText(nowName, animalName(st.shooter)); setText(nowTrick, a.trickName || ''); }
        faces.forEach((f, k) => { setHidden(f, k >= line.length); if (k < line.length) setPic(f, 'face.' + line[k]); });
        setOn(nextEl, 'is-empty', !line.length);
      }
      const t = st.toilets || {}, total = num(t.total), used = num(t.used), tk = total + '/' + used;
      if (tk !== toiletKey) {
        toiletKey = tk; toilets.textContent = '';
        if (total > 6) toilets.append(el(`<span>${picTag('toilet')}</span>`), el(`<b>${total - used} left</b>`));
        else for (let k = 0; k < total; k++) toilets.append(el(`<span class="${k < used ? 'is-used' : ''}">${picTag('toilet')}</span>`));
        for (const n of toilets.querySelectorAll('.ap-pic')) setPic(n, 'toilet');
      }
      const c = num(st.combo);
      if (c !== comboN) {
        setHidden(combo, c < 2);
        if (c >= 2) { setText(combo, `Combo x${c}`); if (c > comboN && combo.animate) combo.animate([{ transform: 'scale(1.5) rotate(-5deg)' }, { transform: 'scale(.94)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); }
        comboN = c;
      }
    } else {
      const v = num(st.wind) / WARS.windMax, a = Math.min(1, Math.abs(v)), key = Math.round(v * 40);
      if (wind._k !== key) {
        wind._k = key;
        windArrow.setAttribute('transform', a < 0.04 ? 'translate(100 20) scale(.001)' : `translate(100 20) scale(${(v < 0 ? -1 : 1) * (0.35 + a * 0.6)} ${0.55 + a * 0.45}) translate(-97 -20)`);
        setText(windName, a < 0.04 ? 'No wind' : `${a < 0.35 ? 'Breezy' : a < 0.7 ? 'Gusty' : 'Howling'} ${Math.max(1, Math.round(a * 10))}`);
      }
      const r = st.rounds || [0, 0];
      setText(windTop, `Round ${num(st.round, 1) || 1}   ${num(r[0])} : ${num(r[1])}`);
      const can = human && ph === 'aim' && num(st.walkLeft) > 1;
      setHidden(walk, !can); setOn(walk, 'is-right', turn === 1); setOn(hint, 'is-beside', can); setOn(hint, 'is-left', can && turn === 1); if (!can) stopWalk();
      if (can) { const s = Math.round(clamp01(num(st.walkLeft) / WARS.walk) * 60); if (walk._s !== s) { walk._s = s; walkBar.style.transform = `translateX(${(s / 60 - 1) * 100}%)`; } }
    }

    // supercharges: got one, ate one (whichever way it was fed)
    const fed = st.fed || [];
    for (let i = 0; i < 2; i++) {
      const h = (st.held && st.held[i]) || [];
      if (h.join() === held[i].join()) continue;
      const fresh = h.length > held[i].length ? h[h.length - 1] : null;
      if (fresh && frame > 2 && !cpuAt(i)) say('food.' + fresh, `Got: ${foodName(fresh)}`, about(fresh));
      if (i === turn && fed.length > fedN) { const id = fed[fed.length - 1], at = held[i].indexOf(id); flyFood(id, at < 0 ? 0 : at); if (human) say('food.' + id, `Gulp! ${foodName(id)}`, about(id)); }
      held[i] = h.slice();
    }
    fedN = fed.length;
    const mine = (st.held && st.held[turn]) || [], canFeed = human && ph === 'aim' && fed.length < 2;
    setHidden(tray, !human || !mine.length || (w.mode === 'wars' && ph !== 'aim' && ph !== 'walk'));       // in a duel the camera brings people under it once the poo flies
    if (tray._turn !== turn) { tray._turn = turn; tray.className = `ap-tray ap-p${turn}`; tray._o = undefined; tray['_is-open'] = undefined; }
    setOn(tray, 'is-open', canFeed && mine.length > 0);
    slots.forEach((s, k) => {
      const id = mine[k] || '';
      if (s.id !== id) { s.id = id; setPic(s.pic, id ? 'food.' + id : ''); setText(s.name, id ? foodName(id) : ''); setText(s.does, id ? (FOOD[id] || {}).does || '' : ''); setOn(s.n, 'is-full', !!id); }
      const off = !id || !canFeed; if (s.off !== off) { s.off = off; s.n.disabled = off; }
    });

    // the cards
    const showCards = ph === 'cards' && human && Array.isArray(st.cards) && st.cards.length > 0;
    if (showCards) { const key = turn + st.cards.join(); if (key !== cardKey) { cardKey = key; buildCards(st, turn); } } else cardKey = '';
    setHidden(cards, !showCards); setOn(node, 'is-cards', showCards);

    // what to do now
    const f = (w.figures || []).find((x) => num(x.player) === turn) || (w.figures || [])[0];
    pullNow = ph === 'pull' && f ? num(f.pull) : 0;
    const h = hintFor(w, { players, touch: coarse(), first: info.index === 0 && w.mode === 'solo', fired, pull: pullNow });
    setText(hintB, h.text); setText(hintS, h.sub); setHidden(hintS, !h.sub);
    setOn(hint, 'is-act', h.kind === 'act'); setOn(hint, 'is-now', h.kind === 'now'); setHidden(hint, !h.text || showCards);
    const sh = shape(); if (sh !== shaped) { shaped = sh; covered = null; }
  }

  return {
    node, update,
    /** data from main: { mode, index, level, players, ... } */
    setPlay(d) { info = d || {}; players = info.players || players; },
    handle(events) {
      over.handle(events, world);
      for (const e of events) {
        if (e.type === 'roundover' && world) { const w = e.winner; waiting = []; bannerT = 0; shout(w === 0 || w === 1 ? (cpuAt(1) && w === 0 ? 'You win the round!' : cpuAt(w) ? 'The computer wins the round.' : `Round to ${nameOf(w)}!`) : 'Nobody wins that one.', w === 0 || w === 1 ? (fell === 1 - w ? 'Straight down the drain.' : any(['Fetch a mop.', 'A stinker of a round.', 'Somebody get a hose.'])) : 'You are both disgusting.', `is-turn ${w === 0 || w === 1 ? 'ap-p' + w : ''}`, 2.6); turnSeen = -1; fell = -1; }
        else if (e.type === 'fall') fell = num(e.player);
        else if (e.type === 'newround') fresh1 = num(e.round, 1);
        else if (e.type === 'levelup' && world && cpuAt(num(e.player))) shout('The computer levelled up.', 'It looks smug.', `is-turn ap-p${num(e.player)}`, 1.5);
      }
    },
    overlay(g, w) {
      const st = w.state || {}, human = !cpuAt(st.turn === 1 ? 1 : 0), aiming = human && st.phase === 'aim' && bannerT <= 0;
      const teach = info.index === 0 && w.mode === 'solo' && fired === 0;
      over.draw(g, w, { dt: lastDt, two: two(), trick: human && st.phase === 'flight' && !!(st.trick && st.trick.ready), hand: aiming && (teach || idle > 9), sling: world ? slingAt() : null, boxes });
    },
    choose,
    get cards() { return !cards.hidden; },
    letGo() { stopWalk(); stopZoom(); },
    moved() { covered = null; },
    refresh() { world = null; for (const n of node.querySelectorAll('.ap-pic')) n._pic = undefined; for (const s of slots) s.id = undefined; },
  };
}
