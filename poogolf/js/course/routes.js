// The way to the green: each entry is one idea, laid on the land from where the last one stopped.
// C: { dice, d (how hard, 0..1), n, land, later(fn(b)): things to put on the land once it is finished, y(rel): a height of now, then }
// from: the first hole it may turn up on. w(d): how often. len: how long it likes to be. easy: also for breather holes.
const mix = (a, b, d) => a + (b - a) * d;
const SOFT = ['card', 'soap'], HARD = ['wood', 'card', 'glass'], TOUGH = ['tile', 'wood', 'glass'];
export const stuff = (C) => C.pick(C.d < 0.35 ? SOFT : C.d < 0.65 ? [...SOFT, ...HARD] : [...HARD, ...TOUGH]);

/** A mountain with a flat top, w wide in all. Gives back where its top is. */
function mountain(L, w, h, top) { const s = (w - top) / 2; L.slope(s, -h); const x0 = L.x; L.flat(top); const x1 = L.x; L.slope(s, h); return [x0, x1]; }

export const ROUTES = {
  drive: { from: 4, to: 9, w: () => 1, len: [700, 1800], easy: true, nouns: ['Stroll', 'Straight', 'Warm-Up', 'Long Flat'], hints: ['Nothing in the way. Let it rip.', 'Wide open. No excuses.'],
    build(C, len) { const k = Math.max(2, Math.round(len / 420)); C.land.flat(80); C.land.hills(len - 160, Array.from({ length: k }, () => C.rand(-26, 34))); C.land.flat(80); } },

  hills: { from: 4, w: () => 1.2, len: [900, 1900], easy: true, nouns: ['Cheeks', 'Lumps', 'Humps', 'Haemorrhoids'], hints: ['It rolls back down if you come up short.', 'Up, down, up, down. Like a bad tummy.'],
    build(C, len) { const k = Math.max(2, Math.round(len / C.rand(430, 560))), a = mix(80, 190, C.d); C.land.flat(70); C.land.hills(len - 140, Array.from({ length: k }, () => C.rand(0.6, 1.15) * a)); C.land.flat(70); } },

  dips: { from: 6, w: () => 0.7, len: [900, 1700], nouns: ['Potholes', 'Sinkholes', 'Dimples'], hints: ['What rolls into a dip stays in the dip.'],
    build(C, len) { const k = Math.max(2, Math.round(len / 480)), a = mix(90, 200, C.d); C.land.flat(90); for (let i = 0; i < k; i++) { C.land.hills((len - 90) / k - 80, [-a * C.rand(0.7, 1.1)]); C.land.flat(80); } } },

  pond: { from: 4, w: () => 1.1, len: [800, 1700], easy: true, nouns: ['Puddle', 'Soup', 'Big Wee', 'Paddling Pool'], hints: ['Over the pond, not through it.', 'It floats. It still does not count.'],
    build(C, len) { const w = Math.min(len - 240, mix(330, 1150, C.d) * C.rand(0.8, 1.15)), a = (len - w) * C.rand(0.4, 0.6); C.land.open(a); C.land.pond(w, C.rand(110, 190)); C.land.open(len - w - a); } },

  stones: { from: 8, w: (d) => 0.6 + d * 0.5, len: [1200, 2200], nouns: ['Stepping Stools', 'Archipelago', 'Lily Pads'], hints: ['Hop from island to island, or be brave.', 'Dry land comes in small helpings.'],
    build(C, len) {
      const k = Math.max(2, Math.round(len / 620)), isle = mix(280, 170, C.d); C.land.flat(120);
      const w = (len - 240 - isle * (k - 1)) / k; let up = 0;
      for (let i = 0; i < k; i++) { const r = i === k - 1 ? -up : C.rand(-70, 70) - up; C.land.pond(w, 130, r); up += r; if (i < k - 1) C.land.flat(isle); }
      C.land.flat(120);
    } },

  climb: { from: 5, w: () => 1, len: [700, 1300], nouns: ['Cliff', 'Ledge', 'Upper Deck'], hints: ['Up there. Aim higher than feels polite.', 'High and soft: it has to stay up there.'],
    build(C, len) { C.land.open(len * 0.5); C.land.cliff(-mix(200, 540, C.d) * C.rand(0.85, 1.15)); C.land.open(len * 0.5); } },

  drop: { from: 4, w: () => 0.6, len: [600, 1200], easy: true, nouns: ['Drop', 'Plunge', 'Long Way Down', 'Free Fall'], hints: ['Mind the edge. Gravity helps.', 'Less push than you think.'],
    build(C, len) { C.land.open(len * 0.45); C.land.cliff(mix(240, 560, C.d) * C.rand(0.85, 1.1)); C.land.open(len * 0.55); } },

  stairs: { from: 7, w: () => 0.9, len: [1000, 1900], nouns: ['Stairs', 'Staircase', 'Steps', 'Bleachers'], hints: ['One step at a time, or all of them at once.'],
    build(C, len) { const k = C.int(3, 5), dir = C.chance(0.6) ? -1 : 1, h = mix(75, 112, C.d); C.land.flat(120); for (let i = 0; i < k; i++) { C.land.cliff(dir * h); C.land.flat((len - 120) / k); } } },

  canyon: { from: 6, w: () => 1, len: [900, 1600], nouns: ['Crack', 'Canyon', 'Gorge', 'Great Divide'], hints: ['Clear the crack. It is a long way out.', 'You can climb out. You will not enjoy it.'],
    build(C, len) {
      const w = Math.min(len - 300, mix(480, 900, C.d)), h = mix(230, 480, C.d), a = (len - w) / 2, wet = C.chance(0.25 + C.d * 0.35); C.land.open(a); C.land.ramp(w * 0.24, h);
      if (wet) { C.land.flat(40, false); C.land.pond(w * 0.52 - 80, 110); C.land.flat(40, false); } else C.land.flat(w * 0.52);
      C.land.ramp(w * 0.24, -h); C.land.open(a);
    } },

  mountain: { from: 6, w: () => 1, len: [900, 1700], nouns: ['Mount Plop', 'Number Two Peak', 'Big Heap', 'Summit'], hints: ['Over the top. There is a flat bit up there.'],
    build(C, len) { C.land.flat(140); mountain(C.land, len - 280, mix(280, 620, C.d) * C.rand(0.9, 1.1), C.rand(120, 220)); C.land.flat(140); } },

  slope: { from: 5, w: () => 0.8, len: [1000, 1900], easy: true, nouns: ['Slide', 'Runs', 'Ski Slope', 'Skid'], hints: ['Give it a nudge and let it run.', 'Downhill all the way. So is this joke.'],
    build(C, len) { C.land.flat(80); C.land.slope(len - 200, mix(260, 520, C.d)); C.land.flat(120); } },

  uphill: { from: 9, w: () => 0.6, len: [1000, 1800], nouns: ['Uphill Struggle', 'Hard Push', 'Long Strain'], hints: ['Short ones come back to say hello.'],
    build(C, len) { const k = C.int(2, 3); C.land.flat(120); for (let i = 0; i < k; i++) { C.land.slope((len - 120) / k - 130, -mix(130, 210, C.d)); C.land.flat(130); } } },

  overhang: { from: 10, w: (d) => 0.6 + d * 0.6, len: [1000, 1800], nouns: ['Low Ceiling', 'Bunk Bed', 'Duck Under'], hints: ['Keep it low, or go right over the roof.', 'A high lob here is a headache.'],
    build(C, len) {
      const L = C.land; L.flat(200); const x0 = L.x, y = L.y, w = len - 420, gap = mix(430, 300, C.d), th = C.rand(110, 180); L.need(gap + th + 40); L.flat(w); L.flat(220);
      C.later((b) => { const Y = C.y(y) - gap, x1 = x0 + w; b.lump([x0 + 30, Y - th], [x1 - 30, Y - th], [x1, Y - th * 0.55], [x1 - 50, Y - 12], [x0 + w * 0.7, Y], [x0 + w * 0.45, Y - 22], [x0 + w * 0.2, Y], [x0 + 40, Y - 14], [x0, Y - th * 0.5]); });
      if (C.d > 0.4 && C.chance(0.5)) { const s = x0 + w * C.rand(0.35, 0.65); C.later((b) => { b.crate(s, C.y(y)); }); }
    } },

  tunnel: { from: 9, w: (d) => 0.7 + d * 0.5, len: [1100, 1700], nouns: ['Colon', 'Back Passage', 'Bowel', 'Tunnel'], hints: ['Straight through, or the scenic way over.', 'There is a light at the end of it.'],
    build(C, len) {
      const L = C.land; L.flat(180); const x0 = L.x, y = L.y, w = len - 360, h = mix(420, 640, C.d) * C.rand(0.9, 1.1), hi = mix(230, 180, C.d); L.ramp(w * 0.1, -h * 0.8); L.slope(w * 0.12, -h * 0.2); L.flat(w * 0.56, false); L.slope(w * 0.12, h * 0.2); L.ramp(w * 0.1, h * 0.8); const x1 = L.x; L.flat(180);
      const door = C.d > 0.35 && C.chance(0.45), cork = !door && C.chance(0.5), m = C.pick(SOFT);
      C.later((b) => {
        const Y = C.y(y), n = 8, roof = []; for (let i = 0; i <= n; i++) roof.push([x0 - 60 + (x1 - x0 + 120) * i / n, Y - hi - (i % 2 ? 16 : 0) - Math.sin(i / n * Math.PI) * 14]);
        b.hole(...roof, [x1 + 60, Y], [x0 - 60, Y]);
        const mid = (x0 + x1) / 2;
        if (cork) b.tower(m, mid, Y, 3);
        if (door) { const g = b.gate(mid, Y - 90); b.lever(x0 - 60, Y, g); }
      });
      if (door) C.hint = 'Bash the lever and the door opens. Or go over.';
    } },

  wall: { from: 5, w: () => 1.1, len: [700, 1300], nouns: ['Blockage', 'Backlog', 'Pile-Up', 'Constipation'], hints: ['Smash through it or sail over it.', 'A blockage. You know what to do.'],
    build(C, len) {
      const L = C.land, m = stuff(C), k = C.d > 0.5 ? 2 : 1, kind = C.pick(['tower', 'pyramid', 'floors', 'towers']); L.need(420); const x0 = L.x, y = L.y; L.flat(len, false); L.flats.push({ x0: x0 + 40, x1: x0 + len * 0.25, y });
      const beans = C.d > 0.3 && C.chance(0.4);
      for (let i = 0; i < k; i++) {
        const x = x0 + len * (k === 1 ? 0.55 : 0.4 + 0.35 * i), rows = C.int(4, C.d > 0.5 ? 7 : 5), m2 = C.chance(0.5) ? m : stuff(C);
        C.later((b) => {
          const Y = C.y(y);
          if (kind === 'tower') b.tower([m, m2], x, Y, Math.min(4, rows - 1), 'big');
          else if (kind === 'pyramid') b.pyramid([m, m2], x, Y, Math.min(5, rows));
          else if (kind === 'floors') { let t = b.floors([m, m2], x, Y, C.int(2, 3), { leg: 'square' }); if (beans) b.beans(x, t); } else { b.tower(m, x - 70, Y, rows); b.tower(m2, x + 70, Y, rows - 1); if (beans) b.beans(x, Y); }
        });
      }
    } },

  posts: { from: 12, w: (d) => 0.4 + d * 0.6, len: [1100, 1900], nouns: ['Pinball', 'Toothbrushes', 'Picket Fence', 'Goalposts'], hints: ['Between the posts or over them.', 'Bounce it about. Something will happen.'],
    build(C, len) { const L = C.land, x0 = L.x, y = L.y, k = Math.round(len / mix(560, 480, C.d)); L.need(480); L.flat(len); for (let i = 0; i < k; i++) { const x = x0 + len * (i + 0.6) / (k + 0.2) + C.rand(-25, 25), h = C.rand(150, mix(260, 430, C.d)); C.later((b) => { b.wall(x, C.y(y), h); b.heap(x, 28, 70, C.y(y)); }); } } },

  crates: { from: 8, w: () => 0.7, len: [900, 1500], nouns: ['Loading Bay', 'Warehouse', 'Delivery'], hints: ['Crates do not budge. Trust me.'],
    build(C, len) { const L = C.land, x0 = L.x, y = L.y, k = Math.max(1, Math.floor(len / 640)); L.need(480); L.flat(len); for (let i = 0; i < k; i++) { const x = x0 + len * (i + 0.7) / (k + 0.4), h = C.int(1, C.d > 0.45 ? 3 : 2), two = C.chance(0.4); C.later((b) => { b.crate(x, C.y(y), h); if (two) b.crate(x + 121, C.y(y), Math.max(1, h - 1)); b.heap(two ? x + 60 : x, two ? 239 : 118, 80, C.y(y)); }); } } },

  isles: { from: 14, w: (d) => 0.4 + d * 0.7, len: [1500, 2300], nouns: ['Floating Logs', 'Floaters', 'Unsinkables'], hints: ['The floaters hold. The water does not.', 'Floating logs. Do not ask.'],
    build(C, len) {
      const L = C.land; L.flat(160); const y = L.y, x0 = L.x, w = len - 320, k = Math.round(w / 560); L.pond(w, 150); L.flat(160); let top = 0; const iw = mix(320, 210, C.d), at = [];
      for (let i = 0; i < k; i++) { const h = C.rand(90, 330); top = Math.max(top, h); at.push([x0 + w * (i + 0.5) / k + C.rand(-40, 40), h]); }
      L.need(top + 60);
      C.later((b) => { for (const [x, h] of at) { const Y = C.y(y) - h, s = iw / 2; b.lump([x - s, Y], [x + s, Y], [x + s * 0.86, Y + 44], [x + s * 0.35, Y + 74], [x - s * 0.45, Y + 68], [x - s * 0.9, Y + 40]); } });
    } },

  updraft: { from: 13, w: (d) => 0.5 + d * 0.4, len: [1100, 1700], nouns: ['Trapped Wind', 'Updraft', 'Big Fart'], hints: ['The wind lifts it. Use it.', 'Fly through the wind and it throws you on.'],
    build(C, len) {
      const L = C.land; L.flat(180); const w = (len - 480) / 2; L.pond(w, 130); const x0 = L.x; L.flat(120, false); const y = L.y; L.pond(w, 130); L.flat(180); L.need(300);
      C.later((b) => { b.fan(x0 + 60, C.y(y) - 46, -Math.PI / 2 + 0.3); });
    } },

  headwind: { from: 16, w: (d) => 0.4 + d * 0.4, len: [900, 1500], nouns: ['Blowback', 'Headwind', 'Hairdryer'], hints: ['The fan blows it back. Go over the top of it.'],
    build(C, len) { const L = C.land, x0 = L.x, y = L.y, x = x0 + len * 0.7, k = C.int(1, 2); L.need(560); L.flat(len); C.later((b) => { b.fan(x, b.crate(x, C.y(y), k) - 38, Math.PI); }); } },

  pads: { from: 11, w: (d) => 0.6 + d * 0.5, len: [1300, 2000], nouns: ['Trampolines', 'Bouncy Castle', 'Pogo'], hints: ['The pink pads throw it on. Skip across.', 'Boing, boing, plop.'],
    build(C, len) {
      const L = C.land; L.flat(200); const x0 = L.x, y = L.y, w = len - 420, k = Math.max(2, Math.round(w / 420)); L.pond(w, 150); L.flat(220); L.need(200);
      C.later((b) => { for (let i = 0; i < k; i++) { const x = x0 + w * (i + 0.5) / k, Y = C.y(y), bed = b.floor(x); b.pad(x, Y - 32, 0.13); b.wall(x, bed, bed - Y + 15); } });
    } },

  boost: { from: 10, w: () => 0.7, len: [900, 1300], nouns: ['Springboard', 'Bum Lift', 'Bounce House'], hints: ['Hit the pink pad hard and it goes up there.', 'The pad does the climbing for you.'],
    build(C, len) {
      const L = C.land, h = mix(320, 600, C.d) * C.rand(0.9, 1.1); L.flat(len * 0.5); const x = L.x + 90, y = L.y; L.flat(330, false); L.cliff(-h); L.flat(len * 0.5 - 200);
      const a = C.rand(0.1, 0.3); C.later((b) => { b.padOn(x, a, C.y(y)); });
    } },

  spinner: { from: 15, w: (d) => 0.4 + d * 0.6, len: [800, 1400], nouns: ['Propeller', 'Blender', 'Spin Cycle'], hints: ['Wait for the bar, then go.', 'It never stops turning. Neither should you.'],
    build(C, len) { const L = C.land, x0 = L.x, y = L.y, k = C.d > 0.6 ? 2 : 1; L.need(560); L.flat(len); for (let i = 0; i < k; i++) { const x = x0 + len * (k === 1 ? 0.55 : 0.32 + 0.42 * i), h = C.rand(230, 330), v = C.rand(1, 2) * C.pick([-1, 1]); C.later((b) => { b.spinner(x, C.y(y) - h, v); }); } } },

  zoo: { from: 7, w: () => 0.7, len: [900, 1500], nouns: ['Petting Zoo', 'Pest Control', 'Infestation'], hints: ['They were here first.', 'Careful of the locals. Or not.'],
    build(C, len) {
      const L = C.land; L.flat(100); L.hills(len * 0.35, [C.rand(40, 110)]); const x0 = L.x, y = L.y; L.flat(len * 0.65 - 100, false); L.need(420); const k = C.int(2, 3), w = (len * 0.65 - 140) / k;
      for (let i = 0; i < k; i++) { const x = x0 + 40 + w * (i + 0.5), t = C.pick(['rat', 'roach', 'duck', 'duck']); C.later((b) => { if (t === 'duck') { b.critter('duck', x - 32, C.y(y)); b.critter('duck', x + 32, C.y(y)); } else b.critter(t, x - w * 0.3, C.y(y), { x2: x + w * 0.3 }); }); }
      const by = C.rand(260, 380), t = C.pick(['bat', 'fly', 'plane']); C.later((b) => { b.flyer(t, x0, C.y(y) - by, x0 + len * 0.6, C.y(y) - by - 40); });
    } },

  runaway: { from: 6, w: () => 0.9, len: [1300, 2100], nouns: ['Runs', 'Runaway', 'Log Flume', 'Slippery Slope'], hints: ['It rolls. And rolls. And there is water at the bottom.', 'Lay up on the slope, or clear the lot.'],
    build(C, len) { const L = C.land, w = mix(300, 520, C.d), s = len - w - 260; L.flat(120); L.slope(s, mix(240, 480, C.d) * C.rand(0.9, 1.1)); L.flat(20, false); L.pond(w, 130); L.flat(120); } },

  terraces: { from: 6, w: () => 0.9, len: [1100, 1900], nouns: ['Balconies', 'Bunks', 'Multi-Storey', 'Wedding Cake'], hints: ['One floor at a time. The stairs are out of order.'],
    build(C, len) { const L = C.land, k = len > 1500 ? 3 : 2, h = mix(150, 270, C.d) * C.rand(0.9, 1.1), down = C.chance(0.25); L.open(320); for (let i = 0; i < k; i++) { L.cliff((down ? 1 : -1) * h); const w = (len - 320) / k - 60; if (C.d > 0.45 && i < k - 1 && w > 420 && C.chance(0.4)) { L.flat(w - 230); L.pond(170, 80); L.flat(60); } else L.flat(w); } } },

  valley: { from: 5, w: () => 0.9, len: [1300, 2100], easy: true, nouns: ['Valley', 'Trough', 'Bathtub', 'Big Dip'], hints: ['What goes down must be shot up again.'],
    build(C, len) { const L = C.land, h = mix(220, 480, C.d) * C.rand(0.9, 1.1), s = len * 0.27, m = len * 0.46 - 160; L.flat(80); L.slope(s, h); if (C.d > 0.3 && C.chance(0.5)) { L.flat(m * 0.3); L.pond(m * 0.4, 110); L.flat(m * 0.3); } else L.open(m); L.slope(s, -h * C.rand(0.7, 1.25)); L.flat(80); } },

  peaks: { from: 8, w: () => 0.8, len: [1500, 2300], nouns: ['Twin Peaks', 'Buttocks', 'Two Big Ones'], hints: ['Two big ones, and a crack in between.'],
    build(C, len) { const L = C.land, a = (len - 160) / 2; L.flat(80); mountain(L, a, mix(240, 460, C.d) * C.rand(0.85, 1.1), 90); L.flat(C.rand(20, 60), false); mountain(L, a - 40, mix(280, 600, C.d) * C.rand(0.85, 1.1), 90); L.flat(80); } },

  channels: { from: 10, w: () => 0.8, len: [1300, 2200], nouns: ['Gutters', 'Drains', 'Outflow', 'Canals'], hints: ['Mind the gutters. They are what they look like.'],
    build(C, len) { const L = C.land, k = Math.round(len / 620), w = mix(230, 380, C.d) * C.rand(0.9, 1.1), g = (len - k * (w + 60)) / (k + 1); L.flat(g); let up = 0; for (let i = 0; i < k; i++) { const r = i === k - 1 ? -up : C.rand(-90, 90) - up; up += r; L.to(L.x + 30, L.y + 90); L.pond(w, 120); L.to(L.x + 30, L.y - 90 + r); L.flat(g); } } },

  layup: { from: 8, w: () => 0.8, len: [1900, 2700], nouns: ['Halfway House', 'Rest Stop', 'Two Ponds'], hints: ['Stop on the island, or go for all of it.', 'The island is the clever way. Nobody likes clever.'],
    build(C, len) { const L = C.land, i = mix(420, 260, C.d), w = (len - i - 240) / 2; L.flat(120); const h = C.rand(-60, 60); L.pond(w * 0.9, 150, h); L.flat(i); L.pond(w * 1.1, 150, -h); L.flat(120); } },

  needle: { from: 10, w: (d) => 0.6 + d * 0.5, len: [1000, 1500], nouns: ['Needle', 'Tight Squeeze', 'Sphincter', 'Keyhole'], hints: ['There is a gap. Thread it.', 'Not over, not under: through.'],
    build(C, len) {
      const L = C.land, a = (len - 640) / 2, h = mix(130, 260, C.d), gap = mix(380, 290, C.d), th = mix(330, 430, C.d); L.open(a); L.slope(250, -h); const x = L.x + 70, y = L.y; L.need(gap + th); L.flat(140); L.slope(250, h); L.open(a);
      C.later((b) => { const Y = C.y(y) - gap; b.lump([x - 60, Y - th], [x + 60, Y - th], [x + 120, Y - th * 0.6], [x + 85, Y - 90], [x + 28, Y], [x - 28, Y], [x - 85, Y - 90], [x - 120, Y - th * 0.6]); });
    } },

  crawl: { from: 12, w: (d) => 0.5 + d * 0.7, len: [1500, 2300], nouns: ['Crawl Space', 'Loft', 'Under The Sink'], hints: ['A long low ceiling. Short, flat ones.', 'Keep your head down. And everything else.'],
    build(C, len) {
      const L = C.land; L.flat(200); const x0 = L.x, y = L.y, w = len - 420, gap = mix(400, 320, C.d), th = C.rand(150, 230), k = Math.round(w / 520), hump = mix(40, 90, C.d); L.need(gap + th + 30);
      if (C.d > 0.35 && C.chance(0.45)) { const p = w * 0.22; L.hills(w * 0.39, [hump]); L.pond(p, 110); L.hills(w * 0.39, [hump]); } else L.hills(w, Array.from({ length: k }, () => hump * C.rand(0.6, 1.1))); L.flat(220);
      C.later((b) => { const Y = C.y(y) - gap, n = Math.round(w / 190), low = []; for (let i = n; i >= 0; i--) low.push([x0 + 30 + (w - 60) * i / n, Y - (i % 2 ? 24 : 0) - (i === 0 || i === n ? 40 : 0)]); b.lump([x0 + 50, Y - th], [x0 + w - 50, Y - th], [x0 + w, Y - th * 0.6], ...low, [x0, Y - th * 0.6]); });
    } },
};
