# The cast

The pictures are in `index.html`; every character is a clayCraft file here (`<id>.claycraft`, four layers, one a pose), and `sheet.claycraft` has everybody in a row. `creatures.claycraft` has Flushed's rubber duck, soap, sponge and bubble.

The figures were not redrawn: `dev/make.mjs` poses the games' own models and turns each lump of clay into a clayCraft shape or line. `node characters/dev/make.mjs` rebuilds the files, and leaves alone any file you have edited (`--force` replaces it). `node characters/dev/shoot.mjs --scale 0.75` redraws the pictures and needs the dev server.

How the pieces lie on each other, if you want to change one:

- Hood, body, limbs, feet and ears are set to **Merge**, so they run together into one smooth lump. Where two big ones cross, each is cut away under the other. If you move a hood or a body, a bite may show where it was.
- Hands, feet and limbs that lie across a seam are set to **Over** with **Follow below** at 0, so what is under them does not show through.
- Face, belly, patches and inner ears are thin coloured shapes that follow the lump they are on. Move them together with it.

## What they all share

- An animal suit with the face showing through a round hole. The hood does most of the work of being an animal.
- Large black eyes with one white glint, a mouth, **no nose**. (The monkey is the exception: a nose, whites to his eyes, fur.)
- A bare belly and a bare bum. The skin is the same colour on the face, belly and bum.
- Bendy hose arms and legs, no elbows or knees. Skinny arms, fatter legs. Three fingers and three toes, except the hooves, the wings and the monkey.
- Shared colours: ink `#2f212b`, clay white `#f4eee0`, blush and tongue `#f06084`, inside of the mouth `#3a0e1e`, navel `#964a58`, bum crease `#781e3e`, sweat `#b8e8f4`. Kengo and the monkey have their own mouth and tongue: `#28101a`, `#d07c84`.

Sizes are in **units**, Poofighter's body box. "Head" and the rest are width x height as a share of the full height in the front pose, measured from the model.

## Bun-Bun, rabbit

Id `rabbit`. The Pellet Gun. Small, fast and far too pleased about it; never runs out.

- **Colours:** white (inner ears, tail) `#f4eee0`, bum `#f4c4ac`, suit `#f0227a`, face and belly `#f4c4ac`, poo `#683e22`.
- **Size:** 131 units to the very top, 89 to the top of the hood. Head 42 x 39%, face 33 x 30%, body 27 x 38%, belly 19 x 19%.
- **What makes the head read:** Two long upright ears with white insides, nearly as long as the head is tall; two front teeth; a round white tail.
- **Signature expression:** Manic: one eye bigger than the other, one brow down, mouth open.
- **On the sheet:** front, cheer, manic, poop.
- **Poofighter:** Pellet Storm; Thump.
- **Angry Poop:** Pellet storm.
- **Flushed:** not in it.

## Cubby, wombat

Id `wombat`. The Bricklayer. A square animal who makes square poos and stacks them.

- **Colours:** suit `#8c5636`, bum `#e8aa8e`, feet `#623623`, toenails `#e9ddc6`, inner ears `#ba8056`, face and belly `#e8aa8e`, poo `#5c381e`.
- **Size:** 90 units to the very top, 84 to the top of the hood. Head 66 x 61%, face 52 x 47%, body 56 x 59%, belly 40 x 37%.
- **What makes the head read:** The hood is a rounded box, not a ball, with a dark snout block on its brow and two small round ears. The bum is two boxes.
- **Signature expression:** Smug: lids half down, mouth pulled to one side.
- **On the sheet:** front, smug, angry, poop.
- **Poofighter:** Cube; Iron Bum.
- **Angry Poop:** Brick drop.
- **Flushed:** not in it.

## Patty, cow

Id `cow`. The Pie Maker. Placid, until she lowers her head.

- **Colours:** bum `#f0b2ba`, patches and hooves `#461e44`, suit `#f4eee0`, face and belly `#f0b2ba`, horns `#fabc34`, fringe `#623623`, feet `#461e44`, poo `#62421e`.
- **Size:** 131 units to the very top, 115 to the top of the hood. Head 50 x 46%, face 40 x 36%, body 48 x 60%, belly 35 x 33%.
- **What makes the head read:** Gold horns, a chocolate fringe, a dark patch over one side of the hood, ears out sideways. Udder under the belly, tufted tail, hooves for hands and feet.
- **Signature expression:** Eating: eyes shut happily, cheeks full. Scared: huge eyes, wobbly mouth.
- **On the sheet:** front, eat, scared, poop.
- **Poofighter:** Cow Pie; Stampede.
- **Angry Poop:** Cow pie.
- **Flushed:** not in it.

## Splat, pigeon

Id `bird`. The Bomber. Looks up, looks down, picks a target.

- **Colours:** mint feathers `#56c8c2`, suit `#0a525c`, bum `#e292a0`, legs `#d07c84`, face and belly `#e292a0`, collar `#56c8c2`, lower collar `#6a2a64`, beak `#fabc34`, poo `#ece8dc`.
- **Size:** 83 units to the very top, 74 to the top of the hood. Head 56 x 52%, face 45 x 40%, body 47 x 61%, belly 30 x 28%.
- **What makes the head read:** Gold beak with a white cere on the brow of the hood, three mint crest feathers. Mint and plum rings round the neck, wings for arms, no toenails.
- **Signature expression:** Manic, the same face as the rabbit, on somebody with a beak.
- **On the sheet:** front, manic, cheer, poop.
- **Poofighter:** Bombing Run; Wing Gust.
- **Angry Poop:** Flap.
- **Flushed:** not in it.

## Propeller, hippo

Id `hippo`. The Spreader. The tail spins. Stand back. Further.

- **Colours:** bum `#f0b2ba`, suit `#6a2a64`, inner ears, tail, toenails `#d07c84`, face and belly `#f0b2ba`, poo `#563a22`.
- **Size:** 115 units to the very top, 110 to the top of the hood. Head 61 x 57%, face 49 x 44%, body 67 x 70%, belly 48 x 45%.
- **What makes the head read:** Two big nostril bumps on top of the hood, tiny ears behind them, heavy jowls either side of the face. A paddle-ended tail.
- **Signature expression:** Sulking on the floor with a tear; or laughing.
- **On the sheet:** front, happy, sulk, poop.
- **Poofighter:** Tail Propeller; Belly Flop.
- **Angry Poop:** Tail propeller.
- **Flushed:** not in it.

## Squirt, penguin

Id `penguin`. The Pressure Washer. Neat, cheerful, and pink inside from all the krill.

- **Colours:** suit `#2f212b`, bum `#f0b2ba`, legs `#fabc34`, face and belly `#f0b2ba`, white front `#f4eee0`, poo `#e27896`.
- **Size:** 88 units to the very top, 86 to the top of the hood. Head 55 x 51%, face 44 x 39%, body 49 x 64%, belly 35 x 34%.
- **What makes the head read:** Three gold brow feathers a side, small gold beak on the brow, two white patches round the eyes. White front, flippers, gold legs.
- **Signature expression:** Wince: one eye shut, teeth together.
- **On the sheet:** front, wince, happy, poop.
- **Poofighter:** Krill Jet; Belly Slide.
- **Angry Poop:** Krill jet.
- **Flushed:** not in it.

## Honk, goose

Id `goose`. The Menace. Goes every twelve minutes and wants you to know.

- **Colours:** suit `#f4eee0`, bum `#f4c4ac`, legs and beak `#f07c28`, face and belly `#f4c4ac`, collar `#289a9c`, poo `#688434`.
- **Size:** 115 units to the very top, 115 to the top of the hood. Head 31 x 31%, face 26 x 23%, body 35 x 36%, belly 25 x 25%.
- **What makes the head read:** A small round head on a long bent neck, orange beak on the brow, teal collar low on the neck. Long orange legs, wings.
- **Signature expression:** HONK: brows down, mouth wide open.
- **On the sheet:** front, honk, smug, poop.
- **Poofighter:** HONK; Twelve Minutes.
- **Angry Poop:** Honk hop.
- **Flushed:** not in it.

## Dumpy, elephant

Id `elephant`. The Heavyweight. The biggest of the eight, with the biggest feelings.

- **Colours:** bum `#e292a0`, suit `#289a9c`, toenails `#e9ddc6`, face and belly `#e292a0`, inner ears `#f0b2ba`, tusks `#e9ddc6`, tuft `#0a525c`, poo `#644e28`.
- **Size:** 150 units to the very top, 132 to the top of the hood. Head 50 x 46%, face 40 x 36%, body 64 x 67%, belly 46 x 44%.
- **What makes the head read:** The trunk grows from the brow and hangs over one side, big round ears with pink insides, two small tusks beside the mouth. Tufted tail.
- **Signature expression:** Sad: big wet eyes, mouth down. Or trumpeting, trunk up.
- **On the sheet:** front, cheer, sad, poop.
- **Poofighter:** Mega Dump; Trunk Hoover.
- **Angry Poop:** Trumpet.
- **Flushed:** not in it.

## Kengo, antlered (no animal is named in the code)

Id `kengo`. The hero of Flushed. Eats his way up the drain and leaves by the other end.

- **Colours:** suit `#289a9c`, antlers `#56c8c2`, face and belly `#e292a0`, toes `#f0b2ba`, bum `#e292a0`, poo `#6b4527`.
- **Size:** 145 units to the very top, 89 to the top of the hood. Head 40 x 36%, face 36 x 31%, body 21 x 33%, belly 11 x 13%.
- **What makes the head read:** Two antlers like open five-fingered hands, a smaller three-pronged pair under them, small round ears. A very large face, low-set eyes. Small body, skinny arms, no navel. The belly is a pink spot.
- **Signature expression:** The big round open mouth (eating).
- **On the sheet:** front, jump, eat, poop.
- **Flushed:** you play him. Eats, jumps, and fires out of the back in five directions (`poop`, `poopup`, `poopdown`, `poopdiagup`, `poopdiagdown`).
- **Poofighter, Angry Poop:** not in them.

## The Monkey, monkey

Id `monkey`. The boss of Flushed. Fez, plaster, hot pink behind, and an arm for throwing.

- **Colours:** bum `#f0227a`, fur `#683c2a`, dark hair `#3a1f1a`, mange and inner ears `#d07c84`, fez tassel `#fabc34`, putty skin `#debe9c`, light putty skin `#eed6b8`, sticking plaster `#e9ddc6`, fez `#6a2a64`, nose `#623623`, poo `#3c1f16`.
- **Size:** 562 units to the very top, 562 to the top of the head. Head 57 x 55%, face 33 x 20%, body 60 x 58%, belly 35 x 46%.
- **What makes the head read:** Plum fez with a gold tassel, a bite out of one ear, heavy lids, one brow, a pale muzzle. The only one with fur instead of a suit, the only one with whites to his eyes, and the only one with a nose.
- **Signature expression:** The sly sideways smile. The roar, with fangs.
- **On the sheet:** front, roar, sly, poop.
- **Flushed:** the boss. Picks, winds up and throws; roars, pounds, walks; turns his back and moons you (`moon`).
- **Poofighter, Angry Poop:** not in them.

## Where the games disagree

The eight animals are in Poofighter and Angry Poop; Kengo and the monkey are in Flushed. The suit, skin, bum, hand, foot and horn colours of the eight are identical in `poofighter/js/clay/cast.js` and `angrypoop/js/figure/cast.js` (`LOOK`, from line 14), and so are their names. What differs:

### Colours

- **The catalogue still has the colours from before the clay look.** `poofighter/js/core/catalog.js` gives each animal a `color` that is not its suit. Its own comment says they are for placeholder art and the HUD. *Sheet: the clay colours, which are what the fighters are made of.*
- **The poo has two sets of colours.** *Sheet: Angry Poop's, because there each animal's poo is a character of its own. The pigeon's splat on the sheet is Angry Poop's white with a dark middle that I added, after the pigeon's fact line in Poofighter's catalogue.*

| | suit on the sheet | Poofighter `color` | poo, Poofighter | poo, Angry Poop (sheet) |
|---|---|---|---|---|
| Bun-Bun | `#f0227a` | `#eddbc7` | `#4d331a` | `#683e22` |
| Cubby | `#8c5636` | `#856b54` | `#45331f` | `#5c381e` |
| Patty | `#f4eee0` | `#f5f2eb` | `#4d451a` | `#62421e` |
| Splat | `#0a525c` | `#9ea8bd` | `#f2f2eb` | `#ece8dc` |
| Propeller | `#6a2a64` | `#9e8f9e` | `#544d21` | `#563a22` |
| Squirt | `#2f212b` | `#242938` | `#edb8ad` | `#e27896` |
| Honk | `#f4eee0` | `#f2f0e6` | `#4d6b24` | `#688434` |
| Dumpy | `#289a9c` | `#9499a8` | `#52421f` | `#644e28` |

### Bodies

- **Relative size.** Poofighter uses one ruler for all (`size` in `core/catalog.js`). Angry Poop scales each animal differently (`SCALE` in `figure/cast.js`): rabbit 1.32, wombat 1.62, cow 1.32, bird 1.7, hippo 1.36, penguin 1.62, goose 1.36, elephant 1.36. So the small ones are bigger there beside the big ones. *Sheet: Poofighter's.*
- **Wombat's tail** sits at a different place on the rump in the two `figure.js` files (function `tail`). *Sheet: Angry Poop's.*
- **Goose's chest** may rise to 0.37 of her height in Poofighter (`clay/figure.js` line 163) and 0.40 in Angry Poop (`figure/figure.js` line 173). *Sheet: Angry Poop's.*
- **Cow's patches** are at fixed places in Poofighter and turn with the body in Angry Poop. *Sheet: Angry Poop's.*
- **Wings** fold by a fixed angle and length in Poofighter; in Angry Poop they reach to where the hand is. *Sheet: Angry Poop's.*
- **Limbs** may get slightly thinner in one than the other (limits 0.72 and 0.70).
- **Only in Poofighter:** bellies swell as the gut fills, the hippo's tail spins, anyone can be squashed flat. **Only in Angry Poop:** fingers close, the trunk swings back out of the way. *Sheet: an empty gut and open hands.*

The sheet takes Angry Poop's bodies because that model can turn right round, which the bum pose needs.

### Kengo

- **His bum.** In Flushed (`climb/sprites.js` line 236) it is suit teal with a dark teal crease `#0a525c`; everybody else's is bare. *Sheet: bare, in his face pink, so the cast is consistent and the bum shows. To put it back, open `kengo.claycraft` and change the material "bum" to `#289a9c`.*
- **His face.** `#e292a0` in the climb (`climb/sprites.js` line 16), hot pink `#fa5c94` in the earlier style set (`sketches/flushed/styles/clayset.js` line 322), where he also has a drip on his forehead. The original drawing (`menu/kengo.png`) has the drip. *Sheet: the climb, no drip.*
- **His size next to the other eight** is not set anywhere: he is never in a game with them. *Sheet: my choice, 90 units to the top of the hood. The monkey's size follows from Flushed, about six Kengos.*

### Changed for the sheet

- The front poses are not in any game (nobody ever stands square to us). They are the standing pose turned to the front, arms down.
- The poop poses of the eight are Angry Poop's squat, turned further away, with the bum pushed out and made 12% bigger. Kengo's and the monkey's are Flushed's `poop` and `moon`; Kengo's bum is 12% bigger too, and the monkey has a straining face. The poo itself is drawn for the sheet.
- Heads are moved a little nearer to us so that chests do not cover mouths, and the pigeon's and goose's collars are moved to where they can be seen.
- The tails of the cow, hippo and elephant are left out of the front pose: straight on, they stick up behind the head like a horn.

## Names

**In the games now:** Bun-Bun, Cubby, Patty, Splat, Propeller, Squirt, Honk and Dumpy (`poofighter/js/core/catalog.js`, `angrypoop/js/core/catalog.js`). The hero of Flushed is `kengo` in the code. The monkey has no name.

**From the original:**

- **Kengo:** teal, mint antlers. `menu/kengo.png`, `menu/kengo-dance.png`, `legacy/images/`. The same character as Flushed's hero, by name and by looks.
- **Junji:** fat, olive green, ram's horns, hairy pink belly. `menu/junji.png`, `legacy/images/`, and a clay version in `sketches/flushed/styles/clayset.js`.
- **Momo:** slate blue, two ball ears, orange face and belly, bow tie. `menu/momo*.png`, `legacy/images/`, and a clay version in `clayset.js`.

**Not settled:**

- **Unko** is not in any game's code or pictures. Which character is he?
- Nothing in the code links any of the eight animals to Junji, Momo or Unko. The main menu shows Momo and Junji on the Poofighter tile (`index.html`), but neither is in Poofighter.
- Are Junji and Momo still part of the cast? They have no clay figure in a current game, so they are not on this sheet.
- Is the monkey to have a name?
- What animal is Kengo?
