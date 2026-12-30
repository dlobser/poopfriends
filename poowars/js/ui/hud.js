// The HUD. update() runs with every picture, compares with what it last wrote and touches the DOM only on a change. Nothing in here takes the
// pointer except its own buttons: the player drags on the canvas.
import { FOOD, WARS } from '../core/catalog.js';
import { el, clamp01, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, foodName } from './art.js';
import { hintFor } from './hints.js';
import { createOverlay } from './overlay.js';

const side = (i) => `<div class="sw-side is-p${i}"><i class="sw-pic sw-face"></i><div class="sw-stats"><div class="sw-top"><b class="sw-name"></b><span class="sw-pips"></span></div><div class="sw-hp"><u></u><i></i><b></b></div><div class="sw-perks"></div></div></div>`;
const LEVELS = ['New', 'Level 2', 'Level 3: the last'];

export function createHud(app, act) {
  const node = el(`<div class="sw-hud" hidden><i class="sw-frame"></i>${side(0)}${side(1)}
    <div class="sw-mid"><b class="sw-whose"></b><span class="sw-clock"></span><div class="sw-wind"><small>wind</small><svg viewBox="0 0 120 40" aria-hidden="true"><path d="M8 20h92M76 5l28 15-28 15" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg><b></b></div></div>
    <div class="sw-tools"><button type="button" tabindex="-1" class="pf-btn icon" data-act="pause" aria-label="Pause">${ICON.pause}</button><button type="button" tabindex="-1" class="pf-btn icon sky" data-look aria-label="See the whole place">${ICON.look}</button></div>
    <button type="button" tabindex="-1" class="pf-btn icon sw-walk" data-walk="KeyA" aria-label="Shuffle left">${ICON.left}</button><button type="button" tabindex="-1" class="pf-btn icon sw-walk is-right" data-walk="KeyD" aria-label="Shuffle right">${ICON.right}</button>
    <div class="sw-low"><p class="sw-hint"></p><div class="sw-tray">${[0, 1, 2].map((k) => `<button type="button" tabindex="-1" class="pf-btn" data-slot="${k}"><i class="sw-pic"></i><span></span></button>`).join('')}</div></div>
    <div class="sw-splash" hidden><b></b><span></span></div>
    <div class="sw-round pf-slab" hidden><b class="pf-plate big"></b><p></p><small></small></div>
    <div class="sw-pick" hidden><h2 class="pf-plate big"></h2><p>Keep one for the whole match.</p><div>${[0, 1, 2].map((k) => `<button type="button" class="pf-item" data-card="${k}"><i class="sw-pic"></i><span><b></b><small></small><em></em></span></button>`).join('')}</div></div></div>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], sides = all('.sw-side'), slots = all('[data-slot]'), cards = all('[data-card]'), walks = all('[data-walk]');
  const frame = q('.sw-frame'), whose = q('.sw-whose'), clock = q('.sw-clock'), wind = q('.sw-wind'), hint = q('.sw-hint'), splash = q('.sw-splash'), round = q('.sw-round'), pick = q('.sw-pick'), mid = q('.sw-mid');
  const overlay = createOverlay(app); let play = null, boxes = null, dtSum = 0, walkId = null, shots = 0, cardKey = '';
  const world = () => app.world, person = (i) => !(play.players[i].cpu > 0);

  node.addEventListener('mousedown', (e) => e.preventDefault());
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'), w = world(); if (!b || !w) return; const D = b.dataset;
    if (D.act) act(D.act); else if ('look' in D) { w.look(); app.touch(); } else if (D.slot) { w.useFood(+D.slot); app.touch(); } else if (D.card) choose(+D.card);
  });
  // the shuffle buttons are held
  const letGo = () => { if (walkId === null) return; walkId = null; const w = world(); if (w) { w.key('KeyA', false); w.key('KeyD', false); } };
  for (const b of walks) { b.addEventListener('pointerdown', (e) => { const w = world(); if (!w || walkId !== null) return; walkId = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } w.key(b.dataset.walk, true); app.touch(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, letGo); }
  function choose(k) { const w = world(); if (!w || w.state.phase !== 'cards' || !person(w.state.turn) || w.phaseT < 0.35) return false; const ok = w.pickCard(k); if (ok) { app.touch(); app.kick(); } return ok; }

  const pips = (n, of) => Array.from({ length: Math.max(of, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  function html(n, s) { if (n._h2 !== s) { n._h2 = s; n.innerHTML = s; return true; } return false; }

  return {
    node, choose, letGo,
    get picking() { return !pick.hidden && !node.hidden ? pick : null; },
    setPlay(p) { if (!p) return; const fresh = p !== play; play = p; if (fresh) { overlay.reset(); shots = app.save.seen.shots | 0; cardKey = ''; } p.players.forEach((d, i) => { setPic(sides[i].querySelector('.sw-face'), 'face.' + d.animal); setText(sides[i].querySelector('.sw-name'), d.name); }); },
    moved() { boxes = null; },
    handle(events, w) {
      overlay.handle(events, w);
      for (const e of events) if (e.type === 'fire' && person(w.state.turn) && shots < 12) { app.save.seen.shots = ++shots; if (shots === 6 || shots === 12) app.saveNow(); }
    },
    update(w, dt) {
      if (!play) return; const st = w.state, t = st.turn, ph = st.phase, me = play.players[t], cpu = !person(t), over = ph === 'over', how = app.how();
      const acting = ph === 'aim' || ph === 'pull' || ph === 'walk' || ph === 'cards', live = !over && !(st.between > 0) && ph !== 'intro';
      setOn(node, 'is-t0', live && t === 0); setOn(node, 'is-t1', live && t === 1); setOn(frame, 'on', live);
      sides.forEach((s, i) => {
        setOn(s, 'is-turn', live && i === t); const hp = Math.max(0, Math.round(st.hp[i])), f = clamp01(hp / WARS.hp), bar = s.querySelector('.sw-hp');
        if (bar._v !== hp) { bar._v = hp; bar.children[1].style.transform = bar.children[0].style.transform = `translateX(${(f - 1) * 100}%)`; setText(bar.children[2], String(hp)); setOn(bar, 'is-low', f <= 0.3); }
        html(s.querySelector('.sw-pips'), st.wins > 1 ? pips(st.rounds[i], st.wins) : '');
        const P = st.perks[i], key = Object.keys(P).filter((k) => P[k] > 0).map((k) => k + P[k]).join(), box = s.querySelector('.sw-perks');
        if (box._k !== key) { box._k = key; box.textContent = ''; for (const k in P) if (P[k] > 0) { const n = el(`<span><i class="sw-pic"></i>${P[k] > 1 ? `<b>${P[k]}</b>` : ''}</span>`); setPic(n.firstElementChild, 'food.' + k); box.append(n); } }
      });
      setText(whose, !live ? (ph === 'intro' ? play.level.name : '') : cpu ? "Computer's turn" : me.name === 'You' ? 'Your turn' : `${me.name}'s turn`); setHidden(mid, !live && ph !== 'intro');
      const c = st.clock > 0 && (ph === 'aim' || ph === 'pull') ? Math.ceil(st.clock) : -1; setHidden(clock, c < 0); if (c >= 0) { setText(clock, String(c)); setOn(clock, 'is-hot', c <= 5); }
      const n = Math.round(Math.abs(st.wind) / WARS.windMax * 10); setHidden(wind, !live); setText(wind.lastElementChild, n ? String(n) : 'none'); setOn(wind, 'is-left', st.wind < 0); setOn(wind, 'is-calm', !n);
      const hands = live && !cpu && ph === 'aim' && how === 'touch' && !st.look && st.walkLeft > 1; for (const b of walks) setHidden(b, !hands); if (!hands && walkId !== null) letGo();
      const held = live && !cpu && (ph === 'aim' || ph === 'pull') ? st.held[t] || [] : []; slots.forEach((b, k) => { setHidden(b, !held[k]); if (held[k]) { setPic(b.firstElementChild, 'food.' + held[k]); setText(b.lastElementChild, how === 'mouse' ? `${k + 1}: eat` : how === 'pad' ? `${['X', 'Y', 'RB'][k]}: eat` : 'Eat'); } });
      const [line, loud] = hintFor(w, { how, cpu, shots, foe: play.players[1 - t].name === 'Computer' ? 'the computer' : play.players[1 - t].name === 'You' ? 'you' : play.players[1 - t].name }); setText(hint, line); setHidden(hint, !line || ph === 'cards'); setOn(hint, 'is-loud', loud);
      const shout = live && (ph === 'walk' || (ph === 'aim' && w.phaseT < 0.35)); setHidden(splash, !shout); if (shout) { setText(splash.firstElementChild, me.name === 'You' ? 'You' : me.name); setText(splash.lastElementChild, cpu ? 'has a go' : me.name === 'You' ? 'have a go' : 'your turn'); }
      const rest = st.between > 0; setHidden(round, !rest); if (rest) {
        const L = st.lastWin, name = L < 0 ? 'Nobody' : play.players[L].name, more = Math.max(...st.rounds) < st.wins; setText(round.children[0], `${name} ${name === 'You' ? 'win' : 'wins'}${st.wins > 1 ? ` round ${st.round}` : ''}`);
        setText(round.children[1], st.wins > 1 ? `${st.rounds[0]} : ${st.rounds[1]}` : 'That was that.'); setText(round.children[2], more ? (L < 0 ? 'Both down at once. That one is played again.' : `${play.players[1 - L].name === 'You' ? 'You begin' : `${play.players[1 - L].name} begins`} the next one. Cards are kept.`) : '');
        if (!st.useCards) setText(round.children[2], '');
      }
      const picking = ph === 'cards' && st.cards && !cpu; setHidden(pick, !picking); if (picking) {
        const key = `${st.shot}/${t}/${st.cards}/${Object.values(st.perks[t])}`; if (key !== cardKey) { cardKey = key; setText(pick.firstElementChild, `${me.name === 'You' ? 'You earned' : `${me.name} earned`} a card`); cards.forEach((b, k) => { const id = st.cards[k]; setHidden(b, !id); if (!id) return; setPic(b.querySelector('.sw-pic'), 'food.' + id); setText(b.querySelector('b'), foodName(id)); setText(b.querySelector('small'), FOOD[id].card); const lv = st.perks[t][id] || 0; setText(b.querySelector('em'), LEVELS[lv]); }); }
      }
      dtSum = dt;
    },
    overlay(g, w) {
      const st = w.state, t = st.turn, cpu = play && !person(t);
      if (!boxes) { boxes = []; const v = app.view; for (const n of all('.sw-side, .sw-mid, .sw-tools, .sw-hint')) { const r = n.getBoundingClientRect(); if (r.width) boxes.push([(r.left - v.left) / v.scale, (r.top - v.top) / v.scale, (r.right - v.left) / v.scale, (r.bottom - v.top) / v.scale]); } }
      overlay.draw(g, w, { dt: dtSum, sling: w.sling, two: true, boxes: () => boxes, hand: !cpu && shots < 2 && st.phase === 'aim' && w.phaseT > 0.6 && !w.pull && !st.look && app.how() !== 'pad', trick: !cpu && st.trick.ready && st.phase === 'flight', names: play ? play.players.map((p) => p.name) : [], big: app.view.upright });
    },
  };
}
