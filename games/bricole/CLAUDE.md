# BRICOLE

A faithful tribute to a classic 1986 ball-and-brick arcade game (referred to below as "the
original"). The full spec is in [SPEC.md](SPEC.md); read it before any phase of work. This file
summarizes the conventions that apply to every change.

**Status:** Phase 7 of 10 done: the whole game can be played, from round 1 to the boss and the ending,
with sound. No attract mode, second player, continue or saved high scores yet.

## Commands

- `npm run dev` starts the Vite dev server on port 5176 (so it can run next to the other games).
- `npm run typecheck` runs `tsc` with no emit.
- `npm test` runs the tests in `test/` (Node's own test runner).
- `npm run build` runs typecheck plus the production build into `dist/`.
- The game is not published yet. That is phase 10.

## Legal / originality (non-negotiable)

- All art, fonts, melodies and audio are **original**, in a mid-80s arcade style. Never use or trace
  ROM graphics, sprite rips, or original sound samples or melodies.
- Never use the original game's name, its publisher's name, their logos, or the original's names for
  its ship, mothership and boss anywhere we author: in-game text, page title, package name, code,
  comments, or docs. Ours are NAVETTE, AURORE and LE MASQUE.
- Round layouts are drawn by us, not copied.
- No external asset files. Sprites, font and audio are all defined in code.

## Tech

- TypeScript (strict), HTML5 Canvas 2D, Web Audio API, Vite. **No game framework, no runtime deps.**
- `../../shared` (`@encore/shared`) has the code all games share. A change there affects every game,
  so run `npm test` in the repo root. Never import from another game; copy and adapt.
- Imports in `src/` end in `.ts`, so that Node can run the tests without a build. For the same reason,
  only erasable TypeScript: no enums, and no `private` in constructor parameters. Anything tested must
  not import the sprites, which need a browser.

## Screen and drawing

- Logical resolution is **224×256, portrait**, blitted at the largest **integer** scale.
- The geometry is in `FIELD`, `WALL`, `CRAFT` and so on in `src/core/config.ts`. 13 bricks of 16 px
  fit between the walls.
- Positions may be fractions. Floor them when drawing, as `drawSprite` and `drawShadow` do.
- Order: ground, all shadows, walls, then the things that cast them. Shadows must never fall on a
  wall or a brick. They are painted on one layer (`Field.drawGround`), so overlaps get no darker.
- Colours only come from `src/gfx/palette.ts`. Sprites have **at most 7 colours plus transparent**.

## Timing and randomness

- Fixed **60 Hz** simulation. Speeds are px per frame, timers are frames. No wall-clock time in game
  logic (`Input` uses it once, to tell Esc from its echo).
- Game logic uses the seeded `Rng` (`@encore/shared/rng`), **never `Math.random`**.

## Controls

- The game reads `Controls` (`src/core/input.ts`): `move` in px this frame, `aim` when the mouse
  points at a place, and `pressed(action)`.
- A click fires and captures the mouse. Captured, it gives relative movement like the original's knob.
  Otherwise the craft follows the cursor, so the game works where pointer lock is refused.
- Losing the capture (Esc) pauses. The press that resumes does nothing else.
- Current keys: mouse or Left/Right or A/D to move · Shift for slow · click or Space to fire · P/Esc
  to pause · M for sound on/off · + and - for mouse sensitivity (saved as `bricole.sensitivity`). Gamepad: stick or D-pad,
  A to fire, Start to pause.

## Ball

- `Ball` (`src/entities/ball.ts`), tuned in `BALL`. It moves in steps of at most 1 px and tests each
  one, sideways and then up or down. A step that would end inside a brick is not made, so the ball is
  never inside one. Keep it so.
- After 40 bounces without breaking a brick or touching the craft, it turns a little (`loopTurn`).
- The angle off the craft depends only on where the ball lands (`Craft.zoneAt`), never on movement.
- Speeds and angles are our own values. Nothing we found documents the original's.

## Rounds, bricks and score

- A round is text in `src/world/rounds/`, 13 characters per row. The letters are explained in
  `types.ts`. Register it in `index.ts` there. `test/rounds.test.ts` then checks that nothing is shut in
  behind gold, that enemies have room at the top, and that a simple autopilot can clear it.
- Silver gets tougher every eight rounds, so use less of it late: 30 bricks are 150 hits from round 25.
- Enemies need a gap of 16 px both ways. Some rounds shut them out until the ball makes a hole.
- `Bricks` (`src/world/bricks.ts`) holds the grid and refuses bad layouts. `strike()` hits whatever a
  square would overlap, and `onHit` tells `Play` about each hit.
- `Play` (`src/play.ts`) is one game: rounds, lives and score, in the phases `intro`, `playing`,
  `wreck`, `leaving`, `cleared`, `crumble`, `won` and `over`. It knows nothing about drawing.
- All score values are in `src/core/scores.ts`, with the extra craft thresholds.

## Capsules

- The draw is in `src/entities/capsules.ts`, the effects in `Play.take()`, the tuning in `CAPSULE`.
- `Craft.power` is C, E or L. The craft's shape follows it a step at a time (`Craft.morph`): width for
  E, guns for L. It shoots once `armed`. `craftSprite()` has a picture for every step.
- S, D and B end the power too, and let go of a caught ball. P changes nothing else.
- The exit stays open until the round ends or the craft is lost.
- Only `Play` uses random numbers. `Game` gives it a seed from the clock; tests give a fixed one.

## Enemies

- `src/entities/enemies.ts`, tuned in `ENEMY`. An `Enemy` comes out of a hatch, seeks its way down between
  the bricks (sideways when blocked, up again in a dead end), and drifts in curves below them.
- `Enemies` decides when and where they come, and keeps the hatches and the puffs. `Play` checks what
  hits them: ball, beams, craft.
- Their pictures are rendered at startup from small 3D shapes in `src/gfx/solids.ts`.
- Messages go in tile rows 22 to 26, below the lowest row a layout can use.

## Boss and ending

- Round 33 has a `Boss` (`src/entities/boss.ts`, tuned in `BOSS` and `SHOT`) in place of bricks. Both are
  an `Obstacle`, which is all the ball knows about. Every craft gets a new boss, so the hits start over.
- Its outline is in `src/world/mask-shape.ts`, used for bouncing and for the picture. The picture is a
  relief carved and lit in `src/gfx/mask.ts` when the game starts.
- Tuned with a simulated player who dodges and aims a little: it won about 4 fights in 10 per craft.
- The ending (`src/ui/ending.ts`) is a function of the frame number, with no state. `src/ui/typed.ts`
  types out its pages; the story in phase 8 can use it too.
- The tests don't load the pictures. After changing anything in `src/gfx/`, open the game.

## Audio

- `src/audio/`: `synth.ts` (square waves and noise, nothing else), `effects.ts` (every effect and its
  volume), `tunes.ts` (melodies as `[MIDI note, beats]`, at most three voices) and `audio.ts` (the engine).
- `Play` gets a function to call with the name of a sound, and knows nothing more. Use that for new ones.
- The craft, coloured bricks and metal have one tone each, from one chord. Walls are silent. There is no
  music during play.
- The tunes for `start`, `round` and `bossRound` have to end within `INTRO`. A test checks it.
- `initials` is for the high score entry in phase 8, and nothing plays it yet.
- Sound starts at the first key press or click, as browsers require. Pausing holds it. M turns it off
  (saved as `bricole.muted`).
- To check levels, render onto an `OfflineAudioContext`: many sounds at once must stay below 1.

## Debugging

- Dev builds only: N skips to the next round (at the boss: one more hit defeats it), B shows the next background, and 1 to 7 drop a capsule in the middle of the field (S, C, E, D, L, B, P).
- In dev builds, `window.game` is available in the console. Gate debug features on
  `import.meta.env.DEV`.

## Build order

The phases are listed in the spec. Work one phase at a time, then **stop so the user can test**.
Don't start the next phase unasked. Update the status line above when a phase is done.
