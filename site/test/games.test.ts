import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { ListedGame } from '@encore/shared/listing';
import { GameList } from '../src/games.ts';

const game = (id: string): ListedGame => ({
  id,
  title: id.toUpperCase(),
  line: 'Play.',
  play: 'https://example.com/',
  colours: ['#111111', '#222222'],
  picture: 'https://scores.test/p',
  clip: null,
  best: { initials: 'TSD', score: 100 },
});
const STARTER = [game('starter')];
const URL = 'https://scores.test/games';
const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

function serve(body: unknown, status = 200): void {
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
}

function memory() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

test("the server's list is shown, and again on the next visit", async () => {
  const storage = memory();
  const list = new GameList(URL, STARTER, storage);
  assert.deepEqual(list.saved(), STARTER);
  serve([game('one'), game('two')]);
  assert.deepEqual(await list.load(), [game('one'), game('two')]);
  assert.deepEqual(new GameList(URL, STARTER, storage).saved(), [game('one'), game('two')]);
});

test('a server that fails is an error, and the saved list stays', async () => {
  const storage = memory();
  const list = new GameList(URL, STARTER, storage);
  serve([game('one')]);
  await list.load();
  serve('Server error', 500);
  await assert.rejects(list.load());
  serve({ not: 'a list' });
  await assert.rejects(list.load());
  assert.deepEqual(list.saved(), [game('one')]);
});

test('an empty list shows the starter games', async () => {
  serve([]);
  assert.deepEqual(await new GameList(URL, STARTER, memory()).load(), STARTER);
});

test('storage that is blocked, full or broken does no harm', async () => {
  serve([game('one')]);
  const full = { getItem: () => '{broken', setItem: () => { throw new Error('full'); } };
  for (const storage of [null, full]) {
    const list = new GameList(URL, STARTER, storage);
    assert.deepEqual(list.saved(), STARTER);
    assert.deepEqual(await list.load(), [game('one')]);
  }
});

test('without a server there are only the starter games', async () => {
  assert.deepEqual(await new GameList(null, STARTER, memory()).load(), STARTER);
});
