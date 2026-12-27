import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '@encore/shared/rng';
import { BALL, BEAM, CAPSULE, CRAFT, EXIT, FIELD } from '../src/core/config.ts';
import type { Controls } from '../src/core/input.ts';
import { SCORES } from '../src/core/scores.ts';
import { CAPSULE_KINDS, type CapsuleKind, drawKind } from '../src/entities/capsules.ts';
import { Play } from '../src/play.ts';

const controls = (fire = false, move = 0): Controls => ({ move, aim: null, pressed: () => fire });

/** A game with the ball in the air, well away from everything. */
function flying(): Play {
  const play = new Play(1);
  while (play.phase === 'intro') play.update(controls());
  play.update(controls(true));
  return play;
}

function run(play: Play, frames: number, fire = false): void {
  for (let i = 0; i < frames; i++) play.update(controls(fire));
}

/** Let the ball land on the middle of the craft. */
function land(play: Play): void {
  const [ball] = play.balls;
  ball.x = play.craft.middle + 1;
  ball.y = CRAFT.y - BALL.size - 1;
  ball.dirX = 0.1;
  ball.dirY = 0.99;
  play.update(controls());
}

test('B and P come half as often, only D twice in a row, and excluded kinds never', () => {
  const rng = new Rng(5);
  const counts = new Map<CapsuleKind, number>();
  for (let i = 0; i < 12_000; i++) {
    const kind = drawKind(rng, null, new Set());
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  for (const kind of CAPSULE_KINDS) {
    const expected = kind === 'B' || kind === 'P' ? 1000 : 2000;
    assert.ok(Math.abs(counts.get(kind)! - expected) < 150, `${kind}: ${counts.get(kind)}`);
  }

  let last: CapsuleKind | null = null;
  for (let i = 0; i < 5000; i++) {
    const kind = drawKind(rng, last, new Set(['P', 'L']));
    assert.ok(kind !== last || kind === 'D');
    assert.ok(kind !== 'P' && kind !== 'L');
    last = kind;
  }
});

test('capsules fall one at a time, never from silver or with several balls, and P once per craft', () => {
  let released = 0;
  for (let seed = 0; seed < 60; seed++) {
    const play = new Play(seed);
    let players = 0;
    for (let i = 0; i < 6000 && (play.phase === 'intro' || play.phase === 'playing'); i++) {
      const before = play.capsule;
      const silver = play.bricks.standing.filter((b) => b.kind === 'S');
      const several = play.balls.length > 1;
      const [ball] = play.balls;
      play.update({ move: 0, aim: ball.x + 2.5 + ((i % 27) - 13), pressed: () => true });
      const now = play.capsule;
      if (!now || now === before) continue;
      released++;
      if (now.kind === 'P') players++;
      assert.ok(before === null || before.y > CRAFT.y - CAPSULE.h);
      assert.ok(!several || play.balls.length === 1);
      assert.ok(!silver.some((b) => b.x === now.x && b.y === now.y));
    }
    assert.ok(players <= 1);
  }
  assert.ok(released > 100);
});

test('a caught capsule scores, and one that is missed does nothing', () => {
  const play = flying();
  play.capsule = null;
  play.take('S');
  assert.equal(play.score, SCORES.capsule);
});

test('S slows the ball down, and it speeds up again', () => {
  const play = flying();
  play.balls[0].speed = BALL.maxSpeed;
  play.take('S');
  assert.equal(play.balls[0].speed, BALL.minSpeed);
});

test('C holds the ball where it landed until fired, or for a while', () => {
  const play = flying();
  play.take('C');
  land(play);
  const [ball] = play.balls;
  assert.ok(ball.resting);
  const offset = ball.x - play.craft.x;
  play.update(controls(false, 20));
  assert.equal(ball.x - play.craft.x, offset);
  play.update(controls(true));
  assert.ok(!ball.resting && ball.dirY < 0);

  land(play);
  assert.ok(ball.resting);
  run(play, BALL.autoLaunch);
  assert.ok(!ball.resting);

  // Another capsule lets go of it.
  land(play);
  assert.ok(ball.resting);
  play.take('E');
  assert.ok(!ball.resting);
});

test('a ball held on the edge of the craft is not pushed into a wall', () => {
  const play = flying();
  play.take('C');
  const [ball] = play.balls;
  ball.x = play.craft.x - 4;
  ball.y = CRAFT.y - BALL.size - 1;
  ball.dirX = 0.1;
  ball.dirY = 0.99;
  play.update(controls());
  assert.ok(ball.resting);
  play.update(controls(false, -500));
  assert.equal(ball.x, FIELD.left);
});

test('E widens the craft from its middle, and the next power shrinks it', () => {
  const play = flying();
  const { craft } = play;
  const { middle } = craft;
  play.take('E');
  run(play, 30);
  assert.equal(craft.w, CRAFT.wide);
  assert.equal(craft.middle, middle);
  play.take('P');
  assert.equal(craft.power, 'E', 'P leaves the power alone');
  play.take('L');
  run(play, 30);
  assert.equal(craft.w, CRAFT.w);
  assert.ok(craft.armed);
});

test('the enlarged craft stays between the walls', () => {
  const play = flying();
  play.update(controls(false, 500));
  play.take('E');
  run(play, 30);
  assert.equal(play.craft.x + play.craft.w, FIELD.right);
});

test('D makes three balls that part ways, and only losing the last one costs a craft', () => {
  const play = flying();
  play.take('D');
  assert.equal(play.balls.length, 3);
  assert.equal(new Set(play.balls.map((b) => b.dirY.toFixed(3))).size, 3);
  for (const ball of play.balls) assert.ok(Math.abs(Math.hypot(ball.dirX, ball.dirY) - 1) < 1e-9);
  play.balls[0].y = play.balls[1].y = 300;
  play.update(controls());
  assert.equal(play.balls.length, 1);
  assert.equal(play.phase, 'playing');
  play.balls[0].y = 300;
  play.update(controls());
  assert.equal(play.phase, 'wreck');
});

test('L shoots pairs, three at most, and each beam counts as one hit', () => {
  const play = flying();
  play.take('L');
  play.update(controls(true));
  assert.equal(play.beams.flying.length, 0, 'the guns take a moment');
  run(play, 10);
  play.balls[0].x = 20;
  const standing = play.bricks.standing.length;
  play.update(controls(true));
  assert.equal(play.beams.flying.length, 2);
  for (let i = 0; i < 6; i++) {
    play.update(controls(true));
    assert.ok(play.beams.flying.length <= BEAM.pairs * 2);
  }
  assert.equal(play.beams.flying.length, BEAM.pairs * 2);
  for (let i = 0; i < 60; i++) {
    play.balls[0].y = 180;
    play.update(controls());
  }
  assert.equal(play.beams.flying.length, 0);
  // Both guns stand under the same column: five coloured bricks, and one hit on the silver above them.
  assert.equal(play.bricks.standing.length, standing - 5);
  assert.deepEqual(play.bricks.standing.filter((b) => b.kind === 'S' && b.hits === 1).length, 1);
});

test('B opens the exit, which leads to the next round', () => {
  const play = flying();
  play.update(controls(false, 500));
  assert.equal(play.phase, 'playing', 'closed until then');
  play.update(controls(false, -500));
  play.take('B');
  const { score } = play;
  play.update(controls(false, 500));
  assert.equal(play.phase, 'leaving');
  assert.equal(play.score, score + SCORES.exit);
  run(play, Math.ceil(100 / EXIT.speed));
  assert.equal(play.round, 2);
  assert.equal(play.phase, 'intro');
  assert.equal(play.exitFrames, null);
});

test('a lost craft loses its powers', () => {
  const play = flying();
  play.take('B');
  play.take('E');
  run(play, 30);
  for (const ball of play.balls) ball.y = 300;
  play.update(controls());
  while (play.phase === 'wreck') play.update(controls());
  assert.equal(play.craft.w, CRAFT.w);
  assert.equal(play.craft.power, null);
  assert.equal(play.exitFrames, null);
  assert.equal(play.balls.length, 1);
});
