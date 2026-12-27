// The little things around a friend while they act (catalog ACTS[].fx).
import { PUFF } from './parts.js';

/** every n-th of a second, from `from` on: how many are due */
const due = (T, t, from, every) => { const k = Math.floor((t - from) / every) + 1; if (t < from || k <= T.fxN) return false; T.fxN = k; return true; };

export const ACT_FX = {
  ha(f, T, S, t) { if (due(T, t, 0.15, 0.3)) S.fx.sign('ha', f.hx + S.R.range(-0.7, 0.9) * f.hr * f.face, f.hy - f.hr * 0.7, f.face * S.R.range(20, 110), -S.R.range(110, 190), 0.95, 0.3, 0.8, 50); },
  tears(f, T, S, t) { if (!S.drawn && due(T, t, 0.25, 0.09)) { const e = T.fxN & 1 ? 1 : -1; const p = S.fx.part('tear', f.spotX('eyes') + e * f.hr * 0.4, f.spotY('eyes'), e * S.R.range(90, 210), -S.R.range(90, 210), 0.8, 0.3, 0.34, 0, 900, 0.2, 1, 3); p.a = 0; p.av = e * 1.4; p.floor = S.floor + 6 * S.U; } },
  shock(f, T, S, t) { if (due(T, t, 0.05, 99)) { S.fx.sign('shock', f.hx, f.hy - f.hr * 1.75, 0, -26, 0.75, 0.5, 1.05); f.sv += 3.5; } },
  stars(f, T, S, t) { if (due(T, t, 0.12, 0.45)) S.fx.burst(['star'], f.hx, f.hy - f.hr, 4, 280, 0.8, 0.45, 0.3, 0, 520, 0.6, 1, 170); },
  sweat(f, T, S, t) { if (!S.drawn && due(T, t, 0.1, 0.2)) { const e = T.fxN & 1 ? 1 : -1, p = S.fx.part('sweat', f.hx + e * f.hr * 0.9, f.hy - f.hr * 0.45, e * S.R.range(70, 150), -S.R.range(80, 160), 0.6, 0.3, 0.36, 0, 700, 0.3, 1); p.a = e * 0.6; p.av = 0; } },
  zzz(f, T, S, t) { if (due(T, t, 0.5, 0.8)) S.fx.sign('zzz', f.hx + f.hr * 0.5, f.hy - f.hr * 0.9, 34, -62, 1.9, 0.28, 0.85, 40); },
  dots(f, T, S, t, D) { if (T.fxN < 3 && due(T, t, 0.25, Math.min(0.35, D / 5))) { const i = T.fxN - 1, p = S.fx.sign('dot', f.hx + (i - 1) * 24 * S.U, f.hy - f.hr * 1.75, 0, -4, Math.max(0.4, D - t - 0.1), 0.36, 0.4); p.a = 0; } },
  whiff(f, T, S, t) { if (due(T, t, 0.1, 0.4)) S.fx.sign('whiff', f.spotX('mouth') + f.face * 90 * S.U, f.spotY('mouth') + S.R.range(-20, 20) * S.U, -f.face * 120, -8, 0.75, 0.65, 0.3, 30); },
  hearts(f, T, S, t) { if (due(T, t, 0.15, 0.3)) S.fx.sign('heart', f.hx + S.R.range(-0.8, 0.8) * f.hr, f.hy - f.hr * 0.8, S.R.range(-30, 30), -130, 1.2, 0.25, 0.8, 50); },
  steam(f, T, S, t) { if (due(T, t, 0.2, 0.16)) { const e = T.fxN & 1 ? 1 : -1, p = S.fx.part('steam', f.hx + e * f.hr * 0.95, f.hy - f.hr * 0.3, e * 190, -S.R.range(40, 90), 0.6, 0.25, 0.8, 0, 0, 1.5, 0.9); p.a = e * 0.4; p.av = 0; } },
  gas() {}, gasbig(f, T, S, t, D) { if (t > D * 0.25 && t < D * 0.75 && S.R.next() < 0.6) S.fx.part(PUFF[S.R.int(3)], f.spotX('butt'), f.spotY('butt'), S.R.range(-90, 90) - f.face * 60, S.R.range(140, 380), 0.8, 0.3, 1.1, 0xb7bd5c, -120, 2, 0.6, 3).floor = S.floor; },      // the cloud itself: createFeelings().stink
};
export function actFx(name, f, T, S, t, D, dt) { const fn = name && ACT_FX[name]; if (fn) fn(f, T, S, t, D, dt); }
