// Shell glue: keeps the body state classes in sync and unlocks audio on the first touch.
//
// Body classes (documented at the top of css/app.css):
//   playing, movie, unlocked (any group padlock is open), open-song, open-sound, open-grid
//   (shelf-open, the row of padlocks is showing, is set by js/tools/index.js)

const LOCKS = ['song', 'sound', 'grid'];

export function init(app) {
  const { store, bus, audio } = app;
  const body = document.body;

  const syncLocks = () => {
    const p = store.get();
    const open = LOCKS.filter((k) => p.locks[k]);
    body.classList.toggle('unlocked', open.length > 0);
    for (const k of LOCKS) body.classList.toggle(`open-${k}`, open.includes(k));
  };
  bus.on('change', syncLocks);
  syncLocks();

  bus.on('transport', (e) => body.classList.toggle('playing', !!e?.playing));
  bus.on('movie', (e) => body.classList.toggle('movie', !!e?.on));

  // Browsers only let sound start from inside a real tap or key press, so every early gesture tries.
  const gestures = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  const wake = () => {
    Promise.resolve(audio.unlock()).catch(() => {});
    if (audio.context()?.state === 'running') gestures.forEach((g) => removeEventListener(g, wake, true));
  };
  gestures.forEach((g) => addEventListener(g, wake, true));

  // While a pop-up is open (plate, studio, link menu, chest, sound card) the screen behind it is out of
  // reach of the keyboard too, so nothing can be opened on top of it from there.
  document.addEventListener('focusin', (e) => {
    if (!app.els.app.contains(e.target)) return;
    const top = [...document.querySelectorAll('.veil.open [role=dialog], #overlay :not(.veil) > [role=dialog]')].at(-1);
    if (!top) return;
    top.tabIndex = -1;
    top.focus({ preventScroll: true });
  });

  // Never leave music running in a tab nobody is looking at.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && audio.isPlaying()) audio.stop();
  });

  // No long-press menus or image dragging: this is a toy, not a web page. (Mouse right-click still works.)
  // Only Chromium says on the menu event what kind of pointer asked for it; for the others it is the
  // kind that last went down.
  let lastPointer = 'mouse';
  addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse'; }, true);
  addEventListener('contextmenu', (e) => { if ((e.pointerType || lastPointer) !== 'mouse') e.preventDefault(); });
  addEventListener('dragstart', (e) => e.preventDefault());
  // Two fingers never zoom the page (touch-action: none at the root sees to that, see css/app.css;
  // this is the same for a Safari that sends its own gesture events).
  addEventListener('gesturestart', (e) => e.preventDefault());
}
