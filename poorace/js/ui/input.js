// Everything a hand does in a race, as app.press(p, key, timeStamp): the down edge only, with the moment it really happened, so that a press is
// judged by when it was made and not by when a frame got round to it. Keys come from index.js (main hands it every keydown), fingers it
// listens for itself. A key or a tap in the finish scene ends it (app.skip()).
//   One thumb, anywhere: tap = jump, swipe up / down = a lane, swipe right = blast off, swipe left = throw a poo.
//   As soon as the finger is WAY px from where it went down that is a swipe. If it has hardly moved (STILL px) after WAIT ms, or lifts, it is
//   a tap. In between it gets a little longer. Either way the game is told the moment the finger went DOWN.
import { num, safely } from './dom.js';

const WAY = 24, STILL = 7, WAIT = 60, LONG = 110;      // CSS px, CSS px, ms, ms: a finger that creeps is a swipe in its main direction after LONG
const LATE = 260;                                       // ms: a finger that was taken for a tap and then swipes after all still gets its swipe
const SKIP_WAIT = 700;                                  // ms of the finish scene before a key can end it: the hands are still playing when the race is over

export function createInput(app, keys) {
  let on = false, two = false, busySince = 0, lastSet = 2; const me = 0, T = new Map(), held = new Set();
  /** how often each player has done each thing: the help goes by it; and how far from the beat player one's presses were (seconds, late is more) */
  const did = [{}, {}], errs = [];
  const over = () => !!(app.stage && app.stage.state && app.stage.state.busy) && (!app.race || !app.race.state || app.race.state.phase === 'over');
  function press(p, key, stamp) {
    did[p][key] = (did[p][key] || 0) + 1; if (p === me && !two) note(stamp); if (app.press) safely(() => app.press(p, key, stamp));
  }
  function note(stamp) {
    const r = app.race, t = app.audio && app.audio.songTime ? safely(() => app.audio.songTime(stamp), null) : null, bpm = r && r.track && r.track.bpm; if (typeof t !== 'number' || !bpm || t < 0) return;
    const h = 30 / bpm, q = t + num(app.save && app.save.offset) / 1000, e = q - Math.round(q / h) * h; errs.push(e); if (errs.length > 200) errs.shift();
  }
  function skip() { if (busySince && performance.now() - busySince > SKIP_WAIT && app.skip) safely(() => app.skip()); }

  /* ---- keys: true = used */
  function key(e) {
    if (e.type === 'keyup') { const was = held.delete(e.code); return was; }
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return false; const k = keys.find(e.code);
    if (over()) { if (!e.repeat) skip(); return !!k || e.code === 'Space' || e.code === 'Enter'; }
    if (!k || (two && k.set > 1)) return false; if (e.repeat || held.has(e.code)) return true;
    held.add(e.code); lastSet = k.set; press(two ? k.set : me, k.act, e.timeStamp); return true;
  }

  /* ---- a thumb (or two: every finger is a gesture of its own) */
  const swipeOf = (dx, dy) => (Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : dx > 0 ? 'boost' : 'drop');
  function decide(f, act) { clearTimeout(f.timer); f.act = act; press(me, act, f.t0); }
  function wait(f) {
    if (f.act || !T.has(f.id)) return; const d = Math.hypot(f.x - f.x0, f.y - f.y0), age = performance.now() - f.t0;
    if (d <= STILL) decide(f, 'jump'); else if (age >= LONG - 2) decide(f, swipeOf(f.x - f.x0, f.y - f.y0)); else f.timer = setTimeout(() => wait(f), LONG - age);
  }
  function down(e) {
    if (!on || (e.target.closest && e.target.closest('button,a,input'))) return;
    if (over()) { skip(); return; } if (e.pointerType === 'mouse' || two) return;
    const f = { id: e.pointerId, t0: e.timeStamp || performance.now(), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, act: '', timer: 0 }; T.set(f.id, f); f.timer = setTimeout(() => wait(f), Math.max(0, WAIT - (performance.now() - f.t0)));
  }
  function move(e) {
    const f = T.get(e.pointerId); if (!f) return; if (f.act && f.act !== 'jump') return;
    const stamp = e.timeStamp || performance.now(), dx = e.clientX - f.x0, dy = e.clientY - f.y0; f.x = e.clientX; f.y = e.clientY;
    if (f.act === 'jump' && f.set !== undefined) { const w = f.set; if (Math.hypot(f.x - w[0], f.y - w[1]) < STILL) { f.set = [f.x, f.y, stamp]; } }       // where it was when it last stood still
    if (Math.hypot(dx, dy) < WAY) { if (f.act === 'jump' && f.set === undefined) f.set = [f.x, f.y, stamp]; return; }
    if (!f.act) decide(f, swipeOf(dx, dy)); else if (stamp - f.t0 < LATE) { const from = f.set ? f.set[2] : stamp; f.act = 'both'; press(me, swipeOf(dx, dy), from); }
  }
  function up(e, cancel) {
    const f = T.get(e.pointerId); if (!f) return; T.delete(f.id); clearTimeout(f.timer); if (f.act || cancel || !on || over()) return;
    f.x = e.clientX; f.y = e.clientY; const dx = f.x - f.x0, dy = f.y - f.y0; decide(f, Math.hypot(dx, dy) > WAY / 2 ? swipeOf(dx, dy) : 'jump');
  }
  function release() { held.clear(); for (const f of T.values()) clearTimeout(f.timer); T.clear(); }
  addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', (e) => up(e, false)); addEventListener('pointercancel', (e) => up(e, true));
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  /** a controller's button (pads.js). act '': one that does nothing in a race, but ends the finish scene like any other */
  function pad(k, act, stamp) { if (!on) return; if (over()) { skip(); return; } if (act) press(two ? Math.min(k, 1) : me, act, stamp); }

  return {
    key, pad, release, did,
    /** which of the three sets of keys was used last */
    get set() { return lastSet; },
    /** the play screen is up (or not), for one player or two */
    setOn(v, isTwo = two) { if (on && !v) release(); two = !!isTwo; on = !!v; },
    fresh() { did[0] = {}; did[1] = {}; errs.length = 0; },
    /** every frame: the finish scene has begun or ended */
    tick() { if (!over()) busySince = 0; else if (!busySince) busySince = performance.now(); },
    /** were player one's presses all early, or all late? { n, ms (the middle one: late is more), steady } or null */
    get habit() {
      const near = errs.filter((e) => Math.abs(e) < 0.14).sort((a, b) => a - b), n = near.length; if (n < 14) return null;
      const m = near[n >> 1], spread = near[Math.floor(n * 0.75)] - near[Math.floor(n * 0.25)]; return { n, ms: Math.round(m * 1000), steady: spread < 0.07 && spread < Math.abs(m) * 2 };
    },
  };
}
