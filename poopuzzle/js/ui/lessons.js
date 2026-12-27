// What to say to somebody who has never played, at the moment it matters. One short line for each well with a person at it, and what it
// is about (an arrow points there: overlay.js). First the hands: move, turn, drop, four of a colour, each until it has been done. Then, once
// ever (app.save.seen), the first tank, puddle, crust, brick, chain and close call.
import { BOARD, CELL } from '../core/catalog.js';
import { num } from './dom.js';

const HOLD = 6.5;
/** name: [words, what it points at, still true?] */
const NEWS = {
  tank: ['This is coming for you. Clear a four to cancel it', 'tank', (b) => b.tank > 0],
  wet: ['Drop bites in the puddle. A four in it <b>flushes</b> it', 'puddle', (b) => sum(b.wet) > 2],
  crust: ['Crust. Clear a four right next to it to crack it off', 'cell', (b) => has(b, CELL.crust)],
  cube: ['A brick. It takes two fours right next to it', 'cell', (b) => has(b, CELL.cube) || has(b, CELL.cubeCracked)],
  chain: ['A chain! Every step sends more than the last', '', () => true],
  danger: ['Nearly backed up! Clear something, quick', 'rim', (b) => num(b.danger) > 0.3],
};
const ORDER = ['danger', 'tank', 'wet', 'crust', 'cube', 'chain'];
const sum = (a) => { let n = 0; for (const v of a || []) n += v; return n; };
const has = (b, v) => !!b.cells && b.cells.indexOf(v) >= 0;
/** the highest cell of that kind: the one nearest to being reached */
function top(b, kinds) { for (let i = (b.cells || []).length - 1; i >= 0; i--) if (kinds.includes(b.cells[i])) return { col: i % num(b.cols, BOARD.cols), row: Math.floor(i / num(b.cols, BOARD.cols)) }; return null; }
function deepest(b) { let c = -1; (b.wet || []).forEach((v, i) => { if (v > 0 && (c < 0 || v > b.wet[c])) c = i; }); return c < 0 ? null : { col: c, row: num(b.h && b.h[c]) + num(b.wet[c]) / BOARD.unit / 2 }; }

export function createLessons(app, input, words) {
  let P = [];
  const seen = () => (app.save && app.save.seen) || {}, learnt = (k) => { if (!app.save) return; (app.save.seen ||= {})[k] = 1; if (app.saveNow) app.saveNow(); };
  return {
    /** people: the wells with somebody at them */
    begin(people) { P = people.map((p) => ({ p, basics: !seen().basics, cleared: false, bye: 0, now: '', t: 0, wait: new Set() })); },
    handle(events) {
      for (const e of events) for (const q of P) if (e && e.p === q.p) {
        const add = (k) => { if (!seen()[k]) q.wait.add(k); };
        if (e.type === 'digest') { if (!q.cleared) { q.cleared = true; if (q.basics) q.bye = 4.5; } if (e.step === 2) add('chain'); }
        else if (e.type === 'pour' && (!e.kind || e.kind === 'wet')) add('wet'); else if (e.type === 'skin') add('crust'); else if (e.type === 'land') { if (e.kind === 'crust' || e.kind === 'pellet' || e.kind === 'pellets') add('crust'); else if (/^cube/.test(e.kind || '')) add('cube'); }
        else if (e.type === 'dangeron') add('danger');
      }
      for (const e of events) if (e && e.type === 'send' && P.some((q) => q.p === e.to) && !seen().tank) for (const q of P) if (q.p === e.to) q.wait.add('tank');
    },
    /** -> { html, at: null | { kind, col, row } } for player p, or null */
    line(p, match, dt) {
      const q = P.find((x) => x.p === p), b = match.boards && match.boards[p], st = match.state || {}; if (!q || !b || st.phase !== 'play') { if (q && st.phase === 'roundover') { q.now = ''; } return null; }
      if (q.now && ((q.t -= dt) <= 0 || !NEWS[q.now][2](b))) q.now = '';
      if (!q.now) for (const k of ORDER) if (q.wait.has(k)) { q.wait.delete(k); if (seen()[k] || !NEWS[k][2](b)) continue; q.now = k; q.t = HOLD; learnt(k); break; }
      if (q.now) {
        const [html, kind] = NEWS[q.now], at = q.now === 'wet' ? deepest(b) : q.now === 'crust' ? top(b, [CELL.crust]) : q.now === 'cube' ? top(b, [CELL.cube, CELL.cubeCracked]) : {};
        return { html, at: kind && at ? { kind, ...at } : null };
      }
      if (!q.basics) return null; const did = input.did[p] || {};
      if (!q.cleared) return { html: !did.left && !did.right ? words.move(p) : !did.cw && !did.ccw ? words.turn(p) : !did.drop ? words.drop(p) : 'Get <b>four of a colour</b> touching', at: null };
      if (q.bye > 0) { q.bye -= dt; if (q.bye <= 0) { q.basics = false; learnt('basics'); } return { html: 'Gone! And that sent poop <b>next door</b>', at: null }; }
      return null;
    },
  };
}
