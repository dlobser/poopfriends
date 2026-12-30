// Everything over the fight: names, how covered, rounds won, the gut, the clock, the big words, what to press. It touches the page only when something has changed.
import { el, setText, setOn, setHidden, coarse, cap, ICON } from './dom.js';
import { CAST_BY_ID, KEYS, KEY_NAME, PAD, HOW, MOVES, RULES, CPUS } from '../core/catalog.js';

/** the buttons of player p, as caps. hand: 'keys' | 'pad' | 'touch' */
export function caps(p, hand) {
  if (hand === 'touch') return { move: 'the stick', down: 'stick down', fling: '<b class="bb-word">Fling</b>', blast: '<b class="bb-word">Blast</b>', grab: '<b class="bb-word">Grab</b>', block: '<b class="bb-word">Block</b>', T: 'stick to him', A: 'stick away', D: 'stick down' };
  if (hand === 'pad') return { move: 'left stick', down: 'stick down', ...Object.fromEntries(Object.entries(PAD).map(([k, v]) => [k, cap(v)])), T: 'stick to him', A: 'stick away', D: 'stick down' };
  const K = KEYS[p], c = (k) => cap(KEY_NAME(K[k])); return { move: c('left') + c('right'), down: c('down'), fling: c('fling'), blast: c('blast'), grab: c('grab'), block: c('block'), T: p ? c('left') : c('right'), A: p ? c('right') : c('left'), D: c('down') };
}
export const handOf = (p, two) => (coarse() && !two ? 'touch' : window.pfPad && window.pfPad.active ? 'pad' : 'keys');
/** one short line for player p */
export function howTo(p, two) { const h = handOf(p, two), c = caps(p, h); if (h === 'touch') return '<span>Lean the stick with a button for other moves:</span><span>away + <b>Blast</b> lobs</span><span>down + <b>Fling</b> goes for the shins</span>'; return `<span>${c.move} walk</span><span>${c.down} crouch</span><span>${c.fling} fling</span><span>${c.blast} blast</span><span>${c.grab} grab</span><span>${c.block} block</span>`; }
/** the whole list of moves */
export function moveList(p, two) { const c = caps(p, handOf(p, two)); return HOW.map(([id, press, say]) => `<li><b>${MOVES[id].name}</b><i>${press.map((k) => (k === '+' ? '+' : c[k])).join(press.includes('+') ? ' ' : ' ')}</i><span>${say}</span></li>`).join(''); }

export function createHud(app, act) {
  const side = (p) => `<div class="bb-side is-p${p}"><div class="bb-name"><b></b><i class="bb-wins"><u></u><u></u></i></div><div class="bb-cover"><i></i><span>0</span></div><div class="bb-gut"><i></i><span>gut</span></div></div>`;
  const node = el(`<div class="bb-hud" hidden><div class="bb-top">${side(0)}<div class="bb-clock"><b>60</b><button type="button" class="pf-btn icon" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>${side(1)}</div><div class="bb-words"><b></b><small></small></div><div class="bb-hits is-p0"></div><div class="bb-hits is-p1"></div><div class="bb-hands pf-slab" hidden></div>
    <div class="bb-pad" hidden><div class="bb-stick"><i></i></div><div class="bb-keys"><button type="button" class="pf-btn pink" data-hold="fling">Fling</button><button type="button" class="pf-btn yel" data-hold="blast">Blast</button><button type="button" class="pf-btn tan" data-hold="grab">Grab</button><button type="button" class="pf-btn mint" data-hold="block">Block</button><button type="button" class="pf-btn bb-brown" data-hold="both" hidden>Code<br>Brown</button></div></div></div>`), q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)];
  const S = all('.bb-side').map((n) => ({ name: n.querySelector('.bb-name b'), wins: [...n.querySelectorAll('.bb-wins u')], fill: n.querySelector('.bb-cover i'), num: n.querySelector('.bb-cover span'), bar: n.querySelector('.bb-cover'), gut: n.querySelector('.bb-gut i'), gutBox: n.querySelector('.bb-gut'), c: -1, m: -1 })), clock = q('.bb-clock b'), words = q('.bb-words'), big = q('.bb-words b'), small = q('.bb-words small'), hits = all('.bb-hits'), hands = q('.bb-hands'), pad = q('.bb-pad'), both = q('.bb-brown');
  node.querySelector('[data-act]').addEventListener('click', () => act('pause')); let wordT = 0, hitT = [0, 0], handT = 0, first = true;
  const say = (a, b = '', time = 1.1) => { setText(big, a); setText(small, b); words.classList.remove('is-on'); void words.offsetWidth; words.classList.add('is-on'); wordT = time; };
  /* the thumb: a stick on the left, buttons on the right. A finger may slide from one button to the next. */
  const stick = q('.bb-stick'), nub = stick.querySelector('i'), holds = new Map(); let thumb = null;
  const lean = (e) => { const r = stick.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, l = Math.max(1, Math.hypot(x, y)), t = app.input.touch; t.x = Math.abs(x) > 0.28 ? Math.sign(x) : 0; t.down = y > 0.42; nub.style.transform = `translate(${x / l * 60}%,${y / l * 60}%)`; };
  stick.addEventListener('pointerdown', (e) => { thumb = e.pointerId; try { stick.setPointerCapture(thumb); } catch { /* a made-up finger */ } lean(e); }); stick.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) lean(e); }); const off = (e) => { if (e.pointerId !== thumb) return; thumb = null; app.input.touch.x = 0; app.input.touch.down = false; nub.style.transform = ''; }; for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, off);
  const press = () => { const t = app.input.touch, on = new Set(holds.values()); for (const k of ['fling', 'blast', 'grab', 'block']) t[k] = on.has(k) || (on.has('both') && (k === 'fling' || k === 'blast')); for (const b of all('[data-hold]')) setOn(b, 'on', on.has(b.dataset.hold)); };
  const under = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest ? b.closest('[data-hold]')?.dataset.hold : ''; }, keysBox = q('.bb-keys');
  keysBox.addEventListener('pointerdown', (e) => { const k = under(e); if (k) { holds.set(e.pointerId, k); if (e.target.releasePointerCapture) try { e.target.releasePointerCapture(e.pointerId); } catch { /* it had none */ } press(); } }); window.addEventListener('pointermove', (e) => { if (!holds.has(e.pointerId)) return; const k = under(e); if (k && holds.get(e.pointerId) !== k) { holds.set(e.pointerId, k); press(); } }); for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (holds.delete(e.pointerId)) press(); });
  return {
    node, say,
    setGame(g) { S.forEach((s, p) => { setText(s.name, CAST_BY_ID[g.fighters[p]].name + (g.mode === 'one' && p ? ` (${CPUS[app.auto || g.cpu].name})` : '')); s.c = s.m = -1; }); first = true; handT = 0; wordT = 0; words.classList.remove('is-on'); hits.forEach((h) => h.classList.remove('is-on')); setHidden(hands, true); holds.clear(); thumb = null; this.hands(); },
    /** which hands are shown; also when somebody changes from mouse to finger */
    hands() { const g = app.game, t = coarse() && g && g.mode === 'one' && !app.auto; setHidden(pad, !t); if (!hands.hidden) this.help(); },
    help() { const two = app.game.mode === 'two'; hands.innerHTML = (two ? [0, 1] : [0]).map((p) => `<p class="is-p${p}">${two ? `<b>Player ${p + 1}</b>` : ''}${howTo(p, two)}</p>`).join(''); },
    hear(events, b) {
      for (const e of events) {
        if (e.type === 'round') { say(e.n >= 3 ? 'Last round' : `Round ${e.n}`, 'Whoever is more covered loses', 1.3); if (first && b.round === 1 && !app.auto) { first = false; handT = 6 + 1.5; setHidden(hands, false); this.help(); } }
        else if (e.type === 'fight') say('Let it go!', '', 0.7); else if (e.type === 'broken') say('Guard broken!', '', 0.9); else if (e.type === 'sudden') say('Still even', 'The next one to be hit loses', 1.4); else if (e.type === 'escape') say('Wriggled out', '', 0.7);
        else if (e.type === 'act' && e.move === 'brown') say('Code Brown!', '', 1.2);
        else if (e.type === 'hit' && e.combo > 1) { const h = hits[e.by]; setText(h, `${e.combo} hits`); setOn(h, 'is-on', true); hitT[e.by] = 1; }
        else if (e.type === 'over') { const w = e.winner; say(e.how === 'covered' ? 'Covered!' : w < 0 ? 'Even!' : 'Time!', w < 0 ? 'Nobody gets it' : `${CAST_BY_ID[b.fighters[w].char.id].name} takes the round`, 3); }
      }
    },
    /** every picture */
    paint(b, dt) {
      setText(clock, String(Math.ceil(b.clock))); setOn(clock, 'is-low', b.clock < 10 && b.state === 'fight');
      b.fighters.forEach((f, p) => { const s = S[p], c = Math.round(f.cover), m = Math.round(f.meter); if (c !== s.c) { s.c = c; setText(s.num, String(c)); s.fill.style.transform = `scaleX(${f.cover / 100})`; setOn(s.bar, 'is-bad', c >= 75); } if (m !== s.m) { s.m = m; s.gut.style.transform = `scaleX(${m / 100})`; setOn(s.gutBox, 'is-full', m >= RULES.meterMax); if (!p) setHidden(both, m < RULES.meterMax); } s.wins.forEach((u, i) => setOn(u, 'is-on', f.wins > i)); });
      if (wordT > 0 && (wordT -= dt) <= 0) words.classList.remove('is-on'); for (let p = 0; p < 2; p++) if (hitT[p] > 0 && (hitT[p] -= dt) <= 0) setOn(hits[p], 'is-on', false); if (handT > 0 && (handT -= dt) <= 0) setHidden(hands, true);
    },
  };
}
