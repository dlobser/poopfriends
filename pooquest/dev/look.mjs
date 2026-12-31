// node dev/look.mjs [name ...] : pictures of rounds three and four into dev/shots/ (a headless Edge; the dev server on 8377 must run). Without names: all of them.
import { open } from './browser.mjs';
import { fileURLToPath } from 'node:url';
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url)), want = process.argv.slice(2), b = await open();
const CALM = `const D = (n, ...a) => app.act('debug.' + n, ...a), q = app.game.player, G = app.game, put = (x, y, dx = 0, dy = 1) => { Object.assign(q, { x, y, dirX: dx, dirY: dy }); }, near = (kind) => G.animals.find((a) => a.kind === kind), keep = (kind, n, x, y) => { const L = G.animals.filter((a) => a.kind === kind).slice(0, n); G.animals.length = 0; L.forEach((a, i) => { a.x = x + (i % 3) * 110 - 60; a.y = y + Math.floor(i / 3) * 80; a.herd = { x: a.x, y: a.y }; a.home = { x: a.x, y: a.y }; G.animals.push(a); }); };`;
const until = (what, n = 400) => `for (let i = 0; i < ${n} && !(${what}); i++) app.step(1);`;
const PICS = {
  woods: `D('goto','woods'); D('god',true); put(620, 560, 1, 0); app.step(100);`,
  'woods-deep': `D('goto','woods'); D('god',true); D('calm', true); put(1500, 1050, 1, 0); app.step(100);`,
  thicket: `D('goto','woods'); D('calm', true); put(1880, 520, 1, 0); app.step(100);`,
  hill: `D('goto','hill'); D('god',true); put(820, 1960, 1, 0); app.step(100);`,
  'hill-top': `D('goto','hill'); D('calm',true); put(1300, 560, 1, 0); app.step(100);`,
  rockfall: `D('goto','pasture'); D('calm',true); put(1880, 420, 1, 0); app.step(100);`,
  wombat: `D('goto','woods'); D('god',true); D('fill'); keep('wombat', 1, 700, 540); put(960, 600, 1, 0); ${until(`near('wombat').state === 'chase' && near('wombat').stateT > 0.25`)}`,
  squirrel: `D('goto','woods'); D('god',true); D('fill'); G.animals.splice(0, 99, G.animals.find((a) => a.kind === 'squirrel' && a.x === 830)); put(1010, 990, 0, 1); ${until(`near('squirrel').state === 'wind' && near('squirrel').stateT > 0.3`)}`,
  goat: `D('goto','hill'); D('god',true); D('fill'); keep('goat', 1, 1300, 1840); put(1500, 2050, 0, 1); ${until(`near('goat').state === 'act' && near('goat').stateT > 0.3`)} app.step(20);`,
  rabbits: `D('goto','hill'); D('god',true); D('fill'); keep('rabbit', 7, 1500, 1850); put(1650, 2120, 0, 1); ${until(`near('rabbit').state === 'chase' && near('rabbit').stateT > 0.35`)}`,
  dazed: `D('goto','woods'); D('god',true); D('calm', true); D('fill'); const L = ['wombat', 'squirrel'].map(near); G.animals.length = 0; L.forEach((a, i) => { a.x = 760 + i * 200; a.y = 520; G.animals.push(a); }); put(860, 640, 1, 0); D('daze'); app.step(60);`,
  gas: `D('goto','pasture'); D('god',true); keep('cow', 3, 1500, 1000); q.gut.gas = 1; app.act('select', 'gas'); put(1500, 1200, 0, 1); app.act('poop'); app.step(75);`,
  brick: `D('goto','woods'); D('calm',true); q.gut.brick = 1; app.act('select', 'brick'); put(1800, 510, -1, 0); app.act('poop'); ${until(`G.events.some((e) => e.type === 'smash')`)} app.step(7);`,
  outhouse: `D('goto','woods'); D('calm',true); D('fill'); D('outhouses'); delete G.outhouses.hill; put(420, 385, 0, 1); app.step(3); app.act('use'); app.step(3);`,
  'found-mechanic': `D('goto','woods'); D('calm',true); put(2560, 560, 0, -1); app.step(5); app.act('move', 0, 0); q.y = 470; app.step(40);`,
  home: `D('goto','kitchen'); for (const id of ['cook','navigator','mechanic','doctor']) D('rescue', id); D('give','food','chili',2); D('give','food','toastie',2); app.step(60);`,
  'wombat-suit': `D('goto','woods'); D('fill'); D('give','suit','wombat',1); q.suit = 'wombat'; put(760, 560, 1, 0); app.step(120);`,
  'rabbit-suit': `D('goto','hill'); D('calm',true); D('give','suit','rabbit',1); q.suit = 'rabbit'; put(1500, 2000, 1, 0); app.step(120);`,
  pause: `D('goto','woods'); app.step(5); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); app.step(5);`,
  menu: `dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote', key: '~' })); app.step(5);`,
  bus: `D('goto','yard'); D('calm',true); D('rescue','cook'); put(420, 1240, 0, 1); app.step(2); app.act('use'); app.step(2);`,
  // round four
  moon: `D('goto','moon'); D('god',true); put(1040, 830, 0, 1); app.step(100);`,
  witch: `D('goto','moon'); D('calm',true); const w = G.things.find((t) => t.kind === 'potwitch'); put(w.x - 60, w.y + 20, 1, 0); app.step(60);`,
  cauldron: `D('goto','moon'); D('calm',true); D('find','mooncheese',3); D('find','starfruit',4); const c = G.things.find((t) => t.kind === 'cauldron'); put(c.x, c.y + 90, 0, -1); app.step(3); app.act('use'); app.step(3); app.act('brew','fondue'); for (let i = 0; i < 100; i++) app.act('stir'); app.step(20);`,
  seamstress: `D('goto','moon'); D('calm',true); D('give','stock','tuft.cow',5); const c = G.things.find((t) => t.kind === 'seamstress'); put(c.x, c.y + 70, 0, -1); app.step(3); app.act('use'); app.step(3);`,
  dark: `D('goto','moon'); D('god',true); q.gut.glow = 4; app.act('select','glow'); put(2500, 1240, -1, 0); app.step(3); app.act('poop'); app.step(45); put(2500, 1240, 0, 1); app.act('poop'); app.step(60);`,
  'dark-none': `D('goto','moon'); D('god',true); put(2500, 1240, -1, 0); app.step(60);`,
  raptors: `D('goto','moon'); D('god',true); D('fill'); keep('raptor', 3, 1500, 1500); put(1600, 1750, 0, 1); ${until(`near('raptor').state === 'chase' && near('raptor').stateT > 0.35`)}`,
  bronto: `D('goto','moon'); D('calm',true); D('give','suit','dino',1); q.suit = 'dino'; const a = near('bronto'); put(a.x + 60, a.y + 180, 0, 1); app.step(40);`,
  driver: `D('goto','moon'); D('calm',true); q.gut.glow = 2; app.act('select','glow'); put(2790, 1140, -1, 0); app.step(3); app.act('poop'); app.step(50);`,
  'bus-tank': `D('goto','yard'); D('calm',true); for (const id of ['cook','navigator','mechanic','doctor']) D('rescue', id); D('tank', 2); q.gut.gas = 2; put(420, 1240, 0, 1); app.step(2); app.act('use'); app.step(2);`,
  'lift-off': `D('goto','yard'); D('calm',true); D('rescue','mechanic'); D('tank', 4); put(420, 1240, 0, 1); app.step(2); app.act('fly'); app.step(62);`,
  'drive-home': `D('goto','yard'); D('calm',true); for (const id of ['cook','navigator','mechanic','doctor','driver']) D('rescue', id); put(420, 1240, 0, 1); app.step(2); app.act('driveHome'); app.step(120);`,
  end: `D('goto','yard'); D('fill'); for (const id of ['cook','navigator','mechanic','doctor','driver']) D('rescue', id); D('ending'); app.step(6); if (app.game.scene) { app.act('use'); app.step(4); }`,
  beds: `D('goto','yard'); D('calm',true); D('up','garden',2); D('plant','bean'); D('ripen'); put(900, 700, 1, 0); app.step(60);`,
};
try {
  for (const [w, h, tag, only] of [[1280, 720, '', null], [412, 915, '-upright', ['woods', 'hill', 'outhouse', 'home', 'bus', 'moon', 'cauldron', 'dark', 'bus-tank', 'end']]]) {
    const todo = Object.keys(PICS).filter((n) => (!only || only.includes(n)) && (!want.length || want.includes(n))); if (!todo.length) continue; await b.size(w, h, w < h); const t0 = Date.now(); console.log('up', await b.go('&manual&start'), Date.now() - t0, 'ms');
    for (const n of todo) { await b.go('&manual&start'); await b.run(CALM + PICS[n]); await b.run('await new Promise((r) => setTimeout(r, 1500)); if (!app.ui.open) app.step(2);'); await b.shot(SHOTS + n + tag + '.jpg'); if (b.errors.length) console.log(n, b.errors.slice(0, 3)); }
  }
  console.log(await b.run(`const a = app.art.atlas.albedo; return 'atlas ' + a.width + ' x ' + a.height`));
} finally { await b.close(); }
