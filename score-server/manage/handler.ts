/**
 * The server behind the management page (`npm run manage`). It changes the
 * arcade page's list of games in the same database the scores are in.
 *
 * It has no password because it only ever runs on your own computer: it is
 * never deployed, and it refuses to answer on any other address than localhost.
 *
 *   GET    /api/listings       the list, as the arcade page gets it
 *   PUT    /api/listings/:id   add or change one (a form, see `save`)
 *   DELETE /api/listings/:id   take one off the page
 *   POST   /api/listings/:id/restore
 *   POST   /api/order          the ids in their new order
 *   POST   /api/starter        add the games the site comes with, to an empty list
 */
import { clipProblem, isId, textProblem, type ListingText } from '@encore/shared/listing';
import type { D1Database, D1Statement } from '../src/db.ts';
import { imageResponse, listGames, type ImageKind } from '../src/listings.ts';

export interface StarterGame extends ListingText {
  readonly id: string;
  readonly picture: ArrayBuffer;
  readonly clip: { sheet: ArrayBuffer; across: number; frames: number; fps: number } | null;
}

interface Image {
  readonly kind: ImageKind;
  readonly type: string;
  readonly data: Uint8Array;
  readonly across?: number;
  readonly frames?: number;
  readonly fps?: number;
}

/** D1 rows can be 2 MB; this leaves room for the rest of the row. */
export const MAX_IMAGE = 1_900_000;

/** Something to tell the person at the page. */
class Problem extends Error {}

export async function handle(request: Request, db: D1Database, starter: readonly StarterGame[]): Promise<Response> {
  const url = new URL(request.url);
  if (!isLocal(request, url)) return answer({ error: 'The management page only runs on localhost.' }, 403);
  // Another site open in the same browser could post here too; only this page may make changes.
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) {
    return answer({ error: 'Not from the management page.' }, 403);
  }
  try {
    return (await route(request, url, db, starter)) ?? answer({ error: 'Not found' }, 404);
  } catch (err) {
    if (err instanceof Problem) return answer({ error: err.message }, 400);
    console.error(err);
    return answer({ error: databaseError(err) }, 500);
  }
}

async function route(
  request: Request,
  url: URL,
  db: D1Database,
  starter: readonly StarterGame[],
): Promise<Response | null> {
  const list = async () => answer(await listGames(db, url.origin), 200);
  const [, area, name, id, last] = url.pathname.split('/');
  if (area === 'games' && request.method === 'GET') return imageResponse(db, name, id);
  if (area !== 'api') return null;

  switch (`${request.method} ${name}${id === undefined ? '' : '/:id'}${last === undefined ? '' : `/${last}`}`) {
    case 'GET listings':
      return list();
    case 'PUT listings/:id':
      await save(db, id, await request.formData());
      return list();
    case 'DELETE listings/:id':
      await db.batch([
        // Only the latest one can be put back.
        db.prepare('DELETE FROM listing_images WHERE listing IN (SELECT id FROM listings WHERE removed = 1)'),
        db.prepare('DELETE FROM listings WHERE removed = 1'),
        db.prepare('UPDATE listings SET removed = 1 WHERE id = ?').bind(id),
      ]);
      return list();
    case 'POST listings/:id/restore':
      await db.prepare('UPDATE listings SET removed = 0 WHERE id = ?').bind(id).run();
      return list();
    case 'POST order':
      await reorder(db, await request.json());
      return list();
    case 'POST starter':
      if ((await listGames(db, '')).length) throw new Problem('The list already has games.');
      for (const game of starter) await write(db, game.id, game, starterImages(game));
      return list();
    default:
      return null;
  }
}

/**
 * Save the form for one game: `title`, `line`, `play`, `colour1`, `colour2`,
 * and the files `picture` and `clip`. A file that is left out stays as it is.
 * A clip has `across`, `frames` and `fps`; `noclip` takes it away.
 */
async function save(db: D1Database, id: string, form: FormData): Promise<void> {
  if (!isId(id)) throw new Problem('The id can use a to z, 0 to 9 and dashes.');
  const field = (name: string) => String(form.get(name) ?? '').trim();
  const text: ListingText = {
    title: field('title'),
    line: field('line'),
    play: field('play'),
    colours: [field('colour1').toLowerCase(), field('colour2').toLowerCase()],
  };
  const wrong = textProblem(text);
  if (wrong) throw new Problem(wrong);

  const images: Image[] = [];
  const picture = await readImage(form.get('picture'), 'picture');
  if (picture) images.push({ kind: 'picture', ...picture });
  else if (!(await hasImage(db, id, 'picture'))) throw new Problem('Choose a picture.');

  const without = form.has('noclip');
  const clip = without ? null : await readImage(form.get('clip'), 'clip');
  const numbers = { across: Number(field('across')), frames: Number(field('frames')), fps: Number(field('fps')) };
  const hasClip = !without && (clip !== null || (await hasImage(db, id, 'clip')));
  if (hasClip) {
    const wrongClip = clipProblem(numbers);
    if (wrongClip) throw new Problem(wrongClip);
  }
  if (clip) images.push({ kind: 'clip', ...clip, ...numbers });

  const extra: D1Statement[] = [];
  if (without) extra.push(db.prepare("DELETE FROM listing_images WHERE listing = ? AND kind = 'clip'").bind(id));
  if (hasClip && !clip) {
    extra.push(
      db
        .prepare("UPDATE listing_images SET across = ?, frames = ?, fps = ? WHERE listing = ? AND kind = 'clip'")
        .bind(numbers.across, numbers.frames, numbers.fps, id),
    );
  }
  await write(db, id, text, images, extra);
}

/** Everything about one game in a single batch, so a failed save changes nothing. */
async function write(
  db: D1Database,
  id: string,
  text: ListingText,
  images: readonly Image[],
  extra: readonly D1Statement[] = [],
): Promise<void> {
  const version = Date.now();
  await db.batch([
    db
      .prepare(
        `INSERT INTO listings (id, position, title, line, play, colour1, colour2)
         VALUES (?1, (SELECT COALESCE(MAX(position), 0) + 1 FROM listings), ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (id) DO UPDATE SET
           title = ?2, line = ?3, play = ?4, colour1 = ?5, colour2 = ?6, removed = 0`,
      )
      .bind(id, text.title, text.line, text.play, text.colours[0], text.colours[1]),
    ...images.map((image) =>
      db
        .prepare(
          `INSERT OR REPLACE INTO listing_images (listing, kind, type, version, across, frames, fps, data)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          image.kind,
          image.type,
          version,
          image.across ?? null,
          image.frames ?? null,
          image.fps ?? null,
          image.data,
        ),
    ),
    ...extra,
  ]);
}

async function reorder(db: D1Database, ids: unknown): Promise<void> {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) throw new Problem('Not an order.');
  await db
    .prepare(
      `UPDATE listings SET position = (SELECT key + 1 FROM json_each(?1) WHERE value = listings.id)
       WHERE id IN (SELECT value FROM json_each(?1))`,
    )
    .bind(JSON.stringify(ids))
    .run();
}

function starterImages(game: StarterGame): Image[] {
  const png = (data: ArrayBuffer) => ({ type: 'image/png', data: new Uint8Array(data) });
  const images: Image[] = [{ kind: 'picture', ...png(game.picture) }];
  if (game.clip) {
    const { sheet, across, frames, fps } = game.clip;
    images.push({ kind: 'clip', ...png(sheet), across, frames, fps });
  }
  return images;
}

async function hasImage(db: D1Database, id: string, kind: ImageKind): Promise<boolean> {
  const row = await db.prepare('SELECT 1 AS yes FROM listing_images WHERE listing = ? AND kind = ?').bind(id, kind).first();
  return row !== null;
}

/** An uploaded image, or null if none was chosen. */
async function readImage(file: unknown, name: string): Promise<{ type: string; data: Uint8Array } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_IMAGE) throw new Problem(`The ${name} is too big: 1.9 MB at most.`);
  const data = new Uint8Array(await file.arrayBuffer());
  const type = imageType(data);
  if (!type) throw new Problem(`The ${name} must be a PNG, JPEG or WebP image.`);
  return { type, data };
}

/** Told from the file's first bytes, not its name. */
function imageType(data: Uint8Array): string | null {
  const starts = (bytes: number[], at = 0) => bytes.every((b, i) => data[at + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

/** Both are checked: a hostile site can point its own name at this computer, but can't fake the Host header. */
function isLocal(request: Request, url: URL): boolean {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
  return local.test(url.host) && local.test(request.headers.get('Host') ?? url.host);
}

function databaseError(err: unknown): string {
  const message = String(err);
  if (/no such table/.test(message)) return 'The database has no list of games yet. Run npm run db:migrate first.';
  return 'The database could not be reached. Nothing was changed.';
}

function answer(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
