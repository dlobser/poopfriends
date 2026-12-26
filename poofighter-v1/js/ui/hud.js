// The in-match HUD. update() runs every frame: it compares with what it last wrote and touches the DOM
// only on a change. Bars and sweeps are transforms.
import { CAST, FOOD_BY_ID } from '../core/catalog.js';
import { el, ART, cap, num, clamp01, rgb, TOILET } from './dom.js';

const CHIPS = [
  ['buried', 'BURIED', (p) => p.buried >= 1], ['squash', 'FLAT', (p) => p.squash > 0], ['stun', 'DIZZY', (p) => p.stun > 0],
  ['gross', 'GASSED', (p) => p.gross > 0], ['slime', 'SLIMED', (p) => p.slime > 0.15], ['stuck', 'STUCK', (p) => p.stuck > 0.5],
];
const MAX_CHIPS = 2, SWEEP = 40, FACE_HOLD = 0.22;
const FACE = { hit: 'hit', stun: 'stun', buried: 'buried', squashed: 'squashed', slip: 'slip', eat: 'eat', win: 'win', lose: 'lose',
  strain: 'strain', lob: 'strain', squat: 'strain', slam: 'strain' };

function createPanel(i) {
  const node = el(`<div class="pf-pan pf-p${i}">
    <div class="pf-pan-face"><canvas width="168" height="168"></canvas></div>
    <div class="pf-pan-col">
      <div class="pf-pan-top"><b></b><span class="pf-chips">${CHIPS.map((c) => `<i class="pf-chip pf-chip-${c[0]}" hidden>${c[1]}</i>`).join('')}</span></div>
      <div class="pf-log"><div class="pf-log-track"><i></i></div>${TOILET}</div>
      <div class="pf-pan-low"><div class="pf-gut"><div class="pf-gut-slots"></div><em>Empty! Go eat!</em></div>
        <div class="pf-pow"><span data-slot="0"></span><span data-slot="1"></span></div></div>
    </div>
    <div class="pf-pan-score">0</div></div>`);
  const q = (s) => node.querySelector(s);
  const face = q('canvas'), name = q('.pf-pan-top b'), chips = [...node.querySelectorAll('.pf-chip')];
  const log = q('.pf-log-track i'), slotsEl = q('.pf-gut-slots'), gutEl = q('.pf-gut'), scoreEl = q('.pf-pan-score');
  const pow = [...node.querySelectorAll('.pf-pow span')].map((n) => ({ n, shade: null, sec: null, cd: 1, step: -1, secs: -1 }));
  const chipOn = CHIPS.map(() => false);
  let slots = [], charId = '', score = -1, logStep = -1, lead = null, empty = null, pose = '', faceT = 0;

  function setChar(c) {
    charId = c.id;
    name.textContent = c.name;
    slotsEl.innerHTML = '';
    slots = Array.from({ length: Math.max(1, c.gut | 0) }, (_, k) => {
      const n = el(`<span class="pf-slot"><canvas width="72" height="72"></canvas>${k ? '' : '<canvas width="72" height="72"></canvas>'}<i></i></span>`);
      slotsEl.append(n);
      return { n, pics: n.querySelectorAll('canvas'), used: n.querySelector('i'), food: null, step: -1 };
    });
    pow.forEach((b, k) => {
      const a = c.abilities[k];
      b.n.innerHTML = `${cap(i, k ? 'b' : 'a')}<b>${a.name}</b><i></i><em></em>`;
      b.shade = b.n.querySelector('i'); b.sec = b.n.querySelector('em');
      b.cd = a.cd || 1; b.step = -1; b.secs = -1;
      b.n.classList.add('is-ready');
    });
    pose = ''; faceT = 0;
  }

  function setSlot(s, load, front) {
    const food = load ? load.food : '';
    if (s.food !== food) {
      s.food = food;
      s.n.classList.toggle('is-full', !!load);
      if (load) {
        ART.food(s.pics[0], food);
        if (front) ART.poo(s.pics[1], load.poo, load.color);
        const f = FOOD_BY_ID[food];
        s.n.style.setProperty('--c', rgb((f && f.color) || load.color || [0.4, 0.3, 0.2]));
      }
    }
    const step = load && front ? Math.round((1 - clamp01(num(load.left, 1))) * SWEEP) : 0;
    if (s.step !== step) { s.step = step; s.used.style.transform = `scaleY(${step / SWEEP})`; }
  }

  return {
    node,
    reset() { charId = ''; score = -1; },
    update(p, target, isLead, dt) {
      const c = p.char || CAST[i];
      if (c.id !== charId) setChar(c);

      faceT -= dt;
      const want = FACE[p.pose] || 'idle';
      if (want !== pose && faceT <= 0) {
        pose = want; faceT = FACE_HOLD;
        ART.portrait(face, c.id, { pose, facing: i ? -1 : 1, bg: true });
      }

      // the tiny nudge keeps 11.9999999 from showing as 11
      const sc = Math.floor(num(p.score) + 1e-6);
      if (sc !== score) {
        const up = sc > score && score >= 0;
        score = sc;
        scoreEl.textContent = sc;
        if (up && scoreEl.animate) scoreEl.animate([{ transform: 'scale(1.45) rotate(-6deg)' }, { transform: 'scale(.94)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }
      const ls = Math.round(clamp01(num(p.score) / target) * 200);
      if (ls !== logStep) { logStep = ls; log.style.transform = `translateX(${ls / 2 - 100}%)`; }
      if (isLead !== lead) { lead = isLead; node.classList.toggle('is-lead', isLead); }

      let on = 0;
      for (let k = 0; k < CHIPS.length; k++) {
        const v = on < MAX_CHIPS && !!CHIPS[k][2](p);
        if (v) on++;
        if (v !== chipOn[k]) { chipOn[k] = v; chips[k].hidden = !v; }
      }

      const gut = p.gut || [];
      for (let k = 0; k < slots.length; k++) setSlot(slots[k], gut[k], k === 0);
      const e = gut.length === 0;
      if (e !== empty) { empty = e; gutEl.classList.toggle('is-empty', e); }

      for (let k = 0; k < 2; k++) {
        const b = pow[k], left = Math.max(0, num(p.cd && p.cd[k])), step = Math.ceil(clamp01(left / b.cd) * SWEEP), secs = Math.ceil(left);
        if (step !== b.step) {
          if (step === 0 || b.step <= 0) b.n.classList.toggle('is-ready', step === 0);
          b.step = step;
          b.shade.style.transform = `scaleY(${step / SWEEP})`;
        }
        if (secs !== b.secs) { b.secs = secs; b.sec.textContent = secs || ''; }
      }
    },
  };
}

export function createHud(app, act) {
  const node = el(`<div class="pf-hud" hidden>
    <div class="pf-goal"><small>First to</small><b></b><em hidden>Match point!</em></div>
    <button tabindex="-1" class="pf-pausebtn" aria-label="Pause"><i></i><i></i></button>
    <div class="pf-count"></div>
    <div class="pf-help"></div></div>`);
  const panels = [createPanel(0), createPanel(1)];
  node.prepend(panels[0].node, panels[1].node);
  const goal = node.querySelector('.pf-goal b'), mpEl = node.querySelector('.pf-goal em'), count = node.querySelector('.pf-count'), help = node.querySelector('.pf-help');
  node.querySelector('.pf-pausebtn').addEventListener('click', () => act('pause'));
  let target = -1, mp = false, n = -1, said = '', matches = 0, helpOn = false;

  function shout(text, ms, cls = '') {
    count.textContent = text;
    count.className = 'pf-count ' + cls;
    if (count.animate) {
      count.animate([{ transform: 'scale(2.200) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: 0.2 },
        { transform: 'scale(1)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.03)', opacity: 1, offset: 0.8 }, { transform: 'scale(.7)', opacity: 0 }],
      { duration: ms, easing: 'ease-out' });
    }
  }
  /** Which keys do what, during the first two matches only. */
  function setHelp(on) {
    if (on === helpOn) return;
    helpOn = on;
    help.classList.toggle('is-on', on);
  }

  return {
    node,
    /** a new match */
    begin(state) {
      panels.forEach((p) => p.reset());
      n = -1; said = '';
      matches++;
      help.innerHTML = [0, 1].map((i) => (state.players && state.players[i] && state.players[i].cpu ? '<span></span>'
        : `<span class="pf-p${i}">${cap(i, 'left')}${cap(i, 'right')} run ${cap(i, 'up')} jump ${cap(i, 'poop')} <b>poop</b><br>Eat first. Then turn your back on them.</span>`)).join('');
    },
    update(state, dt) {
      const t = Math.max(1, num(state.target, 100));
      if (t !== target) { target = t; goal.textContent = t; }
      const P = state.players;
      if (P && P[0] && P[1]) for (let i = 0; i < 2; i++) panels[i].update(P[i], t, state.lead === i, dt);
      const m = !!state.matchPoint && state.phase === 'play';
      if (m !== mp) { mp = m; mpEl.hidden = !m; node.classList.toggle('is-mp', m); }

      if (state.phase === 'intro' && state.count !== n && state.count != null) {
        n = state.count;
        if (n > 0) shout(n, 900); else shout('POOP!', 1100, 'is-go');
      }
      if (state.phase === 'over' && said !== 'over') {
        said = 'over';
        shout('FLUSHED!', 2400, `is-go pf-p${state.winner === 1 ? 1 : 0}`);
      }
      setHelp(matches <= 2 && (state.phase === 'intro' || (state.phase === 'play' && num(state.time) < 5)));
    },
  };
}
