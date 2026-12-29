// The one short line that says what has just happened or what to do next. Pure: state in, words out. '' = nothing needs saying.
import { GOLF } from '../core/catalog.js';
import { foodName, foodText } from './art.js';
import { num } from './dom.js';

const LAST = {
  water: ['In the water', 'play it again from here'], far: ['Too far', 'back to the tee'], lost: ['Lost it', 'play it again from here'], stuck: ['That one was never going to stop', 'play it from here'],
};
/** ctx: { touch, pad (a controller), hole, pulls (strokes seen since the page opened), pull (0..1), won (a snack just eaten by the poo) } -> { text, kind: '' | 'act' | 'bad' } */
export function hintFor(st, ctx) {
  const P = ctx.pad, go = P ? 'Pull with the left stick, A lets go' : 'Drag back and let go', tap = ctx.touch ? 'Tap' : 'Click', held = st.held || [], fed = st.fed || [], line = (text, kind = '') => ({ text, kind });
  switch (st.phase) {
    case 'aim': {
      if (st.look) return line(P ? 'The whole hole. LB to go back' : ctx.touch ? 'The whole hole. Tap the eye to go back' : 'The whole hole. V or the eye to go back');
      if (fed.length) return line(`Full of ${fed.map((f) => foodName(f).toLowerCase()).join(' and ')}. ${go}`, 'act');
      const sad = LAST[st.last];
      if (sad) return line(`${sad[0]}: ${sad[1]}`, 'bad');
      if (ctx.won) return line(`${foodName(ctx.won)}! ${foodText(ctx.won)}`, 'act');
      if (num(st.strokes) === 0 && ctx.pulls === 0) return line(P ? go : 'Drag back from anywhere and let go', 'act');
      if (num(st.strokes) === 1 && num(ctx.hole) === 1) return line('He goes where it lands. Again!', 'act');
      if (st.canGiveUp) return line('Nobody will think less of you if you move on');
      if (held.length && ctx.pulls < 12) return line(P ? 'X, Y or RB eats a snack. The left stick pulls' : `${tap} a snack to eat it, or drag to shoot`);
      return line(ctx.pulls < 3 ? go : P && ctx.pulls < 6 && num(st.strokes) ? 'Right stick looks around, LB shows the whole hole' : '');
    }
    case 'pull': {
      const p = num(ctx.pull);
      if (p > 0.97) return line(P ? 'That is all he has got. Press A!' : 'That is all he has got. Let go!', 'act');
      return line(ctx.pulls < 3 ? (p < 0.12 ? 'Further back flies further' : P ? 'Follow the dots, then press A' : 'Follow the dots, then let go') : '');
    }
    case 'poof': return line(st.result && st.result.gimme ? 'Close enough: he just sits down' : '');
    default: return line('');
  }
}
export const giveUpScore = (par) => num(par, 3) + GOLF.giveUp + 1;
