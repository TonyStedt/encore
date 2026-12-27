# Project: BRICOLE, a classic ball-and-brick game (mid-80s arcade tribute)

## Goal
Build a faithful tribute to a classic 1986 ball-and-brick arcade game (referred to
below as "the original"). It should look and play as close to the original as
possible: same screen, same bricks, same capsules, same pacing and difficulty feel.
Recognition matters most here. Anyone who played the original should know what this
is within a second, and find that their old habits still work.

All art, music and audio must be ORIGINAL creations in the authentic mid-80s arcade
style. Do not use or trace ROM graphics, sprite rips, original sound samples or
melodies, or the original game's or publisher's name or logo. The original's names
for its ship, mothership and boss are not used either. Ours are:
- The player's craft: the NAVETTE (French for a shuttle, which goes back and forth).
- The mothership: the AURORE.
- The boss: LE MASQUE.
Title: "BRICOLE" (French for a rebound shot in billiards, and it sounds like "brick").

Values marked (†) are unconfirmed. Check them against footage of the original
before tuning; see "To confirm" at the end.

## What makes it recognizable
Get these right before any extras:
- Upright screen framed by metal pipe walls on the left, top and right, open below.
- Thirteen columns of beveled bricks that cast a shadow on a patterned background.
- A sleek metal craft with glowing red ends, not a plain bar.
- Rolling, lettered capsules that fall from broken bricks.
- Silver bricks that glint when hit, and gold bricks that never break.
- Small spinning enemies that drift in through hatches in the top wall.
- Round 33: a giant face that spits shots.

## Tech stack
- TypeScript (strict), HTML5 Canvas 2D, Web Audio API, Vite. No game framework,
  no runtime dependencies.
- Fixed logical resolution of 224x256, portrait, as on the original hardware (a
  256x224 raster on a rotated monitor). Rendered to an offscreen canvas and
  integer-scaled with nearest-neighbor to fit the window.
- Fixed 60 Hz simulation timestep, decoupled from rendering. The original refreshes
  at 59.2 Hz; ignore the difference. Speeds are in pixels per frame.
- Mouse, keyboard, and optional gamepad. See "Controls".
- Game loop, seeded RNG and score sync come from `@encore/shared`. SORTIE has the
  same screen size, so copy and adapt its scaling, font and synth code where that
  helps, but never import from another game.
- Dev server on port 5176, so it can run next to the other games.

## Architecture
- src/core/     input, scaling, config, scoring table, high scores
- src/gfx/      palette, sprite definitions as code, bitmap font, bricks and their
                shadows, walls, background patterns
- src/audio/    procedural SFX and short melodies; no sample files
- src/world/    brick grid, ball movement and collision, round progression
- src/world/rounds/*.ts   round data only: layout, background, enemy type
- src/entities/ craft, balls, capsules, laser shots, enemies, boss, explosions
- src/ui/       HUD, attract mode, story, round intro, high score entry
- Rounds are written as text, one character per brick and 13 per row, so that a
  layout can be read and edited in the source.
- Game logic uses the seeded RNG only, so demos and runs are reproducible.
- The game talks to a `Controls` interface (sideways movement this frame, plus fire),
  so the attract-mode autopilot can play through it.

## Screen layout
All in pixels. The grid size follows from the screen: 13 x 16 + 2 x 8 = 224.
- HUD: the top 16 lines (†).
- Walls: 8 thick, left, top and right. The playfield inside is 208 wide.
- Bricks: 16x8 each, in 13 columns and up to 18 rows (†), starting right below the
  top wall. Most layouts leave some empty rows at the top.
- Craft: 32x8, or 48x8 when enlarged (†), on a fixed line about 16 above the
  bottom edge (†).
- Ball: about 5x5 (†).
- Two hatches in the top wall let enemies in. An exit in the right wall, level with
  the craft, opens with the B capsule.

## Visual style
- Colors from a limited palette. Each sprite uses at most 7 colors + transparent, as
  on the original's hardware.
- Background: small repeating patterns in dark tones (woven, hexagon, circuit-like,
  and so on, all our own), changing from round to round in a cycle of four (†).
- Bricks, walls, craft and ball cast a hard shadow down and to the right on the
  background. It never falls on top of a brick.
- Bricks have a light top-left and dark bottom-right edge.
- Silver and gold bricks flash with a diagonal glint when hit, and once at the start
  of a round.
- The craft's red ends pulse. It changes shape with a short animation when it
  enlarges, shrinks, or grows its laser guns.
- Capsules look like rolling cylinders: the letter turns as they fall.
- Bitmap font in the classic arcade style (original glyph design).

## HUD
- Top: 1UP score, HIGH SCORE, and 2UP score in a two-player game.
- Bottom left: reserve craft as small icons.
- At the start of each round and each life, "ROUND n" and then "READY" appear in the
  lower part of the playfield.

## Controls
The original has a free-spinning knob and one button. Half a turn takes the craft
across the whole screen. The craft follows the hand directly, with no inertia. This
is what the game stands or falls with.
- Mouse (recommended): relative movement with pointer lock, so the cursor never hits
  the edge of the window. Left button fires. Sensitivity is adjustable and saved.
- Losing pointer lock, which is what Esc does, pauses the game. A click resumes it.
  If the browser refuses pointer lock, follow the cursor's position instead.
- Keyboard: Left/Right or A/D to move, Space to fire, Enter/1 for one player, 2 for
  two players, P/Esc to pause, M to mute. Movement starts slowly enough for a small
  correction and builds up to full speed within a few frames. Make the ramp
  configurable. Shift moves at a steady slow speed.
- Gamepad: the stick sets the speed in proportion, the D-pad works like the keys.
- Mouse, keyboard and gamepad work at the same time, with nothing to choose.
- Fire launches the ball, releases a caught ball, and shoots the laser.

## Ball
- A new ball sits on the craft and moves with it until fired. It launches by itself
  after about 3 seconds (†).
- Walls, bricks and enemies reflect the ball. Off the craft, the angle depends only
  on where the ball lands, never on how fast the craft moves:

| Part of the craft          | Direction (†)                                |
|----------------------------|----------------------------------------------|
| Red end                    | Shallow, about 30° above horizontal          |
| Between end and middle     | About 45°                                    |
| Middle                     | Steep, about 65°                             |

  The left half sends the ball left and the right half sends it right.
- The ball never travels fully horizontally or vertically.
- Speed goes up in steps from 2 to 4.5 px/frame (†). It rises with the number of
  bounces, and jumps the first time the ball reaches the top wall in a life. It goes
  back to the start for each new ball.
- If the ball bounces 40 times without touching the craft or breaking a brick, its
  angle shifts slightly, so it cannot be trapped in a loop between gold bricks (†).
- Move the ball in steps of at most 1 px and test every step, so it can never pass
  through a brick or a corner between two bricks. Two bricks hit at the same moment
  both count, but the ball turns only once.
- A life is lost when the LAST ball falls below the craft.

## Bricks

| Brick      | Letter | Hits to break            | Points            |
|------------|--------|--------------------------|-------------------|
| White      | W      | 1                        | 50                |
| Orange     | O      | 1                        | 60                |
| Light blue | C      | 1                        | 70                |
| Green      | G      | 1                        | 80 (†)            |
| Red        | R      | 1                        | 90 (†)            |
| Blue       | B      | 1                        | 100 (†)           |
| Magenta    | M      | 1                        | 110 (†)           |
| Yellow     | Y      | 1                        | 120 (†)           |
| Silver     | S      | 2, +1 every eight rounds | 50 x round number |
| Gold       | X      | Never breaks             | 0                 |

- `.` is an empty cell.
- Silver takes 2 hits in rounds 1-8, 3 in 9-16, 4 in 17-24 and 5 in 25-32.
- A round is cleared when every brick except the gold ones is gone.

## Capsules
Colored bricks sometimes release a capsule. Silver ones never do (†). It falls
straight down at a constant speed and works when the craft touches it.

| Letter | Color      | Name    | Effect                                                    |
|--------|------------|---------|-----------------------------------------------------------|
| S      | Orange     | Slow    | Slows the ball down. It speeds up again as usual          |
| C      | Green      | Catch   | The ball sticks where it lands. Fire releases it          |
| E      | Blue       | Enlarge | A wider craft                                             |
| D      | Light blue | Divide  | The ball splits into three                                |
| L      | Red        | Laser   | Fire shoots twin beams at bricks and enemies              |
| B      | Magenta    | Break   | Opens the exit in the right wall to the next round        |
| P      | Gray       | Player  | One extra craft                                           |

- Only one capsule falls at a time, and none are released while more than one ball
  is in play (†).
- Catch, Enlarge and Laser replace each other. Catching any other capsule also ends
  the current one, except P (†). Losing a life or clearing the round ends them all.
- The capsule for the power the craft already has is not released.
- B and P are half as likely as the others. P can appear only once per life.
- If the draw gives the same capsule as last time, release a D instead. D is the only
  one that can come twice in a row.
- A caught ball is released by itself after about 3 seconds (†).
- Laser: at most 3 pairs of beams on screen (†). A beam counts as one hit on a silver
  brick and stops at a gold one.
- Each capsule caught scores 1,000. Leaving through the B exit scores 10,000 (†), and
  the bricks left behind score nothing.
- The chance that a brick releases a capsule is a tuning value (†).

## Enemies
- They come in through the hatches at the top, by the hatch farthest from the craft
  (†). At most 1 at a time in round 1, 2 in round 2, and 3 from round 3 (†).
- They sink through gaps in the bricks, feeling their way around them, and then drift
  in loose curves above the craft.
- They cannot hurt the player. The danger is that the ball bounces off them in a new
  direction. The ball, the laser or the craft destroys them for 100 points.
- An enemy that drifts off the bottom is gone, and a new one arrives after a while.
- Four kinds, one per round in a cycle (†). They behave alike and differ in looks. All
  are small spinning solids of our own design, about 16x16, with 8 or more frames:
  a spinning top, a twisted ring, a cluster of beads, and a folding star.

## Rounds
33 rounds, played once from start to finish. The first 32 are bricks, the last is
the boss. The table is a design brief. Give each round the same role as in the
original, but draw the layouts ourselves, cell by cell; do not copy the original's
maps. All of it is (†).

| Round | Name (in the data only) | Brief                                              |
|-------|-------------------------|----------------------------------------------------|
| 1     | Overture                | Six full rows, a color each, silver on top         |
| 2     | Staircase               | Columns growing by one, silver along the bottom    |
| 3     | Shutters                | Rows with gaps between, part of each in gold       |
| 4     | Twin Towers             | Two striped blocks with an open lane between       |
| 5     | Visitor                 | A pixel creature in silver with colored eyes       |
| 6     | Colonnade               | Upright pillars with narrow lanes                  |
| 7     | Lantern                 | A rounded shape with curved color bands            |
| 8     | Outposts                | Scattered gold posts around a small core           |
| 9     | Two Vaults              | Gold cups open at the top, treasure inside         |
| 10    | Sealed Diamond          | A diamond behind a gold wall with one way in       |
| 11    | Frames                  | Silver squares inside each other                   |
| 12    | Pinball                 | Gold ledges at odd heights, bricks in between      |
| 13    | Banners                 | Four hanging striped flags                         |
| 14    | Conveyor                | Long rows joined at alternate ends                 |
| 15    | Butterfly               | A wide symmetric picture, all colors               |
| 16    | Rooftops                | Stacked chevrons                                   |
| 17    | Parasol                 | A dome with a silver handle                        |
| 18    | Cages                   | Columns between gold bars, open below              |
| 19    | Checkpoint              | A solid block with gold corners                    |
| 20    | Sieve                   | A checkerboard with gold in every other row        |
| 21    | Strongbox               | A silver box with a small way in from above        |
| 22    | Ribbons                 | Three wavy bands                                   |
| 23    | Beads                   | Small rings of eight around a gold center          |
| 24    | Hourglass               | Wide, narrow, wide, with a silver waist            |
| 25    | Portcullis              | Gold teeth in front of full rows                   |
| 26    | Spiral                  | One long path winding inward                       |
| 27    | Anchor                  | A heavy silver picture                             |
| 28    | Rain                    | Loose diagonal streaks, hard to finish             |
| 29    | Keyholes                | Two chambers reached by one-brick openings         |
| 30    | Zigzag                  | Steep diagonals from wall to wall                  |
| 31    | Mosaic                  | Every other cell filled, silver and color mixed    |
| 32    | Last Gate               | Rows of silver behind a broken gold line           |
| 33    | Le Masque               | The boss                                           |

- Difficulty comes from the layouts, tougher silver, and faster balls, not from new
  rules. Rounds 1 and 2 should be clearable by a beginner.
- Alternate hard and easy rounds. A tight round is followed by a generous one.
- A test checks every layout: 13 cells per row, known letters, at least one brick that
  breaks, and no such brick completely shut in behind gold.

## The boss, round 33
- No bricks. The boss fills the upper middle: a giant carved theater mask of our own
  design, about 64x96 (†), in stone and metal. The original's is a stone head, so keep
  the sense of an ancient, looming face.
- It opens its mouth and spits up to 3 shots, one after another, aimed at where the
  craft is. When all are gone, it closes its mouth and waits a moment. A shot destroys
  the craft. Shots cannot be destroyed.
- 16 hits with the ball defeat it, at 1,000 points per hit. It flashes at each hit.
- A lost life resets the hit count, so all 16 have to be made with one craft.
- No capsules, no enemies, and no continues here.
- Defeated, it crumbles in strips from the top. The ending follows, and the game is
  over, won.

## Lives and continuing
- 3 craft at the start. Extra craft at 20,000 and 60,000 points, then for every
  60,000 more (†).
- A lost craft breaks up in a short explosion. The round carries on with the bricks
  as they were.
- After game over, a 10-second countdown offers to continue from the start of the same
  round, with 3 new craft and the score back at 0 (†). The finished score is
  entered in the high score table first.
- Two players take turns after each lost craft. Each has their own round, bricks,
  craft and score.

## Scoring (make all values configurable in one table)
Bricks as in the table above. Capsule 1,000, enemy 100, B exit 10,000 (†), boss 1,000
per hit. Every score is a multiple of 10.

## Audio (procedural, original)
- The sound of a mid-80s three-voice chip: square waves, simple envelopes, and noise.
- The bounces are the heart of it. Give the craft, colored bricks, and silver and gold
  bricks one clear, short tone each, so that play makes its own rhythm.
- SFX: laser, enlarge, capsule caught, enemy destroyed, craft lost, extra craft, exit
  opening, boss hit, boss shot, boss defeated.
- Short original melodies: game start, round start, boss round, game over, ending,
  high score entry. No music during play, as in the original.

## Game flow
Attract mode (title -> story -> demo play -> high scores) -> insert coin/press
start -> story, for a new game -> round intro -> play -> game over -> high score
entry -> continue or attract mode.
- Story, a few lines typed out over a starfield: the AURORE is destroyed, one small
  craft escapes, and is caught in a space folded by someone. Any button skips it.
  Write our own text.
- Ending: the fold opens, time runs backwards, and the AURORE is whole again. A last
  line hints that the mask will be back.
- Free play is on by default, as in SORTIE.
- High scores: 10 entries with rank, score, round reached and three initials. "ALL"
  stands for a finished game. Moving the craft picks a letter and fire confirms it.
- Scores persist with localStorage, and through the shared score server when
  `VITE_SCORES_URL` is set. The round goes in the server's `details` field.

## Build order (stop and let me test after each phase)
1. Loop, scaling, walls, background, HUD skeleton. Craft movement with mouse, keyboard
   and gamepad. One ball that bounces off walls and craft.
2. Brick grid, ball collision, silver and gold, shadows and glints, scoring, lives,
   round 1.
3. Capsules: all seven, with the craft's shapes, the laser and the exit.
4. Enemies and hatches. Rounds 2-10, round intro and progression.
5. Rounds 11-32 and the layout test.
6. The boss and the ending.
7. Audio.
8. Attract mode, story, two players, continue, high scores, polish.
9. A debug overlay (F1): FPS, ball speed and angle, round select, capsule on demand,
   no lost balls, hitboxes. In dev builds only.
10. Into the arcade: build and deploy steps, the score server's rules, a picture and
    a clip, and the listing (see the main README).

Spend the time in phase 1. If the craft and the ball don't feel right there, nothing
later will fix it.

## Definition of done
Runs with `npm run dev`. Smooth 60 fps with three balls, lasers and three enemies.
Pixel-crisp at any window size. All 33 rounds can be cleared, with the mouse and with
the keyboard. The ball never passes through a brick or gets stuck for good. No external
asset files required.

## To confirm
These have a source:
- Refresh rate, 3 craft, extra craft at 20,000 and 60,000, continuing allowed, and the
  knob's half turn: hardware and switch settings documented by an emulator project.
- Silver bricks, 1,000 per capsule, the odds of B and P, the D rule, and the boss's 16
  hits and points: an arcade game database.
- The boss's three shots, the 40 bounces, the number of enemies and the choice of
  hatch: a disassembly of a home version. The arcade may differ, so the last three
  are marked (†). Use them as facts, but do not copy any code.

Check these against footage of the arcade version:
- Points for green to yellow. The database lists green 90, red 100, blue 110,
  magenta 120 and yellow 50. The table above uses an even series from 50 to 120.
- Whether silver gets tougher at round 8 or round 9. The two sources can be read
  either way.
- The extra craft after 60,000: every 60,000 from there, or 60,000 apart from 20,000.
- Ball speeds and what raises them, launch angles, and the automatic launch time.
- Capsule frequency, and whether capsules really stop while several balls are in play.
- Sizes and positions of the craft, ball, boss, HUD and first brick row.
- Which background and enemy belongs to which round, and the role of each round.
- What a continue keeps, and whether the B exit scores 10,000.
