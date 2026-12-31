import { T, G, F, S, W, B, A, line, INK, CREAM, WHITE, PINK, ROSE, BLUSH, RED, ORANGE, GOLD, LIME, MINT, GREEN, TEAL, BLUE, SKY, PLUM, LILAC, NIGHT, DARK, BROWN, TAN, SAND, GREY } from './lib.js';

export default [
  /* ------------------------------------------------------------ love */
  T('love-quiet-poo', 'More than a quiet poo', 'love', ['toilet', 'valentine'], () => ({
    f: [G('hearts', BLUSH, PINK), F('rabbit', 'love', 0.5, 4.6), S('cut.heart', 0.14, 0.52, 1.2, RED), S('cut.heart', 0.86, 0.46, 1.5, PINK), W('I love you more\nthan a quiet poo', 0.16, 106, 'Chewy', RED, line(WHITE, 0.13))],
    r: [G('color', BLUSH), W('I have never said that to anybody before.', 0.36, 94, 'Chewy', RED, { wrap: 740 }), S('cut.heart', 0.5, 0.7, 2.6, PINK), S('pile.0', 0.5, 0.73, 1.8)], b: [BLUSH] })),
  T('love-or-beans', 'Butterflies', 'love', ['fart', 'beans'], () => ({
    f: [G('fade', ROSE, CREAM), F('elephant', 'fart', 0.36, 3.6), F('hippo', 'love', 0.76, 3, { flip: true }), S('whiff', 0.1, 0.72, 2.2), S('heart', 0.55, 0.46, 2.4), W('When I am near you\nmy tummy flutters', 0.15, 96, 'Kalam', INK)],
    r: [G('color', '#FBE3E0'), W('It is love.', 0.24, 120, 'Kalam', PINK), W('Or it is the beans. Either way, I only want to do it next to you.', 0.46, 72, 'Kalam', INK, { wrap: 720 }), S('prop.beans', 0.4, 0.86, 3), S('heart', 0.64, 0.8, 3)], b: ['#FBE3E0'] })),
  T('love-toilet-and-roll', 'Go together', 'love', ['couple', 'toilet roll'], () => ({
    f: [G('room', LILAC, PLUM), S('prop.toilet', 0.34, 0.9, 3.2), S('prop.roll', 0.74, 0.9, 5), S('cut.heart', 0.58, 0.46, 1.6, PINK), W('We go together like\na toilet and a roll', 0.16, 94, 'Bubblegum Sans', WHITE, line(PLUM, 0.12))],
    r: [G('color', LILAC), W('One of us keeps running out.', 0.27, 86, 'Bubblegum Sans', PLUM, { wrap: 700 }), W('The other one is always there.', 0.44, 86, 'Bubblegum Sans', PLUM, { wrap: 700 }), W('I love you.', 0.6, 116, 'Bubblegum Sans', WHITE, line(PINK, 0.12)), F('wombat', 'hug', 0.38, 2.4), F('rabbit', 'hug', 0.62, 2.4, { flip: true })], b: [LILAC] })),
  T('love-hold-it', 'Hold it in', 'love', ['car', 'devotion'], () => ({
    f: [G('stripes', RED, '#E4574F'), F('bird', 'tremble', 0.5, 4.8), S('sweat', 0.26, 0.55, 2.6), S('sweat', 0.76, 0.52, 2.2), W('For you, I would\nhold it in', 0.17, 118, 'Lilita One', WHITE, line(INK, 0.1))],
    r: [G('color', RED), W('For hours.', 0.2, 110, 'Lilita One', WHITE), W('In a car.', 0.31, 110, 'Lilita One', WHITE), W('On a bumpy road.', 0.42, 110, 'Lilita One', WHITE, { size: 100 }), W('That is how much.', 0.6, 78, 'Lilita One', GOLD), S('cut.heart', 0.5, 0.79, 1.8, BLUSH)], b: [RED, 'Please drive faster.', WHITE] })),
  T('love-number-one', 'Number one', 'love', ['valentine', 'couple'], () => ({
    f: [G('spot', PLUM, ROSE), F('penguin', 'hold', 0.27, 3.3), F('goose', 'love', 0.72, 3.5, { flip: true }), S('cut.heart', 0.47, 0.49, 1.1, PINK), W('You are my\nnumber one', 0.16, 136, 'Baloo 2', WHITE)],
    r: [G('color', PLUM), W('1', 0.27, 420, 'Baloo 2', GOLD, { wrap: 0 }), W('Nobody else comes close.\nNot even number two.', 0.56, 72, 'Baloo 2', WHITE), S('pile.1', 0.5, 0.84, 2.4)], b: [PLUM, '', WHITE] })),
  T('love-flies-know', 'Flies know', 'love', ['valentine', 'flies'], () => ({
    f: [G('color', LIME), F('kengo', 'idle', 0.5, 4.6, { turn: 0.8, mood: 'smug' }), S('cut.flies', 0.2, 0.46, 1.6), S('cut.flies', 0.82, 0.5, 1.4), S('prop.fly', 0.34, 0.36, 2.4), S('heart', 0.66, 0.37, 1.8), W('A fly knows a good\nthing when it\nsmells one', 0.17, 94, 'Sniglet', INK)],
    l: [G('color', LIME), A('heart', 4, '#8A5630'), S('prop.fly', 0.42, 0.52, 5), S('heart', 0.58, 0.46, 3)],
    r: [G('color', LIME), W('So do I.', 0.24, 140, 'Sniglet', INK), W('Will you be my Valentine, you gorgeous stink?', 0.48, 76, 'Sniglet', INK, { wrap: 700, weight: 400 }), S('prop.fly', 0.4, 0.74, 4), S('heart', 0.58, 0.72, 2.4)], b: [LIME] })),
  T('love-smell-funny', 'You smell funny', 'love', ['friend', 'sniff'], () => ({
    f: [G('dots', CREAM, SAND), F('wombat', 'sniff', 0.3, 3.8), F('cow', 'gasp', 0.74, 3.3, { flip: true }), S('whiff', 0.54, 0.56, 2), W('You smell funny.', 0.16, 132, 'Patrick Hand', DARK)],
    r: [G('color', CREAM), W('I would know that smell anywhere, and I would follow it home.', 0.36, 84, 'Patrick Hand', DARK, { wrap: 720 }), F('wombat', 'love', 0.5, 3.6)], b: [CREAM] })),
  T('love-open-door', 'Open door', 'love', ['anniversary', 'couple', 'toilet'], () => ({
    f: [G('scene.bathroom'), F('hippo', 'sit', 0.3, 3, { y: 0.92 }), F('elephant', 'wave', 0.74, 3, { flip: true, y: 0.92 }), W('After all these years\nwe have nothing to hide', 0.13, 78, 'Lora', INK, { box: 'plate', boxColor: CREAM, wrap: 0 })],
    r: [G('border', CREAM, TEAL), W('We do not even\nshut the door.', 0.34, 88, 'Lora', TEAL), W('Happy anniversary, my love.', 0.56, 72, 'Lora', INK, { wrap: 600, weight: 400 }), S('heart', 0.42, 0.74, 2.4), S('heart', 0.58, 0.74, 2.4)], b: ['#BFE3E6'] })),

  /* ------------------------------------------------------------ get well */
  T('getwell-just-kind', 'A hug and a blanket', 'getwell', ['sincere', 'kind', 'flower'], () => ({
    f: [G('fade', SKY, CREAM), F('wombat', 'hold', 0.44, 4.2), S('prop.flower', 0.73, 0.78, 2.6), W('Get well soon', 0.18, 128, 'Caveat', TEAL, { size: 170 })],
    r: [G('color', CREAM), W('No jokes today.\nOnly a hug, a blanket,\nand somebody thinking\nabout you.', 0.38, 88, 'Caveat', INK, { size: 100 }), S('pile.0', 0.5, 0.76, 2), W('(One small poop. We could not help it.)', 0.82, 60, 'Caveat', GREY)], b: [CREAM] })),
  T('getwell-going-through', 'Going through it', 'getwell', ['toilet', 'tummy'], () => ({
    f: [G('tiles', MINT, CREAM), S('prop.toilet', 0.68, 0.9, 3.4), F('penguin', 'wince', 0.3, 3.9), S('cut.stink', 0.72, 0.44, 1.4, LIME), W('We hear you are\ngoing through it', 0.15, 106, 'Fredoka', INK, line(WHITE, 0.14))],
    r: [G('color', '#CFE9D6'), W('And that it is\ngoing through you.', 0.34, 90, 'Fredoka'), W('Feel better soon!', 0.54, 90, 'Fredoka', GREEN), S('prop.roll', 0.3, 0.84, 2.6), S('prop.roll', 0.5, 0.84, 2.6), S('prop.roll', 0.7, 0.84, 2.6)], b: ['#CFE9D6'] })),
  T('getwell-doctor', 'Doctor Splat', 'getwell', ['doctor', 'pigeon'], () => ({
    f: [G('color', '#BFE3E6'), F('bird', 'talk', 0.38, 4.4), S('prop.plunger', 0.76, 0.9, 3), B('Lots of rest.\nLots of water.\nLots of fibre.', 0, 0.55, 0.3, 74), W('Doctor Splat says', 0.1, 84, 'Lexend', TEAL)],
    r: [G('color', '#BFE3E6'), W('And please stop describing it to visitors.', 0.36, 88, 'Lexend', TEAL, { wrap: 720 }), W('Get well soon!', 0.6, 84, 'Lexend', PINK), S('prop.plunger', 0.5, 0.87, 2.6)], b: ['#BFE3E6', 'Not a real doctor. Not even a real pigeon.'] })),
  T('getwell-tummy-called', 'Your tummy called', 'getwell', ['tummy', 'sorry'], () => ({
    f: [G('dots', '#F6D772', CREAM), F('hippo', 'ponder', 0.5, 4.2), S('shock', 0.2, 0.62, 2.2), S('shock', 0.82, 0.62, 2.2, { flip: true }), W('Your tummy\ncalled', 0.17, 146, 'Henny Penny', PLUM, line(WHITE, 0.12))],
    r: [G('color', '#F6D772'), W('It says it is sorry.', 0.24, 92, 'Henny Penny', PLUM), W('It is doing everything it can. Mostly all at once.', 0.45, 80, 'Henny Penny', PLUM, { wrap: 700 }), W('Get better soon!', 0.66, 84, 'Henny Penny', RED), S('prop.bucket', 0.5, 0.89, 2.2)], b: ['#F6D772'] })),
  T('getwell-comes-out', 'All right in the end', 'getwell', ['hopeful'], () => ({
    f: [G('hill', '#9ED8F0', MINT, GOLD), F('elephant', 'walk', 0.32, 3), F('rabbit', 'waddle', 0.76, 3), S('pile.1', 0.09, 0.9, 1.8), W('Everything comes out\nall right in the end', 0.15, 88, 'Nunito', INK, line(WHITE, 0.14))],
    r: [G('color', '#CFE9D6'), W('It is the one thing we are absolutely sure about.', 0.36, 84, 'Nunito', INK, { wrap: 720 }), W('Hope you feel better soon.', 0.6, 68, 'Nunito', GREEN, { wrap: 640 }), S('cut.sun', 0.5, 0.79, 1.4, GOLD)], b: ['#CFE9D6'] })),
  T('getwell-broken', 'Broken something', 'getwell', ['bone', 'accident'], () => ({
    f: [G('slant', ORANGE, '#F0A36B'), F('cow', 'down', 0.54, 4.6, { y: 0.88 }), S('spark.0', 0.2, 0.6, 2.4), S('star', 0.36, 0.55, 2), S('spark.0', 0.8, 0.62, 2), W('Heard you\nbroke something', 0.2, 124, 'Titan One', WHITE, { ...line(INK, 0.1), size: 104 })],
    r: [G('color', '#F0A36B'), W('If it was wind,\nwe have all done it.', 0.28, 80, 'Titan One', WHITE, line(INK, 0.1)), W('If it was a bone,\nget well soon!', 0.5, 80, 'Titan One', INK), S('puff.2', 0.5, 0.78, 3.4)], b: ['#F0A36B'] })),
  T('getwell-rest', 'Rest up', 'getwell', ['sleep', 'quiet'], () => ({
    f: [G('stars', NIGHT, GOLD), F('hippo', 'sleep', 0.46, 4.6, { y: 0.86 }), S('zzz', 0.8, 0.6, 3), W('Rest up', 0.16, 170, 'Amatic SC', CREAM, { size: 230 })],
    r: [G('color', NIGHT), W('We will make all the bad smells until you are back on your feet.', 0.38, 110, 'Amatic SC', CREAM, { wrap: 740 }), F('goose', 'fart', 0.5, 3), W('Sleep well.', 0.62, 100, 'Amatic SC', GOLD)], b: [NIGHT, '', CREAM] })),

  /* ------------------------------------------------------------ sorry */
  T('sorry-it-was-me', 'It was me', 'sorry', ['fart', 'dog'], () => ({
    f: [G('color', LILAC), F('goose', 'hide', 0.52, 4.6, { y: 0.92 }), S('cut.stink', 0.24, 0.66, 1.6, LIME), S('puff.0', 0.18, 0.82, 2.6), W('It was me.', 0.14, 160, 'Gaegu', INK, { size: 180 })],
    r: [G('color', LILAC), W('And I stood there and let you blame the dog.', 0.34, 100, 'Gaegu', INK, { wrap: 720 }), W('I am so sorry.', 0.56, 110, 'Gaegu', PLUM), S('puff.1', 0.5, 0.78, 3)], b: [LILAC, 'The dog has been given a biscuit.'] })),
  T('sorry-mess', 'Made a mess', 'sorry', ['mess', 'mop'], () => ({
    f: [G('room', CREAM, SAND), A('smear', 11, '#683E22'), F('penguin', 'tremble', 0.46, 4.2, { mess: 0.8 }), S('prop.bucket', 0.82, 0.92, 2.6), S('splat.0', 0.14, 0.88, 2.4), W('I made a\nbit of a mess', 0.16, 128, 'Short Stack', DARK, { size: 100, ...line(CREAM, 0.16) })],
    r: [G('color', CREAM), W('I cannot un-squish it.', 0.24, 76, 'Short Stack', DARK, { wrap: 700 }), W('But I can say sorry, and I can bring a mop.', 0.44, 70, 'Short Stack', DARK, { wrap: 720 }), S('prop.bucket', 0.5, 0.82, 3.4), S('splat.3', 0.76, 0.84, 1.4)], b: [CREAM] })),
  T('sorry-bit-of-a', 'A bit of a...', 'sorry', ['pile', 'friend'], () => ({
    f: [G('poops', '#F6D772', '#E3B84C'), F('kengo', 'point', 0.26, 3.4), S('pile.2', 0.7, 0.9, 4.2), S('cut.flies', 0.72, 0.5, 1.2), W('I have been\na bit of a...', 0.18, 136, 'Lilita One', DARK)],
    r: [G('color', '#F6D772'), W('Yes. One of those.', 0.27, 94, 'Lilita One', DARK), W('Sorry. Can we still be friends?', 0.46, 86, 'Lilita One', PINK, { wrap: 660 }), F('kengo', 'hold', 0.38, 3), S('prop.flower', 0.63, 0.82, 1.7)], b: ['#F6D772'] })),
  T('sorry-stink', 'Kicked up a stink', 'sorry', ['stink', 'argument'], () => ({
    f: [G('checks', LIME, '#C6D97F'), F('wombat', 'kick', 0.38, 4), S('puff.0', 0.72, 0.84, 3.2), S('puff.2', 0.84, 0.7, 2.6), S('cut.stink', 0.7, 0.56, 1.4, GREEN), W('Sorry I kicked\nup a stink', 0.17, 120, 'Chewy', INK, line(WHITE, 0.13))],
    r: [G('color', '#C6D97F'), W('Let me open a window, and we can start again.', 0.36, 92, 'Chewy', INK, { wrap: 720 }), S('cut.cloud', 0.32, 0.72, 1.8, WHITE), S('cut.flower', 0.62, 0.76, 1.8, PINK)], b: ['#C6D97F'] })),
  T('sorry-flushed', 'Already flushed', 'sorry', ['toilet', 'regret'], () => ({
    f: [G('tiles', BLUSH, CREAM), S('prop.toilet', 0.7, 0.9, 3.4), F('rabbit', 'gasp', 0.3, 3.6), W('I wish I could\ntake it back', 0.15, 116, 'Comic Neue', RED, line(WHITE, 0.14))],
    r: [G('tiles', BLUSH, CREAM), W('But I already flushed.', 0.27, 92, 'Comic Neue', RED, { ...line(WHITE, 0.14), wrap: 700 }), W('I am sorry. I really am.', 0.48, 80, 'Comic Neue', INK, { ...line(WHITE, 0.14), wrap: 700 }), S('prop.toilet', 0.5, 0.88, 2.8)], b: [BLUSH] })),
  T('sorry-this-big', 'This big', 'sorry', ['sincere', 'cry'], () => ({
    f: [G('fade', GREY, SKY), F('elephant', 'cry', 0.5, 4.4), S('tear', 0.24, 0.62, 2), S('tear', 0.77, 0.62, 2), W("I'm sorry", 0.17, 160, 'Quicksand', WHITE)],
    r: [G('color', '#CFE3EE'), W('I feel about this big:', 0.34, 78, 'Quicksand'), S('pellet', 0.5, 0.5, 1.2), W('You did not deserve that.\nI will do better.', 0.7, 66, 'Quicksand')], b: ['#CFE3EE'] })),

  /* ------------------------------------------------------------ thinking of you */
  T('thinking-best-thinking', 'Best thinking', 'thinking', ['toilet', 'missing you'], () => ({
    f: [G('scene.bathroom'), F('cow', 'thinking', 0.46, 3.9, { y: 0.93 }), W('I thought about\nyou today...', 0.21, 88, 'Patrick Hand', INK, { size: 104, box: 'think', wrap: 0, tail: { x: 0.52, y: 0.5 } })],
    r: [G('color', '#BFE3E6'), W('...I was sitting on the loo.', 0.3, 92, 'Patrick Hand', INK), W('That is where I do my best thinking.', 0.48, 84, 'Patrick Hand', TEAL, { wrap: 620 }), S('prop.toilet', 0.5, 0.86, 2.8)], b: ['#BFE3E6'] })),
  T('thinking-lucky-pigeon', 'Lucky pigeon', 'thinking', ['pigeon', 'luck'], () => ({
    f: [G('scene.garden'), F('bird', 'dance2', 0.72, 2.4, { y: 0.43, shadow: false }), S('drop.0', 0.62, 0.49, 2, '#ECE8DC'), F('penguin', 'wince', 0.46, 3.6, { y: 0.93 }), S('splat.1', 0.47, 0.57, 1.5, '#ECE8DC'), W('A pigeon\npooped on me', 0.12, 104, 'Bubblegum Sans', WHITE, line(INK, 0.12))],
    r: [G('color', MINT), W('Everybody says it is lucky, so I am passing it on to you.', 0.36, 86, 'Bubblegum Sans', INK, { wrap: 720 }), S('splat.1', 0.5, 0.72, 4, '#ECE8DC')], b: [MINT, 'You are welcome. (Splat)'] })),
  T('thinking-rotten-day', 'It will pass', 'thinking', ['sincere', 'kind', 'bad day'], () => ({
    f: [G('fade', '#75808C', '#F6D772'), F('hippo', 'hug', 0.32, 3.5), F('bird', 'cry', 0.72, 3, { flip: true }), W('Rotten day?', 0.18, 140, 'Andika', WHITE)],
    r: [G('color', '#F6E3A8'), W('It will pass.', 0.26, 110, 'Andika'), W('Everything passes. We are experts on this. And we are right here if you want company.', 0.5, 66, 'Andika', INK, { wrap: 720, weight: 400 }), S('pile.0', 0.5, 0.82, 2), S('cut.sun', 0.5, 0.7, 0.8, GOLD)], b: ['#F6E3A8'] })),
  T('thinking-not-the-same', 'Not the same', 'thinking', ['missing you', 'friend'], () => ({
    f: [G('color', TEAL), F('rabbit', 'sit', 0.27, 3.4, { mood: 'sad' }), F('kengo', 'sit', 0.74, 3.4, { flip: true, mood: 'sad' }), W("It isn't the same\nwithout you", 0.18, 112, 'Grandstander', CREAM)],
    r: [G('color', TEAL), W('It smells better.', 0.26, 96, 'Grandstander', CREAM), W("But it isn't the same. Please come and ruin it soon.", 0.46, 76, 'Grandstander', GOLD, { wrap: 700, weight: 700 }), S('whiff', 0.5, 0.74, 4)], b: [TEAL, '', CREAM] })),
  T('thinking-warm-air', 'Something in the air', 'thinking', ['fart', 'post'], () => ({
    f: [G('sky', SKY, WHITE), F('goose', 'fart', 0.6, 4, { flip: true }), S('puff.0', 0.86, 0.74, 2.4), S('heart', 0.9, 0.6, 2), S('whiff', 0.78, 0.6, 2), W('Sending a little\nsomething your way', 0.15, 104, 'Mali', NIGHT, { size: 88 })],
    r: [G('sky', SKY, WHITE), W('It was warm\nwhen it left.', 0.34, 90, 'Mali', NIGHT, { wrap: 660 }), W('Thinking of you!', 0.56, 74, 'Mali', PINK), S('puff.1', 0.4, 0.78, 3), S('heart', 0.6, 0.76, 2.6)], b: [SKY] })),
];
