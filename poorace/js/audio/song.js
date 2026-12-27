// The race's song, which is also the race's clock (CONTRACT.md section 6).
//   A whole race song, count-in and all, is rendered off line into ONE buffer (music.js), and that buffer is played once from an exact moment
//   of the audio clock. So the notes cannot drift against each other, and time in the song is only
//       song time = what the speaker is playing now (audio clock) - the moment beat 0 was scheduled for
//   What the speaker is playing now comes from getOutputTimestamp() where that works, else currentTime - outputLatency - baseLatency; less
//   the look-ahead of the desk's limiter, which everything comes out late by. Both of those move in jumps of a device buffer, so the
//   distance between the audio clock and performance.now() is followed slowly (`off`), and time is read from performance.now() plus it:
//   smooth from frame to frame, and the same clock as an event's timeStamp.
import { renderSoon } from './music.js';
import { TRACKS } from './tracks.js';
import { RACE, SONGS } from '../core/catalog.js';
import { SR, drop, puff, ring, rngFrom } from './dsp.js';

export const LIMITER = .006;        // seconds: a DynamicsCompressor looks this far ahead (measured in dev/audio-test.html); the music goes through one
const KEEP = 2, PATIENCE = 20000, SOON = .08, wall = () => performance.now();
export const spb = (id) => 60 / SONGS[id].bpm, leadOf = (id) => RACE.countIn * spb(id);

/** A plain beat of the same length, for when the tool is not there; and (id 'check') the ticks of the timing check. */
function plain(id, bars = false) {
  const S = SONGS[id] || { bpm: 100, beats: 64 }, k = 60 / S.bpm, n = Math.round((S.beats + RACE.countIn) * k * SR), x = new Float32Array(n), r = rngFrom(5), T = TRACKS[id];
  for (let b = 0; b < S.beats + RACE.countIn; b++) {
    const t = b * k, i = b - RACE.countIn; if (i < 0 || bars) ring(x, t, [[b % 4 ? 1050 : 1400, .03, 1], [b % 4 ? 2100 : 2800, .014, .3]], .5, 1, .0015);
    if (i >= 0) { drop(x, t, 150, 52, .05, .07, .7, .003); if (!bars) { puff(x, r, t + k / 2, .4, .002, .018, 3200, 2600, .8); for (const h of [0, 1]) { const m = T && T.tune[2 * i + h]; if (m) ring(x, t + h * k / 2, [[440 * 2 ** ((m - 69) / 12), .16, 1]], .22, 1, .004); } } }
  }
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: SR }); buffer.copyToChannel(x, 0); return { buffer, gain: .6, info: { file: 'plain ' + id, plain: true } };
}

export function createSong(getDesk) {
  const made = new Map(), info = {}; let cur = null, off = null, seen = 0, last = 0, gen = 0;
  const ctx = () => getDesk().ctx, runs = () => { const c = ctx(); return !!c && c.state === 'running'; };

  function load(id) {
    let m = made.get(id); if (m) { made.delete(id); made.set(id, m); return m.wait; }
    m = { ready: null }; made.set(id, m);
    m.wait = (id === 'check' ? Promise.resolve(plain(id, true)) : renderSoon(id, true).catch((e) => { console.warn('song: a plain beat instead (' + (e && e.message || e) + ')'); return plain(id); })).then((v) => { m.ready = v; info[id] = v.info; for (const k of [...made.keys()]) if (made.size > KEEP && k !== id && !(cur && cur.id === k) && made.get(k).ready) made.delete(k); return v; });
    return m.wait;
  }

  /** the audio clock's time of what is being heard at `stamp` (performance.now's clock) */
  function heard(stamp = wall()) {
    const c = ctx(), now = wall();
    if (now - last > 3 || off === null) {
      let h = c.currentTime - Math.min(.5, (c.outputLatency || 0) + (c.baseLatency || 0));
      try { const q = c.getOutputTimestamp && c.getOutputTimestamp(), age = q ? now - q.performanceTime : -1; if (q && q.contextTime > 0 && age > -5 && age < 200) { const k = q.contextTime + age / 1000, behind = c.currentTime - k; if (behind > -.02 && behind < .6) h = k; } } catch { /* the estimate will do */ }
      const v = h - now / 1000, d = off === null ? 0 : v - off; if (off === null || Math.abs(d) > .06 || now - last > 1000) { off = v; seen = 1; } else off += d / Math.min(40, ++seen);
      last = now;
    }
    return off + stamp / 1000;
  }
  function quiet(p, tc = .008) { const c = ctx(); if (!p || !c) return; const t = c.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0, t, tc); try { p.s.stop(t + tc * 9); } catch { /* it is over */ } }
  /** play it so that song time `t` comes out of the desk at audio time `at` */
  function run(t, at) {
    const c = ctx(), v = made.get(cur.id).ready, s = c.createBufferSource(), g = c.createGain(), pos = t + cur.lead; cur.origin = at - t; cur.floor = t;
    s.buffer = v.buffer; s.connect(g); g.connect(getDesk().nodes.mus); g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v.gain, at + (pos > .01 ? .012 : .0015));
    if (pos < v.buffer.duration) s.start(at, Math.max(0, pos)); cur.play = { s, g }; s.onended = () => { try { s.disconnect(); g.disconnect(); } catch { /* gone */ } };
  }
  const playing = () => !!(cur && cur.play && !cur.paused);

  /** seconds since beat 0 as heard at `stamp` (default now); null when there is no song to go by */
  function time(stamp) {
    if (!cur) return null; if (cur.paused) return cur.floor;
    if (!cur.play) return wall() - cur.asked < PATIENCE && !cur.lost ? -cur.lead : null;          // it is still being made: the race waits at the start of the count-in
    if (!runs()) { cur.stall ||= wall(); if (wall() - cur.stall > 700) { cur.lost = true; return null; } return cur.now; }
    if (cur.lost) return null; cur.stall = 0;
    const t = Math.max(cur.floor, heard(stamp) - LIMITER - cur.origin); if (stamp === undefined) cur.now = t; return t;
  }

  return {
    load, info, time, get id() { return cur ? cur.id : null; }, get waiting() { return !!(cur && !cur.play && !cur.lost); }, get playing() { return playing() && runs() && !cur.lost; },
    ready: (id) => !!(made.get(id) && made.get(id).ready),
    async start(id) {
      if (id !== 'check' && !SONGS[id]) return; this.stop(); const my = ++gen, k = SONGS[id] ? spb(id) : .6; cur = { id, k, lead: RACE.countIn * k, play: null, paused: false, floor: -RACE.countIn * k, now: -RACE.countIn * k, asked: wall(), lost: false, stall: 0 }; const me = cur;
      await load(id); if (my !== gen) return;
      for (let i = 0; i < 12 && !runs() && ctx(); i++) await new Promise((f) => setTimeout(f, 50));           // the click that started this may only just have woken it
      if (my !== gen) return; if (!runs()) { me.lost = true; return; }          // nobody has touched the page yet: catch() joins in later
      if (wall() - me.asked > PATIENCE) me.lost = true; else if (!me.paused) run(-me.lead, ctx().currentTime + SOON);
    },
    pause() { if (!cur || cur.paused) return; const t = time(); cur.floor = t === null ? cur.floor : t; if (cur.play) quiet(cur.play); cur.play = null; cur.paused = true; },
    resume() { if (!cur || !cur.paused) return; cur.paused = false; cur.asked = wall(); if (made.get(cur.id)?.ready && runs()) run(cur.floor, ctx().currentTime + SOON); else if (made.get(cur.id)?.ready) cur.lost = true; },
    stop() { gen++; if (cur && cur.play) quiet(cur.play, .03); cur = null; },
    /** the race has gone on without the song (the sound was locked, or taken away): join it where it is */
    catch(raceTime) {
      if (!cur || !cur.lost || cur.paused || !runs() || !made.get(cur.id)?.ready) return false; if (cur.play) quiet(cur.play); cur.lost = false; cur.stall = 0; off = null;
      const at = ctx().currentTime + SOON, t = at - (heard() - LIMITER - raceTime); run(t, at); cur.floor = raceTime; return true;
    },
    /** the picture stood still and the race fell behind the song (main asks): move the song back to where the race is */
    seat(raceTime) { if (!cur || cur.paused || !runs() || !made.get(cur.id)?.ready) return false; cur.lost = true; return this.catch(raceTime); },
    /** the audio time at which something has to be scheduled to sound together with song time t */
    at: (t) => (playing() ? cur.origin + t : null),
    get beatLength() { return cur ? cur.k : 0; },
  };
}
