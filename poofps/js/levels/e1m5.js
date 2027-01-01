// Sewer Works: what lies under the toilet block. The junction in the middle has four tunnels: west (open, from the start), north
// (blue door, the tank hall), south (red door, the pump house and the bleach conduit), east (yellow door, the outflow and the exit).
// The round: the Drop > the screen hall > the valve room > the wet well (blue) > junction > the tank hall (red, lights out) > over the top
// back to the wet well > junction > the pump house > the conduit in rubber boots (yellow) > up to the junction's far bank > the outflow.
export default function build({ level }) {
  const L = level({ id: 'e1m5', title: 'Sewer Works', music: 'm5', sky: 'night', par: 330 });
  const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2, n = Math.round, { box, ngon } = L;

  // ---- tools: tunnels that bend, and things that stand across them
  /** the two banks of a tunnel w wide along pts, mitred at the bends */
  const banks = (pts, w) => {
    const l = [], r = [];
    pts.forEach((p, i) => {
      const a = pts[i - 1] || p, b = pts[i + 1] || p, u = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, v = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      let d = [(p[0] - a[0]) / u, (p[1] - a[1]) / u], e = [(b[0] - p[0]) / v, (b[1] - p[1]) / v]; if (i === 0) d = e; if (i === pts.length - 1) e = d;
      let mx = -d[1] - e[1], my = d[0] + e[0]; const m = Math.hypot(mx, my); mx /= m; my /= m; const k = w / 2 / (mx * -d[1] + my * d[0]);
      l.push([n(p[0] + mx * k), n(p[1] + my * k)]); r.push([n(p[0] - mx * k), n(p[1] - my * k)]);
    });
    return [l, r];
  };
  /** one room a length; props may be a function of its number */
  const tube = (pts, w, props) => { const [l, r] = banks(pts, w); return pts.slice(1).map((_, i) => L.room(typeof props === 'function' ? props(i) : props, [r[i], r[i + 1], l[i + 1], l[i]])); };
  const strip = (pts, w, props) => { const [l, r] = banks(pts, w); return L.room(props, [...r, ...l.reverse()]); };
  const quad = (p, q, w) => { const [l, r] = banks([p, q], w); return [r[0], r[1], l[1], l[0]]; };
  /** a niche in a wall: [x, y] on the wall, a the way it goes in; gives its back wall, 64 long */
  const niche = ([x, y], a, props, deep = 24, wide = 64) => { const p = quad([x, y], [x + Math.cos(a) * deep, y + Math.sin(a) * deep], wide); L.room(props, p); return [p[1], p[2]]; };
  /** a white-tiled plate (a switch, a sign) in such a niche, lit */
  const plate = (at, a, z, host, tex, act) => { const b = niche(at, a, { floor: z, ceil: z + 128, light: 215, ftex: 'floor_white', ctex: 'ceil_light', wall: 'tile_white', step: host, drop: host }, 40); if (act) L.switch(b[0], b[1], { tex, ...act }); else L.wall(b[0], b[1], { tex }); };
  /** a doorway 64 wide across a tunnel w wide at [x, y]; along: 'x' or 'y', the way you walk */
  const gate = (x, y, along, w, props, opts) => {
    const q = (d, h) => (along === 'x' ? box(x - d / 2, y - h / 2, d, h) : box(x - h / 2, y - d / 2, h, d)), f = { ftex: 'floor_metal', ctex: 'ceil_panel', wall: 'doortrack', light: 154, ...props };
    L.solid(q(32, w + 4), { wall: props.host || 'metal_rust' }); delete f.host; delete f.face; L.room({ ...f, drop: 'metal_rust' }, q(32, 64)); L.door({ ...f, face: props.face }, q(16, 64), opts);
  };
  const put = (type, list, o = {}) => list.forEach(([x, y, angle = 0, skill = 1, more = {}]) => L.thing(type, x, y, { angle, skill, ...o, ...more }));

  // ---- what things are made of
  const tun = { floor: 0, ceil: 128, light: 114, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_slime', drop: 'sewer_brick' };
  const plain = { ...tun, wall: 'sewer_brick' }, grating = { ...tun, ftex: 'floor_grate', light: 124 }, white = 'floor_drain';
  const muck = { ftex: 'muck', damage: 5, light: 124, step: 'sewer_brick' }, bleach = { ftex: 'bleach', damage: 10, light: 205, step: 'sewer_brick' };
  const under = { ftex: 'floor_grate', step: 'step_metal', light: 134 };      // bridges and steps of iron
  const rib = { wall: 'metal_rust', drop: 'metal_rust', ctex: 'ceil_panel', light: 110 };
  const sinks = (room, tag) => ({ ...room, floor: room.ceil, step: 'drain_pipe', tag, machine: { type: 'floor', to: room.floor, speed: 150 } });      // the front of a closet

  // =====================================================================  tunnels first: the chambers are painted over their ends
  const t1 = [[-1560, -560], [-1456, -560], [-1392, -496], [-1290, -496]]; tube(t1, 128, tun); strip(t1, 32, grating); L.room({ ...tun, ...rib, ceil: 112 }, quad([-1432, -536], [-1416, -520], 128));
  const t2 = [[-700, -424], [-648, -392], [-592, -256], [-576, -40]]; tube(t2, 128, (i) => ({ ...tun, light: 110 + i * 8 })); strip(t2, 32, grating);      // screen hall to the fork
  const t3 = [[-576, 40], [-576, 200], [-616, 336], [-720, 448]]; tube(t3, 128, (i) => ({ ...tun, light: 119 - i * 6 })); strip(t3, 32, grating);      // the fork to the wet well
  const t4 = [[-540, 0], [-340, 0]]; tube(t4, 128, { ...tun, light: 129 }); strip(t4, 32, grating);
  L.room({ ...tun, ...rib, ceil: 112 }, box(-440, -64, 16, 128));
  tube([[-1184, -140], [-1184, -70]], 96, { ...plain, ceil: 112 });                                            // screen hall to the valve room
  tube([[-1410, 448], [-1290, 448]], 128, { ...plain, ceil: 128 });                                            // valve room to the wet well
  // north: the blue door, then up to the balcony
  const up = [[0, 350], [0, 480]]; tube(up, 128, { ...tun, light: 129 });
  for (let i = 0; i < 3; i++) L.room({ ...plain, floor: 16 * (i + 1), ceil: 144 + 16 * i, step: 'step_metal' }, box(-64, 480 + i * 32, 128, 32));
  L.room({ ...plain, floor: 48, ceil: 176, light: 124 }, box(-64, 576, 128, 110));
  // south: the red door, then down to the pumps
  tube([[0, -350], [0, -496]], 128, { ...tun, light: 124 });
  for (let i = 0; i < 4; i++) L.room({ ...plain, floor: -16 * (i + 1), ceil: 112 - 16 * i, step: 'step_metal' }, box(-64, -520 - i * 24, 128, 24));
  L.room({ ...plain, floor: -64, ceil: 64 }, box(-64, -620, 128, 28));
  // the way back over the top: tank hall to the wet well's high ledge
  const over = [[-450, 880], [-530, 880], [-600, 900], [-690, 880], [-780, 812], [-846, 702]], oh = [0, 16, 32, 48, 48];
  tube(over, 112, (i) => ({ ...plain, floor: oh[i], ceil: 128 + oh[i], light: 124, step: 'step_metal', tag: 'over' }));
  // from the yellow cell up to the junction's far bank
  const back = [[640, -560], [640, -440], [580, -340], [470, -262], [310, -180]]; tube(back, 112, { ...tun, floor: 40, ceil: 168, light: 119, step: 'metal_rust' }); strip(back, 32, { ...grating, floor: 40, ceil: 168, step: 'metal_rust' });      // 24 over the bank: down only
  // east: the yellow door and the last tunnel
  const last = [[350, 0], [560, 0], [680, -40], [800, 0], [880, 60]]; tube(last, 128, (i) => ({ ...tun, floor: 16, ceil: 144, light: 114 + i * 10 })); strip(last, 32, { ...grating, floor: 16, ceil: 144, light: 139 });

  // =====================================================================  the Drop: where you fell in
  const drop = L.room({ floor: 0, ceil: 320, light: 139, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_grey' }, ngon(-1680, -560, 168, 8));
  L.room({ ...drop.props, floor: -8, ftex: 'water', light: 154 }, ngon(-1690, -560, 64, 8));
  plate([-1680, -405], N, 0, 'brick_grey', 'sign_arrow');
  L.wall([-1750, -715], [-1610, -715], { tex: 'drain_pipe' });

  // =====================================================================  the screen hall: a channel of muck with a bridge
  const hall = L.room({ floor: 0, ceil: 160, light: 114, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_brick' },
    [[-1320, -800], [-1240, -880], [-800, -880], [-720, -800], [-720, -208], [-800, -128], [-1240, -128], [-1320, -208]]);
  const edge = { ...hall.props, ftex: white, light: 129 }; L.room(edge, box(-1104, -880, 32, 752)); L.room(edge, box(-912, -880, 32, 752));
  const west = L.room({ ...hall.props, ...muck, floor: -32 }, box(-1072, -880, 160, 752));
  L.room({ ...hall.props, ...under, floor: 0 }, box(-1072, -536, 160, 112));
  L.room({ ...west.props, floor: -16, step: 'step_metal', ftex: 'floor_metal', damage: 0 }, box(-1072, -320, 40, 72)); L.room({ ...west.props, floor: -16, step: 'step_metal', ftex: 'floor_metal', damage: 0 }, box(-952, -696, 40, 72));
  for (const y of [-720, -288]) for (const x of [-1184, -800]) L.solid(ngon(x, y, 28, 8), { wall: 'metal_rust' });
  for (const y of [-640, -368]) L.room({ ...hall.props, ceil: 144, ctex: 'ceil_pipes', drop: 'metal_rivet' }, [[-1320, y], [-1104, y], [-1104, y + 32], [-1320, y + 32]]);
  // its north end: bars, and the key shining behind them
  const culvert = L.room({ ...west.props, ceil: 104, drop: 'sewer_brick' }, box(-1072, -128, 160, 290));
  L.line([-1072, -128], [-912, -128], { mid: 'bars', block: true });
  // its south end: pipes, and a grate in the side of it that is a door (a secret)
  const mouth = L.room({ ...west.props, ceil: 80, light: 139, drop: 'metal_rust', wall: 'drain_pipe' }, box(-1072, -992, 160, 112));
  L.door({ ...mouth.props, floor: -32, ceil: 64, damage: 0, ftex: 'floor_grate', wall: 'doortrack', face: 'grate' }, box(-912, -968, 16, 64), { stay: true });
  const pipe = [[-896, -936], [-820, -936], [-752, -984], [-700, -1050]]; tube(pipe, 72, (i) => ({ ...plain, floor: -24 + i * 8, ceil: 64, light: 139, wall: 'metal_rust' }));
  L.room({ floor: 0, ceil: 112, light: 190, ftex: 'floor_mat', ctex: 'ceil_wood', wall: 'paper_ducks', secret: true }, ngon(-656, -1112, 92, 8));
  plate([-720, -600], E, 0, 'sewer_brick', 'poster_wet');

  // ---- the fork: the Honker, where three tunnels meet
  const fork = L.room({ ...plain, ceil: 160, light: 139, ftex: white }, ngon(-576, 0, 112, 8));
  L.room({ ...fork.props, floor: 12, step: 'step_metal', ftex: 'floor_metal', light: 200 }, box(-690, -36, 56, 72));

  // =====================================================================  the valve room, L-shaped, with a window on the wet well
  const valve = L.room({ floor: 0, ceil: 144, light: 134, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'pipes_across' }, [[-1600, -80], [-1120, -80], [-1120, 64], [-1168, 112], [-1400, 112], [-1400, 528], [-1600, 528]]);
  L.solid(ngon(-1290, 36, 36, 8), { wall: 'metal_rivet' }); L.solid(box(-1520, 16, 64, 64), { wall: 'gauges' }); L.solid(box(-1600, 232, 72, 64), { wall: 'metal_rivet' });
  L.wall([-1600, -80], [-1600, 232], { tex: 'gauges' }); L.wall([-1600, 296], [-1600, 528], { tex: 'gauges' });
  L.room({ ...valve.props, floor: 32, ceil: 104, light: 144, step: 'metal_rivet', drop: 'metal_rivet', wall: 'metal_rivet', ftex: 'floor_metal' }, [[-1400, 264], [-1236, 244], [-1310, 380], [-1400, 360]]);      // the window
  L.line([-1384, 262], [-1384, 361], { mid: 'bars', block: true });
  plate([-1400, 192], E, 0, 'pipes_across', 'switch_off', { tag: 'br1', once: true });
  gate(-1352, 448, 'x', 128, { floor: 0, ceil: 96, face: 'door_metal' });

  // =====================================================================  the wet well: the blue key in the middle of the muck
  for (const c of [[[-992, 740], [-992, 772], [-992, 880]], [[-1138, 701], [-1160, 739], [-1210, 826]]]) { const [l, r] = banks(c, 96); const q = (i) => [r[i], r[i + 1], l[i + 1], l[i]]; L.room(sinks({ ...plain, ceil: 224 }, 'amb1'), q(0)); L.room({ ...plain, ceil: 128, light: 110, tag: 'pipes1' }, q(1)); }
  L.room({ ...plain, ceil: 0, light: 144, drop: 'metal_rust', tag: 'amb1', machine: { type: 'ceil', to: 112, speed: 80 } }, box(-690, 370, 24, 156));
  const well = L.room({ floor: 0, ceil: 224, light: 119, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_brick' }, ngon(-992, 448, 320, 12));
  L.room({ ...well.props, ceil: 352, ctex: 'sky', light: 154, drop: 'brick_grey' }, ngon(-992, 448, 232, 12));
  L.room({ ...well.props, ...muck, floor: -32, ceil: 352, ctex: 'sky', light: 144 }, ngon(-992, 448, 208, 12));
  const isle = L.room({ ...well.props, floor: 16, ceil: 352, ctex: 'sky', light: 210, ftex: white, step: 'metal_rust' }, ngon(-992, 448, 104, 8));
  L.line([-1072, 142], [-912, 142], { mid: 'bars', block: true });
  L.room({ ...isle.props, ...under, floor: -36, tag: 'br1', machine: { type: 'floor', to: 8, speed: 40 } }, box(-1193, 408, 105, 80));
  L.trigger([-1078, 398], [-1078, 498], { tag: 'amb1', wake: 'pipes1', once: true });
  L.room({ ...isle.props, floor: -16, step: 'step_metal', ftex: 'floor_metal' }, box(-1032, 608, 80, 48)); L.room({ ...isle.props, floor: -16, step: 'step_metal', ftex: 'floor_metal' }, box(-1032, 240, 80, 48));
  // iron steps that rise to the high ledge, when you come back over the top
  for (const [i, a, b] of [[0, 0, 34], [1, 34, 68]]) L.room({ ...well.props, ...under, tag: 'st1', machine: { type: 'floor', to: i ? 16 : 32 } }, quad([-834 - a * 0.5, 719 - a * 0.866], [-834 - b * 0.5, 719 - b * 0.866], 100));

  // =====================================================================  the junction
  const mid = L.room({ floor: 0, ceil: 208, light: 124, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_brick' }, ngon(0, 0, 384, 12));
  L.room({ ...mid.props, ftex: white, light: 134 }, ngon(-112, 0, 176, 12));
  L.room({ ...mid.props, ceil: 384, ctex: 'sky', light: 200, drop: 'brick_grey', ftex: white }, ngon(-112, 0, 112, 12));
  L.room({ ...mid.props, floor: 12, ceil: 384, ctex: 'sky', light: 205, ftex: 'floor_metal', step: 'step_metal' }, ngon(-112, 0, 48, 8));
  for (const [x, y] of [[-248, 168], [-248, -168], [72, 220], [72, -220]]) L.solid(ngon(x, y, 30, 8), { wall: 'metal_rust' });
  L.room({ ...mid.props, floor: 16, light: 129, ftex: 'floor_concrete', step: 'metal_rust' }, [[272, -272], [371, -99], [371, 99], [272, 272]]);      // the far bank
  const race = L.room({ ...mid.props, ...muck, floor: -32, light: 139 }, [[128, -354], [272, -272], [272, 272], [128, 354]]);
  for (const s of [1, -1]) { L.room({ ...race.props, ceil: 72, drop: 'metal_rust', wall: 'drain_pipe', light: 134 }, [[128, 300 * s], [224, 300 * s], [272, 272 * s], [272, 470 * s], [128, 470 * s]]); L.line([128, 300 * s], [224, 300 * s], { mid: 'bars', block: true }); L.solid([[100, 296 * s], [128, 296 * s], [128, 376 * s], [100, 376 * s]], { wall: 'metal_rust' }); }
  L.room({ ...race.props, floor: -16, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(128, 88, 40, 80)); L.room({ ...race.props, floor: -16, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(128, -168, 40, 80));
  L.room({ ...mid.props, ...under, floor: -36, tag: 'br4', machine: { type: 'floor', to: 8, speed: 40 } }, box(128, -48, 144, 96));
  plate([321, 186], Math.PI / 6, 16, 'sewer_brick', 'switch_off', { tag: 'br4', wake: 'pipes4', once: true });
  // closets that open when that bridge comes up: company for the way over
  for (const a of [150, 210]) { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), at = (d) => [n(c * d), n(s * d)]; L.room(sinks(mid.props, 'br4'), quad(at(371), at(387), 96)); L.room({ ...plain, light: 110, tag: 'pipes4' }, quad(at(387), at(500), 96)); }
  gate(0, 432, 'y', 128, { floor: 0, ceil: 96, face: 'door_blue' }, { key: 'blue' });
  gate(0, -440, 'y', 128, { floor: 0, ceil: 96, face: 'door_red' }, { key: 'red' });
  gate(432, 0, 'x', 128, { floor: 16, ceil: 112, face: 'door_yellow' }, { key: 'yellow' });

  // =====================================================================  the tank hall: an elephant on an island, the red key behind it
  const dim = { tag: 'dark', machine: { type: 'light', to: 70 } };
  const big = L.room({ floor: 0, ceil: 240, light: 119, ftex: 'floor_concrete', ctex: 'ceil_concrete', wall: 'sewer_brick', ...dim }, [[-464, 760], [-376, 672], [712, 672], [800, 760], [800, 1576], [712, 1664], [-376, 1664], [-464, 1576]]);
  for (const x of [-144, 176, 496]) L.room({ ...big.props, ceil: 216, ctex: 'ceil_pipes', drop: 'metal_rivet' }, box(x, 672, 48, 992));
  L.room({ ...big.props, floor: 48, ftex: 'floor_metal', step: 'metal_rust', light: 134 }, box(-176, 672, 272, 88));      // the balcony: a drop, no way back up
  L.solid(box(-176, 744, 16, 16), { wall: 'metal_rust' }); L.solid(box(80, 744, 16, 16), { wall: 'metal_rust' });
  // the great tank
  L.room({ ...big.props, ftex: white, light: 139 }, ngon(352, 1136, 344, 16));
  const tank = L.room({ ...big.props, ...bleach, tag: undefined, machine: undefined, floor: -40, ceil: 336, ctex: 'sky', step: 'concrete_stain', drop: 'brick_grey' }, ngon(352, 1136, 320, 16));
  const step = { ...tank.props, floor: -20, damage: 0, ftex: 'floor_metal', step: 'step_metal' }; L.room(step, box(34, 1100, 40, 72)); L.room(step, box(630, 1100, 40, 72));
  const rock = L.room({ ...tank.props, floor: 16, damage: 0, ftex: white, step: 'concrete_stain', light: 149 }, ngon(352, 1072, 112, 8));
  L.room({ ...rock.props, ftex: 'floor_grate', step: 'metal_rust' }, box(320, 1175, 64, 75)); L.room({ ...rock.props, light: 215, ftex: 'floor_metal', step: 'metal_rust' }, ngon(352, 1300, 56, 8));
  L.room({ ...tank.props, ...under, damage: 0, floor: -44, tag: 'br2', machine: { type: 'floor', to: 8, speed: 40 } }, box(309, 822, 86, 147));
  L.trigger([320, 1232], [384, 1232], { tag: 'dark', wake: 'dark2', once: true });      // lights out
  L.trigger([298, 980], [406, 980], { wake: 'over', once: true });
  // the small tank, and in it an iron pillar that goes down for a few seconds (a secret)
  const vat = L.room({ ...big.props, ...bleach, tag: undefined, machine: undefined, floor: -40 }, [[-464, 1040], [-248, 1040], [-200, 1088], [-200, 1392], [-248, 1440], [-464, 1440]]);
  L.room({ ...vat.props, floor: -20, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(-240, 1112, 40, 72)); L.room({ ...vat.props, floor: -20, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(-460, 1040, 72, 40)); L.room({ ...vat.props, floor: -20, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(-240, 1316, 40, 72));
  L.room({ ...vat.props, ...under, damage: 0, floor: 0 }, box(-400, 1216, 200, 64));
  L.lift({ ...vat.props, floor: 104, damage: 0, ftex: 'floor_metal', step: 'lift_side', light: 154 }, box(-464, 1216, 64, 64), { low: 0, tag: 'pillar', wait: 3.5, speed: 120 });
  L.room({ ...big.props, tag: undefined, machine: undefined, floor: 104, ceil: 232, light: 200, ftex: 'floor_mat', ctex: 'ceil_wood', wall: 'tile_mint', step: 'concrete_stain', drop: 'concrete_stain', secret: true }, box(-576, 1184, 112, 128));
  // the gallery along the north wall, with the bridge's switch at its far end and another, half hidden, at the near end
  for (let i = 0; i < 3; i++) L.room({ ...big.props, floor: 16 * (i + 1), step: 'step_metal', ftex: 'floor_metal' }, box(-280 + i * 40, 1568, 40, 96));
  const gal = L.room({ ...big.props, floor: 64, ftex: 'floor_grate', step: 'metal_rust', light: 134 }, [[-160, 1568], [800, 1568], [800, 1576], [712, 1664], [-160, 1664]]);
  plate([640, 1664], N, 64, 'concrete_stain', 'switch_off', { tag: 'br2', once: true });
  plate([-120, 1664], N, 64, 'concrete_stain', 'switch_off', { tag: 'pillar' });
  // pipes that open in the dark, and the shutter to the way over the top
  L.room({ ...sinks({ ...plain, ceil: 240 }, 'dark') }, box(800, 1000, 16, 128)); L.room({ ...plain, light: 114, tag: 'dark2' }, box(816, 984, 128, 160));
  L.room({ ...sinks({ ...plain, ceil: 240 }, 'dark') }, box(440, 656, 128, 16)); L.room({ ...plain, light: 114, tag: 'dark2' }, box(424, 560, 160, 96));
  L.room({ ...plain, ceil: 0, drop: 'metal_yellow', light: 190, tag: 'dark', machine: { type: 'ceil', to: 112, speed: 60 } }, box(-488, 824, 24, 112));
  L.trigger([-690, 824], [-690, 936], { tag: 'st1', once: true });

  // =====================================================================  the filter beds (you need not go there): logs, and a look at the outflow
  L.room({ ...plain, floor: 0, ceil: 112 }, box(790, 1312, 90, 128)); gate(840, 1376, 'x', 128, { floor: 0, ceil: 96, face: 'door_metal' });
  const beds = L.room({ floor: 0, ceil: 192, light: 124, ftex: 'floor_concrete', ctex: 'ceil_pipes', wall: 'brick_grey' }, [[976, 800], [1472, 800], [1568, 896], [1568, 1360], [1472, 1456], [880, 1456], [880, 1168], [976, 1072]]);
  for (const [x, y] of [[1096, 1296], [1384, 1072]]) {
    L.room({ ...beds.props, floor: 12, step: 'step_metal', ftex: 'floor_metal' }, ngon(x, y, 152, 12)); L.room({ ...beds.props, ...muck, floor: -4, ceil: 320, ctex: 'sky', light: 159, drop: 'brick_grey' }, ngon(x, y, 128, 12)); L.solid(ngon(x, y, 32, 8), { wall: 'metal_rust' });
  }
  L.room({ ...beds.props, floor: 24, ceil: 112, light: 154, step: 'metal_rivet', drop: 'metal_rivet', wall: 'metal_rivet' }, box(1232, 540, 192, 260)); L.line([1232, 720], [1424, 720], { mid: 'bars', block: true });

  // =====================================================================  the pump house
  const pumps = L.room({ floor: -64, ceil: 112, light: 124, ftex: 'floor_metal', ctex: 'ceil_pipes', wall: 'metal_rust' }, [[-480, -680], [-400, -600], [360, -600], [440, -680], [440, -1180], [376, -1244], [-400, -1244], [-480, -1164]]);
  for (const [x, y] of [[-200, -724], [216, -724]]) { L.room({ ...pumps.props, floor: -52, step: 'step_metal', ftex: 'floor_grate' }, ngon(x, y, 84, 8)); L.solid(ngon(x, y, 52, 8), { wall: 'gauges' }); }
  L.solid(ngon(0, -716, 48, 8), { wall: 'pipes_up' });      // stands in the way of a long look from the door to the far bank
  L.room({ ...pumps.props, floor: -48, step: 'sewer_brick', ftex: 'floor_concrete' }, [[-480, -1004], [440, -1004], [440, -1180], [376, -1244], [-400, -1244], [-480, -1164]]);
  L.room({ ...pumps.props, ...muck, floor: -96, light: 139 }, box(-480, -1004, 920, 164));
  L.room({ ...pumps.props, ...muck, floor: -96, ceil: -16, light: 134, drop: 'drain_pipe', wall: 'drain_pipe' }, box(-560, -1004, 80, 164)); L.line([-480, -1004], [-480, -840], { mid: 'bars', block: true });
  const out = { ...pumps.props, floor: -80, damage: 0, ftex: 'floor_metal', step: 'step_metal' }; L.room(out, box(-320, -880, 72, 40)); L.room(out, box(360, -880, 72, 40));
  L.room({ ...pumps.props, ...under, floor: -100, tag: 'br3', machine: { type: 'floor', to: -56, speed: 40 } }, box(-48, -1004, 96, 164));
  for (let i = 0; i < 3; i++) L.room({ ...pumps.props, floor: -48 + i * 16, step: 'step_metal' }, box(-376 - i * 24, -832, 24, 120));
  L.room({ ...pumps.props, floor: 0, step: 'metal_rust', ftex: 'floor_grate', light: 144 }, box(-480, -840, 56, 160));      // the control deck
  plate([-480, -760], W, 0, 'metal_rust', 'switch_off', { tag: 'br3', once: true });
  L.room({ ...pumps.props, floor: -24, ceil: 48, light: 154, step: 'metal_rivet', drop: 'metal_rivet', wall: 'metal_rivet' }, box(440, -800, 88, 128)); L.line([464, -800], [464, -672], { mid: 'bars', block: true });      // the window on the yellow key
  L.room(sinks({ ...pumps.props, floor: -48 }, 'br3'), box(-240, -1260, 128, 16)); L.room({ ...plain, floor: -48, ceil: 80, light: 110, tag: 'pipes3' }, box(-256, -1380, 160, 120));
  L.trigger([-480, -1036], [440, -1036], { wake: 'pipes3', once: true });

  // ---- the boots, and the conduit: bleach all the way round to the yellow key
  tube([[430, -1120], [580, -1120]], 72, { ...plain, floor: -48, ceil: 64, light: 159, wall: 'metal_yellow' });
  const con = { ...plain, ...bleach, floor: -104, ceil: 24, wall: 'sewer_slime', light: 190 };
  const run = [[560, -1120], [650, -1120], [720, -1180], [960, -1180], [1040, -1110], [1136, -1000], [1136, -800], [1040, -712], [744, -712]]; tube(run, 136, (i) => ({ ...con, light: 154 + (i % 2) * 20 }));
  L.room({ ...con, floor: -88, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(584, -1188, 24, 136)); L.room({ ...con, floor: -68, damage: 0, ftex: 'floor_metal', step: 'step_metal' }, box(560, -1188, 24, 136));
  const mix = L.room({ ...con, ceil: 88, wall: 'sewer_brick', light: 205 }, ngon(1136, -990, 168, 12)); L.solid(ngon(1136, -990, 32, 8), { wall: 'metal_rust' });
  for (const a of [-60, 30]) { const r = a * Math.PI / 180; niche([1136 + Math.cos(r) * 162, -990 + Math.sin(r) * 162], r, { ...plain, floor: -48, ceil: 40, light: 124, step: 'drain_pipe', drop: 'sewer_brick' }, 72, 80); }
  gate(840, -1180, 'x', 136, { floor: -104, ceil: -8, ftex: 'bleach', damage: 10, light: 200, face: 'door_metal' });
  gate(900, -712, 'x', 136, { floor: -104, ceil: -8, ftex: 'bleach', damage: 10, light: 200, face: 'door_metal' });
  // the hardest secret: a patch of slime in the mixing chamber that is a door
  L.door({ ...plain, floor: -104, ceil: -8, light: 200, wall: 'doortrack', face: 'sewer_slime', ftex: 'floor_gold' }, box(1298, -1024, 16, 68), { stay: true });
  for (let i = 0; i < 2; i++) L.room({ ...plain, floor: -88 + i * 16, ceil: 24, light: 190, wall: 'gold_tile', ftex: 'floor_gold', step: 'step_edge' }, box(1314 + i * 32, -1024, 32, 68));
  L.room({ floor: -56, ceil: 88, light: 225, ftex: 'floor_gold', ctex: 'ceil_light', wall: 'gold_tile', step: 'step_edge', secret: true }, ngon(1496, -990, 130, 8));
  // the yellow cell, and the lift out of it
  for (let i = 0; i < 3; i++) L.room({ ...plain, floor: -88 + i * 16, ceil: 64, light: 154, ftex: 'floor_metal', step: 'step_metal' }, box(776 - i * 24, -780, 24, 136));
  const cell = L.room({ floor: -48, ceil: 112, light: 139, ftex: white, ctex: 'ceil_concrete', wall: 'brick_grey' }, [[528, -848], [728, -848], [728, -620], [528, -620]]);
  L.room({ ...cell.props, floor: -36, step: 'step_metal', ftex: 'floor_metal', light: 210 }, ngon(604, -736, 44, 8));
  L.lift({ ...cell.props, floor: 40, ceil: 168, ftex: 'floor_metal', step: 'lift_side', wall: 'metal_yellow', light: 159 }, box(600, -620, 80, 80), { low: -48, wait: 4 });

  // =====================================================================  the outflow: clean water, the night sky, and the way out
  tube([[1880, 60], [1936, 60]], 192, { ...plain, floor: 16, ceil: 176, light: 139 });
  const sea = L.room({ floor: 16, ceil: 352, light: 139, ftex: 'floor_concrete', ctex: 'sky', wall: 'brick_grey' }, ngon(1380, 60, 520, 16));
  L.room({ ...sea.props, ftex: white, light: 149 }, ngon(1380, 60, 400, 16));
  const pool = L.room({ ...sea.props, floor: 0, ftex: 'water', step: 'sewer_brick', light: 159 }, ngon(1380, 60, 376, 16));
  L.room({ ...pool.props, floor: 16, ftex: white, step: 'step_metal' }, ngon(1400, 60, 136, 12)); L.room({ ...pool.props, floor: 28, ftex: 'floor_metal', step: 'step_metal', light: 205 }, ngon(1400, 60, 64, 8));
  for (const a of [45, 135, 225, 315]) { const r = a * Math.PI / 180; L.solid(ngon(n(1380 + Math.cos(r) * 264), n(60 + Math.sin(r) * 264), 30, 8), { wall: 'metal_rust' }); }
  for (const a of [67.5, 292.5, 247.5]) { const r = a * Math.PI / 180; niche([1380 + Math.cos(r) * 508, 60 + Math.sin(r) * 508], r, { ...plain, floor: 96, ceil: 208, light: 134, step: 'drain_pipe', drop: 'brick_grey' }, 88, 112); }      // high pipe mouths
  for (const a of [112.5, 202.5]) { const r = a * Math.PI / 180, at = (d) => [1380 + Math.cos(r) * d, 60 + Math.sin(r) * d]; L.room(sinks(sea.props, 'amb5'), quad(at(509), at(526), 112)); L.room({ ...plain, floor: 16, ceil: 144, light: 114, tag: 'pipes5' }, quad(at(526), at(650), 112)); }
  L.trigger([1256, -320], [1256, 440], { tag: 'amb5', wake: 'pipes5', once: true });
  // the ducks know (a secret)
  { const r = -45 * Math.PI / 180, at = (d) => [1380 + Math.cos(r) * d, 60 + Math.sin(r) * d]; L.door({ ...plain, floor: 16, ceil: 112, light: 190, wall: 'doortrack', face: 'sewer_brick' }, quad(at(509), at(526), 80), { stay: true }); L.room({ floor: 16, ceil: 144, light: 205, ftex: 'floor_blue', ctex: 'ceil_wood', wall: 'paper_ducks', secret: true }, quad(at(526), at(680), 144)); }
  // the way out
  const end = L.room({ floor: 16, ceil: 240, light: 159, ftex: 'floor_mat', ctex: 'sky', wall: 'tile_mint' }, box(1936, -60, 160, 240));
  L.room({ ...end.props, floor: 16, ceil: 144, light: 230, ctex: 'ceil_light', wall: 'tile_white', drop: 'tile_mint' }, box(2096, 28, 24, 64)); L.exitSwitch([2120, 28], [2120, 92]);

  things();
  return L.done();

  function things() {
    L.thing('player', -1744, -560, { angle: E });
    // ---- who is there
    put('penguin', [[-1210, -560, W], [-1210, -400, W, 2], [-850, -560, W]]); put('goose', [[-840, -220, W], [-840, -780, W, 3]]); put('rabbit', [[-780, -500, W], [-780, -600, W, 2]]);
    put('cow', [[-1500, 380, S]]); put('rabbit', [[-1200, 0, W, 2]]); put('penguin', [[-1440, -40, E]]);
    put('penguin', [[-760, 360, W], [-1120, 210, N, 2]]); put('bird', [[-800, 560, W]]);
    put('rabbit', [[-1010, 840, S], [-1180, 774, S], [-970, 840, S, 2], [-1205, 800, S, 3]], { ambush: true });
    put('penguin', [[-60, 160, W], [-60, -170, W, 3]]); put('bird', [[-20, 240, W, 2]]); put('goose', [[320, 90, W]]); put('wombat', [[60, -40, W, 3]]);
    // the tank hall
    put('elephant', [[352, 1060, S]]); put('goose', [[200, 1620, S], [460, 1620, S, 2]]); put('cow', [[560, 1610, S]]);
    put('penguin', [[-300, 820, E], [-120, 1260, S], [720, 1100, W, 2]]); put('bird', [[-60, 1160, S], [240, 1500, S, 3]]);
    put('wombat', [[880, 1064, W]], { ambush: true }); put('rabbit', [[470, 600, N], [530, 600, N], [500, 620, N, 2], [856, 1120, W, 3]], { ambush: true });
    put('penguin', [[-570, 890, E], [-640, 890, E, 2]], { ambush: true }); put('cow', [[-760, 826, E, 3]], { ambush: true });
    // the filter beds
    put('penguin', [[940, 1240, W], [1230, 1180, W, 3]]); put('wombat', [[1240, 1400, W, 2]]); put('bird', [[1240, 960, W]]); put('cow', [[1060, 880, N, 2]]);
    // the pump house
    put('penguin', [[90, -770, N], [330, -780, W, 2]]); put('wombat', [[340, -660, W]]); put('cow', [[120, -1120, N]]); put('goose', [[300, -1060, N], [-60, -1180, N, 2]]); put('bird', [[-300, -1100, N], [330, -1160, N, 3]], { ambush: true });
    put('rabbit', [[-210, -1320, N], [-140, -1320, N], [-176, -1340, N, 3]], { ambush: true });
    // the conduit and the cell
    put('rabbit', [[900, -1180, W], [1110, -850, S], [1160, -850, S, 3]]);
    put('goose', [[1234, -1160, 2.1, 1, { unreachable: true }], [1308, -891, -2.6, 2, { unreachable: true }]]); put('penguin', [[640, -660, E], [1000, -712, E, 3]]); put('cow', [[560, -330, E]], { ambush: true });
    put('penguin', [[-378, 218, E], [-378, -218, E, 3]], { ambush: true }); put('rabbit', [[-370, -200, E, 2], [-400, 240, E, 3]], { ambush: true });
    // the outflow
    put('elephant', [[1400, 60, W], [1760, 200, W, 3]]); put('penguin', [[1000, 200, W], [1040, -60, W, 3], [1700, -80, W]]); put('bird', [[1380, 360, W], [1380, -240, W, 2]]);
    for (const [a, t, k] of [[67.5, 'goose', 1], [292.5, 'cow', 2], [247.5, 'goose', 3]]) { const r = a * Math.PI / 180; L.thing(t, n(1380 + Math.cos(r) * 545), n(60 + Math.sin(r) * 545), { angle: r + Math.PI, skill: k, unreachable: true }); }
    const mouthOf = (a, d, s = 0) => { const r = a * Math.PI / 180; return [n(1380 + Math.cos(r) * d - Math.sin(r) * s), n(60 + Math.sin(r) * d + Math.cos(r) * s)]; };
    put('rabbit', [[...mouthOf(112.5, 560, 20), S], [...mouthOf(112.5, 560, -20), S, 2], [...mouthOf(112.5, 600), S, 3]], { ambush: true }); put('wombat', [[...mouthOf(202.5, 580), E, 1]], { ambush: true });

    // ---- what there is to pick up
    put('key_blue', [[-992, 448]]); put('key_red', [[352, 1300]]); put('key_yellow', [[604, -736]]);
    put('w_bucket', [[-1270, -560]]); put('w_horn', [[-662, 0]]); put('w_softserve', [[-992, 500]]); put('w_logger', [[1500, 1180]]); put('w_throne', [[1530, -990]]); put('boots', [[520, -1120]]); put('plan', [[-1500, 480]]);
    put('nuggets', [[-1640, -470], [-1160, -760], [-700, 360], [0, 620], [60, 840], [-380, -660], [640, -420]]);
    put('nuggets_box', [[-1560, 480], [-300, 70], [-130, 720], [380, -1060], [960, 180]]);
    put('scoops', [[-760, -300], [-1290, 400], [-880, 210], [-60, 1400], [740, 860], [-440, -1100], [1180, -360]]);
    put('logs_crate', [[1500, 1240], [400, -690]]); put('log', [[680, 1480], [1540, 1120]]); put('gas', [[-576, 280]]);
    put('roll', [[-1780, -480], [-1290, -700], [-1290, -260], [-800, -190], [-860, 250], [-560, 160], [-200, 260], [40, 660], [-400, 960], [760, 960], [-120, 1540], [920, 1200], [-440, -640], [-300, -1200], [700, -820], [600, -420], [960, -160], [1240, 480]]);
    put('rolls', [[-1240, -820], [-1430, 60], [-970, 400], [-360, 780], [780, 1300], [1520, 940], [300, -1200], [560, -660], [330, -40], [940, 120]]);
    put('shower', [[-540, 1248]]); put('sauce', [[-540, 1212]]); put('raincoat', [[-656, -1112], [-1780, -640]]); put('patch', [[-1200, -180], [1020, 1100], [-310, -140], [700, 700], [-420, -1040], [760, -40]]); put('umbrella', [[...mouthOf(-45, 620)]]);
    put('fresh', [[...mouthOf(-45, 620, 44)]]); put('scoops', [[-690, -1140]]); put('nuggets', [[...mouthOf(-45, 620, -44)]]); put('raincoat', [[1490, -1060]]);

    // ---- what stands and hangs about
    put('bulb_green', [[-1424, -528], [-620, -330], [-600, 290], [-992, -930], [0, 388], [-520, 880], [-690, 880], [0, -560], [520, -290], [1040, -1120], [1136, -840], [560, 0], [800, 0]]);
    // lamps that float in the tanks and the channels: where the glow comes from
    const afloat = (type, z, list) => list.forEach(([x, y]) => L.thing(type, x, y, { z }));
    afloat('bulb_green', -6, [[352 - 250, 1000], [352 - 250, 1270], [352, 1420], [352 + 250, 1000], [352 + 250, 1270], [230, 880], [480, 880], [-420, 1100], [-420, 1390], [-280, 1130]]);
    afloat('bulb_green', -2, [[-860, 340], [-860, 560], [-1120, 560], [-1120, 340], [-990, -780], [-990, -610], [-990, -360], [-990, -190], [200, 250], [200, -250], [235, 110], [235, -110]]);
    afloat('bulb_green', 150, [[-440, 790], [-430, 1560], [60, 1640], [380, 1640], [780, 1000], [780, 1540], [700, 700], [200, 690]]); afloat('bulb_blue', 150, [[-440, 1000], [-250, 690], [780, 800], [780, 1250]]);
    afloat('bulb_green', -66, [[-420, -930], [-180, -910], [160, -930], [390, -950]]);
    put('bulb_blue', [[-840, -500], [-1210, -500], [-1500, -20], [-1500, 440], [-576, 60], [-540, 1248], [480, -740, 0, 1, { unreachable: true }], [-380, -920], [690, -1180], [980, -712], [700, -40]]);
    put('bulb_green', [[930, 1420], [1010, 850], [1530, 920], [1530, 1340], [1240, 820], [-460, -1100], [-200, -1220], [200, -1220], [420, -1080], [-440, -660], [420, -700], [-360, 0], [-100, 350], [-100, -350], [355, 0]]); put('bulb_red', [[-440, -760], [690, -810]]);
    put('lamp_hang', [[-1184, -460], [-820, -420], [-300, 0], [-60, 300], [-60, -300], [330, 0], [-360, 980], [-40, 1180], [352, 740], [740, 1260], [-60, 1640], [640, 1630], [1240, 1250], [1180, 960], [-120, -640], [120, -640], [0, -1120], [-340, -1120], [330, -1120], [640, -600]]);
    put('lamp_tall', [[-1790, -610], [-1080, 672], [-1250, 330], [-740, 530], [-150, -40], [1020, -130], [1020, 250], [1740, -130], [1740, 290], [1960, 156], [1960, -36]]);
    put('candle', [[1460, -930], [1460, -1050], [1394, -1026], [-690, -1080]]); put('potty', [[-1130, -200], [-200, -260], [-380, 1620], [620, 720], [-430, -1160], [1100, 420], [1500, 1380]]);
    put('crate', [[-76, 1636], [-264, 1500], [-1570, -50], [1530, 920], [200, -630], [420, -1040]]); put('cone', [[-1120, -560], [-1120, -400], [60, 790], [540, -1100]]); put('mop_bucket', [[-1440, 496], [-330, 110], [-330, -700]]); put('roll_stack', [[920, 1180]]);
    put('duck', [[-1690, -560], [-950, -930], [-992, 300], [1500, -90], [1520, -160], [1616, -170], [1690, -250], [-992, -460]]); put('plunger', [[-1590, -470], [1040, 1420]]); put('puddle', [[-1200, -660], [-820, -640], [-200, 100], [0, 900], [720, 1300], [-100, -1100], [1000, 20]]);
    put('pipe_drip', [[-1000, -640], [-1000, -300], [-1400, -500], [-576, -180], [-576, 180], [180, 120], [0, 1560], [-100, -900], [200, -900], [1136, -900], [640, -1180]]);
    put('toilet', [[1496, -910]]); put('plant', [[1970, -20], [2070, 150], [2070, -36]]);
  }
}
