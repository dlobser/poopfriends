// The main page: what is on it and how it is grouped (2026-12-28; regrouped 2026-12-31). Used by menu/arcade.js.
// The brief: "feel like a japanese arcade in the 80's ... think - pachinko parlor. gaudy color, arcade cabinet vibe";
// "categorize the games so similar things are in similar areas"; Scraggle Band leaves the page (it stays at /music/);
// the original is "fairly hidden".
// The owner, 2026-12-31: "make the different sections expandable as you move over them or tap on them and move items out of 'under
// construction' and put them in proper categories". So there is no Under Construction section any more: every game lives with its kind
// (which game goes where is the main session's choice), and the main page shows one section open at a time (menu/arcade.js).
export const CATS = [
  { id: 'adventure', name: 'Adventure', sub: 'Run, dig, eat and get out alive.', c: '#ff2d95' },
  { id: 'versus', name: 'Versus', sub: 'Friends against friends, on one screen.', c: '#ffd400' },
  { id: 'sport', name: 'Sports Day', sub: 'Races and ball games. First one there wins.', c: '#e27b3a' },
  { id: 'shots', name: 'Trick Shots', sub: 'Aim. Let go. Hope.', c: '#19e3d2' },
  { id: 'make', name: 'Make Stuff', sub: 'Paint, film, music and cards.', c: '#a070ff' },
];
// no keyboard: in the phone app, or a device whose only pointer is a finger (the same test as Poofighter's title)
export const NO_KEYS = !!window.IN_APP || matchMedia('(hover: none) and (pointer: coarse)').matches;
const duo = NO_KEYS ? '1P' : '1-2P';      // two players share a keyboard
export const GAMES = [
  { id: 'flushed', cat: 'adventure', name: 'Flushed', say: 'Eat your way up and out.', href: '/flushed/', p: '1P' },
  { id: 'skid', cat: 'adventure', name: 'Skid Marks', say: 'Top-down auto-shooter. Walk, poop, survive.', href: '/poohorde/', p: '1-2P', tag: 'NEW' },
  { id: 'fighter', cat: 'versus', name: 'Poofighter', say: 'One kind of ammo.', href: '/poofighter/', p: '1-2P', need: NO_KEYS ? 'Needs a keyboard or gamepads' : '' },
  { id: 'puzzle', cat: 'versus', name: 'Backed Up', say: 'Clear your pipe. Clog theirs.', href: '/poopuzzle/', p: duo },
  { id: 'runs', cat: 'sport', name: 'The Runs', say: 'Race to the only free toilet.', href: '/poorace/', p: duo },
  { id: 'angry', cat: 'shots', name: 'Angry Poop 2', say: 'Knock it all into the bowl.', href: '/angrypoop2/', p: '1P', tag: 'NEW', shot: 'angry2' },      // the first one is at /angrypoop/, linked from this one's title screen
  { id: 'golf', cat: 'shots', name: 'Poo Golf', say: 'Endless. No clubs needed.', href: '/poogolf/', p: '1P' },
  { id: 'pooperboy', cat: 'shots', name: 'Pooperboy', say: 'Pedal down the block. Fling poop into front-yard toilets.', href: '/pooperboy/', p: '1-2P', tag: 'NEW' },
  { id: 'painter', cat: 'make', name: 'Poopainter', say: 'Make art. Open a window.', href: '/poopainter/', p: '1P' },
  { id: 'studio', cat: 'make', name: 'The Studio', say: 'Type a little film.', href: '/poostudio/', p: '1P', tag: 'NEW' },
  { id: 'toones', cat: 'make', name: 'PooToones', say: 'The band, but gassier.', href: '/pootoones/', p: '1P' },
  // the owner, 2026-12-31: "Let's make a poop friends greeting card creator"
  { id: 'cards', cat: 'make', name: 'Card Shop', say: 'Say it with poop. Print it or send it.', href: '/poocards/', p: '1P' },
  // the owner, 2026-12-31: "a cool poop friends version" of the karaoke player, "focused on dancing and pooping"
  { id: 'karaoke', cat: 'make', name: 'Pooraoke', say: 'Your songs. They dance, one sings, all poop.', href: '/pooraoke/', p: '1P', tag: 'NEW' },
];
GAMES.push(
  { id: 'drain', cat: 'sport', name: 'Round the Bend', say: 'Steer down the drain. First one out wins.', href: '/poodrain/', p: '1-2P' },
  { id: 'quest', cat: 'adventure', name: 'Poop Quest', say: 'Bake it. Eat it. Fire it.', href: '/pooquest/', p: '1P' },
  { id: 'chinko', cat: 'shots', name: 'Poochinko', say: 'Ten pinball tables, one long drop. Flip it to the throne.', href: '/sketches/pachinko/shaft/', p: '1P' },
  // the first three of the two-player games for the Steam set (the owner, 2026-12-29: "Build the first three")
  { id: 'wars', cat: 'versus', name: 'Stall Wars', say: 'Two stalls. Take turns. Flatten theirs.', href: '/poowars/', p: '1-2P' },
  { id: 'hockey', cat: 'sport', name: 'Poop Hockey', say: 'Air hockey. The puck leaves streaks.', href: '/poohockey/', p: '1-2P' },
  { id: 'who', cat: 'versus', name: 'Who Dealt It?', say: 'Hide in the crowd. Deal it. Accuse.', href: '/poowho/', p: '1-2P' },
  // the owner's own (2026-12-29): down a throat and out the other end, circling the rim, only dodging
  { id: 'tube', cat: 'sport', name: 'Down the Hatch', say: 'Throat to butt. Circle the rim. Dodge.', href: '/pootube/', p: '1-2P' },
  // the second fighter (the owner, 2026-12-29: standing on the ground, combinations and blocks, "the loser is the one covered in more poop")
  { id: 'belt', cat: 'versus', name: 'Brown Belt', say: 'Stand and fight. The more covered one loses.', href: '/poobelt/', p: '1-2P' },
  // the owner's own (2026-12-30): a pigeon with an assignment, "poop on the redhead"; the flier is a Poop Friend, Splat ("not an actual bird")
  { id: 'pigeon', cat: 'adventure', name: 'Look Out Below', say: 'Up in the air. Find them. Dive. Drop.', href: '/poopigeon/', p: '1P' },
  // the owner's own (2026-12-30): "a game like snake where you leave a trail of poo and have to avoid it - with some complications"
  { id: 'snake', cat: 'adventure', name: "Don't Step In It", say: 'You cannot stop going. Mind where you walk.', href: '/poosnake/', p: '1-2P' },
  // the owner's own (2026-12-30): "3 toilets with objects flying in from the top of the screen that shouldn't go into a toilet ... you (and your friend if multiplayer) are situated to the sides and must shoot poop out of your butt to knock the things off course"
  { id: 'patrol', cat: 'shots', name: 'Bowl Patrol', say: 'Three toilets. Things falling. Shoot them off course.', href: '/poopatrol/', p: '1-2P' },
  // the owner's own (2026-12-30): a dice game of nerve "for up to n players ... the players are stacking poo and the poo falls over when you crash out"; one controller passed round, or all of them
  { id: 'poople', cat: 'versus', name: 'Poople', say: 'Five dice. Stack it high. Stop before it falls.', href: '/poople/', p: '1-8P' },
  // the owner's own (2026-12-30): "you're driving a little go cart and there's a ball of poo and there's piles of poo on the course and as the poo ball rolls over the piles of poo it gets bigger and bigger and the bigger it gets the higher score gets when you shoot it into the opponents goal"
  { id: 'pooccer', cat: 'sport', name: 'Pooccer', say: 'Karts. A ball that grows. A bowl to put it in.', href: '/pooccer/', p: '1-4P' },
  // the owner's own (2026-12-31): "a dig dug knock off - mechanics can be similar to flushed but the whole world is basically edible ... we can call it - poop dig"; ours keeps the genre only
  { id: 'dig', cat: 'adventure', name: 'Poop Dig', say: 'Eat the cake. Run. Poop behind you.', href: '/poodig/', p: '1-2P' },
  // the owner's own (2026-12-31): a first-person poop fight in the school of the early-90s shooters; ours is an original game with its own levels
  { id: 'fps', cat: 'adventure', name: 'P(doom)', say: 'Six floors of friends. Cover them all and get out.', href: '/poofps/', p: '1P', tag: 'NEW' },
);
export const ORIGINAL = '/legacy/';
export const shot = (g) => `/menu/shots/${g.shot || g.id}.jpg`;
export const groups = () => CATS.map((c) => ({ ...c, games: GAMES.filter((g) => g.cat === c.id) }));

/** a small pill to flip between the four mockups (not part of any design) */
export function switcher(now) {
  const el = document.createElement('nav');
  el.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99;display:flex;gap:4px;align-items:center;padding:5px 8px;border-radius:999px;background:rgba(0,0,0,.78);font:700 12px system-ui,sans-serif;color:#bbb';
  el.innerHTML = '<span>mockup</span>' + ['a', 'b', 'c', 'd'].map((k) => `<a href="/sketches/menu/${k}.html" style="display:grid;place-items:center;width:24px;height:24px;border-radius:50%;text-decoration:none;color:${k === now ? '#000' : '#fff'};background:${k === now ? '#ffd400' : '#333'}">${k.toUpperCase()}</a>`).join('');
  document.body.appendChild(el);
}
