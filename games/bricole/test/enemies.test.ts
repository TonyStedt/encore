import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '@encore/shared/rng';
import { BALL, BRICK, CRAFT, ENEMY, FIELD, HATCHES, INTRO } from '../src/core/config.ts';
import type { Controls } from '../src/core/input.ts';
import { SCORES } from '../src/core/scores.ts';
import { Craft } from '../src/entities/craft.ts';
import { Enemies, Enemy } from '../src/entities/enemies.ts';
import { Play } from '../src/play.ts';
import { Bricks } from '../src/world/bricks.ts';
import { ROUNDS } from '../src/world/rounds/index.ts';

const controls = (fire = false): Controls => ({ move: 0, aim: null, pressed: () => fire });
const none = new Bricks([], 1);

/** Whether something of an enemy's size fits all the way down. If not, they wait for the ball to make a hole. */
function hasWayThrough(bricks: Bricks): boolean {
  const seen = new Set<string>();
  const queue: [number, number][] = HATCHES.xs.map((x) => [x + (HATCHES.w - ENEMY.size) / 2, FIELD.top]);
  for (const [x, y] of queue) {
    const inField = x >= FIELD.left && x + ENEMY.size <= FIELD.right && y >= FIELD.top;
    if (!inField || seen.has(`${x},${y}`) || bricks.blocks(x, y, ENEMY.size)) continue;
    if (y > bricks.bottom) return true;
    seen.add(`${x},${y}`);
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return false;
}

/** A game with the ball flying and one enemy in the middle of the free space. */
function meeting(): { play: Play; enemy: Enemy } {
  const play = new Play(1);
  while (play.phase === 'intro') play.update(controls());
  play.update(controls(true));
  const enemy = new Enemy(0, new Rng(1));
  enemy.x = 60;
  enemy.y = 160;
  play.enemies.flying.push(enemy);
  return { play, enemy };
}

test('they are never inside a brick or a wall, and get past any round with a way through', () => {
  ROUNDS.forEach((round, i) => {
    const bricks = new Bricks(round.rows, i + 1);
    const standing = bricks.standing;
    let through = 0;
    for (let seed = 0; seed < 8; seed++) {
      const rng = new Rng(seed);
      const enemy = new Enemy(seed % 2, rng);
      for (let frame = 0; frame < 60 * 90 && !enemy.lost; frame++) {
        enemy.update(bricks, rng);
        if (enemy.entering) continue;
        assert.ok(enemy.x >= FIELD.left && enemy.x + ENEMY.size <= FIELD.right);
        for (const b of standing) {
          const inside =
            enemy.x < b.x + BRICK.w && enemy.x + ENEMY.size > b.x && enemy.y < b.y + BRICK.h && enemy.y + ENEMY.size > b.y;
          assert.ok(!inside, `round ${i + 1}, seed ${seed}, frame ${frame}`);
        }
      }
      if (enemy.lost) through++;
    }
    if (hasWayThrough(bricks)) assert.ok(through >= 4, `round ${i + 1}: only ${through} of 8 got through`);
  });
});

test('one in round 1, two in round 2, then three, from the hatch farthest from the craft', () => {
  for (const [round, most] of [[1, 1], [2, 2], [3, 3], [9, 3]]) {
    const craft = new Craft();
    craft.x = FIELD.left;
    const enemies = new Enemies();
    let seen = 0;
    for (let i = 0; i < ENEMY.first + 3 * ENEMY.every; i++) {
      enemies.update(craft, none, round, true, new Rng(i));
      seen = Math.max(seen, enemies.flying.length);
      for (const enemy of enemies.flying) assert.equal(enemy.hatch, HATCHES.xs.length - 1);
    }
    assert.equal(seen, most);
  }
});

test('they wait for the hatch to open, and none come while the ball rests', () => {
  const craft = new Craft();
  const enemies = new Enemies();
  const rng = new Rng(1);
  for (let i = 0; i < 2 * ENEMY.first; i++) enemies.update(craft, none, 1, false, rng);
  assert.equal(enemies.flying.length, 0);
  while (enemies.flying.length === 0) enemies.update(craft, none, 1, true, rng);
  const [enemy] = enemies.flying;
  const { y } = enemy;
  while (enemies.hatches[enemy.hatch] < HATCHES.opening) {
    assert.equal(enemy.y, y);
    enemies.update(craft, none, 1, true, rng);
  }
  for (let i = 0; i < 120; i++) enemies.update(craft, none, 1, true, rng);
  assert.ok(!enemy.entering);
  assert.deepEqual(enemies.hatches, [0, 0]);
});

test('the ball destroys one and bounces off it', () => {
  const { play, enemy } = meeting();
  const [ball] = play.balls;
  ball.x = enemy.x + 4;
  ball.y = enemy.y + ENEMY.size + 2;
  ball.dirX = 0.6;
  ball.dirY = -0.8;
  const { score } = play;
  for (let i = 0; i < 4; i++) play.update(controls());
  assert.equal(play.enemies.flying.length, 0);
  assert.equal(play.score, score + SCORES.enemy);
  assert.equal(ball.dirY, 0.8);
});

test('the craft and the laser destroy them too', () => {
  const craftCase = meeting();
  craftCase.enemy.x = craftCase.play.craft.x + 8;
  craftCase.enemy.y = CRAFT.y - ENEMY.size + 2;
  craftCase.play.update(controls());
  assert.equal(craftCase.play.score, SCORES.enemy);
  assert.equal(craftCase.play.phase, 'playing', 'without harm to the craft');

  const { play, enemy } = meeting();
  play.beams.flying.push({ x: enemy.x + 5, y: enemy.y + 12 });
  play.update(controls());
  assert.equal(play.score, SCORES.enemy);
  assert.equal(play.beams.flying.length, 0);
});

test('the intro holds the ball, then play begins', () => {
  const play = new Play(1);
  for (let i = 1; i < INTRO.round + INTRO.ready; i++) play.update({ move: 1, aim: null, pressed: () => true });
  assert.equal(play.phase, 'intro');
  const [ball] = play.balls;
  assert.ok(ball.resting);
  assert.equal(ball.x + BALL.size / 2, play.craft.middle + BALL.restOffset);
  play.update(controls());
  play.update(controls(true));
  assert.equal(play.phase, 'playing');
  assert.ok(!ball.resting);
});
