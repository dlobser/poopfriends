// What stands beside the cake while it is eaten: for each player a card (who, score, lives, the gut), and which cake it is with everybody who lives in it. Lying down it is all in the
// margins; upright the scores are in the strip on top and the gut under the cake, above the thumbs. Nothing here ever lies over the cake but the two big words between cakes.
// The gut is a tube with 30 places and a way out at its low end: what comes out next is there, in the colour it was eaten as. It is drawn again only when it has changed (HEAT).
import { LAY, VIEW, KEYS, PAD_CAP, PAD_PUSH, PAD_USE, GUT, MARKS, FLAVOURS, WORDS as W, colorOf } from '../core/catalog.js';
import { el, rgb, setText, setOn, setHidden, ICON, cap } from './dom.js';
import { setFace, HEART, beast, slice } from './art.js';

/** what person n (of count) plays with: { what, move: [caps or words], poop: cap } */
export function howTo(app, n, count) {
  const d = app.input ? app.input.of(n, count) : { kind: 'keys', sets: [0, 1] }, G = W.ways; if (d.kind === 'pad') return { what: `${G.pad} ${d.pad + 1}`, move: G.stick, poop: cap(PAD_CAP), push: cap(PAD_PUSH), use: cap(PAD_USE) }; if (d.kind === 'touch') return { what: G.thumbs, touch: true }; if (d.kind === 'none') return { what: G.none, move: '', poop: '' };
  const c = (s) => (s ? cap(G.arrows) : `<i class="pd-wasd">${['W', 'A', 'S', 'D'].map(cap).join('')}</i>`); return { what: G.keys, move: d.sets.length > 1 ? `${c(0)} or ${c(1)}` : c(d.sets[0]), poop: cap(KEYS[d.sets[0]].cap), push: cap(KEYS[d.sets[0]].pushCap), use: cap(KEYS[d.sets[0]].useCap) };
}
export const says = (h) => (h.touch ? `<span>${W.ways.thumb}</span><span>${W.ways.other}</span>` : h.move ? `<span><i>${h.move}</i> ${W.ways.move}</span><span><i>${h.poop}</i> ${W.ways.poop}</span><span class="pd-duo"><i>${h.push}</i> ${W.ways.push}</span><span class="pd-duo"><i>${h.use}</i> ${W.ways.use}</span>` : `<span>${h.what}</span>`);

/** the places of the gut in a box w x h: 0 is at the way out. tall: rows that go to and fro, the way out at the bottom; else one row, the way out on the right */
function coil(w, h, tall) {
  const P = [], n = GUT.holds; if (!tall) { const s = (w - h) / n; for (let i = 0; i < n; i++) P.push([w - h * .72 - s * (i + .5), h / 2 + Math.sin(i * .62) * h * .06]); return { P, r: Math.max(s * .62, h * .28), tube: h * .8, out: [w - h * .42, h / 2, 0] }; }
  const cols = 5, rows = n / cols, s = w / (cols + .55), v = (h - s * .7) / rows; for (let i = 0; i < n; i++) { const q = i / cols | 0, k = i % cols; P.push([s * .78 + (q & 1 ? cols - 1 - k : k) * s, h - s * .7 - (q + .5) * v]); } return { P, r: Math.min(s, v) * .5, tube: Math.min(s * 1.02, v * .92), out: [P[0][0], h - s * .42, 1] };
}
function paintGut(c, gut, w, h, tall, px) {
  const W2 = Math.max(2, Math.round(w * px)), H2 = Math.max(2, Math.round(h * px)), g = c.getContext('2d'), { P, r, tube, out } = coil(w, h, tall), n = gut.length; if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2; } g.setTransform(W2 / w, 0, 0, H2 / h, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round';
  const line = (dx, dy) => { g.beginPath(); g.moveTo(out[0] + dx, out[1] + dy); for (const [x, y] of P) g.lineTo(x + dx, y + dy); }, stroke = (col, wide, dx = 0, dy = 0) => { line(dx, dy); g.strokeStyle = col; g.lineWidth = wide; g.stroke(); };
  stroke('rgba(20,6,18,.45)', tube, 1, 3); stroke(n ? '#c9587e' : '#8d6478', tube); stroke(n ? '#f39ab2' : '#b98a9c', tube * .9, -tube * .03, -tube * .05); stroke(n ? '#4a1a34' : '#3a2434', tube * .66); stroke('rgba(255,235,240,.10)', tube * .3, 0, -tube * .1);
  for (let i = n - 1; i >= 0; i--) { const [x, y] = P[i], k = r * (.96 + .1 * Math.sin(i * 2.4)), q = colorOf(gut[i]), a = g.createRadialGradient(x - k * .35, y - k * .4, k * .1, x, y, k * 1.05); a.addColorStop(0, rgb(q.map((v) => v + (255 - v) * .45))); a.addColorStop(.45, rgb(q)); a.addColorStop(1, rgb(q, .58)); g.fillStyle = a; g.beginPath(); g.ellipse(x, y, k, k * .94, i, 0, 7); g.fill(); }
  // the way out: a small behind
  const b = tube * .42; for (const s of [-1, 1]) { const x = out[0] + (out[2] ? s * b * .72 : b * .1), y = out[1] + (out[2] ? b * .1 : s * b * .62), a = g.createRadialGradient(x - b * .3, y - b * .4, b * .1, x, y, b); a.addColorStop(0, '#ffc4d4'); a.addColorStop(.6, '#f08aa8'); a.addColorStop(1, '#b8486e'); g.fillStyle = a; g.beginPath(); g.arc(x, y, b * .82, 0, 7); g.fill(); }
}

export function createHud(app, act) {
  const card = (k) => `<div class="pd-card is-p${k}" data-k="${k}"><i class="pd-face"></i><div class="pd-nums"><b class="pd-score">0</b><span class="pd-lives" aria-label="${W.lives}"></span></div></div><div class="pd-gut is-p${k}" data-k="${k}" aria-label="${W.gut}"><canvas></canvas><b class="pd-hungry">${W.hungry}</b></div>`;
  const node = el(`<div class="pd-hud" hidden>${card(0)}${card(1)}<div class="pd-cake"><i class="pd-slice"></i><div><b></b><span class="pd-best"></span></div><div class="pd-left"></div><em class="pd-last" hidden>${W.last}</em></div><button type="button" tabindex="-1" class="pf-btn icon pc-pausebtn" data-act="pause" aria-label="${W.paused}">${ICON.pause}</button><div class="pd-call" hidden><strong></strong><span></span></div><p class="pd-hint" hidden></p><div class="pd-hands" data-k="0" hidden></div><div class="pd-hands" data-k="1" hidden></div></div>`), q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)];
  const cards = all('.pd-card').map((n, k) => ({ n, face: n.querySelector('.pd-face'), score: n.querySelector('.pd-score'), lives: n.querySelector('.pd-lives'), gut: all('.pd-gut')[k], was: '', had: -1, box: [100, 100, true] })), cake = q('.pd-cake'), name = q('.pd-cake b'), best = q('.pd-best'), left = q('.pd-left'), last = q('.pd-last'), call = q('.pd-call'), hands = all('.pd-hands'), hint = q('.pd-hint'), pause = q('.pc-pausebtn');
  let game = null, callT = 0, handsOn = false, living = [], poked = 0, queue = [], hintT = 0, wait = 0, turn = 0; pause.addEventListener('click', () => act('pause'));
  const put = (n, x, y, w, h) => { n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; n.style.width = w ? `calc(var(--s) * ${w.toFixed(1)})` : ''; n.style.height = h ? `calc(var(--s) * ${h.toFixed(1)})` : ''; };
  function say(text, under = '', secs = 1.4) { setText(call.firstElementChild, text); setText(call.lastElementChild, under); setHidden(call.lastElementChild, !under); setHidden(call, !text); call.classList.remove('is-new'); if (text) { void call.offsetWidth; call.classList.add('is-new'); } callT = secs; }
  function paint() { if (!game) return; setOn(node, 'is-told', handsOn); hands.forEach((n, k) => { const p = game.people.indexOf(k), on = handsOn && p >= 0; setHidden(n, !on); if (!on) return; const h = howTo(app, p, game.people.length); n.innerHTML = h.touch ? `<span>${W.ways.thumb}</span>` : says(h); }); }
  /* one line, the first time a thing matters, never again (save.seen). One after another, in the order they came; `old`: what was new in a cake that is gone is not worth it any more */
  const learned = (id) => !!app.save.seen['hint ' + id], teach = (id, cake = 0, soon = false) => { if (!W.hints[id] || !game || !game.people.length || learned(id) || queue.some((o) => o.id === id)) return; if (soon) queue.unshift({ id, cake }); else queue.push({ id, cake }); };
  function hints(w) {
    if (hintT > 0 && (hintT -= 1 / 60) <= 0) { setHidden(hint, true); wait = .5; } if (hintT > 0 || !queue.length || w.phase !== 'play' || (wait -= 1 / 60) > 0) return; const { id, cake: n } = queue.shift(); if ((n && n !== w.n) || learned(id)) return;
    const caps = (k) => { const all = game.people.map((_, p) => howTo(app, p, game.people.length)).filter((h) => !h.touch && h[k]).map((h) => h[k]); return [...new Set(all)].join(' '); }; hint.innerHTML = W.hints[id].replace(/\{(\w+)\} ?/g, (_, k) => `${caps(k)} `).trim(); setHidden(hint, false); hint.classList.remove('is-new'); void hint.offsetWidth; hint.classList.add('is-new'); app.save.seen['hint ' + id] = 1; app.saveNow(); hintT = 3 + W.hints[id].length * .035;
  }
  const again = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };
  /** who lives in this cake: taken when it is put down */
  function census(w) { living = w.creatures.map((c) => [c.id, c.kind]); left.innerHTML = living.map(([id, kind]) => `<i data-c="${id}" data-kind="${kind}">${beast(kind, 0)}</i>`).join(''); setText(name, `${W.cake} ${w.n}`); q('.pd-slice').innerHTML = slice(FLAVOURS[w.cake.flavour]); setHidden(last, true); setOn(left, 'is-many', living.length > 4); setOn(left, 'is-crowd', living.length > 8); }
  const gone = (id, flat) => { const n = left.querySelector(`[data-c="${id}"]`); if (n) { n.innerHTML = beast(n.dataset.kind, 4); n.className = flat ? 'is-gone is-flat' : 'is-gone'; } };
  const ON = {
    serve(e, w) { census(w); say(`${W.cake} ${e.n}`, e.name || FLAVOURS[e.flavour].name, 1.5); queue = queue.filter((o) => !o.cake); setHidden(hint, true); hintT = 0; wait = 1.2; for (const id of e.fresh || []) teach(id, e.n); if (e.n === 2) teach('big'); turn = e.n === 1 ? 7 : 0; },
    pick: (e) => teach(e.what, 0, true), power: (e) => teach(e.what, 0, true), set: (e) => { gone(e.c, false); teach('nugget'); }, dash() { app.save.seen['hint dash'] = 1; }, big() { app.save.seen['hint big'] = 1; },
    split(e) { const n = left.querySelector(`[data-c="${e.c}"]`); if (n) n.outerHTML = e.kids.map((id) => `<i data-c="${id}" data-kind="${e.kind}">${beast(e.kind, 0)}</i>`).join(''); setOn(left, 'is-crowd', left.childElementCount > 8); }, flat: (e) => gone(e.c, true), last() { setHidden(last, false); }, cleared(e, w) { setHidden(last, true); say(W.cleared, w.nuggets.length ? W.eatThem : '', 2.1); }, over: () => say(W.over, '', 9),
    strain(e) { if (e.why === 'empty' && poked <= 0) { again(cards[e.k].gut, 'is-poked'); poked = .4; } }, hurt: (e) => again(cards[e.k].lives, 'is-hit'), spare: (e) => again(cards[e.k].lives, 'is-new'),
  };
  return {
    node, hands: paint, say,
    place() {
      const up = LAY.upright, V = LAY.win, m = LAY.side, two = !!game && game.players > 1, w = Math.min(m - 20, 210), R = VIEW.w; setOn(node, 'is-up', up); setOn(node, 'is-two', two);
      if (up) { const f = V.y + V.h; cards.forEach((c, k) => { for (const n of [c.n, c.gut]) n.style.removeProperty('--fit'); put(c.n, k ? 505 : 14, 8, two ? 270 : 340, 96); c.box = two ? [430, 40, false] : [872, 54, false]; put(c.gut, two && k ? 456 : 14, f + 10, c.box[0], c.box[1]); }); put(cake, two ? 292 : 380, 8, two ? 206 : 400, 96); put(pause, R - 58, 56); hands.forEach((n, k) => put(n, k ? R / 2 + 20 : 30, f + (two ? 70 : 84), two ? R / 2 - 50 : 400)); }
      else { const x = [m / 2, R - m / 2], top = [16, two ? 100 : 16], g = w * 1.12; cards.forEach((c, k) => { put(c.n, x[k] - w / 2, top[k], w, 212); c.box = [w, g, true]; put(c.gut, x[k] - w / 2, top[k] + 222, w, g); put(hands[k], x[k] - w / 2, two ? 366 + g : top[k] + 262 + g, w); for (const n of [c.n, c.gut]) n.style.setProperty('--fit', (w / 3.9).toFixed(1)); }); put(cake, x[1] - w / 2, two ? 354 + g : 112, w); put(pause, x[1], 52); }
      put(call, V.x + V.w / 2, V.y + V.h * .42); put(hint, V.x + V.w / 2, V.y + V.h - (up ? 46 : 34)); for (const c of cards) c.was = '-';
    },
    setGame(g) { if (!g || g === game) return; game = g; setHidden(cards[1].n, g.players < 2); setHidden(cards[1].gut, g.players < 2); cards.forEach((c, k) => { if (k < g.players) setFace(app, c.face, g.friends[k], 160); c.had = -1; }); queue = []; hintT = 0; setHidden(hint, true); handsOn = g.people.length > 0 && app.save.keys !== false && (app.save.played <= 4 || g.people.length > 1); say(''); this.place(); paint(); if (app.world) census(app.world); },
    handle(evs, w) {
      if (!game || !w) return; for (const e of evs) if (ON[e.type]) ON[e.type](e, w); if (callT > 0 && (callT -= 1 / 60) <= 0) setHidden(call, true); if (poked > 0) poked -= 1 / 60; if (turn > 0 && w.phase === 'play' && (turn -= 1 / 60) <= 0) teach('dash', 0); hints(w); if (handsOn && w.time > 14) { handsOn = false; paint(); }
      const top = Math.max(...w.heroes.map((h) => h.score)), beat = app.save.best > 0 && top > app.save.best && game.people.length > 0; setText(best, beat ? W.newBest : app.save.best ? `${W.best} ${app.save.best.toLocaleString('en')}` : ''); setOn(best, 'is-new', beat);
      w.heroes.forEach((h, k) => {
        const c = cards[k]; setText(c.score, h.score.toLocaleString('en')); setOn(c.score, 'is-long', h.score >= 100000); if (h.lives !== c.had) { c.had = h.lives; c.lives.innerHTML = h.lives > 5 ? `${HEART}<b>${h.lives}</b>` : HEART.repeat(Math.max(0, h.lives)); } setOn(c.n, 'is-out', h.state === 'out'); setOn(c.gut, 'is-empty', !h.gut.length && h.state === 'up');
        const s = h.gut.join(); if (s !== c.was) { c.was = s; const v = app.view || {}; paintGut(c.gut.firstElementChild, h.gut, ...c.box, Math.min(2.5, (v.scale || 1) * (window.devicePixelRatio || 1))); }
      });
    },
  };
}
