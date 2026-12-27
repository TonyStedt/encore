import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipProblem, parseListedGames, textProblem } from '../src/listing.ts';

const TEXT = { title: 'SORTIE', line: 'Fly.', play: 'https://example.com/', colours: ['#c4281c', '#ffc928'] } as const;
const GAME = {
  ...TEXT,
  colours: [...TEXT.colours],
  id: 'sortie',
  picture: 'https://scores.test/p',
  clip: { sheet: 'https://scores.test/c', across: 6, frames: 36, fps: 12 },
  best: { initials: 'TSD', score: 20910 },
};

test('a good listing has no problem', () => {
  assert.equal(textProblem(TEXT), null);
});

test('each broken field is named', () => {
  assert.match(textProblem({ ...TEXT, title: ' ' })!, /title/);
  assert.match(textProblem({ ...TEXT, title: 'THIRTEEN CHAR' })!, /12/);
  assert.match(textProblem({ ...TEXT, title: 'ÅSKA' })!, /A to Z/);
  assert.match(textProblem({ ...TEXT, line: '' })!, /line/);
  assert.match(textProblem({ ...TEXT, line: 'x'.repeat(61) })!, /60/);
  assert.match(textProblem({ ...TEXT, colours: ['red', '#ffffff'] })!, /colours/);
});

test('only web addresses are accepted', () => {
  for (const play of ['', 'sortie/', 'javascript:alert(1)', 'data:text/html,x']) {
    assert.match(textProblem({ ...TEXT, play })!, /address/);
  }
});

test('a clip needs sensible numbers', () => {
  assert.equal(clipProblem({ across: 6, frames: 36, fps: 12 }), null);
  assert.ok(clipProblem({ across: 40, frames: 36, fps: 12 }));
  assert.ok(clipProblem({ across: 6, frames: 0, fps: 12 }));
  assert.ok(clipProblem({ across: 6, frames: 36, fps: 1.5 }));
});

test('a server answer is read, without the entries that break the rules', () => {
  assert.deepEqual(parseListedGames([GAME, { ...GAME, play: 'javascript:1' }, null, 7]), [GAME]);
  assert.deepEqual(parseListedGames([{ ...GAME, clip: null, best: null }]), [{ ...GAME, clip: null, best: null }]);
  assert.equal(parseListedGames({ error: 'x' }), null);
});
