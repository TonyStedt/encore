/** The original's raster is 256x224 on a monitor turned 90 degrees, so the player sees 224x256. */
export const SCREEN_W = 224;
export const SCREEN_H = 256;
export const TILE = 8;

/** Inside of the walls, in pixels. The bottom is open. 13 bricks of 16 px fit across. */
export const FIELD = { left: 8, right: 216, top: 24, bottom: SCREEN_H } as const;
/** Thickness of the walls. The top wall starts right below the HUD. */
export const WALL = 8;

/** Hatches in the top wall and the exit in the right wall. Closed until there is something to use them. */
/** The hatches take `opening` frames to open. */
export const HATCHES = { xs: [44, 156], w: 24, opening: 16 } as const;
/** The craft leaves at `speed`. The exit takes `opening` frames to open. */
export const EXIT = { y: 220, h: 28, speed: 1.5, opening: 20 } as const;

/** The grid of bricks starts in the top left corner of the field. */
export const BRICK = { w: 16, h: 8, columns: 13, rows: 18 } as const;

/** Silver and gold glint for `frames`. At the start of a round, each column starts `sweep` frames after the last. */
export const GLINT = { frames: 16, sweep: 2 } as const;

/** Craft at the start, the one in play included. */
export const START_CRAFT = 3;

export const CRAFT = {
  w: 32,
  /** Enlarged. */
  wide: 48,
  /** The shape changes one step every `morphEvery` frames: this much wider or narrower... */
  widthStep: 4,
  /** ...or the guns this many steps from hidden to ready. */
  gunStages: 2,
  morphEvery: 3,
  h: 8,
  y: 232,
  /** Width of each red end. */
  end: 6,
  /** The ball is still saved when it is this far below the craft's top edge (px). */
  forgiveness: 4,
} as const;

/** Speeds are px per frame, times are frames. No source for the original's values: tune by feel. */
export const BALL = {
  size: 5,
  minSpeed: 2,
  maxSpeed: 4.5,
  speedStep: 0.25,
  /** Bounces for each step up in speed. */
  bouncesPerStep: 12,
  /** The first touch of the top wall takes the ball to at least this speed. */
  topWallSpeed: 3,
  /** Degrees above horizontal, by the part of the craft that was hit. */
  angles: { end: 30, between: 45, middle: 65 },
  /** After this many bounces without breaking a brick or touching the craft, the ball turns a little. */
  loopBounces: 40,
  /** How much it turns: degrees steeper each time, starting over from `min` above `max`. */
  loopTurn: { by: 7, min: 25, max: 70 },
  /** Divided, two balls leave this many degrees to either side, but never outside of the limits. */
  divide: { by: 15, min: 20, max: 75 },
  /** Where a new ball sits: px right of the craft's middle. */
  restOffset: 3,
  /** A resting ball, new or caught, launches by itself. */
  autoLaunch: 180,
} as const;

export const CAPSULE = {
  w: 16,
  h: 7,
  speed: 1,
  /** How often a coloured brick releases one, when it can. */
  chance: 0.2,
  /** How often each kind is drawn, against the others. */
  weights: { S: 2, C: 2, E: 2, D: 2, L: 2, B: 1, P: 1 },
  /** Frames for each step of its turning. */
  rollEvery: 4,
} as const;

/** The laser: `pairs` at most in the air. `inset` is from the craft's ends to the beams. */
export const BEAM = { w: 3, h: 7, speed: 5, pairs: 3, inset: 8 } as const;

/** Enemies. Speeds are px per frame. */
export const ENEMY = {
  /** The part that things bump into, in the middle of a 16x16 picture. It fits between two bricks. */
  size: 14,
  speed: 0.6,
  /** Frames from the launch to the first one, and from then on between two. */
  first: 240,
  every: 300,
  /** At once: one in round 1, two in round 2, and never more than this. */
  most: 3,
  /** Below the bricks: how fast they circle, how fast they sink, and radians per frame. */
  drift: { circle: 0.8, sink: 0.22, turn: 0.035 },
  /** Frames per picture, and frames that the puff lasts when one is destroyed. */
  spinEvery: 5,
  puff: 24,
} as const;

/** At the start of a round and of each craft: "ROUND n", then "READY". Frames. */
export const INTRO = { round: 60, ready: 50 } as const;

/** LE MASQUE, in round 33. Times in frames. */
export const BOSS = {
  x: 80,
  y: 44,
  w: 64,
  h: 96,
  /** Hits to defeat it, all with the same craft. */
  hits: 16,
  /** It flashes for this long, and can't be hit again until then. */
  flash: 16,
  /** Middle of the mouth, from the top. */
  mouthY: 72,
  opening: 20,
  /** It spits this many shots, this far apart, and then rests with its mouth shut. */
  shots: 3,
  between: 48,
  rest: 150,
  /** From the last hit until it is gone. */
  crumble: 170,
} as const;

/** What it spits. */
export const SHOT = { size: 7, speed: 1.4, flickerEvery: 4 } as const;

/** Frames that the lost craft takes to break up, and the pauses after a cleared round and after leaving. */
export const PAUSES = { wreck: 75, cleared: 90, left: 20 } as const;

/** Keys: the speed climbs from `start` to `max` in `ramp` frames. px per frame. */
export const KEYS = { start: 1, max: 5, ramp: 10, slow: 1 } as const;

export const PAD = { deadzone: 0.15, max: 5 } as const;

/** Mouse sensitivity in percent; `scale` is px per mouse count at 100%. */
export const MOUSE = { scale: 0.4, min: 20, max: 300, step: 10, standard: 100 } as const;

/** Shadows fall this far down and to the right. */
export const SHADOW = 4;
/** How long a message such as the mouse sensitivity stays up. */
export const NOTICE_FRAMES = 90;

/** The screens around the game, in frames. */
export const FLOW = {
  /** Set to false to ask for coins (5 or C): one per player, and one to continue. */
  freePlay: true,
  title: 600,
  /** At most. It also ends when the ball is lost. */
  demo: 1800,
  scores: 540,
  over: 210,
  /** Ten seconds. */
  continue: 600,
  /** How long THE END stays. */
  theEnd: 1200,
  /** A press this soon after something ended was meant for the game. */
  guard: 60,
} as const;

/** Games for the demo, one after another. Picked because capsules come early and no ball is lost. */
export const DEMOS = [{ round: 1, seed: 18 }, { round: 6, seed: 18 }, { round: 13, seed: 6 }, { round: 16, seed: 18 }] as const;

/** Entering initials: a row of 26 letters as wide as the field. Times in frames. */
export const ENTRY = { x: 8, letterW: 8, frames: 2400, guard: 30, repeatAfter: 18, repeatEvery: 5 } as const;
