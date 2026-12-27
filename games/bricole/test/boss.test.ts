import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '@encore/shared/rng';
import { BALL, BOSS, CRAFT, SHOT } from '../src/core/config.ts';
import type { Controls } from '../src/core/input.ts';
import { SCORES } from '../src/core/scores.ts';
import { Play } from '../src/play.ts';
import { pageStart, typedLines } from '../src/ui/typed.ts';
import { HALF_WIDTHS } from '../src/world/mask-shape.ts';
import { BOSS_ROUND, ROUNDS } from '../src/world/rounds/index.ts';

const controls = (aim: number | null = null, fire = false): Controls => ({ move: 0, aim, pressed: () => fire });

function fight(seed = 1): Play {
  const play = new Play(seed);
  play.startRound(BOSS_ROUND);
  while (play.phase === 'intro') play.update(controls());
  play.update(controls(null, true));
  return play;
}

test('the boss comes in round 33, after the last bricks', () => {
  assert.equal(BOSS_ROUND, 33);
  const play = new Play(1);
  play.startRound(ROUNDS.length);
  assert.equal(play.boss, null);
  play.startRound(play.round + 1);
  assert.ok(play.boss);
  assert.equal(play.bricks.standing.length, 0);
});

test('16 hits defeat it, 1,000 points each, then the ending', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const play = fight(seed);
    const rng = new Rng(seed);
    let part = 0;
    let frames = 0;
    for (; play.phase === 'playing' && frames < 60 * 60 * 5; frames++) {
      if (frames % 60 === 0) part = rng.range(-15, 15);
      play.boss!.shots = [];
      play.update(controls(play.balls[0].x + BALL.size / 2 + part));
    }
    assert.equal(play.phase, 'crumble', `seed ${seed}`);
    assert.equal(play.score, BOSS.hits * SCORES.boss);
    for (let i = 0; i < BOSS.crumble; i++) play.update(controls());
    assert.equal(play.phase, 'won');
  }
});

test('the ball is never inside the mask, and one bounce is one hit', () => {
  const middle = BOSS.x + BOSS.w / 2;
  const play = fight();
  const boss = play.boss!;
  for (let frame = 0; frame < 60 * 120 && play.phase === 'playing'; frame++) {
    boss.shots = [];
    // It never falls, so that the ball can come at it from everywhere.
    const { hits } = boss;
    if (hits > 10) boss.hits = 1;
    const before = boss.hits;
    play.update(controls(play.balls[0].x + ((frame % 27) - 13)));
    assert.ok(boss.hits - before <= 1);
    const [ball] = play.balls;
    HALF_WIDTHS.forEach((half, row) => {
      const y = BOSS.y + row;
      const inRow = ball.y < y + 1 && ball.y + BALL.size > y;
      assert.ok(!inRow || ball.x >= middle + half || ball.x + BALL.size <= middle - half, `frame ${frame}`);
    });
  }
});

test('it waits for the ball, then spits three shots at the craft and rests', () => {
  const play = new Play(1);
  play.startRound(BOSS_ROUND);
  while (play.phase === 'intro') play.update(controls());
  const boss = play.boss!;
  for (let i = 0; i < BALL.autoLaunch - 1; i++) play.update(controls());
  assert.equal(boss.mouth, 0);

  let spat = 0;
  let most = 0;
  let previous = 0;
  let closedAgain = false;
  for (let i = 0; i < 1200 && !closedAgain; i++) {
    // Keep the ball out of it, and the craft out of the way.
    play.balls[0].x = 10;
    play.balls[0].y = 150;
    play.balls[0].dirX = 0.1;
    play.balls[0].dirY = -0.1;
    const clear = (x: number) => Math.min(...boss.shots.map((s) => Math.abs(s.x - x)), 500);
    play.update(controls([24, 112, 200].reduce((best, x) => (clear(x) > clear(best) ? x : best))));
    if (boss.shots.length > previous) spat++;
    previous = boss.shots.length;
    most = Math.max(most, previous);
    if (spat > 0 && boss.mouth === 0) closedAgain = true;
  }
  assert.equal(play.phase, 'playing');
  assert.equal(spat, BOSS.shots);
  assert.ok(most <= BOSS.shots);
  assert.ok(closedAgain);
});

test('a shot aims at where the craft is, and destroys it', () => {
  const play = fight();
  const boss = play.boss!;
  play.update(controls(30));
  for (let i = 0; i < 1000 && play.phase === 'playing'; i++) {
    play.balls[0].x = 200;
    play.balls[0].y = 150;
    play.balls[0].dirX = 0.1;
    play.balls[0].dirY = -0.1;
    play.update(controls(30));
  }
  assert.equal(play.phase, 'wreck');
  assert.equal(boss.shots.length, 0);
});

test('a lost craft means starting over with the hits', () => {
  const play = fight();
  play.boss!.hits = 12;
  play.boss!.shots.push({ x: play.craft.x + 10, y: CRAFT.y - SHOT.size, dx: 0, dy: 2, age: 0 });
  play.update(controls());
  assert.equal(play.phase, 'wreck');
  while (play.phase === 'wreck') play.update(controls());
  assert.equal(play.round, BOSS_ROUND);
  assert.equal(play.boss!.hits, 0);
});

test('neither enemies nor capsules come', () => {
  const play = fight();
  for (let frame = 0; frame < 60 * 60 && play.phase === 'playing'; frame++) {
    play.boss!.shots = [];
    play.boss!.hits = 0;
    play.update(controls(play.balls[0].x));
    assert.equal(play.enemies.flying.length, 0);
    assert.equal(play.capsule, null);
  }
});

test('typed text comes a letter at a time, page by page', () => {
  const pages = [['AB', 'C'], ['D']];
  assert.deepEqual(typedLines(pages, 0), ['', '']);
  assert.deepEqual(typedLines(pages, 3), ['A', '']);
  assert.deepEqual(typedLines(pages, 9), ['AB', 'C']);
  const second = pageStart(pages, 1);
  assert.deepEqual(typedLines(pages, second - 1), ['AB', 'C']);
  assert.deepEqual(typedLines(pages, second), ['']);
  assert.deepEqual(typedLines(pages, pageStart(pages, 2)), []);
});
