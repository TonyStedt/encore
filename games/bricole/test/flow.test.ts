import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SoundName, Sounds } from '../src/audio/audio.ts';
import { DEMOS, ENTRY, FLOW, START_CRAFT } from '../src/core/config.ts';
import { openHighScores, parseEntry } from '../src/core/highscores.ts';
import type { Action, MenuControls } from '../src/core/input.ts';
import { Flow, type Mode } from '../src/flow.ts';
import { Play } from '../src/play.ts';
import { Autopilot } from '../src/ui/autopilot.ts';
import { InitialsEntry } from '../src/ui/entry.ts';
import { ENDING, ENDING_FRAMES, STORY, STORY_FRAMES } from '../src/ui/pages.ts';
import { BOSS_ROUND } from '../src/world/rounds/index.ts';

const input = (over: Partial<MenuControls> = {}): MenuControls => ({ move: 0, aim: null, held: 0, released: false, pressed: () => false, ...over });
const press = (action: Action) => input({ pressed: (a) => a === action });

function machine() {
  const heard: SoundName[] = [];
  const sounds: Sounds = { play: (name) => heard.push(name), stopTune() {}, setPaused() {}, toggleMute: () => false };
  const flow = new Flow(sounds, openHighScores(), () => 1);
  const wait = (mode: Mode, limit = 4000) => {
    for (let i = 0; i < limit && flow.mode !== mode; i++) flow.update(input());
    assert.equal(flow.mode, mode);
  };
  const start = (action: Action = 'start') => {
    flow.update(press(action));
    assert.equal(flow.mode, 'story');
    flow.update(press('fire'));
    assert.equal(flow.mode, 'play');
  };
  /** Lose the craft in play, and wait for what comes after the wreck. */
  const lose = () => {
    const play = flow.play!;
    while (play.phase === 'intro') flow.update(input());
    for (const ball of play.balls) {
      ball.resting = false;
      ball.y = 300;
    }
    flow.update(input());
    assert.equal(play.phase, 'wreck');
    while (play.phase === 'wreck') flow.update(input());
  };
  const loseAll = () => {
    flow.play!.reserve = 0;
    lose();
    assert.equal(flow.mode, 'over');
  };
  return { flow, heard, wait, start, lose, loseAll };
}

test('while nobody plays, the screens follow each other in silence', () => {
  const { flow, heard, wait } = machine();
  for (const mode of ['title', 'intro', 'demo', 'scores', 'title'] as const) wait(mode);
  assert.deepEqual(heard, []);
  assert.equal(flow.play, null);
});

test('any attract screen starts a game, with the story first', () => {
  for (const mode of ['title', 'intro', 'demo', 'scores'] as const) {
    const { flow, heard, wait, start } = machine();
    wait(mode);
    start('fire');
    assert.deepEqual(heard, ['start']);
    assert.equal(flow.play!.round, 1);
  }
  const { flow, wait } = machine();
  flow.update(press('start'));
  wait('play', STORY_FRAMES);
});

test('one player keeps the turn after losing a craft', () => {
  const { flow, start, lose } = machine();
  start();
  const { play } = flow;
  lose();
  assert.equal(flow.play, play);
  assert.equal(play!.reserve, START_CRAFT - 2);
});

test('two players take turns, each with their own game', () => {
  const { flow, heard, start, lose } = machine();
  start('start2');
  const first = flow.play!;
  first.addScore(500);
  first.startRound(3);
  lose();
  assert.equal(flow.active, 1);
  assert.equal(heard.at(-1), 'start', 'the second player hears the tune too');
  const second = flow.play!;
  assert.equal(second.round, 1);
  assert.equal(second.score, 0);
  lose();
  assert.equal(flow.play, first);
  assert.equal(first.round, 3);
  assert.equal(first.phase, 'intro');
  assert.equal(first.phaseFrames, 0);
});

test('a player who is out leaves the turns to the other', () => {
  const { flow, wait, start, lose, loseAll } = machine();
  start('start2');
  loseAll();
  wait('continue');
  wait('play');
  assert.equal(flow.active, 1);
  lose();
  assert.equal(flow.active, 1);
  loseAll();
  wait('continue');
  wait('scores');
});

test('continuing: the same round from the start, new craft and no score', () => {
  const { flow, wait, start, loseAll } = machine();
  start();
  flow.play!.startRound(4);
  flow.play!.addScore(100);
  loseAll();
  wait('continue');
  assert.equal(flow.secondsToContinue, 9);
  flow.update(press('fire'));
  assert.equal(flow.mode, 'play');
  assert.equal(flow.play!.round, 4);
  assert.equal(flow.play!.score, 0);
  assert.equal(flow.play!.reserve, START_CRAFT - 1);
});

test('with two players, continuing passes the turn, and the new game waits', () => {
  const { flow, wait, start, lose, loseAll } = machine();
  start('start2');
  flow.play!.startRound(2);
  loseAll();
  wait('continue');
  flow.update(press('start'));
  assert.equal(flow.active, 1);
  lose();
  assert.equal(flow.active, 0);
  assert.equal(flow.play!.round, 2);
});

test('the countdown can be turned down', () => {
  for (const no of [press('pause'), input({ released: true })]) {
    const { flow, wait, start, loseAll } = machine();
    start();
    loseAll();
    wait('continue');
    flow.update(no);
    assert.equal(flow.mode, 'scores');
  }
});

test('a good score is entered before the countdown', () => {
  const { flow, heard, wait, start, loseAll } = machine();
  start();
  flow.play!.startRound(6);
  flow.play!.addScore(47_000);
  loseAll();
  wait('entry');
  assert.equal(heard.at(-1), 'initials');
  for (let i = 0; i < ENTRY.guard; i++) flow.update(press('fire'));
  assert.equal(flow.entry.initials, '');
  flow.update(press('fire'));
  flow.update(input({ move: ENTRY.letterW }));
  flow.update(press('fire'));
  flow.update(press('fire'));
  assert.equal(flow.mode, 'continue');
  assert.equal(flow.newRank, 1);
  assert.deepEqual(flow.highScores.entries[1], { initials: 'ABB', score: 47_000, round: '6' });
  assert.equal(flow.highScores.entries.length, 10);
  assert.equal(flow.highScore, 50_000);
});

test('no continue at the boss', () => {
  const { flow, wait, start, loseAll } = machine();
  start();
  flow.play!.startRound(BOSS_ROUND);
  loseAll();
  flow.players[0].play!.score = 0;
  wait('scores');
});

test('a finished game counts as ALL, and goes on by itself', () => {
  const { flow, wait, start } = machine();
  start();
  const play = flow.play!;
  play.startRound(BOSS_ROUND);
  play.addScore(90_000);
  play.phase = 'won';
  play.phaseFrames = 0;
  flow.update(press('fire'));
  assert.ok(play.phaseFrames < ENDING_FRAMES, 'not right away');
  for (let i = 0; i < FLOW.guard; i++) flow.update(input());
  flow.update(press('fire'));
  assert.equal(play.phaseFrames, ENDING_FRAMES);
  wait('entry');
  wait('scores');
  assert.deepEqual(flow.highScores.entries[0], { initials: 'AAA', score: 90_000, round: 'ALL' });
});

test('entry: a key goes one letter at a time, and the cursor points', () => {
  const entry = new InitialsEntry();
  for (let i = 0; i < 6; i++) entry.update(input({ held: 1, move: 4 }));
  assert.equal(entry.letter, 1);
  for (let i = 0; i < 300; i++) entry.update(input({ held: 1, move: 4 }));
  assert.equal(entry.letter, 25);
  entry.update(input({ aim: 0 }));
  assert.equal(entry.letter, 0);
  entry.update(input({ aim: ENTRY.x + 12 * ENTRY.letterW + 1 }));
  assert.equal(entry.letter, 12);
});

test('only real entries come out of storage or the server', () => {
  const good = { initials: 'ABC', score: 120, round: 'ALL' };
  assert.deepEqual(parseEntry(good), good);
  for (const bad of [null, 'x', { ...good, initials: 'abc' }, { ...good, score: 1.5 }, { ...good, round: '34' }, { ...good, round: 3 }]) {
    assert.equal(parseEntry(bad), null);
  }
});

test('each demo shows some real play', () => {
  for (const { round, seed } of DEMOS) {
    const play = new Play(seed, undefined, round);
    const pilot = new Autopilot();
    let frames = 0;
    for (; frames < FLOW.demo && play.phase !== 'wreck'; frames++) {
      pilot.think(play);
      play.update(pilot);
    }
    assert.ok(frames === FLOW.demo, `round ${round}: ${frames} frames`);
    assert.ok(play.score >= 1000, `round ${round}: ${play.score}`);
  }
});

test('the pages fit the screen', () => {
  for (const line of [...STORY, ...ENDING].flat()) assert.ok(line.length <= 28, line);
});
