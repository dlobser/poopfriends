// Before a race: who runs, how sharp the computer is (one player), and which song. A fun run is one friend and a song. Two players choose with their own keys or the mouse in turn.
import { ANIMALS, ANIMAL_IDS, SONGS, SONG_IDS } from '../core/catalog.js';
import { el, btn, num, clamp, cap, coarse, setText, setOn, setHidden } from './dom.js';
import { PAD } from './keys.js';
import { caps } from './screens.js';
import { fillPics, setPic, picTag, ROLL } from './art.js';

const COLS = 4, SHARP = [['Dozy', 'trips a lot'], ['Awake', 'knows the way'], ['Bursting', 'really has to go']], HARD = ['', 'easy', 'middling', 'hard'];
const card = (p) => `<div class="ru-friend pf-slab is-p${p}" data-card="${p}"><header class="pf-plate"></header><i class="ru-pic"></i><h2></h2></div>`;

export function createSetup(app, keys, go, pads) {
  const node = el(`<section class="ru-screen ru-setup"><h1 class="pf-plate big"></h1>${card(0)}
    <div class="ru-setup-mid pf-slab"><div class="ru-pick">${ANIMAL_IDS.map((a) => `<button type="button" class="pf-item" data-animal="${a}" aria-label="${ANIMALS[a].name}, ${ANIMALS[a].animal}">${picTag('face.' + a)}<b>${ANIMALS[a].name}</b><u>1</u><s>2</s></button>`).join('')}</div>
      <p class="ru-line"></p><div class="ru-sharp"><h3>The other runner is...</h3><div class="ru-seg pf-seg" role="group" aria-label="The other runner">${SHARP.map(([a, b], i) => `<button type="button" class="pf-btn" data-cpu="${i + 1}">${a}<small>${b}</small></button>`).join('')}</div></div></div>
    ${card(1)}
    <div class="ru-songs">${SONG_IDS.map((id, i) => `<button type="button" class="pf-item" data-song="${id}"><b>${SONGS[id].name}</b><small>${SONGS[id].text}</small><span class="ru-hard" aria-label="${HARD[SONGS[id].level]}">${'<i></i>'.repeat(3)}</span><em></em><kbd class="pf-key">${i + 1}</kbd></button>`).join('')}</div>
    <div class="pf-row ru-foot">${btn('title', 'Back')}${btn('go', 'Run!', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], cards = all('[data-card]'), animals = all('[data-animal]'), songs = all('[data-song]'), sharp = all('[data-cpu]'), line = q('.ru-line');
  songs.forEach((b) => b.querySelectorAll('.ru-hard i').forEach((d, i) => d.classList.toggle('is-on', i < SONGS[b.dataset.song].level)));
  let two = false, solo = false, pick = ['rabbit', 'cow'], turn = 0, ready = [false, false], song = SONG_IDS[0], cpu = 1;
  const sound = (n, o) => { if (app.audio && app.audio.play) app.audio.play(n, o); }, soon = () => { if (app.audio && app.audio.prepare) app.audio.prepare(song); };

  function paint() {
    setOn(node, 'is-two', two); setText(q('h1'), two ? 'A friend each, and a song' : solo ? 'Fun Run' : 'Pick a friend and a song');
    for (const p of [0, 1]) { const A = ANIMALS[pick[p]], c = cards[p]; setHidden(c, !two && p === 1); setOn(c, 'is-ready', two && ready[p]); setText(c.querySelector('header'), two ? `Player ${p + 1}${ready[p] ? ' is ready' : ''}` : ''); setPic(c.querySelector('.ru-pic'), 'face.' + pick[p]); setText(c.querySelector('h2'), A.name); }
    for (const b of animals) { setOn(b, 'is-one', b.dataset.animal === pick[0]); setOn(b, 'on', !two && b.dataset.animal === pick[0]); setOn(b, 'is-two', two && b.dataset.animal === pick[1]); }
    const k = (p, a) => cap(keys.of(p, a)), held = (p) => pads.on(p, true) || (p === 1 && pads.count === 1 && ready[0]);
    line.innerHTML = two ? [0, 1].map((p) => `<span class="is-p${p}"><b>Player ${p + 1}</b> ${held(p) ? `${caps(keys, PAD, 'up')} choose, ${cap('A')} ready` : `${k(p, 'up')}${k(p, 'down')}${k(p, 'drop')}${k(p, 'boost')} choose, ${k(p, 'jump')} ready`}</span>`).join('') + (pads.count ? `<span>${cap('LB')}${cap('RB')} song, ${cap('Start')} run, ${cap('B')} back</span>` : '') : solo ? 'Just you. Nobody to beat. Pick a friend and a song.' : '';
    setHidden(line, !solo && (!two || (coarse() && !pads.count))); setHidden(q('.ru-sharp'), two || solo); setOn(node, 'is-solo', solo); setOn(node, 'is-keys', !coarse() && !pads.using);
    for (const b of sharp) { setOn(b, 'on', +b.dataset.cpu === cpu); b.setAttribute('aria-pressed', +b.dataset.cpu === cpu); }
    for (const b of songs) { const B = (app.save && app.save.best && app.save.best[b.dataset.song]) || {}, won = clamp(num(B.won), 0, 3), e = b.querySelector('em'), html = solo ? (num((B.solo || {}).score) > 0 ? `${ROLL}<span>best ${Math.round(B.solo.score)}</span>` : '') : !two && won ? `${ROLL}<span>beat ${SHARP[won - 1][0]}</span>` : ''; setOn(b, 'on', b.dataset.song === song); if (e._h !== html) { e._h = html; e.innerHTML = html; } }
  }
  function choose(p, a) { if (!ANIMALS[a]) return; pick[p] = a; sound('yum', { step: ANIMAL_IDS.indexOf(a) }); paint(); }
  function chooseSong(id) { if (!SONGS[id] || id === song) return; song = id; soon(); sound('note', { step: SONG_IDS.indexOf(id) * 2 }); paint(); }
  function move(p, dx, dy) { if (ready[p]) return; const n = ANIMAL_IDS.length, i = Math.max(0, ANIMAL_IDS.indexOf(pick[p])), rows = Math.ceil(n / COLS), c = (i % COLS + dx + COLS) % COLS, r = (Math.floor(i / COLS) + dy + rows) % rows; choose(p, ANIMAL_IDS[Math.min(n - 1, r * COLS + c)]); }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-animal]'), s = e.target.closest('[data-song]'), l = e.target.closest('[data-cpu]'), c = two && e.target.closest('[data-card]');
    if (b) { if (two) { ready[turn] = false; choose(turn, b.dataset.animal); turn = 1 - turn; } else choose(0, b.dataset.animal); }
    else if (s) chooseSong(s.dataset.song); else if (l) { cpu = +l.dataset.cpu; paint(); } else if (c) { turn = +c.dataset.card; ready[turn] = false; paint(); }
  });
  keys.onChange(() => { if (!node.hidden) paint(); });
  return {
    node, back: 'title', primary: 'go',
    enter(d) {
      const s = (app.save && app.save.last) || {}; if (d && d.mode) { two = d.mode === 'two'; solo = d.mode === 'solo'; } pick = [ANIMALS[s.friend] ? s.friend : 'rabbit', ANIMALS[s.friend2] ? s.friend2 : 'cow']; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]);
      if (SONGS[s.song]) song = s.song; cpu = clamp(num(s.cpu, 1), 1, 3) | 0; turn = 0; ready = [false, false]; fillPics(node); paint(); soon();
    },
    repaint: paint, get two() { return two; },
    /** Two players: a controller's button (one player's menu is steered by the mark, like the others). Each has their own friend to move. With only one controller it chooses for player 1, and once that is settled for player 2, unless the keyboard does. */
    pad(name, c) {
      const one = pads.count < 2, p = one ? +ready[0] : Math.min(c, 1), D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[name], s = { lb: -1, lt: -1, rb: 1, rt: 1 }[name], n = SONG_IDS.length;
      if (D) move(p, ...D); else if (s) chooseSong(SONG_IDS[(SONG_IDS.indexOf(song) + s + n) % n]);
      else if (name === 'start') go('go');
      else if (name === 'a') { ready[p] = true; sound('land'); paint(); if (ready[0] && ready[1]) go('go'); }
      else if (name === 'b') { if (one ? ready[0] : ready[p]) { if (one) ready = [false, false]; else ready[p] = false; sound('lane'); paint(); } else go('title'); }
    },
    /** what to start */
    get choice() { return two ? { mode: 'two', friends: pick.slice(), cpu: 0, song } : solo ? { mode: 'solo', friends: [pick[0]], song } : { mode: 'one', friends: [pick[0]], cpu, song }; },
    key(e) {
      const d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (d && SONG_IDS[d[1] - 1]) { chooseSong(SONG_IDS[d[1] - 1]); return true; }
      const k = keys.find(e.code); if (!k) return false; const p = two ? k.set : 0; if (p > 1) return false;
      const D = { drop: [-1, 0], boost: [1, 0], up: [0, -1], down: [0, 1] }[k.act];
      if (D) move(p, ...D); else if (!e.repeat) { if (!two) { go('go'); return true; } ready[p] = !ready[p]; sound(ready[p] ? 'land' : 'lane'); paint(); if (ready[0] && ready[1]) go('go'); }
      return true;
    },
  };
}
