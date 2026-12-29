// Game controllers in a race and in the timing check. Everything else a controller does (the menus, Start) is the site's helper's, /menu/pad.js, set
// up in index.js. The beat is read here instead of through the helper's made-up keys, because those come once a frame: up to 16 ms late, never the same.
// While a race or the check is on, the controllers are looked at every 4 ms from a timer, between frames; elsewhere about 16 times a second, only to know that one is
// in use. A press is stamped with the controller's own `timestamp` when that lies after the last look (the browser's own moment), else with now, so the
// stamp is never later than one look. With no controller there is no timer.
//   lanes   d-pad, or the left stick         jump    A or RB
//   blast   X or LB                          throw   B or RT (and LT)
const BUTTONS = { 0: 'jump', 5: 'jump', 2: 'boost', 4: 'boost', 1: 'drop', 7: 'drop', 6: 'drop', 3: '', 12: 'up', 13: 'down' };      // '': only good for skipping the finish scene
const FAST = 4, SLOW = 60, PUSH = 0.5, REST = 0.3, HARD = 0.5;      // ms, ms; how far a stick must go to count, and come back to count again; a trigger
/** What to call them on the screen: every way there is to do a thing. */
export const PAD_NAME = { up: ['D-pad', 'Stick'], down: ['D-pad', 'Stick'], jump: ['A', 'RB'], boost: ['X', 'LB'], drop: ['B', 'RT'] };

/** to: { mode() -> 'race' | 'tap' | '', press(k, act | '', stamp), tap(stamp), lost(), idle() (every look outside a race) }. k: the number of the controller, 0 the first */
export function createPads(app, to) {
  let timer = 0, using = false, count = 0, mode = '', last = 0; const was = new Map(), told = [];
  const tell = () => { for (const f of told) f(); };
  const list = () => { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((g) => g && g.connected); } catch { return []; } };
  const use = (on) => { if (on !== using) { using = on; tell(); } };
  function look() {
    const all = list(), now = performance.now(), m = to.mode(), fresh = m !== mode; mode = m;
    if (all.length !== count) { count = all.length; if (!count) using = false; tell(); }
    all.forEach((g, k) => {
      const id = g.index == null ? k : g.index, old = was.get(id), s = { stick: old ? old.stick : 0 }, hit = [], ts = g.timestamp, at = ts > last && ts <= now ? ts : now;
      g.buttons.forEach((b, i) => { s[i] = i === 6 || i === 7 ? (b.value || +b.pressed) > (old && old[i] ? REST : HARD) : b.pressed || b.value > 0.5; if (s[i] && old && !old[i]) hit.push(i); });
      const x = g.axes[0] || 0, y = g.axes[1] || 0; if (Math.abs(y) < REST) s.stick = 0; if (Math.abs(y) > PUSH && Math.abs(y) > Math.abs(x) && Math.sign(y) !== s.stick) { s.stick = Math.sign(y); if (old) hit.push(s.stick < 0 ? 'up' : 'down'); }
      was.set(id, s); if (!hit.length && Math.abs(x) < PUSH) return; use(true);
      if (fresh || !m) return;      // what was already down when the race (or the check) came up is not a press
      for (const i of hit) { const act = typeof i === 'string' ? i : BUTTONS[i]; if (act === undefined) continue; if (m === 'race') to.press(k, act, at); else if (i !== 1) to.tap(at); }      // (B leaves the check)
    });
    last = now; if (!m) to.idle();
  }
  function run() { timer = 0; try { look(); } catch (e) { if (!run.said) { run.said = true; console.warn('pads:', e); } } if (count) timer = setTimeout(run, mode ? FAST : SLOW); }
  const wake = () => { if (!timer) run(); };
  addEventListener('gamepadconnected', wake);
  addEventListener('gamepaddisconnected', (e) => { if (e.gamepad) was.delete(e.gamepad.index); if (using && to.mode() === 'race') to.lost(); wake(); });      // its battery died, or somebody tripped over the cable
  addEventListener('keydown', (e) => { if (!e.pfPad) use(false); }, true); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') use(false); }, true);
  if (list().length) setTimeout(wake);
  return {
    look, onChange: (f) => told.push(f),
    /** a controller was the last thing used (rather than the keyboard or a finger) */
    get using() { return using; }, get count() { return count; },
    /** does player p hold a controller? One player: whoever used what last. Two: the first controller is player 1's, the second player 2's. */
    on: (p, two) => (two ? count > p : using),
  };
}
