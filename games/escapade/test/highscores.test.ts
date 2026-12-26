import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { openHighScores } from '../src/core/highscores.ts';

const URL = 'https://scores.test/scores/escapade';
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

/** As saved in players' browsers: this format and the storage names must keep working. */
const SAVED = '{"score":31696270,"route":[true,false,true,false],"stage":5,"goal":"C","time":17598,"name":"TSD"}';
const ROW = { initials: 'TSD', score: 31696270, details: 'RLRL/5/C/17598' };

test('starts with twenty built-in runs', () => {
  const scores = openHighScores('');
  assert.equal(scores.entries.length, 20);
  assert.equal(scores.top(), 40_000_000);
});

test('reads the queue players already have, and packs the run into details', async () => {
  storage.set('escapade.scores.unsent', `[${SAVED}]`);
  openHighScores(URL);
  await settle();
  assert.deepEqual(posts, [ROW]);
  assert.equal(storage.get('escapade.scores.unsent'), '[]');
});

test('unpacks the shared runs', async () => {
  rows = [ROW, { initials: 'LOW', score: 9_000_000, details: 'L/2/-/900' }, { initials: 'BAD', score: 1, details: 'x' }];
  const scores = openHighScores(URL);
  await settle();
  assert.deepEqual(scores.entries.find((e) => e.name === 'TSD'), JSON.parse(SAVED));
  assert.equal(scores.entries.find((e) => e.name === 'LOW')?.goal, null);
  assert.ok(!scores.entries.some((e) => e.name === 'BAD'));
});

test('runs driven before there was a server are sent once, without the built-in ones', async () => {
  openHighScores('');
  const table = JSON.stringify([JSON.parse(SAVED), ...openHighScores('').entries.slice(0, 3)]);
  storage.clear();
  storage.set('escapade.scores', table);
  openHighScores(URL);
  await settle();
  openHighScores(URL);
  await settle();
  assert.deepEqual(posts, [ROW]);
});

test('test runs are not sent', async () => {
  const scores = openHighScores(URL);
  await settle();
  scores.add(JSON.parse(SAVED), false);
  await settle();
  assert.deepEqual(posts, []);
});
