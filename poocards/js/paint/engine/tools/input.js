// Pointer events on the stage -> down/move/up/cancel in world units. No idea what a tool is.
//
// up and cancel are heard on window as well as through capture, because a pointer whose capture was
// refused or lost would otherwise leave a fart running forever.

const PALM_MS = 500; // a palm often lands just after the pen lifts for the next stroke

export function createInput(app, H) {
  const stage = app.els && app.els.stage;
  const pointer = { x: 0, y: 0, down: false, inside: false, type: 'mouse' };
  const w = { x: 0, y: 0 };
  const active = new Map(); // pointerId -> pointerType
  let penSeen = -1e9;

  const now = (e) => (e.timeStamp > 0 ? e.timeStamp : performance.now());
  const world = (e) => { app.view.toWorld(e.clientX, e.clientY, w); return Number.isFinite(w.x) && Number.isFinite(w.y); };
  const follow = (e) => { pointer.x = w.x; pointer.y = w.y; pointer.type = e.pointerType || 'mouse'; pointer.inside = true; };
  const penDown = () => { for (const t of active.values()) if (t === 'pen') return true; return false; };

  function down(e) {
    const type = e.pointerType || 'mouse';
    if (active.has(e.pointerId) || !world(e)) return;
    const eraser = type === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0);
    if ((type === 'mouse' && e.button !== 0) || (type === 'pen' && e.button !== 0 && !eraser)) return;
    if (type === 'pen') {
      // the hand that holds the pen was probably already lying on the glass: drop its strokes
      for (const [id, t] of active) if (t === 'touch') { active.delete(id); H.end(id, true); }
      penSeen = now(e);
    } else if (type === 'touch' && (penDown() || now(e) - penSeen < PALM_MS)) return;
    follow(e);
    if (!H.start(e.pointerId, type, w.x, w.y, e.pressure || 0.5, now(e), eraser)) return;
    active.set(e.pointerId, type);
    pointer.down = true;
    try { stage.setPointerCapture(e.pointerId); } catch { /* synthetic or already gone: window listeners cover it */ }
  }

  function move(e) {
    const type = active.get(e.pointerId);
    if (type === undefined) {
      if (e.pointerType !== 'touch' && world(e)) follow(e);
      if (e.pointerType === 'pen') penSeen = now(e);
      return;
    }
    // the button came up where we could not see it (outside the window, over a system dialog)
    if (type === 'mouse' && e.buttons === 0) { finish(e.pointerId, false); return; }
    if (type === 'pen') penSeen = now(e);
    let list = null;
    if (typeof e.getCoalescedEvents === 'function') { list = e.getCoalescedEvents(); if (!list || !list.length) list = null; }
    if (list) { for (let i = 0; i < list.length; i++) if (world(list[i])) H.move(e.pointerId, w.x, w.y, list[i].pressure, now(list[i])); }
    else if (world(e)) H.move(e.pointerId, w.x, w.y, e.pressure, now(e));
    if (world(e)) follow(e);
  }

  function finish(id, cancelled) {
    const type = active.get(id);
    if (type === undefined) return;
    active.delete(id);
    pointer.down = active.size > 0;
    if (type === 'touch' && !active.size) pointer.inside = false;
    H.end(id, cancelled);
  }
  function up(e) {
    if (!active.has(e.pointerId)) return;
    if (e.pointerType === 'pen') penSeen = now(e);
    if (world(e)) { H.move(e.pointerId, w.x, w.y, active.get(e.pointerId) === 'pen' ? -1 : 0.5, now(e)); follow(e); }
    finish(e.pointerId, false);
  }
  const cancel = (e) => finish(e.pointerId, true);
  const leave = (e) => { if (!active.has(e.pointerId)) pointer.inside = false; };
  /** forget every pointer (the strokes themselves are ended by whoever calls this) */
  function reset() { active.clear(); pointer.down = false; if (pointer.type === 'touch') pointer.inside = false; }

  const opt = { signal: app.signal }; // Card Shop: the host aborts it when paint mode closes
  if (stage && stage.addEventListener) {
    stage.addEventListener('pointerdown', down, opt);
    stage.addEventListener('pointermove', move, opt);
    stage.addEventListener('lostpointercapture', cancel, opt); // after a normal up this finds nothing to do
    stage.addEventListener('pointerleave', leave, opt);
    stage.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    stage.addEventListener('dragstart', (e) => e.preventDefault(), opt);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointerup', up, opt);
    window.addEventListener('pointercancel', cancel, opt);
    window.addEventListener('blur', () => { H.cancelAll(); pointer.inside = false; }, opt);
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) H.cancelAll(); }, opt);
  }
  return { pointer, reset, down, move, up, cancel, leave };
}
