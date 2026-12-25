// Poofighter music: happy pop that knows the score. One tune (score.js), arranged live (arrange.js)
// by how close somebody is to winning, played by the synth voices of Scraggle Band (voices.js,
// presets.js, from /music) through a look-ahead sequencer (player.js).
import { ClipBank } from './clips.js';
import { Player } from './player.js';

const DEFAULT_MUSIC = 0.7;            // store default; the levels are set so that this is "right"
const WAIT_FOR_CTX = 1.5;             // seconds to wait for the audio module's context before making our own
const WAIT_FOR_CLIPS = 1.2;
const usable = (c) => !!c && typeof c.currentTime === 'number' && typeof c.createGain === 'function';

export function init(app) {
  const clips = new ClipBank();
  let ctx = null, ownCtx = false, player = null, asked = 0, opened = 0;
  let manual = null, lastState = null, scene = null, vol = -1, muffled = null, lastSting = {};

  // Render the sounds while the title screen is up. A moment later, so the first paint goes first.
  setTimeout(() => clips.prepare(), 150);

  const seconds = () => performance.now() / 1000;

  function open() {
    if (player) return;
    const a = app.audio, shared = a && !a.isStub && usable(a.ctx) ? a.ctx : null;
    if (!shared && a && !a.isStub && seconds() - asked < WAIT_FOR_CTX) return;
    let dest;
    if (shared) {
      ctx = shared;
      dest = a.musicBus && typeof a.musicBus.connect === 'function' && !a.musicBus.isStub ? a.musicBus : ctx.destination;
    } else {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); dest = ctx.destination;              // the player ends in its own soft ceiling
      if (ctx.resume) ctx.resume().catch(() => {});
    }
    ownCtx = dest === ctx.destination;
    player = new Player(ctx, dest, clips);
    opened = seconds();
    clips.prepare();
    levels();
  }

  // On the shared bus the audio module looks after the overall volume; on our own we do it, with its curve.
  function levels() {
    if (!player) return;
    const s = app.store.state.audio, n = (v, d) => (Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : d);
    const v = s.muted ? 0 : n(s.music, DEFAULT_MUSIC) / DEFAULT_MUSIC * (ownCtx ? n(s.volume, 0.8) ** 1.4 : 1);
    if (v !== vol) player.setVolume(vol = v);
    const m = !!app.store.state.paused;
    if (m !== muffled) player.setMuffled(muffled = m);
  }

  function wanted(state) {
    if (manual) return manual;
    switch (state && state.phase) {
      case 'intro': return 'count';
      case 'play': return 'play';
      case 'over': return 'over';
      default: return app.ui && !app.ui.isStub && app.ui.screen === 'select' ? 'select' : 'title';
    }
  }

  function follow(state) {
    if (!player || ctx.state === 'closed') return;
    if (!clips.done && !scene && clips.map.size < 60 && !clips.failed && seconds() - opened < WAIT_FOR_CLIPS) return;
    const w = wanted(state);
    if (w !== scene) {
      const lobby = (s) => s === 'title' || s === 'select';
      if (lobby(w) && lobby(scene)) player.dress(w);
      else player.start(w === 'over' ? 'fanfare' : w);
      scene = w;
    }
    if (scene === 'play' && state) player.follow(state.intensity, !!state.matchPoint);
    player.pump();
  }

  function sting(kind, gap) {
    const t = seconds();
    if (!player || scene !== 'play' || t - (lastSting[kind] ?? -99) < gap) return;
    lastSting[kind] = t;
    player.sting(kind);
  }

  function onGame(ev) {
    if (!ev) return;
    try {
      switch (ev.type) {
        case 'hit': if (ev.head) sting('headshot', 0.7); break;
        case 'deposit': sting('deposit', 1); if (player) player.duck(0.45, 0.35); break;
        case 'squash': sting('squash', 1); if (player) player.duck(0.6, 0.2); break;
        case 'matchpoint': if (player) player.follow(0, true); sting('matchpoint', 3); break;
        case 'win':                                          // the fanfare is the sting: do not wait for a frame
          if (player && scene === 'play' && !manual) { player.start('fanfare'); scene = 'over'; heldOver = 0.5; }
          break;
        case 'phase':                                        // the same scene twice in a row is still a new match
          if (ev.phase === 'intro' && scene === 'count') scene = null;
          break;
      }
    } catch (err) { console.warn('[music]', err); }
  }
  let heldOver = 0;                    // seconds left in which phase 'play' does not undo a fanfare just begun

  app.bus.on('game', onGame);
  app.store.on('audio', levels);
  app.store.on('paused', levels);
  // Frames stop while the page is busy starting a match; the band should not.
  setInterval(() => { if (player && !document.hidden) { try { player.pump(); } catch (e) { /* next time */ } } }, 150);

  const music = {
    unlock() {
      try {
        if (!asked) asked = seconds();
        open();
        if (ownCtx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      } catch (err) { console.warn('[music] could not start', err); }
    },
    update(dt, state) {
      try {
        lastState = state;
        if (asked && !player) open();
        if (!player) return;
        levels();
        if (heldOver > 0) {
          heldOver -= dt || 0;
          if (state && state.phase === 'play' && scene === 'over') { player.pump(); return; }
        }
        follow(state);
      } catch (err) {
        if (!music.error) console.warn('[music]', err);
        music.error = err;
      }
    },
    /** 'title' | 'select' | 'play' | 'over', or null to follow the game again. */
    setScene(name) { manual = name || null; if (player) follow(lastState); },
    error: null,
    get scene() { return scene; },
    get level() { return player ? player.level : 0; },
    /** Numbers for a debug line: live nodes, notes, clip memory. */
    get stats() {
      return { ready: clips.done, clips: clips.map.size, clipMB: +(clips.bytes / 1048576).toFixed(1),
        ...(player ? { live: player.live.size, section: player.now.section, bar: player.now.bar, ...player.stats } : {}) };
    },
    player: () => player,
  };
  return music;
}
