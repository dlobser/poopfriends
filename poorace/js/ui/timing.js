// The timing check: sound and picture are late by a different amount on every phone and pair of headphones. It plays a beat, takes eight taps,
// and sets app.save.offset, the milliseconds main adds to the time of every press (a player who taps 60 late gets -60). A slider does it by hand.
// The beat and its clock are the audio module's own (startCheck, checkTime); with no sound it goes by the picture.
import { el, btn, num, clamp, coarse, safely, setText, ICON } from './dom.js';
import { offsetWords } from './screens.js';

const TAPS = 8, BEAT = 0.6, LEAD = 4, MAX = 300;
export function createTiming(app, pads) {
  const node = el(`<section class="ru-screen ru-timing"><div class="ru-panel pf-slab"><h1 class="pf-plate big yel">Timing check</h1><p class="ru-line"></p>
    <div class="ru-tapper" role="button" aria-label="Tap here on the beat"><i class="ru-bounce"></i><u></u></div><div class="ru-taps">${'<i></i>'.repeat(TAPS)}</div>
    <div class="ru-set"><b class="pf-label">By hand</b><button type="button" class="pf-btn icon" data-nudge="-5" aria-label="Earlier">${ICON.minus}</button><label><input class="pf-slider" type="range" min="${-MAX}" max="${MAX}" step="5" aria-label="Presses count earlier or later"></label><button type="button" class="pf-btn icon" data-nudge="5" aria-label="Later">${ICON.plus}</button></div><p class="ru-found"></p>
    <div class="pf-row wrap">${btn('taps', 'Start the beat', 'pink')}${btn('back', 'Done', 'mint')}</div></div></section>`);
  const q = (s) => node.querySelector(s), line = q('.ru-line'), found = q('.ru-found'), range = q('input'), ball = q('.ru-bounce'), dots = [...q('.ru-taps').children], go = q('[data-act=taps]');
  let on = false, own = 0, raf = 0, errs = [], lastAt = -1e9;
  const audio = () => app.audio || {}, offset = () => Math.round(num(app.save && app.save.offset));
  const clock = (stamp) => { const t = audio().checkTime ? safely(() => audio().checkTime(stamp), null) : null; if (typeof t === 'number') { own = 0; return t; } const now = stamp === undefined ? performance.now() : stamp; own ||= now + LEAD * BEAT * 1000; return (now - own) / 1000; };
  function paint(text) { const v = offset(); range.value = v; setText(found, `Presses count ${offsetWords(v)}.`); if (text) setText(line, text); dots.forEach((d, i) => d.classList.toggle('is-on', i < errs.length)); go.textContent = on ? 'Stop' : errs.length ? 'Once more' : 'Start the beat'; }
  function set(ms) { if (app.save) app.save.offset = clamp(Math.round(ms), -MAX, MAX); if (app.saveNow) app.saveNow(); }
  const HELLO = () => `Start the beat, then ${pads.using ? 'press A' : coarse() ? 'tap the drum' : 'press any key'} along with what you hear. Eight times.`;
  function frame() { if (!on) return; const t = clock() / BEAT, f = t - Math.floor(t); ball.style.transform = `translate(-50%,${(-260 * f * (1 - f)).toFixed(1)}%) scale(${f < 0.12 ? '1.18,.8' : '1'})`; raf = requestAnimationFrame(frame); }
  async function start() { errs = []; own = 0; on = true; paint('Listen. Four ticks, then join in on the thumps.'); if (audio().music) safely(() => audio().music('play')); if (audio().startCheck) { try { await audio().startCheck(); } catch { /* by the picture, then */ } } cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function stop() { on = false; cancelAnimationFrame(raf); if (audio().stopCheck) safely(() => audio().stopCheck()); ball.style.transform = ''; }
  function tap(stamp) {
    if (!on || stamp - lastAt < 180) return; const t = clock(stamp); if (t < -BEAT / 2) return; lastAt = stamp;
    errs.push(t - Math.round(t / BEAT) * BEAT); if (errs.length < TAPS) { paint('On the thump...'); return; }
    const s = errs.slice().sort((a, b) => a - b), mid = (s[TAPS / 2 - 1] + s[TAPS / 2]) / 2, spread = s[TAPS - 2] - s[1], ms = Math.round(mid * 1000 / 5) * 5; stop();
    if (spread > 0.16) { paint('Those were all over the place, so nothing was changed. Once more?'); return; }
    set(-ms); paint(ms ? `You heard it and tapped ${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}. That is taken care of now.` : 'Spot on. There is nothing to put right.');
  }
  q('.ru-tapper').addEventListener('pointerdown', (e) => tap(e.timeStamp || performance.now()));
  node.addEventListener('click', (e) => { const n = e.target.closest('[data-nudge]'); if (n) { set(offset() + +n.dataset.nudge); paint(); } if (e.target.closest('[data-act=taps]')) { if (on) { stop(); paint(HELLO()); } else start(); } });
  range.addEventListener('input', () => { set(+range.value); paint(); }); range.addEventListener('change', () => range.blur());
  return {
    node, back: 'back', get primary() { return on ? '' : 'back'; },
    repaint() { if (!on && !errs.length) paint(HELLO()); }, get tapping() { return on; }, tap,
    enter() { errs = []; on = false; paint(HELLO()); }, leave() { stop(); },
    /** while the beat goes every key is a tap */
    take(code, e) { if (!on || code === 'Escape') return false; if (!e.repeat) tap(e.timeStamp); return true; },
  };
}
