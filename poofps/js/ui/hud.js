// The bar and everything else that lies on the picture: a bathroom shelf with a bar of soap (Clean), a raincoat (Coat), the keys, Kengo's face in a round mirror, and the poop he has left;
// the powers and the words at the top; the map. One canvas over the picture with pixels of the same size. It is only drawn again when something on it changed.
import { WEAPONS, AMMO, KEYS, PICKUPS, PLAYER } from '../core/catalog.js';
import { clamp, num, coarse, safely, clock } from './dom.js';
import { POWER as DUEL } from '../duel/rules.js';
import { words, lines, ammoPic, weaponPic, powerPic, coatPic, keyPic } from './pix.js';
import { createMap } from './map.js';
const BAR = 32, NARROW = 226, TIGHT = 208, STAY = 3, FADE = 0.6, FLASH = 1.4, KINDS = Object.keys(AMMO), POWER = { sauce: PICKUPS.sauce.give.time, boots: PICKUPS.boots.give.time, fresh: PICKUPS.fresh.give.time }, SIDE = [['#ffd6e6', '#ff8fc0'], ['#c9ecff', '#73b8f5']];
const PALE = ['#fff8e6', '#f1d9ae'], GOLD = ['#ffe88a', '#f6b62e'], RED = ['#ff9a8a', '#e8413f'], MINT = ['#d5ffe2', '#7fe0a0'], DULL = ['#8fbcc0', '#6f9fa5'];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createHud(app, { locked = () => true, two = null } = {}) {      // two: 1 v 1, { seat, rect() -> { x, y, w, h, lines }, device() } (CONTRACT.md section 20)
  const node = document.createElement('canvas'), g = node.getContext('2d'), view = document.getElementById('view'), map = createMap(); node.className = 'pq-hud'; node.hidden = true;
  const probe = document.createElement('i'); probe.className = 'pq-probe';
  let W = 427, H = 240, px = 3, low = 0, high = 0, sig = '', game = null, told = '', toldAt = null, mine = null, flash = null, look = null, weapon = 0, shake = 0, shakeT = -1, moved = false;
  const hud = {
    node, probe, map, drawn: 0,
    get size() { return { w: W, h: H, px, low, high }; },
    /** how much of the picture the bar covers, in the picture's own lines */
    get barLines() { return Math.ceil((BAR + low) * hud.lines / H); },
    get barPixels() { return (BAR + low) * px; },
    lines: 240, box: null, resize, reset, handle, draw, off,
  };

  function resize() {
    const q = two && two.rect(), w = Math.max(1, q ? q.w : innerWidth), h = Math.max(1, q ? q.h : innerHeight); hud.lines = num(app.renderer && app.renderer.lines, 0) || num(app.settings.lines, 240); if (q) Object.assign(node.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px', right: 'auto', bottom: 'auto' });
    px = h / (q ? q.lines : Math.min(hud.lines, 240)); if (w / px < (two ? TIGHT : NARROW)) px = w / (two ? TIGHT : NARROW);              // a phone held upright: smaller pixels than the picture's, or nothing would fit
    W = Math.round(w / px); H = Math.round(h / px); node.width = W; node.height = H; sig = '';
    const s = getComputedStyle(probe); low = Math.round(num(parseFloat(s.paddingBottom)) / px); high = Math.round(num(parseFloat(s.paddingTop)) / px);
  }
  /** a new game */
  function reset(gm) { game = gm || null; told = ''; toldAt = null; mine = flash = look = null; weapon = game && game.player ? game.player.weapon : 0; map.on = false; still(); sig = ''; }
  function still() { shake = 0; if (moved) { moved = false; view.style.transform = ''; } }
  function off() { still(); }

  /** which side of him something came from: 'left' | 'right' | 'wince' (in front, behind, or nobody knows) */
  function side(e, gm) {
    const p = gm.player; let f = e.from; if (typeof f === 'number' || typeof f === 'string') f = (gm.friends || []).find((q) => q.id === f) || null;
    if (!f || !Number.isFinite(f.x)) f = Number.isFinite(e.x) && Math.hypot(e.x - p.x, e.y - p.y) > 20 ? e : null; if (!f || !p) return 'wince';
    const a = wrap(Math.atan2(f.y - p.y, f.x - p.x) - num(p.angle)); return a > 0.45 && a < 2.7 ? 'left' : a < -0.45 && a > -2.7 ? 'right' : 'wince';
  }
  function handle(events, gm) {
    if (gm !== game) reset(gm); const t = num(gm.time), p = gm.player || {};
    for (const e of events) {
      if (two && e.seat !== two.seat && e.seat !== -1) continue;
      if (two && e.type === 'hitting') { hud.hitAt = t; continue; }
      if (e.type === 'pickup') { const k = PICKUPS[e.what]; flash = { text: k ? k.name : String(e.what || ''), at: t }; look = { how: 'grin', at: t, until: t + 1.1 }; }
      else if (e.type === 'ouch') { const s = side(e, gm); look = { how: s, at: t, until: t + 1.2 }; kick(1.5 + num(e.amount, 8) * 0.22); }
      else if (e.type === 'boom') { const d = Number.isFinite(e.x) ? Math.hypot(e.x - num(p.x), e.y - num(p.y)) : 300; kick(9 * clamp(1 - d / 700, 0, 1)); }
      else if (e.type === 'door' && e.what === 'locked') mine = { text: e.key ? `You need the ${e.key} key.` : 'It will not open from here.', at: t };
      else if (e.type === 'secret') { mine = { text: 'A secret!', at: t, gold: true }; look = { how: 'grin', at: t, until: t + 1.4 }; }
      else if (e.type === 'say' && e.text) mine = { text: e.text, at: t };
    }
  }
  function kick(n) { if (two) return; if (app.settings.shake && n > 0.3) shake = Math.min(8, Math.max(shake, n)); }

  /** the line at the top: the game's own words first; ours when it said nothing */
  function topLine(t) {
    const m = game.message || ''; if (m !== told || game.messageAt !== toldAt) { told = m; toldAt = game.messageAt; if (m) hud.saidAt = num(game.messageAt, t); }
    const a = m ? { text: m, at: hud.saidAt, gold: /secret/i.test(m) } : null, fresh = (x) => x && t - x.at < STAY + FADE;
    const one = fresh(a) && !(fresh(mine) && mine.at > a.at + 0.05) ? a : fresh(mine) ? mine : null; if (!one) return null;
    if (fresh(flash) && one.text.toLowerCase().includes(flash.text.toLowerCase())) return null;                       // the flash says it already
    return { ...one, a: Math.ceil(clamp((STAY + FADE - (t - one.at)) / FADE, 0, 1) * 4) / 4 };
  }

  /* ───────── the shelf ───────── */
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, pic = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y));
  function slab(x, y, w, h) { R('#12303a', x + 3, y, w - 6, h); R('#12303a', x + 1, y + 1, w - 2, h); R('#12303a', x, y + 3, w, h); R('#f4fbf2', x + 3, y + 1, w - 6, 1); R('#bfeee4', x + 2, y + 2, w - 4, 2); R('#6cc5c2', x + 1, y + 4, w - 2, 1); R('#2a858d', x + 1, y + 5, w - 2, h); }
  function well(x, y, w, h) { R('#1c626c', x + 1, y, w - 2, h); R('#1c626c', x, y + 1, w, h - 2); R('#124853', x + 1, y, w - 2, 1); R('#124853', x, y + 1, 1, h - 2); R('#48a5aa', x + 1, y + h, w - 2, 1); }
  function soap(x, y, clean) {
    const k = clamp(clean / PLAYER.clean, 0, 1), w = Math.round(7 + 20 * k), h = Math.round(6 + 4 * k), y0 = y + 10 - h, x0 = x + ((27 - w) >> 1), low2 = clean <= 30;
    R('#1d1226', x0, y0 - 1, w, h + 2); R('#1d1226', x0 - 1, y0, w + 2, h); R('#1d1226', x0 - 1, y0 + 1, w + 2, h - 2);
    R(low2 ? '#d98a8f' : '#ff9dc3', x0, y0, w, h); R(low2 ? '#f2b9b2' : '#ffd6e6', x0 + 1, y0, w - 2, 2); R(low2 ? '#a8565a' : '#dd5f95', x0, y0 + h - 2, w, 2); R(low2 ? '#a8565a' : '#dd5f95', x0 + w - 1, y0 + 2, 1, h - 2);
    if (w > 16) { R('#dd5f95', x0 + 5, y0 + 3, w - 10, 1); R('#ffd6e6', x0 + 5, y0 + 4, w - 10, 1); }
    for (const [at, bx, by, bw] of [[85, 3, 3, 2], [65, 14, 5, 3], [45, 8, 2, 3], [25, 4, 3, 3], [12, 2, 1, 4]]) if (clean < at && bx + bw < w) { R('#6b3f1e', x0 + bx, y0 + by, bw, 2); R('#8f5a2c', x0 + bx, y0 + by, 1, 1); }
    if (clean > PLAYER.clean) { R('#ffffff', x0 + w - 3, y0 - 3, 2, 2); R('#bfeee4', x0 + 1, y0 - 2, 2, 2); R('#ffffff', x0 + 4, y0 - 4, 1, 1); }          // suds: cleaner than clean
  }
  const LOOKS = { ahead: 0, left: -2, right: 2, wince: 0, grin: 0 };
  /** until his own picture is there: a plain round face with ears */
  function plainFace(x, y, how, mess) {
    const d = LOOKS[how] || 0, f = '#62cdb6', s = '#2f9586', h = '#f2b5a8'; R(s, x + 4, y + 1, 4, 8); R(f, x + 5, y + 2, 2, 7); R(s, x + 18, y + 1, 4, 8); R(f, x + 19, y + 2, 2, 7);
    R(s, x + 5, y + 7, 16, 17); R(s, x + 3, y + 9, 20, 13); R(f, x + 5, y + 8, 15, 14); R(f, x + 4, y + 10, 17, 10); R(h, x + 6 + d, y + 10, 14, 11); R(h, x + 7 + d, y + 9, 12, 13);
    if (how === 'wince') { for (const q of [7, 15]) { R('#2a1620', x + q, y + 12, 4, 1); R('#2a1620', x + q + 1, y + 13, 2, 1); } } else for (const q of [7, 15]) { R('#fff', x + q, y + 11, 4, 4); R('#2a1620', x + q + 1 + (d > 0) - (d < 0), y + 12, 2, 3); }
    R('#3a2030', x + 11 + d, y + 16, 4, 2); if (how === 'grin') { R('#3a2030', x + 9, y + 19, 8, 2); R('#fff', x + 10, y + 19, 6, 1); } else if (how === 'wince') R('#3a2030', x + 11, y + 20, 4, 2); else R('#3a2030', x + 10 + d, y + 20, 5, 1);
    for (const [n, a, b, w, e] of [[1, 5, 8, 5, 3], [2, 16, 17, 5, 4], [3, 12, 7, 7, 4], [3, 4, 17, 4, 3], [4, 7, 14, 4, 4], [4, 17, 10, 4, 5]]) if (mess >= n) { R('#6b3f1e', x + a, y + b, w, e); R('#8f5a2c', x + a, y + b, 2, 1); R('#6b3f1e', x + a + 1, y + b + e, 1, 2); }
  }
  /** 1 v 1: the friend he is, in the same mirror */
  function friendly(x, y, how, mess) {
    const s = app.cast && app.cast[game.player.type], f = s && s.frames && ((how === 'wince' && s.frames.hurt_r0) || s.frames.stand_r0); if (!f || !s.img) return; const k = 26 / f.w, w = 26, h = Math.min(30, Math.round(f.h * k)), sh = h / k; g.imageSmoothingEnabled = k < 1; g.drawImage(s.img, f.x, f.y, f.w, sh, x + 4, y + 31 - h, w, h); g.imageSmoothingEnabled = false;
    for (const [n, a, b, c, d] of [[1, 8, 12, 6, 3], [2, 21, 20, 6, 4], [3, 14, 7, 8, 4], [3, 7, 22, 5, 4], [4, 12, 17, 6, 5], [4, 23, 12, 4, 6]]) if (mess >= n) { R('#6b3f1e', x + a, y + b, c, d); R('#8f5a2c', x + a, y + b, 2, 1); R('#6b3f1e', x + a + 1, y + b + d, 1, 2); }
  }
  /** 1 v 1: the score and the clock, top middle */
  function score(s, y) {
    const mid = W >> 1, c = words(s.clock, s.last ? RED : PALE), a = words(s.score[0], SIDE[two.seat], true), b = words(s.score[1], SIDE[1 - two.seat], true), n = words('You', SIDE[two.seat]), m = words(s.them, SIDE[1 - two.seat]); pic(c, mid - c.width / 2, y + 2); pic(a, mid - 20 - a.width, y); pic(b, mid + 20, y); if (W > 190) { pic(n, mid - 24 - a.width - n.width, y + 3); pic(m, mid + 24 + b.width, y + 3); }
  }
  function face(x, y, how, mess) {
    R('#12303a', x + 4, y, 26, 32); R('#12303a', x, y + 4, 34, 24); R('#12303a', x + 2, y + 2, 30, 28); R('#f6ebd6', x + 4, y + 1, 26, 30); R('#f6ebd6', x + 1, y + 4, 32, 24); R('#f6ebd6', x + 3, y + 3, 28, 26); R('#9fdfe8', x + 5, y + 2, 24, 28); R('#9fdfe8', x + 2, y + 5, 30, 22); R('#9fdfe8', x + 3, y + 3, 28, 26); R('#c9f2f4', x + 5, y + 5, 3, 8);
    if (two) { friendly(x, y, how, mess); return; }
    const s = app.cast && app.cast.kengo, f = s && s.frames && (s.frames[`face_${how}_${mess}`] || s.frames[`face_ahead_${mess}`]);
    if (f && s.img) { const k = Math.min(1, 32 / f.w, 32 / f.h), w = Math.round(f.w * k), h = Math.round(f.h * k); g.imageSmoothingEnabled = k < 1; g.drawImage(s.img, f.x, f.y, f.w, f.h, x + 17 - (w >> 1), y + 32 - h, w, h); g.imageSmoothingEnabled = false; } else plainFace(x + 4, y + 4, how, mess);
  }

  function paint(s) {
    g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false; const top = H - BAR - low, p = game.player;
    if (map.on && app.map) { map.draw(g, app.map, p, W, top, app.map.title, game.time); hud.drawn++; }
    // the powers, top left: a picture and how long it has still to run
    let y = (two ? 22 : 5) + high; for (const [k, left] of s.powers) { const c = powerPic()[k]; if (c) pic(c, 5, y); else pic(words(k[0], GOLD), 6, y + 2); R('#1d1226', 16, y + 4, 24, 5); R(left <= (two ? 3 : 5) ? '#e8413f' : '#ffdc6b', 17, y + 5, Math.max(1, Math.round(22 * clamp(left / (two ? DUEL[k] || 15 : POWER[k] || 30), 0, 1))), 3); y += 14; }
    // the words
    const roof = coarse() && hud.roof ? Math.round(hud.roof / px) : high + (two ? 22 : 5); let ty = roof; if (two) score(s, high + 4);
    if (s.mark) for (const [a, b] of [[-5, -5], [-4, -4], [4, -5], [3, -4], [-5, 4], [-4, 3], [4, 4], [3, 3]]) R('#ffffff', (W >> 1) + a, ((H - BAR) >> 1) + b, 1, 1);
    if (s.line) { g.globalAlpha = s.line.a; const one = two && s.loud && words(s.line.text, s.line.gold ? GOLD : PALE); if (one && one.width * 2 <= W - 8) { g.drawImage(one, Math.round((W - one.width * 2) / 2), ty, one.width * 2, one.height * 2); ty += 20; } else for (const l of lines(s.line.text, W - (W > 300 ? 110 : two ? 8 : 12))) { const c = words(l, s.line.gold ? GOLD : PALE); pic(c, (W - c.width) / 2, ty); ty += 10; } g.globalAlpha = 1; ty += 2; }
    if (s.flash) { const c = words(s.flash, s.up < 2 ? PALE : GOLD); g.globalAlpha = s.up > 10 ? 0.5 : 1; const fy = Math.max(ty, roof + 14) + (s.up < 1 ? 2 : 0); pic(c, (W - c.width) / 2, fy); if (s.up < 3) for (const [a, b] of [[-5, 3], [c.width + 3, 1], [-3, 9], [c.width + 1, 8]]) R('#fff8e6', Math.round((W - c.width) / 2 + a), fy + b, 2, 2); g.globalAlpha = 1; }
    if (s.hint) { const c = words(s.hint, PALE); pic(c, (W - c.width) / 2, top - 12); }
    // the shelf: as wide as it needs to be, never the whole of a wide picture
    const w = Math.min(W, W >= 300 ? 328 : W), x = (W - w) >> 1, mid = W >> 1, big = (n, c) => words(n, c, true); slab(x, top, w, BAR + low + 4);
    const fx = mid - 17, room = fx - x - 6; face(fx, top, s.look, s.mess);
    // left: soap, raincoat, keys
    const need = 31 + 21 + (two ? 0 : 11), sp = (room - need) / 3.2; let lx = x + 4 + Math.max(0, sp / 2);
    well(Math.round(lx), top + 7, 31, 23 + low); soap(Math.round(lx) + 2, top + 5, s.clean); const cn = big(s.clean, s.clean <= 30 ? RED : s.clean > 100 ? MINT : PALE); pic(cn, Math.round(lx) + 16 - cn.width / 2, top + 16); lx += 31 + sp;
    pic(coatPic()[s.coat > 0 ? 'on' : 'off'], lx + 4, top + 6); const co = words(s.coat, s.coat > 0 ? GOLD : DULL, false, true); pic(co, lx + 10.5 - co.width / 2, top + 20); lx += 21 + sp;
    if (!two) KEYS.forEach((k, i) => pic(keyPic()[k][s.keys[i] ? 1 : 0], lx + 1, top + 5 + i * 9));
    // right: what this weapon throws, big; the four kinds, small
    const four = 54, rn = 31, rs = (room - four - rn) / 2.5; let rx = fx + 34 + Math.max(2, rs); const kind = s.kind;
    well(Math.round(rx), top + 7, rn, 23 + low); const wp = weaponPic()[s.weapon]; if (wp) pic(wp, Math.round(rx) + 16 - wp.width / 2, top + 4); const an = big(s.ammo, s.dry ? RED : PALE); pic(an, Math.round(rx) + 16 - an.width / 2, top + 17); rx += rn + Math.max(2, rs);
    KINDS.forEach((k, i) => { const ax = Math.round(rx + (i & 1) * 27), ay = top + 6 + (i >> 1) * 12; if (k === kind) { R('#f8bc34', ax, ay, 26, 11); R('#1c626c', ax + 1, ay + 1, 24, 9); } pic(ammoPic()[k], ax, ay + 1); pic(words(s.four[i], s.four[i] ? PALE : DULL), ax + 7, ay + 1); });
    hud.box = { x: x * px, y: top * px, w: w * px, h: (BAR + low) * px };
  }

  function draw(gm, time, on) {
    if (gm && gm !== game) reset(gm);
    if (shake > 0) { const dt = shakeT < 0 ? 0 : clamp(time - shakeT, 0, 0.1); shake -= shake * 7 * dt + dt; if (shake < 0.3 || !app.settings.shake || !on) still(); else { moved = true; view.style.transform = `translate(${(Math.sin(time * 71) * shake).toFixed(1)}px,${(Math.cos(time * 53) * shake * 0.7).toFixed(1)}px)`; } } shakeT = time;
    if (!on || !gm || !gm.player) return;
    const t = num(gm.time), p = gm.player, w = WEAPONS[p.weapon] || WEAPONS[1], am = p.ammo || {};
    if (p.weapon !== weapon) { weapon = p.weapon; if (!flash || t - flash.at > 0.3) flash = { text: w.name, at: t }; }
    if (flash && t - flash.at > FLASH) flash = null; if (look && t > look.until) look = null;
    const clean = Math.max(0, Math.ceil(num(p.clean))), hit = look && look.how !== 'grin' && t - look.at < 0.35;
    const s = {
      clean, coat: Math.max(0, Math.round(num(p.coat))), keys: KEYS.map((k) => !!(p.keys && p.keys[k])), weapon: w.id, kind: w.ammo, ammo: w.ammo ? String(Math.floor(num(am[w.ammo]))) : '*', dry: !!w.ammo && num(am[w.ammo]) < w.use, four: KINDS.map((k) => Math.floor(num(am[k]))),
      look: hit ? 'wince' : look ? look.how : 'ahead', mess: clamp(Math.floor((100 - clean) / 20), 0, 4), powers: Object.entries(p.power || {}).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.ceil(v * 2) / 2]),
      line: topLine(t), flash: flash ? flash.text : '', up: flash ? Math.floor((t - flash.at) * 9) : 0, ...(two ? { mark: t - num(hud.hitAt, -9) < 0.12, score: [p.score, gm.players[1 - two.seat].score], them: gm.players[1 - two.seat].name, clock: clock(gm.left), last: gm.over || gm.left < 30, loud: gm.seats[two.seat].loud === game.messageAt } : {}), hint: !map.on && !locked() ? 'Click to turn with the mouse' : '', roof: coarse() ? hud.roof : 0,
    };
    const now = JSON.stringify(s); if (now === sig && !map.on) return; sig = map.on ? '' : now; hud.state = s; hud.drawn++; paint(s);
  }
  return hud;
}
