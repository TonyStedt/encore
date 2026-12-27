/**
 * Arcade score server: a Cloudflare Worker with a D1 (SQLite) database,
 * shared by any number of games. Each game is a row in `games` with its own
 * rules, so adding one needs no redeploy (see README.md).
 *
 *   GET  /scores/:game  -> [{ initials, score }, ...]  the top N, best first
 *   POST /scores/:game  <- { initials, score }        add one entry (once, if it is sent again)
 *   GET  /games         -> the arcade page's games, in order, each with its top score
 *   GET  /games/:game/picture|clip  -> an image from that list
 *
 * Entries of a game with a `details` rule also carry a `details` string.
 *
 * The list of games is only read here. It is changed with `npm run manage`.
 */
import type { D1Database } from './db.ts';
import { imageResponse, listGames } from './listings.ts';

interface Env {
  DB: D1Database;
  /** Optional rate-limit binding (see wrangler.toml), applied to POSTs. */
  SUBMIT_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

/** A row of `games` (see migrations/). */
interface Game {
  id: string;
  origins: string;
  table_size: number;
  max_score: number;
  score_step: number;
  initials: string;
  /** Regex for the entries' details, or null if the game has none. */
  details: string | null;
}

interface ScoreEntry {
  initials: string;
  score: number;
  /** Only for games with a `details` rule. */
  details?: string;
}

const ROUTE = /^\/scores\/([a-z0-9-]+)$/;
const IMAGE_ROUTE = /^\/games\/([a-z0-9-]+)\/(picture|clip)$/;
/** The list is public and read-only, so any site may show it. */
const ANYONE = { 'Access-Control-Allow-Origin': '*' };
/** Largest POST body accepted, bytes. */
const MAX_BODY = 200;
/** How long an entry without details counts as the same one sent again (an SQLite time offset). */
const REPEAT_WINDOW = '-10 minutes';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/games' || url.pathname.startsWith('/games/')) return games(request, url, env.DB);
    const match = ROUTE.exec(url.pathname);
    if (!match) return text('Not found', 404, null);
    try {
      const game = await env.DB.prepare('SELECT * FROM games WHERE id = ?').bind(match[1]).first<Game>();
      if (!game) return text('Unknown game', 404, null);
      const origin = request.headers.get('Origin');
      const allowed = game.origins.split(',').map((s) => s.trim());
      const cors = origin && allowed.includes(origin) ? corsHeaders(origin) : null;

      switch (request.method) {
        case 'OPTIONS':
          return new Response(null, { status: cors ? 204 : 403, headers: cors ?? {} });
        case 'GET':
          return json(await topScores(env.DB, game), 200, cors);
        case 'POST': {
          // Browsers always send Origin on a cross-site POST; this keeps other sites out.
          if (!cors) return text('Forbidden', 403, null);
          if (env.SUBMIT_LIMIT) {
            const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
            if (!(await env.SUBMIT_LIMIT.limit({ key: ip })).success) return text('Too many requests', 429, cors);
          }
          const entry = parseEntry(await request.text(), game);
          if (!entry) return text('Invalid entry', 400, cors);
          await addScore(env.DB, game, entry);
          return text('OK', 201, cors);
        }
        default:
          return text('Method not allowed', 405, cors);
      }
    } catch (err) {
      console.error(err);
      return text('Server error', 500, null);
    }
  },
};

/** The arcade page's list, and its images. */
async function games(request: Request, url: URL, db: D1Database): Promise<Response> {
  if (request.method !== 'GET') return text('Method not allowed', 405, ANYONE);
  try {
    if (url.pathname === '/games') return json(await listGames(db, url.origin), 200, ANYONE);
    const match = IMAGE_ROUTE.exec(url.pathname);
    const image = match && (await imageResponse(db, match[1], match[2]));
    if (!image) return text('Not found', 404, ANYONE);
    image.headers.set('Access-Control-Allow-Origin', '*');
    return image;
  } catch (err) {
    console.error(err);
    return text('Server error', 500, ANYONE);
  }
}

/**
 * Add an entry, unless it is one we have already. A game that didn't get our
 * answer sends its entry again, and that must not take a second row. Details
 * tell two runs apart; without them an equal score counts again after a while.
 * It is a single statement, so two copies arriving together can't both get in.
 */
async function addScore(db: D1Database, game: Game, entry: ScoreEntry): Promise<void> {
  await db
    .prepare(
      `INSERT INTO scores (game, initials, score, details)
       SELECT ?1, ?2, ?3, ?4
       WHERE NOT EXISTS (
         SELECT 1 FROM scores
         WHERE game = ?1 AND score = ?3 AND initials = ?2 AND details IS ?4
           AND (?4 IS NOT NULL OR created_at >= datetime('now', ?5))
       )`,
    )
    .bind(game.id, entry.initials, entry.score, entry.details ?? null, REPEAT_WINDOW)
    .run();
}

/** Best first; equal scores keep the order they were set in. */
async function topScores(db: D1Database, game: Game): Promise<ScoreEntry[]> {
  const columns = game.details === null ? 'initials, score' : 'initials, score, details';
  const { results } = await db
    .prepare(`SELECT ${columns} FROM scores WHERE game = ? ORDER BY score DESC, id LIMIT ?`)
    .bind(game.id, game.table_size)
    .all<ScoreEntry>();
  return results;
}

/** The entry in a POST body, if it follows the game's rules. */
function parseEntry(body: string, game: Game): ScoreEntry | null {
  if (body.length > MAX_BODY) return null;
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { initials, score, details } = data as Record<string, unknown>;
  if (typeof initials !== 'string' || !new RegExp(game.initials).test(initials)) return null;
  if (typeof score !== 'number' || !Number.isInteger(score)) return null;
  if (score <= 0 || score > game.max_score || score % game.score_step !== 0) return null;
  if (game.details === null) return { initials, score };
  if (typeof details !== 'string' || !new RegExp(game.details).test(details)) return null;
  return { initials, score, details };
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, cors: Record<string, string> | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function text(body: string, status: number, cors: Record<string, string> | null): Response {
  return new Response(body, { status, headers: { ...cors, 'Content-Type': 'text/plain' } });
}
