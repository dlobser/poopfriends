// The band on stage: a look-ahead sequencer on the Web Audio clock, and the mixing desk.
//
//   clip -> note level -> part (level, pan) -> sum -> compressor -> soft ceiling -> muffler -> volume -> out
//                              \-> echo, room -/
//
// The arrangement of a bar is decided when the bar is about to be scheduled, so everything that
// changes with the match (level, tempo, key) changes on a bar line. Only LOOK seconds are ever
// scheduled ahead: long enough to survive a stall while a level is built, short enough that the
// live node count stays small.
import { trigger } from './voices.js';
import { Rig, clipCurve, clamp } from './rig.js';
import { PARTS, arrange, stinger } from './arrange.js';
import { FORMS, TEMPO, MATCH_KEY, barsOf, chordAt, playTempo, playLevel } from './score.js';
import { recipe } from './clips.js';

const LOOK = 0.6;
const MAX_LIVE = 110;               // notes scheduled or sounding; beyond this the quiet ones are left out
const SWING = 0.1;                  // odd sixteenths come this much of a sixteenth late
const LOUD = 0.51;                  // puts the 0.95 ceiling at -6.3 dBFS at the default music volume
const DRIVE = 1.4;
const COUNT_BEAT = 0.7;             // the game counts 3, 2, 1, POOP! this far apart, then starts 0.5 s later
const ONE_SHOT = { fanfare: 'results', count: 'count' };

export class Player {
  constructor(ctx, dest, clips) {
    this.ctx = ctx; this.clips = clips; this.clock = () => ctx.currentTime;
    this.rig = new Rig(ctx);
    this.recipes = new Map();
    this.live = new Set();
    this.stats = { notes: 0, byPart: {}, peakLive: 0, dropped: 0, liveVoices: 0, late: 0, resyncs: 0, bars: 0 };
    this.log = null;                                  // tests: an array to fill with bars

    this.scene = null; this.form = null; this.formAt = 0; this.bar = 0;
    this.section = null; this.turn = 0;
    this.level = 0; this.intensity = 0; this.match = false; this.lifted = false;
    this.key = 0; this.nextKey = 0;                   // semitones up; nextKey takes over at the next bar line
    this.events = null; this.next = 0; this.t0 = 0; this.step = 0.1; this.nextBar = 0;
    this.now = { section: 'chorus', bar: 0, t0: 0, step: 0.12, key: 0 };
    this.silent = false;
    this.build(dest);
  }

  build(dest) {
    const c = this.ctx, g = (v) => { const n = c.createGain(); n.gain.value = v; return n; };
    this.sum = g(DRIVE);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    const makeup = g(1.3), shape = c.createWaveShaper();
    shape.curve = clipCurve();
    this.muff = c.createBiquadFilter();
    this.muff.type = 'lowpass'; this.muff.frequency.value = 18000; this.muff.Q.value = 0;
    this.duckNode = g(1);
    this.out = g(LOUD);
    this.vol = g(1);
    this.sum.connect(comp); comp.connect(makeup); makeup.connect(shape); shape.connect(this.muff);
    this.muff.connect(this.duckNode); this.duckNode.connect(this.out); this.out.connect(this.vol); this.vol.connect(dest);

    // the toy's echo loop and small room, one of each for the whole band
    this.echoIn = g(1);
    const lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), fb = g(0.28);
    lp.type = 'lowpass'; lp.frequency.value = 2600; hp.type = 'highpass'; hp.frequency.value = 220;
    this.delay = c.createDelay(1);
    this.delay.delayTime.value = 0.34;
    this.echoIn.connect(lp); lp.connect(hp); hp.connect(this.delay); this.delay.connect(this.sum); this.delay.connect(fb); fb.connect(lp);
    const room = c.createConvolver();
    room.normalize = false; room.buffer = this.rig.room(); room.connect(this.sum);
    this.roomIn = room;

    this.desk = {};
    for (const [name, p] of Object.entries(PARTS)) {
      const n = g(p.gain);
      let post = n;
      if (p.pan && c.createStereoPanner) { post = c.createStereoPanner(); post.pan.value = p.pan; n.connect(post); }
      post.connect(this.sum);
      if (p.echo) { const s = g(p.echo); n.connect(s); s.connect(this.echoIn); }
      if (p.room) { const s = g(p.room); n.connect(s); s.connect(room); }
      this.desk[name] = n;
    }
  }

  /* ---- what the match tells the band ---- */

  /** scene: 'title' | 'select' | 'count' | 'play' | 'fanfare' | 'results'. Starts at once. */
  start(scene, at = this.clock() + 0.04) {
    this.cutFuture(at);
    const fromMatch = scene === 'fanfare' || scene === 'results';
    if (!fromMatch) { this.key = 0; this.match = false; }
    this.nextKey = this.key;
    this.scene = scene; this.formAt = 0; this.bar = 0; this.lifted = false; this.level = 0; this.intensity = 0;
    this.form = FORMS[scene === 'select' ? 'title' : scene] || null;
    this.countAgain = false;
    this.events = null; this.nextBar = at;
    this.pickSection();
  }
  stop() { this.cutFuture(this.clock()); this.scene = null; this.events = null; }

  /** Title and select share a tune: change the arrangement without starting over. */
  dress(scene) { this.scene = scene; }

  follow(intensity, match) {
    if (Number.isFinite(intensity)) this.intensity = Math.max(this.intensity, clamp(intensity, 0, 1));
    if (match) this.match = true;
  }

  pickSection() {
    if (this.scene === 'fanfare' || this.scene === 'count') { this.section = this.scene; this.turn = 0; return; }
    [this.section, this.turn] = this.form[this.formAt % this.form.length];
  }

  /* ---- the sequencer ---- */

  /** Call often (every frame). Schedules everything due in the next LOOK seconds. */
  pump() {
    if (!this.scene) return;
    const now = this.clock(), edge = now + LOOK;
    // the page was asleep: carry on from here instead of rushing through what was missed
    const pending = this.events && this.next < this.events.length ? this.t0 + this.events[this.next].at : this.nextBar;
    if (pending < now - 0.15) {
      const shift = now + 0.05 - pending;
      this.t0 += shift; this.nextBar += shift; this.stats.resyncs++;
    }
    for (let guard = 0; guard < 400; guard++) {
      if (!this.events) { if (this.nextBar >= edge) return; this.compose(); }
      while (this.next < this.events.length) {
        const e = this.events[this.next], t = this.t0 + e.at;
        if (t >= edge) return;
        this.next++;
        this.play(e.part, e.m, t < now ? now : t, e.len, e.v, this.key);
      }
      this.events = null;
    }
  }

  // Decide the next bar and write its notes out in time order.
  compose() {
    const t0 = this.nextBar;
    this.key = this.nextKey;
    let scene = this.scene, section = this.section, bar = this.bar, turn = this.turn, bpm, crash = false;
    if (scene === 'play') {
      if (this.match && !this.lifted) { scene = section = 'lift'; bar = turn = 0; bpm = TEMPO.lift; } else {
        const lv = this.match ? 4 : playLevel(this.intensity);
        crash = lv > this.level && this.bar > 0;
        this.level = lv;
        bpm = this.match ? TEMPO.match : playTempo(this.intensity);
      }
    } else if (scene === 'count') bpm = 60 / COUNT_BEAT;
    else bpm = scene === 'fanfare' ? TEMPO.fanfare : scene === 'results' ? TEMPO.results : TEMPO.title;

    this.step = 60 / bpm / 4;
    const notes = scene === 'count' && this.countAgain
      ? [0, 4, 8, 12].map((pos) => ({ part: 'tom', m: 0, pos, len: 1, v: 0.7 }))     // the game is still counting
      : arrange(scene, section, bar, turn, this.level);
    if (crash) notes.push({ part: 'crash', m: 0, pos: 0, len: 1, v: 0.9 });
    for (const n of notes) n.at = (n.pos + (n.pos % 2 === 1 ? SWING : 0)) * this.step;
    notes.sort((a, b) => a.at - b.at);
    this.t0 = t0; this.events = notes; this.next = 0;
    this.nextBar = t0 + 16 * this.step;
    this.prev = this.now;
    this.now = { section, bar, t0, step: this.step, key: this.key };
    this.delay.delayTime.setTargetAtTime(Math.min(0.9, this.step * 3), Math.max(t0, this.clock()), 0.05);
    this.stats.bars++;
    if (this.log) this.log.push({ t: +t0.toFixed(3), scene, section, bar, turn, level: this.level, key: this.key, bpm: Math.round(bpm), notes: notes.length });
    this.advance(section);
  }

  advance(section) {
    if (section === 'lift') {                                // the door is open: D major, from the hook
      this.lifted = true; this.nextKey = MATCH_KEY;
      this.form = FORMS.match; this.formAt = 0; this.bar = 0;
      this.pickSection();
      return;
    }
    if (++this.bar < barsOf(this.section)) return;
    this.bar = 0;
    if (this.scene === 'count') { this.countAgain = true; return; }
    if (ONE_SHOT[this.scene]) { this.scene = ONE_SHOT[this.scene]; this.form = FORMS[this.scene]; this.formAt = 0; } else this.formAt++;
    this.pickSection();
  }

  /** A sting on a game event, on the next sixteenth (or eighth), in the key and chord of the moment. */
  sting(kind) {
    if (!this.scene || this.silent) return;
    const now = this.clock() + 0.02;
    const b = this.now.t0 <= now || !this.prev ? this.now : this.prev;
    const grid = kind === 'deposit' ? 2 : 1;
    const pos = Math.max(0, Math.ceil((now - b.t0) / b.step / grid) * grid);
    const chord = chordAt(b.section, b.bar + (pos > 15 ? 1 : 0), pos % 16);
    for (const n of stinger(kind, chord)) this.play(n.part, n.m, b.t0 + (pos + n.pos) * b.step, n.len, n.v, b.key);
  }

  /* ---- one note ---- */

  play(part, m, t, len, v, key) {
    if (this.silent) return;
    if (this.live.size >= MAX_LIVE && v < 0.95) { this.stats.dropped++; return; }
    const id = part + '|' + m + '|' + len;
    let r = this.recipes.get(id);
    if (!r) this.recipes.set(id, r = recipe(PARTS[part].preset, m, len));
    const shift = r.p.engine === 'drum' ? 0 : key;
    const takes = this.clips.get(r.key), lvl = this.ctx.createGain();
    lvl.gain.value = v;
    lvl.connect(this.desk[part]);
    const n = { t, end: 0, src: null, voice: null, lvl };
    const done = () => { if (this.live.delete(n)) lvl.disconnect(); };
    if (takes && takes[0]) {
      const src = this.ctx.createBufferSource();
      src.buffer = takes[this.stats.notes % takes.length] || takes[0];
      const rate = shift ? Math.pow(2, shift / 12) : 1;
      src.playbackRate.value = rate;
      src.connect(lvl);
      src.onended = () => { src.disconnect(); done(); };
      src.start(t);
      n.src = src; n.end = t + src.buffer.duration / rate;
    } else {                                                 // not rendered yet: the voice itself
      const voice = trigger(this.rig, lvl, t, r.f * Math.pow(2, shift / 12), r.p, { dur: r.dur, from: null });
      voice.out.gain.value *= r.tilt;
      voice.onDone = done;
      n.voice = voice; n.end = voice.end; this.stats.liveVoices++;
    }
    this.live.add(n);
    const s = this.stats;
    s.notes++; s.byPart[part] = (s.byPart[part] || 0) + 1;
    if (this.live.size > s.peakLive) s.peakLive = this.live.size;
  }

  /** Take back every note that has not sounded yet. */
  cutFuture(t) {
    for (const n of [...this.live]) {
      if (n.t < t) continue;
      if (n.src) { n.src.onended = null; try { n.src.stop(0); } catch (e) { /* old Safari */ } n.src.disconnect(); n.lvl.disconnect(); this.live.delete(n); } else n.voice.kill(this.clock());
    }
  }

  /* ---- the desk ---- */

  setVolume(v) {
    this.vol.gain.setTargetAtTime(v, this.clock(), 0.03);
    const silent = v <= 0;
    if (silent && !this.silent) this.cutFuture(this.clock() + 0.1);
    this.silent = silent;                                    // the tune goes on, but costs nothing
  }
  setMuffled(on) {
    const t = this.clock();
    this.muff.frequency.setTargetAtTime(on ? 420 : 18000, t, on ? 0.08 : 0.12);
    this.out.gain.setTargetAtTime(on ? LOUD * 0.6 : LOUD, t, 0.1);
  }
  /** Step back for a moment so a big rude noise can be heard. */
  duck(depth = 0.55, hold = 0.25) {
    const t = this.clock(), g = this.duckNode.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(depth, t, 0.02);
    g.setTargetAtTime(1, t + hold, 0.18);
  }
  dispose() { this.stop(); try { this.vol.disconnect(); } catch (e) { /* fine */ } }
}
