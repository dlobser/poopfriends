// What a line was understood as, said back in the studio's own tidy words. Everything this writes, parse.js reads back as the same thing.
import { ANIMALS } from '../core/catalog.js';
import * as W from './words.js';

const the = (s) => 'the ' + s;
const PRONOUNS = { '@they': 'they', '@all': 'everybody', '@others': 'everybody else' }, OBJECTS = { '@other': 'them', '@it': 'it', '@each': 'each other', '@all': 'everybody', '@self': 'themselves' };
const ORD = ['', 'the', 'the second', 'the third', 'the fourth'];

const time = (d) => (d === 0.5 ? 'a beat' : d === 1 ? 'a second' : `${d} seconds`);

export function teller(show) {
  const friend = (id) => PRONOUNS[id] || show[id] || (ANIMALS[id] ? ANIMALS[id].name : id);
  const ref = (r) => (!r ? '' : r.us ? 'us' : r.poop ? 'the poop' : r.who ? OBJECTS[r.who] || friend(r.who) : r.prop ? `${r.n > 1 ? ORD[r.n] || 'the' : 'the'} ${W.propName(r.prop)}` : '');
  const spot = (t) => (!t ? '' : t.place ? the(t.place) : t.ref ? ref(t.ref) : t.side ? `the ${t.side < 0 ? 'left' : 'right'} of ${ref(t.of)}` : t.between ? `between ${ref(t.between[0])} and ${ref(t.between[1])}` : '');
  const many = (who) => who.length > 1 || /^@(they|others)$/.test(who[0]) && who[0] === '@they';
  /** "walks to the middle" -> "walk to the middle" when there are several of them. */
  const agree = (who, s) => { if (!many(who)) return s; const i = s.indexOf(' '), v = i < 0 ? s : s.slice(0, i); return (v === 'is' ? 'are' : W.lemma(v.replace(/:$/, '')) + (v.endsWith(':') ? ':' : '')) + (i < 0 ? '' : s.slice(i)); };
  const names = (who) => { const n = who.map(friend); return n.length < 2 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
  const gait = (g) => W.GAIT_WORDS[g][0];

  function does(n) {
    switch (n.op) {
      case 'enter': {
        const to = n.to ? (n.to.between ? ' ' + spot(n.to) : ' to ' + spot(n.to)) : '';
        if (n.poof) return `${n.here ? (n.to ? 'is' : 'is here') : 'appears'}${n.to ? (n.to.place || n.to.side ? ' on ' : n.to.between ? ' ' : ' next to ') + spot(n.to) : ''}`.replace('on the middle', 'in the middle');
        if (n.out) return n.gait === 'walk' ? `climbs out of ${ref(n.out)}` : `${gait(n.gait)} in from ${ref(n.out)}`;
        if (n.gait !== 'walk' && n.from) return `${gait(n.gait)} in from ${the(n.from)}${to}`; if (n.from.startsWith('top')) return `drops in from ${the(n.from)}${to}`; if (n.from === 'bottom') return `rises through the floor${to}`;
        return `${n.verb || n.gait === 'walk' ? 'enters' : gait(n.gait) + ' in'}${n.from ? ' from ' + the(n.from) : ''}${to}`;
      }
      case 'exit': if (n.poof) return 'vanishes'; if (n.to === 'top' && n.gait === 'walk') return 'flies away'; if (n.to === 'bottom' && n.gait === 'walk') return 'sinks through the floor'; return n.gait !== 'walk' || !n.plain ? `${gait(n.gait)} off${n.to ? ' to ' + the(n.to) : ''}` : n.to ? `exits ${n.to}` : 'leaves';
      case 'go': { const t = n.to, g = gait(n.gait); if (t.around) return g + ' around'; if (t.across) return g + ' across'; if (t.away) return `${g} away from ${ref(t.away)}`; if (t.past) return `${g} past ${ref(t.past)}`; if (t.step) return g + (t.step > 0 ? ' forwards' : ' backwards'); return `${g}${t.between ? '' : ' to'} ${spot(t)}`; }
      case 'turn': { const f = n.face; return typeof f === 'string' ? `turns ${{ front: 'to face us', back: 'away' }[f] || f}` : f.away ? `turns away from ${ref(f.away)}` : `turns toward ${ref(f)}`; }
      case 'look': return typeof n.at === 'string' ? `looks ${n.at === 'us' ? 'at us' : n.at}` : `looks at ${ref(n.at)}`;
      case 'act': { const w = W.ACT_WORDS[n.act][0], t = n.target; if (!t) return w; return `${w} ${{ love: 'with', sniff: '', point: 'at' }[n.act] ?? 'at'} ${ref(t)}`.replace('  ', ' '); }
      case 'poop': { const k = W.POOP_NOUNS[n.poop][0], base = n.poop === 'poop' ? 'poops' : n.poop === 'squirt' ? 'does a squirt' : 'poops ' + k; return base + (n.on ? ' on ' + ref(n.on) : n.dir === 'down' ? ' on the floor' : n.dir ? ' to ' + the(n.dir) : ''); }
      case 'say': return `${W.SAY_WORDS[n.how][0]}${n.to ? ' to ' + ref(n.to) : ''}: ${n.text}`;
      case 'take': return n.prop.who ? 'picks it up' : 'picks up ' + ref(n.prop); case 'putdown': return 'puts down ' + ref(n.prop);
      case 'eat': return 'eats' + (n.prop ? ' ' + ref(n.prop) : ''); case 'give': return `gives ${ref(n.prop)} to ${ref(n.to)}`;
      case 'throw': return `throws ${ref(n.prop)}${n.at ? (n.at.ref ? ' at ' : n.at.between ? ' ' : ' to ') + spot(n.at) : ''}`;
      case 'sit': return n.on ? 'sits on ' + ref(n.on) : 'sits down';
      case 'touch': return `${W.TOUCH_WORDS[n.how][0]} ${ref(n.target)}${n.using ? ' with ' + ref(n.using) : ''}`;
      case 'slip': return 'slips on ' + (n.on ? ref(n.on) : 'the poop');
    }
    return '';
  }
  function one(n) {
    switch (n.op) {
      case 'set': return 'set: ' + n.set; case 'music': return 'music: ' + n.music; case 'name': return `${n.name} is the ${ANIMALS[n.id].words[0]}`;
      case 'card': return `${n.how}: ${n.text}`; case 'sound': return 'sound: ' + n.name;
      case 'wait': return 'wait ' + time(n.dur);
      case 'camera': { const m = { cut: n.near > 0 ? 'cuts close to' : n.near < 0 ? 'cuts a little to' : 'cuts to', push: 'pushes in', pull: 'pulls back', pan: 'pans to', follow: 'follows', shake: 'shakes', wide: 'goes wide' }[n.move], t = n.on ? (n.on.ref ? ref(n.on.ref) : spot(n.on)) : ''; return `camera ${m}${n.near && n.move === 'push' ? (n.near > 0 ? ' close' : ' a little') : ''}${t && !/^(wide|shake)$/.test(n.move) ? ({ push: ' on ', pull: ' from ' }[n.move] || ' ') + t : ''}`; }
      case 'prop': {
        const name = W.propName(n.ref.prop), at = n.at ? (n.at.place ? ` ${n.at.place === 'middle' ? 'in' : 'on'} ${the(n.at.place)}` : n.at.ref ? ' next to ' + ref(n.at.ref) : n.at.between ? ' ' + spot(n.at) : ` on ${spot(n.at)}`) : '';
        if (n.do === 'vanish') return `${ref({ ...n.ref, fresh: false })} disappears`; if (n.words && !n.do) return `the ${name} says: ${n.text}`;
        return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name} ${{ appear: 'appears', drop: 'drops in', here: 'is here' }[n.do || 'appear']}${at}`.replace(/is here (on|in|next|between) /, 'is $1 ') + (n.words ? ` that says: ${n.text}` : '');
      }
    }
    return `${names(n.who)} ${agree(n.who, does(n))}`;
  }
  /** A parsed line -> text. */
  return function tell(p) {
    if (!p.nodes.length) return ''; let s = '';
    p.nodes.forEach((n, i) => { const t = one(n), before = p.nodes[i - 1]; if (!i) { s = t; return; } const same = before.who && n.who && before.who.join() === n.who.join(); s += n.with && same && n.op === 'say' && n.how === 'say' && !n.to && before.op !== 'say' ? ': ' + n.text : n.with ? ` while ${t}` : same ? ` and ${agree(n.who, does(n))}` : ` then ${t}`; });
    const free = p.nodes.some((n) => n.op === 'say' || n.op === 'card' || n.words), extra = (p.speed < 0 ? ' slowly' : p.speed > 0 ? ' quickly' : '') + (p.dur && p.nodes[0].op !== 'wait' ? ` for ${time(p.dur)}` : '') + (p.times > 1 ? (p.times === 2 ? ' twice' : ` ${p.times} times`) : '');
    if (extra && !free) s += extra; else if (extra && p.nodes[0].op === 'say') s = s.replace(':', extra + ':');
    return (p.together ? 'meanwhile ' : '') + s;
  };
}
