/** Reading the arcade page's list of games. Changing it is in ../manage. */
import type { ListedGame } from '@encore/shared/listing';
import type { D1Database } from './db.ts';

export type ImageKind = 'picture' | 'clip';

interface ListingRow {
  id: string;
  title: string;
  line: string;
  play: string;
  colour1: string;
  colour2: string;
  picture: number;
  clip: number | null;
  across: number | null;
  frames: number | null;
  fps: number | null;
  /** The top score, from the same row of `scores`. */
  initials: string | null;
  score: number | null;
}

/** Every game on the page in order, with its top score. `base` is where images are served from. */
export async function listGames(db: D1Database, base: string): Promise<ListedGame[]> {
  const { results } = await db
    .prepare(
      `SELECT l.id, l.title, l.line, l.play, l.colour1, l.colour2,
              p.version AS picture, c.version AS clip, c.across, c.frames, c.fps,
              s.initials, s.score
       FROM listings l
       JOIN listing_images p ON p.listing = l.id AND p.kind = 'picture'
       LEFT JOIN listing_images c ON c.listing = l.id AND c.kind = 'clip'
       LEFT JOIN scores s ON s.id = (
         SELECT id FROM scores WHERE game = l.id ORDER BY score DESC, id LIMIT 1
       )
       WHERE l.removed = 0
       ORDER BY l.position, l.id`,
    )
    .all<ListingRow>();
  const url = (id: string, kind: ImageKind, version: number) => `${base}/games/${id}/${kind}?v=${version}`;
  return results.map((row) => ({
    id: row.id,
    title: row.title,
    line: row.line,
    play: row.play,
    colours: [row.colour1, row.colour2],
    picture: url(row.id, 'picture', row.picture),
    clip:
      row.clip === null
        ? null
        : { sheet: url(row.id, 'clip', row.clip), across: row.across!, frames: row.frames!, fps: row.fps! },
    best: row.score === null ? null : { initials: row.initials!, score: row.score },
  }));
}

export async function imageResponse(db: D1Database, id: string, kind: string): Promise<Response | null> {
  const image = await db
    .prepare('SELECT type, data FROM listing_images WHERE listing = ? AND kind = ?')
    .bind(id, kind)
    .first<{ type: string; data: ArrayLike<number> }>();
  if (!image) return null;
  return new Response(new Uint8Array(image.data), {
    headers: {
      'Content-Type': image.type,
      // The URL changes with the image.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
