// Scraggle Band sound engine: the band as one long sound, for a file.
//
// mixdown() plays a stretch of music (a bar, a part, or the parts of a song, see scopeOf in engine.js) into
// an OfflineAudioContext, through the same desk as the speakers: the same clips in the same Mixer, with the
// instruments' volumes, the shared echo and room of a lean project, the master effects and the limiter.
//
//   1. plan     one entry for each note of the file: when, which clip, how loud. The rules are the
//               engine's (scheduleStep, Mixer.playNote): four notes a cell, slides, takes, own sounds.
//   2. clips    borrowed from the live cache when they are there; the rest are rendered into a bank of
//               this file's own, so nothing the live music needs is pushed out.
//   3. render   CHUNK_SECONDS at a time, so that a long song never needs one huge buffer in the audio
//               code, can be cancelled, and can show how far it is. Each piece starts early enough (`lead`)
//               for everything that is still ringing when it begins, and the pieces are joined with a
//               cross-fade of a few samples between two versions of the same sound.
//
// Seamless: the notes are taken to go round for ever, before the start and after the end, so what is heard
// at the first sample includes the echoes of the end. Everything that does not repeat by itself is made to:
// the file is a whole number of samples and the notes are spread over it (a shift of half a sample at the
// very most), the master wobble and underwater sweeps get the nearest speed that fits a whole number of
// times, and each take is chosen by its place in the file.
//
// At most one offline context of its own at a time, from the same two places as everybody (offlineSlot).

import { Mixer, COMP_LOOKAHEAD } from './mixer.js';
import { ClipBank, describe, variantAt, slideFrom, clipKey, projectRecordings } from './clips.js';
import { loadRecordings } from './recordings.js';
import { soundOf } from './notes.js';
import { sampleSeconds } from './voices.js';
import { ECHO_REPEATS, REVERB_SECONDS, UNDERWATER_HZ, WOBBLE_HZ, echoTime, clamp, level, offlineContext, offlineSlot, startRendering } from './fx.js';

const CHUNK_SECONDS = 24;
const QUANTUM = 128;
const JOIN = 256;                  // samples of cross-fade where two pieces meet
const SETTLE = 1.2;                // seconds the limiter needs to forget what came before
const TEMPO_LEAD = 0.15;           // the live clock works this far ahead: that is when an echo starts to follow a new tempo
const RENDER_TIMEOUT_MS = 90000;
const QUIET = 3e-4;                // -70 dB: the ring-out ends here
const FADE_SECONDS = 0.02;
const FILE_RATES = [44100, 48000];                 // what an MP3 can hold
const EMPTY_CELLS = [[]];

const breathe = () => new Promise((r) => setTimeout(r, 0));
const copy = (v) => JSON.parse(JSON.stringify(v));

// A clip bank that renders what it is told to and nothing on its own account.
class FileBank extends ClipBank { kick() {} }

// One time round: { seconds, tempos: [{ t, stepDur }], notes: [{ t, cellDur, stepDur, inst, pitch, note }] }.
function once(scope, instruments) {
  const byId = new Map(instruments.filter(Boolean).map((x) => [x.id, x])), notes = [], tempos = [];
  let t = 0;
  for (const { song, from, to } of scope.pieces) {
    const stepDur = 60 / clamp(Number(song.tempo) || 200, 30, 600);
    if (!tempos.length || tempos[tempos.length - 1].stepDur !== stepDur) tempos.push({ t, stepDur });
    for (let i = from; i < to; i++) {
      const step = song.steps[i], cells = step && Array.isArray(step.cells) && step.cells.length ? step.cells : EMPTY_CELLS;
      const n = Math.min(cells.length, 4), cellDur = stepDur / n;
      for (let c = 0; c < n; c++) {
        let count = 0;
        for (const note of Array.isArray(cells[c]) ? cells[c] : []) {
          const inst = note && count < 4 ? byId.get(note.inst) : null;
          if (!inst) continue;
          count++;
          notes.push({ t: t + c * cellDur, cellDur, stepDur, inst, pitch: Number(note.pitch) || 0, note });
        }
      }
      t += stepDur;
    }
  }
  return { seconds: t, tempos, notes };
}

export async function mixdown({ scope: given, project, live }, { loops, seamless, onProgress, signal }) {
  // everything that is read from the project is read now
  const scope = { ...given, pieces: copy(given.pieces) }, instruments = copy(project.instruments || []), masterFx = copy(project.masterFx || {});
  const sr = FILE_RATES.includes(live.ctx.sampleRate) ? live.ctx.sampleRate : 44100;
  const same = sr === live.ctx.sampleRate, lean = live.bank.lean, gens = new Map(live.sampleGen);
  const round = once(scope, instruments);
  const frames = Math.round(loops * round.seconds * sr);                 // the loops, in samples
  const spread = seamless ? frames / (loops * round.seconds * sr) : 1;

  // cancelling: whatever is being waited for, stop waiting
  let onAbort = null;
  const gone = signal ? new Promise((_, rej) => {
    onAbort = () => rej(signal.reason ?? new DOMException('The mix was cancelled', 'AbortError'));
    if (signal.aborted) onAbort(); else signal.addEventListener('abort', onAbort);
  }) : null;
  gone?.catch(() => {});
  const wait = (p) => (gone ? Promise.race([p, gone]) : p);
  let told = 0;
  const tell = (x) => { if (onProgress && !(signal && signal.aborted) && x > told) { told = x; onProgress(x); } };

  const sampleOf = (key) => { const e = live.samples.get(key); return e && e.state === 'ready' ? e : null; };
  let bank = null;
  try {
    const keys = new Set();
    for (const n of round.notes) if (n.inst.kind === 'sample' && n.inst.sample) keys.add(n.inst.sample);
    for (const key of keys) await wait(live.loadSample(key));
    // the recordings among the instruments' sounds, too: the file has them even if nobody has heard them yet
    const used = new Set(round.notes.map((n) => n.inst));
    await wait(loadRecordings(projectRecordings({ instruments: instruments.filter((x) => used.has(x)), songs: scope.pieces.map((x) => x.song) })));

    /* ---- the plan ---- */
    const plays = [], needed = new Map(), memo = new Map(), last = new Map(), turns = new Map();
    const masterPitch = masterFx.pitch || 0, whole = loops * round.seconds;
    const place = (n, t, write) => {
      const inst = soundOf(n.inst, n.note), bus = `${inst.id}\u0001${inst.okey || ''}`;
      const mk = `${bus}|${n.pitch}|${n.cellDur}|${n.stepDur}`;
      let d = memo.get(mk);
      if (d === undefined) { d = describe(inst, n.pitch, n.cellDur, n.stepDur, masterPitch, gens.get(inst.sample) || 0, lean); memo.set(mk, d); }
      if (!d || (d.sample && !sampleOf(d.sample))) return;               // a recording that is not there: silent, as live
      let from = null;
      if (d.slide) {
        const l = last.get(inst.id);
        from = l ? slideFrom(d, l.f, l.t, t) : null;
        last.set(inst.id, { f: d.f, t });
      }
      if (!write) return;
      let v = 0, key = null;
      if (!d.direct) {
        if (d.V > 1) { const turn = turns.get(bus) || 0; turns.set(bus, turn + 1); v = variantAt(d, t, turn); }
        key = clipKey(d, v, from);
        if (!needed.has(key)) needed.set(key, { key, d, v, from, rank: 0, bytes: null, seconds: 0 });
      }
      plays.push({ at: Math.round(t * spread * sr), inst, d, v, from, key, stepDur: n.stepDur });
    };
    if (seamless) for (const n of round.notes) place(n, n.t - round.seconds, false);        // where the slides come from
    for (let r = 0; r < loops; r++) for (const n of round.notes) place(n, r * round.seconds + n.t, true);
    const tempos = [];
    for (let r = 0; r < loops; r++) for (const x of round.tempos) {
      if (!tempos.length || tempos[tempos.length - 1].stepDur !== x.stepDur) tempos.push({ t: (r * round.seconds + x.t) * spread, stepDur: x.stepDur });
    }

    /* ---- the clips ---- */
    const clips = new Map(), missing = [];
    for (const req of needed.values()) {
      const have = same ? live.bank.map.get(req.key) : null;             // (a copy of the entry: when it was last played is the live bank's business)
      if (have && have.buffer) clips.set(req.key, { buffer: have.buffer, dur: have.dur }); else missing.push(req);
    }
    if (missing.length) {
      bank = new FileBank(same ? live.ctx : offlineContext(1, 1, sr), { getSample: sampleOf, genOf: (key) => gens.get(key) || 0, cap: Infinity });
      bank.queue = missing;
      const worker = async () => {
        for (;;) {
          const req = bank.paused ? null : bank.next();
          if (!req) return;
          await bank.start(req);
          tell(0.3 * bank.map.size / missing.length);
          await breathe();
        }
      };
      await wait(Promise.all(Array.from({ length: bank.maxInflight }, worker)));
      for (const [key, clip] of bank.map) clips.set(key, { buffer: clip.buffer, dur: clip.dur });
    }
    const start = told;

    /* ---- how long things ring ---- */
    let ring = 0;
    for (const { d, key } of plays) {
      const clip = key && clips.get(key);
      const body = clip ? clip.dur : d.direct ? sampleSeconds(sampleOf(d.sample).buffer, d.rate) : 6;
      const e = d.sendE || (clip ? 0 : d.e), r = d.sendR || (clip ? 0 : d.r);
      ring = Math.max(ring, body + Math.max(ECHO_REPEATS[e] * echoTime(d.stepDur), REVERB_SECONDS[r]));
    }
    const slowest = Math.max(...round.tempos.map((x) => x.stepDur));
    ring += Math.max(ECHO_REPEATS[level(masterFx.echo)] * echoTime(slowest), REVERB_SECONDS[level(masterFx.reverb)]) + 0.05;
    const total = seamless ? frames : frames + Math.ceil(ring * sr), lead = Math.ceil((ring + SETTLE) * sr);

    /* ---- the pieces ---- */
    const out = [new Float32Array(total), new Float32Array(total)];
    const ahead = Math.floor(COMP_LOOKAHEAD * sr);                       // the limiter hands everything on this much later
    const step = CHUNK_SECONDS * sr;
    for (let a = 0; a < total;) {
      const b = total - a < step * 1.25 ? total : a + step;
      let from = a - lead;
      if (!seamless) from = Math.max(0, from);
      from = Math.floor(from / QUANTUM) * QUANTUM;
      const job = piece(from, b + JOIN);
      const got = await wait(job);
      for (let c = 0; c < 2; c++) {
        const x = got.getChannelData(Math.min(c, got.numberOfChannels - 1)).subarray(ahead + a - from), y = out[c], n = b - a;
        const j = a > 0 ? JOIN : 0;
        for (let i = 0; i < j; i++) y[a + i] += (x[i] - y[a + i]) * (i / j);
        y.set(x.subarray(j, n), a + j);
        // what comes after this piece: the next one is faded in over it (the first one, when it all goes round)
        if (b < total) y.set(x.subarray(n, n + JOIN), b);
        else if (seamless) for (let i = 0; i < JOIN; i++) y[i] = x[n + i] + (y[i] - x[n + i]) * (i / JOIN);
      }
      a = b;
      tell(start + (1 - start) * a / total);
      await wait(breathe());
    }
    if (seamless) return { channels: out, sampleRate: sr, kind: scope.kind, loopSeconds: round.seconds, loopFrames: frames };

    // the ring-out ends where nothing is left to hear
    let end = total - 1;
    while (end > frames && Math.abs(out[0][end]) < QUIET && Math.abs(out[1][end]) < QUIET) end--;
    const fade = Math.round(FADE_SECONDS * sr);
    end = Math.min(total, end + 1 + fade);
    if (end > frames + fade) for (const y of out) for (let i = 0; i < fade; i++) y[end - 1 - i] *= i / fade;
    return { channels: out.map((y) => y.subarray(0, end)), sampleRate: sr, kind: scope.kind, loopSeconds: round.seconds, loopFrames: frames };

    // Samples `from` to `to` of the file (and the limiter's delay) as an AudioBuffer.
    async function piece(from, to) {
      const free = await offlineSlot();
      try {
        if (signal && signal.aborted) return null;
        const ctx = offlineContext(2, to - from + ahead, sr);
        const mixer = new Mixer(ctx, { instant: true, seeded: true, limits: false });
        mixer.useClips = true;
        mixer.bank.lean = lean;
        mixer.samples = live.samples;
        mixer.out.connect(ctx.destination);
        // the master sweeps, where they are by now; whole turns in a file that goes round
        mixer.sweep = (name) => {
          let hz = name === 'underwater' ? UNDERWATER_HZ[level(masterFx.underwater)] : name === 'wobble' ? WOBBLE_HZ[level(masterFx.wobble)] : 0;
          if (seamless && hz) hz = Math.max(1, Math.round(hz * frames / sr)) * sr / frames;
          const turn = hz * from / sr;
          return { hz, phase: turn - Math.floor(turn) };
        };
        // settings that change on the way glide at the moment they would live
        let now = 0;
        mixer.ramp = (param, value, tc = 0.03) => { if (now > 0) param.setTargetAtTime(value, now, tc); else param.value = value; };
        await mixer.ready;

        const list = [], laps = seamless ? [Math.floor(from / frames), Math.floor((to - 1) / frames)] : [0, 0];
        const early = tempos.length > 1 ? Math.round(TEMPO_LEAD * sr) : 0;
        let stepDur = tempos[tempos.length - 1].stepDur;
        if (!seamless || tempos.length === 1) stepDur = tempos[0].stepDur;
        for (let k = laps[0]; k <= laps[1]; k++) {
          for (const x of tempos) {
            const at = Math.round(x.t * sr) + k * frames - early - from;
            if (at <= 0) stepDur = x.stepDur; else if (at < to - from) list.push({ at, tempo: x.stepDur });
          }
          for (const x of plays) { const at = x.at + k * frames - from; if (at >= 0 && at < to - from) list.push({ at, play: x }); }
        }
        list.sort((x, y) => x.at - y.at);                                 // (stable: notes of one moment keep their order)
        mixer.setMaster(masterFx, stepDur);
        for (const x of list) if (x.play) mixer.bus(x.play.inst);         // the volumes and the shared echo and room are there from the start
        for (const { at, tempo, play } of list) {
          const t = at / sr;
          now = t;
          if (tempo) { mixer.setMaster(masterFx, tempo); continue; }
          const b = mixer.bus(play.inst), clip = play.key && clips.get(play.key);
          if (clip) mixer.playClip(b, clip, t);
          else if (play.d.direct) mixer.playSample(b.node, play.d, t);
          else mixer.playLive(b, play.inst, play.d, t, play.v, play.from);        // its clip would not render: the live voice
        }
        return await startRendering(ctx, RENDER_TIMEOUT_MS);
      } finally {
        free();
      }
    }
  } finally {
    if (bank) bank.paused = true;
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}
