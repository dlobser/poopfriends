// Cool mode: how hard this device is allowed to work. The owner, 2026-12-29: "i was just playing pootoones on my phone and it got pretty hot, can you
// optimize that experience? The characters don't necessarily need to be full motion if that's what's causing performance issues. It ran fine basically but
// my phone got hotter than i wanted to." So this is not about late frames (js/stage/quality.js looks after those, and a phone that keeps up never
// tells it to do less): it is about doing less in every second, on purpose, while everything is running fine.
//
// On, the band is filmed the way clay is: about ten poses a second, held in between and struck on the beat, in a smaller picture
// (js/stage/index.js, "how often"); the board's little movements go in steps (css/app.css, js/ui/sequencer.js); the sound sleeps when nothing sounds
// (js/audio/engine.js, which never waits for a picture). Off, everything is as it was.
//
//   on by itself   in the Android app, and wherever a finger is the pointer or the screen is a phone's
//   the switch     the snowflake at the end of the row of padlocks (js/tools/index.js). It is this device's business, not the band's: localStorage
//                  KEY, '1' or '0'; nothing is kept until somebody presses it
//   for testers    ?cool=1 or ?cool=0 in the address: this visit only
// Bus 'cool' { on } when it changes; body.cool for the style sheets.
const KEY = 'pootoones:cool';
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function hot() {
  const g = globalThis;
  return !!g.IN_APP || !!g.matchMedia?.('(pointer: coarse)').matches || Math.min(g.screen?.width ?? 1e4, g.screen?.height ?? 1e4) < 600;
}

export function createCool(bus) {
  const asked = /[?&]cool=([01])\b/.exec(globalThis.location?.search ?? '')?.[1];
  let on = (asked ?? kept() ?? (hot() ? '1' : '0')) === '1';
  const show = () => globalThis.document?.body.classList.toggle('cool', on);
  show();
  return {
    on: () => on,
    set(next) {
      if (on === !!next) return;
      on = !!next;
      try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* no storage: it just does not last */ }
      show();
      bus.emit('cool', { on });
    },
  };
}
