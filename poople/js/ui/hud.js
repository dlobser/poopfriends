// The HUD: a plate under everybody (name, points), the stack's count with the price list under it, the gamble when there is one, whose turn it is, and the two
// buttons. It reads stage.show and the match, and touches the DOM only when something changed (HEAT).
import { LAY, VIEW, DARES, FACES, SETS, TEMPERS, COLORS, spots } from '../core/catalog.js';
import { el, coarse, setText, setHidden, setOn, ICON } from './dom.js';
import { friendName, setFace, cutout } from './art.js';

/** a chance in plain words */
const PLAIN = [[1 / 11, '1 in 11'], [1 / 6, '1 in 6'], [0.3, '3 in 10'], [0.4, '4 in 10'], [0.5, 'half the time'], [0.6, '6 in 10'], [2 / 3, '2 in 3'], [0.7, '7 in 10']];
export const inWords = (p) => { const [v, s] = PLAIN.reduce((a, b) => (Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a)); return Math.abs(v - p) < 0.004 ? s : 'about ' + s; };
/** 'touch' | 'pad' | 'keys' */
export const hand = () => { const P = window.pfPad, n = P ? P.connected : 0; return n && P.active ? 'pad' : coarse() ? 'touch' : 'keys'; };
export const CAPS = { pad: ['A', 'B'], keys: ['Space', 'K'], touch: ['', ''] };
const lumps = (n) => `${n} lump${n === 1 ? '' : 's'}`, dice = (n) => (n === 1 ? 'one die' : ['', '', 'two', 'three', 'four', 'five'][n] + ' dice');
/** what a gamble is, in a line */
export function tale(o) {
  const f = FACES[o.face];
  return { squeeze: `Two ${f.many}. Roll the other ${dice(o.roll)} once for a third.`, push: `Three ${f.many}. Roll the other two once for a fourth.`, swat: `${['', '', 'Two', 'Three', 'Four'][o.roll]} flies on the stack. Roll them once: no fly may come back.`, buffet: `Five different. Roll all five once: one must be the missing ${f.name}.` }[o.kind];
}
export function createHud(app, act) {
  const node = el(`<div class="pp-hud" hidden><div class="pp-tags"></div><div class="pp-mid"></div>
    <div class="pp-count"><b>0</b><span>on the stack</span></div><div class="pp-list pf-slab">${FACES.map((f, i) => `<div><i data-cut="${f.id}"></i><b>${f.one || ''}</b><em>${SETS[i] ? 'three: ' + SETS[i] : 'trouble'}</em></div>`).join('')}</div>
    <div class="pp-offer pf-slab" hidden><h2 class="pf-plate yel"></h2><div class="pp-odds"><i class="pp-gauge"><i class="pp-face"></i></i><div><b></b><span></span></div></div><p class="pp-tale"></p><p class="pp-win"></p><p class="pp-lose"></p></div>
    <div class="pp-pass pf-slab" hidden><i class="pp-pic"></i><div><small></small><b></b><span></span></div></div>
    <div class="pp-go"><button type="button" tabindex="-1" class="pf-btn" data-press="keep"><span><b></b><kbd class="pf-key"></kbd></span><small></small></button><button type="button" tabindex="-1" class="pf-btn pink" data-press="go"><span><b></b><kbd class="pf-key"></kbd></span><small></small></button></div>
    <button type="button" tabindex="-1" class="pf-btn icon pp-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button></div>`);
  const q = (s) => node.querySelector(s), tags = q('.pp-tags'), mid = q('.pp-mid'), count = q('.pp-count'), list = q('.pp-list'), offer = q('.pp-offer'), pass = q('.pp-pass'), go = q('.pp-go'), [keepB, rollB] = go.children, pause = q('.pp-pausebtn'); let game = null, plates = [], key = '', shown = null, shake = 0;
  pause.addEventListener('click', () => act('pause')); go.addEventListener('click', (e) => { const b = e.target.closest('[data-press]'); if (b) app.press(b.dataset.press); });
  const at = (n, x, y, more = '') => { n.style.cssText = `left:calc(var(--s)*${x.toFixed(1)});top:calc(var(--s)*${y.toFixed(1)});${more}`; }, C = 'transform:translate(-50%,-50%);';
  function place() {
    if (!game) return; const z = LAY.z, X = (x) => LAY.x + x * z, Y = (y) => LAY.y + y * z, R = LAY.room, up = LAY.upright, sat = spots(game.seats.length, up); node.style.setProperty('--f', `calc(var(--s) * ${(z * (up ? 1.18 : 1)).toFixed(3)})`);
    plates.forEach((t, p) => at(t, X(sat[p].x), Y(sat[p].y + 24 * Math.max(1, sat[p].k)), `${C}--k:${Math.max(0.94, Math.min(1.25, sat[p].k)).toFixed(2)};--c:rgb(${COLORS[p]});max-width:calc(var(--s)*${((sat[p].w - 4) * z).toFixed(0)})`));
    at(pause, up ? VIEW.w - 50 : X(R.W) - 44, up ? 44 : Y(44), C); at(mid, up ? 24 : X(18), up ? 44 : Y(44), 'transform:translate(0,-50%);'); at(count, X(R.card[0]), Y(up ? 610 : 172), C); at(list, X(R.card[0]), Y(up ? 850 : 366), C); at(offer, X(R.card[0]), Y(up ? 800 : 330), C + `width:calc(var(--s)*${((up ? 344 : 272) * z).toFixed(0)})`); at(pass, X(up ? 450 : R.lid[0] - 70), Y(up ? 640 : 205), C);
    if (up) at(go, VIEW.w / 2, (Y(R.H) + VIEW.h) / 2 - 4, C + `width:calc(var(--s)*${VIEW.w - 40});height:calc(var(--s)*${Math.min(230, VIEW.h - Y(R.H) - 40).toFixed(0)})`); else at(go, X(R.buttons[0]), Y(R.buttons[1]), C + `width:calc(var(--s)*${(580 * z).toFixed(0)});height:calc(var(--s)*${(88 * z).toFixed(0)})`);
  }
  const button = (b, label, small, capText, on) => { setText(b.querySelector('b'), label); setText(b.querySelector('small'), small); const k = b.querySelector('kbd'); setText(k, capText); setHidden(k, !capText); if (b.disabled === on) b.disabled = !on; };
  function paint() {
    const r = app.run, s = app.stage; if (!game || !r || !s) return; const S = s.show, c = S.cur, seat = game.seats[c], mine = !app.bots[c], free = mine && !s.busy && r.phase !== 'over', off = r.phase === 'rolloff', o = !s.busy || S.offer ? S.offer : null, h = hand(), K = CAPS[h], k = [S.rev, s.busy, r.phase, h, c, r.stack].join(); if (k === key) return; key = k;
    const lead = Math.max(...S.bank); plates.forEach((t, p) => { setText(t.lastElementChild, String(S.bank[p])); setOn(t, 'is-cur', p === c); setOn(t, 'is-lead', S.bank[p] === lead && lead > 0); });
    setText(mid, S.over ? `${friendName(seat.f)} wins` : S.off ? 'Roll-off: most lumps wins' : S.last ? `Last round: beat ${lead}` : `First to ${r.target}`); setText(count.firstElementChild, String(S.stack)); setText(count.lastElementChild, S.floor ? `on the stack, ${S.floor} on the floor` : 'on the stack'); const quiet = !!o || S.over || S.loud; setHidden(count, quiet); setHidden(list, quiet);
    if (o && shown !== o) {
      shown = o; const D = DARES[o.kind]; setText(offer.querySelector('h2'), D.name); const g = offer.querySelector('.pp-gauge'); g.style.setProperty('--p', o.p.toFixed(3)); const face = offer.querySelector('.pp-face'); face.textContent = ''; face.append(cutout(app, FACES[o.face].id)); setText(offer.querySelector('.pp-odds b'), inWords(o.p)); setText(offer.querySelector('.pp-odds span'), `it works (${Math.round(o.p * 100)}%)`); setText(offer.querySelector('.pp-tale'), tale(o)); setText(offer.querySelector('.pp-win'), `If it does: +${o.win}${o.wins ? `, or +${o.wins[1]} with a fifth,` : ''} and all five dice again.`); setText(offer.querySelector('.pp-lose'), r.stack ? `If not: all ${lumps(r.stack)} fall.` : 'If not: this turn is over.');
    } setHidden(offer, !o); if (!o) shown = null;
    const asking = S.start && !s.busy && r.phase !== 'over'; setHidden(pass, !asking || (!mine && !off)); if (asking) { setFace(app, pass.firstElementChild, seat.f, 200); setText(pass.querySelector('small'), game.people > 1 && mine ? 'Pass it to' : mine ? 'Your turn' : 'Now'); setText(pass.querySelector('b'), friendName(seat.f)); setText(pass.querySelector('span'), off ? 'One roll. Most lumps wins.' : S.last ? `Last turn: ${S.need} to draw level, ${S.need + 1} to win.` : S.floor ? `${lumps(S.floor)} on the floor: the first good roll scoops them up.` : `${S.bank[c]} of ${r.target}`); }
    setOn(go, 'is-idle', !mine);
    if (S.over) { button(rollB, `${friendName(seat.f)} wins!`, '', '', false); button(keepB, 'Keep', '', '', false); setOn(go, 'is-idle', true); }
    else if (!mine) { button(rollB, `${friendName(seat.f)} is ${o ? 'thinking hard' : 'playing'}`, TEMPERS[seat.who] ? `${TEMPERS[seat.who].name}: ${TEMPERS[seat.who].say}` : '', '', false); button(keepB, 'Keep', '', '', false); }
    else if (r.phase === 'offer' && o) { const D = DARES[o.kind]; button(rollB, D.yes, `${inWords(o.p)}: +${o.win}`, K[0], free); button(keepB, o.kind === 'swat' ? D.no : `${D.no} ${o.sure}`, o.kind === 'swat' ? `+${o.sure + o.eat}, but they eat ${o.eat}` : 'the sure thing', K[1], free); }
    else { const n = r.phase === 'start' || off ? 5 : r.left(), risk = r.risk(), short = r.phase === 'choose' && r.maynot(); button(rollB, 'Roll', off ? 'all five' : `${dice(n)}: poople ${inWords(risk)}`, K[0], free); button(keepB, short ? 'Keep' : r.phase === 'choose' ? `Keep ${r.stack}` : 'Keep', short ? `${r.need() - r.stack} short of a draw` : r.phase === 'choose' ? `that makes ${r.bank[c] + r.stack}` : 'nothing yet', K[1], free && r.phase === 'choose' && !short); }
  }
  return {
    node, place, hands() { key = ''; paint(); }, tick(dt) { if (shake > 0) { shake -= dt; if (shake <= 0) setOn(go, 'is-no', false); } paint(); },
    refused(how) { if (how !== 'keep') return; shake = 0.4; setOn(go, 'is-no', true); }, handle() { key = ''; },
    setGame(g) {
      if (!g || g === game) { key = ''; paint(); return; } game = g; game.people = g.seats.filter((s) => s.who === 'me').length; key = ''; shown = null; tags.textContent = ''; plates = g.seats.map((s) => { const t = el(`<div class="pp-tag"><b>${friendName(s.f)}</b><strong>0</strong></div>`); tags.append(t); return t; }); setOn(node, 'is-many', g.seats.length > 4);
      for (const n of node.querySelectorAll('[data-cut]')) if (!n.firstChild) n.append(cutout(app, n.dataset.cut)); place(); paint();
    },
  };
}
