// The coach: what a roll was, what the two buttons mean now and which he would press, and afterwards whether it was the choice or the luck. Words and numbers
// only: no time, no pictures. The numbers are the game's own (policy.js, rules.js, odds.js). CONTRACT.md 6 has every card and every special case.
//   advise(m) -> { pick: 'roll' | 'keep' | 'yes' | 'no' | 'either' | '', by, .. }      by: what decided it
//       'average'  more lumps on average          'finish'  a better chance to win the game, near its end, though the average says otherwise
//       'there'    the stack is enough to finish  'last'    the last round            'must'  keeping is not possible      'first'  only a roll
//   createCoach({ names, bots, training, seen }) -> { first(events, m), weave(events, m, how, advice), still(m), before(m) }
// weave() puts { type: 'say', card, secs | hold, marks } between the match's events; the stage plays them. card: { was, head, now, pick, kind }
import { FACES, SETS, TIMES, DARES } from '../core/catalog.js';
import { judge, bust, rolls, offerFor } from './rules.js';
import { best, after, work } from './policy.js';
import { LAST, TURN } from './odds.js';

export const WORDS_MOST = 45, CLOSE = 0.4, CLOSE_WIN = 0.015, CLEAR = 0.01;      // lumps; chances to win: nearer than this is a close call; the end of the game overrules the average only when it is this clear
const lump = (n) => `${n} lump${n === 1 ? '' : 's'}`, NUM = ['no', 'one', 'two', 'three', 'four', 'five'], cap = (s) => s[0].toUpperCase() + s.slice(1), dice = (n) => (n === 1 ? 'one die' : NUM[n] + ' dice'), some = (f, n) => (n === 1 ? 'the ' + FACES[f].name.toLowerCase() : `the ${NUM[n]} ${FACES[f].many}`), a = (f) => `a ${FACES[f].name.toLowerCase()}`;
/** a chance in plain words: the same everywhere in the game (the buttons say it too) */
const PLAIN = [[1 / 11, '1 in 11'], [1 / 6, '1 in 6'], [0.3, '3 in 10'], [0.4, '4 in 10'], [0.5, 'half the time'], [0.6, '6 in 10'], [2 / 3, '2 in 3'], [0.7, '7 in 10']];
export const inWords = (p) => { const [v, s] = PLAIN.reduce((x, y) => (Math.abs(y[0] - p) < Math.abs(x[0] - p) ? y : x)); return Math.abs(v - p) < 0.004 ? s : 'about ' + s; };
/** a chance to win the game */
export const winWords = (p) => (p < 0.05 ? 'hardly ever' : p > 0.95 ? 'nearly always' : `about ${Math.round(p * 10) || 1} in 10`);
const versus = ([x, y], A, B, pick) => { const a = winWords(x), b = winWords(y); return pick === 'either' ? `${A} and ${B} win about as often` : a === b ? `${x > y ? A : B} wins a little more often` : `${A} wins ${a}, ${B} ${b.replace('about ', '')}`; }, hunch = (sure, s) => (sure ? cap(s) + '.' : `My hunch: ${s}.`);

/** what one more roll of n dice brings on average when it is no poople and the sure thing is taken every time */
const G = []; export const gain = (n) => (G[n] ??= rolls(n).reduce((x, [f, p]) => { const j = judge(f); if (!j.lumps) return x; const o = offerFor(f, j, 1000); return x + p * (o ? o.sure : j.lumps); }, 0) / (1 - bust(n)));

/* ---- the race. Two turns that never end up in the dice: the chance to win from (mine, theirs) with me to roll, when both play for the best average */
const raced = new Map(), lastTurn = (d) => (d < 0 ? 1 : LAST[Math.min(d, LAST.length - 1)]);
export function race(target) {
  let W = raced.get(target); if (W) return W; W = Array.from({ length: target }, () => new Float64Array(target)); const N = TURN.length;
  /** all that is certain without the turns that bring nothing: somebody banks at least one lump */
  const some = (me, they) => { let v = 0; for (let k = 1; k < N; k++) if (TURN[k]) v += TURN[k] * (me + k >= target ? 1 - lastTurn(me + k - they) : 1 - W[they][me + k]); return v; };
  for (let sum = 2 * target - 2; sum >= 0; sum--) for (let x = Math.max(0, sum - target + 1); x <= sum - x; x++) { const y = sum - x, z = TURN[0], A = some(x, y), B = some(y, x); W[x][y] = (A + z * (1 - B - z)) / (1 - z * z); W[y][x] = (B + z * (1 - A - z)) / (1 - z * z); }      // u = A + z (1 - v), v = B + z (1 - u)
  raced.set(target, W); return W;
}
/** the chance to win the game when `bank` lumps are home and the next one rolls. With more than one opponent they are taken one by one, which is only nearly true */
export function standing(m, bank) {
  const me = m.cur, T = m.target, W = race(T); if (m.last) { const top = Math.max(...m.bank); if (bank < top) return 0; let v = bank === top ? 0.5 : 1; for (const p of m.last.left) if (p !== me) v *= 1 - lastTurn(bank - m.bank[p]); return v; }
  return m.bank.reduce((v, b, p) => v * (p === me ? 1 : bank >= T ? 1 - lastTurn(bank - b) : 1 - W[b][bank]), 1);
}
const made = new Map(); function winning(m) {
  const key = [m.target, m.cur, m.bank, m.last ? m.last.left : ''].join('|'); let w = made.get(key); if (w) return w; const bank = m.bank[m.cur], top = Math.min(160, Math.max(m.target, ...m.bank) - bank + 45), goals = Array.from({ length: top + 60 }, (_, s) => standing(m, bank + s)), goal = (s) => goals[Math.min(s, goals.length - 1)];
  w = work(goal, { fall: m.last ? 0 : goal(0), top, tol: 1e-5 }); w.goal = goal; if (made.size > 12) made.clear(); made.set(key, w); return w;
}
/** Near enough to the end for the average not to be all there is: somebody could be there in a turn or two */
const late = (m) => m.target - Math.max(...m.bank) <= 24;

export function advise(m) {
  const s = m.stack, n = m.left(), bank = m.bank[m.cur], need = m.need(), others = m.last ? m.last.left.filter((p) => p !== m.cur).length : m.n - 1, r = { pick: 'roll', by: 'first', stack: s, dice: n, need, others, bust: bust(n), gain: gain(n), sure: !m.last ? m.n === 2 : !others };
  if (m.phase === 'over') return { ...r, pick: '', by: '' }; if (m.phase === 'start' || m.phase === 'rolloff') return { ...r, off: m.phase === 'rolloff' };
  const offer = m.phase === 'offer', o = m.offer, YES = offer ? 'yes' : 'roll', NO = offer ? 'no' : 'keep', left = offer ? after(n, judge(m.faces.filter((_, i) => m.free[i]))) : 0;
  const pickOf = (yes, no, close) => (Math.abs(yes - no) < close ? 'either' : yes > no ? YES : NO), B = best(), avg = offer ? [B.yes(s, o), B.no(s, o, left)] : [B.V[n][Math.min(160, s)], s], put = (by, v, close) => ({ ...r, by, o, avg, win: by === 'average' ? null : v, pick: pickOf(v[0], v[1], close) });
  if (!offer && m.maynot()) { const w = winning(m); return { ...r, by: 'must', pick: 'roll', avg, win: [w.V[n][Math.min(w.V[n].length - 1, s)], 0] }; }
  const wins = () => { const w = winning(m), top = w.V[n].length - 1; return offer ? [w.yes(s, o), w.no(s, o, left)] : [s > top ? 0 : w.V[n][s], w.goal(s)]; };
  if (m.last) return put('last', wins(), CLOSE_WIN); if (bank + (offer ? o.after : s) >= m.target) return put('there', wins(), CLOSE_WIN);
  const plain = put('average', avg, CLOSE); if (!late(m) && !(offer && bank + s + o.win >= m.target)) return plain;
  const w = wins(), other = pickOf(w[0], w[1], CLEAR); return other === 'either' || other === plain.pick ? plain : { ...plain, by: 'finish', win: w, pick: other };
}

/* ================================================================== the words */
export const count = (s) => s.split(/\s+/).filter(Boolean).length;
/** die by die: what these faces are worth and which do nothing */
export function explain(faces, j = judge(faces), brief = false) {
  if (faces.length === 5 && j.c.every((v) => v < 2)) return 'Five different ones: worth 6 as they lie.';
  const out = j.parts.map(([f, k, w]) => (f === j.set ? `${cap(NUM[k])} ${FACES[f].many}: a set, ${w}.` : k === 1 ? `${cap(a(f))}: ${w}.` : `${cap(NUM[k])} ${FACES[f].many}: ${FACES[f].one} each.`)), rest = j.c.map((k, f) => [f, k]).filter(([f, k]) => k && !j.parts.some((p) => p[0] === f)), n = rest.reduce((x, [, k]) => x + k, 0);
  if (n && brief !== 'bare') out.push(rest.length < (brief ? 2 : 3) ? `Nothing for ${rest.map(([f, k]) => some(f, k)).join(' and ')}.` : `Nothing for the other ${NUM[n]}.`); return out.join(' ');
}
const nothing = (o) => (!o ? 'No poo, no corn, no three of a kind: a poople.' : { squeeze: `No third ${FACES[o.face].name.toLowerCase()}: a poople.`, push: `No fourth ${FACES[o.face].name.toLowerCase()}: a poople.`, swat: 'A fly came back: a poople.', buffet: `No ${FACES[o.face].name.toLowerCase()} came: a poople.` }[o.kind]);
const bare = (k) => DARES[k].yes.replace('!', ''), risky = (A) => `you risked ${A.stack} to win about ${Math.round(A.gain)}`;
/** the choice and the luck, kept apart. A: the advice from before; how: what was pressed; ok: did it come off */
export function verdict(A, how, ok) {
  const fits = A.pick === how, close = A.pick === 'either';
  if (how === 'keep') return close ? 'Fair enough, that was a close one.' : fits ? 'Good keep.' : 'Safe! One more roll was the better bet, though.'; if (how === 'no') return close ? 'Fair enough, that was a close one.' : fits ? 'Good call.' : 'Safe! The gamble was the better bet, though.';
  if (A.by === 'first') return ok ? '' : 'Just bad luck: it happens 1 time in 11.'; if (A.by === 'must') return ok ? 'It worked.' : 'Unlucky. You had to roll.';
  const what = how === 'yes' ? (A.o.p < 0.5 ? 'that was a long shot.' : 'the sure thing was the better bet.') : A.by === 'average' ? risky(A) + '.' : 'keeping was the better bet.';
  if (ok) return close ? 'A close call, and it paid.' : fits ? 'Right call, and it paid.' : `It came off, but ${what}`; return close ? 'Unlucky. It was a close call.' : fits ? 'Unlucky. It was still the right call.' : cap(what);
}
const odds = (A) => `Poople chance with ${dice(A.dice)}: ${inWords(A.bust)}.`;
/** what the two buttons mean now: { head, now } */
export function counsel(A, m, names = []) {
  const s = m.stack, them = m.n === 2 ? names[1 - m.cur] || 'the other one' : 'somebody', D = A.o ? DARES[A.o.kind] : null, HEAD = { roll: 'Roll.', keep: 'Keep.', yes: D && `${bare(A.o.kind)}!`, no: D && (A.o.kind === 'swat' ? 'Let them eat.' : `Take ${A.o.sure}.`), either: 'Close call.' }, head = HEAD[A.pick], top = Math.max(...m.bank);
  if (A.by === 'first') {
    if (A.off) return { head: 'Roll-off!', now: 'One roll of five dice, most lumps wins. Nothing to decide: just roll.' };
    if (m.last) return { head: 'Your last turn.', now: `${lump(A.need)} draw level, ${A.need + 1} win. Roll until you have them: less is no use.` };
    return { head: 'Roll.', now: `Nothing to lose yet, and five dice poople only 1 in 11.${m.floor ? ` If you score, you also scoop the ${lump(m.floor)} on the floor.` : ''}` };
  }
  if (D) {
    const o = A.o, name = bare(o.kind), base = `${m.last && o.after < A.need ? `You need ${A.need}, have ${o.after}` : `You have ${o.after} for sure`}. ${name}: ${inWords(o.p)} for ${s + o.win}${o.wins ? ' or more' : ''}, else nothing.`; if (A.win) return { head, now: `${base} ${hunch(A.sure, versus(A.win, name, 'the sure thing', A.pick).replace(/ wins? /, (w) => w + 'the game '))}` };
    const [x, y] = A.avg.map(Math.round); return { head, now: `${base} ${A.pick === 'either' ? 'On average both come to much the same.' : A.pick === 'yes' ? (x - y >= 2 ? 'Little to lose for that prize: worth the shot.' : 'Just about worth the shot.') : (y - x >= 2 ? 'Too much to lose for that chance.' : 'Not quite worth the risk.')}` };
  }
  const g = Math.round(A.gain), risk = `${s} to win about ${g}`;
  if (A.by === 'must') return { head, now: `You need ${A.need - s} more to draw level: you have to roll. ${odds(A)}` };
  if (A.by === 'last') {
    const vs = hunch(A.sure, versus(A.win, 'rolling', 'keeping', A.pick)); if (s === A.need) return { head, now: `That draws level with ${top}. Keep it for a roll-off, or roll for more. ${vs}` };
    return { head, now: !A.others ? `That beats ${top}, and nobody comes after you. Keep it and you win!` : A.pick === 'keep' ? `You are in front, with ${A.others === 1 ? 'one more turn' : A.others + ' more turns'} to come. ${hunch(false, `you win ${winWords(A.win[1])}`)}` : `You are in front, but not by much. ${vs}` };
  }
  if (A.by === 'there') { const B = m.bank[m.cur] + s, L = m.n === 2 ? `${them} gets one last turn` : 'the others get one last turn'; return { head, now: A.pick === 'keep' ? `That makes ${B}: you are there! ${cap(L)}. ${hunch(A.sure, `you win ${winWords(A.win[1])}`)}` : `You could stop at ${B}, but ${L}. ${hunch(A.sure, versus(A.win, 'rolling', 'keeping', A.pick))}` }; }
  if (A.by === 'finish') { const near = m.target - Math.max(...m.bank.filter((_, p) => p !== m.cur)) <= 24; const often = Math.abs(A.avg[0] - A.avg[1]) < CLOSE ? 'Usually this is a close call' : `Usually I would ${A.pick === 'roll' ? `keep ${s}` : 'roll'}`; return { head, now: A.pick === 'roll' ? `${often}, but ${near ? them + ' is nearly there' : 'the end is close'}. ${hunch(A.sure, 'you need more, so risk it')} ${odds(A)}` : `${often}, but the end is close. ${hunch(A.sure, `${lump(s)} safe at home ${s === 1 ? 'is' : 'are'} worth more now`)} ${odds(A)}` }; }
  if (!s) return { head, now: `The stack is empty, so there is nothing to lose. ${odds(A)}` };
  if (A.pick === 'either') return { head, now: `Either is fine: you risk ${risk}. ${odds(A)}` }; if (A.pick === 'keep') return { head, now: `${odds(A)} You would risk ${risk}.` };
  return { head, now: `${odds(A)} ${s <= g + 1 ? `Only ${s} to lose, about ${g} to win${A.dice === 1 ? ', and all five dice back' : ''}.` : A.dice === 1 ? `A hit brings all five dice back: worth risking ${s}.` : `You risk ${risk}: worth it.`}` };
}

/** the ideas, each told the first time it happens: [title, text] */
export const IDEAS = {
  set: ([f, k]) => ['A set!', `Three or more the same in one roll are a set, worth more than the dice alone. ${cap(NUM[k])} ${FACES[f].many} make ${SETS[f] * TIMES[k]}${FACES[f].one ? `, not ${FACES[f].one * k}` : `; ${a(f)} by itself is nothing`}. They must come together, in the same roll.`],
  clean: () => ['Clean tray!', 'All five dice have scored, so all five come back, and the stack stays. With five dice a poople is rare: a good moment to roll on.'],
  poople: (left) => ['That is a poople.', `A roll where nothing scores knocks the whole stack over and ends the turn. Lumps kept in earlier turns are safe.${left ? ` Half of a fallen stack stays on the floor: ${left} now. The next good first roll scoops them up.` : ''}`],
  left: (left) => ['Leftovers', `Half of a fallen stack stays on the floor: ${lump(left)} now. The next player whose first roll scores scoops up all of it.`],
  scoop: (n) => ['Scooped!', `Your first roll scored, so the ${lump(n)} from the floor ${n === 1 ? 'is' : 'are'} on your stack. Not yours yet: a poople would drop ${n === 1 ? 'it' : 'them'} again.`],
  last: ([who, bank, you]) => ['The last round', you ? `You have ${bank}, so everybody else gets one more turn to beat it. After that, most lumps wins.` : `${who} has ${bank}, so everybody else gets one more turn. Less than ${bank} is no use now: you cannot keep until you draw level.`],
  tie: () => ['A tie!', 'So there is a roll-off: one roll of all five dice each, no gambles. Most lumps wins, and another tie means another roll.'],
  squeeze: (o) => ['Squeeze', `A gamble! Two ${FACES[o.face].many} are nothing by themselves. Roll all your other dice once: a third ${FACES[o.face].name.toLowerCase()} wins ${o.win} and gives you five new dice. If none comes, it is a poople.`],
  push: (o) => ['The Big Push', `A gamble! You have a set of three. Roll the other two dice once: a fourth ${FACES[o.face].name.toLowerCase()} is worth ${o.win}, a fifth ${o.wins[1]}, and five new dice. If neither comes, it is a poople.`],
  swat: (o) => ['Flies!', `A gamble! ${cap(NUM[o.roll])} flies eat ${lump(o.eat)} off your stack. Let them, or roll the flies once: if no fly comes back they eat nothing and you get five new dice. One fly: a poople.`],
  buffet: (o) => ['The Buffet', `A gamble! Five different dice are worth ${o.sure}. Or roll all five once for the missing ${FACES[o.face].name.toLowerCase()}: if it shows, ${o.win} and five new dice. If not, it is a poople.`],
};

export function createCoach({ names = [], bots = [], training = false, seen = {}, target = 0, me = 'the coach' }) {
  let told = training ? {} : seen, hello = training; const mine = (p) => !bots[p], some = bots.some((b) => !b), say = (card, o = {}) => ({ type: 'say', card, ...o }), quiet = () => say(null);
  /** a card that waits: for a press in Training; elsewhere, and on a computer's turn outside Training, it goes by itself as well */
  const hold = (card, max) => say(card, { hold: true, max: training && some ? Infinity : max });
  const idea = (k, x, p, max = 7) => { if (told[k]) return []; told[k] = true; const [head, now] = IDEAS[k](x); return [hold({ kind: 'idea', idea: k, was: '', head, now, pick: '' }, mine(p) && some ? Infinity : max)]; };
  /** the card of whoever chooses now; was: the roll that led to it */
  function still(m, tries = '', A = advise(m)) {
    let was = Array.isArray(tries) ? tries[0] : tries;
    if (!mine(m.cur) || m.phase === 'over') return was ? { kind: 'bot', was, head: '', now: '', pick: '' } : null; let { head, now } = counsel(A, m, names);
    if (hello) { hello = false; head = `I am ${me}, your coach.`; now = `Roll the dice: the ones that score turn into lumps on your stack. Keep it before a roll with nothing knocks it over. First to ${target} wins.`; } if (Array.isArray(tries)) was = tries.find((t) => count(`${t} ${head} ${now}`) <= WORDS_MOST) ?? tries[tries.length - 1]; return { kind: m.phase === 'offer' ? 'offer' : A.by === 'first' ? 'start' : 'choose', was, head, now, pick: A.pick, by: A.by };
  }
  /** one line about a computer's turn. A: what the coach would have done */
  function gossip(who, how, A, e, m) {
    const s = A.stack, f = e.find((q) => q.type === 'poople'), fits = A.pick === how, close = A.pick === 'either'; if (A.by === 'first') return A.off ? '' : f ? `${who} poopled on the first roll. Bad luck: 1 time in 11.` : `${who} rolls and has ${m.phase === 'offer' ? 'a gamble to think about' : m.stack + ' on the stack'}.`;
    if (how === 'keep') return `${who} kept ${s}. ${close ? 'Fair enough: a close call.' : !fits ? 'A bit timid: one more roll was a good bet.' : A.by === 'average' ? `Sensible: the next roll was a poople ${inWords(A.bust)}.` : 'Sensible.'}`; if (how === 'no') return `${who} took the sure thing. ${close ? 'Fair enough: a close call.' : fits ? 'Sensible.' : 'A bit timid: the gamble was worth it.'}`;
    const why = A.by === 'must' ? 'No choice: it needs more.' : close ? 'A close call.' : fits ? (how === 'yes' ? 'The right gamble to take.' : 'Sensible: the odds were good.') : how === 'yes' ? 'Greedy: the sure thing was better.' : 'Greedy: I would have kept.'; return how === 'yes' ? `${who} tried ${DARES[A.o.kind].name.replace('!', '')}${f ? ' and poopled' : ''}. ${why}` : `${who} ${f ? 'risked' : 'rolled on with'} ${s}${f ? ' and poopled' : ' on the stack'}. ${why}`;
  }
  const api = {
    before: advise, still, first(e, m) { return [...e, say(still(m))]; },
    /** e: what the match said to `how`, which A was the advice for. m: the match as it is now */
    weave(e, m, how, A) {
      const p = e[0].p, out = [], R = e.find((q) => q.type === 'roll'), f = e.find((q) => q.type === 'poople'), S = e.find((q) => q.type === 'scoop'), sureOf = e.find((q) => q.type === 'aside'), ate = e.find((q) => q.type === 'eat'), won = e.find((q) => q.type === 'won'), turned = e.find((q) => q.type === 'turn'); let was = '', stopped = null, tries = null;
      if (!mine(p)) {
        was = m.phase === 'rolloff' && how !== 'roll' ? '' : gossip(names[p], how, A, e, m); if (A.off) was = ''; const card = was ? { kind: 'bot', was, head: '', now: '', pick: '' } : null, early = A.by !== 'first' && how !== 'yes' && !f; if (early) out.push(say(card)); else out.push(quiet());
        for (const q of e) { if (q.type === 'turn') out.push(quiet()); out.push(q); if (q.type === 'roll' && !early) out.push(say(card)); if (q.type === 'poople') { const k = !told.poople ? 'poople' : 'left', l = q.left; if (l) { if (k === 'poople') told.left = true; } if (k === 'poople' || l) out.push(...idea(k, l, p)); } if (q.type === 'last') out.push(...idea('last', [names[p], m.bank[p], false], p)); if (q.type === 'tie') out.push(...idea('tie', 0, p)); }
        if (turned) { if (mine(m.cur)) out.push(say(still(m, was))); } return out;
      }
      if (A.off) { const j = judge(R.faces); was = `${explain(R.faces, j)} ${j.lumps ? `That is ${j.lumps}.` : 'Nothing at all!'}`; for (const q of e) { out.push(q); if (q.type === 'roll') out.push(say({ kind: 'roll', was, head: '', now: '', pick: '' }, { secs: training ? 2.2 : 1.3, marks: q.idx.filter((_, i) => j.used[i]) })); if (q.type === 'rolled' && turned) out.push(quiet()); } if (turned) out.push(say(still(m))); return out; }
      if (how === 'keep' || how === 'no') was = verdict(A, how, true); else was = verdict(A, how, !f);
      if (how === 'keep') { was += ` ${lump(A.stack)} ${A.stack === 1 ? 'is' : 'are'} yours for good, and that makes ${m.bank[p]}.`; stopped = { kind: 'after', was, head: '', now: '', pick: '' }; }
      else if (f) { was = `${nothing(f.o)} ${f.lost ? `${lump(f.lost)} ${f.lost === 1 ? 'falls' : 'fall'}${f.left ? `, ${f.left} of them ${f.left === 1 ? 'stays' : 'stay'} on the floor` : ''}.` : 'The stack was empty, so only the turn is gone.'} ${was}`; stopped = { kind: 'poople', was, head: '', now: '', pick: '' }; }
      else if (won) { const w = `+${won.lumps}, all five dice are back, and that makes ${m.stack}.`; tries = [was += ' ' + w, w]; } else if (how === 'no') was += `${ate ? ` The flies ate ${ate.n}.` : ''} That makes ${m.stack}.`;
      else { const j = judge(R.faces), o = m.phase === 'offer', end = S ? ` ${o ? `And ${S.n} scooped.` : `With ${S.n} scooped, that makes ${m.stack}.`}` : o ? '' : ` That makes ${m.stack}.`, v = was ? was + ' ' : ''; was = v + explain(R.faces, j) + end; tries = [was, v + explain(R.faces, j, true) + end, explain(R.faces, j) + end, explain(R.faces, j, true) + end, explain(R.faces, j, 'bare') + end]; }
      const now = { kind: 'roll', was, head: '', now: '', pick: '' }; out.push(stopped && !f ? say(stopped) : quiet());
      for (const q of e) {
        if (q.type === 'turn' || q.type === 'win') out.push(quiet());
        if (q.type === 'last') { out.push(quiet(), q, ...idea('last', [names[p], m.bank[p], true], p)); continue; } if (q.type === 'tie') { out.push(quiet(), q, ...idea('tie', 0, p)); continue; }
        out.push(q); if (q.type === 'roll') { if (f) out.push(say(stopped)); else if (!won) { const j = judge(q.faces); out.push(say(now, { secs: (training ? 1.8 : 1.3) + (A.by === 'first' ? 0 : 0.6), marks: q.idx.filter((_, i) => j.used[i]) })); if (j.set >= 0) out.push(...idea('set', [j.set, j.setN], p)); } else out.push(say(now)); }
        if (q.type === 'keep') out.push(hold(stopped, 2.6)); if (f && q === f) { const k = !told.poople ? 'poople' : 'left'; if (k === 'poople' && f.left) told.left = true; out.push(hold(stopped, 5), ...(k === 'poople' || f.left ? idea(k, f.left, p) : [])); }
        if (q.type === 'scoop') out.push(...idea('scoop', q.n, p)); if (q.type === 'offer') out.push(...idea(q.o.kind, q.o, p)); if (q.type === 'clean') out.push(...idea('clean', 0, p));
      }
      if (!turned) out.push(say(still(m, tries || was))); else if (mine(m.cur)) out.push(say(still(m))); return out;
    },
  };
  return api;
}
