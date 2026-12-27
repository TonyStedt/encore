import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL, FIELD } from '../src/core/config.ts';
import type { Controls } from '../src/core/input.ts';
import { brickScore, extraCraftAt } from '../src/core/scores.ts';
import { Play } from '../src/play.ts';
import { Bricks, silverHits } from '../src/world/bricks.ts';
import { ROUNDS } from '../src/world/rounds/index.ts';

const controls = (aim: number | null, fire = false): Controls => ({ move: 0, aim, pressed: () => fire });

/** Follow the ball, meeting it with a different part of the craft each time. */
function follow(play: Play, frame: number): void {
  const [ball] = play.balls;
  const aim = ball ? ball.x + BALL.size / 2 + ((frame % 27) - 13) : null;
  play.update(controls(aim, true));
  // These tests are about the bricks alone.
  play.capsule = null;
}

test('silver takes more hits every eight rounds, and gold never breaks', () => {
  assert.deepEqual([1, 8, 9, 16, 17, 25, 32].map(silverHits), [2, 2, 3, 3, 4, 5, 5]);
  const bricks = new Bricks(['SX...........'], 1);
  const hitFirst = () => bricks.strike(FIELD.left + 2, FIELD.top + 2, BALL.size);
  assert.equal(hitFirst(), 'hit');
  assert.equal(hitFirst(), 'broke');
  assert.equal(hitFirst(), 'missed');
  for (let i = 0; i < 100; i++) assert.equal(bricks.strike(FIELD.left + 20, FIELD.top + 2, BALL.size), 'hit');
  assert.ok(bricks.cleared, 'only gold is left');
});

test('bad layouts are refused', () => {
  assert.throws(() => new Bricks(['WWW'], 1));
  assert.throws(() => new Bricks(['WWWWWW?WWWWWW'], 1));
});

test('round 1 can be cleared, scores every brick, and is followed by the next', () => {
  const play = new Play(1);
  const total = play.bricks.standing.reduce((sum, brick) => sum + brickScore(brick.kind, 1), 0);
  let frame = 0;
  let destroyed = 0;
  while (play.phase !== 'cleared' && frame < 60 * 60 * 20) {
    const puffs = play.enemies.puffs.length;
    follow(play, frame++);
    if (play.enemies.puffs.length > puffs) destroyed++;
  }
  assert.equal(play.phase, 'cleared');
  assert.equal(play.score - 100 * destroyed, total);
  while (play.round === 1) follow(play, frame++);
  assert.equal(play.phase, 'intro');
  assert.equal(play.bricks.cleared, false);
});

test('three craft, the bricks stay as they were, then game over', () => {
  const play = new Play(1);
  const bricks = play.bricks;
  const reserves: number[] = [];
  for (let i = 0; i < 60 * 120 && play.phase !== 'over'; i++) {
    // Hide in the corner that is farther from the ball.
    const [ball] = play.balls;
    const aim = ball && ball.x < 112 ? FIELD.right : FIELD.left;
    play.update(controls(ball?.resting ? null : aim, true));
    play.capsule = null;
    if (play.reserve !== reserves.at(-1)) reserves.push(play.reserve);
  }
  assert.equal(play.phase, 'over');
  assert.deepEqual(reserves, [2, 1, 0]);
  assert.equal(play.bricks, bricks);
  assert.ok(play.score > 0);
});

test('extra craft at 20,000 and 60,000, then every 60,000', () => {
  assert.deepEqual([0, 1, 2, 3].map(extraCraftAt), [20_000, 60_000, 120_000, 180_000]);
  const play = new Play(1);
  play.addScore(19_990);
  assert.equal(play.reserve, 2);
  play.addScore(10);
  assert.equal(play.reserve, 3);
  play.addScore(100_000);
  assert.equal(play.reserve, 5);
});

test('every brick scores a multiple of 10', () => {
  for (const [i, round] of ROUNDS.entries()) {
    for (const brick of new Bricks(round.rows, i + 1).standing) assert.equal(brickScore(brick.kind, i + 1) % 10, 0);
  }
});
