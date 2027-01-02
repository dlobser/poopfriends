// Everything over the fight: names, how covered, rounds won, the gut, the clock, the big words, what to press. It touches the page only when something has changed.
import { el, setText, setOn, setHidden, coarse, cap, ICON } from './dom.js';
import { CAST_BY_ID, KEYS, KEY_NAME, PAD, HOW, HOW_AIR, MOVES, RULES, CPUS, TIRES } from '../core/catalog.js';
import { CRIES } from '../core/cries.js';

/** the buttons of player p, as caps. hand: 'keys' | 'pad' | 'touch' */
export function caps(p, hand) {
  if (hand === 'touch') return { move: 'the stick', up: 'stick up', down: 'stick down', fling: '<b class="bb-word">Fling</b>', blast: '<b class="bb-word">Blast</b>', grab: '<b class="bb-word">Grab</b>', block: '<b class="bb-word">Block</b>', T: 'stick to him', A: 'stick away', D: 'stick down' };
  if (hand === 'pad') return { move: 'left stick', up: 'stick up', down: 'stick down', ...Object.fromEntries(Object.entries(PAD).map(([k, v]) => [k, cap(v)])), T: 'stick to him', A: 'stick away', D: 'stick down' };
  const K = KEYS[p], c = (k) => cap(KEY_NAME(K[k])); return { move: c('left') + c('right'), up: c('up'), down: c('down'), fling: c('fling'), blast: c('blast'), grab: c('grab'), block: c('block'), T: p ? c('left') : c('right'), A: p ? c('right') : c('left'), D: c('down') };
}
export const handOf = (p, two) => (coarse() && !two ? 'touch' : window.pfPad && window.pfPad.active ? 'pad' : 'keys');
/** one short line for player p */
export function howTo(p, two) { const h = handOf(p, two), c = caps(p, h); if (h === 'touch') return '<span>Stick up jumps</span><span>Lean it with a button for other moves:</span><span>away + <b>Blast</b> lobs</span><span>away + <b>Fling</b> hits a jumper</span><span>In the air every button does something else</span>'; return `<span>${c.move} walk</span><span>${c.up} jump</span><span>${c.down} crouch</span><span>${c.fling} fling</span><span>${c.blast} blast</span><span>${c.grab} grab</span><span>${c.block} block</span>`; }
const press1 = (c, press) => press.map((k) => (k === '+' || k === 'then' ? k : c[k])).join(' ');
/** what the buttons do in the air, in one line */
export function airLine(p, two) { const c = caps(p, handOf(p, two)); return `<span><b>In the air</b></span>${HOW_AIR.map(([id, press]) => `<span>${press1(c, press.filter((k) => k !== 'then'))} ${MOVES[id].name}</span>`).join('')}`; }
/** the two things worth knowing (round 4): what a parry is, and that a move gets tired */
export function tipLine(p, two) { const c = caps(p, handOf(p, two)); return `<span>Tap ${two ? '<b>Block</b>' : c.block} just before a hit lands: <b>parry</b></span><span>The same move too often gets <b>tired</b>: slow and weak</span>`; }
/** the whole list of moves. air: those that need a jump first */
export function moveList(p, two, air = false) { const c = caps(p, handOf(p, two)); return (air ? HOW_AIR : HOW).map(([id, press, say]) => `<li><b>${MOVES[id].name}</b><i>${press1(c, press)}</i><span>${say}</span></li>`).join(''); }

/** which button a move belongs to */
const GROUP = { fling: 'fling', low: 'fling', smear: 'fling', gey: 'fling', mail: 'fling', blast: 'blast', lob: 'blast', skid: 'blast', dust: 'blast', bomb: 'blast', grab: 'grab', shake: 'grab', hat: 'grab' };

export function createHud(app, act) {
  const side = (p) => `<div class="bb-side is-p${p}"><div class="bb-name"><b></b><i class="bb-wins"><u></u><u></u></i></div><div class="bb-cover"><i></i><span>0</span></div><div class="bb-two"><div class="bb-load"><i></i><span>Blast ready</span></div><div class="bb-gut"><i></i><span>gut</span></div></div><div class="bb-tire"><i></i><span></span></div></div>`;
  const node = el(`<div class="bb-hud" hidden><div class="bb-top">${side(0)}<div class="bb-clock"><b>60</b><button type="button" class="pf-btn icon" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>${side(1)}</div><div class="bb-words"><b></b><small></small></div><div class="bb-hits is-p0"></div><div class="bb-hits is-p1"></div><div class="bb-cry is-p0"></div><div class="bb-cry is-p1"></div><div class="bb-hands pf-slab" hidden></div>
    <div class="bb-pad" hidden><div class="bb-stick"><i></i></div><div class="bb-keys"><button type="button" class="pf-btn pink" data-hold="fling">Fling</button><button type="button" class="pf-btn yel" data-hold="blast">Blast</button><button type="button" class="pf-btn tan" data-hold="grab">Grab</button><button type="button" class="pf-btn mint" data-hold="block">Block</button><button type="button" class="pf-btn bb-brown" data-hold="both" hidden>Code<br>Brown</button></div></div></div>`), q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)];
  const S = all('.bb-side').map((n) => ({ name: n.querySelector('.bb-name b'), wins: [...n.querySelectorAll('.bb-wins u')], fill: n.querySelector('.bb-cover i'), num: n.querySelector('.bb-cover span'), bar: n.querySelector('.bb-cover'), gut: n.querySelector('.bb-gut i'), gutBox: n.querySelector('.bb-gut'), load: n.querySelector('.bb-load i'), loadBox: n.querySelector('.bb-load'), loadWord: n.querySelector('.bb-load span'), tire: n.querySelector('.bb-tire'), breath: n.querySelector('.bb-tire i'), tireWord: n.querySelector('.bb-tire span'), did: '', b: -1, c: -1, m: -1, l: -1 })), clock = q('.bb-clock b'), words = q('.bb-words'), big = q('.bb-words b'), small = q('.bb-words small'), hits = all('.bb-hits'), hands = q('.bb-hands'), pad = q('.bb-pad'), both = q('.bb-brown'), blastKey = q('[data-hold=blast]'), keyOf = Object.fromEntries(['fling', 'blast', 'grab'].map((k) => [k, q(`[data-hold=${k}]`)]));
  /** a short animation, from its start each time */
  const flick = (n, cls) => { n.classList.remove('is-pop', 'is-no'); void n.offsetWidth; n.classList.add(cls); }, note = (p, t, s = 0.9, parry = false) => { setText(hits[p], t); setOn(hits[p], 'is-parry', parry); setOn(hits[p], 'is-on', true); hitT[p] = s; };
  /* a battle cry, over the head of whoever shouts it: each syllable comes when it is sung (js/core/cries.js says when). Written once and moved only when the next part begins; under the big words in the middle while those are up (a Code Brown always has them) */
  const cries = all('.bb-cry').map((n) => ({ n, t: 0, wait: [] })), wide = (p) => { const c = cries[p], w = c.n.offsetWidth / 2 / (node.clientWidth || 1) * 100, x = parseFloat(c.n.style.left) || 0; c.n.style.left = Math.max(w + 1, Math.min(99 - w, x)).toFixed(1) + '%'; };
  function cry(cues, b) {
    for (const q of cues) {
      const c = cries[q.p], f = b.fighters[q.p]; if (q.cut) { c.wait.length = 0; c.t = Math.min(c.t, 0.12); setOn(c.n, 'is-cut', true); continue; }
      if (!q.part) { c.n.textContent = ''; c.wait.length = 0; c.n.className = `bb-cry is-p${q.p}${q.tired ? ' is-stale' : ''}`; void c.n.offsetWidth; c.n.classList.add('is-on'); }
      for (const [text, at, big] of CRIES[q.id].show[q.part]) c.wait.push([at + (q.part ? CRIES[q.id].late || 0 : 0), text, big]); c.t = 9;
      const o = b.fighters[1 - q.p], near = Math.abs(o.x - f.x) < 190 ? 34 : 0, [x, y] = app.R.place(f.x - f.facing * near, f.y + f.char.size[1] + 20); c.n.style.left = (x * 100).toFixed(1) + '%'; c.n.style.top = `calc(var(--gh) * ${Math.max(wordT > 0 || q.id === 'brown' ? (document.documentElement.classList.contains('is-tall') ? 0.52 : 0.47) : 0.3, Math.min(0.8, y)).toFixed(3)})`; spell(q.p, 0);
    }
  }
  function spell(p, dt) { const c = cries[p]; let new1 = false; for (const w of c.wait) w[0] -= dt; while (c.wait.length && c.wait[0][0] <= 0) { const [, text, big] = c.wait.shift(), s = document.createElement('span'); s.textContent = text; if (big) s.className = 'is-big'; c.n.append(s); new1 = true; c.t = c.wait.length ? 9 : text.endsWith('!') ? 0.75 : 2; } if (new1) wide(p); }
  node.querySelector('[data-act]').addEventListener('click', () => act('pause')); let wordT = 0, hitT = [0, 0], handT = 0, first = true;
  const say = (a, b = '', time = 1.1) => { setText(big, a); setText(small, b); words.classList.remove('is-on'); void words.offsetWidth; words.classList.add('is-on'); wordT = time; };
  /* the thumb: a stick on the left, buttons on the right. A finger may slide from one button to the next. */
  const stick = q('.bb-stick'), nub = stick.querySelector('i'), holds = new Map(); let thumb = null;
  const lean = (e) => { const r = stick.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, l = Math.max(1, Math.hypot(x, y)), t = app.input.touch; t.x = Math.abs(x) > 0.28 ? Math.sign(x) : 0; t.down = y > 0.42; t.up = y < -0.5; nub.style.transform = `translate(${x / l * 60}%,${y / l * 60}%)`; };
  stick.addEventListener('pointerdown', (e) => { thumb = e.pointerId; try { stick.setPointerCapture(thumb); } catch { /* a made-up finger */ } lean(e); }); stick.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) lean(e); }); const off = (e) => { if (e.pointerId !== thumb) return; thumb = null; app.input.touch.x = 0; app.input.touch.down = app.input.touch.up = false; nub.style.transform = ''; }; for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, off);
  const press = () => { const t = app.input.touch, on = new Set(holds.values()); for (const k of ['fling', 'blast', 'grab', 'block']) t[k] = on.has(k) || (on.has('both') && (k === 'fling' || k === 'blast')); for (const b of all('[data-hold]')) setOn(b, 'on', on.has(b.dataset.hold)); };
  const under = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest ? b.closest('[data-hold]')?.dataset.hold : ''; }, keysBox = q('.bb-keys');
  keysBox.addEventListener('pointerdown', (e) => { const k = under(e); if (k) { holds.set(e.pointerId, k); if (e.target.releasePointerCapture) try { e.target.releasePointerCapture(e.pointerId); } catch { /* it had none */ } press(); } }); window.addEventListener('pointermove', (e) => { if (!holds.has(e.pointerId)) return; const k = under(e); if (k && holds.get(e.pointerId) !== k) { holds.set(e.pointerId, k); press(); } }); for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (holds.delete(e.pointerId)) press(); });
  return {
    node, say, cry,
    setGame(g) { S.forEach((s, p) => { setText(s.name, CAST_BY_ID[g.fighters[p]].name + (g.mode === 'one' && p ? ` (${CPUS[app.auto || g.cpu].name})` : '')); s.c = s.m = s.l = s.b = -1; s.did = ''; s.loadBox.classList.remove('is-pop', 'is-no'); }); first = true; handT = 0; wordT = 0; words.classList.remove('is-on'); hits.forEach((h) => h.classList.remove('is-on')); for (const c of cries) { c.t = 0; c.wait.length = 0; c.n.classList.remove('is-on'); } setHidden(hands, true); holds.clear(); thumb = null; this.hands(); },
    /** which hands are shown; also when somebody changes from mouse to finger */
    hands() { const g = app.game, t = coarse() && g && g.mode === 'one' && !app.auto; setHidden(pad, !t); if (!hands.hidden) this.help(); },
    help() { const two = app.game.mode === 'two'; hands.innerHTML = (two ? [0, 1] : [0]).map((p) => `<p class="is-p${p}">${two ? `<b>Player ${p + 1}</b>` : ''}${howTo(p, two)}</p>`).join('') + `<p>${tipLine(0, two)}</p>`; },
    hear(events, b) {
      for (const e of events) {
        if (e.type === 'round') { say(e.n >= 3 ? 'Last round' : `Round ${e.n}`, 'Whoever is more covered loses', 1.3); if (first && b.round === 1 && !app.auto) { first = false; handT = 6 + 1.5; setHidden(hands, false); this.help(); } }
        else if (e.type === 'fight') say('Let it go!', '', 0.7); else if (e.type === 'broken') say('Guard broken!', '', 0.9); else if (e.type === 'sudden') say('Still even', 'The next one to be hit loses', 1.4); else if (e.type === 'escape') say('Wriggled out', '', 0.7);
        else if (e.type === 'act' && e.move === 'brown') say('Code Brown!', '', 1.2);
        else if (e.type === 'hit' && e.combo > 1) note(e.by, `${e.combo} hits`, 1);
        else if (e.type === 'loaded') flick(S[e.p].loadBox, 'is-pop'); else if (e.type === 'move' && e.move === 'dry') flick(S[e.p].loadBox, 'is-no');
        else if (e.type === 'parry') note(e.p, 'Parry!', 1, true);
        else if (e.type === 'move' && e.move !== 'dry') S[e.p].did = e.move;
        else if (e.type === 'block' && e.first && !b.cpu[e.p] && MOVES[e.move].load === undefined) note(e.p, 'Your turn!', 0.6);
        else if (e.type === 'over') { const w = e.winner; say(e.how === 'covered' ? 'Covered!' : w < 0 ? 'Even!' : 'Time!', w < 0 ? 'Nobody gets it' : `${CAST_BY_ID[b.fighters[w].char.id].name} takes the round`, 3); }
      }
    },
    /** every picture */
    paint(b, dt) {
      setText(clock, String(Math.ceil(b.clock))); setOn(clock, 'is-low', b.clock < 10 && b.state === 'fight');
      b.fighters.forEach((f, p) => { const s = S[p], c = Math.round(f.cover), m = Math.round(f.meter); if (c !== s.c) { s.c = c; setText(s.num, String(c)); s.fill.style.transform = `scaleX(${f.cover / 100})`; setOn(s.bar, 'is-bad', c >= 75); } { const l = Math.floor(f.load * 50); if (l !== s.l) { s.l = l; s.load.style.transform = `scaleX(${f.load})`; setOn(s.loadBox, 'is-full', f.load >= 1); setText(s.loadWord, f.load >= 1 ? 'Blast ready' : 'loading'); if (!p) setOn(blastKey, 'is-empty', f.load < 1); } } { const u = f.stale[f.last] || 0, l = u >= 1.9 || f.weary ? Math.round(u * 8) : 0; if (l !== s.b || s.was !== s.did) { s.b = l; s.was = s.did; setOn(s.tire, 'is-on', l > 0); setOn(s.tire, 'is-tired', f.weary > 0); if (l) { s.breath.style.transform = `scaleX(${Math.max(0.06, 1 - u / (RULES.staleFree + RULES.staleMax)).toFixed(2)})`; const t = (TIRES[s.did] || s.did) === f.last ? s.did : f.last; setText(s.tireWord, MOVES[t] ? MOVES[t].name + (f.weary ? ': tired' : '') : ''); } if (!p) for (const k of ['fling', 'blast', 'grab']) setOn(keyOf[k], 'is-tired', f.weary > 0 && GROUP[f.last] === k); } } if (m !== s.m) { s.m = m; s.gut.style.transform = `scaleX(${m / 100})`; setOn(s.gutBox, 'is-full', m >= RULES.meterMax); if (!p) setHidden(both, m < RULES.meterMax); } s.wins.forEach((u, i) => setOn(u, 'is-on', f.wins > i)); });
      if (wordT > 0 && (wordT -= dt) <= 0) words.classList.remove('is-on'); for (let p = 0; p < 2; p++) if (cries[p].t > 0) { if (cries[p].wait.length) spell(p, dt); if ((cries[p].t -= dt) <= 0) setOn(cries[p].n, 'is-on', false); } for (let p = 0; p < 2; p++) if (hitT[p] > 0 && (hitT[p] -= dt) <= 0) setOn(hits[p], 'is-on', false); if (handT > 0 && (handT -= dt) <= 0) setHidden(hands, true);
    },
  };
}
