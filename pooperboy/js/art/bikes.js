import { C, EN, en } from './clay.js';

const rubber = [43, 36, 57], metal = [207, 220, 230], peach = [255, 216, 184];
const rabbit = { paint: [255, 42, 132], trim: [255, 160, 202], suit: [218, 26, 97], skin: peach };
const bird = { paint: [39, 166, 255], trim: [132, 231, 255], suit: [20, 150, 149], skin: [255, 182, 168] };
const shiny = { mat: 1 };

function bicycle(k, { paint, trim }, phase) {
  for (const x of [-35, 35]) {
    const hub = [x, 22, 0];
    k.ring(hub, 18.5, 3.5, rubber, EN)
      .ring(hub, 15.5, 1.55, C.white, EN)
      .disc(hub, 4, 5, 1.6, C.gold, EN);
    // Three diameters and a single moving amber reflector on each wheel.
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3 - phase;
      const dx = 15 * Math.cos(a), dy = 15 * Math.sin(a);
      k.rod([x - dx, 22 - dy, 0], [x + dx, 22 + dy, 0], 1, 1, metal, EN);
      if (!i) k.ball([x + dx * 0.76, 22 + dy * 0.76, 0], 2.2, C.orange, EN);
    }
  }
  const seat = [-13, 48, 0], crank = [-4, 22, 0], stem = [25, 48, 0];
  k.rod([-35, 22, 0], seat, 2.4, 2.4, paint, EN)
    .rod([-35, 22, 0], crank, 2.4, 2.4, paint, EN)
    .rod(seat, crank, 3, 3, paint, EN)
    .rod(seat, stem, 2.8, 2.8, paint, EN)
    .rod(crank, stem, 3, 3, paint, EN)
    .rod([35, 22, 0], stem, 2.8, 3.1, paint, EN)
    .ball([-14, 50, 0], [11, 3.5, 7], rubber, EN)
    .disc(crank, 7, 5, 2, trim, EN)
    .rod(stem, [31, 59, 0], 2.3, 2.3, metal, EN)
    .rod([31, 59, -18], [31, 59, 18], 2.6, 2.6, rubber, EN)
    .ball([32, 56, 0], [6, 5, 5], C.gold, EN)
    .ball([36, 56, 0], [3, 4, 4], C.paper, shiny);
}

function rider(friend, frame) {
  return (k) => {
    const phase = frame * Math.PI / 2;
    const { suit, paint, trim, skin } = friend;
    bicycle(k, friend, phase);
    k.ball([-7, 65, 0], [16, 19, 15], suit, { rot: [0, 0, -23] })
      .ball([4, 63, 3], [8, 12, 11], skin, { rot: [0, 0, -20] });
    if (friend === rabbit) k.ball([-23, 62, 0], 6, C.paper, { k: 1 });
    for (const side of [-1, 1]) {
      const z = side * 12;
      const hand = [30, 60, side * 16];
      k.coil([-4, 72, z], [10, 57, side * 21], hand, 5, 4, suit, { k: 2 })
        .ball(hand, 5.4, suit, { k: 2 });

      const dx = side * 10 * Math.cos(phase), dy = -side * 10 * Math.sin(phase);
      const knee = [6 + dx * 0.7 - dy * 0.4, 43 + dy * 0.7, z];
      const pedal = [-4 + dx, 22 + dy, z];
      const shoe = [dx - 3, 27 + dy, z];
      const leg = friend === bird ? [248, 138, 110] : suit;
      k.rod([-10, 56, z * 0.7], knee, 6, 4.5, leg, { k: 2 })
        .rod(knee, shoe, 4.5, 3.7, leg, { k: 2 })
        .rod([-4, 22, side * 6], pedal, 2, 2, rubber, EN)
        .ball(pedal, [8, 2, 5], C.white, EN)
        .ball(shoe, [9, 5, 6], friend === bird ? leg : paint, EN);
    }

    // Turn the whole hood back towards the viewer, including the helmet and ears.
    k.on([0, 90, 0], [-24, 7, 0]);
    k.ball([0, 0, 0], [27, 20, 21], suit, { k: 2 })
      .ball([0, -2, 11], [21, 15, 12], skin, en({ k: 1 }));
    for (const s of [-1, 1]) {
      k.ball([s * 11, 0, 21], 3.8, C.void, shiny)
        .ball([s * 11 - 1, 1.6, 24.2], 1.1, C.snow, EN)
        .ball([s * 14, -5, 19.3], [3.5, 2, 1.4], [255, 121, 129], EN);
    }
    k.coil([-6, -5, 22], [0, -11, 23], [6, -5, 22], 1.7, 1.7, C.void, EN);

    k.ball([0, 11, 0], [29, 15, 24], paint, EN)
      .ball([0, 9, 0], [30, 4, 25], trim, EN)
      .ball([0, 10, 17], [24, 2.6, 12], paint, EN)
      .ball([0, 17, 0], [4, 10, 22], C.paper, EN);
    for (const s of [-1, 1]) {
      k.ball([s * 12, 23, 4], [3, 2, 9], rubber, { cut: 1, k: 1 });
    }
    if (friend === rabbit) {
      for (const s of [-1, 1]) {
        k.box([s * 1.9, -9.5, 22], [1.8, 2.4, 1.5], 1, C.paper, EN)
          .rod([s * 12, 19, -6], [s * 20, 39, -13], 5, 6.6, suit, EN)
          .rod([s * 13, 24, -2], [s * 20, 39, -8], 2.7, 3.7, peach, EN);
      }
    } else {
      for (const s of [-1, 0, 1]) {
        k.rod([0, 22, -7], [s * 12, 39 - Math.abs(s) * 6, -10], 3.2, 5.4, C.mint, { k: 2 });
      }
      k.ball([0, 20, 16], 5.2, C.gold, EN);
    }
    k.on();
  };
}

function poop(k) {
  k.on([0, 0, 0], [-28, 4, 0]);
  k.ball([0, -7, 0], [15, 7.5, 13], C.bean, { k: 1 })
    .ball([0, 1, 0], [12, 7, 11], C.wal, { k: 1 })
    .coil([1, 5, 0], [6, 11, 0], [-5, 14, 0], 7, 1, C.wal, { k: 2 });
  for (const s of [-1, 1]) {
    k.ball([s * 5.5, 0, 10], 2.2, C.void, shiny)
      .ball([s * 5.5 - 0.5, 0.8, 11.9], 0.65, C.snow, EN);
  }
  k.coil([-3, -5, 12.6], [0, -8.6, 13.6], [3, -5, 12.6], 1, 1, C.void, EN);
  k.on();
}

export const bikes = {
  rider0: rider(rabbit, 0), rider0a: rider(rabbit, 1), rider0b: rider(rabbit, 2), rider0c: rider(rabbit, 3),
  rider1: rider(bird, 0), rider1a: rider(bird, 1), rider1b: rider(bird, 2), rider1c: rider(bird, 3),
  poop,
};
