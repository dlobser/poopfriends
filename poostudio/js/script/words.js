// The studio's vocabulary: every word the script language knows and what it means. Only words here, no grammar (parse.js) and no timing (time.js).
// Phrases are written the way a person would type them ("falls asleep"); they are matched by their plain forms, so "fall asleep",
// "falling asleep" and "fell asleep" work too. In every list the FIRST phrase is the studio's own word: what completion offers and describe() says.
import { ACTS, POOPS, PROPS, PLACES, ANIMALS, THEMES, TUNES } from '../core/catalog.js';

/* ------------------------------------------------------------------ plain forms of verbs */
const BASES = ('walk go stroll move step wander march head come run sprint dash race rush charge bolt jog zoom scurry sneak creep tiptoe slink crawl hop bounce skip waddle wobble '
  + 'shuffle stagger stumble enter arrive show turn exit leave get disappear vanish drop fall fly parachute land crash rise pop emerge climb burst sink look stare glance gaze peek peer watch see face '
  + 'wave greet point laugh giggle chuckle crack snicker cackle cry weep sob wail bawl gasp cheer celebrate clap applaud wince cringe flinch grimace gag shrug nod agree disagree shake bow curtsy '
  + 'jump leap spin twirl tremble shiver quake panic sweat faint pass collapse die play lie recover stand wake sit sleep snore nap doze ponder think wonder scratch sniff smell strain try hold need push '
  + 'fart toot parp break let blow love swoon kiss anger fume growl stamp rage hide cover flex strike pose dance groove boogie bust twerk wiggle jiggle moonwalk worm do '
  + 'poop poo crap shit squirt spray splatter flood lay squeeze produce make pick grab take steal lift collect put eat gobble munch swallow devour drink nibble bite give hand offer throw toss chuck hurl lob fling '
  + 'bonk hit whack smack slap punch bop thump bash clobber hug cuddle embrace shove bump nudge kick boot tickle poke slip trip skid slide say tell ask reply answer announce explain add shout yell scream roar '
  + 'bellow holler exclaim whisper mutter mumble murmur dream sing hum rap read appear pan cut follow zoom pull shake start begin decide want keep continue have be will feel become seem stop call name '
  + 'facepalm glare stay stick bring place set float explode flush return trot gallop chase smile grin').split(' ');
const IRREGULAR = { went: 'go', gone: 'go', goes: 'go', came: 'come', ran: 'run', crept: 'creep', slunk: 'slink', got: 'get', fell: 'fall', flew: 'fly', rose: 'rise', sank: 'sink', saw: 'see', wept: 'weep',
  shook: 'shake', leapt: 'leap', spun: 'spin', died: 'die', dying: 'die', lying: 'lie', lies: 'lie', stood: 'stand', woke: 'wake', sat: 'sit', slept: 'sleep', thought: 'think', held: 'hold', broke: 'break', blew: 'blow', hid: 'hide',
  does: 'do', did: 'do', laid: 'lay', made: 'make', took: 'take', stole: 'steal', ate: 'eat', drank: 'drink', bit: 'bite', gave: 'give', threw: 'throw', flung: 'fling', slid: 'slide', said: 'say', told: 'tell', sang: 'sing',
  began: 'begin', kept: 'keep', has: 'have', had: 'have', is: 'be', are: 'be', was: 'be', were: 'be', am: 'be', being: 'be', felt: 'feel', became: 'become', brought: 'bring', stuck: 'stick', struck: 'strike',
  poos: 'poo', pooed: 'poo', pooing: 'poo', dances: 'dance', tiptoeing: 'tiptoe', shat: 'shit', cries: 'cry', cried: 'cry' };
const POSSESSIVE = { his: 'their', her: 'their', its: 'their', my: 'their', our: 'their', your: 'their' };
const LEM = new Map();
for (const b of BASES) {
  const put = (w) => { if (!LEM.has(w)) LEM.set(w, b); };
  LEM.set(b, b);
  if (/[^aeiou]y$/.test(b)) { put(b.slice(0, -1) + 'ies'); put(b.slice(0, -1) + 'ied'); put(b + 'ing'); put(b + 's'); continue; }
  put(b + (/(s|x|z|ch|sh|o)$/.test(b) ? 'es' : 's')); put(b + 's');
  if (b.endsWith('e')) { put(b.slice(0, -1) + 'ing'); put(b + 'd'); } else { put(b + 'ing'); put(b + 'ed'); if (/[aeiou][bdgklmnprt]$/.test(b)) { const d = b + b.slice(-1); put(d + 'ing'); put(d + 'ed'); } }
}
for (const k in IRREGULAR) LEM.set(k, IRREGULAR[k]);
/** A word's plain form: 'walks' -> 'walk', 'his' -> 'their', anything else is itself. */
export const lemma = (w) => LEM.get(w) || (Object.hasOwn(POSSESSIVE, w) ? POSSESSIVE[w] : w);
export const isVerb = (w) => LEM.has(w);

/* ------------------------------------------------------------------ verbs */
export const GAIT_WORDS = {
  walk:   ['walks', 'goes', 'strolls', 'moves', 'steps', 'wanders', 'marches', 'heads', 'comes', 'returns', 'trots'],
  run:    ['runs', 'sprints', 'dashes', 'races', 'rushes', 'charges', 'bolts', 'jogs', 'zooms', 'scurries', 'gallops'],
  sneak:  ['sneaks', 'creeps', 'tiptoes', 'slinks', 'crawls'],
  hop:    ['hops', 'bounces', 'skips'],
  waddle: ['waddles', 'wobbles', 'shuffles', 'staggers', 'stumbles'],
};
export const ENTER_WORDS = ['enters', 'arrives', 'shows up', 'turns up'];
export const EXIT_WORDS = ['exits', 'leaves', 'gets out'];
export const DROP_WORDS = ['drops in', 'falls in', 'drops down', 'flies in', 'parachutes in', 'crashes in', 'lands'];      // from the top
export const RISE_WORDS = ['rises', 'pops up', 'emerges', 'comes up', 'climbs out', 'pops out', 'climbs up', 'bursts'];                         // through the floor

export const ACT_WORDS = {
  wave:     ['waves', 'waves hello', 'waves goodbye', 'greets'],
  point:    ['points'],
  laugh:    ['laughs', 'giggles', 'chuckles', 'cackles', 'snickers', 'cracks up', 'bursts out laughing'],
  cry:      ['cries', 'weeps', 'sobs', 'wails', 'bawls', 'bursts into tears'],
  gasp:     ['gasps'],
  cheer:    ['cheers', 'celebrates', 'claps', 'applauds', 'jumps for joy', 'smiles', 'grins'],
  wince:    ['winces', 'cringes', 'flinches', 'grimaces', 'gags', 'holds their nose'],
  shrug:    ['shrugs'],
  nod:      ['nods', 'nods their head', 'agrees'],
  shake:    ['shakes their head', 'shakes head', 'disagrees'],
  bow:      ['bows', 'takes a bow', 'curtsies'],
  jump:     ['jumps', 'leaps', 'jumps up', 'jumps up and down'],
  spin:     ['spins', 'spins around', 'twirls', 'does a spin', 'does a twirl', 'turns in a circle'],
  tremble:  ['trembles', 'shivers', 'quakes', 'shakes', 'shakes with fear', 'panics', 'sweats'],
  faint:    ['faints', 'passes out', 'collapses', 'falls over', 'falls down', 'drops dead', 'dies', 'plays dead', 'lies down'],
  getup:    ['gets up', 'gets back up', 'recovers'],
  sit:      ['sits down', 'sits', 'takes a seat', 'has a seat'],
  stand:    ['stands up', 'stands'],
  sleep:    ['falls asleep', 'sleeps', 'goes to sleep', 'snores', 'naps', 'takes a nap', 'has a nap', 'dozes off', 'nods off'],
  wake:     ['wakes up', 'wakes'],
  think:    ['ponders', 'thinks hard', 'thinks', 'scratches their head', 'wonders'],
  sniff:    ['sniffs', 'smells', 'sniffs the air', 'smells the air', 'smells something'],
  strain:   ['strains', 'tries to poop', 'tries to poo', 'holds it in', 'holds it', 'needs to poop', 'needs to go', 'needs the toilet', 'needs a poop', 'needs a poo'],
  fart:     ['farts', 'toots', 'parps', 'breaks wind', 'passes gas', 'does a fart', 'does a little fart', 'lets one go', 'lets out a fart'],
  bigfart:  ['does a big fart', 'lets rip', 'lets one rip', 'does a huge fart', 'does a giant fart', 'does a massive fart', 'does an enormous fart', 'lets out a big fart', 'lets out a huge fart', 'explodes'],
  love:     ['falls in love', 'loves', 'swoons', 'blows a kiss', 'blows kisses', 'kisses'],
  angry:    ['gets angry', 'fumes', 'growls', 'glares', 'rages', 'gets mad', 'stamps their feet', 'stamps their foot', 'throws a tantrum'],
  hide:     ['hides', 'covers their eyes', 'covers their face', 'hides their face', 'facepalms'],
  flex:     ['flexes', 'flexes their muscles', 'shows off', 'strikes a pose', 'poses'],
  dance:    ['dances', 'grooves', 'boogies', 'does a dance', 'busts a move'],
  twerk:    ['twerks', 'shakes their bum', 'shakes their butt', 'shakes their booty'],
  wiggle:   ['wiggles', 'jiggles', 'wiggles their bum', 'wiggles their butt'],
  moonwalk: ['moonwalks', 'does the moonwalk', 'does a moonwalk'],
  worm:     ['does the worm', 'does a worm', 'worms'],
};
export const ACT_HINTS = { wave: 'hello', point: 'at somebody or something', laugh: 'ha ha', cry: 'real tears', gasp: 'shocked', cheer: 'hooray', wince: 'ugh', shrug: 'who knows', nod: 'yes', shake: 'no', bow: 'thank you, thank you', jump: 'boing', spin: 'once round',
  tremble: 'sweating', faint: 'and stays down', getup: 'after falling', sit: 'on the floor', stand: 'after sitting', sleep: 'until their next line', wake: 'after sleeping', think: 'chin in hand', sniff: 'what is that', strain: 'nothing comes', fart: 'a small one', bigfart: 'lifts them off the floor',
  love: 'hearts', angry: 'steam', hide: 'hands over eyes', flex: 'muscles', dance: 'until their next line', twerk: 'until their next line', wiggle: 'until their next line', moonwalk: 'until their next line', worm: 'until their next line' };
/** "is angry", "looks sad", "feels sick": how somebody is, as the act that shows it. */
export const FEELINGS = { angry: 'angry', mad: 'angry', furious: 'angry', cross: 'angry', grumpy: 'angry', sad: 'cry', upset: 'cry', heartbroken: 'cry', happy: 'cheer', excited: 'cheer', delighted: 'cheer', thrilled: 'cheer',
  scared: 'tremble', afraid: 'tremble', nervous: 'tremble', worried: 'tremble', terrified: 'tremble', cold: 'tremble', shocked: 'gasp', surprised: 'gasp', amazed: 'gasp', horrified: 'gasp', embarrassed: 'hide', ashamed: 'hide', shy: 'hide',
  confused: 'shrug', puzzled: 'think', disgusted: 'wince', sick: 'wince', proud: 'flex', smug: 'flex', tired: 'sleep', sleepy: 'sleep', asleep: 'sleep', bored: 'sleep', dead: 'faint', awake: 'wake', 'in love': 'love', constipated: 'strain', desperate: 'strain' };

export const SAY_WORDS = {
  say:     ['says', 'tells', 'asks', 'replies', 'answers', 'announces', 'explains', 'adds'],
  shout:   ['shouts', 'yells', 'screams', 'roars', 'bellows', 'hollers', 'exclaims', 'cries out'],
  whisper: ['whispers', 'mutters', 'mumbles', 'murmurs'],
  think:   ['thinks', 'wonders', 'dreams'],
  sing:    ['sings', 'hums', 'raps'],
};
export const WORDLESS = { shout: 'AAAAAAH!', whisper: 'psst...', sing: 'la la la!' };      // "Momo screams" with nothing after it
export const TOUCH_WORDS = {
  bonk:   ['bonks', 'hits', 'whacks', 'smacks', 'slaps', 'punches', 'bops', 'thumps', 'bashes', 'clobbers'],
  hug:    ['hugs', 'cuddles', 'embraces', 'squeezes'],
  shove:  ['shoves', 'pushes', 'bumps', 'nudges'],
  kick:   ['kicks', 'boots'],
  tickle: ['tickles', 'pokes'],
};
export const TAKE_WORDS = ['picks up', 'grabs', 'takes', 'gets', 'holds', 'lifts', 'lifts up', 'collects', 'steals', 'picks'];
export const PUTDOWN_WORDS = ['drops', 'puts down', 'lets go of'];
export const EAT_WORDS = ['eats', 'gobbles', 'munches', 'swallows', 'devours', 'nibbles', 'bites', 'drinks', 'gobbles up', 'eats up'];
export const GIVE_WORDS = ['gives', 'hands', 'passes', 'offers', 'brings'];
export const THROW_WORDS = ['throws', 'tosses', 'chucks', 'hurls', 'lobs', 'flings'];
export const SLIP_WORDS = ['slips', 'slips over', 'trips', 'trips over', 'skids', 'slides'];
export const LOOK_WORDS = ['looks', 'stares', 'glances', 'gazes', 'peeks', 'peers', 'watches', 'sees'];
export const TURN_WORDS = ['turns', 'faces'];
export const POOP_WORDS = ['poops', 'poos', 'craps', 'shits', 'takes a dump', 'drops a log', 'does a number two', 'does a poo', 'goes poop', 'goes poo'];
export const SQUIRT_WORDS = ['squirts', 'sprays', 'splatters'];
/** What can come out, after "poops", "does", "drops", "lays" ... */
export const POOP_NOUNS = {
  poop: ['a poop', 'poop', 'poo', 'poops', 'poos', 'turd', 'dump', 'log', 'crap', 'number two', 'plop'],
  squirt: ['a squirt', 'squirt', 'squirts', 'liquid', 'diarrhea', 'diarrhoea', 'jet', 'the runs', 'runs', 'spray'],
  pellets: ['pellets', 'pellet', 'balls', 'little balls', 'droppings', 'nuggets', 'marbles', 'peas'],
  cube: ['a cube', 'cube', 'cubes', 'brick', 'block', 'square', 'dice'],
  flood: ['a flood', 'flood', 'river', 'lake', 'tsunami', 'puddle', 'ocean', 'sea'],
  mountain: ['a mountain', 'mountain', 'pile', 'heap', 'tower', 'volcano', 'hill'],
};
export const BIG = new Set(['big', 'huge', 'giant', 'massive', 'enormous', 'gigantic', 'colossal', 'mega', 'monster', 'mighty']);
export const SMALL = new Set(['little', 'tiny', 'small', 'wee', 'neat', 'nice', 'smelly', 'stinky', 'wet', 'lovely', 'single', 'perfect', 'steaming', 'fresh', 'secret']);
export const POOP_HINTS = { poop: 'one neat pile', squirt: 'a jet of it', pellets: 'they bounce', cube: 'clack', flood: 'it covers the floor', mountain: 'taller than they are' };

/* ------------------------------------------------------------------ nouns */
export const PLACE_IDS = Object.keys(PLACES);
export const US = new Set(['us', 'camera', 'audience', 'viewer', 'viewers', 'you', 'lens']);
export const FRAME_WORDS = new Set(['scene', 'frame', 'room', 'picture', 'stage', 'screen', 'view', 'shot', 'bathroom', 'kitchen', 'garden', 'sewer', 'film', 'forest', 'woods', 'cave', 'caves', 'space', 'moon', 'theatre', 'theater', 'tokyo', 'city']);
export const FLOOR_WORDS = new Set(['floor', 'ground', 'carpet', 'tiles', 'grass']);
export const SET_WORDS = {
  bathroom: ['bathroom', 'restroom', 'washroom', 'toilets', 'loo'],
  kitchen: ['kitchen', 'restaurant', 'diner'],
  garden: ['garden', 'yard', 'park', 'outside', 'outdoors', 'field', 'farm'],
  sewer: ['sewer', 'sewers', 'drain', 'underground', 'pipes'],
  tokyo: ['tokyo', 'japan', 'city', 'street'],
  forest: ['forest', 'woods', 'wood', 'trees', 'jungle'],
  cave: ['cave', 'caves', 'crystal', 'crystals', 'cavern'],
  space: ['space', 'moon'],
  stage: ['stage', 'theatre', 'theater'],
};
export const SET_ADJECTIVES = new Set(['outer', 'crystal', 'dark', 'big', 'old', 'giant', 'magic', 'magical', 'deep', 'little']);
export const SET_HINTS = { bathroom: 'the usual', kitchen: 'where the beans are', garden: 'outside', sewer: 'down below', tokyo: 'a side street at night', forest: 'great big trees', cave: 'giant crystals', space: 'on a little moon', stage: 'a theatre, red curtains' };
/** A set as it goes into a sentence: "in the kitchen". */
export const SET_IN = { tokyo: 'in Tokyo', cave: 'in the crystal cave', space: 'in outer space', stage: 'at the theatre' };
export const inSet = (id) => SET_IN[id] || 'in the ' + id;
export const TUNE_WORDS = {
  happy: ['happy', 'cheerful', 'jolly', 'fun', 'silly'], sneaky: ['sneaky', 'spooky', 'creepy', 'scary', 'mysterious'], sad: ['sad', 'slow', 'gloomy', 'tragic'],
  chase: ['chase', 'fast', 'exciting', 'action', 'race'], grand: ['grand', 'epic', 'big', 'fanfare', 'dramatic', 'posh'], none: ['none', 'off', 'nothing', 'no', 'silence', 'stop', 'silent'],
};
for (const id in THEMES) if (!SET_WORDS[id]) SET_WORDS[id] = [id];           // a set or tune the catalog gains later works by its own id
for (const id in TUNES) if (!TUNE_WORDS[id]) TUNE_WORDS[id] = [id];
for (const id in ACTS) if (!ACT_WORDS[id]) ACT_WORDS[id] = [id + 's'];
for (const id in POOPS) if (!POOP_NOUNS[id]) POOP_NOUNS[id] = [POOPS[id].name || id, id];

export const DIRECTIVES = {
  title: ['title', 'title card', 'credits'], caption: ['caption', 'narrator', 'narrator says', 'text', 'subtitle', 'words'],
  set: ['set', 'scene', 'place', 'location', 'the set is', 'the scene is', 'set the scene', 'set the stage', 'setting'],
  music: ['music', 'tune', 'song', 'soundtrack'], sound: ['sound', 'sound effect', 'sfx', 'we hear', 'noise'],
};
export const CAMERA_WORDS = {        // after "camera"; the first is the catalog's own
  cut:    ['cuts to', 'cuts', 'jumps to', 'close up on', 'close up of', 'close up', 'closeup on', 'closeup of', 'closeup', 'shows', 'goes to'],
  push:   ['pushes in on', 'pushes in', 'zooms in on', 'zooms in', 'zooms to', 'zooms', 'moves in on', 'moves in', 'goes in on', 'pushes'],
  pull:   ['pulls back', 'pulls out', 'zooms out', 'moves back', 'backs off', 'pulls away'],
  pan:    ['pans to', 'pans', 'moves to', 'turns to', 'swings to', 'looks at', 'goes over to'],
  follow: ['follows', 'tracks', 'stays with', 'stays on'],
  shake:  ['shakes', 'wobbles', 'trembles', 'rattles', 'earthquake'],
  wide:   ['goes wide', 'wide shot', 'wide', 'shows everything', 'shows everyone', 'shows everybody'],
};
export const CAMERA_HINTS = { cut: 'suddenly close', push: 'slowly closer', pull: 'a little further away', pan: 'slides across', follow: 'keeps them in the middle', shake: 'boom', wide: 'the whole stage' };

export const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, few: 3, couple: 2, several: 4, another: 1 };
export const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, other: 2, last: -1 };
export const UNITS = { second: 1, seconds: 1, sec: 1, secs: 1, s: 1, beat: 0.5, beats: 0.5, minute: 60, minutes: 60, moment: 1, moments: 1, while: 3, bit: 1.5, ages: 5 };
export const SLOW = new Set(['slowly', 'slow', 'gently', 'carefully', 'calmly', 'lazily', 'gradually']);
export const QUICK = new Set(['quickly', 'quick', 'fast', 'rapidly', 'hurriedly', 'swiftly', 'speedily', 'hastily']);
export const FILLER = new Set(['really', 'very', 'just', 'suddenly', 'again', 'now', 'also', 'too', 'totally', 'so', 'quite', 'please', 'immediately', 'finally', 'still', 'already', 'forever', 'loudly', 'hard', 'straight', 'right away', 'alone', 'proudly', 'once', 'some', 'more']);
export const NOT_ADVERBS = new Set(['fly', 'belly', 'smelly', 'jelly', 'only', 'family', 'lovely', 'silly', 'jolly', 'bully', 'ugly', 'lily', 'reply']);

export const FRIENDS_ALL = new Set(['everybody', 'everyone', 'all', 'both']);
export const DET = new Set(['the', 'a', 'an', 'his', 'her', 'their', 'its', 'my', 'that', 'this', 'some', 'another', 'our', 'your', 'one', 'these', 'those']);

/** Lines a friend might say: offered after "says:" and used by surprise(). */
export const FUNNY = {
  say: ['not again', 'it was like that when I got here', 'do not look at me', 'who did that?', 'I can explain', 'it is a gift', 'better out than in', 'this is fine'],
  shout: ['NOBODY MOVE', 'WHO DID THIS?', 'CODE BROWN!', 'I REGRET NOTHING'],
  whisper: ['nobody saw that', 'act normal', 'it is still warm'],
  think: ['oh no', 'was that me?', 'act natural', 'maybe nobody will notice', 'I should not have had the beans'],
  sing: ['plop plop plop', 'oh what a beautiful morning poop', 'number two, just for you'],
  title: ['The Incident', 'A Poop Too Far', 'The Smell'], caption: ['Later that day', 'Three hours later', 'Nobody ever spoke of it again', 'Based on a true story'], sign: ['wet floor', 'out of order', 'no pooping'],
};

export const animalWords = (id) => ANIMALS[id].words;
export const propName = (id) => (PROPS[id] ? PROPS[id].name : id);
export const FOOD = Object.keys(PROPS).filter((p) => PROPS[p].eat), HOLDABLE = Object.keys(PROPS).filter((p) => PROPS[p].hold), SEATS = Object.keys(PROPS).filter((p) => PROPS[p].sit);
