// Street side is +z. The walls sit a little inside the eaves so the trim casts a shadow.
import { C, EN } from './clay.js';

const cream = [255, 245, 210], pane = [53, 104, 135], brick = [190, 75, 57];
const coral = [244, 84, 64], sea = [27, 146, 152], blue = [74, 93, 166];
const grass = [63, 148, 75], spring = [142, 198, 59];
const up = { rot: [90, 0, 0], mat: 3 };

function cottage(k, color) {
  k.box([0, 48, 0], [112, 48, 64], 6, color)
    .box([0, 6, 0], [114, 6, 66], 4, C.oat);
  k.on([-112, 0, 0], [0, -90, 0]);
  for (const x of [-29, 29]) windowFrame(k, x, 50, 0, 17);
  k.on();
}

function windowFrame(k, x, y, z, w) {
  k.box([x, y, z], [w + 4, 24, 4], 4, cream)
    .box([x, y, z + 3], [w, 20, 3], 3, pane, EN)
    .box([x, y, z + 6], [2, 21, 1.6], 1.5, cream)
    .box([x, y + 4, z + 6], [w, 2, 1.6], 1.5, cream)
    .box([x, y - 24, z + 3], [w + 7, 3, 6], 2.8, cream);
}

function entry(k, x, color) {
  k.plate([x, 40, 64], [22, 36, 4], 7, 2, cream)
    .plate([x, 39, 68], [17, 32, 3], 5, 2, color)
    .disc([x, 54, 71], 11, 2, 2, cream)
    .disc([x, 54, 73], 8, 2, 1, pane, EN)
    .ball([x + 11, 32, 73], 3.5, C.gold, EN)
    .box([x, 5, 74], [27, 5, 12], 4, C.bone)
    .box([x, 11, 78], [16, 1.5, 6], 1.4, C.caramel);
}

function chimney(k, x, top, z = -18) {
  k.box([x, top - 37, z], [13, 33, 14], 3, brick)
    .box([x, top - 6, z], [17, 6, 18], 4, coral)
    .box([x, top - 1, z], [10, 2, 11], 2, C.ink);
}

// Two halves of a gable. The same stamp turns sideways for the long ridge of the ranch.
function gable(k, width, rise, depth, roof, wall) {
  const angle = Math.atan2(rise, width) * 180 / Math.PI;
  const run = Math.hypot(width, rise);
  for (const side of [-1, 1]) {
    const x = width * side / 2;
    k.wedge([x, rise / 2 - 2, 0], [x, rise / 2 + 2, depth - 10], 3, 2, wall);
    const slope = { rot: [0, 0, -side * angle] };
    k.box([x, rise / 2, 0], [run / 2 + 10, 6, depth], 5, cream, slope)
      .box([x, rise / 2 + 7, 0], [run / 2 + 11, 7, depth + 1], 6, roof, slope);
    for (const f of width > 40 ? [0.32, 0.65] : []) {
      k.box([side * width * f, rise * (1 - f) + 14, 0], [3, 3, depth], 3, roof, slope);
    }
  }
  k.rod([0, rise + 9, -depth + 5], [0, rise + 9, depth - 5], 8, 8, roof);
}

function awning(k, x, color) {
  for (let i = -3; i <= 3; i++) {
    const stripe = i % 2 ? color : cream;
    k.box([x + i * 10, 78, 75], [5.3, 3, 13], 2.5, stripe, { rot: [22, 0, 0] })
      .ball([x + i * 10, 72, 86], [5.3, 6, 3], stripe);
  }
}

export const neighborhood = {
  // Lemon bungalow with a striped canvas shade.
  house0(k) {
    cottage(k, [255, 207, 88]);
    k.on([0, 94, 0], [0, -90, 0]);
    gable(k, 64, 61, 122, coral, cream);
    k.disc([0, 28, 54], 13, 4, 3, cream).disc([0, 28, 58], 9, 2, 1, pane);
    k.on();
    chimney(k, -76, 177);
    entry(k, 25, sea);
    windowFrame(k, -49, 49, 64, 26);
    windowFrame(k, 77, 49, 64, 17);
    awning(k, -49, coral);
  },

  // A split roof with a low valley over the entrance.
  house1(k) {
    cottage(k, [129, 220, 194]);
    for (const side of [-1, 1]) {
      const run = side < 0 ? 80 : 144;
      const x = -32 + side * run / 2;
      k.wedge([x, 114, 0], [-side * run / 2, 22, 64], 3, 3, cream);
      const slope = { rot: [0, 0, side * Math.atan2(40, run) * 180 / Math.PI] };
      const length = Math.hypot(run, 40) / 2;
      k.box([x, 116, 0], [length + 11, 6, 74], 5, cream, slope)
        .box([x, 124, 0], [length + 11, 7, 75], 6, blue, slope);
      for (const z of [-49, -22, 5, 32, 59]) {
        k.box([x, 131, z], [length + 9, 3, 3], 3, blue, slope);
      }
    }
    chimney(k, 82, 180);
    entry(k, -32, coral);
    windowFrame(k, -80, 50, 64, 17);
    windowFrame(k, 46, 49, 64, 42);
    for (const x of [25, 67]) k.box([x, 49, 70], [2, 20, 2], 2, cream);
    for (const x of [-80, 17, 47, 77]) k.box([x, 85, 64], [12, 5, 3], 3, pane, EN);
    k.box([-32, 80, 71], [29, 4, 14], 4, coral);
  },

  // Lilac cottage with an attached garage and a round attic window.
  house2(k) {
    const lilac = [210, 163, 222];
    cottage(k, lilac);
    k.on([-42, 95, 0]);
    gable(k, 70, 65, 74, sea, lilac);
    k.disc([0, 23, 64], 17, 4, 3, cream).disc([0, 23, 68], 12, 2, 2, pane, EN)
      .box([0, 23, 70], [12, 2, 2], 2, cream).box([0, 23, 70], [2, 12, 2], 2, cream);
    k.on();
    chimney(k, -88, 159);
    entry(k, -11, [250, 158, 41]);
    windowFrame(k, -72, 49, 64, 21);
    k.box([73, 96, 0], [52, 5, 71], 5, cream)
      .box([73, 105, 0], [52, 7, 73], 6, sea)
      .box([68, 37, 64], [39, 36, 4], 4, cream)
      .box([68, 35, 68], [34, 32, 3], 3, [149, 211, 208]);
    for (const x of [47, 68, 89]) k.box([x, 54, 71], [8, 6, 2], 2, pane, EN);
    for (const y of [16, 29, 42]) k.box([68, y, 71], [33, 1.5, 1.5], 1.5, cream);
  },

  // Peach ranch with a little dormer looking down the street.
  house3(k) {
    const peach = [255, 164, 127], roof = [161, 66, 98];
    cottage(k, peach);
    k.on([0, 94, 0], [0, -90, 0]);
    gable(k, 64, 52, 122, roof, peach);
    k.on([-39, 116, 39]);
    k.box([0, 8, 0], [29, 16, 25], 3, cream);
    k.on([-39, 138, 39]);
    gable(k, 29, 19, 35, roof, cream);
    k.on();
    k.box([-39, 130, 64], [21, 10, 3], 3, pane, EN)
      .box([-39, 130, 67], [2, 10, 2], 2, cream);
    chimney(k, 77, 176, -22);
    entry(k, -36, blue);
    windowFrame(k, -83, 49, 64, 16);
    windowFrame(k, 46, 51, 64, 36);
    for (const x of [0, 92]) k.box([x, 51, 66], [7, 24, 3], 3, blue);
    k.box([46, 22, 71], [36, 7, 8], 4, C.caramel);
    k.box([46, 30, 72], [33, 6, 7], 6, grass);
    for (const x of [22, 38, 54, 70]) k.ball([x, 35, 76], 5, x < 46 ? cream : C.gold);
  },

  tree0(k) {
    k.rod([0, 11, 0], [-3, 98, 1], 11, 6, C.wal)
      .rod([-2, 49, 0], [23, 78, 0], 6, 4, C.wal, { k: 4 })
      .rod([-3, 61, 1], [-26, 88, 3], 6, 4, C.wal, { k: 4 });
    for (const [x, y, z, r] of [[0, 100, -10, 38], [-24, 95, 6, 26], [24, 87, 0, 26], [7, 96, 24, 23], [3, 123, 1, 33]]) {
      k.ball([x, y, z], r, y > 110 ? spring : [99, 176, 62], { k: 10 });
    }
    for (const [x, y, z] of [[-28, 107, 27], [16, 86, 44], [29, 113, 21], [-9, 132, 27]]) {
      k.ball([x, y, z], 6, coral, EN).rod([x, y + 4, z], [x + 2, y + 8, z], 1.5, 1.2, C.choc);
    }
  },
  tree1(k) {
    k.rod([0, 10, 0], [0, 107, 0], 10, 5, C.wal);
    for (const [y, r, color] of [[66, 48, [33, 133, 100]], [92, 37, [39, 157, 108]], [116, 26, [74, 181, 111]]]) {
      k.ball([0, y, 0], [r, 24, r], color)
        .rod([0, y, 0], [0, y + 32, 0], r - 6, 10, color, { k: 7 });
    }
  },
  bush(k) {
    k.ball([-14, 13, 1], [17, 13, 17], grass)
      .ball([15, 13, -1], [16, 13, 16], grass, { k: 6 })
      .ball([1, 19, 0], [18, 19, 18], [88, 174, 78], { k: 7 })
      .ball([7, 13, 12], 10, grass, { k: 4 });
    for (const [x, y, z] of [[-17, 20, 12], [-4, 32, 9], [14, 20, 13]]) {
      k.ball([x, y, z], 3.6, C.gum, EN);
    }
  },
  flowers(k) {
    for (const [x, y, z, color] of [[-11, 18, 3, C.paper], [0, 26, -4, C.gum], [11, 15, 5, C.paper]]) {
      k.rod([x / 2, 2, 0], [x, y, z], 2, 1.5, grass);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        k.ball([x + 5 * Math.cos(a), y + 4 * Math.sin(a), z - 3 * Math.sin(a)], 3.6, color, { k: 1 });
      }
      k.ball([x, y + 1, z + 2], 3.5, C.gold, EN);
    }
    for (const x of [-1, 1]) k.rod([0, 4, 0], [x * 13, 9, 3], 4, 2, spring);
  },
  mailbox(k) {
    k.box([0, 23, 0], [5, 23, 5], 2, cream)
      .box([0, 42, 0], [15, 3, 19], 3, cream)
      .plate([0, 55, 0], [14, 13, 18], 11, 3, blue)
      .plate([0, 55, 18], [12, 11, 2], 9, 2, sea, EN)
      .box([0, 61, 20], [5, 2, 2], 2, cream)
      .disc([-14, 53, 4], 4, 2, 1, C.gold, { rot: [0, 90, 0] })
      .rod([-16, 53, 4], [-16, 76, 4], 2, 2, C.red)
      .box([-16, 73, 10], [2, 5, 7], 2, coral);
  },
  fence(k) {
    for (const y of [10, 26]) k.box([0, y, -2], [57.5, 3, 2], 2, C.bone);
    for (let i = -3; i <= 3; i++) {
      const x = i * 16.4;
      k.box([x, 16, 1], [6, 16, 2.5], 2, cream)
        .rod([x, 31, 1], [x, 38, 1], 4, 2, cream, { k: 2 })
        .ball([x, 26, 3.5], 1.3, C.oat);
    }
  },
  hydrant(k) {
    k.disc([0, 5, 0], 17, 5, 3, C.red, up)
      .disc([0, 26, 0], 12, 22, 3, coral, up)
      .disc([0, 42, 0], 16, 4, 3, C.red, up)
      .ball([0, 46, 0], [14, 10, 14], coral, EN)
      .box([0, 56, 0], [5, 4, 5], 2, C.red, EN)
      .disc([0, 26, 10], 9, 6, 2, C.red, EN)
      .box([0, 26, 17], [4, 4, 2], 1, C.gold, EN);
    for (const side of [-1, 1]) {
      k.disc([14 * side, 28, 0], 8, 6, 2, C.red, { rot: [0, 90, 0] })
        .disc([20 * side, 28, 0], 6, 3, 2, C.gold, { rot: [0, 90, 0] });
    }
  },
  cone(k) {
    k.box([0, 3, 0], [17, 3, 17], 3, [205, 65, 25], EN)
      .rod([0, 12, 0], [0, 39, 0], 12, 4, C.orange, EN)
      .rod([0, 20, 0], [0, 25, 0], 9.9, 8.5, C.paper, EN)
      .box([0, 2, 0], [18, 2, 18], 2, C.iron);
  },
};
