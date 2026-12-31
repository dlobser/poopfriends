import { T, G, F, S, W, B, A, line, INK, CREAM, WHITE, PINK, ROSE, BLUSH, RED, ORANGE, GOLD, LIME, MINT, GREEN, TEAL, BLUE, SKY, PLUM, LILAC, NIGHT, DARK, BROWN, TAN, SAND, GREY } from './lib.js';

export default [
  /* ------------------------------------------------------------ new baby */
  T('baby-tiny-bottom', 'Ten tiny toes', 'baby', ['parents', 'nappy'], () => ({
    f: [G('dots', '#FBE3E0', WHITE), S('cut.cloud', 0.5, 0.86, 4.4, WHITE), F('penguin', 'sit', 0.5, 4, { y: 0.84, shadow: false }), S('prop.duck', 0.84, 0.92, 2.4), W('Ten tiny fingers.\nTen tiny toes.', 0.17, 108, 'Baloo 2', TEAL)],
    r: [G('color', '#FBE3E0'), W('One tiny bottom with the power of a volcano.', 0.36, 88, 'Baloo 2', TEAL, { wrap: 720 }), W('Congratulations!', 0.58, 84, 'Baloo 2', PINK), S('pile.0', 0.5, 0.82, 3), S('steam', 0.5, 0.68, 1.6)], b: ['#FBE3E0'] })),
  T('baby-little-stinker', 'Little stinker', 'baby', ['welcome'], () => ({
    f: [G('stars', '#3B3F7A', '#F6D772'), F('wombat', 'whisper', 0.3, 3.4), F('rabbit', 'sleep', 0.68, 2.3, { y: 0.9 }), S('zzz', 0.82, 0.68, 2), W('Welcome to the world,\nlittle stinker', 0.17, 92, 'Quicksand', CREAM, { size: 82 })],
    r: [G('color', '#3B3F7A'), W('The whole house will be up all night admiring your work.', 0.38, 82, 'Quicksand', CREAM, { wrap: 720 }), S('cut.star', 0.3, 0.66, 0.8, '#F6D772'), S('cut.star', 0.5, 0.7, 1, '#F6D772'), S('cut.star', 0.7, 0.66, 0.8, '#F6D772')], b: ['#3B3F7A', '', CREAM] })),
  T('baby-its-a', 'It is a...', 'baby', ['surprise', 'nappy'], () => ({
    f: [G('burst', MINT, '#A6DDB9'), S('prop.box', 0.72, 0.9, 3.4), F('goose', 'gasp', 0.3, 4), S('spark.0', 0.72, 0.58, 3), W("It's a...", 0.17, 200, 'Chewy', WHITE, line(INK, 0.09))],
    r: [G('burst', MINT, '#A6DDB9'), W('...POO!', 0.2, 190, 'Chewy', DARK, line(WHITE, 0.1)), S('pile.1', 0.5, 0.52, 3), W('It is a poo. Check the nappy again. (And congratulations on the baby!)', 0.72, 74, 'Chewy', INK, { ...line(WHITE, 0.14), wrap: 740 })], b: ['#A6DDB9'] })),
  T('baby-advice', 'Sleep tip', 'baby', ['parents', 'tired'], () => ({
    f: [G('color', '#F6D772'), F('elephant', 'faint', 0.36, 3.4), F('hippo', 'sleep', 0.64, 2.6, { y: 0.95 }), S('zzz', 0.84, 0.72, 2.4), W('Our one tip for\nnew parents:\nsleep now', 0.2, 110, 'Nunito', INK)],
    r: [G('color', '#F6D772'), W('Too late.', 0.3, 140, 'Nunito', RED), W('It filled another one while you were reading this.', 0.52, 78, 'Nunito', INK, { wrap: 700 }), S('pile.0', 0.5, 0.82, 2.6), S('cut.flies', 0.5, 0.7, 0.9)], b: ['#F6D772', 'You are doing brilliantly.'] })),

  /* ------------------------------------------------------------ new home */
  T('home-pipes', 'May your pipes run free', 'home', ['toilet', 'blessing'], () => ({
    f: [G('border', CREAM, TEAL), S('prop.toilet', 0.5, 0.78, 3.6), S('cut.heart', 0.5, 0.38, 0.9, RED), S('cut.leaf', 0.2, 0.7, 1.4, GREEN), S('cut.leaf', 0.8, 0.7, 1.4, { tint: GREEN, flip: true }), W('Home is where\nthe toilet is', 0.21, 88, 'Merriweather', TEAL)],
    r: [G('border', CREAM, TEAL), W('May your pipes run free,\nyour seat be warm,\nand your paper\nnever run out.', 0.36, 68, 'Merriweather', INK, { lh: 1.4 }), W('Happy new home!', 0.62, 80, 'Merriweather', TEAL), S('prop.roll', 0.5, 0.82, 2.4)], b: [CREAM] })),
  T('home-first-things', 'First things first', 'home', ['boxes', 'moving'], () => ({
    f: [G('room', '#F0C98B', DARK), S('prop.box', 0.18, 0.92, 3), S('prop.box', 0.2, 0.73, 2.2), F('kengo', 'run', 0.6, 4), S('prop.plunger', 0.88, 0.92, 2.6), W('New home!\nFirst things first', 0.15, 112, 'Lilita One', RED, line(WHITE, 0.12))],
    r: [G('color', '#F0C98B'), W('1. Find the toilet.\n2. Find the paper.', 0.3, 92, 'Lilita One', DARK), W('The other boxes can wait.', 0.5, 78, 'Lilita One', RED, { wrap: 660 }), S('prop.box', 0.4, 0.86, 2.6), S('prop.roll', 0.7, 0.86, 2.6)], b: ['#F0C98B'] })),
  T('home-windows', 'Nice windows', 'home', ['pigeon', 'neighbours'], () => ({
    f: [G('sky', '#9ED8F0', WHITE), F('bird', 'idle', 0.27, 3, { turn: 0.7 }), F('bird', 'whisper', 0.72, 3, { flip: true, mood: 'smug' }), B('Nice\nwindows.', 0, 0.34, 0.45, 92), W('Welcome to the\nneighbourhood!', 0.15, 108, 'Fredoka', NIGHT)],
    r: [G('sky', '#9ED8F0', WHITE), W('See you all over them soon.', 0.32, 96, 'Fredoka', NIGHT, { wrap: 680 }), S('splat.2', 0.3, 0.62, 2.4, '#ECE8DC'), S('splat.0', 0.72, 0.56, 1.8, '#ECE8DC'), W('With love from\nthe pigeons', 0.82, 74, 'Caveat', NIGHT, { size: 96 })], b: ['#9ED8F0'] })),

  /* ------------------------------------------------------------ good luck */
  T('luck-spare-pants', "You've got this", 'luck', ['nerves', 'pants'], () => ({
    f: [G('burst', RED, '#E4574F'), F('hippo', 'flex', 0.5, 4.6, { y: 0.92 }), W("YOU'VE\nGOT THIS", 0.18, 180, 'Luckiest Guy', GOLD, line(INK, 0.1))],
    r: [G('color', RED), W("And if you haven't, pack spare pants.", 0.36, 104, 'Luckiest Guy', GOLD, { wrap: 760 }), W('Good luck!', 0.6, 100, 'Luckiest Guy', WHITE), F('hippo', 'tremble', 0.5, 2.5)], b: [RED, '', CREAM] })),
  T('luck-lift-a-leg', 'Lift a leg', 'luck', ['fart', 'theatre'], () => ({
    f: [G('spot', NIGHT, '#F6D772'), F('cow', 'fart', 0.54, 4.4), S('puff.0', 0.2, 0.8, 2.6), S('note', 0.86, 0.46, 2.6), W("Don't break\na leg", 0.16, 140, 'Sniglet', CREAM)],
    r: [G('color', NIGHT), W('Lift one.', 0.26, 150, 'Sniglet', GOLD), W('It lets all the nerves out. Good luck!', 0.48, 84, 'Sniglet', CREAM, { wrap: 680, weight: 400 }), S('puff.2', 0.5, 0.76, 3.4)], b: [NIGHT, '', CREAM] })),
  T('luck-deep-breath', 'Deep breath', 'luck', ['nerves', 'sniff'], () => ({
    f: [G('fade', '#A6DDB9', CREAM), F('elephant', 'sniff', 0.4, 4.3), S('whiff', 0.8, 0.6, 2.6), W('Take a nice\ndeep breath...', 0.16, 116, 'Comic Neue', GREEN)],
    r: [G('color', LIME), W('...not that deep!', 0.24, 100, 'Comic Neue', INK), W('Somebody is nervous. You will be brilliant.', 0.44, 80, 'Comic Neue', INK, { wrap: 680 }), F('elephant', 'faint', 0.5, 2.7)], b: [LIME] })),
  T('luck-step-in-it', 'Step in it', 'luck', ['shoes', 'pile'], () => ({
    f: [G('hill', '#9ED8F0', GREEN, GOLD), F('rabbit', 'walk', 0.34, 4), S('pile.1', 0.72, 0.92, 2.6), S('prop.fly', 0.76, 0.7, 2), W('They say stepping in\npoop is good luck', 0.15, 90, 'Schoolbell', INK, { size: 98, ...line(WHITE, 0.14) })],
    r: [G('color', '#BFE08A'), W('So I left you some by the front door.', 0.34, 98, 'Schoolbell', INK, { wrap: 700 }), S('pile.1', 0.3, 0.72, 2), S('pile.0', 0.52, 0.72, 2.6), S('pile.1', 0.74, 0.72, 2), W('All the luck in the world!', 0.83, 72, 'Schoolbell', GREEN)], b: ['#BFE08A'] })),

  /* ------------------------------------------------------------ goodbye */
  T('bye-who-to-blame', 'Who will we blame', 'bye', ['leaving', 'everybody'], () => ({
    f: [G('color', BLUE), F('hippo', 'cry', 0.24, 2.9), F('goose', 'cry', 0.52, 3), F('penguin', 'cry', 0.8, 2.9, { flip: true }), S('tear', 0.38, 0.6, 1.8), W('We are going\nto miss you', 0.19, 126, 'Baloo 2', WHITE)],
    r: [G('color', BLUE), W('Who are we supposed to blame now?', 0.34, 100, 'Baloo 2', WHITE, { wrap: 700 }), S('puff.0', 0.5, 0.62, 3.4), W('Goodbye, and good luck', 0.82, 70, 'Baloo 2', '#F6D772')], b: [BLUE, '', WHITE] })),
  T('bye-hard-to-pass', "Won't come out", 'bye', ['strain', 'leaving'], () => ({
    f: [G('stripes', LILAC, '#D2B8DD'), F('wombat', 'strain', 0.5, 4.8, { y: 0.92 }), S('sweat', 0.25, 0.5, 2.4), S('sweat', 0.77, 0.52, 2), W('Goodbye is such\na hard one', 0.17, 122, 'Bubblegum Sans', PLUM, line(WHITE, 0.12))],
    r: [G('color', '#D2B8DD'), W('We pushed and we pushed, and it still would not come out.', 0.36, 84, 'Bubblegum Sans', PLUM, { wrap: 720 }), W('Come back soon.', 0.6, 90, 'Bubblegum Sans', PINK), F('wombat', 'wave', 0.5, 2.6)], b: ['#D2B8DD'] })),
  T('bye-out-to-sea', 'Out to sea', 'bye', ['adventure', 'moving'], () => ({
    f: [G('scene.sewer'), F('kengo', 'fall', 0.5, 4, { y: 0.78, shadow: false }), S('drop.0', 0.2, 0.74, 2.4, SKY), S('drop.1', 0.82, 0.7, 2.6, SKY), S('drop.0', 0.76, 0.84, 1.8, SKY), S('prop.duck', 0.16, 0.95, 2.6), W('Down the pipe\nand out to sea!', 0.15, 116, 'Kalam', WHITE, line(NIGHT, 0.12))],
    r: [G('color', TEAL), W('The world is very big, and you are going to make a splash.', 0.4, 80, 'Kalam', WHITE, { wrap: 720 }), W('Bon voyage!', 0.65, 104, 'Kalam', '#F6D772'), S('prop.duck', 0.5, 0.85, 2.6)], b: [TEAL, '', WHITE] })),

  /* ------------------------------------------------------------ graduation */
  T('school-you-passed', 'You passed', 'school', ['exam', 'cap'], () => ({
    f: [G('confetti', '#2B1E4A', PINK, GOLD, SKY, MINT), F('penguin', 'jump', 0.5, 4.4), S('cut.cap', 0.24, 0.46, 1.5), S('cut.cap', 0.78, 0.4, 1.2), W('YOU PASSED!', 0.17, 134, 'Titan One', GOLD, { wrap: 0, arc: 20, size: 116 })],
    r: [G('confetti', '#2B1E4A', PINK, GOLD, SKY, MINT), W('We heard it was a big one.', 0.32, 90, 'Titan One', GOLD, { wrap: 720 }), W('Congratulations, graduate!', 0.52, 72, 'Titan One', WHITE, { wrap: 700 }), S('pile.2', 0.5, 0.86, 2.4), S('cut.cap', 0.5, 0.65, 1.4)], b: ['#2B1E4A', '', CREAM] })),
  T('school-sitting-down', 'All that sitting', 'school', ['study', 'toilet'], () => ({
    f: [G('room', '#CFE3EE', BLUE), F('goose', 'sit', 0.44, 4.4, { y: 0.92 }), S('cut.cap', 0.78, 0.55, 1.6), S('prop.roll', 0.82, 0.92, 3), W('All that sitting down\nhas paid off', 0.14, 88, 'Atkinson Hyperlegible', NIGHT)],
    r: [G('color', '#CFE3EE'), W('And we hear you\ndid some studying\nas well.', 0.36, 84, 'Atkinson Hyperlegible', NIGHT, { wrap: 720 }), W('Congratulations!', 0.58, 88, 'Atkinson Hyperlegible', BLUE), S('cut.cap', 0.5, 0.77, 1.8)], b: ['#CFE3EE'] })),
  T('school-one-paper', 'One piece of paper', 'school', ['diploma', 'toilet roll'], () => ({
    f: [G('color', '#F6D772'), F('elephant', 'cheer', 0.4, 3.8), S('prop.roll', 0.82, 0.9, 3.4), S('cut.cap', 0.82, 0.68, 1.4), W('All that work for one\npiece of paper', 0.14, 92, 'Literata', DARK, { size: 82 })],
    r: [G('border', '#F6D772', DARK), W("Don't wipe with it.", 0.3, 88, 'Literata', DARK), W('We are so proud of you.', 0.5, 72, 'Literata', INK, { weight: 400 }), S('cut.ribbon', 0.5, 0.74, 1.6, RED)], b: ['#F6D772'] })),

  /* ------------------------------------------------------------ work */
  T('work-paid-breaks', 'New job', 'work', ['new job', 'toilet'], () => ({
    f: [G('slant', '#1E9196', '#2AA5A9'), F('cow', 'flex', 0.45, 4.3), S('cut.star', 0.84, 0.5, 1.2, GOLD), S('prop.box', 0.85, 0.9, 2), W('You got the job!', 0.17, 122, 'Lexend', WHITE, { size: 96 })],
    r: [G('color', TEAL), W('From now on,\nsomebody pays\nyou to poop.', 0.36, 88, 'Lexend', WHITE, { wrap: 740 }), W('You have made it.', 0.58, 78, 'Lexend', '#F6D772'), S('prop.toilet', 0.5, 0.9, 2.2), S('cut.crown', 0.5, 0.67, 0.8, GOLD)], b: [TEAL, '', WHITE] })),
  T('work-retired', 'Retired', 'work', ['retirement', 'leaving'], () => ({
    f: [G('scene.garden'), F('hippo', 'relief', 0.48, 4.2, { y: 0.93 }), S('prop.duck', 0.88, 0.94, 2.2), W('Happy\nretirement!', 0.15, 146, 'Lilita One', WHITE, line(INK, 0.11))],
    r: [G('color', '#A6DDB9'), W('Go when you like.\nGo where you like.', 0.28, 88, 'Lilita One', GREEN), W('Go for as long as you like.', 0.46, 88, 'Lilita One', INK, { wrap: 640 }), W('Nobody is waiting outside the door any more.', 0.64, 62, 'Fredoka', INK, { wrap: 660, weight: 400 }), S('prop.roll', 0.5, 0.88, 2.6)], b: ['#A6DDB9'] })),
  T('work-big-project', 'Big project', 'work', ['well done', 'colleague'], () => ({
    f: [G('color', '#F0A36B'), F('rabbit', 'shove', 0.24, 3.4), S('pile.2', 0.68, 0.9, 4.4), S('sweat', 0.36, 0.56, 2), W('That was a big one\nto get through', 0.17, 100, 'Grandstander', DARK, { size: 88 })],
    r: [G('color', '#F0A36B'), W("You didn't strain.\nYou didn't moan.", 0.28, 84, 'Grandstander', DARK, { size: 76 }), W('And you left the place nicer than you found it.', 0.5, 74, 'Grandstander', WHITE, { ...line(DARK, 0.1), wrap: 720 }), W('Great work!', 0.72, 100, 'Grandstander', DARK)], b: ['#F0A36B'] })),
  T('work-like-corn', 'Hold it together', 'work', ['colleague', 'boss', 'thanks'], () => ({
    f: [G('checks', '#F6D772', CREAM), F('kengo', 'hug', 0.27, 3.2), F('wombat', 'hug', 0.72, 3.4, { flip: true }), S('star', 0.5, 0.46, 2.6), W('You hold this whole\nplace together', 0.16, 104, 'Mouse Memoirs', DARK, { size: 140, ...line(WHITE, 0.13) })],
    r: [G('color', '#F6D772'), W('Like corn.', 0.26, 190, 'Mouse Memoirs', DARK), S('pile.2', 0.5, 0.64, 2.6, BROWN), S('pellet', 0.42, 0.57, 1.1, GOLD), S('pellet', 0.56, 0.54, 1.1, GOLD), S('pellet', 0.52, 0.61, 1.1, GOLD), W('Nobody knows how.\nEverybody is grateful.', 0.79, 96, 'Mouse Memoirs', RED)], b: ['#F6D772'] })),
];
