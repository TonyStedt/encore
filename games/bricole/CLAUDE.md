# BRICOLE

A faithful tribute to a classic 1986 ball-and-brick arcade game (referred to below as "the
original"). The full spec is in [SPEC.md](SPEC.md); read it before any phase of work. This file
summarizes the conventions that apply to every change.

**Status:** All ten phases done. What is left is tuning: ball speed and angles, capsules, the later rounds
and the boss, and the points marked (†) in the spec.

## Commands

- `npm run dev` starts the Vite dev server on port 5176 (so it can run next to the other games).
- `npm run typecheck` runs `tsc` with no emit.
- `npm test` runs the tests in `test/` (Node's own test runner).
- `npm run build` runs typecheck plus the production build into `dist/`.
- Every push to `main` builds all the games and publishes them to GitHub Pages
  (`../../.github/workflows/deploy.yml`). `base: './'` in `vite.config.ts` keeps the paths relative.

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

- Around the game: Enter, 1, click or Space for one player · 2 for two · 5 or C for a coin (when free
  play is off). Gamepad: Start or A, Y for two players, Back for a coin.
- Q or the button in the corner exits to the arcade page, while paused or while nobody plays (`ExitButton` in
  `@encore/shared/exit`).
- F or the button in the corner turns fullscreen on or off at the same times (`FullscreenSwitch` in
  `@encore/shared/fullscreen`). In fullscreen, Esc still pauses in Chrome and Edge (hold it to leave); in
  other browsers Esc leaves fullscreen.

## Game flow

- `Flow` (`src/flow.ts`) is the arcade machine: a `mode`, one or two players with a `Play` each, and what
  comes next. It draws nothing and is tested in `test/flow.test.ts`. `Game` (`src/game.ts`) adds pausing,
  notices and the drawing. The screens are in `src/ui/screens.ts` and `src/ui/story.ts`.
- While nobody plays: title, story, demo, high scores. A game: story, turns, GAME OVER, initials if the
  score makes the table, the countdown, then the high scores.
- Two players change after each lost craft. A player's `Play` is made when their turn begins, so that its
  tune plays then. Continuing also passes the turn.
- A continue starts the same round over with new craft and no score. There is none in round 33.
- The demos are in `DEMOS`: a round and a seed each, played by `src/ui/autopilot.ts`. A test checks that no
  ball is lost. After changing rounds, handling or capsules, pick new seeds if it fails.
- Times are in `FLOW`, and `FLOW.freePlay` turns coins on. The pages of the story and the ending are in
  `src/ui/pages.ts`, at most 28 characters per line.
- `src/core/highscores.ts` has the table: 10 entries in localStorage under `bricole.scores`, with the round
  as text ('1' to '33', or 'ALL'). With `VITE_SCORES_URL` set it is shared, and the round goes in the
  server's `details`. The rules there are in `../../score-server/games/bricole.sql`: if the letters, the
  table's size, the score step or the rounds change, change them there too.
- Games where a debug key was used (`Flow.test`) are never sent to the server.
- The arcade's picture and clip are in `../../site/starter/`: 36 frames of round 1, five game frames apart,
  played by the demo's autopilot (seed 135, from frame 503).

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
  `wreck`, `leaving`, `cleared`, `crumble`, `won` and `over`. It knows nothing about drawing or other players.
- All score values are in `src/core/scores.ts`, with the extra craft thresholds.

## Capsules

- The draw is in `src/entities/capsules.ts`, the effects in `Play.take()`, the tuning in `CAPSULE`.
- `Craft.power` is C, E or L. The craft's shape follows it a step at a time (`Craft.morph`): width for
  E, guns for L. It shoots once `armed`. `craftSprite()` has a picture for every step.
- S, D and B end the power too, and let go of a caught ball. P changes nothing else.
- The exit stays open until the round ends or the craft is lost.
- Only `Play` uses random numbers. `Flow` gives it a seed from the clock; tests give a fixed one.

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
  types out its pages, and those of the story, which works the same way.
- The tests don't load the pictures. After changing anything in `src/gfx/`, open the game.

## Audio

- `src/audio/`: `synth.ts` (square waves and noise, nothing else), `effects.ts` (every effect and its
  volume), `tunes.ts` (melodies as `[MIDI note, beats]`, at most three voices) and `audio.ts` (the engine).
- `Play` gets a function to call with the name of a sound, and knows nothing more. Use that for new ones.
- The craft, coloured bricks and metal have one tone each, from one chord. Walls are silent. There is no
  music during play.
- The tunes for `start`, `round` and `bossRound` have to end within `INTRO`. A test checks it.
- `initials` plays while a high score is entered. The attract screens are silent, the demo included.
- Sound starts at the first key press or click, as browsers require. Pausing holds it. M turns it off
  (saved as `bricole.muted`).
- To check levels, render onto an `OfflineAudioContext`: many sounds at once must stay below 1.

## Debugging

- The debug overlay (`src/ui/debug.ts`) is in dev builds only. Its panel is an HTML element beside the
  game, so it hides nothing unless the window is narrow.
  - F1 opens the panel: frames and updates per second, work per frame, round, bricks left to break, power,
    capsule, enemies, and the speed (px per frame) and angle of each ball.
  - F2: no lost craft (`Flow.safe`). The last ball comes back from the bottom, and the boss's shots do nothing.
  - F4: hitboxes. On the craft, the yellow lines are where the angle changes, and below the red line the
    ball is no longer saved.
  - While the panel is open: N and B for the next and previous round (with Shift, five), G for the next
    background, and 1 to 7 drop a capsule (S, C, E, D, L, B, P). N on the title starts a game without the
    story. At the boss, N means that one more hit defeats it.
  - F2, N, B and the capsules make the game a test (`Flow.test`), so that its score is never shared.
- In dev builds, `window.game` is available in the console.
- Production builds leave all of this out. Keep it that way: gate debug features on `import.meta.env.DEV`.

## Build order

The phases are listed in the spec. Work one phase at a time, then **stop so the user can test**.
Don't start the next phase unasked. Update the status line above when a phase is done.
