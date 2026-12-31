import { T, G, F, S, W, B, A, line, INK, CREAM, WHITE, PINK, ROSE, BLUSH, RED, ORANGE, GOLD, LIME, MINT, GREEN, TEAL, BLUE, SKY, PLUM, LILAC, NIGHT, DARK, BROWN, TAN, SAND, GREY } from './lib.js';

export default [
  /* ------------------------------------------------------------ birthday */
  T('bday-wrong-end', 'Wrong end', 'birthday', ['fart', 'cake', 'rude'], () => ({
    f: [G('burst', GOLD, '#F6D772'), F('rabbit', 'fart', 0.66, 4.4), S('prop.cake', 0.24, 0.9, 2.6), S('puff.0', 0.42, 0.74, 2.4), S('cut.stink', 0.36, 0.64, 1.1, LIME), W('Make a wish\nand BLOW!', 0.17, 150, 'Luckiest Guy', PINK, line(WHITE, 0.12))],
    l: [G('color', CREAM), S('cut.candle', 0.35, 0.5, 2, PINK), S('cut.candle', 0.5, 0.5, 2, GOLD), S('cut.candle', 0.65, 0.5, 2, BLUE)],
    r: [G('border', CREAM, PINK), W('Not from\nTHAT end.', 0.3, 120, 'Luckiest Guy', PINK), W('Happy birthday, you animal.', 0.5, 74, 'Patrick Hand'), F('penguin', 'faint', 0.5, 2.8, { y: 0.9 })], b: [GOLD, 'The cake was buried with full honours.'] })),
  T('bday-came-out-fine', 'Another year', 'birthday', ['toilet', 'strain'], () => ({
    f: [G('tiles', '#BFE3E6', CREAM), F('hippo', 'strain', 0.5, 4.8, { y: 0.92 }), S('sweat', 0.22, 0.44, 2.2), S('sweat', 0.8, 0.46, 2), S('pile.0', 0.2, 0.93, 2.4), W('Another year...', 0.15, 128, 'Chewy', PLUM, line(WHITE, 0.12))],
    r: [G('color', '#BFE3E6'), W('...and it came out\njust fine.', 0.32, 100, 'Chewy', PLUM), W('Happy birthday!', 0.52, 86, 'Chewy', PINK), S('pile.2', 0.5, 0.82, 2.4), S('cut.hat', 0.5, 0.6, 1.2, PINK)], b: ['#BFE3E6'] })),
  T('bday-cake-goes-in', 'Cake goes in', 'birthday', ['cake', 'eat'], () => ({
    f: [G('stripes', BLUSH, CREAM), F('cow', 'eat', 0.56, 4.4), S('prop.cake', 0.2, 0.9, 2.6), S('prop.donut', 0.86, 0.9, 2), W('Cake goes in.', 0.17, 140, 'Lilita One', DARK, line(WHITE, 0.12))],
    r: [G('stripes', BLUSH, CREAM), W('You know the rest.', 0.26, 100, 'Lilita One', DARK, { ...line(WHITE, 0.14), wrap: 700 }), S('pile.2', 0.5, 0.68, 3.4), S('cut.candle', 0.5, 0.37, 1.3, PINK), W('Happy birthday!', 0.82, 96, 'Lilita One', PINK, line(WHITE, 0.14))] })),
  T('bday-composted', 'Not old', 'birthday', ['old', 'garden'], () => ({
    f: [G('hill', '#9ED8F0', MINT, GOLD), F('elephant', 'shrug', 0.5, 4.1, { y: 0.91 }), S('prop.flower', 0.13, 0.92, 2.2), S('prop.flower', 0.88, 0.94, 2.4), W('You are not old.', 0.14, 122, 'Baloo 2', INK, line(WHITE, 0.12))],
    r: [G('color', LIME), W('You are\nwell composted.', 0.3, 104, 'Baloo 2'), W('And look at everything that grows around you. Happy birthday.', 0.52, 66, 'Mali', INK, { wrap: 700, weight: 600 }), S('pile.1', 0.5, 0.86, 2.4), S('prop.flower', 0.5, 0.76, 1.8)], b: [LIME] })),
  T('bday-held-it', 'Special delivery', 'birthday', ['pigeon', 'bird'], () => ({
    f: [G('sky', SKY, WHITE), F('bird', 'fart', 0.6, 2.9, { y: 0.57, shadow: false }), S('cut.cloud', 0.62, 0.59, 2, WHITE), S('drop.0', 0.4, 0.62, 3.4, WHITE), S('drop.0', 0.35, 0.7, 2.8, WHITE), S('prop.cake', 0.32, 0.95, 2.4), S('splat.1', 0.32, 0.81, 1.5, '#ECE8DC'), W('Splat has a\npresent for you', 0.12, 112, 'Bubblegum Sans', NIGHT)],
    r: [G('color', SKY), S('splat.2', 0.5, 0.28, 7, '#ECE8DC'), W('He has been holding it since Tuesday.', 0.6, 84, 'Bubblegum Sans', NIGHT, { wrap: 700 }), W('Happy birthday!', 0.79, 90, 'Bubblegum Sans', PINK, line(WHITE, 0.14))], b: [SKY] })),
  T('bday-no-flames', 'Candles and gas', 'birthday', ['fart', 'old', 'beans'], () => ({
    f: [G('spot', '#2A1030', GOLD), F('goose', 'gasp', 0.5, 4.2, { y: 0.92 }), S('prop.cake', 0.16, 0.92, 2), S('prop.beans', 0.86, 0.92, 2.4), W('So many\ncandles!', 0.13, 122, 'Titan One', GOLD, { wrap: 860 })],
    r: [G('color', '#2A1030'), W('At your age, please keep the gas well away from them.', 0.36, 84, 'Titan One', GOLD, { wrap: 740 }), S('puff.1', 0.42, 0.74, 3), S('cut.candle', 0.66, 0.74, 1.6, PINK), W('Happy birthday, hot stuff', 0.88, 64, 'Patrick Hand', CREAM)], b: ['#2A1030', 'In case of wind, open a window.', CREAM] })),
  T('bday-sheet-off-roll', 'Off the roll', 'birthday', ['toilet roll'], () => ({
    f: [G('roll', '#FBF5E9', SAND), S('cut.streamer', 0.5, 0.35, 3), F('wombat', 'dance3', 0.44, 4), S('prop.roll', 0.82, 0.9, 3.6), W('One more sheet\noff the roll', 0.14, 112, 'Grandstander', PINK)],
    r: [G('roll', '#FBF5E9', SAND), W('Use this one well.', 0.27, 88, 'Grandstander', PINK), W('Fold, do not scrunch.\nTake your time.\nHappy birthday!', 0.5, 74, 'Schoolbell'), S('prop.roll', 0.5, 0.86, 3.6)], b: ['#FBF5E9'] })),
  T('bday-poo-ray', 'Everybody cheer', 'birthday', ['everybody', 'kids'], () => ({
    f: [G('confetti', CREAM, PINK, GOLD, BLUE, MINT), S('cut.bunting', 0.5, 0.06, 1.8), F('elephant', 'cheer', 0.27, 2.1, { y: 0.78 }), F('hippo', 'dance1', 0.73, 2.2, { y: 0.78, flip: true }), F('penguin', 'cheer', 0.16, 2.1, { y: 0.95 }), F('rabbit', 'dance1', 0.5, 2.1, { y: 0.93 }), F('bird', 'dance4', 0.84, 2.3, { y: 0.93, flip: true }), W('HAPPY\nBIRTHDAY!', 0.25, 160, 'Luckiest Guy', PINK, line(WHITE, 0.13))],
    l: [G('color', GOLD), S('cut.balloons', 0.5, 0.45, 2.4)],
    r: [G('confetti', CREAM, PINK, GOLD, BLUE, MINT), W('Hip hip...', 0.24, 100, 'Luckiest Guy', BLUE, line(WHITE, 0.14)), W('POO-RAY!', 0.42, 180, 'Luckiest Guy', PINK, { ...line(WHITE, 0.12), arc: 30, wrap: 0 }), S('pile.2', 0.5, 0.84, 3), S('cut.crown', 0.5, 0.58, 1.4, GOLD)], b: [GOLD] })),
  T('bday-never-flush', 'Out of the box', 'birthday', ['kengo', 'surprise'], () => ({
    f: [G('dots', LILAC, PLUM), S('cut.burst', 0.5, 0.58, 3.4, GOLD), F('kengo', 'cheer', 0.5, 3.3, { y: 0.8, shadow: false }), S('cut.gift', 0.5, 0.86, 2.7, PINK), W('We got you something\nyou will never flush', 0.13, 90, 'Sniglet', PLUM, { ...line(WHITE, 0.14), wrap: 860 })],
    r: [G('color', LILAC), W('Us.', 0.2, 170, 'Sniglet', PLUM), W('Happy birthday from the whole stinky lot.', 0.4, 76, 'Sniglet', PLUM, { wrap: 700, weight: 400 }), F('goose', 'hug', 0.3, 3, {}), F('kengo', 'hug', 0.68, 3, { flip: true })], b: [LILAC] })),
  T('bday-belated', 'Late again', 'birthday', ['late', 'belated', 'toilet'], () => ({
    f: [G('slant', MINT, CREAM), F('penguin', 'run', 0.6, 4.4), S('cut.streamer', 0.18, 0.8, 1.6), S('puff.0', 0.16, 0.9, 2), S('sweat', 0.38, 0.47, 2.4), W('SORRY I MISSED\nYOUR BIRTHDAY!', 0.16, 110, 'Mouse Memoirs', INK, { ...line(WHITE, 0.14), size: 160 })],
    r: [G('slant', MINT, CREAM), W('I was on the toilet.', 0.27, 120, 'Mouse Memoirs', INK, line(WHITE, 0.14)), W('Since your actual birthday.', 0.4, 90, 'Mouse Memoirs', INK, line(WHITE, 0.14)), S('prop.toilet', 0.5, 0.78, 2.6), W('Happy belated birthday!', 0.87, 100, 'Mouse Memoirs', PINK, line(WHITE, 0.14))], b: [MINT, 'Both my legs are still asleep.'] })),
  T('bday-big-one', 'A big one', 'birthday', ['big birthday', 'mountain'], () => ({
    f: [G('hill', '#9ED8F0', MINT, ORANGE), S('pile.huge', 0.5, 0.97, 1.9), F('penguin', 'flex', 0.5, 2.8, { y: 0.51, shadow: false }), W('This one\nis a BIG ONE', 0.12, 128, 'Titan One', DARK, line(WHITE, 0.12))],
    r: [G('color', '#F6D772'), W('They said it could not be done in one go.', 0.3, 78, 'Titan One', DARK, { wrap: 740 }), W('Look at you.', 0.5, 100, 'Titan One', PINK), W('Happy big birthday!', 0.62, 70, 'Fredoka', DARK), F('bird', 'gasp', 0.5, 2.5)], b: ['#F6D772'] })),

  T('bday-crayons', 'All of the crayons', 'birthday', ['rainbow', 'paint', 'kids'], () => ({
    f: [G('color', '#BFE3E6'), A('rainbow', 9, '#D93A32'), F('goose', 'relief', 0.5, 3.2, { y: 0.93 }), W('I ate all\nof the crayons', 0.14, 120, 'Grandstander', INK)],
    r: [G('confetti', CREAM, RED, GOLD, BLUE, MINT), W('Now every day\nis a colourful one.', 0.32, 90, 'Grandstander', INK, { wrap: 700 }), W('Happy birthday!', 0.52, 90, 'Grandstander', RED), S('pile.0', 0.24, 0.85, 2.6, RED), S('pile.0', 0.42, 0.85, 2.6, GOLD), S('pile.0', 0.6, 0.85, 2.6, '#5D9C52'), S('pile.0', 0.78, 0.85, 2.6, BLUE)], b: ['#BFE3E6', 'The purple one is still in there.'] })),

  /* ------------------------------------------------------------ thank you */
  T('thanks-under-the-door', 'Under the door', 'thanks', ['toilet roll', 'friend'], () => ({
    f: [G('room', '#BFE3E6', TEAL), F('wombat', 'bow', 0.4, 4.4), S('prop.roll', 0.8, 0.9, 4.2), S('heart', 0.8, 0.68, 2.4), W('You were there\nwhen I ran out', 0.17, 116, 'Chewy', INK, line(WHITE, 0.13))],
    r: [G('color', '#BFE3E6'), W('Not everybody would pass a roll under the door.', 0.34, 84, 'Chewy', INK, { wrap: 740 }), W('Thank you.', 0.56, 130, 'Chewy', PINK), S('prop.roll', 0.5, 0.84, 3)], b: ['#BFE3E6'] })),
  T('thanks-a-load', 'Thanks a load', 'thanks', ['pile', 'cow'], () => ({
    f: [G('checks', MINT, CREAM), F('cow', 'point', 0.27, 3.7), S('pile.2', 0.7, 0.9, 4.2), S('cut.flies', 0.72, 0.46, 1.5), W('THANKS\nA LOAD', 0.18, 170, 'Luckiest Guy', DARK, line(CREAM, 0.13))],
    r: [G('color', MINT), W('And I do mean a load.', 0.3, 100, 'Luckiest Guy', DARK, { wrap: 740 }), W('You are very kind.\nMind your shoes.', 0.5, 80, 'Patrick Hand'), S('pile.1', 0.3, 0.86, 2.6), S('pile.0', 0.55, 0.88, 2.6), S('pellet', 0.75, 0.87, 2)], b: [MINT] })),
  T('thanks-honk', 'Honk', 'thanks', ['goose', 'silly'], () => ({
    f: [G('color', BLUE), F('goose', 'bow', 0.48, 4.6, { y: 0.92 }), W('I have prepared\na few words\nto say thank you', 0.2, 104, 'Playfair Display', WHITE)],
    r: [G('color', BLUE), W('HONK.', 0.2, 210, 'Playfair Display', WHITE), W('(It loses something in translation, but you are wonderful.)', 0.4, 62, 'Playfair Display', WHITE, { wrap: 720, weight: 400 }), F('goose', 'shout', 0.5, 3.6, { y: 0.93 })], b: [BLUE, 'Also available in Quack.', WHITE] })),
  T('thanks-wiped-away', 'Wiped away', 'thanks', ['toilet roll', 'warm'], () => ({
    f: [G('dots', '#FBF5E9', BLUSH), F('hippo', 'love', 0.5, 4.2, { y: 0.9 }), S('cut.heart', 0.16, 0.5, 1, PINK), S('cut.heart', 0.85, 0.44, 1.3, ROSE), S('prop.roll', 0.12, 0.9, 2.8), W('You wiped away\nall my troubles', 0.16, 112, 'Bubblegum Sans', PLUM)],
    r: [G('border', CREAM, ROSE), W('And you never once asked what they were.', 0.36, 86, 'Bubblegum Sans', PLUM, { wrap: 660 }), W('Thank you!', 0.58, 116, 'Bubblegum Sans', PINK), S('heart', 0.5, 0.74, 3)], b: [BLUSH] })),
  T('thanks-present', 'Lovely present', 'thanks', ['present', 'gift'], () => ({
    f: [G('paper', '#E8D5B5', TAN), F('rabbit', 'hug', 0.38, 4.2), S('cut.gift', 0.7, 0.83, 2, BLUE), S('star', 0.88, 0.6, 2), W('Thank you for\nmy present!', 0.16, 124, 'Grandstander', RED, line(WHITE, 0.12))],
    r: [G('color', '#E8D5B5'), W('I love it so much that I took it to the toilet with me.', 0.34, 82, 'Grandstander', RED, { wrap: 740 }), W('(It is fine. It has been wiped.)', 0.56, 66, 'Schoolbell', INK, { wrap: 700 }), S('prop.toilet', 0.42, 0.88, 2.4), S('cut.gift', 0.74, 0.84, 1, BLUE)], b: ['#E8D5B5'] })),
  T('thanks-teacher', 'For a teacher', 'thanks', ['teacher', 'school'], () => ({
    f: [G('clay', '#22707A'), F('penguin', 'point', 0.3, 3.8), W('1 + 1 = 2', 0.45, 110, 'Schoolbell', WHITE, { x: 0.68, wrap: 0, rot: -4, size: 88 }), S('pile.1', 0.72, 0.9, 2.6), W('Thank you for\nteaching me', 0.16, 120, 'Schoolbell', GOLD)],
    r: [G('clay', '#22707A'), W('Everything I know about number one and number two.', 0.3, 84, 'Schoolbell', WHITE, { wrap: 760 }), W('(And all the numbers\nafter that.)', 0.52, 68, 'Schoolbell', GOLD), F('kengo', 'wave', 0.5, 3)], b: ['#22707A', 'Ten out of ten. Would raise my hand again.', WHITE] })),
  T('thanks-good-egg', 'Good egg', 'thanks', ['kind', 'sincere'], () => ({
    f: [G('color', '#F6D772'), S('cut.egg', 0.5, 0.55, 5.4, WHITE), F('bird', 'cheer', 0.5, 3.2, { y: 0.71 }), W('You are\na very good egg', 0.12, 116, 'Baloo 2', INK), W('thank you', 0.9, 92, 'Baloo 2', ORANGE)],
    r: [G('color', '#F6D772'), W('Good eggs keep\neverybody going.', 0.36, 94, 'Baloo 2'), W('You keep me going too. Thank you for all of it.', 0.56, 68, 'Baloo 2', INK, { wrap: 680, weight: 400 }), S('cut.egg', 0.42, 0.83, 1.4, WHITE), S('pile.0', 0.6, 0.87, 1.8)], b: ['#F6D772'] })),

  /* ------------------------------------------------------------ well done */
  T('congrats-huge', 'It is huge', 'congrats', ['mountain', 'medal'], () => ({
    f: [G('burst', BLUE, SKY), S('pile.huge', 0.64, 0.95, 1.3), S('steam', 0.6, 0.5, 2.4), F('rabbit', 'cheer', 0.22, 3), W('YOU DID IT!', 0.16, 150, 'Titan One', WHITE, { ...line(INK, 0.12), arc: 24, wrap: 0, size: 122 })],
    r: [G('burst', BLUE, SKY), W('And it is\nHUGE.', 0.28, 150, 'Titan One', WHITE, line(INK, 0.12)), W('Congratulations!', 0.47, 80, 'Titan One', GOLD, line(INK, 0.14)), S('cut.medal', 0.5, 0.72, 2.6, GOLD)], b: [SKY] })),
  T('congrats-in-you', 'Had it in you', 'congrats', ['strain', 'proud'], () => ({
    f: [G('dots', '#F6D772', ORANGE), F('elephant', 'strain', 0.5, 4.6, { y: 0.92 }), S('spark.0', 0.12, 0.5, 2.4), S('spark.0', 0.88, 0.48, 2.6), W('We always knew\nyou had it in you', 0.16, 104, 'Lilita One', RED, line(WHITE, 0.12))],
    r: [G('color', '#F6D772'), W('And now it is out there for everybody to admire.', 0.34, 88, 'Lilita One', RED, { wrap: 740 }), F('elephant', 'relief', 0.36, 2.9), S('pile.2', 0.76, 0.9, 2.2), S('cut.star', 0.76, 0.66, 1, GOLD)], b: ['#F6D772'] })),
  T('congrats-on-a-roll', 'On a roll', 'congrats', ['toilet roll'], () => ({
    f: [G('slant', LILAC, CREAM), S('prop.roll', 0.5, 0.92, 7.5), F('kengo', 'dance2', 0.5, 2.7, { y: 0.63, shadow: false }), W('YOU ARE\nON A ROLL', 0.15, 146, 'Luckiest Guy', PLUM, line(WHITE, 0.12))],
    r: [G('slant', LILAC, CREAM), W('Two ply.', 0.2, 100, 'Luckiest Guy', PLUM, line(WHITE, 0.14)), W('Quilted.', 0.3, 100, 'Luckiest Guy', PLUM, line(WHITE, 0.14)), W('The good stuff.', 0.4, 100, 'Luckiest Guy', PINK, line(WHITE, 0.14)), W('Congratulations!', 0.55, 84, 'Bubblegum Sans', INK, line(WHITE, 0.14)), S('prop.roll', 0.5, 0.86, 4)], b: [LILAC] })),
  T('congrats-ovation', 'Standing ovation', 'congrats', ['theatre', 'everybody'], () => ({
    f: [G('scene.stage'), F('goose', 'cheer', 0.24, 2.9), F('wombat', 'cheer', 0.52, 2.9), F('bird', 'cheer', 0.79, 2.9, { flip: true }), W('A standing ovation!', 0.17, 116, 'Playfair Display', GOLD, { ...line(NIGHT, 0.12), wrap: 700 })],
    r: [G('color', '#5A1026'), W('Some of us had only just sat down, so you know we mean it.', 0.38, 82, 'Playfair Display', CREAM, { wrap: 740, weight: 700 }), W('Bravo!', 0.62, 140, 'Playfair Display', GOLD), S('prop.toilet', 0.5, 0.9, 1.8)], b: ['#5A1026', '', CREAM] })),
  T('congrats-potty', 'First time on the big toilet', 'congrats', ['kids', 'potty', 'toilet'], () => ({
    f: [G('tiles', '#F6D772', CREAM), S('prop.toilet', 0.72, 0.9, 3), F('penguin', 'cheer', 0.3, 3.8), S('cut.crown', 0.72, 0.5, 1.6, GOLD), W('You used the\nBIG TOILET!', 0.16, 128, 'Fredoka', BLUE, line(WHITE, 0.13))],
    r: [G('tiles', '#F6D772', CREAM), W('No nappy.\nNo puddles.\nJust you,\nbeing brilliant.', 0.32, 84, 'Fredoka', BLUE, line(WHITE, 0.14)), W('Give it a flush of pride!', 0.55, 84, 'Fredoka', PINK, { ...line(WHITE, 0.14), wrap: 640 }), S('cut.medal', 0.5, 0.79, 2, GOLD)], b: ['#F6D772'] })),
  T('congrats-sat-down', 'Got it done', 'congrats', ['toilet', 'thinking'], () => ({
    f: [G('fade', PLUM, BLUSH), F('cow', 'sit', 0.5, 4.6, { y: 0.9 }), S('cut.star', 0.14, 0.42, 0.9, GOLD), S('cut.star', 0.86, 0.38, 1.2, GOLD), W('Some people only\ndream big', 0.16, 104, 'Quicksand', CREAM)],
    r: [G('color', BLUSH), W('You sat down and got it done.', 0.34, 100, 'Quicksand', PLUM, { wrap: 700 }), W('Very, very well done.', 0.56, 72, 'Quicksand', PLUM), F('cow', 'nod', 0.5, 2.8)], b: [BLUSH] })),
];
