import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { beforeEach, test } from 'node:test';
import { type BoardOptions, ScoreBoard, ScoreServer, type ScoreSource } from '../src/scores.ts';

interface Entry {
  readonly name: string;
  readonly score: number;
}

const KEY = 'game.scores';
const UNSENT = 'game.unsent';

const parse = (value: unknown): Entry | null => {
  const e = (value ?? {}) as Partial<Entry>;
  return typeof e.name === 'string' && typeof e.score === 'number' ? { name: e.name, score: e.score } : null;
};
const OPTIONS: BoardOptions<Entry> = {
  key: KEY,
  unsentKey: UNSENT,
  size: 3,
  house: [
    { name: 'H30', score: 30 },
    { name: 'H20', score: 20 },
    { name: 'H10', score: 10 },
  ],
  parse,
};
const PLAYED = { ...OPTIONS, played: (e: Entry) => !e.name.startsWith('H') };

let storage: Map<string, string>;
beforeEach(() => {
  storage = new Map();
  setStorage({ getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => void storage.set(key, value) });
});

function setStorage(value: Pick<Storage, 'getItem' | 'setItem'>): void {
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
}
const saved = (key: string): unknown => JSON.parse(storage.get(key) ?? 'null');
const names = (board: ScoreBoard<Entry>) => board.entries.map((e) => e.name);
/** Lets everything in the background finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

/** A server in memory that can be taken offline, or made to wait. */
class FakeServer implements ScoreSource<Entry> {
  online = true;
  /** Takes no entries for now, as when too many are sent in a minute. */
  busy = false;
  rows: Entry[] = [];
  /** Requests wait for these while they are set. */
  holdTop: Promise<void> | null = null;
  holdSubmit: Promise<void> | null = null;

  async top(): Promise<Entry[]> {
    const rows = [...this.rows].sort((a, b) => b.score - a.score);
    await this.holdTop;
    if (!this.online) throw new Error('offline');
    return rows;
  }

  async submit(entry: Entry): Promise<void> {
    if (!this.online || this.busy) throw new Error('try again');
    this.rows.push(entry);
    await this.holdSubmit;
  }
}

function gate(): { promise: Promise<void>; open: () => void } {
  let open = () => {};
  const promise = new Promise<void>((resolve) => (open = resolve));
  return { promise, open };
}

test('a new board shows the house table', () => {
  const board = new ScoreBoard(OPTIONS);
  assert.deepEqual(names(board), ['H30', 'H20', 'H10']);
  assert.equal(board.top(), 30);
});

test('ranks: ties go below, and too low or zero gets no place', () => {
  const board = new ScoreBoard(OPTIONS);
  assert.deepEqual([40, 30, 25, 10, 5, 0].map((score) => board.rank(score)), [0, 1, 1, -1, -1, -1]);
});

test('an added entry gets its place and is there after a reload', () => {
  assert.equal(new ScoreBoard(OPTIONS).add({ name: 'ANN', score: 25 }), 1);
  assert.deepEqual(names(new ScoreBoard(OPTIONS)), ['H30', 'ANN', 'H20']);
  assert.equal(new ScoreBoard(OPTIONS).add({ name: 'LOW', score: 1 }), -1);
});

test('a table handed out does not change afterwards', () => {
  const board = new ScoreBoard(OPTIONS);
  const before = board.entries;
  board.add({ name: 'ANN', score: 25 });
  assert.deepEqual(before.map((e) => e.name), ['H30', 'H20', 'H10']);
});

test('entries made offline are sent in order once the server is back', async () => {
  const server = new FakeServer();
  server.online = false;
  const board = new ScoreBoard(OPTIONS, server);
  board.add({ name: 'ANN', score: 25 });
  board.add({ name: 'BOB', score: 40 });
  await settle();
  assert.deepEqual(names(board), ['BOB', 'H30', 'ANN']);
  assert.equal((saved(UNSENT) as Entry[]).length, 2);

  server.online = true;
  new ScoreBoard(OPTIONS, server); // After a reload.
  await settle();
  assert.deepEqual(server.rows.map((e) => e.name), ['ANN', 'BOB']);
  assert.deepEqual(saved(UNSENT), []);
});

test('a queue longer than the table survives a reload', async () => {
  const server = new FakeServer();
  server.online = false;
  const board = new ScoreBoard(OPTIONS, server);
  for (let i = 1; i <= 6; i++) board.add({ name: `P${i}`, score: 100 * i });
  await settle();
  server.online = true;
  new ScoreBoard(OPTIONS, server);
  await settle();
  assert.equal(server.rows.length, 6);
});

test('the shared table is merged with unsent entries and the house table', async () => {
  const server = new FakeServer();
  server.rows = [
    { name: 'SRV', score: 50 },
    { name: 'TIE', score: 30 },
  ];
  const board = new ScoreBoard(OPTIONS, server);
  await settle();
  assert.deepEqual(names(board), ['SRV', 'TIE', 'H30']);
  assert.deepEqual(saved(KEY), board.entries);
});

test('an entry the server is too busy for stays in the table, and is sent later', async () => {
  const server = new FakeServer();
  server.busy = true;
  const board = new ScoreBoard(OPTIONS, server);
  board.add({ name: 'ANN', score: 25 });
  await settle();
  board.refresh();
  await settle();
  assert.deepEqual(names(board), ['H30', 'ANN', 'H20']);

  server.busy = false;
  board.refresh();
  await settle();
  assert.deepEqual(server.rows, [{ name: 'ANN', score: 25 }]);
});

test('an entry is not shown twice when a refresh comes while it is being sent', async () => {
  const server = new FakeServer();
  const board = new ScoreBoard(OPTIONS, server);
  await settle();
  const sending = gate();
  server.holdSubmit = sending.promise;
  board.add({ name: 'ANN', score: 25 });
  board.refresh();
  await settle();
  sending.open();
  await settle();
  assert.deepEqual(names(board), ['H30', 'ANN', 'H20']);
  assert.equal(server.rows.length, 1);
});

test('a table fetched before an entry was added does not replace it', async () => {
  const server = new FakeServer();
  const fetching = gate();
  server.holdTop = fetching.promise;
  const board = new ScoreBoard(OPTIONS, server);
  await settle();
  board.add({ name: 'ANN', score: 25 });
  fetching.open();
  await settle();
  assert.deepEqual(names(board), ['H30', 'ANN', 'H20']);
});

test('entries that are not shared stay out of the queue', async () => {
  const server = new FakeServer();
  const board = new ScoreBoard(OPTIONS, server);
  await settle();
  assert.equal(board.add({ name: 'TST', score: 25 }, false), 1);
  await settle();
  assert.deepEqual(server.rows, []);
});

test('without a server, entries are queued only for a game with a `played` rule', () => {
  new ScoreBoard(OPTIONS).add({ name: 'ANN', score: 25 });
  assert.equal(saved(UNSENT), null);
  storage.clear();
  new ScoreBoard(PLAYED).add({ name: 'ANN', score: 25 });
  assert.deepEqual(saved(UNSENT), [{ name: 'ANN', score: 25 }]);
});

test('entries from before there was a server are sent once, without the house ones', async () => {
  storage.set(KEY, JSON.stringify([{ name: 'OLD', score: 35 }, ...OPTIONS.house.slice(0, 2)]));
  const server = new FakeServer();
  new ScoreBoard(PLAYED, server);
  await settle();
  new ScoreBoard(PLAYED, server);
  await settle();
  assert.deepEqual(server.rows, [{ name: 'OLD', score: 35 }]);
});

test('damaged storage is ignored, and does not cost the valid entries', () => {
  storage.set(KEY, '{not json');
  assert.deepEqual(names(new ScoreBoard(OPTIONS)), ['H30', 'H20', 'H10']);
  storage.set(KEY, JSON.stringify([{ name: 'ANN', score: 25 }, null, { name: 5 }]));
  assert.deepEqual(names(new ScoreBoard(OPTIONS)), ['ANN']);
});

test('works without storage', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  setStorage({ getItem: blocked, setItem: blocked });
  const board = new ScoreBoard(OPTIONS);
  board.add({ name: 'ANN', score: 25 });
  assert.deepEqual(names(board), ['H30', 'ANN', 'H20']);
});

test('the client: rows both ways, and which answers mean try again', async () => {
  let status = 200;
  let body = '';
  const http = createServer((req, res) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => {
      if (req.method === 'POST') body = data;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(status === 200 ? '[{"initials":"ANN","score":7},{"score":"bad"}]' : '');
    });
  });
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  const client = new ScoreServer<Entry>(`http://127.0.0.1:${(http.address() as AddressInfo).port}/scores/game`, {
    toRow: ({ name, score }) => ({ initials: name, score }),
    fromRow: (row) => {
      const { initials, score } = row as Record<string, unknown>;
      return parse({ name: initials, score });
    },
  });
  try {
    assert.deepEqual(await client.top(), [{ name: 'ANN', score: 7 }]);
    await client.submit({ name: 'BOB', score: 9 });
    assert.deepEqual(JSON.parse(body), { initials: 'BOB', score: 9 });
    status = 400; // Refused as invalid: done with it.
    await client.submit({ name: 'BOB', score: 9 });
    for (status of [403, 404, 429, 500]) await assert.rejects(client.submit({ name: 'BOB', score: 9 }));
    await assert.rejects(client.top());
  } finally {
    http.closeAllConnections();
    http.close();
  }
});
