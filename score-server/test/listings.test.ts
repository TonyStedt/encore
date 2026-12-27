/** The arcade page's list: read through the public Worker, changed through the management server. */
import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, test } from 'node:test';
import type { ListedGame } from '@encore/shared/listing';
import { handle, MAX_IMAGE, type StarterGame } from '../manage/handler.ts';
import type { D1Database } from '../src/db.ts';
import worker from '../src/index.ts';
import { openDatabase } from './database.ts';

const LOCAL = 'http://localhost:8790';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const TEXT = { title: 'SORTIE', line: 'Fly.', play: 'https://example.com/', colour1: '#C4281C', colour2: '#ffc928' };
const CLIP = { across: '6', frames: '36', fps: '12' };
const STARTER: StarterGame[] = ['sortie', 'escapade'].map((id) => ({
  id,
  title: id.toUpperCase(),
  line: 'Play.',
  play: 'https://example.com/',
  colours: ['#111111', '#222222'],
  picture: PNG.buffer,
  clip: { sheet: PNG.buffer, across: 6, frames: 36, fps: 12 },
}));

let sqlite: DatabaseSync;
let DB: D1Database;

beforeEach(() => {
  ({ sqlite, DB } = openDatabase());
});

const read = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://scores.test${path}`, init), { DB });
const list = async () => (await (await read('/games')).json()) as ListedGame[];
const ids = async () => (await list()).map((game) => game.id);

function manage(method: string, path: string, body?: BodyInit, headers: HeadersInit = { Origin: LOCAL }, at = LOCAL) {
  return handle(new Request(at + path, { method, body, headers }), DB, STARTER);
}

function form(fields: Record<string, string>, files: Record<string, Uint8Array<ArrayBuffer>> = {}): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  for (const [name, bytes] of Object.entries(files)) data.set(name, new File([bytes], 'image.png'));
  return data;
}

const put = (id: string, fields: Record<string, string>, files?: Record<string, Uint8Array<ArrayBuffer>>) =>
  manage('PUT', `/api/listings/${id}`, form(fields, files));
const problem = async (response: Response) => ((await response.json()) as { error: string }).error;

test('a saved game is on the public list, with its top score', async () => {
  sqlite.exec("INSERT INTO scores (game, initials, score) VALUES ('sortie', 'LOW', 10), ('sortie', 'TSD', 20910)");
  assert.equal((await put('sortie', { ...TEXT, ...CLIP }, { picture: PNG, clip: PNG })).status, 200);
  const [game] = await list();
  assert.equal(game.title, 'SORTIE');
  assert.deepEqual(game.colours, ['#c4281c', '#ffc928']);
  assert.deepEqual(game.best, { initials: 'TSD', score: 20910 });
  assert.match(game.picture, /^https:\/\/scores\.test\/games\/sortie\/picture\?v=\d+$/);
  assert.equal(game.clip?.frames, 36);

  const image = await worker.fetch(new Request(game.picture), { DB });
  assert.equal(image.headers.get('Content-Type'), 'image/png');
  assert.equal(image.headers.get('Access-Control-Allow-Origin'), '*');
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), PNG);
});

test('a game without scores or a clip is listed too', async () => {
  await put('new-game', TEXT, { picture: PNG });
  const [game] = await list();
  assert.equal(game.best, null);
  assert.equal(game.clip, null);
});

test('a change without files keeps the images', async () => {
  await put('sortie', { ...TEXT, ...CLIP }, { picture: PNG, clip: PNG });
  await put('sortie', { ...TEXT, ...CLIP, title: 'SORTIE II', fps: '8' });
  const [game] = await list();
  assert.equal(game.title, 'SORTIE II');
  assert.equal(game.clip?.fps, 8);
  await put('sortie', { ...TEXT, noclip: '1' });
  assert.equal((await list())[0].clip, null);
});

test('a broken form is refused with a reason, and changes nothing', async () => {
  assert.match(await problem(await put('sortie', TEXT)), /picture/);
  assert.match(await problem(await put('sortie', { ...TEXT, play: 'javascript:1' }, { picture: PNG })), /address/);
  assert.match(await problem(await put('sortie', TEXT, { picture: new Uint8Array([60, 115, 118, 103]) })), /PNG/);
  assert.match(await problem(await put('sortie', TEXT, { picture: new Uint8Array(MAX_IMAGE + 1) })), /too big/);
  assert.match(await problem(await put('sortie', TEXT, { picture: PNG, clip: PNG })), /frames/);
  assert.deepEqual(await list(), []);
});

test('the starter games go into an empty list only', async () => {
  assert.equal((await manage('POST', '/api/starter')).status, 200);
  assert.deepEqual(await ids(), ['sortie', 'escapade']);
  assert.equal((await manage('POST', '/api/starter')).status, 400);
});

test('games can be put in another order', async () => {
  await manage('POST', '/api/starter');
  await manage('POST', '/api/order', JSON.stringify(['escapade', 'sortie']));
  assert.deepEqual(await ids(), ['escapade', 'sortie']);
});

test('the last removed game can be put back, and its scores are never touched', async () => {
  sqlite.exec("INSERT INTO scores (game, initials, score) VALUES ('sortie', 'TSD', 20910)");
  await manage('POST', '/api/starter');
  await manage('DELETE', '/api/listings/sortie');
  assert.deepEqual(await ids(), ['escapade']);
  await manage('POST', '/api/listings/sortie/restore');
  assert.deepEqual(await ids(), ['sortie', 'escapade']);

  await manage('DELETE', '/api/listings/sortie');
  await manage('DELETE', '/api/listings/escapade');
  await manage('POST', '/api/listings/sortie/restore');
  assert.deepEqual(await ids(), []);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM scores').get()!.n, 1);
});

test("running a game's rules again leaves its listing alone", async () => {
  await manage('POST', '/api/starter');
  sqlite.exec("INSERT OR REPLACE INTO games (id, origins, max_score) VALUES ('sortie', 'x', 1)");
  assert.deepEqual(await ids(), ['sortie', 'escapade']);
});

test('category, favourite and active have defaults and rules, and a saved change keeps them', async () => {
  await manage('POST', '/api/starter');
  const fields = () => ({
    ...sqlite.prepare("SELECT category, favourite, active FROM listings WHERE id = 'sortie'").get(),
  });
  assert.deepEqual(fields(), { category: null, favourite: 0, active: 1 });

  sqlite.exec("UPDATE listings SET category = 'shooter', favourite = 1, active = 0 WHERE id = 'sortie'");
  assert.equal((await put('sortie', { ...TEXT, noclip: '1' })).status, 200);
  assert.deepEqual(fields(), { category: 'shooter', favourite: 1, active: 0 });

  assert.throws(() => sqlite.exec("UPDATE listings SET category = 'nonsense'"), /FOREIGN KEY/);
  assert.throws(() => sqlite.exec('UPDATE listings SET favourite = 2'), /CHECK/);
  assert.throws(() => sqlite.exec('UPDATE listings SET active = 2'), /CHECK/);
});

test('only the page itself, on this computer, can make changes', async () => {
  assert.equal((await manage('POST', '/api/starter', undefined, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await manage('POST', '/api/starter', undefined, {})).status, 403);
  const online = 'https://arcade-manage.example.workers.dev';
  assert.equal((await manage('GET', '/api/listings', undefined, {}, online)).status, 403);
  assert.equal((await manage('POST', '/api/starter', undefined, { Origin: online }, online)).status, 403);
  assert.deepEqual(await list(), []);
});

test('the public server only reads', async () => {
  for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.equal((await read('/games', { method })).status, 405);
    assert.equal((await read('/games/sortie/picture', { method })).status, 405);
  }
  assert.equal((await read('/api/listings')).status, 404);
  assert.equal((await read('/games/none/picture')).status, 404);
});
