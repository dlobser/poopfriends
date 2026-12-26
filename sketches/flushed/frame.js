/* Flushed styleframe.
   A drawing made in code of one room, at the grain and with the lighting the game would use.
   Nothing here is simulated: the terrain, the poo and the animals are placed by hand below. */
(function () {
  'use strict';

  const W = 480, H = 270, N = W * H, WATER = 215;
  const A = new Float32Array(N * 3);    // surface colour
  const E = new Float32Array(N * 3);    // light given off
  const K = new Uint8Array(N);          // 0 open, 1 masonry, 2 moss, 3 poo, 4 creature, 6 plant or prop
  const BIT = new Uint8Array(N);        // bitten out of the moss
  const Wm = new Uint8Array(N);         // water
  const D = new Float32Array(N);        // depth inside solid
  const G = new Float32Array(N * 3);    // baked light
  const S0 = new Float32Array(N * 3);   // colour x depth shade
  const Bl = new Float32Array(N * 3);   // bloom
  const Bm = new Float32Array(N);       // light shaft
  const Fg = new Float32Array(N);       // mist
  const F = new Float32Array(N * 3);    // lit frame before water
  const lights = [];
  const spores = [];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function hash(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vn(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vn(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  function setA(x, y, r, g, b, k) {
    x |= 0; y |= 0; if (!inside(x, y)) return;
    const i = y * W + x, j = i * 3;
    A[j] = r / 255; A[j + 1] = g / 255; A[j + 2] = b / 255;
    if (k !== undefined) K[i] = k;
  }
  function setE(x, y, r, g, b) {
    x |= 0; y |= 0; if (!inside(x, y)) return;
    const j = (y * W + x) * 3; E[j] = r; E[j + 1] = g; E[j + 2] = b;
  }
  function dot(x, y, c, k, glow) {
    setA(x, y, c[0], c[1], c[2], k);
    const s = glow || 0; setE(x, y, c[0] / 255 * s, c[1] / 255 * s, c[2] / 255 * s);
  }
  const kAt = (x, y) => (inside(x, y) ? K[y * W + x] : 1);
  const light = (x, y, r, g, b, radius, power) => lights.push({ x, y, r, g, b, radius, power });

  /* ---------- the shape of the room ---------- */

  function ceilY(x) {
    let c = 19 + 9 * fbm(x * 0.03, 1.5) + 4 * vn(x * 0.13, 9.2);
    const cell = Math.floor(x / 11), u = (x % 11) / 10;
    if (hash(cell, 31) > 0.62) c += (4 + 7 * hash(cell, 32)) * (1 - Math.abs(u * 2 - 1));
    return Math.round(c);
  }
  const ledgeTop = (x) => 150 + Math.round(1.2 * vn(x * 0.17, 4.1));
  const ledgeEdge = (y) => 152 + (y - 150) * 0.33 + 4 * vn(y * 0.11, 5.3);
  function floorY(x) {
    if (x >= 300) return 205 + Math.round(1.2 * vn(x * 0.15, 2.2));
    if (x >= 280) return Math.round(249 - smooth((x - 280) / 20) * 44);
    return 247 + Math.round(3 * vn(x * 0.07, 2.9));
  }
  const leftW = (y) => 12 + 3 * vn(y * 0.09, 3.3);
  const rightW = (y) => 468 - 3 * vn(y * 0.09, 7.7);
  function masonry(x, y) {
    const inShaft = x >= 126 && x <= 146;
    if (!inShaft && y < ceilY(x)) return true;
    if (x < leftW(y)) return !(y >= 123 && y < 150);
    if (x > rightW(y)) return !(y >= 112 && y < 140);
    if (y >= ledgeTop(x) && x < ledgeEdge(y)) return true;
    if (y >= floorY(x)) return true;
    if (x >= 392 && y >= 140 && y < 156 + Math.min(13, (x - 392) * 0.24)) {
      return !(x < 394 && (y < 142 || y > 153));
    }
    return false;
  }
  const plugR = (y) => 112 + 9 * vn(y * 0.07, 2.4) + 8 * smooth((y - 118) / 30) + 4 * smooth((50 - y) / 20);

  /* ---------- back wall ---------- */

  const CX = 238, CY = 150, CR = 46;

  function paintBack() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const row = Math.floor(y / 7), off = (row & 1) * 7, bx = Math.floor((x + off) / 14);
      const mort = (y % 7 === 0) || ((x + off) % 14 === 0);
      let v = (0.8 + 0.4 * hash(bx, row)) * (0.62 + 0.7 * fbm(x * 0.017, y * 0.021));
      let r = 38, g = 42, b = 74;
      if (mort) { r = 19; g = 22; b = 40; } else if (hash(bx, row + 500) > 0.93) v *= 0.55;
      const low = smooth((y - 140) / 100) * 0.5;
      r += (22 - r) * low; g += (60 - g) * low; b += (58 - b) * low;
      if ((x >= 146 && x < 160) || (x >= 318 && x < 332)) {
        v *= 1.25; if (x === 159 || x === 331) v *= 0.55; if (x === 146 || x === 318) v *= 1.2;
      }
      setA(x, y, r * v, g * v, b * v, 0);
    }
    // the big culvert
    for (let y = CY - 56; y <= CY + 56; y++) for (let x = CX - 56; x <= CX + 56; x++) {
      const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy);
      if (d < CR) {
        const depth = smooth((y - (CY - CR)) / (CR * 2));
        let r = 9, g = 12, b = 22;
        if (Math.hypot(dx, y - (CY + 5)) < 30) { r = 5; g = 7; b = 13; }
        if (d > CR - 3 && dy < 0) { r *= 0.5; g *= 0.5; b *= 0.5; }
        setA(x, y, r, g, b, 0);
        const hz = depth * depth * 0.15;
        setE(x, y, 0.22 * hz, 0.95 * hz, 0.85 * hz);
      } else if (d < CR + 7) {
        const ang = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 26, seg = Math.floor(ang);
        let v = 0.85 + 0.3 * hash(seg, 99);
        let r = 64, g = 68, b = 104;
        if (ang - seg < 0.1) { r = 28; g = 30; b = 52; }
        if (d < CR + 1.4) v *= 0.6;
        if (d > CR + 5.4 && dy < 0) v *= 1.3;
        setA(x, y, r * v, g * v, b * v, 0);
      }
    }
    for (const x0 of [208, 222, 236, 250, 264]) {
      const broken = x0 === 236 || x0 === 250;
      for (let y = CY - CR; y < CY + CR; y++) {
        if (Math.hypot(x0 + 1 - CX, y - CY) >= CR) continue;
        if (broken && y > CY - CR + (x0 === 236 ? 17 : 11) && y < CY + CR - 9) continue;
        setA(x0, y, 44, 48, 72); setA(x0 + 1, y, 15, 17, 30);
        setE(x0, y, 0, 0, 0); setE(x0 + 1, y, 0, 0, 0);
      }
    }
    // old pipework on the back wall
    const shade = [[96, 70, 62], [124, 90, 74], [86, 60, 54], [84, 58, 52], [78, 54, 50], [62, 44, 46], [56, 40, 44], [38, 28, 36]];
    const pipePx = (x, y, s) => {
      let c = shade[s];
      const rust = fbm(x * 0.11, y * 0.2 + 5);
      if (rust > 0.6) c = [c[0] * 1.3 + 14, c[1] * 1.05, c[2] * 0.8];
      setA(x, y, c[0] * 0.82, c[1] * 0.82, c[2] * 0.86);
    };
    for (let x = 190; x < W; x++) for (let s = 0; s < 8; s++) pipePx(x, 62 + s, s);
    for (let y = 0; y < 66; y++) for (let s = 0; s < 8; s++) pipePx(190 + s, y, s);
    for (let x = 190; x < W; x++) {
      if ((x - 190) % 58 >= 53 && (x - 190) % 58 < 57) for (let y = 59; y < 73; y++) {
        const hi = (x - 190) % 58 === 53;
        setA(x, y, hi ? 104 : 70, hi ? 82 : 54, hi ? 80 : 58);
      }
    }
    for (let y = 56; y <= 76; y++) for (let x = 342; x <= 362; x++) {      // valve wheel
      const d = Math.hypot(x - 352, y - 66);
      if (d > 6.6 && d < 8.8) setA(x, y, d < 7.6 ? 176 : 122, 52, 62);
      else if (d < 6.6 && (x === 352 || y === 66)) setA(x, y, 150, 46, 56);
      if (d < 2) setA(x, y, 96, 96, 110);
    }
  }

  /* ---------- solid ground, moss, the bitten tunnel ---------- */

  function buildSolids() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (masonry(x, y)) K[y * W + x] = 1;

    // the moss mound that used to block the ledge
    for (let y = 10; y < 152; y++) for (let x = 15; x <= Math.round(plugR(y)); x++) if (!K[y * W + x]) K[y * W + x] = 2;
    // a thin carpet on every top surface above the waterline
    for (let x = 0; x < W; x++) for (let y = 100; y < WATER - 1; y++) {
      if (K[y * W + x] !== 1 || K[(y - 1) * W + x] !== 0) continue;
      if (x < 28 || (y > 110 && y < 142 && x > 455)) continue;
      const t = 1 + Math.floor(2.4 * vn(x * 0.13, y * 0.05 + 20)) + (hash(x, 61) > 0.86 ? 1 : 0);
      for (let k = 1; k <= t; k++) if (!K[(y - k) * W + x]) K[(y - k) * W + x] = 2;
    }
    // eat a tunnel through the mound, one bite at a time
    const bites = [];
    for (let cx = 10; cx <= 136; cx += 4) bites.push([cx, 137 - Math.round(4 * Math.sin(cx * 0.085) + 2 * Math.sin(cx * 0.23 + 1)), 8 + (hash(cx, 5) > 0.5 ? 1 : 0)]);
    for (let k = 0; k < 5; k++) bites.push([70 + k * 4, 128 - k * 6, 6]);       // a side trip, abandoned
    for (const [cx, cy, r] of bites) {
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (!inside(x, y) || Math.hypot(x - cx, y - cy) > r + 0.3) continue;
        const i = y * W + x;
        if (K[i] === 2) { K[i] = 0; BIT[i] = 1; }
      }
    }

    // a sealed pocket under the ledge
    for (let y = 186; y < 224; y++) for (let x = 44; x < 100; x++) {
      const q = ((x - 72) / 19) ** 2 + ((y - 206) / 11) ** 2 + 0.25 * vn(x * 0.3, y * 0.3);
      if (q < 1) K[y * W + x] = 0;
    }
    for (const [bx, by, br] of [[124, 92, 6], [127, 100, 5]]) {
      for (let y = by - br; y <= by + br; y++) for (let x = bx - br; x <= bx + br; x++) {
        const i = y * W + x; if (Math.hypot(x - bx, y - by) <= br + 0.3 && K[i] === 2) { K[i] = 0; BIT[i] = 1; }
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, k = K[i];
      if (k === 7) {
        const n = fbm(x * 0.12, y * 0.12), edge = kAt(x, y - 1) !== 7 || kAt(x - 1, y) !== 7;
        let r = 206 + 24 * n, g = 186 + 24 * n, b = 110 + 30 * n;
        if (edge) { r = 244; g = 232; b = 170; } else if (hash(x, y) > 0.9) { r -= 46; g -= 44; b -= 30; }
        setA(x, y, r, g, b);
      } else if (k === 1) {
        const row = Math.floor(y / 6), off = (row & 1) * 6, bx = Math.floor((x + off) / 12);
        const mort = (y % 6 === 0) || ((x + off) % 12 === 0);
        let v = (0.82 + 0.36 * hash(bx + 40, row + 40)) * (0.75 + 0.5 * fbm(x * 0.03 + 5, y * 0.03));
        let r = 88, g = 80, b = 114;
        if (mort) { r = 50; g = 46; b = 74; }
        const low = smooth((y - 190) / 50) * 0.6;
        r += (48 - r) * low; g += (66 - g) * low; b += (70 - b) * low;
        const seam = Math.abs(x - (70 + 5 * Math.sin(y * 0.14))) < 4.2 && y > 152 && y < 197;
        if (seam) { r = 128; g = 112; b = 104; if (hash(x, y) > 0.7) { r = 78; g = 68; b = 74; } v = 1; }
        if (kAt(x, y - 1) === 0) v *= 1.45; else if (kAt(x, y + 1) === 0) v *= 0.6;
        setA(x, y, r * v, g * v, b * v);
        if (hash(x * 7 + 3, y * 3 + 1) > 0.9987 && y > 160) { setA(x, y, 150, 240, 255); setE(x, y, 0.2, 0.55, 0.65); }
      } else if (k === 2) {
        const n = fbm(x * 0.09, y * 0.09), s = hash(x, y);
        let r = 40 + 30 * n, g = 98 + 52 * n, b = 58 + 14 * n;
        if (s > 0.9) { r += 34; g += 44; b += 6; } else if (s < 0.12) { r -= 14; g -= 30; b -= 14; }
        const up = kAt(x, y - 1);
        if (up === 0 && !BIT[(y - 1) * W + x]) { r = 126; g = 196; b = 96; }
        const near = BIT[i - 1] || BIT[i + 1] || BIT[i - W] || BIT[i + W];
        if (near) { r = 24; g = 62; b = 46; }
        const clump = fbm(x * 0.045 + 30, y * 0.045);
        if (clump > 0.6) { r *= 0.7; g *= 0.74; b *= 0.8; } else if (clump < 0.36) { r *= 1.15; g *= 1.12; }
        setA(x, y, r, g, b);
        const sp = hash(x * 3 + 1, y * 5 + 2);
        if (sp > 0.9965 && !near) { setA(x, y, 232, 70, 96); setA(x + 1, y, 180, 44, 76); }
        else if (sp < 0.0025 && !near) { setA(x, y, 190, 255, 220); setE(x, y, 0.5, 0.9, 0.7); }
      }
    }
    // crumbs left on the tunnel floor
    for (let x = 30; x < 150; x++) if (hash(x, 444) > 0.8) {
      const y = ledgeTop(x) - 1;
      if (K[y * W + x] === 0 && x > 26) dot(x, y, [70, 130, 74], 6);
    }
    // roots and moss hanging from the ceiling
    for (let x = 14; x < 468; x++) {
      if (hash(x, 77) < 0.7 || (x >= 124 && x <= 148)) continue;
      let y = 0; while (y < 80 && K[y * W + x] === 1) y++;
      if (y >= 80 || y < 6) continue;
      const len = 3 + Math.floor(hash(x, 78) * 12);
      for (let k = 0; k < len; k++) {
        if (K[(y + k) * W + x]) break;
        const g = hash(x, 79) > 0.5;
        dot(x, y + k, g ? [36, 84, 58] : [58, 50, 60], 6);
        if (k === len - 1 && hash(x, 80) > 0.72) { dot(x, y + k, [170, 255, 130], 6, 0.9); light(x, y + k, 0.55, 1, 0.4, 9, 0.35); }
      }
    }
    // grate over the shaft
    for (let x = 125; x <= 147; x++) for (let y = 3; y <= 4; y++) if ((x - 125) % 4 < 2) dot(x, y, [24, 26, 40], 6);
    // pipe collars at the way in and the way out
    for (let y = 118; y < 123; y++) for (let x = 0; x < 18; x++) setA(x, y, y === 118 ? 150 : 104, y === 118 ? 150 : 106, y === 118 ? 170 : 128, 1);
    for (let y = 107; y < 112; y++) for (let x = 457; x < W; x++) setA(x, y, y === 107 ? 176 : 124, y === 107 ? 160 : 112, y === 107 ? 150 : 116, 1);
    for (let y = 112; y < 140; y++) for (let x = 462; x < W; x++) {
      const f = smooth((x - 462) / 18);
      setA(x, y, 60 + 60 * f, 40 + 30 * f, 30 + 8 * f, 0);
      setE(x, y, 1.0 * f * 0.9, 0.62 * f * 0.9, 0.24 * f * 0.9);
    }
    for (let y = 123; y < 150; y++) for (let x = 0; x < 14; x++) { setA(x, y, 8, 12, 18, 0); setE(x, y, 0, 0, 0); }
  }

  /* ---------- things in the room ---------- */

  function sprite(rows, pal, x, y, kind) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
      const c = pal[rows[j][i]]; if (!c) continue;
      dot(x + i, y + j, c, kind === undefined ? 4 : kind, c[3] || 0);
    }
  }

  function cube(x, y, fresh) {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      if ((i === 0 || i === 6) && (j === 0 || j === 6)) continue;
      let r = 128, g = 76, b = 40;
      if (j === 0) { r = 186; g = 122; b = 64; } else if (i === 0) { r = 154; g = 96; b = 50; }
      if (j === 6 || i === 6) { r = 72; g = 42; b = 28; }
      else if (i > 0 && j > 0 && hash(x + i, y + j) > 0.84) { r -= 22; g -= 16; b -= 8; }
      if (fresh) { r *= 1.2; g *= 1.16; b *= 1.06; }
      dot(x + i, y + j, [r, g, b], 3);
    }
    if (fresh) { dot(x + 1, y + 1, [240, 204, 150], 3); dot(x + 2, y + 1, [216, 172, 116], 3); }
  }
  // stack cubes on whatever is at the bottom of this column until the top reaches topY
  function column(x, topY, wobble) {
    let y = topY; while (y < H && kAt(x + 3, y) !== 1 && kAt(x + 3, y) !== 3 && kAt(x + 3, y) !== 7) y++;
    while (y - 7 >= topY) { y -= 7; cube(x + (wobble && hash(x, y) > 0.7 ? 1 : 0), y); }
    return y;
  }

  const CYAN = [86, 236, 255], PINK = [255, 96, 208], LIME = [170, 255, 130];

  function mushroom(x, size, col, bite, y0) {
    let y = y0 || 60; while (y < H && K[y * W + x] !== 1 && K[y * W + x] !== 2) y++;
    y--;
    const stem = 2 + size, w = 1 + size * 2, ch = 1 + size;
    for (let k = 0; k < stem; k++) dot(x, y - k, [200, 214, 204], 6, 0.12);
    const top = y - stem;
    for (let dx = -w; dx <= w; dx++) {
      const hh = Math.round(ch * Math.sqrt(1 - (dx / (w + 0.6)) * (dx / (w + 0.6))));
      for (let k = 0; k < hh; k++) {
        if (bite && Math.hypot(dx - w, k - 1) < 2.6) continue;
        const under = k === 0 && size > 1;
        const c = under ? [col[0] * 0.55, col[1] * 0.55, col[2] * 0.6] : col;
        dot(x + dx, top - k, c, 6, under ? 0.35 : 0.8);
      }
    }
    light(x, top - 1, col[0] / 255, col[1] / 255, col[2] / 255, 12 + size * 7, 0.55 + size * 0.22);
    spores.push({ x, y: top - ch, col, n: 2 + size * 2 });
  }

  const HERO = [
    '...oo..............',
    '..oppo...ooooo.....',
    '..offfoooffffffoo..',
    '.offfffffffffffffo.',
    'offfffffffffffffffo',
    'offwefffffffffffffo',
    'offeefffffffffffddo',
    'nnnfffcffffffffdddo',
    'nnnfffffffffffddddo',
    '.offfffllllfffdddpo',
    '..oofllllllffddpppo',
    '...offoooooofffppo.',
    '...offo....offfoo..',
    '...oooo....oooo....',
  ];
  const HERO_PAL = {
    o: [40, 24, 34], f: [198, 134, 86], l: [242, 208, 162], d: [142, 92, 66], n: [48, 30, 40],
    e: [22, 14, 22], w: [255, 255, 255], c: [240, 130, 124], p: [255, 132, 162],
  };
  const FROG = ['......gg..', '.....gwkg.', '..ggggggg.', '.ggggggggy', 'gggyyygg..', 'gg.gg.gg..'];
  const FROG_PAL = { g: [84, 190, 98], y: [216, 228, 122], w: [240, 250, 230], k: [16, 20, 24] };
  const FISH = [
    '....ooo......', '..ooOOOoo...t', '.oOOOOOOOo.tt', 'oeOOOOOOOOttt', '.oOOyyOOOo.tt', '..ooyyyoo...t', '....ooo......',
  ];
  const FISH_PAL = { O: [255, 146, 44, 0.75], o: [214, 98, 32, 0.5], y: [255, 214, 110, 0.8], t: [255, 176, 96, 0.5], e: [20, 14, 14] };
  const BAT = ['..o..', '.ooo.', 'owowo', 'owowo', 'ooooo', '.ror.', '.ooo.', '.o.o.'];
  const BAT_FLY = ['o...o.o...o', 'oo.ooooo.oo', 'oooorwroooo', '.oo.ooo.oo.', '..o.....o..'];
  const BAT_PAL = { o: [58, 48, 88], w: [92, 76, 130], r: [255, 84, 128, 1.3] };
  const SNAIL = ['.....sss.', '....sSSSs', 'e...sSsSs', 'b.e.sSSSs', 'bbbbbsssb', '.bbbbbbbb'];
  const SNAIL_PAL = { s: [150, 104, 62], S: [222, 168, 90], b: [172, 196, 146], e: [20, 20, 24] };
  const BEETLE = ['..kKKKk.', 'hkKKtKKk', 'hkKKKKKk', '..l.l.l.'];
  const BEETLE_PAL = { k: [24, 30, 56], K: [44, 64, 118], t: [96, 214, 224, 0.5], h: [18, 18, 30], l: [14, 14, 22] };

  let heroX = 0, heroY = 0;

  function placeThings() {
    // the cube tower he is riding up, with a messy foot
    column(359, 156, true); column(366, 156); column(373, 156, true);
    column(352, 184); column(345, 198); column(380, 191); column(387, 198);
    cube(373, 149, true);
    heroX = 358; heroY = 142;
    sprite(HERO, HERO_PAL, heroX, heroY);
    light(364, 136, 1, 0.92, 0.8, 22, 0.32);

    // a lost ring in the sealed pocket
    for (const [x, y] of [[71, 209], [72, 208], [73, 208], [74, 209], [74, 210], [73, 211], [72, 211], [71, 210]]) dot(x, y, [255, 214, 96], 6, 0.9);
    dot(72, 207, [200, 250, 255], 6, 1.6); dot(73, 207, [150, 230, 255], 6, 1.2);
    light(72, 208, 1, 0.82, 0.4, 13, 0.75);
    for (const [x, y] of [[58, 213], [60, 214], [84, 212], [86, 213], [79, 215]]) dot(x, y, [216, 210, 190], 6);
    // glow paste smeared on the tunnel roof as a lamp
    const paste = (x0, y0, w) => {
      for (let x = -w; x <= w; x++) for (let y = 0; y < 3; y++) {
        if (Math.abs(x) + y * 1.4 > w + 0.4 || hash(x0 + x, y0 + y) > 0.9) continue;
        if (BIT[(y0 + y) * W + x0 + x] || kAt(x0 + x, y0 + y) === 2) dot(x0 + x, y0 + y, [150, 255, 214], 6, 1.2);
      }
      light(x0, y0 + 2, 0.5, 1, 0.8, 20, 0.8);
    };
    for (const x of [40, 104]) { let y = 100; while (y < 150 && !BIT[y * W + x]) y++; paste(x, y - 1, 4); }

    // stepping stones dropped into the pool
    column(196, 206); column(203, 206, true); column(189, 232);
    column(246, 206, true); column(253, 206); column(260, 239);

    // glowing mushrooms
    mushroom(133, 1, CYAN, false, 130); mushroom(141, 3, CYAN, true, 130); mushroom(149, 1, CYAN, false, 130);
    for (const [y, w] of [[48, 3], [64, 4], [80, 3], [112, 4]]) {
      const x = Math.round(plugR(y)), n = Math.abs(w), dir = 1;
      for (let k = 0; k < 2; k++) for (let i = 0; i <= n - k; i++) dot(x + dir * (i + 1), y - k, CYAN, 6, k ? 0.8 : 0.4);
      light(x + dir * 3, y - 2, 0.34, 0.93, 1, 15, 0.55);
      spores.push({ x: x + dir * 3, y: y - 2, col: CYAN, n: 2 });
    }
    mushroom(444, 2, PINK, false, 180); mushroom(453, 1, PINK, false, 180); mushroom(462, 3, PINK, false, 180);
    mushroom(338, 1, PINK, false, 180); mushroom(345, 2, CYAN, false, 180); mushroom(395, 1, CYAN, false, 180); mushroom(398, 1, PINK, false, 180); mushroom(449, 1, CYAN);
    // pink brackets under the shelf
    for (const [x, w] of [[398, 3], [414, 2], [426, 4], [447, 2]]) {
      let y = 150; while (y < 200 && K[y * W + x] === 1) y++;
      for (let k = 0; k < 2; k++) for (let dx = -w + k; dx <= w - k; dx++) dot(x + dx, y + k, PINK, 6, 1.0 - k * 0.3);
      light(x, y + 2, 1, 0.38, 0.82, 16, 0.5);
    }

    // a seed dropping that has sprouted a vine
    for (const [y, a, b] of [[204, 309, 321], [203, 310, 320], [202, 311, 319], [201, 313, 317]]) {
      for (let x = a; x <= b; x++) dot(x, y, y === 201 || x === a ? [122, 86, 58] : [92, 62, 44], 3);
    }
    let px = 315, py = 200;
    for (let s = 0; s <= 1; s += 0.004) {
      const x = Math.round(315 + 8 * Math.sin(s * 5.4) + s * 12), y = Math.round(200 - s * 70);
      if (x === px && y === py && s > 0) continue;
      dot(x, y, (x + y) % 3 ? [64, 146, 80] : [44, 108, 66], 6);
      if (y % 7 === 0 && y !== py) {
        const side = (y / 7) % 2 ? 1 : -1;
        dot(x + side, y, [104, 190, 100], 6); dot(x + side * 2, y - 1, [104, 190, 100], 6); dot(x + side * 2, y, [78, 160, 86], 6);
        dot(x + side * 3, y - 1, [78, 160, 86], 6);
      }
      px = x; py = y;
    }
    const flower = (x, y) => {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) dot(x + dx, y + dy, [255, 120, 176], 6, 0.6);
      dot(x, y, [255, 226, 120], 6, 0.8);
      light(x, y, 1, 0.5, 0.7, 13, 0.6);
    };
    flower(320, 168); flower(309, 150); flower(px + 2, py - 1); flower(332, 141);
    // a seedling on one of the stepping stones
    { let y = 190; while (kAt(256, y) !== 3) y++; y--;
      dot(256, y, [64, 146, 80], 6); dot(256, y - 1, [64, 146, 80], 6); dot(256, y - 2, [64, 146, 80], 6);
      dot(255, y - 2, [104, 190, 100], 6); dot(254, y - 3, [104, 190, 100], 6); dot(257, y - 3, [104, 190, 100], 6); dot(258, y - 4, [104, 190, 100], 6);
      dot(256, y - 4, [255, 236, 140], 6, 0.9); light(256, y - 4, 1, 0.9, 0.5, 8, 0.4); }

    // frog on a lily pad, tongue out for a fly
    for (let x = 270; x <= 285; x++) dot(x, 214, x === 270 || x === 285 ? [44, 120, 80] : [66, 160, 98], 6);
    for (let x = 272; x <= 283; x++) dot(x, 215, [40, 110, 76], 6);
    sprite(FROG, FROG_PAL, 272, 208);
    for (let k = 1; k <= 8; k++) dot(281 + k, 211 - k, [255, 130, 160], 6, 0.3);
    dot(290, 202, [12, 12, 16], 6); dot(291, 201, [200, 210, 220], 6);

    // lily pads
    for (const x0 of [170, 222]) for (let x = x0; x < x0 + 9; x++) dot(x, 214, [58, 146, 92], 6);

    // bats, one on the wing
    for (const x of [262, 272, 334, 388]) { let y = 0; while (K[y * W + x + 2] === 1) y++; sprite(BAT, BAT_PAL, x, y); }
    sprite(BAT_FLY, BAT_PAL, 296, 48);

    // snail with a glowing trail along the shelf
    for (let x = 414; x < 448; x++) if (hash(x, 9) > 0.25) { dot(x, 139, LIME, 6, 0.55); }
    light(430, 138, 0.6, 1, 0.45, 14, 0.3);
    sprite(SNAIL, SNAIL_PAL, 404, 134);
    for (const [x, y] of [[420, 137], [421, 138], [422, 138], [421, 139]]) dot(x, y, [232, 232, 212], 6);   // guano splat

    // dung beetle rolling a ball out of the alcove
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x, y); if (d > 5.3) continue;
      const hi = x + y < -3, lo = x + y > 3;
      dot(424 + x, 199 + y, hi ? [160, 112, 66] : lo ? [74, 48, 34] : [116, 78, 46], 3);
    }
    sprite(BEETLE, BEETLE_PAL, 430, 200);

    // old bones in the ground
    sprite(['....x.x.x...x', '.xx.x.x.x..xx', 'xoxxxxxxxxxx.', '.xx.x.x.x..xx', '....x.x.x...x'], { x: [176, 180, 168], o: [40, 40, 56] }, 388, 238, 1);
    sprite(['.xx.....xx.', 'xxxxxxxxxxx', '.xx.....xx.'], { x: [170, 174, 164] }, 196, 258, 1);

    // goldfish, flushed long ago and doing well
    sprite(FISH, FISH_PAL, 219, 231);
    light(225, 234, 1, 0.55, 0.15, 14, 0.5);
    for (const [x, y] of [[176, 232], [181, 236], [178, 240], [276, 236], [281, 239]]) dot(x, y, [180, 240, 230], 6, 0.8);

    // glow-worm threads
    for (let x = 150; x < 300; x++) {
      if (hash(x, 300) < 0.86 || (x > 186 && x < 202)) continue;
      let y = 0; while (y < 80 && K[y * W + x] === 1) y++;
      const len = 10 + Math.floor(hash(x, 301) * 34);
      for (let k = 2; k < len; k += 3) dot(x, y + k, [150, 240, 255], 6, 0.5);
      dot(x, y + len, [200, 250, 255], 6, 1.2);
      light(x, y + len, 0.4, 0.9, 1, 10, 0.42);
    }

    // algae glowing at the waterline
    for (let x = 150; x < 310; x++) {
      for (let y = WATER - 2; y <= WATER + 3; y++) {
        if (K[y * W + x] !== 1) continue;
        if (kAt(x - 1, y) === 1 && kAt(x + 1, y) === 1) continue;
        if (hash(x, y + 900) > 0.45) dot(x, y, LIME, 1, 0.7);
        light(x, y, 0.5, 1, 0.5, 10, 0.12);
      }
    }
  }

  /* ---------- light ---------- */

  function bake() {
    // room lights that are not attached to an object
    light(476, 126, 1.0, 0.66, 0.3, 58, 1.6);          // the way up
    light(2, 137, 0.3, 0.6, 0.55, 20, 0.5);            // the way in
    light(CX, CY + 30, 0.2, 0.75, 0.7, 40, 0.5);       // haze in the culvert

    // water
    for (let y = WATER; y < H; y++) for (let x = 150; x < 302; x++) {
      const k = K[y * W + x]; if (k !== 1 && k !== 2 && k !== 7) Wm[y * W + x] = 1;
    }

    // the shaft of daylight
    let ray = 0;
    for (let sx = 126; sx <= 146.5; sx += 0.25, ray++) {
      let x = sx; const slope = 0.04 + (sx - 126) / 20 * 0.15;
      const edge = smooth(Math.min(sx - 126, 146.5 - sx) / 7);
      for (let y = 0; y < H; y++, x += slope) {
        const xi = Math.round(x), i = y * W + xi, k = K[i];
        if (y > 6 && (k === 1 || k === 2 || k === 3 || k === 7)) { if (ray % 10 === 0) light(xi, y - 2, 0.7, 0.82, 1, 15, 0.42); break; }
        if (Wm[i]) break;
        Bm[i] += 0.25 * (0.3 + 0.7 * edge) * (1 - y / 320);
      }
    }

    for (const L of lights) {
      const R = Math.ceil(L.radius * 3.2), inv = 1 / (L.radius * L.radius);
      const x0 = Math.max(0, Math.floor(L.x - R)), x1 = Math.min(W - 1, Math.ceil(L.x + R));
      const y0 = Math.max(0, Math.floor(L.y - R)), y1 = Math.min(H - 1, Math.ceil(L.y + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - L.x, dy = y - L.y, q = (dx * dx + dy * dy) * inv;
        if (q > 10) continue;
        const f = L.power / ((1 + q) * (1 + q)) * (1 - q / 10), j = (y * W + x) * 3;
        G[j] += L.r * f; G[j + 1] += L.g * f; G[j + 2] += L.b * f;
      }
    }

    // how deep each solid cell sits: surfaces catch light, insides go dark
    for (let i = 0; i < N; i++) D[i] = (K[i] === 1 || K[i] === 2 || K[i] === 7) ? 99 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!D[i]) continue;
      if (x > 0) D[i] = Math.min(D[i], D[i - 1] + 1);
      if (y > 0) D[i] = Math.min(D[i], D[i - W] + 1);
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x; if (!D[i]) continue;
      if (x < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1);
      if (y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1);
    }
    for (let i = 0; i < N; i++) {
      const k = K[i]; let s = 1;
      if (k === 1) s = Math.max(0.5, 1 - 0.075 * Math.min(D[i] - 1, 8));
      else if (k === 7) s = Math.max(0.8, 1 - 0.04 * Math.min(D[i] - 1, 8));
      else if (k === 2) s = Math.max(0.52, 1 - 0.055 * Math.min(D[i] - 1, 9));
      S0[i * 3] = A[i * 3] * s; S0[i * 3 + 1] = A[i * 3 + 1] * s; S0[i * 3 + 2] = A[i * 3 + 2] * s;
      if (k === 0 || k === 6) {
        const y = (i / W) | 0, x = i % W;
        Fg[i] = 0.05 * fbm(x * 0.015, y * 0.04 + 3) * smooth((y - 80) / 140);
      }
    }

    // bloom: two blurred copies of everything that glows
    const tmp = new Float32Array(N * 3), small = new Float32Array(N * 3), big = new Float32Array(N * 3);
    blur(E, tmp, small, 2); blur(small, tmp, small, 2);
    blur(E, tmp, big, 7); blur(big, tmp, big, 7);
    for (let j = 0; j < N * 3; j++) Bl[j] = small[j] * 0.6 + big[j] * 0.75;
  }

  function blur(src, tmp, dst, r) {
    const n = 2 * r + 1;
    for (let y = 0; y < H; y++) for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += src[(y * W + clamp(x, 0, W - 1)) * 3 + c];
      for (let x = 0; x < W; x++) {
        tmp[(y * W + x) * 3 + c] = s / n;
        s += src[(y * W + clamp(x + r + 1, 0, W - 1)) * 3 + c] - src[(y * W + clamp(x - r, 0, W - 1)) * 3 + c];
      }
    }
    for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[(clamp(y, 0, H - 1) * W + x) * 3 + c];
      for (let y = 0; y < H; y++) {
        dst[(y * W + x) * 3 + c] = s / n;
        s += tmp[(clamp(y + r + 1, 0, H - 1) * W + x) * 3 + c] - tmp[(clamp(y - r, 0, H - 1) * W + x) * 3 + c];
      }
    }
  }

  /* ---------- one frame ---------- */

  const AMB = [0.22, 0.27, 0.46], BEAM = [0.66, 0.8, 1.0], MIST = [0.25, 0.8, 0.75];
  let img = null, glowImg = null, px = null, gx = null;

  const TONE = new Uint8ClampedArray(2048);
  for (let k = 0; k < 2048; k++) { let v = k / 341 * 1.3; v = v / (1 + 0.28 * v); TONE[k] = v >= 1 ? 255 : Math.pow(v, 0.92) * 255; }
  const tone = (v) => (v <= 0 ? 0 : TONE[v >= 6 ? 2047 : (v * 341) | 0]);

  function plot(x, y, r, g, b, a, glow) {
    x |= 0; y |= 0; if (!inside(x, y)) return;
    const j = (y * W + x) * 4, na = 1 - a;
    px[j] = px[j] * na + r * a; px[j + 1] = px[j + 1] * na + g * a; px[j + 2] = px[j + 2] * na + b * a;
    if (glow) { gx[j] = Math.min(255, gx[j] + r * a * glow); gx[j + 1] = Math.min(255, gx[j + 1] + g * a * glow); gx[j + 2] = Math.min(255, gx[j + 2] + b * a * glow); }
  }

  function compose(t) {
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 3, k = K[i];
      const p = 0.9 + 0.1 * Math.sin(t * 1.2 + x * 0.045 + y * 0.07);
      const amb = k === 4 ? 1.2 : k === 3 ? 1.25 : k === 1 ? 1.3 : k === 2 ? 1.4 : 1;
      const beam = Bm[i], open = (k === 0 || k === 6) ? 1 : 0, own = k === 4 ? 0.5 : 1;
      const gr = (E[j] + Bl[j]) * p + open * beam * 0.17 * BEAM[0];
      const gg = (E[j + 1] + Bl[j + 1]) * p + open * beam * 0.17 * BEAM[1];
      const gb = (E[j + 2] + Bl[j + 2]) * p + open * beam * 0.17 * BEAM[2];
      F[j] = S0[j] * (AMB[0] * amb + (1 - own) * 0.55 + G[j] * p * own + beam * 0.55 * BEAM[0]) + gr + open * Fg[i] * MIST[0] * 0.3;
      F[j + 1] = S0[j + 1] * (AMB[1] * amb + (1 - own) * 0.5 + G[j + 1] * p * own + beam * 0.55 * BEAM[1]) + gg + open * Fg[i] * MIST[1] * 0.3;
      F[j + 2] = S0[j + 2] * (AMB[2] * amb + (1 - own) * 0.42 + G[j + 2] * p * own + beam * 0.55 * BEAM[2]) + gb + open * Fg[i] * MIST[2] * 0.3;
      const q = i * 4;
      gx[q] = tone(gr * 0.9); gx[q + 1] = tone(gg * 0.9); gx[q + 2] = tone(gb * 0.9); gx[q + 3] = 255;
    }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 3, q = i * 4;
      let r = F[j], g = F[j + 1], b = F[j + 2];
      if (Wm[i]) {
        const depth = y - WATER, a = Math.min(0.8, 0.4 + depth * 0.013);
        r = r * (1 - a) * 0.85 + 0.03 * a; g = g * (1 - a) + 0.15 * a; b = b * (1 - a) + 0.19 * a;
        const sy = WATER - 1 - Math.round(depth * 1.5);
        if (sy >= 0) {
          const sx = clamp(x + Math.round(Math.sin(y * 0.8 + t * 1.8) * (0.6 + depth * 0.12)), 0, W - 1);
          const jj = (sy * W + sx) * 3, f = 0.5 * Math.exp(-depth * 0.065);
          r += F[jj] * f; g += F[jj + 1] * f; b += F[jj + 2] * f;
        }
        if (depth === 0) { const s = 0.1 + 0.08 * Math.sin(x * 0.6 + t * 2.4); r += s * 0.5; g += s; b += s; }
        else if (hash(x + Math.floor(t * 3) * 7, y) > 0.9965) { r += 0.12; g += 0.3; b += 0.3; }
      }
      px[q] = tone(r); px[q + 1] = tone(g); px[q + 2] = tone(b); px[q + 3] = 255;
    }
    overlays(t);
    hud(t);
  }

  function overlays(t) {
    // the eyes in the culvert
    if ((t % 6.3) > 0.16) for (const x of [241, 242, 248, 249]) plot(x, 181, 255, 232, 120, 1, 1.2);
    // water trickling out of the culvert
    for (let y = CY + CR - 1; y < WATER; y++) for (let x = 236; x <= 238; x++) {
      const s = hash(x, y - Math.floor(t * 34));
      plot(x, y, 150, 230, 226, 0.25 + 0.5 * s, 0.3);
    }
    for (let k = -4; k <= 4; k++) plot(237 + k, WATER, 200, 255, 250, 0.5 * (1 - Math.abs(k) / 5) * (0.6 + 0.4 * Math.sin(t * 9 + k)), 0.4);
    // spores
    for (const s of spores) for (let k = 0; k < s.n; k++) {
      const ph = hash(s.x + k * 13, 7) * 40, span = 34 + hash(s.x, k) * 30;
      const u = ((t * (2.5 + hash(k, s.x) * 2.5) + ph) % span) / span;
      const x = s.x + Math.sin(t * 0.6 + ph) * (3 + 7 * u) + (hash(k, 3) - 0.5) * 10, y = s.y - u * span;
      plot(x, y, s.col[0], s.col[1], s.col[2], Math.sin(u * Math.PI) * 0.85, 0.9);
    }
    // dust in the shaft
    for (let k = 0; k < 26; k++) {
      const u = ((t * 0.02 * (1 + hash(k, 1)) + hash(k, 2)) % 1), y = 8 + u * 140;
      const x = 127 + hash(k, 4) * 19 + y * (0.04 + hash(k, 4) * 0.15) + Math.sin(t * 0.5 + k) * 2;
      if (kAt(x | 0, y | 0) === 1 || kAt(x | 0, y | 0) === 2) continue;
      plot(x, y, 220, 232, 255, 0.35 + 0.35 * Math.sin(t * 1.7 + k * 2.1), 0.5);
    }
    // flies around anything fresh
    const homes = [[366, 196, 16, 8], [315, 197, 8, 6], [378, 140, 9, 6], [424, 194, 6, 5]];
    for (let k = 0; k < 13; k++) {
      const h = homes[k % homes.length];
      const x = h[0] + Math.sin(t * (2.1 + k * 0.37) + k * 5) * h[2] + Math.sin(t * 5.3 + k) * 2;
      const y = h[1] + Math.sin(t * (2.9 + k * 0.23) + k * 3) * h[3];
      plot(x, y, 14, 12, 18, 1);
      if (Math.sin(t * 40 + k) > 0) plot(x + 1, y - 1, 210, 220, 230, 0.7);
    }
    // a drip off the pipe, and one from the bat
    const drip = (x, y0, y1, period, phase, col) => {
      const u = ((t + phase) % period) / period, y = y0 + u * u * (y1 - y0) * 1.6;
      if (y < y1) { plot(x, y, col[0], col[1], col[2], 0.9, 0.5); plot(x, y - 1, col[0], col[1], col[2], 0.45); }
      else { const w = (y - y1) * 0.5; for (const s of [-1, 1]) plot(x + s * (1 + w), WATER, 210, 255, 250, clamp(0.8 - w * 0.12, 0, 1), 0.4); }
    };
    drip(302, 74, WATER, 3.1, 0, [170, 226, 240]);
    drip(283, 34, WATER, 4.3, 1.7, [170, 226, 240]);
    drip(301, 54, WATER, 5.2, 2.6, [236, 236, 214]);
    // he is working on it
    for (let k = 0; k < 3; k++) {
      const u = ((t * 0.5 + k * 0.33) % 1), x = 381 + k * 3 + Math.sin(u * 7 + k) * 1.5, y = 148 - u * 14;
      plot(x, y, 200, 230, 130, Math.sin(u * Math.PI) * 0.75, 0.6);
    }
    const sw = (t * 1.3) % 1;
    plot(heroX + 2, heroY - 2 + sw * 5, 170, 226, 255, 1 - sw, 0.4);
    if (Math.sin(t * 9) > 0) { plot(heroX - 2, heroY + 3, 250, 244, 230, 0.9); plot(heroX - 3, heroY + 1, 250, 244, 230, 0.9); }
    else { plot(heroX - 3, heroY + 4, 250, 244, 230, 0.9); plot(heroX - 2, heroY + 1, 250, 244, 230, 0.9); }
  }

  const HEART = ['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
  function hud(t) {
    for (let n = 0; n < 3; n++) for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
      const ch = HEART[j][i]; if (ch === '.') continue;
      const x = 8 + n * 9 + i, y = 8 + j;
      if (n < 2) plot(x, y, ch === 'R' ? 255 : 240, ch === 'R' ? 184 : 74, ch === 'R' ? 196 : 104, 1);
      else plot(x, y, 70, 44, 66, 1);
    }
    // the gut: what is inside, in the order it will come out
    const gx0 = 8, gy0 = 18, slots = [[176, 120, 70], [176, 120, 70], [176, 120, 70], [176, 120, 70], [96, 236, 250], [96, 190, 108], null, null];
    for (let x = 0; x < 43; x++) for (let y = 0; y < 8; y++) {
      const corner = (x === 0 || x === 42) && (y === 0 || y === 7);
      if (corner) continue;
      const rim = x === 0 || x === 42 || y === 0 || y === 7;
      plot(gx0 + x, gy0 + y, rim ? 236 : 34, rim ? 170 : 22, rim ? 176 : 38, rim ? 1 : 0.85);
    }
    slots.forEach((c, n) => {
      for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
        if (c) plot(gx0 + 2 + n * 5 + x, gy0 + 2 + y, c[0] * (y === 0 ? 1.2 : 1), c[1] * (y === 0 ? 1.2 : 1), c[2], 1);
        else if (x > 0 && x < 3 && y > 0 && y < 3) plot(gx0 + 2 + n * 5 + x, gy0 + 2 + y, 70, 50, 70, 1);
      }
    });
    const bob = Math.sin(t * 5) > 0 ? 1 : 0;
    for (let k = 0; k < 3; k++) for (let x = -k; x <= k; x++) plot(gx0 + 3 + x + 0.5, gy0 + 12 - k + bob, 236, 170, 176, 1);
    // the map so far
    const seen = ['0,4', '1,4', '1,3', '2,3', '3,3', '2,2'], here = '2,2';
    for (let cy = 0; cy < 5; cy++) for (let cx = 0; cx < 6; cx++) {
      const key = cx + ',' + cy, x0 = 442 + cx * 5, y0 = 8 + cy * 4;
      const c = key === here ? (Math.sin(t * 4) > -0.3 ? [255, 226, 130] : [200, 160, 90]) : seen.includes(key) ? [92, 116, 180] : null;
      for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) {
        if (c) plot(x0 + x, y0 + y, c[0], c[1], c[2], 1);
        else if (x === 1 && y === 1) plot(x0 + x, y0 + y, 60, 70, 110, 1);
      }
    }
  }

  /* ---------- putting it on screen ---------- */

  function mount(canvas) {
    paintBack(); buildSolids(); placeThings(); bake();

    const low = document.createElement('canvas'); low.width = W; low.height = H;
    const glow = document.createElement('canvas'); glow.width = W; glow.height = H;
    const lctx = low.getContext('2d'), gctx = glow.getContext('2d');
    img = lctx.createImageData(W, H); glowImg = gctx.createImageData(W, H);
    px = img.data; gx = glowImg.data;

    const SCALE = 3;
    canvas.width = W * SCALE; canvas.height = H * SCALE;
    const ctx = canvas.getContext('2d');
    const canBlur = typeof ctx.filter === 'string';

    function draw(t) {
      compose(t);
      lctx.putImageData(img, 0, 0); gctx.putImageData(glowImg, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low, 0, 0, canvas.width, canvas.height);
      if (canBlur) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.imageSmoothingEnabled = true;
        ctx.filter = 'blur(' + (SCALE * 3) + 'px)';
        ctx.drawImage(glow, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none';
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const v = ctx.createRadialGradient(canvas.width / 2, canvas.height * 0.52, canvas.height * 0.45, canvas.width / 2, canvas.height / 2, canvas.width * 0.62);
      v.addColorStop(0, 'rgba(4,6,16,0)'); v.addColorStop(1, 'rgba(4,6,16,0.6)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    draw(0);
    let playing = false, last = 0, clock = 0, raf = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (now - last < 48) return;
      clock += Math.min(0.1, (now - last) / 1000); last = now;
      draw(clock);
    }
    const api = {
      draw,
      play() { if (!playing) { playing = true; last = performance.now(); raf = requestAnimationFrame(loop); } },
      stop() { playing = false; cancelAnimationFrame(raf); },
      get playing() { return playing; },
    };
    return api;
  }

  window.Styleframe = { mount, W, H };
})();
