// The one short line that says what to do next. Pure: state in, words out.
import { ANIMALS, WARS } from '../core/catalog.js';

const FLY = ['Look innocent.', 'Fly, you horrible thing.', 'Somebody has to clean that up.', 'Nothing to do now but watch.'];
const CPU = ['The computer is aiming. Look small.', 'The computer is doing sums about your face.', 'The computer is squinting at you.'];
/** ctx: { how: 'mouse' | 'touch' | 'pad', cpu (it is the computer's go), shots (a person's, ever), foe (what the other one is called) } -> [text, louder] */
export function hintFor(world, ctx) {
  const st = world.state, p = world.pull ? world.pull.power : 0, tap = { mouse: 'Click', touch: 'Tap', pad: 'Press A' }[ctx.how], pad = ctx.how === 'pad', A = ANIMALS[st.shooter], held = st.held[st.turn] || [];
  if (st.between > 0) return ['', false];
  switch (st.phase) {
    case 'intro': return [`${tap} to get on with it.`, false];
    case 'aim': {
      if (ctx.cpu) return [CPU[st.shot % CPU.length], false];
      if (st.look) return [pad ? 'The whole place. LB or the stick goes back.' : 'The whole place. Drag to pull, or the eye again to go back.', false];
      if (held.length && !st.fed.length && ctx.shots > 1) return [pad ? 'X eats the snack: this shot gets better.' : `${tap} the snack to eat it: this shot gets better.`, true];
      if (ctx.shots < 3 || st.shot < 3) return [pad ? 'Pull with the left stick. A lets go.' : 'Drag back from anywhere, then let go.', true];
      if (ctx.shots < 6) return [`Your own stall lets your poo out. Wreck ${ctx.foe}'s stall, then ${ctx.foe}.`, true];
      if (Math.abs(st.wind) > WARS.windMax * 0.35) return [`Mind the wind: it blows ${st.wind > 0 ? 'right' : 'left'}.`, false];
      return ctx.shots < 12 ? [pad ? 'The D-pad takes your last shot again.' : 'The faint cross is where you pulled to last time.', false] : ['', false];
    }
    case 'pull': return ctx.cpu ? ['Here it comes...', false] : p < 0.12 ? ['Keep pulling. Further back flies further.', true] : p > 0.97 ? [pad ? 'As far as it goes. Press A!' : 'As far as it goes. Let go!', true] : ctx.shots < 5 ? [pad ? 'Follow the dots, then press A.' : 'Follow the dots, then let go.', true] : ['', false];
    case 'flight': return !ctx.cpu && st.trick.ready && A ? [A.trick === 'flap' ? (pad ? 'Stick and A: flap that way!' : `${tap} where it should fly!`) : `${tap}: ${A.trickName}!`, true] : [FLY[st.shot % FLY.length], false];
    default: return ['', false];
  }
}
