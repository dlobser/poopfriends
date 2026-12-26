// The one short line that says what to do next, at every moment of play. Pure: state in, words out.
import { ANIMALS, WARS } from '../core/catalog.js';
import { animalName, foodName } from './art.js';
import { num, pick, words } from './dom.js';

const WAIT_WALK = ['Here comes {n}, holding it in.', '{n} is waddling over. Give them a moment.', 'Make way for {n}. Really, make way.', '{n} had beans for lunch.'];
const WAIT_FLY = ['Nothing to do now but watch.', 'Fly, you horrible thing.', 'Somebody is going to have to clean that up.', 'Look innocent.'];
const WAIT_SETTLE = ['Waiting for things to stop wobbling...', 'Let the dust settle. It is not all dust.', 'Hold your nose a second...'];
const CPU_AIM = ['The computer is aiming. Try to look small.', 'The computer is doing sums about your face.', 'The computer is squinting at you.'];

/** ctx: { players, touch, first (the first level: teach), fired (shots seen in this game), pull (0..1) } -> { text, sub, kind: '' | 'act' | 'now' } */
export function hintFor(world, ctx) {
  const st = world.state || {}, turn = st.turn === 1 ? 1 : 0, ph = st.phase, id = st.shooter || (ctx.players && ctx.players[turn] && ctx.players[turn].animal), who = animalName(id), A = ANIMALS[id];
  const tap = ctx.touch ? 'Tap' : 'Click', shot = num(st.shot), wars = world.mode === 'wars';
  const cpu = !!(ctx.players && ctx.players[turn] && ctx.players[turn].cpu > 0);
  const held = (st.held && st.held[turn]) || [], fed = st.fed || [];
  const line = (text, kind = '', sub = '') => ({ text, kind, sub });
  switch (ph) {
    case 'intro': return line(`Have a look round. ${tap} to get on with it.`);
    case 'walk':
      if (wars) return line(cpu ? 'The computer is getting ready.' : 'Loading up...');
      return line(pick(WAIT_WALK, shot).replace('{n}', who));
    case 'cards': return cpu ? line('The computer is choosing an upgrade. It looks smug.') : line('Pick a card. You keep it for the whole match.', 'act');
    case 'aim': {
      if (cpu) return line(pick(CPU_AIM, shot));
      if (fed.length && held.length && fed.length < 2) return line(`${foodName(fed[fed.length - 1])} is in. Feed another, or pull`, 'act');
      if (fed.length) return line(`Loaded with ${fed.map(foodName).join(' and ')}. Pull back and let go`, 'act');
      if (held.length) return line(`Feed ${who} a supercharge, or pull`, 'act', ctx.first ? `${ctx.touch ? 'Tap' : 'Click'} one of the snacks on the left.` : '');
      if (wars) return num(st.walkLeft) > 1 ? line('Shuffle if you like, then drag the poo back and let go', 'act', Math.abs(num(st.wind)) > WARS.windMax * 0.3 ? `Mind the wind: it blows ${st.wind > 0 ? 'right' : 'left'}.` : '') : line('Drag the poo back and let go', 'act');
      if (ctx.first) return ctx.fired === 0 ? line('Drag the poo back and let go', 'act', num(st.toilets && st.toilets.total) === 1 ? 'Aim for the toilet. It is the only one here.' : 'Aim for a toilet. Any toilet.') : line('Drag the poo back and let go', 'act', A ? `Then ${tap.toLowerCase()} while it flies: ${A.trickName}!` : '');
      return line('Drag the poo back and let go', 'act', ctx.fired === 0 && world.level && world.level.hint ? words(world.level.hint) : '');
    }
    case 'pull': {
      if (cpu) return line('Here it comes...');
      const p = num(ctx.pull);
      if (p < 0.12) return line('Keep pulling. Further back flies further', 'act');
      if (p > 0.97) return line('As far as it stretches. Let go!', 'now');
      return line('Follow the dots, then let go!', 'act', ctx.first ? 'Changed your mind? Put it back where it was.' : '');
    }
    case 'flight': {
      const t = st.trick || {};
      if (!cpu && t.ready && A) {
        if (A.trick === 'flap') return line(`${tap} where ${who} should fly!`, 'now', num(t.left, 1) > 1 ? 'Works twice' : '');
        return line(`${tap} for ${A.trickName}!`, 'now', num(t.left, 1) > 1 ? 'Works twice' : '');
      }
      return line(pick(WAIT_FLY, shot));
    }
    case 'settle': return st.canSkip && !cpu ? line(`${tap} to hurry things along`) : line(pick(WAIT_SETTLE, shot));
    case 'won': return line('Every toilet used. Spare shooters are worth points!');
    case 'lost': return line('Out of poo. It happens to everyone.');
    case 'over': return line('That is that. Somebody open a window.');
    default: return line('');
  }
}
