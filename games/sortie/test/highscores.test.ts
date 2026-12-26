import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { openHighScores } from '../src/core/highscores.ts';

const URL = 'https://scores.test/scores/sortie';
let storage: Map<string, string>;
let posts: unknown[];
let rows: unknown[];

beforeEach(() => {
  storage = new Map();
  posts = [];
  rows = [];
  const value = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, text: string) => void storage.set(key, text),
  };
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
  globalThis.fetch = async (_url, init) => {
    if (init?.method === 'POST') posts.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(rows));
  };
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

test('starts with ten built-in scores', () => {
  const scores = openHighScores('');
  assert.equal(scores.entries.length, 10);
  assert.equal(scores.top(), 10000);
});

// The names and format below are in players' browsers: they must keep working.
test('reads the table and queue players already have, and sends the queue', async () => {
  storage.set('sortie.highscores', '[{"initials":"TSD","score":20910}]');
  storage.set('sortie.highscores.pending', '[{"initials":"TSD","score":15080}]');
  const scores = openHighScores(URL);
  assert.equal(scores.top(), 20910);
  await settle();
  assert.deepEqual(posts, [{ initials: 'TSD', score: 15080 }]);
  assert.equal(storage.get('sortie.highscores.pending'), '[]');
});

test('scores saved before the server was set up stay in the browser', async () => {
  storage.set('sortie.highscores', '[{"initials":"TSD","score":20910}]');
  openHighScores(URL);
  await settle();
  assert.deepEqual(posts, []);
});

test('ignores rows that are not scores', async () => {
  rows = [{ initials: 'ACE', score: 50000 }, { initials: 'BAD', score: 1.5 }, null];
  const scores = openHighScores(URL);
  await settle();
  assert.deepEqual(scores.entries.slice(0, 2), [
    { initials: 'ACE', score: 50000 },
    { initials: 'SRT', score: 10000 },
  ]);
});
