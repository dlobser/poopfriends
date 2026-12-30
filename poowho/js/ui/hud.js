// The play screen: the score at the top, the gas ring (it fills, the bell goes, everybody has one to let go and the score counts up) with the time left
// hanging under it, big words, and the touch controls. All of it is public: both look at the
// same screen, so nothing here may say who is who, who has gas or who has used it. The score follows a cloud some seconds late, on purpose (CONTRACT.md 1).
import { TUNE as T } from '../core/catalog.js';
import { el, ICON, cap, setText, setOn, setHidden } from './dom.js';
const LEN = 2 * Math.PI * 41;
const box = (p) => `<div class="wd-score is-p${p}"><b class="wd-name"></b><span class="wd-pips">${'<i></i>'.repeat(T.need)}</span><span class="wd-wins">${'<u></u>'.repeat(T.wins)}</span></div>`;
const hand = (p) => `<div class="wd-hand is-p${p}" data-p="${p}" hidden><div class="wd-stick"><i></i></div><div class="wd-buttons"><button type="button" class="wd-touch is-deal" data-do="deal" aria-label="Let one go">${ICON.deal}<span>Fart</span></button><button type="button" class="wd-touch is-accuse" data-do="accuse" aria-label="Accuse">${ICON.accuse}<span>Accuse</span></button></div></div>`;
/** what each player presses, now: keys, a controller, or nothing to say (the buttons are on the screen) */
export function handsOf(p, two, touch) {
  const P = window.pfPad, name = (b) => b.toUpperCase(); if (P && P.connected > p && (P.active || P.connected > 1 || p > 0)) return { how: 'pad', walk: 'the stick', deal: cap(name('a')), accuse: cap(name('x')) }; if (touch) return { how: 'touch', walk: '<u class="wd-chip is-stick"></u>', deal: `<u class="wd-chip is-deal">${ICON.deal}</u>`, accuse: `<u class="wd-chip is-accuse">${ICON.accuse}</u>` };
  return p && two ? { how: 'keys', walk: cap('&larr;') + cap('&uarr;') + cap('&darr;') + cap('&rarr;'), deal: cap('K'), accuse: cap('L') } : { how: 'keys', walk: cap('W') + cap('A') + cap('S') + cap('D'), deal: cap('F'), accuse: cap('G') };
}
export function createHud(app, act, input) {
  const node = el(`<div class="wd-hud" hidden><div class="wd-top">${box(0)}<div class="wd-clock"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41"/><circle class="wd-gas" cx="50" cy="50" r="41" stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}"/></svg><span class="wd-puff">${ICON.deal}</span><b></b></div>${box(1)}</div>
    <button type="button" class="pf-btn icon wd-pause" data-act="pause" aria-label="Pause">${ICON.pause}</button><div class="wd-say" hidden></div><div class="wd-tip pf-slab" hidden></div><div class="wd-tag is-p0" hidden></div><div class="wd-tag is-p1" hidden></div>${hand(0)}${hand(1)}</div>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], scores = all('.wd-score'), clock = q('.wd-clock b'), ring = q('.wd-clock'), gas = q('.wd-gas'), say = q('.wd-say'), tip = q('.wd-tip'), tags = all('.wd-tag'), hands = all('.wd-hand'); let sayT = 0, bellAt = -9, bellOn = false, gasAt = -1, moved = [0, 0], two = false, tall = false; const P = { x: 0, y: 0 };
  q('.wd-pause').addEventListener('click', () => act('pause'));
  const words = (t, cls = '', secs = 1.6) => { say.className = 'wd-say ' + cls; say.innerHTML = t; say.hidden = false; sayT = secs; };
  /* ---- fingers: the stick is wherever the thumb comes down in its half; a button works from the touch to the lift */
  for (const h of hands) {
    const p = +h.dataset.p, st = h.querySelector('.wd-stick'), knob = st.firstElementChild; let id = -1, ox = 0, oy = 0, R = 50;
    const move = (e) => { const s = h.dataset.turned ? -1 : 1; let x = (e.clientX - ox) / R * s, y = (e.clientY - oy) / R * s; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } input.hand[two ? p : 0].x = x; input.hand[two ? p : 0].y = y; knob.style.transform = `translate(${x * 60}%,${y * 60}%)`; };
    const off = (e) => { if (e.pointerId !== id) return; id = -1; const o = input.hand[two ? p : 0]; o.x = o.y = 0; knob.style.transform = ''; };
    st.addEventListener('pointerdown', (e) => { if (id >= 0) return; id = e.pointerId; try { st.setPointerCapture(id); } catch { /* gone already */ } const b = st.getBoundingClientRect(); ox = b.left + b.width / 2; oy = b.top + b.height / 2; R = b.width * 0.36; move(e); }); st.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); st.addEventListener('pointerup', off); st.addEventListener('pointercancel', off);
    for (const b of h.querySelectorAll('.wd-touch')) { const deal = b.dataset.do === 'deal', set = (v) => { b.classList.toggle('on', v); if (deal) input.hand[two ? +h.dataset.p : 0].deal = v; }; b.addEventListener('pointerdown', (e) => { try { b.setPointerCapture(e.pointerId); } catch { /* */ } set(true); if (!deal) input.accuse(p); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(false)); }
  }
  return {
    node, words,
    begin() {
      const g = app.game, m = app.match; if (!g || !m) return; two = g.mode === 'two'; moved = [0, 0]; sayT = 0; bellAt = -9; bellOn = false; ring.classList.remove('is-bell'); say.hidden = true;
      scores.forEach((s, p) => { setText(s.querySelector('.wd-name'), two ? `Player ${p + 1}` : p ? 'The computer' : 'You'); s.querySelectorAll('.wd-wins u').forEach((u, i) => u.classList.toggle('on', i < m.score[p])); s.querySelectorAll('.wd-pips i').forEach((u) => u.classList.remove('on')); });
      this.tip();
    },
    tip() {
      const r = app.round; if (!r) return; const show = r.phase === 'find', H = (p) => handsOf(p, two, app.touch), line = (p) => { const h = H(p); return `<span class="is-p${p}">${two ? `<b>Player ${p + 1}</b> ` : ''}walk ${h.walk}  let one go ${h.deal}  accuse ${h.accuse}</span>`; };
      if (show && app.match.n === 0) { tip.innerHTML = (two ? [0, 1] : [0]).map(line).join('') + '<span class="wd-tip-more">Each time the ring at the top fills, you have one to let go.</span>'; setHidden(tip, false); } else setHidden(tip, true);
      setOn(node, 'is-find', show);
    },
    /** main has laid out the page, or a round has begun */
    place() {
      const f = app.frame, v = app.view; if (!f) return; tall = v.upright; node.style.setProperty('--hy', f.hud.y); node.style.setProperty('--hh', f.hud.h); node.style.setProperty('--ry', f.room.y); node.style.setProperty('--rh', f.room.h);
      hands.forEach((h, p) => { const q = !two && !tall ? f.hands[p] : f.hands[p]; setHidden(h, !q); if (!q) return; h.dataset.side = q.side; if (q.turned) h.dataset.turned = 1; else delete h.dataset.turned; h.dataset.p = p; h.style.cssText = `left:calc(var(--s)*${q.x});top:calc(var(--s)*${q.y});width:calc(var(--s)*${q.w});height:calc(var(--s)*${q.h})`; }); setOn(node, 'is-one', !two);
    },
    handle(events, r) {
      for (const e of events) switch (e.type) {
        case 'go': words('Go!', 'is-go', 1); this.tip(); break;
        case 'gas': bellAt = r.time; ring.classList.remove('is-bell'); void ring.offsetWidth; ring.classList.add('is-bell'); bellOn = true; break;      // the bell: said where the ring is
        case 'score': { const s = scores[e.p].querySelectorAll('.wd-pips i'); for (let i = 0; i < s.length; i++) s[i].classList.toggle('on', i < e.n); break; }
        case 'point': words('It was YOU!', 'is-point', 1.2); break;
        case 'wrong': words('Wrong.', 'is-wrong', 1.5); break;
        case 'over': { const o = r.over, you = (p) => (two ? `Player ${p + 1}` : p ? 'The computer' : 'You'); words(o.why === 'caught' ? 'Caught!' : o.why === 'dealt' ? `${you(o.winner)} dealt ${two || o.winner ? 'it' : 'them'} all!` : o.why === 'draw' ? 'Time! A draw.' : 'Time!', 'is-over', 99); for (const p of [0, 1]) scores[p].querySelectorAll('.wd-pips i').forEach((u, i) => u.classList.toggle('on', i < o.pts[p])); break; }
        case 'tick': words(String(e.n), 'is-tick', 0.7); break;
      }
    },
    update(r, stage) {
      const find = r.phase === 'find'; const bell = r.phase !== 'over' && r.time - bellAt < 1.3 && r.time >= bellAt, left = Math.max(0, Math.ceil(r.left)); if (!bell && bellOn) { bellOn = false; ring.classList.remove('is-bell'); }
      setText(clock, find ? String(Math.max(1, Math.ceil(r.findLeft))) : bell ? 'Gas!' : `${(left / 60) | 0}:${String(left % 60).padStart(2, '0')}`); setOn(node, 'is-late', !find && r.left < 10);
      const g = Math.round((find ? 0 : 1 - r.gasT / T.gasEvery) * 60); if (g !== gasAt) { gasAt = g; gas.style.strokeDashoffset = LEN * (1 - g / 60); }
      if (find && say.hidden) words(app.match.n ? 'Find yourself' : 'Find yourself. Walk a little!', 'is-find', 99); if (sayT > 0 && sayT < 50) { sayT -= 1 / 60; if (sayT <= 0) say.hidden = true; }
      const T2 = stage.tags; for (const p of [0, 1]) { const t = T2[p]; setHidden(tags[p], !t || !t.on); if (t && t.on) { stage.toSheet(t.x, t.y, P); setText(tags[p], two ? `Player ${p + 1}` : p ? 'The computer' : 'You'); tags[p].style.transform = `translate(calc(var(--s)*${P.x.toFixed(1)} - 50%),calc(var(--s)*${P.y.toFixed(1)} - 100%))`; } }
    },
  };
}
