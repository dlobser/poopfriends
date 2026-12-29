// The HUD: thin, at the edges, and it lets the pointer through except on its own few buttons (the player drags on the canvas).
// update() runs every frame, compares with what it last wrote and touches the DOM only on a change. Nothing waits for an animation.
import { FOOD, GOLF, THEMES, VIEW, scoreName } from '../core/catalog.js';
import { el, num, any, coarse, pad, setText, setOn, setHidden, safely, vs, many, ICON } from './dom.js';
import { setPic, foodName, foodText } from './art.js';
import { hintFor, giveUpScore } from './hints.js';
import { createOverlay } from './overlay.js';

const SLOTS = 3, INTRO = 2.3;
const QUIPS = {
  'Hole in one': ['Straight from the bottom to the bowl.', 'They will name a cistern after you.', 'Nobody move. That was perfect.'],
  'Royal flush': ['One is not amused. One is thrilled.', 'Bow before the bowl.'], 'Double flusher': ['Two whole strokes to spare.', 'That one gets framed.'], Flusher: ['One under. Very hygienic.', 'Clean as a whistle.'],
  Regular: ['Healthy. Doctors recommend it.', 'As nature intended.'], 'Skid mark': ['One over. It will wash out.', 'So close. So streaky.'], 'Double skid': ['Two over. Use a brush.'], Clogged: ['Three over. Try some fibre.'], 'Call a plumber': ['He charges by the hour.', 'Bring the big plunger.'],
};

export function createHud(app, act) {
  const node = el(`<div class="pg-hud" hidden>
    <div class="pf-slab pg-strip"><b class="pg-n"></b><div class="pg-what"><b></b><span></span></div>
      <div class="pg-count" data-k="strokes"><b></b><span></span></div><div class="pg-count" data-k="total"><b></b><span>so far</span></div></div>
    <div class="pg-tools"><button type="button" tabindex="-1" class="pf-btn icon pg-round" data-look aria-label="See the whole hole">${ICON.look}</button><button type="button" tabindex="-1" class="pf-btn icon pg-round" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>
    <div class="pg-tray" hidden><p class="pf-toast pink"></p><div>${Array.from({ length: SLOTS }, (_, k) => `<button type="button" tabindex="-1" class="pf-btn pg-slot" data-slot="${k}"><kbd class="pf-key">${k + 1}</kbd><i class="pg-pic"></i><small></small></button>`).join('')}</div></div>
    <button type="button" tabindex="-1" class="pf-btn pg-move" data-give hidden>Move on<small></small></button>
    <p class="pf-toast pg-hint" hidden></p>
    <div class="pg-intro" hidden><em class="pf-title paper"></em><b class="pf-plate yel"></b><span class="pf-toast"></span></div>
    <div class="pg-banner" hidden><i class="pg-rays"></i><i class="pg-bits"></i><b class="pf-title"></b><span class="pf-plate yel"></span><small class="pf-toast"></small></div>
  </div>`);
  const q = (s) => node.querySelector(s), qa = (s) => [...node.querySelectorAll(s)];
  const nEl = q('.pg-n'), name = q('.pg-what b'), par = q('.pg-what span'), strokes = q('[data-k=strokes]'), total = q('[data-k=total]'), look = q('[data-look]'), tray = q('.pg-tray'), tag = q('.pg-tray p'), hint = q('.pg-hint'), move = q('.pg-move'), intro = q('.pg-intro'), banner = q('.pg-banner');
  const slots = qa('.pg-slot').map((n) => ({ n, pic: n.querySelector('.pg-pic'), key: n.querySelector('kbd'), does: n.querySelector('small'), id: null, off: null }));
  q('.pg-bits').innerHTML = Array.from({ length: 26 }, (_, i) => `<u style="--x:${(i * 37 % 100)}%;--d:${(i * 0.13 % 1.1).toFixed(2)}s;--r:${i * 47 % 360}deg;--c:${['#fbf5e8', '#f0227a', '#fabc34', '#4fd6cf'][i % 4]}"></u>`).join('');
  const over = createOverlay(app);

  let world = null, golf = {}, introT = 0, told = '', lastPhase = '', pulls = 0, held = [], fedN = 0, won = '', wonAt = null, idle = 0, dtNow = 0, result = null;
  const again = (n) => { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; };

  /** The hole's number, name and par, large, for a moment. */
  function introduce() {
    if (!golf.hole) return; const w = app.world || world, st = (w && w.state) || {}, back = num(st.strokes) > 0 || st.from === 'lie', T = (THEMES[golf.place] || {}).name, fresh = (golf.hole - 1) % GOLF.nine === 0;
    setText(intro.children[0], `Hole ${golf.hole}`); setText(intro.children[1], golf.name || ''); setText(intro.children[2], back ? `Par ${golf.par}. You have had ${num(st.strokes)}` : fresh && T ? `Par ${golf.par}. Welcome to ${T.replace(/^The /, 'the ')}` : `Par ${golf.par}`);
    intro.hidden = false; introT = INTRO; again(intro);
  }

  function showResult(r) {
    const nm = r.name || scoreName(num(r.strokes), num(r.par)), T = (app.save && app.save.total) || {}, d = num(r.strokes) - num(r.par), ace = nm === 'Hole in one' && !r.gaveUp;
    // main adds this hole to the totals a moment later (moving on: it has already)
    const C = (app.save && app.save.card) || [], had = C.length && C[C.length - 1].n === golf.hole ? 1 : 0, holes = num(T.holes) + 1 - had, sum = num(T.strokes) - num(T.par) + (had ? 0 : d);
    banner.className = `pg-banner ${ace ? 'is-ace' : r.gaveUp ? 'is-bad' : d < 0 ? 'is-good' : d > 1 ? 'is-bad' : ''}`;
    setText(banner.children[2], r.gaveUp ? 'Moving on' : nm + (ace ? '!' : d < 0 ? '!' : '')); setText(banner.children[3], `${num(r.strokes)} on a par ${num(r.par)}`);
    setText(banner.children[4], `${r.gaveUp ? 'We shall say no more about it.' : any(QUIPS[nm] || ['In it goes.'])} ${sum ? vs(sum) : 'Level par'} after ${many(holes, 'hole')}.`);
    banner.hidden = false; introT = 0; intro.hidden = true; again(banner);
  }

  /** A snack flies from where it was hit into its slot, or from its slot to the golfer. Decoration only. */
  function fly(id, a, b) {
    if (!node.animate || !a || !b) return; const n = el('<i class="pg-pic pg-flying"></i>'); setPic(n, 'food.' + id); node.append(n); const h = n.offsetWidth / 2, at = (p, k) => `translate(${(p[0] - h).toFixed(1)}px,${(p[1] - h).toFixed(1)}px) scale(${k})`;
    const m = n.animate([{ transform: at(a, 0.8) }, { transform: at([(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - h * 2.4], 1.5), offset: 0.5 }, { transform: at(b, 0.7) }], { duration: 560, easing: 'ease-in-out' });
    m.onfinish = m.oncancel = () => n.remove(); setTimeout(() => n.remove(), 1400);
  }
  const onNode = (x, y) => { const f = (node.offsetWidth || VIEW.w) / VIEW.w, [a, b] = app.toScreen(x, y); return [a * f, b * f]; };
  const ofSlot = (k) => { const R = node.getBoundingClientRect(), r = slots[k].n.getBoundingClientRect(); return [r.left - R.left + r.width / 2, r.top - R.top + r.height / 2]; };

  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !world) return;
    if (b.dataset.act) act(b.dataset.act); else if (b.dataset.look != null) safely(() => world.look()); else if (b.dataset.slot) safely(() => world.useFood(+b.dataset.slot)); else if (b.dataset.give != null) act('give');
  });

  function begin(w) {
    world = w; result = null; lastPhase = ''; held = ((w.state || {}).held || []).slice(); fedN = 0; won = ''; idle = 0; banner.hidden = true; setHidden(look, typeof w.look !== 'function');
  }

  function update(w, dt) {
    if (w !== world) begin(w);
    dt = dtNow = app.paused ? 0 : Math.max(0, num(dt)); const st = w.state || {}, ph = st.phase || '', T = (app.save && app.save.total) || {};
    if (ph !== lastPhase) { if (ph === 'flight') { pulls++; won = ''; } if (ph === 'pull' && introT > 0.25) introT = 0.25; lastPhase = ph; idle = 0; } idle += dt;
    if (introT > 0 && (introT -= dt) <= 0) intro.hidden = true;
    if (st.result && !result && ph !== 'poof') { result = st.result; showResult(result); }

    const sum = num(T.strokes) - num(T.par), n = num(st.strokes);
    if (!result && !st.result) { setText(total.firstElementChild, vs(sum)); setHidden(total, !num(T.holes)); setOn(total, 'is-under', sum < 0); }       // (main has added the hole that is being cheered: leave it alone until the next one)
    setText(nEl, String(golf.hole || st.n || '')); setText(name, golf.name || ''); setText(par, `Par ${num(golf.par, num(st.par, 3))}`);
    setText(strokes.firstElementChild, String(n)); setText(strokes.lastElementChild, n === 1 ? 'stroke' : 'strokes'); setOn(strokes, 'is-over', n > num(st.par, 9));
    setOn(look, 'on', !!st.look);

    // snacks: won one, ate one
    const h = st.held || [], fed = st.fed || [];
    if (h.join() !== held.join()) {
      if (h.length > held.length) { won = h[h.length - 1]; const at = wonAt, k = h.length - 1; setHidden(tray, false); fly(won, at ? onNode(at.x, at.y) : null, ofSlot(k)); again(slots[k].n); }
      else if (fed.length > fedN) { const id = fed[fed.length - 1], k = Math.max(0, held.indexOf(id)), f = (w.figures || [])[0]; if (!tray.hidden) fly(id, ofSlot(k), f ? onNode(f.x, f.y - 100) : null); }
      held = h.slice();
    }
    fedN = fed.length;
    const open = ph === 'aim' && fed.length < 2 && h.length > 0 && !st.look; setHidden(tray, !h.length || !!st.result); setOn(tray, 'is-open', open); setHidden(tag, !open); if (open) setText(tag, fed.length ? 'One more?' : pad() ? 'Eat one' : coarse() ? 'Tap to eat' : 'Click to eat');
    slots.forEach((s, k) => {
      setText(s.key, pad() ? ['X', 'Y', 'RB'][k] : String(k + 1));
      const id = h[k] || ''; if (s.id !== id) { s.id = id; setPic(s.pic, id ? 'food.' + id : ''); setText(s.does, id ? (FOOD[id] || {}).does || '' : ''); setHidden(s.n, !id); s.n.setAttribute('aria-label', id ? `Eat: ${foodName(id)}. ${foodText(id)}` : ''); }
      const off = !id || !open; if (s.off !== off) { s.off = off; s.n.disabled = off; }
    });

    const give = !!st.canGiveUp && ph === 'aim' && !st.result; setHidden(move, !give); if (give) setText(move.lastElementChild, `${pad() ? 'Select: ' : ''}scores ${giveUpScore(num(st.par, golf.par))}`);
    const f = (w.figures || [])[0], p = ph === 'pull' ? num(f && f.pull, num(w.pull && w.pull.power)) : 0, line = introT > 0 && ph !== 'pull' ? { text: '', kind: '' } : hintFor(st, { touch: coarse(), pad: pad(), hole: golf.hole, pulls, pull: p, won });
    setText(hint, line.text); setHidden(hint, !line.text); setOn(hint, 'is-act', line.kind === 'act'); setOn(hint, 'is-bad', line.kind === 'bad');
  }

  return {
    node, update, introduce,
    /** from main: { hole, par, name, place, level }. quiet: the water is still over it, introduce() comes when it opens. */
    setPlay(d, quiet) { golf = d || {}; const key = golf.level || golf.hole; if (key !== told) { told = key; banner.hidden = true; if (!quiet) introduce(); } },
    /** The next world is a new round even if it is the same hole again (back from the menu). */
    forget() { told = ''; introT = 0; intro.hidden = true; banner.hidden = true; world = null; },
    handle(events) { for (const e of events) if (e && e.type === 'food') wonAt = { x: num(e.x), y: num(e.y) }; },
    overlay(g, w) { const st = w.state || {}; over.draw(g, w, { dt: dtNow, big: app.uiBig || 1, hand: !pad() && introT <= 0 && st.phase === 'aim' && !st.look && (pulls === 0 && num(st.strokes) === 0 && (golf.hole || 1) <= 2 || idle > 14 && pulls < 3) }); },
    refresh() { for (const s of slots) s.id = null; },
  };
}
