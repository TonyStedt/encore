import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL, BRICK, CRAFT, FIELD } from '../src/core/config.ts';
import { Ball } from '../src/entities/ball.ts';
import { Craft } from '../src/entities/craft.ts';
import { Bricks } from '../src/world/bricks.ts';

const none = new Bricks([], 1);

const degrees = (ball: Ball) => Math.round((Math.atan2(-ball.dirY, Math.abs(ball.dirX)) * 180) / Math.PI);

/** Drop a ball so that it lands `offset` px from the craft's middle. */
function land(offset: number, speed: number = BALL.minSpeed): Ball {
  const craft = new Craft();
  const ball = new Ball(craft);
  ball.resting = false;
  ball.x = craft.middle + offset - BALL.size / 2;
  ball.y = CRAFT.y - BALL.size - 20;
  ball.dirX = 0;
  ball.dirY = 1;
  ball.speed = speed;
  while (ball.dirY > 0 && !ball.lost) ball.update(craft, none, false);
  return ball;
}

test('the place on the craft decides the angle and the side', () => {
  for (const [offset, angle] of [[2, 65], [7, 45], [14, 30]]) {
    const right = land(offset);
    assert.equal(degrees(right), angle);
    assert.ok(right.dirX > 0);
    const left = land(-offset);
    assert.equal(degrees(left), angle);
    assert.ok(left.dirX < 0);
  }
});

test('the craft catches the ball at every speed, and only where it is', () => {
  for (let speed: number = BALL.minSpeed; speed <= BALL.maxSpeed; speed += BALL.speedStep) {
    assert.ok(!land(0, speed).lost);
    assert.ok(!land(18, speed).lost, 'the edge of the ball is enough');
    assert.ok(land(19, speed).lost);
  }
});

test('a ball rests on the craft until fired, or launches by itself', () => {
  const craft = new Craft();
  const ball = new Ball(craft);
  craft.x = 100;
  ball.update(craft, none, false);
  assert.equal(ball.x, craft.middle + BALL.restOffset - BALL.size / 2);
  for (let i = 0; i < BALL.autoLaunch; i++) ball.update(craft, none, false);
  assert.equal(ball.resting, false);

  const fired = new Ball(craft);
  fired.update(craft, none, true);
  assert.equal(fired.resting, false);
  assert.ok(fired.dirY < 0);
});

test('a long volley stays inside the walls and speeds up to the limit', () => {
  const craft = new Craft();
  const ball = new Ball(craft);
  ball.update(craft, none, true);
  let speed = ball.speed;
  for (let i = 0; i < 60 * 60 * 3; i++) {
    // Follow the ball, hitting it with a different part each time.
    craft.x = ball.x + BALL.size / 2 - craft.w / 2 + ((i % 27) - 13);
    ball.update(craft, none, false);
    assert.ok(!ball.lost);
    assert.ok(ball.x >= FIELD.left && ball.x + BALL.size <= FIELD.right);
    assert.ok(ball.y >= FIELD.top);
    assert.ok(ball.speed >= speed);
    speed = ball.speed;
  }
  assert.equal(speed, BALL.maxSpeed);
});

test('the ball is never inside a brick, at any speed or angle', () => {
  // Gold in every arrangement that could let a ball slip through: corners, seams, slots and pockets.
  const maze = new Bricks(
    [
      '.............',
      'X.X.X.X.X.X.X',
      '.X.X.X.X.X.X.',
      '.............',
      'XX..XXXX..XXX',
      'X..X....X...X',
      'XX..XX.XX..XX',
      '..X.......X..',
    ],
    1,
  );
  const walls = maze.standing;
  for (let speed: number = BALL.minSpeed; speed <= BALL.maxSpeed; speed += BALL.speedStep) {
    for (let angle = 20; angle <= 75; angle += 5) {
      const craft = new Craft();
      const ball = new Ball(craft);
      ball.resting = false;
      ball.speed = speed;
      ball.dirX = Math.cos((angle * Math.PI) / 180);
      ball.dirY = -Math.sin((angle * Math.PI) / 180);
      for (let i = 0; i < 1500; i++) {
        craft.x = ball.x - craft.w / 2 + ((i % 27) - 13);
        ball.update(craft, maze, false);
        const inside = walls.some(
          (b) => ball.x < b.x + BRICK.w && ball.x + BALL.size > b.x && ball.y < b.y + BRICK.h && ball.y + BALL.size > b.y,
        );
        assert.ok(!inside, `speed ${speed}, angle ${angle}, frame ${i}`);
      }
    }
  }
});

test('two bricks hit at once both count, and the ball turns once', () => {
  const bricks = new Bricks(['WWWWWWWWWWWWW'], 1);
  const craft = new Craft();
  const ball = new Ball(craft);
  ball.resting = false;
  // Straight up at the seam between the first two bricks.
  ball.x = FIELD.left + BRICK.w - 2;
  ball.y = FIELD.top + BRICK.h + 1;
  ball.dirX = 0;
  ball.dirY = -1;
  ball.update(craft, bricks, false);
  assert.equal(bricks.standing.length, 11);
  assert.equal(ball.dirY, 1);
});

test('a ball caught in a loop between gold bricks gets out', () => {
  // A closed ring: the direction has to change although nothing ever breaks.
  const ring = new Bricks(['XXXX.........', 'X..X.........', 'X..X.........', 'XXXX.........'], 1);
  const craft = new Craft();
  const ball = new Ball(craft);
  ball.resting = false;
  ball.x = FIELD.left + 24;
  ball.y = FIELD.top + 12;
  ball.dirX = ball.dirY = Math.SQRT1_2;
  const angles = new Set<number>();
  for (let i = 0; i < 2000; i++) {
    ball.update(craft, ring, false);
    angles.add(Math.round((Math.atan2(Math.abs(ball.dirY), Math.abs(ball.dirX)) * 180) / Math.PI));
  }
  assert.ok(angles.size > 3);
  assert.ok(Math.min(...angles) >= BALL.loopTurn.min && Math.max(...angles) <= BALL.loopTurn.max);
});
