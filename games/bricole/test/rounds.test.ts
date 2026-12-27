import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '@encore/shared/rng';
import { BALL, BRICK } from '../src/core/config.ts';
import { Play } from '../src/play.ts';
import { Bricks } from '../src/world/bricks.ts';
import { ROUNDS } from '../src/world/rounds/index.ts';

const EMPTY = '.'.repeat(BRICK.columns);

/** Cells that a ball coming from below can get to, breaking whatever isn't gold. */
function reachable(rows: readonly string[]): Set<string> {
  // A free row below and one above, so that the ball can go round.
  const map = [EMPTY, ...rows, EMPTY];
  const seen = new Set<string>();
  const queue: [number, number][] = [[map.length - 1, 0]];
  for (const [r, c] of queue) {
    const cell = map[r]?.[c];
    if (!cell || cell === 'X' || seen.has(`${r - 1},${c}`)) continue;
    seen.add(`${r - 1},${c}`);
    queue.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]);
  }
  return seen;
}

ROUNDS.forEach((round, i) => {
  test(`round ${i + 1}, ${round.name}: the layout works`, () => {
    // Checks the width and the letters.
    const bricks = new Bricks(round.rows, i + 1);
    assert.ok(!bricks.cleared);
    assert.deepEqual(round.rows.slice(0, 2), [EMPTY, EMPTY], 'enemies need room below the hatches');
    const open = reachable(round.rows);
    round.rows.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        if (cell !== '.' && cell !== 'X') assert.ok(open.has(`${r},${c}`), `${cell} at row ${r}, column ${c} is shut in`);
      });
    });
  });

  test(`round ${i + 1}, ${round.name}: can be cleared with the ball alone`, () => {
    const play = new Play(i + 1);
    play.startRound(i + 1);
    // Meets the ball with a random part of the craft, chosen anew every second.
    const rng = new Rng(i + 1);
    let part = 0;
    let frame = 0;
    for (; play.phase !== 'cleared' && frame < 60 * 60 * 30; frame++) {
      const [ball] = play.balls;
      if (frame % 60 === 0) part = rng.range(-15, 15);
      play.update({ move: 0, aim: ball ? ball.x + BALL.size / 2 + part : null, pressed: () => true });
      play.capsule = null;
    }
    assert.equal(play.phase, 'cleared');
  });
});
