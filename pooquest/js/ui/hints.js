// A few words at the moment they matter, each once ever (app.save.seen), one at a time; and short news (say).
import { SUITS, SUIT_IDS, FIRST, HOME, INGREDIENTS, AREAS } from '../core/catalog.js';
import { num, coarse, padOn, padName } from './dom.js';

const tufts = (bag) => SUIT_IDS.filter((id) => num((bag || {})[SUITS[id].tuft]) > 0);
/** That a save can be copied (main.js says when: app.copyDue) */
const COPY = {
  lost: 'This browser does not keep your game. Settings can copy your save, so it is not lost.',
  week: 'Stay away for a week and this browser may forget your game. Settings can copy your save.',
  far: 'You have come a long way. If you like, Settings can copy your save, to keep it safe.',
};
/** [name, when(game, seen), words(game)], the most pressing first */
const HINTS = [
  ['starve', (g) => g.area === FIRST && g.player.gutN === 0 && !num((g.stats || {}).eaten), () => 'Starving. The farmhouse kitchen is up the path.'],
  ['kitchen', (g) => g.area === HOME, () => (padOn() ? `Eat. The d-pad chooses in the kitchen, ${padName('a')} presses. On an oven it hurries it.` : 'Eat. Tap an oven to hurry it.')],
  ['moon', (g) => g.area === 'moon' && !g.scene, () => 'The Moon. You weigh nothing much. The witch by the pot knows what the dark needs.'],
  ['dark', (g) => { const d = (AREAS[g.area] || {}).dark; return !!d && g.player.x > d - 100 && !g.player.gut.glow; }, () => 'Too dark to see the holes. Eat fondue first: it comes out shining.'],
  ['glow', (g) => g.player.gut.glow > 0, () => `Glow poop! ${coarse() ? 'Tap it at the top left to pick it' : padOn() ? `${padName('rb')} picks it` : 'Q picks it'}. It lights up where it lands.`],
  ['gas', (g) => g.area === FIRST && !!g.crew.mechanic && !g.crew.driver && g.player.gut.gas > 0 && g.tank < 4, () => 'You have gas in you. The bus wants it.'],
  ['full', (g) => g.area !== HOME && g.player.gutN >= g.player.gutCap * 0.75, () => (coarse() ? 'Turn your back on them. Then the big button.' : padOn() ? `Turn your back on them. ${padName('a')}.` : 'Turn your back on them. Space.')],
  ['tuft', (g) => tufts(g.player.basket).length > 0, (g) => { const s = SUITS[tufts(g.player.basket)[0]]; return `${INGREDIENTS[s.tuft].name}! ${s.need} of those make a ${s.name.toLowerCase()}. Take it home.`; }],
  ['sew', (g) => g.area === HOME && SUIT_IDS.some((id) => !(g.player.suits || []).includes(id) && num(g.kitchen.stock[SUITS[id].tuft]) >= SUITS[id].need), () => 'You have enough to sew a suit. Look under Suits.'],
  ['empty', (g, seen) => seen.kitchen && g.area !== HOME && g.player.gutN === 0 && num((g.stats || {}).eaten) > 0, () => 'Empty, so you are slow. Go home and eat.'],
];

export function createHints(app) {
  let now = null, rest = 0; const news = [];
  return {
    clear() { now = null; news.length = 0; rest = 0; },
    /** something that has just happened. Never piles up. */
    say(text, secs = 2.2) { if (now && now.text === text) { now.left = secs; return; } if (now && !now.when) now = null; news.length = 0; news.push({ text, left: secs }); },
    /** -> what to show now, or '' */
    line(game, dt) {
      const seen = app.save ? (app.save.seen ||= {}) : {};
      if (now && ((now.left -= dt) <= 0 || (now.when && !now.when(game, seen)))) { now = null; rest = 0.4; } if (news.length) now = news.shift();          // (a hint goes as soon as it is no longer true)
      if (!now && (rest -= dt) <= 0) {
        const h = HINTS.find(([k, when]) => !seen[k] && when(game, seen));
        if (h) { seen[h[0]] = 1; if (app.saveNow) app.saveNow(); now = { text: h[2](game), left: 6, when: h[1] }; }
        else if ((game.area === FIRST || game.area === HOME) && app.copyDue && !(game.player.out > 0)) { const due = app.copyDue(); if (due) { app.copyTold(); now = { text: COPY[due], left: 9 }; } }          // once ever, at home, when there is nothing else to say
      }
      return now ? now.text : '';
    },
  };
}
