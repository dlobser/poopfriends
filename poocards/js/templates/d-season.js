import { T, G, F, S, W, B, A, line, INK, CREAM, WHITE, PINK, ROSE, BLUSH, RED, ORANGE, GOLD, LIME, MINT, GREEN, TEAL, BLUE, SKY, PLUM, LILAC, NIGHT, DARK, BROWN, TAN, SAND, GREY } from './lib.js';

export default [
  /* ------------------------------------------------------------ mum and dad */
  T('mum-four-thousand', 'Four thousand times', 'parents', ['mum', "mother's day"], () => ({
    f: [G('hearts', '#FBE3E0', BLUSH), F('elephant', 'hug', 0.34, 3.6), F('bird', 'love', 0.74, 2.6, { flip: true }), S('prop.roll', 0.9, 0.93, 1.8), W('Mum, you wiped\nmy bottom', 0.16, 116, 'Chewy', PINK, line(WHITE, 0.12))],
    r: [G('color', '#FBE3E0'), W('About four thousand times.', 0.26, 86, 'Chewy', INK, { wrap: 700 }), W("I don't think I ever said it, so:", 0.42, 64, 'Patrick Hand', INK, { wrap: 700 }), W('THANK YOU', 0.57, 150, 'Chewy', PINK), S('heart', 0.5, 0.76, 3.4)], b: ['#FBE3E0', 'Four thousand and one, if you count that car park.'] })),
  T('mum-flower', 'I grew it myself', 'parents', ['mum', "mother's day", 'flower'], () => ({
    f: [G('dots', '#CFE9D6', WHITE), F('rabbit', 'hold', 0.38, 4.2), S('cut.flower', 0.72, 0.54, 2.2, PINK), S('pile.1', 0.72, 0.9, 2.6), S('cut.leaf', 0.72, 0.68, 1.6, GREEN), W('I grew this for\nyou, Mum', 0.14, 116, 'Schoolbell', GREEN)],
    r: [G('color', '#CFE9D6'), W('Please do not ask what I used for compost.', 0.36, 90, 'Schoolbell', INK, { wrap: 700 }), W('I love you!', 0.58, 110, 'Schoolbell', PINK), S('cut.flower', 0.3, 0.8, 1.2, PINK), S('cut.flower', 0.5, 0.82, 1.4, GOLD), S('cut.flower', 0.7, 0.8, 1.2, BLUE)], b: ['#CFE9D6'] })),
  T('dad-straight-face', 'Dad taught me', 'parents', ['dad', "father's day", 'fart'], () => ({
    f: [G('color', '#3D9DC8'), F('hippo', 'fart', 0.32, 3.6), F('penguin', 'fart', 0.76, 2.4), S('puff.0', 0.06, 0.8, 2), S('puff.1', 0.6, 0.86, 1.4), W('Dad taught me\neverything', 0.18, 124, 'Lilita One', WHITE)],
    r: [G('color', '#3D9DC8'), W('How to tie my shoes.\nHow to ride a bike.', 0.25, 74, 'Lilita One', WHITE), W('How to say "better out than in" with a completely straight face.', 0.47, 80, 'Lilita One', '#F6D772', { wrap: 740 }), W("Happy Father's Day!", 0.7, 78, 'Lilita One', WHITE), S('puff.2', 0.5, 0.84, 2.2)], b: ['#3D9DC8', '', WHITE] })),
  T('dad-throne', 'King of the throne', 'parents', ['dad', "father's day", 'toilet'], () => ({
    f: [G('burst', PLUM, '#8A4B92'), S('prop.toilet', 0.7, 0.92, 3.2), F('wombat', 'flex', 0.32, 4, { y: 0.92, mood: 'smug' }), S('cut.crown', 0.7, 0.49, 1.5, GOLD), W('All hail the king\nof the throne', 0.15, 104, 'Playfair Display', GOLD)],
    r: [G('color', PLUM), W('His Majesty will be out in about forty-five minutes.', 0.36, 80, 'Playfair Display', CREAM, { wrap: 740 }), W('Happy birthday, Dad', 0.6, 74, 'Playfair Display', GOLD), S('cut.crown', 0.5, 0.78, 1.8, GOLD)], b: [PLUM, 'By royal appointment (every morning at eight).', CREAM] })),
  T('parents-made-me', 'You made me', 'parents', ['mum', 'dad', 'both'], () => ({
    f: [G('room', '#F6D772', ORANGE), F('cow', 'gasp', 0.24, 2.9), F('kengo', 'dance5', 0.5, 2.3, { y: 0.94 }), F('goose', 'gasp', 0.82, 2.8, { flip: true }), W('Mum. Dad.\nYou made me.', 0.18, 124, 'Fredoka', DARK)],
    r: [G('color', '#F6D772'), W('Nobody is blaming you.', 0.28, 88, 'Fredoka', DARK, { wrap: 700 }), W('(But people do ask.)', 0.42, 68, 'Fredoka', ORANGE), W('I love you both.', 0.58, 90, 'Fredoka', PINK), F('kengo', 'love', 0.5, 2.7)], b: ['#F6D772'] })),

  /* ------------------------------------------------------------ winter holidays */
  T('winter-snowing', 'Look, snow!', 'winter', ['christmas', 'pigeon'], () => ({
    f: [G('snow', BLUE, WHITE), F('bird', 'dance2', 0.2, 1.9, { y: 0.43, shadow: false }), F('bird', 'fart', 0.78, 1.9, { y: 0.4, shadow: false }), F('penguin', 'cheer', 0.5, 3.6), S('drop.1', 0.24, 0.52, 1.6, WHITE), S('drop.0', 0.7, 0.49, 1.6, WHITE), W("Look! It's snowing!", 0.13, 124, 'Bubblegum Sans', WHITE, { size: 112 })],
    r: [G('color', BLUE), W('Oh. No.\nThose are pigeons.', 0.3, 96, 'Bubblegum Sans', WHITE), S('splat.1', 0.5, 0.56, 3.4, '#ECE8DC'), W('Merry Christmas!', 0.8, 96, 'Bubblegum Sans', '#F6D772')], b: [BLUE, '', WHITE] })),
  T('winter-jingle-smells', 'Jingle smells', 'winter', ['christmas', 'fart', 'sprouts'], () => ({
    f: [G('stripes', GREEN, '#6FB163'), F('wombat', 'fart', 0.28, 3.2), F('cow', 'sniff', 0.74, 3.2, { flip: true }), S('note', 0.5, 0.46, 2.6), S('whiff', 0.09, 0.72, 1.8), W('JINGLE\nSMELLS', 0.18, 190, 'Luckiest Guy', RED, line(WHITE, 0.11))],
    r: [G('color', RED), W('It was the sprouts.', 0.26, 92, 'Luckiest Guy', WHITE, { wrap: 700 }), W('It is always the sprouts.', 0.46, 84, 'Luckiest Guy', '#BFE08A', { wrap: 660 }), W('Merry Christmas to your nose', 0.66, 66, 'Patrick Hand', WHITE, { size: 80, wrap: 700 }), S('puff.0', 0.5, 0.83, 2.6)], b: [RED, '', WHITE] })),
  T('winter-chimney', 'Down the chimney', 'winter', ['christmas', 'surprise'], () => ({
    f: [G('room', '#8C2F39', '#4E1B24'), F('elephant', 'point', 0.3, 3.4), S('pile.2', 0.75, 0.9, 3), S('cut.hat', 0.75, 0.62, 1.4, RED), W('Something came\ndown the chimney!', 0.16, 100, 'Mali', WHITE, { size: 86 })],
    r: [G('color', '#8C2F39'), W("Don't touch it.", 0.3, 110, 'Mali', WHITE, { size: 100 }), W("Santa has had a very long night and a lot of mince pies.", 0.52, 74, 'Mali', '#F6D772', { wrap: 720, weight: 600 }), S('pile.1', 0.5, 0.85, 2.4)], b: ['#8C2F39', 'Ho ho ho. (Oh no.)', WHITE] })),
  T('winter-poo-tree', 'We made a tree', 'winter', ['christmas', 'tree', 'everybody'], () => ({
    f: [G('snow', NIGHT, WHITE), S('pile.huge', 0.5, 0.94, 1.7, GREEN), S('cut.star', 0.5, 0.45, 1.3, GOLD), S('pellet', 0.33, 0.87, 2, RED), S('pellet', 0.66, 0.88, 2, GOLD), S('pellet', 0.57, 0.62, 2, SKY), S('pellet', 0.42, 0.66, 2, RED), F('rabbit', 'cheer', 0.13, 2.2, { y: 0.95 }), F('goose', 'point', 0.88, 2.2, { y: 0.95, flip: true }), W("We couldn't get a tree", 0.17, 120, 'Henny Penny', WHITE, { size: 100, wrap: 700 })],
    r: [G('color', NIGHT), W('So everybody chipped in.', 0.32, 96, 'Henny Penny', WHITE, { wrap: 700 }), W("Season's greetings from all of us", 0.56, 76, 'Henny Penny', '#BFE08A', { wrap: 700 }), S('cut.snow', 0.3, 0.78, 1.2, WHITE), S('cut.snow', 0.5, 0.82, 1.6, WHITE), S('cut.snow', 0.7, 0.78, 1.2, WHITE)], b: [NIGHT, 'Best viewed from a distance.', CREAM] })),
  T('winter-warm-wishes', 'Warm wishes', 'winter', ['holidays', 'cosy', 'any faith'], () => ({
    f: [G('snow', '#73397A', WHITE), F('hippo', 'hug', 0.32, 3.2), F('kengo', 'hug', 0.7, 3.2, { flip: true }), S('steam', 0.12, 0.7, 2.4), S('cut.snow', 0.14, 0.4, 0.9, WHITE), S('cut.snow', 0.87, 0.44, 1.1, WHITE), W('Sending you\nwarm wishes', 0.19, 126, 'Kalam', WHITE)],
    r: [G('color', PLUM), W('The silent ones are always the warmest.', 0.36, 90, 'Kalam', WHITE, { wrap: 700 }), W('Happy holidays!', 0.6, 88, 'Kalam', BLUSH), S('steam', 0.5, 0.78, 3)], b: [PLUM, '', WHITE] })),

  /* ------------------------------------------------------------ halloween */
  T('spooky-boo', 'Did it work', 'spooky', ['ghost', 'fright'], () => ({
    f: [G('stars', NIGHT, ORANGE), S('cut.ghost', 0.32, 0.62, 3.6), F('rabbit', 'gasp', 0.76, 3, { flip: true }), S('shock', 0.76, 0.52, 2), W('BOO!', 0.17, 290, 'Titan One', ORANGE)],
    r: [G('color', ORANGE), W('Did it work?', 0.24, 110, 'Titan One', NIGHT), W('Better check your pants.', 0.42, 88, 'Titan One', WHITE, { wrap: 640 }), W('Happy Halloween!', 0.62, 72, 'Titan One', NIGHT), S('pile.0', 0.5, 0.83, 2.8)], b: [ORANGE] })),
  T('spooky-trick-or-treat', 'Brown and wrapped', 'spooky', ['sweets', 'treat'], () => ({
    f: [G('stripes', '#E27B3A', '#C9622A'), F('bird', 'take', 0.3, 3.4), F('penguin', 'sneak', 0.72, 3.2, { flip: true, mood: 'smug' }), S('prop.bucket', 0.51, 0.92, 1.8), S('cut.pumpkin', 0.87, 0.93, 1.2), W('Trick or treat?', 0.18, 130, 'Henny Penny', NIGHT, { size: 118, ...line(GOLD, 0.1) })],
    r: [G('color', NIGHT), W('It is brown.\nIt is round.\nIt is wrapped.', 0.3, 96, 'Henny Penny', ORANGE), W('How brave are you feeling?', 0.56, 80, 'Henny Penny', CREAM, { wrap: 640 }), S('pellet', 0.36, 0.78, 3), S('pellet', 0.52, 0.8, 3), S('pellet', 0.68, 0.78, 3)], b: [NIGHT, '', CREAM] })),
  T('spooky-silent', 'Silent and invisible', 'spooky', ['ghost', 'fart'], () => ({
    f: [G('scene.cave'), F('wombat', 'tremble', 0.27, 3), F('cow', 'hide', 0.72, 3, { flip: true }), S('puff.0', 0.5, 0.55, 3), W("It's silent.\nIt's invisible.\nIt's in this room.", 0.2, 150, 'Amatic SC', WHITE, { size: 150, ...line(NIGHT, 0.12) })],
    r: [G('color', '#1F3B3A'), W('It was Dumpy.', 0.26, 170, 'Amatic SC', '#BFE08A'), W('Happy Halloween. Open a window.', 0.44, 110, 'Amatic SC', WHITE, { wrap: 700 }), F('elephant', 'fart', 0.54, 3.4), S('puff.1', 0.2, 0.8, 2)], b: ['#1F3B3A', '', CREAM] })),

  /* ------------------------------------------------------------ spring */
  T('spring-in-the-air', 'In the air', 'spring', ['flowers', 'sniff'], () => ({
    f: [G('hill', '#BFE6F5', LIME, GOLD), F('hippo', 'sniff', 0.46, 4, { y: 0.92 }), S('prop.flower', 0.82, 0.92, 3), S('cut.flower', 0.12, 0.88, 1, PINK), S('whiff', 0.78, 0.6, 2), W('Spring is\nin the air', 0.15, 140, 'Baloo 2', GREEN, line(WHITE, 0.12))],
    r: [G('color', '#BFE6F5'), W('We hope that is spring.', 0.32, 98, 'Baloo 2', GREEN, { wrap: 640 }), W('Have a fresh one!', 0.52, 76, 'Baloo 2', INK), F('hippo', 'shrug', 0.5, 2.9)], b: ['#BFE6F5'] })),
  T('spring-easter', 'From the bunny', 'spring', ['easter', 'egg', 'chocolate'], () => ({
    f: [G('scene.garden'), F('rabbit', 'squat', 0.34, 4.2, { y: 0.92 }), S('pellet', 0.6, 0.915, 1.6), S('pellet', 0.67, 0.925, 1.8), S('cut.egg', 0.82, 0.86, 1.3, PINK), S('cut.egg', 0.93, 0.89, 1, GOLD), W('The Easter Bunny\nleft you something', 0.13, 104, 'Sniglet', WHITE, { size: 84, ...line(INK, 0.14) })],
    r: [G('color', '#F6D772'), W('The brown ones\nare not chocolate.', 0.34, 96, 'Sniglet', DARK, { wrap: 680 }), S('cut.egg', 0.3, 0.6, 1.2, PINK), S('cut.egg', 0.5, 0.6, 1.2, BLUE), S('pellet', 0.68, 0.61, 3), W('Happy Easter!', 0.79, 100, 'Sniglet', PINK)], b: ['#F6D772', 'Read this BEFORE the egg hunt.'] })),
  T('spring-you-are-welcome', 'Growing so well', 'spring', ['garden', 'cow'], () => ({
    f: [G('scene.forest'), F('cow', 'wave', 0.45, 4, { y: 0.93 }), S('pile.1', 0.82, 0.93, 2.4), S('prop.flower', 0.82, 0.84, 2), S('prop.flower', 0.12, 0.94, 2.4), W('How does your\ngarden grow?', 0.14, 112, 'Gaegu', WHITE, { size: 134, ...line(INK, 0.12) })],
    r: [G('color', '#BFE08A'), W('You are welcome.', 0.32, 116, 'Gaegu', DARK), W('Love, Patty', 0.46, 100, 'Gaegu', PINK), S('pile.2', 0.5, 0.82, 2.6), S('prop.flower', 0.5, 0.66, 1.6)], b: ['#BFE08A'] })),

  /* ------------------------------------------------------------ new year */
  T('newyear-out-with-old', 'Out with the old', 'newyear', ['strain', 'relief'], () => ({
    f: [G('spot', '#1B1440', GOLD), F('penguin', 'strain', 0.5, 5, { y: 0.92 }), S('sweat', 0.27, 0.52, 2.4), S('sweat', 0.75, 0.54, 2), W('Out with\nthe old...', 0.17, 150, 'Playfair Display', '#F6D772')],
    r: [G('confetti', '#1B1440', PINK, GOLD, SKY, MINT), W('Ahhhhh.', 0.24, 160, 'Playfair Display', '#F6D772'), W('Happy new year!', 0.4, 84, 'Playfair Display', WHITE), F('penguin', 'relief', 0.4, 3.6), S('pile.1', 0.76, 0.9, 2)], b: ['#1B1440', '', CREAM] })),
  T('newyear-countdown', 'Countdown', 'newyear', ['party', 'countdown'], () => ({
    f: [G('scene.tokyo'), W('5, 4, 3...', 0.17, 190, 'Luckiest Guy', GOLD, { wrap: 0, ...line(NIGHT, 0.12) }), F('goose', 'shout', 0.24, 3.2), F('kengo', 'cheer', 0.49, 2.4), F('elephant', 'shout', 0.8, 2.1, { flip: true })],
    r: [G('burst', NIGHT, '#3F2D68'), W('...NUMBER TWO!', 0.24, 150, 'Luckiest Guy', GOLD, { wrap: 760 }), S('pile.2', 0.5, 0.64, 2.8), W('We never get any further. Happy new year!', 0.78, 76, 'Patrick Hand', CREAM, { wrap: 680 })], b: [NIGHT, '', CREAM] })),
  T('newyear-let-go', 'Letting go', 'newyear', ['resolution', 'fart'], () => ({
    f: [G('fade', '#F3B3BC', '#F6D772'), F('elephant', 'ponder', 0.5, 4.2), W('This year I am going\nto let things go', 0.17, 96, 'Lora', PLUM, { size: 84 })],
    r: [G('color', '#F6D772'), W('Starting now.', 0.24, 108, 'Lora', PLUM), W('You may want to stand back.', 0.4, 76, 'Lora', INK, { wrap: 640, weight: 400 }), F('elephant', 'fart', 0.56, 3.4), S('puff.0', 0.2, 0.8, 2.8), S('puff.2', 0.12, 0.68, 2)], b: ['#F6D772'] })),

  /* ------------------------------------------------------------ invitations */
  T('invite-party-poopers', 'Party poopers', 'invite', ['party', 'kids', 'details'], () => ({
    f: [G('confetti', '#F6D772', PINK, BLUE, RED, GREEN), S('cut.bunting', 0.5, 0.07, 1.8), F('wombat', 'dance1', 0.21, 2.5), F('bird', 'dance3', 0.5, 2.5), F('cow', 'dance4', 0.8, 2.5, { flip: true }), W('PARTY POOPERS\nWANTED', 0.29, 130, 'Luckiest Guy', PINK, { size: 108, ...line(WHITE, 0.13) })],
    r: [G('border', CREAM, PINK), W('You are invited!', 0.16, 96, 'Luckiest Guy', PINK, { size: 78 }), W('What: ____________\nWhen: ____________\nWhere: ___________', 0.42, 66, 'Patrick Hand', INK, { lh: 1.9, wrap: 0 }), W('Come as you are. Go before you come.', 0.7, 66, 'Patrick Hand', TEAL, { wrap: 620 }), S('pile.0', 0.5, 0.86, 2.2)], b: ['#F6D772'] })),
  T('invite-sleepover', 'Sleepover', 'invite', ['sleepover', 'kids', 'details'], () => ({
    f: [G('stars', '#3B3F7A', '#F6D772'), F('hippo', 'sleep', 0.44, 3.2, { y: 0.72 }), F('penguin', 'sleep', 0.58, 2.9, { y: 0.92, flip: true }), S('zzz', 0.74, 0.5, 2.6), W('Sleepover!', 0.18, 170, 'Fredoka', '#F6D772', { size: 160 })],
    r: [G('color', '#3B3F7A'), W('Bring a pillow for your head and a peg for your nose.', 0.26, 78, 'Fredoka', '#F6D772', { wrap: 720 }), W('Whose house: _____\nWhich night: ______\nPick-up time: _____', 0.58, 62, 'Fredoka', WHITE, { lh: 1.9, wrap: 0, weight: 400 }), S('zzz', 0.5, 0.84, 2.6)], b: ['#3B3F7A', 'Hippos sleep by the window. House rule.', CREAM] })),
  T('invite-beans', 'There will be beans', 'invite', ['dinner', 'beans', 'grown-ups'], () => ({
    f: [G('scene.kitchen'), F('elephant', 'eat', 0.33, 3.2, { y: 0.93 }), S('prop.beans', 0.68, 0.93, 4), S('prop.chili', 0.9, 0.93, 2.6), W('Come for dinner.\nThere will be beans.', 0.15, 92, 'EB Garamond', INK, { box: 'plate', boxColor: CREAM, wrap: 0, size: 78 })],
    r: [G('color', '#F0C98B'), W('There will also be consequences.', 0.26, 100, 'EB Garamond', DARK, { wrap: 700 }), W('Date: _____________\nTime: _____________\nTable for: __________', 0.56, 70, 'EB Garamond', INK, { lh: 1.8, wrap: 0, weight: 600 }), S('prop.beans', 0.5, 0.88, 2.2)], b: ['#F0C98B', 'Dress code: loose.'] })),
  T('invite-drop-in', 'Drop in', 'invite', ['open house', 'housewarming', 'pigeon'], () => ({
    f: [G('sky', '#9ED8F0', WHITE), F('bird', 'fall', 0.5, 4.4, { y: 0.78, shadow: false }), S('cut.cloud', 0.18, 0.86, 1.6, WHITE), S('cut.cloud', 0.84, 0.9, 1.9, WHITE), W('DROP IN!', 0.17, 200, 'Luckiest Guy', RED, { size: 176, ...line(WHITE, 0.11), arc: 16, wrap: 0 })],
    r: [G('color', '#9ED8F0'), W('Bring nothing.\nLeave nothing.', 0.24, 92, 'Lilita One', RED), W('(The plumber has only just gone.)', 0.4, 60, 'Patrick Hand', INK, { wrap: 700 }), W('Our place: __________\nAny time from: _______', 0.6, 70, 'Patrick Hand', INK, { lh: 1.9, wrap: 0 }), S('prop.plunger', 0.5, 0.88, 2)], b: ['#9ED8F0'] })),

  /* ------------------------------------------------------------ no reason at all */
  T('any-saw-this', 'No reason', 'any', ['friend', 'silly'], () => ({
    f: [G('color', CREAM), A('ring', 5, '#8A5630'), F('penguin', 'shrug', 0.5, 2.7, { y: 0.64 }), W('No reason.', 0.89, 100, 'Patrick Hand', DARK, { box: 'plate', boxColor: WHITE, wrap: 0 })],
    r: [G('color', CREAM), W('I saw this poop and I thought of you.', 0.32, 92, 'Patrick Hand', DARK, { wrap: 700 }), S('pile.2', 0.5, 0.78, 4), S('spark.0', 0.24, 0.56, 1.8), S('spark.0', 0.78, 0.6, 1.8)], b: [CREAM] })),
  T('any-warning', 'Warning label', 'any', ['joke', 'surprise'], () => ({
    f: [G('slant', GOLD, '#1B1B1B'), W('WARNING', 0.2, 150, 'Titan One', WHITE, { box: 'plate', boxColor: RED, wrap: 0, size: 128 }), F('goose', 'angry', 0.5, 3.4, { y: 0.77 }), W('Do not open this card.\nIt is full of poop.', 0.87, 64, 'Lexend', INK, { box: 'plate', boxColor: WHITE, wrap: 0, size: 58 })],
    l: [G('color', CREAM), A('splatter', 23, '#683E22')],
    r: [G('color', CREAM), A('splatter', 31, '#8A5630'), W('You opened it anyway.', 0.35, 90, 'Lexend', INK, { box: 'plate', boxColor: WHITE, wrap: 620, size: 72 }), W('This is exactly why we are friends.', 0.65, 70, 'Lexend', PINK, { box: 'plate', boxColor: WHITE, wrap: 620, size: 62 })], b: [GOLD, 'We did put a sign on it.'] })),
  T('any-wrote-it', 'Wrote it himself', 'any', ['pigeon', 'paint', 'hello'], () => ({
    f: [G('tiles', BLUSH, WHITE), A('words', 12, '#683E22', 'HI!'), F('bird', 'relief', 0.5, 3, { y: 0.94 }), W('Splat wrote this himself', 0.13, 110, 'Short Stack', INK, { size: 76, ...line(WHITE, 0.14), wrap: 700 })],
    r: [G('tiles', BLUSH, WHITE), W("He can't hold a pen.", 0.3, 86, 'Short Stack', INK, { ...line(WHITE, 0.14), wrap: 700 }), W('Please do not think about it.', 0.52, 66, 'Short Stack', PINK, { ...line(WHITE, 0.14), wrap: 700 }), F('bird', 'bow', 0.5, 3)], b: [BLUSH] })),
  T('any-pull-trunk', 'Pull my trunk', 'any', ['fart', 'joke'], () => ({
    f: [G('dots', '#F3B3BC', '#FBE3E0'), F('elephant', 'hold', 0.44, 4.4, { mood: 'manic' }), S('cut.arrow', 0.84, 0.6, 1.6, { tint: RED, flip: true }), W('Pull my trunk', 0.17, 146, 'Grandstander', TEAL, { size: 112 })],
    l: [G('color', LIME), S('puff.0', 0.35, 0.4, 5), S('puff.1', 0.65, 0.55, 5), S('puff.2', 0.42, 0.7, 4)],
    r: [G('color', LIME), W('PFFFFFFFT', 0.26, 170, 'Grandstander', INK, { size: 128, wrap: 0 }), W('Greeting cards have come a long, long way.', 0.46, 78, 'Grandstander', INK, { wrap: 700, weight: 700 }), F('elephant', 'tickle', 0.5, 2.6)], b: [LIME] })),
  T('any-come-closer', 'Come closer', 'any', ['secret', 'fart'], () => ({
    f: [G('color', PLUM), F('kengo', 'whisper', 0.42, 5, { y: 0.96 }), B('Psst. Come\ncloser...', 0, 0.56, 0.2, 110, { boxColor: CREAM })],
    r: [G('color', PLUM), W('Closer...', 0.2, 90, 'Fredoka', CREAM), W('Closer...', 0.31, 66, 'Fredoka', CREAM), W('Too late.\nIt has reached you.', 0.47, 88, 'Fredoka', LIME, { wrap: 660 }), F('kengo', 'laugh', 0.5, 3.4), S('whiff', 0.18, 0.74, 2.2)], b: [PLUM, 'Smells fade. Friendship is forever.', CREAM] })),
  T('any-keep-going', 'Keep going', 'any', ['kind', 'encouragement'], () => ({
    f: [G('scene.space'), F('rabbit', 'hop', 0.5, 4, { y: 0.84, shadow: false }), S('star', 0.16, 0.5, 2.4), S('star', 0.85, 0.44, 2), S('steam', 0.36, 0.89, 2), W('Keep going.\nYou are nearly there.', 0.17, 104, 'Lexend', WHITE, { size: 82, ...line('#2B1E4A', 0.16) })],
    r: [G('color', '#2B1E4A'), W('Good advice on the toilet.', 0.32, 84, 'Lexend', GOLD, { wrap: 700 }), W('Good advice everywhere else, too.', 0.52, 76, 'Lexend', WHITE, { wrap: 660 }), S('cut.star', 0.5, 0.76, 1.8, GOLD)], b: ['#2B1E4A', '', CREAM] })),
];
