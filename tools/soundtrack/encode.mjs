// Samples -> a tagged MP3 at about -16 LUFS, and the measurements of the finished file, decoded again.
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const FF = process.env.FFMPEG || 'C:/_Main/batch/ffmpeg.exe', TARGET = -16, CEILING = -1.6, SQUEEZE = 4;
if (!existsSync(FF)) throw new Error('no ffmpeg at ' + FF + ' (set FFMPEG)');
const ff = (args, raw = false) => { const r = spawnSync(FF, ['-hide_banner', '-nostdin', ...args], { maxBuffer: 1 << 29, encoding: raw ? 'buffer' : 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr).slice(-600)); return raw ? r.stdout : r.stderr; };
export const db = (x) => (x > 1e-9 ? 20 * Math.log10(x) : -180);
/** cut the silence off both ends (what is under -62 dB of full after the piece is brought to a peak of 1), and leave `pad` s of quiet after it */
export function trim(chs, rate, lead = .08, pad = 1.1) {
  const [L, R] = chs; let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); const low = peak * 10 ** (-62 / 20); let a = 0, b = L.length - 1; while (a < b && Math.abs(L[a]) < low && Math.abs(R[a]) < low) a++; while (b > a && Math.abs(L[b]) < low && Math.abs(R[b]) < low) b--;
  const from = Math.max(0, a - Math.round(lead * rate)), body = Math.min(L.length, b + Math.round(.06 * rate)) - from, n = body + Math.round(pad * rate), fade = Math.round(.05 * rate);
  return { cut: from / rate, chs: [L, R].map((c) => { const o = new Float32Array(n); o.set(c.subarray(from, from + body)); for (let i = 0; i < fade; i++) o[body - 1 - i] *= i / fade; for (let i = 0; i < Math.min(from ? 64 : 0, body); i++) o[i] *= i / 64; return o; }) };
}
export const join2 = (list) => [0, 1].map((c) => { const o = new Float32Array(list.reduce((a, l) => a + l[c].length, 0)); let at = 0; for (const l of list) { o.set(l[c], at); at += l[c].length; } return o; });
const loud = (args) => { const t = ff([...args, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']), s = t.slice(t.lastIndexOf('Summary')); const g = (re) => +re.exec(s)[1]; return { lufs: g(/I:\s+(-?[\d.]+) LUFS/), range: g(/LRA:\s+(-?[\d.]+) LU/), peak: g(/Peak:\s+(-?[\d.]+|-inf) dBFS/) }; };
export function encode({ chs, rate, out, tags, scratch }) {
  const raw = join(scratch, 'now.f32'), n = chs[0].length, mix = new Float32Array(n * 2); for (let i = 0; i < n; i++) { mix[i * 2] = chs[0][i]; mix[i * 2 + 1] = chs[1][i]; } writeFileSync(raw, new Uint8Array(mix.buffer));
  try {
    const src = ['-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', raw], was = loud(src); let gain = TARGET - was.lufs, over = was.peak + gain - CEILING, asked = gain; if (over > SQUEEZE) { gain -= over - SQUEEZE; over = SQUEEZE; }
    let made; const limit = over > 0;
    for (let turn = 0; turn < 4; turn++) {
      const f = [`volume=${gain.toFixed(3)}dB`, ...(limit ? ['aresample=176400', `alimiter=limit=${(10 ** (CEILING / 20)).toFixed(4)}:attack=4:release=90:level=disabled`] : []), 'aresample=44100:resampler=swr'].join(',');
      ff(['-y', ...src, '-af', f, '-c:a', 'libmp3lame', '-q:a', '1', '-ar', '44100', '-ac', '2', '-id3v2_version', '3', ...Object.entries(tags).flatMap(([k, v]) => ['-metadata', `${k}=${v}`]), out]); made = loud(['-i', out]);
      const miss = TARGET - made.lufs; if (made.peak > -1.02) { gain -= made.peak + 1.15; continue; }                                      // the MP3's own overshoot
      if (Math.abs(miss) > .35 && miss > 0 && made.peak + miss < -1.1 && !limit) { gain += miss; continue; } if (miss < -.3) { gain += miss; continue; } break;
    }
    return { was, gain: +gain.toFixed(2), limited: limit ? +over.toFixed(1) : 0, short: +(asked - gain).toFixed(1), ...made };
  } finally { rmSync(raw, { force: true }); }
}
const rms = (c, a, b) => { let s = 0; a = Math.max(0, a); b = Math.min(c[0].length, b); for (let i = a; i < b; i++) s += c[0][i] ** 2 + c[1][i] ** 2; return Math.sqrt(s / Math.max(1, 2 * (b - a))); };
/** the finished file, decoded: is it whole, how long, does it start and end quieter than its middle, is there a hole in it */
export function check(out, { looped, expect }) {
  const b = ff(['-v', 'error', '-xerror', '-i', out, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], true), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = x.length / 2, c = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { c[0][i] = x[2 * i]; c[1][i] = x[2 * i + 1]; }
  const SR = 44100, len = n / SR, fails = []; const w = []; for (let t = 0; t + 1 <= len; t++) w.push(rms(c, t * SR, (t + 1) * SR)); const mid = w.slice(Math.floor(w.length * .2), Math.floor(w.length * .8)).sort((a, z) => a - z), middle = mid[Math.floor(mid.length / 2)] || rms(c, 0, n);
  const step = SR / 50, low = 10 ** (-50 / 20); let run = 0, at = 0, hole = 0, holeAt = 0, last = 0; for (let i = 0; i + step <= n; i += step) { if (rms(c, i, i + step) < low) { if (!run) at = i; run++; } else { if (at && run * .02 > hole) { hole = run * .02; holeAt = at / SR; } run = 0; last = (i + step) / SR; } }
  const m = { seconds: +len.toFixed(2), kbps: Math.round(statSync(out).size * 8 / len / 1000), middle: +db(middle).toFixed(1), first2: +db(rms(c, 0, 2 * SR)).toFixed(1), last5: +db(rms(c, n - 5 * SR, n)).toFixed(1), hole: +hole.toFixed(2), tail: +(len - last).toFixed(2) };
  if (Math.abs(len - expect) > .2) fails.push(`length ${len.toFixed(2)} s, made ${expect.toFixed(2)} s`); if (hole > 2) fails.push(`silence of ${hole.toFixed(1)} s at ${holeAt.toFixed(1)} s`);
  if (looped) { if (len < 210 || len > 270) fails.push(`length ${len.toFixed(0)} s is not 3:30 to 4:30`); if (m.first2 > m.middle - .5) fails.push('the first two seconds are not quieter than the middle'); if (m.last5 > m.middle - .5) fails.push('the last five seconds are not quieter than the middle'); }
  return { ...m, fails };
}
/** the same phrase, later on: how different is it from its first time? 0 = the same samples, 1 and more = something else */
export function passes(chs, rate, marks, cut) {
  const first = new Map(), out = []; for (const m of marks) if (m.pass === 1 && m.unit && !first.has(m.unit)) first.set(m.unit, m);
  for (const m of marks) { const f = first.get(m.unit); if (!f || m.pass < 2 || !m.dur) continue; let best = Infinity; const n = Math.floor(Math.min(m.dur, f.dur) * rate);
    for (let s = -3; s <= 3; s++) { const a = Math.round((f.at - cut) * rate), b = Math.round((m.at - cut) * rate) + s; let e = 0, p = 0; for (let i = 0; i < n; i += 5) { const u = chs[0][a + i], v = chs[0][b + i]; e += (u - v) ** 2; p += u * u; } best = Math.min(best, Math.sqrt(e / p)); } out.push({ unit: m.unit, what: m.what, at: +(m.at - cut).toFixed(1), dur: m.dur, change: +best.toFixed(3) }); }
  const total = out.reduce((a, p) => a + p.dur, 0), same = out.filter((p) => p.change < .15).reduce((a, p) => a + p.dur, 0); return { later: out.map(({ dur, ...p }) => p), sameShare: total ? +(same / total).toFixed(2) : null };
}
