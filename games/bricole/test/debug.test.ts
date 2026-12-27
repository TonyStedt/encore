import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS, SCREEN_H } from '../src/core/config.ts';
import { openHighScores } from '../src/core/highscores.ts';
import type { MenuControls } from '../src/core/input.ts';
import { Flow } from '../src/flow.ts';
import { ballLine, dropCapsule, jump } from '../src/ui/debug.ts';
import { BOSS_ROUND } from '../src/world/rounds/index.ts';

const idle = (fire = false): MenuControls => ({ move: 0, aim: null, held: 0, released: false, pressed: (a) => fire && a === 'fire' });

/** A game started with the debug keys, with the ball in the air. */
function playing(round = 1): Flow {
  const flow = new Flow({ play() {}, stopTune() {}, setPaused() {}, toggleMute: () => false }, openHighScores(), () => 1);
  jump(flow, 1);
  if (round > 1) jump(flow, round - 1);
  while (flow.play!.phase === 'intro') flow.update(idle());
  flow.update(idle(true));
  return flow;
}

test('jumping starts a game in round 1, moves both ways and stays within the rounds', () => {
  const flow = playing();
  assert.equal(flow.play!.round, 1);
  assert.equal(flow.test, true);
  for (const [by, round] of [[1, 2], [5, 7], [-1, 6], [-9, 1], [99, BOSS_ROUND]]) {
    jump(flow, by);
    assert.equal(flow.play!.round, round);
  }
  jump(flow, 1);
  assert.equal(flow.play!.boss!.hits, BOSS.hits - 1);
  jump(flow, -1);
  assert.equal(flow.play!.round, BOSS_ROUND - 1);
});

test('without lost craft, the last ball comes back and an extra one is still lost', () => {
  const flow = playing();
  flow.safe = true;
  flow.play!.take('D');
  const [first, second, third] = flow.play!.balls;
  first.y = second.y = SCREEN_H + 5;
  flow.update(idle());
  assert.deepEqual(flow.play!.balls, [third]);
  third.y = SCREEN_H + 5;
  flow.update(idle());
  assert.equal(flow.play!.phase, 'playing');
  assert.ok(third.dirY < 0 && third.y < SCREEN_H);
  for (let i = 0; i < 6000; i++) flow.update(idle());
  assert.equal(flow.play!.reserve, 2);
});

test('without lost craft, the shots of the boss do nothing', () => {
  const flow = playing(BOSS_ROUND);
  flow.safe = true;
  const { craft, boss } = flow.play!;
  const shot = () => boss!.shots.push({ x: craft.middle, y: craft.y, dx: 0, dy: 0, age: 1 });
  shot();
  flow.update(idle());
  assert.equal(flow.play!.phase, 'playing');
  flow.safe = false;
  flow.update(idle());
  assert.equal(flow.play!.phase, 'wreck');
});

test('a game that was safe for a moment is a test, and a new one is not', () => {
  const flow = playing();
  flow.test = false;
  flow.safe = true;
  flow.update(idle());
  flow.safe = false;
  assert.equal(flow.test, true);
});

test('capsules on demand, but not at the boss', () => {
  const flow = playing();
  dropCapsule(flow, 'L');
  assert.equal(flow.play!.capsule!.kind, 'L');
  const boss = playing(BOSS_ROUND);
  dropCapsule(boss, 'L');
  assert.equal(boss.play!.capsule, null);
});

test('the line about a ball', () => {
  const [ball] = playing().play!.balls;
  Object.assign(ball, { speed: 2.5, dirX: -0.6, dirY: 0.8 });
  assert.equal(ballLine(ball), 'ball 2.50  53° ↙');
});
