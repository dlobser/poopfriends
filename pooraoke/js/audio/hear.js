// Finding a voice in what the microphone hears while the loudspeakers play the song into it. Pure arithmetic: runs in mic-worklet.js and
// under node (dev/audio-test.mjs tries it on made-up bands and singers).
// The song is known: it is given beside the microphone. Both go through the same eight filters over the range of a voice; a hundred times a
// second, for each band, the loudness the song should have in the room is worked out (how much of that band comes back, learned slowly, how
// late, learned too, and a tail for the echo of the room), and what is louder than that is somebody singing. Without the song beside it
// (Safari, Firefox) the same sum follows the slow floor of the room instead. Nothing is kept but these few numbers.
const BANDS = [250, 320, 410, 520, 660, 840, 1070, 1370, 1740, 2220, 2830], N = BANDS.length, LAGS = 50, FRAME = .01, TAIL = .85, OVER = 2.5, SURE = -8, ALONE = 12;      // (in dB, but TAIL: chosen by dev/audio-test.mjs)
const dB = (p) => 10 * Math.log10(p + 1e-12), un = (d) => Math.pow(10, d / 10), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** a band-pass (RBJ, 0 dB at its middle), twice over, and the power that comes out */
class Band {
  constructor(f, sr, q = 3.2) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al; this.b = al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0; this.s = new Float64Array(8); this.e = 0; }
  run(x) { const s = this.s, y = this.b * (x - s[1]) - this.a1 * s[2] - this.a2 * s[3]; s[1] = s[0]; s[0] = x; s[3] = s[2]; s[2] = y; const z = this.b * (y - s[5]) - this.a1 * s[6] - this.a2 * s[7]; s[5] = s[4]; s[4] = y; s[7] = s[6]; s[6] = z; this.e += z * z; }
}
export class Hear {
  constructor(sr) {
    this.sr = sr; this.size = Math.round(sr * FRAME); this.n = 0; this.mic = BANDS.map((f) => new Band(f, sr)); this.ref = BANDS.map((f) => new Band(f, sr));
    this.past = Array.from({ length: LAGS + 2 }, () => new Float64Array(N)); this.head = 0; this.frames = 0; this.gain = new Float64Array(N).fill(0); this.known = new Float64Array(N); this.usual = new Float64Array(N); this.met = new Float64Array(N); this.usually = -60; this.floor = new Float64Array(N).fill(-120); this.tail = new Float64Array(N); this.sm = new Float64Array(N);
    this.fit = Array.from({ length: LAGS }, () => new Float64Array(6)); this.lag = 4; this.level = 0; this.top = -45; this.heard = false; this.quietRef = 1e9; this.trust = 0; this.sure = 0;
  }
  /** mic and ref: samples of the same moment (ref may be null). Calls done(level 0..1) at every hundredth of a second. */
  push(mic, ref, done) {
    for (let i = 0; i < mic.length; i++) { const x = mic[i], y = ref ? ref[i] : 0; for (let b = 0; b < N; b++) { this.mic[b].run(x); this.ref[b].run(y); } if (++this.n >= this.size) { this.n = 0; this.frame(); if (done) done(this.level); } }
  }
  frame() {
    const L = this.past.length, now = this.past[this.head = (this.head + 1) % L]; this.frames++; let any = 0;
    for (let b = 0; b < N; b++) { now[b] = this.ref[b].e / this.size; any += now[b]; this.ref[b].e = 0; this.sm[b] = this.mic[b].e / this.size; this.mic[b].e = 0; }
    if (any > 1e-8) { if (this.quietRef > 60) { for (const f of this.fit) f.fill(0); this.known.fill(0); this.trust = 0; } this.quietRef = 0; } else this.quietRef++;
    const song = this.quietRef < 60; let ear = 0; for (let b = 0; b < N; b++) ear += this.sm[b];
    // how late does the room answer? the delay at which the ups and downs of the two go together best
    // (not while somebody sings over it, once it is known: unless that never ends, which means it is known wrong)
    this.busy = (this.busy || 0) + ((this.level > .15 ? 1 : 0) - (this.busy || 0)) * .0025; if (song && ear > 1e-10 && (this.level < .15 || this.trust < 60 || this.busy > .85)) {
      let best = -1, at = this.lag;
      for (let k = 0; k < LAGS; k++) { const p = this.past[(this.head - k + L) % L], f = this.fit[k]; let x = 0, y = 0; for (let b = 0; b < N; b++) { x += dB(p[b] + 1e-9); y += dB(this.sm[b] + 1e-9); } x /= N; y /= N; const a = .005; f[5]++; const r = Math.max(a, 1 / f[5]); f[0] += (x - f[0]) * r; f[1] += (y - f[1]) * r; const dx = x - f[0], dy = y - f[1]; f[2] += (dx * dx - f[2]) * r; f[3] += (dy * dy - f[3]) * r; f[4] += (dx * dy - f[4]) * r; const c = f[4] / Math.sqrt(f[2] * f[3] + 1e-9); if (c > best) { best = c; at = k; } }
      if (this.fit[0][5] > 40 && best > .3 && at !== this.lag && best > this.fit[this.lag][4] / Math.sqrt(this.fit[this.lag][2] * this.fit[this.lag][3] + 1e-9) + .03) { if (Math.abs(at - this.lag) > 1) this.known.fill(0); this.lag = at; } this.sure = best; if (this.fit[0][5] > 60 && (best > .6 || this.fit[0][5] > 400)) this.trust++;
    }
    let voice = 0, room = 0;
    for (let b = 0; b < N; b++) {
      const m = this.sm[b], md = dB(m); let r = 1;
      if (song) { let p = 0; for (let k = -1; k <= 1; k++) p = Math.max(p, this.past[(this.head - clamp(this.lag + k, 0, LAGS - 1) + L) % L][b]); r = this.tail[b] = Math.max(p, this.tail[b] * TAIL); }
      // the quiet of the room: down at once, up slowly
      this.floor[b] = this.frames < 3 ? md : md < this.floor[b] ? this.floor[b] + (md - this.floor[b]) * .1 : this.floor[b] + .012;
      let want = un(this.floor[b] + 6);
      if (r > 1e-8) {                      // how much of the song comes back in this band (without the song to compare: how loud the band usually is)
        const set = song ? this.gain : this.usual, seen = song ? this.known : this.met, q = md - dB(r), n = ++seen[b]; if (n === 1) set[b] = q; const step = Math.max(song ? .06 : .05, 12 / (n + 4)); set[b] += q > set[b] ? step * .5 : -step * .5;
        want = Math.max(want, un(set[b] + (song ? OVER : ALONE)) * r);
      }
      room += want; if (m > want) voice += m - want;
    }
    // how loud, for this singer: against the loudest they have been, which is at least about as loud as the song
    const v = dB(voice), rd = dB(room), over = v - rd; this.over = over; this.usually = this.frames < 3 ? rd : this.usually + (rd - this.usually) * .005;
    if (over > 0 && v > this.top) this.top += (v - this.top) * .08; else this.top = Math.max(this.usually - 3, this.top - .008, -62);
    const loud = clamp((v - (this.top - 24)) / 17, 0, 1), sure = clamp((over - SURE) / 8, 0, 1), to = (song ? this.known[0] < 80 || this.trust < 60 : this.frames < 60) ? 0 : loud * sure;
    this.level += (to - this.level) * (to > this.level ? .6 : .22); if (this.level < .004) this.level = 0;
  }
}
