// The places you fly over, as data (CONTRACT.md 1.1 and section 5). Units as in catalog.js: x to the right from the left end, y up. A world is
//   name, say (one line on the picker), where (the line under a card's words), w, top (how high the sky goes)
//   zone      [from, to]: everybody you can be sent to poop on keeps between these two; the two flags stand there, and a berry tree just outside each
//   home      where the first tree stands          hills  [[x, height of the ground]...], straight lines between them; left out: flat
//   ground    the strip everybody walks on; streets [from, to, another strip]
//   places    [kind, x, more]: what stands where; what each kind is made of is in js/game/park.js, what it looks like in js/art/worlds.js
//   cast      the people a card can name: { role, say (the card's words), tier 1..3, kind, hair, hat, hood, item, coat, x (or anywhere in the zone), span (how far it strolls), speed, doing }
//             The park has none of its own here: its people are dressed by chance (js/game/people.js) and its cards made from how they look.
//   things    cards for a thing: [its name (a shape's `name`, or what somebody holds), the words]
//   crowd     how many plain people stroll about; items: what some of them carry
//   specials  which of catalog.SPECIALS can be had here
//   mover     { kind, x0, y0, x1, y1, v, rest, special, half, h }: a thing that goes to and fro
//   look      the colours behind it all: js/render/index.js


export const WORLDS = {
  park: {
    name: 'The Park', say: 'Coffee, a tuba, a wedding', where: 'from the café to the wedding', w: 14000, top: 1300, zone: [4050, 9950], home: 3650, ground: 'lawn', streets: [[420, 2960, 'street']],
    places: [
      ['endtree', 170], ['shelter', 800], ['bin', 1110], ['car', 1500, { color: [70, 150, 190] }], ['open', 2060, { color: [240, 60, 110] }], ['car', 2620, { color: [240, 190, 60] }], ['lamp', 3080],
      ['tree', 3650, { side: 1, home: true }], ['flag', 4050],
      ['cafe', 5060], ['table', 4460, { cups: [1, 1] }], ['table', 4880, { cups: [1, 1] }], ['table', 5260, { parasol: true, cups: [1, 1] }], ['table', 5700, { parasol: true, cups: [1, 0] }],
      ['lamp', 6080], ['fountain', 6480], ['statue', 7120], ['bush', 6840], ['bush', 7420], ['bandstand', 8260], ['lamp', 8780], ['arch', 9100], ['cake', 9560], ['flag', 9950, { flip: true }],
      ['tree', 10350, { side: -1 }], ['stall', 11000, { color: 'pink' }], ['stall', 11560, { color: 'yellow' }], ['lamp', 11960], ['bench', 12300], ['bush', 12560], ['bench', 12820], ['lamp', 13220], ['endtree', 13830],
    ],
    stops: [700, 1250, 1800, 2340, 2900, 3300, 4200, 5480, 6000, 6250, 6800, 7350, 7600, 8700, 8950, 9800, 10200, 10700, 11280, 11800, 12600, 13100], busker: 7760, wedding: 9200,
    things: [['general', 'the general'], ['cake', 'the wedding cake'], ['tuba', 'the tuba']], crowd: 11, items: ['icecream', 'hotdog', 'cup', 'paper', 'dog', 'pram', 'briefcase', '', '', '', ''],
    specials: ['coffee', 'topping', 'paper', 'tuba', 'general', 'windscreen', 'convertible', 'cake'],
    look: { sky: [[.99, .86, .70], [.62, .82, .82], [.25, .55, .66]], far: [0, [.60, .72, .70], [.44, .63, .63]], near: [0, [.60, .70, .42], [.42, .58, .36]], soil: [[.47, .64, .31], [.29, .46, .24]], lift: 0, lit: 0, props: ['far', 'house'] },
  },

  tokyo: {
    name: 'Tokyo', say: 'Neon, noodles and a train', where: 'on Lantern Street', w: 13600, top: 1300, zone: [3700, 9100], home: 3300, ground: 'pave', streets: [[5340, 6180, 'zebra']],
    places: [
      ['towerb', 260], ['towera', 690], ['konbini', 1300], ['vend', 1720], ['towerb', 2060], ['pole', 2400], ['car', 2680, { color: [250, 196, 70] }],
      ['tree', 3300, { side: 1, home: true, pink: true }], ['flag', 3700],
      ['towera', 4010], ['noodle', 4560], ['vend', 4980], ['signal', 5250], ['signal', 6270, { flip: true }], ['towerb', 5560, { back: true }], ['towera', 5960, { back: true }], ['konbini', 6700], ['cat', 7200], ['towerb', 7560],
      ['table', 7460, { cups: [1, 1] }], ['table', 7860, { cups: [1, 1], parasol: true }], ['lamp', 8130], ['torii', 8520], ['vend', 8860], ['flag', 9100, { flip: true }],
      ['tree', 9500, { side: -1, pink: true }], ['towera', 10020], ['rail', 10600], ['rail', 11200], ['rail', 11800], ['rail', 12400], ['rail', 13000], ['rail', 13600], ['bench', 10900], ['vend', 11480], ['bin', 12000], ['bench', 12650], ['pole', 13200],
    ],
    stops: [600, 1250, 1720, 2200, 2950, 3900, 4560, 4980, 5200, 6350, 6750, 7000, 7650, 8150, 8900, 9300, 10300, 10900, 11500, 12100, 12700, 13000],
    cast: [
      { role: 'riceball', say: 'the giant rice ball', tier: 1, hood: 'onigiri', coat: 'white', hair: 'black', speed: 62 }, { role: 'prawn', say: 'the giant prawn', tier: 1, hood: 'prawn', coat: 'orange', hair: 'black', speed: 84 },
      { role: 'cook', say: 'the noodle cook', tier: 1, hat: 'band', item: 'ramen', coat: 'blue', hair: 'black', x: 4700, span: 260, speed: 70 }, { role: 'redhead', say: 'the redhead', tier: 1, hair: 'red', coat: 'teal', speed: 84 },
      { role: 'master', say: 'the station master', tier: 2, hat: 'captain', item: 'paddle', coat: 'blue', hair: 'grey', kind: 'man', speed: 120 }, { role: 'bear', say: 'whoever won the giant bear', tier: 2, item: 'bear', coat: 'pink', hair: 'black', speed: 92 },
      { role: 'guitar', say: 'the guitarist', tier: 2, hat: 'quiff', item: 'guitar', coat: 'purple', hair: 'none', kind: 'man', x: 8100, span: 200, speed: 60 }, { role: 'umbrella', say: 'whoever has the umbrella', tier: 3, item: 'umbrella', hat: 'yellow', coat: 'pink', hair: 'black', speed: 90 },
      { role: 'jogger', say: 'the jogger', tier: 3, hat: 'band', coat: 'orange', hair: 'yellow', doing: 'jog', speed: 250 },
    ],
    things: [['cat', 'the lucky cat'], ['noodles', 'the giant noodle bowl']], crowd: 15, items: ['icecream', 'hotdog', 'cup', 'paper', 'briefcase', 'briefcase', '', '', '', '', '', ''],
    specials: ['coffee', 'topping', 'paper', 'windscreen', 'noodles', 'cat', 'train'],
    mover: { kind: 'train', x0: 11300, y0: 306, x1: 14700, y1: 306, v: 900, rest: 3, special: 'train', half: 440, h: 176 },
    look: { sky: [[1, .72, .52], [.80, .48, .62], [.27, .23, .48]], far: [2, [.56, .40, .58], [.66, .46, .58]], near: [2, [.36, .29, .47], [.44, .33, .48]], soil: [[.33, .30, .37], [.22, .20, .27]], lift: 120, lit: 1, props: ['block', 'block'] },
  },

  village: {
    name: 'Mountain Village', say: 'Goats, cheese and a cable car', where: 'on the village street', w: 13600, top: 1400, zone: [3700, 8950], home: 3300, ground: 'cobble', streets: [[0, 2900, 'alp'], [9900, 11000, 'alp'], [11000, 13600, 'snow']],
    hills: [[0, 60], [700, 0], [2300, 0], [3000, 70], [3700, 70], [4500, 70], [5000, 165], [6400, 165], [6750, 230], [7900, 230], [8400, 130], [9700, 130], [10100, 60], [10600, 60], [11300, 190], [12300, 220], [12800, 260], [13600, 260]],
    places: [
      ['pine', 170, { k: 1.25 }], ['pine', 620], ['goat', 1060], ['fence', 1340], ['goat', 1560, { flip: true }], ['fence', 1740], ['rock', 2250], ['pine', 2640, { k: .85 }],
      ['tree', 3300, { side: 1, home: true }], ['flag', 3700],
      ['chalet', 4130, { color: [236, 176, 120] }], ['table', 4560, { cups: [1, 1] }], ['trough', 5260], ['church', 5820], ['bench', 6250], ['lamp', 6480], ['chalet', 7180, { color: [214, 140, 96], flip: true }], ['stall', 7700, { color: 'yellow' }],
      ['snowman', 8120], ['chalet', 8570, { color: [246, 196, 140] }], ['flag', 8950, { flip: true }],
      ['tree', 9350, { side: -1 }], ['rock', 9800], ['station', 10380], ['pine', 11040], ['goat', 11420], ['rock', 11800, { flip: true }], ['pylon', 12120], ['pine', 12480, { k: .85 }], ['goat', 12700, { flip: true }], ['pine', 13020], ['pine', 13440, { k: 1.25 }],
    ],
    stops: [500, 1200, 2000, 2800, 3500, 4300, 4800, 5300, 5700, 6100, 6600, 7000, 7450, 7900, 8350, 9000, 9600, 10300, 10800, 11500, 12300, 12900],
    cast: [
      { role: 'horn', say: 'the horn player', tier: 1, hat: 'alpine', item: 'alphorn', coat: 'green', hair: 'grey', kind: 'man', x: 6000, doing: 'play' }, { role: 'cheese', say: 'the cheese carrier', tier: 1, hat: 'cheese', coat: 'blue', hair: 'yellow', speed: 76 },
      { role: 'fondue', say: 'the fondue cook', tier: 1, hat: 'chef', item: 'fondue', coat: 'white', hair: 'black', x: 4900, span: 300, speed: 66 }, { role: 'redhead', say: 'the redhead', tier: 1, hair: 'red', coat: 'teal', speed: 84 },
      { role: 'skier', say: 'the skier', tier: 2, hat: 'bobble', item: 'skis', coat: 'pink', hair: 'black', speed: 118 }, { role: 'mayor', say: 'the mayor with the big key', tier: 2, hat: 'top', item: 'key', coat: 'purple', hair: 'grey', kind: 'man', speed: 96 },
      { role: 'goatherd', say: 'the goatherd', tier: 2, hat: 'sun', item: 'crook', coat: 'orange', hair: 'black', speed: 110 }, { role: 'digger', say: 'whoever is clearing the snow', tier: 2, hat: 'cap', item: 'shovel', coat: 'blue', hair: 'black', x: 8300, span: 220, speed: 80 },
      { role: 'umbrella', say: 'whoever has the umbrella', tier: 3, item: 'umbrella', coat: 'purple', hat: 'yellow', hair: 'yellow', speed: 90 },
    ],
    things: [['snowman', 'the snowman'], ['horn', 'the long horn']], crowd: 10, items: ['icecream', 'cup', 'paper', 'hotdog', 'dog', '', '', '', ''],
    specials: ['coffee', 'topping', 'paper', 'horn', 'fondue', 'snowman', 'goat', 'gondola'],
    mover: { kind: 'gondola', x0: 10560, y0: 360, x1: 13500, y1: 930, v: 210, rest: 3, special: 'gondola', half: 92, h: 150, rope: true },
    look: { sky: [[.98, .93, .86], [.62, .82, .92], [.26, .52, .78]], far: [1, [.62, .72, .84], [.42, .55, .68]], near: [0, [.60, .74, .44], [.40, .58, .38]], soil: [[.50, .68, .36], [.32, .48, .28]], lift: 150, lit: 0, props: ['pinefar', 'pinefar'] },
  },

  brooklyn: {
    name: 'Park Slope', say: 'Half brownstones, half park', where: 'from the stoops to the pond', w: 14000, top: 1300, zone: [3900, 9600], home: 3500, ground: 'slab', streets: [[7000, 14000, 'lawn']],
    places: [
      ['brown', 300, { color: [176, 104, 80] }], ['brown', 760, { color: [206, 150, 112] }], ['brown', 1220, { color: [150, 84, 72] }], ['hydrant', 1500], ['car', 1560, { color: [90, 150, 120] }], ['subway', 2060], ['bodega', 2680], ['lamp', 3080],
      ['tree', 3500, { side: 1, home: true }], ['flag', 3900],
      ['brown', 4200, { color: [190, 112, 84] }], ['brown', 4660, { color: [222, 172, 130], flip: true }], ['brown', 5120, { color: [158, 90, 78] }], ['hydrant', 5400], ['cart', 5620], ['lamp', 5860], ['cafe', 6260], ['table', 6080, { cups: [1, 1] }], ['table', 6560, { cups: [1, 1], parasol: true }],
      ['grandarch', 7180], ['bench', 7720], ['lamp', 7960], ['pond', 8620], ['bench', 9330], ['flag', 9600, { flip: true }],
      ['tree', 10000, { side: -1 }], ['picnic', 10560], ['bush', 10880], ['bench', 11200], ['lamp', 11480], ['bandstand', 12060], ['bush', 12620], ['picnic', 12920], ['endtree', 13830],
    ],
    stops: [500, 980, 1800, 2400, 3000, 3300, 4050, 4430, 4900, 5420, 5800, 6330, 6800, 7480, 7880, 8300, 8900, 9450, 9900, 10400, 11000, 11500, 12400, 13100],
    cast: [
      { role: 'bagel', say: 'the giant bagel', tier: 1, hood: 'bagel', coat: 'brown', hair: 'black', speed: 66 }, { role: 'pizza', say: 'whoever has the giant pizza slice', tier: 1, hat: 'cap', item: 'pizza', coat: 'white', hair: 'black', speed: 80 },
      { role: 'sax', say: 'the sax player', tier: 1, hat: 'bowler', item: 'sax', coat: 'purple', hair: 'black', kind: 'man', x: 7500, doing: 'play' }, { role: 'redhead', say: 'the redhead', tier: 1, hair: 'red', coat: 'teal', speed: 84 },
      { role: 'pancakes', say: 'whoever has the pancake stack', tier: 2, hat: 'chef', item: 'pancakes', coat: 'pink', hair: 'yellow', x: 6300, span: 420, speed: 110 }, { role: 'watcher', say: 'the bird watcher', tier: 2, hat: 'sun', item: 'binoculars', coat: 'green', hair: 'grey', x: 8700, span: 520, speed: 56 },
      { role: 'yoga', say: 'whoever has the yoga mat', tier: 2, hat: 'band', item: 'mat', coat: 'orange', hair: 'black', speed: 112 }, { role: 'skater', say: 'whoever has the skateboard', tier: 2, hat: 'helmet', item: 'board', coat: 'blue', hair: 'black', speed: 130 },
      { role: 'jogger', say: 'the jogger', tier: 3, hat: 'band', coat: 'pink', hair: 'yellow', doing: 'jog', speed: 250 },
    ],
    things: [['swan', 'the swan boat'], ['sax', 'the saxophone']], crowd: 13, items: ['icecream', 'hotdog', 'cup', 'cup', 'paper', 'dog', 'dog', 'pram', '', '', '', ''],
    specials: ['coffee', 'topping', 'paper', 'windscreen', 'sax', 'swan'],
    mover: { kind: 'swan', x0: 8230, y0: 42, x1: 9000, y1: 42, v: 70, rest: 2, special: 'swan', name: 'swan', half: 66, h: 76 },
    look: { sky: [[.99, .88, .72], [.68, .84, .88], [.33, .58, .76]], far: [2, [.70, .76, .78], [.76, .80, .78]], near: [0, [.62, .66, .38], [.44, .54, .34]], soil: [[.40, .38, .42], [.28, .26, .31]], soil2: [[.47, .64, .31], [.29, .46, .24]], split: 7000, lift: 40, lit: 0, props: ['far', 'rowfar'] },
  },

  suburbs: {
    name: 'The Suburbs', say: 'Pools, grills and a gnome', where: 'on Maple Court', w: 13600, top: 1300, zone: [3700, 9050], home: 3300, ground: 'walk', streets: [[1100, 1640, 'drive'], [4860, 5400, 'drive'], [8420, 8960, 'drive'], [10760, 11300, 'drive']],
    places: [
      ['endtree', 170], ['rancho', 760, { color: [250, 214, 150] }], ['car', 1370, { color: [120, 170, 90] }], ['letter', 1740], ['picket', 2020], ['picket', 2420], ['hydrant', 2760], ['sprinkler', 2240],
      ['tree', 3300, { side: 1, home: true }], ['flag', 3700],
      ['colonial', 4340, { color: [170, 214, 226] }], ['letter', 4740], ['car', 5130, { color: [70, 150, 190], flip: true }], ['grill', 5660], ['table', 6020, { cups: [1, 1], parasol: true }], ['pool', 6640], ['flamingo', 7060], ['rancho', 7640, { color: [246, 168, 160] }], ['gnome', 8160], ['letter', 8330], ['open', 8690, { color: [250, 196, 70] }], ['flag', 9050, { flip: true }],
      ['tree', 9450, { side: -1 }], ['picket', 9860], ['colonial', 10400, { color: [248, 226, 160], flip: true }], ['car', 11030, { color: [226, 90, 80] }], ['hoop', 11360], ['sprinkler', 11620], ['rancho', 12260, { color: [176, 214, 168] }], ['letter', 12760], ['bush', 13000], ['endtree', 13430],
    ],
    stops: [500, 1200, 1800, 2240, 2900, 3500, 3900, 4450, 4900, 5450, 5850, 6250, 7150, 7450, 7900, 8250, 8900, 9300, 9800, 10300, 10800, 11600, 12100, 12700, 13000],
    cast: [
      { role: 'grillking', say: 'the barbecue boss', tier: 1, hat: 'chef', item: 'sausage', coat: 'white', hair: 'black', kind: 'man', x: 5760, span: 180, speed: 54 }, { role: 'sunflower', say: 'the giant sunflower', tier: 1, hood: 'sunflower', item: 'can', coat: 'green', hair: 'yellow', speed: 62 },
      { role: 'duck', say: 'whoever is in the duck ring', tier: 1, item: 'duckring', coat: 'blue', hair: 'black', x: 6700, span: 620, speed: 72 }, { role: 'redhead', say: 'the redhead', tier: 1, hair: 'red', coat: 'teal', speed: 84 },
      { role: 'blower', say: 'whoever has the leaf blower', tier: 2, hat: 'cap', item: 'blower', coat: 'orange', hair: 'grey', speed: 96 }, { role: 'party', say: 'whoever has the party hat', tier: 2, hat: 'party', item: 'balloon', coat: 'pink', hair: 'black', speed: 110 },
      { role: 'flamingo', say: 'the flamingo thief', tier: 2, hat: 'sun', item: 'flamingo', coat: 'purple', hair: 'black', speed: 126 }, { role: 'golfer', say: 'the golfer', tier: 2, hat: 'bowler', item: 'club', coat: 'green', hair: 'grey', kind: 'man', speed: 88 },
      { role: 'jogger', say: 'the jogger', tier: 3, hat: 'band', coat: 'pink', hair: 'yellow', doing: 'jog', speed: 250 },
    ],
    things: [['gnome', 'the garden gnome'], ['pool', 'the pool'], ['grill', 'the barbecue']], crowd: 11, items: ['icecream', 'hotdog', 'cup', 'dog', 'dog', 'pram', 'paper', '', '', ''],
    specials: ['coffee', 'topping', 'paper', 'grill', 'pool', 'gnome', 'mower', 'windscreen', 'convertible'],
    mover: { kind: 'mower', x0: 12700, y0: 0, x1: 11300, y1: 0, v: 130, rest: 1.5, special: 'mower', half: 84, h: 92 },
    look: { sky: [[1, .93, .74], [.60, .85, .92], [.30, .63, .86]], far: [0, [.62, .78, .72], [.50, .70, .64]], near: [0, [.62, .76, .42], [.44, .64, .36]], soil: [[.50, .70, .34], [.33, .52, .27]], lift: 0, lit: 0, props: ['far', 'house'] },
  },
};
export const WORLD_IDS = Object.keys(WORLDS);

/** how high the ground is at x */
export function groundAt(W, x) {
  const H = W.hills; if (!H) return 0; if (x <= H[0][0]) return H[0][1]; for (let i = 1; i < H.length; i++) if (x < H[i][0]) { const a = H[i - 1], b = H[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return H[H.length - 1][1];
}
for (const id in WORLDS) { const W = WORLDS[id]; W.id = id; W.edge = 330; W.at = (x) => groundAt(W, x); W.things ||= []; W.cast ||= []; }
