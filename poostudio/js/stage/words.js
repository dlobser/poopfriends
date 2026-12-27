// Words: bubbles, cards and what the sign says. A bubble is a box this file has made room for: inside what the camera shows, over nobody's
// face if it can be helped, over no other bubble. The renderer draws a bubble in that box (bx, by, bw, bh) with a tail to (x, y).
import { TIME, STAGE } from '../core/catalog.js';
import { clamp, num, ease } from './parts.js';

const HOWS = { say: 1, shout: 1.24, whisper: 0.8, think: 0.95, sing: 1.04 }, FS = 42, WIDE = 0.57, LINE = 1.16;
const isLetter = (ch) => /[\p{L}\p{N}]/u.test(ch), isVowel = (ch) => /[aeiouyàáâäãåèéêëìíîïòóôöõùúûüýœæøаеёиоуыэюяіїєαεηιουω]/i.test(ch), isLatin = (ch) => /[a-zà-ÿа-яёα-ω]/i.test(ch), glue = (ch) => /[\p{M}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/u.test(ch);

/** cuts[i]: how much of the string i letters are (never half an emoji). beats[i]: a syllable starts with letter i. */
function spell(text) {
  const cuts = [0], beats = []; let n = 0, was = false, since = 0, joined = false;
  for (const ch of text) {
    n += ch.length; if ((glue(ch) || joined) && cuts.length > 1) { cuts[cuts.length - 1] = n; joined = ch === '\u200d'; continue; } joined = false;
    let b = false; if (isLetter(ch)) { since++; if (isLatin(ch)) { const v = isVowel(ch); b = v && !was; was = v; } else { b = !/\d/.test(ch) ? since % 2 === 1 : true; was = false; } } else { was = false; since = 0; } cuts.push(n); beats.push(b);
  }
  if (beats.length && !beats.includes(true)) for (let i = 0; i < beats.length; i++) if (isLetter(text.slice(cuts[i], cuts[i + 1]))) { beats[i] = true; break; }
  return { cuts, beats, n: beats.length };
}
/** Broken into lines the way the bubble will be. */
export function wrap(text, max) { const out = []; for (const w of text.split(/\s+/)) { let q = w; if (!q) continue; const l = out.length - 1; if (l >= 0 && [...out[l]].length + 1 + [...q].length <= max) { out[l] += ' ' + q; continue; } while ([...q].length > max + 4) { const g = [...q]; out.push(g.slice(0, max).join('')); q = g.slice(max).join(''); } out.push(q); } return out.length ? out : ['']; }
const memo = new Map();                                             // a line of the script is spelled out once, not on every key
function known(text) { let m = memo.get(text); if (!m) { if (memo.size > 200) memo.clear(); const q = [...text].length, max = q > 90 ? 24 : q > 45 ? 20 : 16, lines = wrap(text, max); m = { ...spell(text), lines, len: Math.max(3, ...lines.map((l) => { let n = 0; for (const ch of l) n += /[\u1100-\uffff\u{1f000}-\u{1ffff}]/u.test(ch) ? 1.8 : 1; return n; })), k: q > 90 ? 0.72 : q > 45 ? 0.86 : 1 }; memo.set(text, m); } return m; }

export class Words {
  constructor(S) { this.S = S; this.bubbles = []; this.cards = []; this.signs = []; this.pool = []; this.clear(); }
  clear() { this.talks = []; this.now = []; this.bubbles.length = 0; this.cards.length = 0; this.signs.length = 0; }
  say(f, c, D) {
    const S = this.S, text = String(c.text == null ? '' : c.text).replace(/\s+/g, ' ').trim().slice(0, 400) || '...', how = HOWS[c.how] ? c.how : 'say', m = known(text), room = Math.max(0.3, D - Math.min(TIME.sayTail, D * 0.4));
    if (f.talk) f.talk.dead = true; f.talk = { f, how, text, t0: c.t0, dur: Math.max(D, 0.3), spell: Math.min(room, Math.max(0.25, m.n / 15)), cuts: m.cuts, beats: m.beats, n: m.n, lines: m.lines, len: m.len, k: m.k * HOWS[how], i: 0, shown: 0, mouth: 0, al: 1, age: 0, over: false, dead: false, slot: -1, bx: 0, by: 0, bw: 0, bh: 0, side: 1, x: 0, y: 0, fs: FS, set: false };
    this.talks.push(f.talk); S.emit('bubble', f.x, { who: f.id, how }); if (how !== 'think') S.look(f, D + 0.2);
    if (how === 'say' || how === 'shout' || how === 'whisper') { const by = S.cast.filter((q) => q !== f && q.on).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0], to = c.to == null ? null : S.target(typeof c.to === 'string' ? { who: c.to } : c.to), o = to && to !== f ? to : by; f.gaze = o ? { o } : { x: 0, y: 0 }; if (o && !f.busy() && f.turnTo == null && !f.locked) f.faceTo(o.x); f.talk.gaze = f.gaze; }
    if (how === 'shout') { f.sv += 4; S.camera.jolt(0.35); for (const o of S.cast) if (o !== f && !o.busy() && Math.abs(o.x - f.x) < 300 * S.U) o.soon(0.12, 'wince', 0.5, ''); }
  }
  card(c, D) { const how = c.how === 'title' ? 'title' : 'caption', text = String(c.text == null ? '' : c.text).trim(); if (!text) return; this.now = this.now.filter((q) => q.how !== how); this.now.push({ how, text, t0: c.t0, dur: Math.max(0.5, D) }); this.S.emit('card', this.S.W / 2, { how }); }
  step(dt) {
    const S = this.S, T = this.talks; let k = 0; for (const t of T) { if (t.dead || !t.f.on || t.f.talk !== t) { if (t.f.gaze === t.gaze) t.f.gaze = null; continue; } T[k++] = t; } T.length = k; for (let i = 0; i < k; i++) this.place(T[i], i, dt);
    if (this.now.length) this.now = this.now.filter((c) => S.time < c.t0 + c.dur);
  }
  /** A box for this one, given those that were there before it. It keeps its side of the speaker as long as that works. */
  place(t, n, dt) {
    const S = this.S, U = S.U, f = t.f, C = S.camera.cam, z = C.zoom, vw = S.W / z / 2, vh = S.H / z / 2, pad = 16 * U / z, fs = Math.min(FS * t.k * U / Math.pow(z, 0.85), (2 * vw - 4 * pad) / (t.len * WIDE + 1.8)), w = (t.len * WIDE + 1.7) * fs, h = Math.min(2 * vh - 2 * pad, (t.lines.length * LINE + 1.2) * fs), shy = 34 * U / Math.sqrt(z);
    const L = C.x - vw + pad, R = C.x + vw - pad - w, T = C.y - vh + pad, B = C.y + vh - pad - h, hx = f.hx, top = f.hy - f.hr * (f.stay === 'down' || f.stay === 'sleep' ? 1 : 1.35), want = clamp(hx, C.x - vw, C.x + vw) > C.x ? -1 : 1; let best = -1, cost = 1e9, X = 0, Y = 0;
    for (let i = 0; i < 6; i++) {
      const s = i & 1 ? -want : want; let x, y; if (i < 2) { x = hx + s * w * 0.28 - w / 2; y = top - shy - h; } else if (i < 4) { x = hx + s * (f.hr * 1.5 + shy) - (s < 0 ? w : 0); y = f.hy - h * 0.75; } else { x = hx + s * w * 0.2 - w / 2; y = top - shy - h * 2.15 - 12 * U; }
      const x1 = clamp(x, L, Math.max(L, R)), y1 = clamp(y, T, Math.max(T, B)); let q = i * 0.05 + (Math.abs(x1 - x) + Math.abs(y1 - y)) / (260 * U) * 0.4 - (i === t.slot ? 0.35 : 0);
      for (let j = 0; j < n; j++) { const o = this.talks[j]; q += 40 * over(x1 - 8 * U, y1 - 8 * U, w + 16 * U, h + 16 * U, o.bx, o.by, o.bw, o.bh) / Math.min(w * h, o.bw * o.bh); if (over(hx - 8 * U, y1 + h, 16 * U, Math.max(1, top - y1 - h), o.bx, o.by, o.bw, o.bh) > 0) q += 1.6; }      // the tail would cross it
      for (const o of S.cast) if (o.on) q += (o === f ? 9 : 3) * over(x1, y1, w, h, o.hx - o.hr, o.hy - o.hr, o.hr * 2, o.hr * 2) / (o.hr * o.hr * 4);
      if (q < cost) { cost = q; best = i; X = x1; Y = y1; }
    }
    // whatever was found, two boxes never lie on one another: this one goes up or down until it is clear, whichever is there
    for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) { const o = this.talks[j]; if (over(X, Y, w, h, o.bx, o.by, o.bw, o.bh) <= 0) continue; const up = o.by - h - 8 * U, dn = o.by + o.bh + 8 * U; if (up >= T) Y = up; else if (dn <= B) Y = dn; else { const l = o.bx - w - 8 * U, r = o.bx + o.bw + 8 * U; if (l >= L) X = l; else if (r <= R) X = r; } }
    t.slot = best; if (!t.set) { t.set = true; t.bx = X; t.by = Y; } else { const e = Math.min(1, dt * 9); t.bx += (X - t.bx) * e; t.by += (Y - t.by) * e; t.bx = clamp(t.bx, L, Math.max(L, R)); t.by = clamp(t.by, T, Math.max(T, B)); } t.bw = w; t.bh = h; t.fs = fs;
    for (let j = 0; j < n; j++) { const o = this.talks[j]; if (over(t.bx, t.by, w, h, o.bx, o.by, o.bw, o.bh) > 0) { t.bx = X; t.by = Y; } }
    t.side = t.bx + w / 2 < hx ? -1 : 1; const m = f.turn > 0.6 ? 0 : f.face; t.x = clamp(hx + (t.how === 'think' ? t.side * f.hr * 0.5 : best === 2 || best === 3 ? t.side * f.hr * 0.95 : m * f.hr * 0.35), C.x - vw, C.x + vw); t.y = best === 2 || best === 3 ? f.hy : f.hy - f.hr * 1.02;
  }
  compose() {
    const S = this.S, U = S.U, B = this.bubbles; B.length = 0; let i = 0;
    for (const t of this.talks) { const b = this.pool[i] || (this.pool[i] = {}); i++; b.how = t.how; b.text = t.text; b.shown = t.shown; b.x = t.x; b.y = t.y; b.side = t.side; b.who = t.f.id; b.al = t.al; b.age = t.age; b.bx = t.bx; b.by = t.by; b.bw = t.bw; b.bh = t.bh; b.size = t.fs; b.lines = t.lines; B.push(b); }
    this.cards.length = 0; for (const c of this.now) { const t = S.time - c.t0; this.cards.push({ how: c.how, text: c.text, al: clamp(Math.min(t / 0.18 + 0.02, (c.dur - t) / 0.22), 0, 1), age: t }); }
    this.signs.length = 0; for (const p of S.things.list) if (p.on && p.type === 'sign' && p.text && !p.fly && p.out <= 0) { const k = p.t < 0.45 ? ease(p.t / 0.45) : 1, w = p.w * 0.72 * k, h = p.h * 0.327 * k, y = S.floor - p.y; this.signs.push({ x: p.x - w / 2, y: y - p.h * 0.89 * k, w, h, text: p.text, a: 0, al: clamp(p.textT * 6, 0, 1) }); }
  }
}
function over(ax, ay, aw, ah, bx, by, bw, bh) { const w = Math.min(ax + aw, bx + bw) - Math.max(ax, bx), h = Math.min(ay + ah, by + bh) - Math.max(ay, by); return w > 0 && h > 0 ? w * h : 0; }
