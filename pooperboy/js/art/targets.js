// Small hand-modelled street sculptures. Units: x right, y up, z toward us.
const white = [244, 238, 220], shade = [220, 213, 198], water = [103, 194, 215];
const gold = [242, 182, 55], darkGold = [175, 115, 34], ink = [53, 38, 39];
const glaze = { mat: 3, k: 1 }, eye = { mat: 1, k: 0.5 };

function toilet(k, special = false) {
  const porcelain = special ? gold : white;
  // Foot, sloping bowl, and an actual hollow cut down from the mouth.
  k.ball([0, 5, -4], [23, 5, 26], porcelain, glaze)
    .ball([0, 20, -3], [20, 19, 22], porcelain, { mat: 3, k: 5 })
    .ball([0, 37, 0], [35, 19, 35], porcelain, { mat: 3, k: 4 })
    .ball([0, 50, 0], [27, 14, 27], shade, { cut: 1, mat: 3, k: 1 })
    .ball([0, 39, 0], [25.5, 1.8, 25.5], water, { mat: 1, k: 0.3 })
    .ring([0, 45, 0], 31.5, 5.5, porcelain, { mat: 3, rot: [90, 0, 0], k: 0.7 });
  // Upright lid sits in front of the cistern; the water remains unobstructed.
  k.box([0, 68, -38], [30, 21, 10], 7, porcelain, glaze)
    .box([0, 90, -38], [32, 4, 12], 4, porcelain, glaze)
    .ball([0, 72, -25], [27, 30, 4.5], porcelain, glaze)
    .ball([0, 72, -20.8], [21, 24, 1.5], shade, { mat: 3, k: 0.3 })
    .ball([0, 72, -19.5], [19, 22, 1.2], white, { mat: 3, k: 0.3 });
  for (const x of [-20, 20]) k.ball([x, 47, -28], [4, 3, 4], special ? gold : porcelain, glaze);
  k.ball([21, 78, -26], [3.5, 3.5, 2], gold, glaze)
    .rod([21, 78, -24], [28, 75, -23], 2, 2, gold, glaze)
    .ball([-8, 40.8, 7], [7, 0.6, 2], [195, 238, 239], { mat: 3, k: 0.3 });
  if (special) {
    k.ring([0, 45.8, 0], 31.5, 1.6, gold, { mat: 3, rot: [90, 0, 0], k: 0.2 })
      .box([0, 91.7, -38], [30, 1.2, 10], 2, gold, glaze)
      .ball([0, 8, 19], [13, 2, 2], gold, glaze)
      .ball([0, 75, -18], [5, 5, 1.5], gold, glaze)
      .ball([0, 75, -16.5], [2.3, 2.3, 1], darkGold, glaze);
  }
}

export const targets = {
  toilet: k => toilet(k),
  golden: k => toilet(k, true),
  bin: k => {
    const teal = [60, 145, 145], edge = [34, 112, 119];
    k.disc([0, 29, 0], 23, 27, 4, teal, { mat: 3, rot: [90, 0, 0], k: 1 })
      .disc([0, 5, 0], 24, 3, 2, edge, { mat: 3, rot: [90, 0, 0] })
      .disc([0, 55, 0], 25, 4, 3, edge, { mat: 3, rot: [90, 0, 0] });
    for (const x of [-14, 0, 14]) k.rod([x, 10, 19 - Math.abs(x) * 0.22], [x, 50, 19 - Math.abs(x) * 0.22], 1.8, 1.8, edge, glaze);
    k.ball([-10, 61, 0], [12, 9, 10], [245, 234, 211], { k: 2 })
      .box([9, 62, -2], [8, 8, 6], 2, [228, 161, 97], { mat: 9, rot: [0, 0, 25] })
      .ball([22, 4, 12], [8, 4, 6], [246, 231, 203], { k: 2 })
      .ball([-24, 3, 13], [6, 3, 5], [217, 139, 110], { k: 1 });
  },
  dog: k => {
    const fur = [190, 137, 88], light = [238, 202, 150], ear = [130, 82, 59];
    k.ball([-4, 25, 0], [22, 14, 11], fur, { k: 4 });
    for (const [x, z, lean] of [[-18, -6, -4], [-13, 7, 4], [8, -6, 4], [13, 7, -4]])
      k.rod([x, 20, z], [x + lean, 5, z], 5, 4, fur, { k: 2 }).ball([x + lean + 1, 4, z + 2], [6, 4, 5], light, { k: 2 });
    k.coil([-23, 30, 0], [-34, 32, 0], [-32, 42, 0], 4, 3, fur, { k: 2 })
      .ball([19, 34, 0], [14, 14, 12], fur, { k: 3 })
      .ball([16, 38, 9], [6, 10, 4], ear, { k: 1, rot: [0, 0, 20] })
      .ball([28, 30, 8], [9, 7, 7], light, { k: 2 })
      .ball([34, 33, 12], [3, 2.5, 2.5], ink, eye)
      .ball([23, 39, 11], [2.5, 3, 2], ink, eye)
      .ball([22.3, 40, 12.7], [0.8, 0.9, 0.6], [255, 255, 255], glaze)
      .rod([6, 29, 9], [9, 41, 8], 2, 2, [220, 75, 94], glaze)
      .ball([9, 27, 11], [3, 3, 1.5], gold, glaze);
  },
  puddle: k => {
    const mud = [121, 83, 57], mid = [151, 109, 70];
    k.ball([0, 2, 0], [38, 2, 22], mud, { mat: 3, k: 3 })
      .ball([-25, 2, 5], [13, 2, 15], mud, { mat: 3, k: 3 })
      .ball([25, 2, -5], [13, 2, 13], mud, { mat: 3, k: 3 })
      .ball([-8, 4, 0], [15, 0.8, 5], mid, { mat: 3, k: 0.5 })
      .ball([18, 4, 8], [6, 0.8, 3], [191, 151, 99], glaze);
  },
};
