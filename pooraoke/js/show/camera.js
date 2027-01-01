// The camera: wide as a rule with a very slow drift; now and then it leans in on the singer in a quiet line, on a soloist, on a big poop, and is back
// out before the next part. It eases always, holds a shot for four bars at the least and never comes nearer than CAMERA.near. The friends are kept in
// the lower part of the picture: words lie over the top. From the Studio's (poostudio/js/stage/camera.js) are the knock and the edges.
import { CAMERA } from '../core/catalog.js';
import { clamp, num } from './parts.js';

export class Camera {
  constructor(S) { this.S = S; this.cam = { x: 0, y: 0, zoom: 1 }; this.sung = -99; this.clear(); }
  clear() { this.shot = 'wide'; this.on = null; this.until = 0; this.since = -99; this.jolts = 0; this.vx = this.vz = this.vy = 0; const g = this.wide(); this.x = g.x; this.z = g.z; this.y = this.frameY(g.z, 0); this.apply(); }
  jolt(k) { this.jolts = Math.min(1, Math.max(this.jolts, k)); }
  /** everybody, with room for their arms */
  wide() {
    const S = this.S; let lo = 1e9, hi = -1e9; for (const a of S.cast) if (a.role !== 'leaving') { const x = a.home.x; if (x < lo) lo = x; if (x > hi) hi = x; } if (hi < lo) lo = hi = S.W / 2;
    const span = hi - lo + 330 * S.U; return { x: S.W / 2 + ((lo + hi) / 2 - S.W / 2) * 0.6, z: clamp(S.W / Math.max(span, S.W / 1.52), 1, 1.52) };
  }
  /** the floor line sits low in the picture; with the words at the bottom, as high as it can */
  frameY(z, low) { const S = this.S, h = S.H / z; return S.line(40) + (0.155 + 0.13 * low) * h - h / 2; }
  /** the plan of the next bars: is there somebody to look at? */
  plan(p) {
    const S = this.S, N = S.now, hold = (this.shot === 'wide' ? 32 : 16) / (S.settings.camera > 1 && this.shot === 'wide' ? 2 : 1); if (!S.settings.camera || S.B - this.since < hold || S.finale) return; const r = S.R.next(), lively = S.settings.camera > 1 ? 1.5 : 1;
    if (p.kind === 'solo' && S.soloist && r < 0.6 * lively) this.look(S.soloist, 1.22, p.end); else if (S.singer && N.singing && (p.part === 0 ? r < 0.5 * lively : r < 0.16 * lively)) this.look(S.singer, p.part === 0 ? 1.3 : 1.2, Math.min(p.end, S.B + 16)); else if (this.shot !== 'wide') this.back();
  }
  look(a, by, until) { this.shot = 'on'; this.on = a; this.by = by; this.until = until; this.since = this.S.B; }
  back() { this.shot = 'wide'; this.on = null; this.since = this.S.B; }
  /** something worth a small push, if nothing else is on */
  poo(a, dur, rank) { const S = this.S; if (!S.settings.camera || rank < 2 || this.shot !== 'wide' || S.B - this.since < 32 || !a) return; this.look(a, 1.14, S.B + Math.max(8, dur / S.spb)); }
  step(h) {
    const S = this.S, c = S.settings.camera, w = this.wide(); let z = w.z, x = w.x, soft = 1.5;
    if (this.shot === 'on' && (!this.on || !this.on.on || S.B >= this.until || this.on.role === 'leaving' || !c)) this.back();
    if (this.shot === 'on') { z = w.z * (1 + (this.by - 1) * (c > 1 ? 1.35 : 1)); x = w.x + (this.on.x - w.x) * 0.42; }
    if (S.resting || S.finale) z *= 0.9;      // cards hang over their heads then
    z = clamp(z, 1, CAMERA.near); if (c) { const t = S.time; z *= 1.012 + 0.012 * Math.sin(t * 0.21) * c; x += Math.sin(t * 0.137) * 15 * S.U * c; }
    if (c > 1 && S.now.playing && S.now.energy > 1.3) z *= 1 + 0.006 * S.pulse;
    // two springs in a row would be smoother still; one, critically damped and slow, is smooth enough that nobody sees it start
    const k = soft, ax = (x - this.x) * k * k - this.vx * 2 * k, az = (z - this.z) * k * k - this.vz * 2 * k; this.vx += ax * h; this.vz += az * h; this.x += this.vx * h; this.z += this.vz * h;
    const low = clamp((num(S.settings.lyricPos, 0) - 0.5) * 2.4, 0, 1) * (S.settings.lyrics ? 1 : 0), y = this.frameY(this.z, low); this.y += (y - this.y) * Math.min(1, h * 5);
    this.jolts *= Math.exp(-h * 7); if (this.jolts < 0.01) this.jolts = 0; this.apply();
  }
  apply() {
    const S = this.S, t = num(S.time), a = (S.settings && S.settings.camera ? this.jolts : 0) * 0.5, z = clamp(num(this.z, 1), 1, CAMERA.near), w = S.W / z / 2, h = S.H / z / 2, r = a * 9 * S.U / Math.sqrt(z), c = this.cam;
    c.zoom = z; c.x = clamp(num(this.x, S.W / 2) + Math.sin(t * 71) * r, w, Math.max(w, S.W - w)); c.y = clamp(num(this.y, S.H / 2) + Math.sin(t * 83 + 1) * r, h, Math.max(h, S.H - h)); this.left = c.x - w; this.right = c.x + w; this.top = c.y - h; this.bottom = c.y + h;
  }
}
