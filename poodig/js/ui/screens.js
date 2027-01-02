// Every screen that is not the game: loading, title, choosing a friend, pause, the end, how to play, settings. Each is { node, enter(data), repaint(), primary, back }: primary is what Enter, Start and A on a
// fresh screen do, back what Escape and B do (js/ui/index.js: act). Nothing in here moves by itself (HEAT).
import { el, btn, num, clamp01, ICON, setText, setHidden, setOn } from './dom.js';
import { WORDS as W, FEEL, FLAVOURS, ANIMAL_IDS } from '../core/catalog.js';
import { howTo, says } from './hud.js';
import { setFace, friendName, PICS, ROSETTE, beast, nugget, sweetPic, slice } from './art.js';
import { createLogo } from './logo.js';
const n1 = (v) => num(v).toLocaleString('en');
export function createLoading() {
  const node = el(`<section class="pc-screen pc-loading pf-table"><div><h1 class="pf-title yel">${W.title}</h1><div class="pc-load"><u><i></i></u></div><p class="pc-note"></p></div></section>`), bar = node.querySelector('u i'), note = node.querySelector('.pc-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky pc-full" data-act="full" aria-label="${W.full}" hidden>${ICON.full}</button>`;
export function createTitle(app) {
  const face = (k) => `<button type="button" class="pd-who is-p${k}" data-act="friend${k}" aria-label="${W.player} ${k + 1}: ${W.change}"><i class="pc-face is-p${k}"></i><b></b><small>${W.change}</small></button>`;
  const node = el(`<section class="pc-screen pc-title"><div class="pc-title-name"></div><div class="pc-title-low">${face(0)}<div class="pc-title-go">${btn('one', `${W.play}<small></small>`, 'pink lg pc-play')}${btn('two', `${W.two}<small>${W.twoSay}</small>`, 'yel')}<div class="pc-more">${btn('how', W.how)}${btn('settings', W.settings)}</div><p class="pd-turn">${W.turn}</p></div>${face(1)}</div>${FULL}</section>`), q = (s) => node.querySelector(s);
  q('.pc-title-name').append(createLogo()); if (window.pfClay) node.prepend(window.pfClay.home());
  const paint = () => { const up = !!(app.view && app.view.upright), S = app.save; setHidden(q('[data-act=two]'), up); setHidden(q('.pd-turn'), !up); setHidden(q('.pd-who.is-p1'), up); const small = q('.pc-play small'); setHidden(small, !S.best); setText(small, S.best ? `${W.best.toLowerCase()} ${n1(S.best)}, ${W.cake.toLowerCase()} ${Math.max(1, S.bestCake)}` : ''); };
  const faces = () => app.save.last.friends.forEach((f, k) => { const n = q(`.pd-who.is-p${k}`); setFace(app, n.querySelector('.pc-face'), f, 320); setText(n.querySelector('b'), friendName(f)); });
  return { node, primary: 'one', enter() { paint(); faces(); }, repaint: paint };
}
/** one press: that friend, and back to the title. Whoever the other player has swaps with him. */
export function createFriends(app, back) {
  let k = 0; const node = el(`<section class="pc-screen pd-friends"><h1 class="pf-plate big"></h1><div class="pd-grid">${ANIMAL_IDS.map((id) => `<button type="button" class="pd-pick" data-friend="${id}"><i class="pc-face"></i><b>${friendName(id)}</b><em></em></button>`).join('')}</div><div class="pf-row">${btn('title', W.back)}</div></section>`), all = [...node.querySelectorAll('.pd-pick')];
  const paint = () => { const F = app.save.last.friends, two = !(app.view && app.view.upright); setText(node.querySelector('h1'), two ? `${W.player} ${k + 1}: ${W.who.toLowerCase()}` : W.who); for (const n of all) { const p = F.indexOf(n.dataset.friend), on = p >= 0 && (two || !p); setOn(n, 'is-p0', on && !p); setOn(n, 'is-p1', on && p === 1); setOn(n, 'is-mine', p === k); n.setAttribute('aria-pressed', p === k); setText(n.querySelector('em'), on && two ? `${W.player} ${p + 1}` : ''); } };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-friend]'); if (!b) return; const F = app.save.last.friends, id = b.dataset.friend, o = F.indexOf(id); if (o >= 0 && o !== k) F[o] = F[k]; F[k] = id; app.saveNow(); back(); });
  return { node, back: 'title', home: () => node.querySelector('.is-mine'), enter(d) { if (d && d.k != null) k = d.k; for (const n of all) setFace(app, n.querySelector('.pc-face'), n.dataset.friend, 320); paint(); }, repaint: paint };
}
const vol = (app, k) => num(app.save.vol[k], 0.7), row = (k, name) => `<div class="pc-set is-vol"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
function sliders(app, node) {
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(app, r.dataset.range) * 10); r.value = v; r.closest('.pc-set').querySelector('output').textContent = v || W.off; } }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); }, taste = (k) => { if (k === 'fx' && app.audio.play) app.audio.play('plop', { most: 1 }); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) { set(k, e.target.value / 10); taste(k); } }); node.addEventListener('change', (e) => e.target.blur()); node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'); if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(app, k) * 10 + +d) / 10); taste(k); } }); return paint;
}
const hands = (app) => { const P = (app.game && app.game.people) || [0]; return P.map((k, n) => `<div class="is-p${k}">${P.length > 1 ? `<b>${W.player} ${k + 1}</b>` : ''}${says(howTo(app, n, P.length))}</div>`).join(''); };
export function createPause(app) {
  const node = el(`<section class="pc-screen pc-pause"><div class="pc-box pf-slab"><h1 class="pf-plate big yel">${W.paused}</h1><div class="pc-two"><div class="pf-col">${btn('resume', W.resume, 'pink lg')}${btn('again', W.restart)}${btn('settings', W.settings)}${btn('how', W.how)}${btn('title', W.quit)}</div><div class="pc-side">${row('music', W.music)}${row('fx', W.fx)}<div class="pd-ways"></div></div></div></div>${FULL}</section>`), levels = sliders(app, node);
  const paint = () => { levels(); node.querySelector('.pd-ways').innerHTML = hands(app); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
export function createResult(app) {
  const node = el(`<section class="pc-screen pc-result"><div class="pc-result-in"><h1 class="pf-plate big"></h1><div class="pd-end pf-slab"></div><div class="pf-row pc-foot">${btn('again', W.again, 'pink lg')}${btn('carry', W.carry, 'yel')}${btn('title', W.quit)}</div></div></section>`), head = node.querySelector('h1'), body = node.querySelector('.pd-end');
  const tile = (pic, n, say) => `<div class="pd-tile"><i>${pic}</i><strong>${n}</strong><small>${say}</small></div>`;
  return {
    node, primary: 'again', back: 'title', enter(r) {
      r = r || app.result; if (!r) return; const on = node.querySelector('[data-act=carry]'); setHidden(on, r.n < 3); setText(on, `${W.carry} ${r.n}`); const two = r.players > 1, f = FLAVOURS[(app.world && app.world.cake ? app.world.cake.flavour : r.n - 1) % FLAVOURS.length], S = r.stats; setText(head, r.newBest ? W.newBest : W.over); setOn(head, 'pink', r.newBest); setOn(node, 'is-best', r.newBest); setOn(node, 'is-two', two);
      const was = r.newBest ? '' : r.best ? `${W.best} ${n1(r.best)}` : '';
      body.innerHTML = two ? `<div class="pd-pair">${S.map((s, k) => `<div class="pd-one is-p${k}"><i class="pc-face is-p${k}"></i><div><h2>${friendName(r.friends[k])}</h2><b class="pd-big">${n1(r.scores[k])}</b></div><p>${beast('mite', 4)} ${s.set} ${W.set} &nbsp; ${sweetPic()} ${s.flat} ${W.flat}</p></div>`).join('')}</div><p class="pd-say">${W.together} ${r.n}. ${r.winner < 0 ? W.even : `${friendName(r.friends[r.winner])} ${W.most}.`} ${was}</p>`
        : `<div class="pd-solo"><i class="pc-face is-p0"></i><div><b class="pd-big">${n1(r.scores[0])}</b><p class="pd-say">${was}</p></div>${r.newBest ? `<i class="pd-ros">${ROSETTE}</i>` : ''}</div><div class="pd-tiles">${tile(slice(f), `${W.cake} ${r.n}`, W.reached)}${tile(beast('mite', 4), S[0].set, W.set)}${tile(sweetPic(), S[0].flat, W.flat)}${tile(nugget(), S[0].nuggets, W.nuggets)}</div>`;
      [...body.querySelectorAll('.pc-face')].forEach((n, k) => setFace(app, n, r.friends[k], 320));
    },
  };
}
/** four pictures in a row, each with one line. first: on the way into the very first game */
export function createHow(app) {
  const node = el(`<section class="pc-screen pc-how"><h1 class="pf-plate big yel">${W.how}</h1><div class="pd-cards pf-slab">${W.tips.map(([t, s], i) => `<article><i class="pd-pic">${PICS[i]}</i><div><h3>${t}</h3><p>${s}</p></div></article>`).join('')}</div><div class="pd-ways"></div><p class="pd-stuck">${W.more}</p><p class="pd-stuck">${W.stuck}</p><div class="pf-row pc-foot">${btn('back', W.gotIt, 'pink lg')}</div></section>`), go = node.querySelector('.pc-foot button');
  const paint = () => { node.querySelector('.pd-ways').innerHTML = hands(app); };
  return { node, primary: 'back', back: 'back', enter(d) { const first = !!(d && d.first); this.primary = go.dataset.act = first ? 'go' : 'back'; setText(go, first ? W.letsEat : W.gotIt); app.save.seen.how = 1; app.saveNow(); paint(); }, repaint: paint };
}
export function createSettings(app) {
  const seg = (name, list) => `<div class="pc-set"><b class="pf-label">${name}</b><div class="pc-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div></div>`, S = app.save;
  const node = el(`<section class="pc-screen pc-settings"><div class="pc-panel pf-slab"><h1 class="pf-plate big yel">${W.settings}</h1><div class="pc-sets">${row('music', W.music)}${row('fx', W.fx)}${seg(W.shake, [0, 0.5, 1].map((v, i) => `<button type="button" class="pf-btn" data-shake="${v}">${W.shakes[i]}</button>`))}${seg(W.picture, W.pictures.map((a, i) => `<button type="button" class="pf-btn" data-q="${i}">${a}</button>`))}</div><div class="pf-row pc-foot">${btn('back', W.done, 'pink')}</div></div></section>`), levels = sliders(app, node);
  const paint = () => { levels(); for (const b of node.querySelectorAll('.pc-seg .pf-btn')) { const on = b.dataset.q ? +b.dataset.q === S.quality : +b.dataset.shake === S.shake; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  node.addEventListener('click', (e) => { const b = e.target.closest('.pc-seg .pf-btn'); if (!b) return; if (b.dataset.q) app.setQuality(+b.dataset.q); else { S.shake = FEEL.shake = +b.dataset.shake; app.saveNow(); } paint(); }); return { node, primary: 'back', back: 'back', enter: paint };
}
