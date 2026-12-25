// Where a fly's legs, wings and head are. Everything is in body units: the body is 1 long, +x is
// forward, +y is the fly's right. Behaviour (flies.js) decides WHAT it does; this decides how it looks.
import { TAU, clamp, lerp, smooth } from './util.js';

export const ACT = Object.freeze({ IDLE: 0, WALK: 1, RUB: 2, EYES: 3, WINGS: 4, HIND: 5, SIP: 6 });

// leg order: front, middle, hind; right side then left side (index = pair + side * 3)
export const HIP_X = [0.2, 0.1, -0.01];
export const HIP_Y = [0.1, 0.13, 0.11];
const STAND_X = [0.47, 0.1, -0.44];
const STAND_Y = [0.33, 0.56, 0.44];
const TUCK_X = [0.36, -0.06, -0.42];
const TUCK_Y = [0.13, 0.3, 0.2];
const CURL_X = [0.24, 0.1, -0.08];
const CURL_Y = [0.03, 0.05, 0.03];
/** half of the ground covered per step, body lengths */
const STRIDE = 0.34;

/** wing angle from straight ahead: folded back over the abdomen */
const WING_FOLDED = Math.PI - 0.3;

export function initPose(f) {
  if (!f.feet) f.feet = new Float32Array(12);
  f.gait = Math.random();
  f.stepX = 0; f.stepTurn = 0; f.stepAmt = 0;
  f.wingR = f.wingL = WING_FOLDED;
  f.head = 0; f.mouth = 0; f.beat = Math.random() * TAU; f.fan = 0;
  for (let i = 0; i < 6; i++) {
    const p = i % 3, s = i < 3 ? 1 : -1;
    f.feet[i * 2] = TUCK_X[p]; f.feet[i * 2 + 1] = TUCK_Y[p] * s;
  }
}

/**
 * f.walkV  forward speed (body lengths / s), f.turnV turn rate (rad / s), f.air / f.dead booleans,
 * f.act + f.actAge which grooming move and for how long.
 */
export function updatePose(f, dt) {
  const act = f.air || f.dead ? ACT.IDLE : f.act;
  const t = f.actAge;
  const walking = !f.air && !f.dead && (Math.abs(f.walkV) > 0.15 || Math.abs(f.turnV) > 0.4);

  // Gait: a foot on the ground moves backward exactly as fast as the body moves forward, so it does
  // not slide. The step length is therefore speed / frequency, and turning in place also makes steps.
  if (walking) {
    const freq = (Math.abs(f.walkV) + Math.abs(f.turnV) * 0.35) / (2 * STRIDE);
    f.gait = (f.gait + freq * dt) % 1;
    const inv = 0.25 / freq, k = 1 - Math.exp(-dt * 25);
    f.stepX = lerp(f.stepX, f.walkV * inv, k);
    f.stepTurn = lerp(f.stepTurn, f.turnV * inv, k);
    f.stepAmt = lerp(f.stepAmt, 1, k);
  }

  // in the air the legs tuck in; they reach out again for the last bit of a landing
  const reach = f.air ? 1 - smooth((f.z - 3) / 15) : 1;
  const follow = walking ? 1 : 1 - Math.exp(-dt * (f.air ? 14 : 26));
  // rubbing comes in bursts with little rests, like the real thing
  const burst = smooth(0.5 + 1.6 * Math.sin(t * 3.1 + 1.2));
  const rub = Math.sin(t * 41) * burst;

  for (let i = 0; i < 6; i++) {
    const p = i % 3, s = i < 3 ? 1 : -1;
    let x, y;
    if (f.dead) { x = CURL_X[p] + Math.sin(f.beat + i) * 0.015; y = CURL_Y[p] * s; }
    else {
      x = lerp(TUCK_X[p], STAND_X[p], reach); y = lerp(TUCK_Y[p], STAND_Y[p], reach) * s;
      if (!f.air) {
        // tripods: right-front, left-middle, right-hind against the other three
        const tri = (p + (s > 0 ? 0 : 1)) % 2;
        const ph = (f.gait + tri * 0.5) % 1;
        const swing = ph < 0.5 ? 1 - ph * 4 : -1 + smooth((ph - 0.5) * 2) * 2; // stance, then a quick reach
        const lift = ph >= 0.5 && walking ? Math.sin((ph - 0.5) * TAU) : 0;
        x += (f.stepX - f.stepTurn * y) * swing - lift * 0.01;
        y += f.stepTurn * x * swing * 0.6 - lift * 0.03 * s;
        if (act === ACT.RUB && p === 0) {
          x = 0.52 + rub * 0.055 * s; y = (0.018 + 0.012 * Math.cos(t * 41)) * s;
        } else if (act === ACT.EYES && p === 0) {
          // each front leg sweeps from the back of the eye forward over the face, a little out of step
          const w = 0.5 + 0.5 * Math.sin(t * 13 + (s > 0 ? 0 : 0.7));
          x = lerp(0.29, 0.46, w); y = lerp(0.17, 0.045, w) * s;
        } else if (act === ACT.WINGS && p === 2) {
          const w = 0.5 + 0.5 * Math.sin(t * 15 + (s > 0 ? 0 : 2.2));
          x = lerp(-0.2, -0.64, w); y = lerp(0.24, 0.3, w) * s;
        } else if (act === ACT.HIND && p === 2) {
          x = -0.62 + rub * 0.06 * s; y = (0.02 + 0.012 * Math.cos(t * 41)) * s;
        }
      }
    }
    f.feet[i * 2] += (x - f.feet[i * 2]) * follow;
    f.feet[i * 2 + 1] += (y - f.feet[i * 2 + 1]) * follow;
  }

  // wings
  const kw = 1 - Math.exp(-dt * 30);
  const press = act === ACT.WINGS ? 0.12 : 0;
  const flick = act === ACT.IDLE && f.flick > 0 ? 0.35 * Math.sin((f.flick / 0.16) * Math.PI) : 0;
  const rest = f.dead ? 1.9 : WING_FOLDED - flick;
  f.wingR += (rest + press * (0.5 + 0.5 * Math.sin(t * 15)) - f.wingR) * kw;
  f.wingL += (rest + press * (0.5 + 0.5 * Math.sin(t * 15 + 2.2)) - f.wingL) * kw;
  f.fan += ((f.air ? 1 : 0) - f.fan) * (1 - Math.exp(-dt * (f.air ? 60 : 28)));
  // the true wing beat (about 190 Hz) is far above the frame rate: what is seen is a random-looking sample
  f.beat = (f.beat + dt * 190 * TAU * 0.137 + 1.1) % TAU;

  const nod = act === ACT.EYES ? 0.16 * Math.sin(t * 6.5) : act === ACT.RUB ? 0.04 * Math.sin(t * 5) : 0;
  f.head += (nod + clamp(f.turnV * 0.03, -0.2, 0.2) - f.head) * (1 - Math.exp(-dt * 18));
  const sip = act === ACT.SIP ? 0.75 + 0.25 * Math.sin(t * 17) : 0;
  f.mouth += (sip - f.mouth) * (1 - Math.exp(-dt * 16));
}
