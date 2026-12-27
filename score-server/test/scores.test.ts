/** The Worker, on an in-memory SQLite database made with the real migrations and game rules. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import worker from '../src/index.ts';

const ROOT = new URL('../', import.meta.url);
const ORIGIN = 'https://tonystedt.github.io';
const RUN = { initials: 'TSD', score: 31696270, details: 'RLRL/5/C/17598' };
const ACE = { initials: 'ACE', score: 20910 };

let sqlite: DatabaseSync;

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  for (const folder of ['migrations/', 'games/']) {
    for (const file of readdirSync(new URL(folder, ROOT)).sort()) {
      sqlite.exec(readFileSync(new URL(folder + file, ROOT), 'utf8'));
    }
  }
});

/** The parts of D1 the Worker uses. */
const DB = {
  prepare(sql: string) {
    let values: Record<string, SQLInputValue> | SQLInputValue[] = [];
    const args = () => (Array.isArray(values) ? values : [values]) as SQLInputValue[];
    const statement = {
      bind(...bound: unknown[]) {
        const list = bound as SQLInputValue[];
        // Node takes numbered parameters (?1) by name only.
        values = /\?\d/.test(sql) ? Object.fromEntries(list.map((v, i) => [`?${i + 1}`, v])) : list;
        return statement;
      },
      first: async <T>() => (sqlite.prepare(sql).get(...args()) ?? null) as T | null,
      all: async <T>() => ({ results: sqlite.prepare(sql).all(...args()) as T[] }),
      run: async () => sqlite.prepare(sql).run(...args()),
    };
    return statement;
  },
};

async function post(game: string, entry: object): Promise<number> {
  const request = new Request(`https://scores.test/scores/${game}`, {
    method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  return (await worker.fetch(request, { DB })).status;
}

async function table(game: string): Promise<unknown> {
  return (await worker.fetch(new Request(`https://scores.test/scores/${game}`), { DB })).json();
}

/** Make every score so far this much older. */
function age(time: string): void {
  sqlite.prepare("UPDATE scores SET created_at = datetime(created_at, '-' || ?)").run(time);
}

test('entries are listed best first, and the older of two equal ones leads', async () => {
  await post('sortie', { initials: 'LOW', score: 100 });
  await post('sortie', { initials: 'ONE', score: 500 });
  await post('sortie', { initials: 'TWO', score: 500 });
  assert.deepEqual(await table('sortie'), [
    { initials: 'ONE', score: 500 },
    { initials: 'TWO', score: 500 },
    { initials: 'LOW', score: 100 },
  ]);
});

test('an entry sent again is accepted, so the game stops sending it, but not added', async () => {
  for (const [game, entry] of [['escapade', RUN], ['sortie', ACE]] as const) {
    assert.equal(await post(game, entry), 201);
    assert.equal(await post(game, entry), 201);
    assert.deepEqual(await table(game), [entry]);
  }
});

test('with details, it is the same entry however late it is sent again', async () => {
  await post('escapade', RUN);
  age('30 days');
  await post('escapade', RUN);
  assert.deepEqual(await table('escapade'), [RUN]);
});

test('without details, an equal score counts again after ten minutes', async () => {
  await post('sortie', ACE);
  age('9 minutes');
  await post('sortie', ACE);
  assert.deepEqual(await table('sortie'), [ACE]);
  age('2 minutes');
  await post('sortie', ACE);
  assert.deepEqual(await table('sortie'), [ACE, ACE]);
});

test('entries that differ in anything are all kept', async () => {
  const runs = [
    RUN,
    { ...RUN, initials: 'TSE' },
    { ...RUN, score: RUN.score - 10 },
    { ...RUN, details: 'RLRL/5/C/17599' },
  ];
  for (const run of runs) await post('escapade', run);
  assert.equal(((await table('escapade')) as unknown[]).length, runs.length);

  await post('sortie', ACE);
  await post('sortie', { ...ACE, initials: 'ACF' });
  await post('sortie', { ...ACE, score: ACE.score + 10 });
  assert.equal(((await table('sortie')) as unknown[]).length, 3);
});

test('games do not affect each other', async () => {
  sqlite.exec("UPDATE games SET details = NULL WHERE id = 'escapade'");
  await post('sortie', ACE);
  await post('escapade', ACE);
  assert.deepEqual(await table('sortie'), [ACE]);
  assert.deepEqual(await table('escapade'), [ACE]);
});

test('invalid entries are refused', async () => {
  assert.equal(await post('sortie', { ...ACE, score: 15 }), 400);
  assert.equal(await post('sortie', { ...ACE, initials: 'ace' }), 400);
  assert.equal(await post('escapade', ACE), 400);
  assert.deepEqual(await table('sortie'), []);
});
