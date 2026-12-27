/** The Worker, on an in-memory SQLite database made with the real migrations and game rules. */
import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import type { D1Database } from '../src/db.ts';
import worker from '../src/index.ts';
import { openDatabase } from './database.ts';

const ORIGIN = 'https://tonystedt.github.io';
const RUN = { initials: 'TSD', score: 31696270, details: 'RLRL/5/C/17598' };
const ACE = { initials: 'ACE', score: 20910 };

let sqlite: DatabaseSync;
let DB: D1Database;

beforeEach(() => {
  ({ sqlite, DB } = openDatabase());
});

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

test("BRICOLE's entries: three letters, and a round or ALL", async () => {
  const entry = { initials: 'BRI', score: 47120, details: '6' };
  for (const details of ['1', '10', '33', 'ALL']) assert.equal(await post('bricole', { ...entry, details }), 201, details);
  for (const wrong of [{ details: '0' }, { details: '34' }, { details: 'all' }, { initials: 'B-I' }, { score: 5 }]) {
    assert.equal(await post('bricole', { ...entry, ...wrong }), 400, JSON.stringify(wrong));
  }
  assert.equal(((await table('bricole')) as unknown[]).length, 4);
});
