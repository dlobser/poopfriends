// Every number that decides how Poofighter plays. Units: world units, seconds, units/s, units/s^2.
// Per-character numbers (speed, jump, weight, gut) and per-poo numbers (points, cap, rate, recoil) are
// in core/catalog.js; what is here applies on top of them. Fractions are 0..1.
export const TUNING = {
  level: {
    floorY: 860,          // top of the floor
    ledgeH: 22,           // ledge thickness
    spacings: [180, 200], // tier spacing is one of these. Multiples of 20 so ledges line up with the rows
                          // of sim.field; 200 is about the most the elephant can jump
    threeTiers: 0.6,      // chance of 3 tiers instead of 2
    reachGap: 80,         // a ledge may be at most this far sideways from something one tier down
    spawnX: 300,          // P1 starts here, P2 mirrored
  },

  move: {
    gravity: 3000,        // fighters fall with this
    riseGravity: 2500,    // ...but rise with this while JUMP is held after a jump: higher jumps
    maxFall: 1500,        // terminal speed
    fastFall: 1.45,       // gravity times this when DOWN is held on the way down
    accel: 4600,          // ground acceleration
    turn: 1.6,            // acceleration times this when reversing on the ground
    friction: 4200,       // ground deceleration with no key held
    airAccel: 2900,       // steering in the air
    airFriction: 700,     // slowing in the air with no key held
    coyote: 0.09,         // can still jump this long after walking off an edge
    jumpBuffer: 0.12,     // a jump pressed this early still happens on landing
    actionBuffer: 0.12,   // same for POOP and the abilities
    jumpCut: 0.45,        // letting go of JUMP early keeps this much of the upward speed
    airJump: 0.86,        // air jumps are this fraction of a ground jump
    dropTime: 0.22,       // DOWN + JUMP: ignore that ledge this long
    dropSpeed: 160,       // and start falling at this speed
    landDust: 420,        // landing faster than this shows dust and the land pose
    landPose: 0.1,        // seconds of the land pose
    footW: 0.32,          // half width of the feet, times body width (what must be over a ledge)
    headroom: 0,          // the top of the head cannot go above this y
  },

  terrain: {
    pileDens: 0.42,       // a row of poo this dense...
    pileStiff: 0.5,       // ...and this stiff carries a fighter
    stepUp: 26,           // walk up onto piles this much higher than the feet without jumping
    stepDown: 24,         // stay glued to a pile that drops this much
    climb: 420,           // feet rise onto a pile at most this fast (the field is coarse: this smooths it)
    sink: 260,            // and sink with it at most this fast
    resist: 90,           // poo shove (body.fx) that takes away half of `resistMax` at weight 1. Lower = walls stop you more
    resistMax: 0.5,       // most speed one step of ploughing can take
    stuckGain: 1.9,       // soft goo density -> p.stuck
    stuckMin: 0.1,        // goo thinner than this does not hold
    stuckSlow: 0.62,      // top speed lost at stuck 1
    stuckJump: 0.4,       // jump speed lost at stuck 1
    ownStuck: 0.5,        // your own goo holds you only this much
    slipFull: 0.22,       // a film this dense is fully slippery
    slipEase: 10,         // how fast p.slip and p.stuck follow the floor, 1/s
    slipAccel: 0.86,      // acceleration lost at slip 1
    slipFriction: 0.97,   // braking lost at slip 1
    slipSpeed: 0.18,      // top speed GAINED at slip 1
    fallSlip: 0.55,       // turning round with more slip than this...
    fallSpeed: 0.6,       // ...while faster than this fraction of top speed: fall on your bum
    fallTime: 0.6,        // seconds on the floor
    fallAgain: 1.6,       // no second fall for this long
  },

  body: {
    simW: 0.55, simH: 0.75, simUp: 0.1, simPush: 0.6,   // the box the poo collides with: width, height, gap under it (x body), push
    squatH: 0.74, slideH: 0.5, squashH: 0.35, slipH: 0.5, // hit box height in those poses
    pushApart: 7,         // overlapping fighters separate at overlap * this per second
    headW: 0.36,          // half width of a head you can stand on, times (both widths)
  },

  lob: {
    // ONE strength (it used to grow with the hold until it flew across the screen): what the player picks is
    // the angle. While POOP is held the arc swings from flat to steep and back; let go when it points right.
    speedMin: 1100, speedMax: 1100, // launch speed, times POO.speed (0.6 boulder to 1.35 squirts). At 45 degrees a
                                    // speed-1 load lands about 800 away, pellets about 1250; nothing crosses the whole room
    chargeTime: 0.35,     // seconds of wind-up for the pose and the sound (it no longer changes the shot)
    maxHold: 4,           // it launches by itself after this long
    angle: 12, angleMin: 12, angleMax: 80, // degrees above the horizon: where the swing starts, and its two ends
    sweep: 0.9,           // seconds from the flat end to the steep end (and the same back down)
    angleRate: 75,        // degrees/s with UP/DOWN: touching either stops the swing and steers by hand
    rate: 1.5,            // the load leaves this much faster than POO.rate (rooted for less time)
    recoil: 170,          // forward shove for a whole load, times POO.recoil
    airGrace: 0.12,       // in the air longer than this ends the lob
    follow: 0.18,         // pose held after the last bit
  },
  squat: {
    speed: 120,           // how fast it comes out
    heavyTime: 0.7,       // a boulder takes this long to lay
    gasTime: 0.3,         // straining before the blast
  },
  bomb: {
    speed: 500,           // downward, times POO.speed, plus the fighter's own velocity
    minDown: 220,         // never slower than this downward, whatever the fighter does
    recoil: 1250,         // upward push of a whole load. (The 260 first planned would not beat gravity)
    recoilBase: 0.35,     // ...times this + (1 - this) * POO.recoil, so even pellets lift a little
    maxRise: 1100,        // recoil never makes you rise faster than this
    burst: 0.35,          // this part of the load always comes out, at once, even on a tap
    burstRate: 3,         // ...this much faster
    gravity: 0.35,        // gravity while it is coming out
    catchFall: 0.25,      // starting a bomb keeps this much of the falling speed
    heavyTime: 0.12,      // delay before a boulder drops out
  },
  slam: {
    hang: 0.11,           // wind-up in the air
    speed: 2000,          // then down at this
    drift: 0.3,           // sideways speed kept
    recover: 0.3,         // helpless after hitting the floor
    splashSpeed: [380, 800], // the load squirts out sideways at this
    splashTime: 0.12,
    emptyStun: 0.45,      // bum on a head with nothing in it: just this stun
    bounce: 720,          // the slammer bounces off the head
  },
  spread: {               // full cone angle (radians) and speed jitter per kind
    pellets: [0.1, 0.08], log: [0, 0], softserve: [0, 0], mush: [0.2, 0.18], squirts: [0.12, 0.13],
  },
  strandGap: [0.85, 1.7], // spacing of a tube's particles, in radii: closer jams, wider tears
  hotSpeed: 1.15,         // ghost pepper comes out this much faster
  hotHop: 430,            // and makes the victim hop
  recoilWeight: 0.3,      // recoil is divided by weight to this power
  moveGap: 0.1,           // pause between moves
  tootTime: 0.45,

  hit: {
    headLine: 0.667,      // above this fraction of the height it is a headshot
    headMul: 2,
    headPoints: 0.9,      // head points one shot needs before it says HEADSHOT!
    capMul: 1,            // most points a load can score = POO.cap * mult * this
    knock: 0.02,          // knockback per particle = its speed * this / weight
    knockMax: 380,        // most one load can add
    slimeShare: 0.55,     // this share of a load landing gives its full POO.slime
    bigPoints: 2,         // points from one load before the victim takes the `hit` pose
    flash: 0.12, pose: 0.25,
    report: 0.14,         // at most one hit event / popup per victim in this time
    comboTime: 3.5,
    stopHead: 0.07, stopDeposit: 0.1, stopSquash: 0.09, // hit-stop, real seconds
    stopScale: 0.05,
  },
  deposit: { points: 15, stun: 1, squash: 0.6, invuln: 2.2 },
  squash: { time: 1.2, speed: 380, invuln: 2.2 },  // boulder must be coming at you faster than `speed`; invuln counts from the hit
  bury: {
    cover: 0.8, head: 0.35, // body cover and density over the head that count as completely covered
    coverPart: 0.75,      // share of cover in the sum (the rest is the head)
    rise: 3.5, fall: 4,   // how fast p.buried follows, 1/s
    letGo: 0.35,          // less covered than this: free again without digging
    dig: 0.1,             // per key press
    autoDig: 0.1,         // per second for free, so nobody is ever locked in
    points: 5, perSec: 2, maxExtra: 5, // for whoever owns the pile
    invuln: 1, immune: 3, // after digging out: not hittable, and cannot be buried again
    popR: 150, popStrength: 900, hop: 760,
  },
  status: {
    slimeTime: 4,         // seconds to wear off from full
    slimeSlow: 0.35,      // top speed lost when fully slimed
    grossSlow: 0.28, grossTime: 0.5, coughGap: 0.9,
    stunImmune: 1.2,      // nobody can be stunned again this soon after a stun, squash or dig
    minSpeed: 0.3,        // however bad it gets, this fraction of speed is left
    windSlow: 0,          // walking speed while winding up a lob
  },

  food: {
    every: 2.2, everyHungry: 1.2, // seconds between foods; when both guts are empty
    max: 6, life: 14, r: 22,      // on screen at once, seconds it lies, half its size
    gravity: 1300, drop: 140,     // appears this far above where it lands
    floorShare: 0.3,              // chance of the floor instead of a ledge
    clear: 0.2,                   // not where poo is denser than this
    eatPose: 0.28, reach: 6,      // extra reach of the mouth
  },
  gas: { blastR: 170, blast: 560, cloudR: 105, cloudLife: 4, wisp: 0.09, squatKick: 1000, lobKick: 520 },

  boulder: {
    max: 8,
    bounce: 0.28,         // speed kept bouncing off a ledge
    roll: 70,             // rolling deceleration
    cubeFriction: 1700,   // cubes slide instead
    mass: { boulder: 1.3, cube: 1, mega: 4 },
    maxV: 1500,
    grace: 0.35,          // passes through its maker this long
    push: 0.5,            // how readily it takes up a fighter's speed when pushed
    plough: 220,          // poo shove (body.fx) that takes 10 % of its speed in a step
    crumble: 26,          // bits it falls apart into
    pushEvery: 0.25,      // seconds between 'push' events
  },

  match: {
    intro: 2.6, countEvery: 0.7, // countdown 3, 2, 1, POOP!
    matchPoint: 0.85,     // of the target
    overSlow: 0.28, overSlowTime: 1, // slow motion at the end
    ease: 1.5,            // state.intensity follows the score at this rate, 1/s
  },
  shake: { head: 9, deposit: 18, squash: 16, slam: 8, boulder: 6, bury: 8 },
  abilityMax: 6,          // an ability that never finishes is stopped after this long
};
