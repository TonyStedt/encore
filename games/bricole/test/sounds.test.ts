import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SoundName } from '../src/audio/audio.ts';
import { type Tune, tuneLength, TUNES } from '../src/audio/tunes.ts';
import { BALL, BOSS, CRAFT, ENEMY, INTRO } from '../src/core/config.ts';
import type { Controls } from '../src/core/input.ts';
import { CAPSULE_KINDS } from '../src/entities/capsules.ts';
import { Play } from '../src/play.ts';
import { BOSS_ROUND } from '../src/world/rounds/index.ts';

const controls = (fire = false, move = 0): Controls => ({ move, aim: null, pressed: () => fire });

/** A game with the ball in the air, and what has been heard since then. */
function listen(round = 1): { play: Play; heard: SoundName[] } {
  const heard: SoundName[] = [];
  const play = new Play(1, (name) => heard.push(name));
  play.startRound(round);
  while (play.phase === 'intro') play.update(controls());
  play.update(controls(true));
  heard.length = 0;
  return { play, heard };
}

test('the voices of a tune are equally long, and there are at most three', () => {
  for (const [name, tune] of Object.entries<Tune>(TUNES)) {
    const beats = tune.parts.map(({ notes }) => notes.reduce((sum, [, n]) => sum + n, 0));
    assert.equal(new Set(beats).size, 1, `${name}: ${beats}`);
    assert.ok(tune.parts.length <= 3);
  }
});

test('the tunes for a round end before the ball can be launched', () => {
  for (const name of ['start', 'round', 'bossRound'] as const) {
    assert.ok(tuneLength(TUNES[name]) <= (INTRO.round + INTRO.ready) / 60, name);
  }
});

test('each kind of round has its tune', () => {
  const heard: SoundName[] = [];
  const play = new Play(1, (name) => heard.push(name));
  play.startRound(2);
  play.startRound(BOSS_ROUND);
  assert.deepEqual(heard, ['start', 'round', 'bossRound']);
});

test('craft, coloured bricks and metal sound different', () => {
  const { play, heard } = listen();
  const [ball] = play.balls;
  ball.x = play.craft.middle;
  ball.y = CRAFT.y - BALL.size - 1;
  ball.dirY = Math.abs(ball.dirY);
  play.update(controls());
  assert.deepEqual(heard, ['craft']);
  play.update(controls());
  assert.deepEqual(heard, ['craft'], 'once per landing');
  heard.length = 0;
  const colored = play.bricks.standing.at(-1)!;
  play.bricks.strike(colored.x + 4, colored.y + 2, 1);
  const silver = play.bricks.standing[0];
  play.bricks.strike(silver.x + 4, silver.y + 2, 1);
  assert.deepEqual(heard, ['brick', 'metal']);
});

test('capsules, the laser, enemies and extra craft', () => {
  const { play, heard } = listen();
  for (const kind of CAPSULE_KINDS) play.take(kind);
  assert.deepEqual(heard, ['capsule', 'capsule', 'enlarge', 'capsule', 'capsule', 'exit', 'extra']);

  const laser = listen();
  laser.play.take('L');
  for (let i = 0; i < 20; i++) laser.play.update(controls());
  for (let i = 0; i < 8; i++) laser.play.update(controls(true));
  assert.equal(laser.heard.filter((name) => name === 'laser').length, 3, 'only when a pair leaves');

  const score = listen();
  score.play.addScore(20_000);
  assert.deepEqual(score.heard, ['extra']);
});

test('losing craft, and game over', () => {
  const { play, heard } = listen();
  play.reserve = 0;
  play.balls[0].y = 300;
  while (play.phase !== 'over') play.update(controls());
  assert.deepEqual(heard, ['lost', 'over']);
});

test('the boss: shots, hits, its fall and the ending', () => {
  const { play, heard } = listen(BOSS_ROUND);
  const boss = play.boss!;
  for (let i = 0; i < 1000 && play.phase === 'playing' && !heard.includes('bossShot'); i++) {
    play.balls[0].x = 10;
    play.balls[0].y = 150;
    play.update(controls());
  }
  assert.deepEqual(heard, ['bossShot']);
  heard.length = 0;
  boss.hits = BOSS.hits - 1;
  boss.strike(BOSS.x + 30, BOSS.y + 40, ENEMY.size);
  while (play.phase !== 'won') play.update(controls());
  assert.deepEqual(heard, ['bossHit', 'bossFall', 'ending']);
});
