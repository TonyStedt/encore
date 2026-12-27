# Arcade score server

A Cloudflare Worker with a D1 (SQLite) database that keeps shared high-score
tables for any number of games. Each game has a row in the `games` table with
its own rules (allowed origins, table size, maximum score, score step,
initials pattern, optional details), so adding a game doesn't need a redeploy.

```
GET  /scores/<game>   the top N as [{ "initials": "ACE", "score": 9000 }, ...]
POST /scores/<game>   add { "initials": "ACE", "score": 9000 }
GET  /games           the arcade page's games, each with its top score
```

A game can also keep a short text with each score, such as the route driven.
Give it a `details` rule (a regex, see `games/escapade.sql`) and its entries
carry a `"details"` string both ways. Without the rule there are none.

A game that didn't get an answer sends its score again, so a repeat is answered
with OK but not added. With details, that is any entry identical to one already
in the table. Without them, only one sent within ten minutes of the first, so
that a player can still get the same score twice.

Without it (no `VITE_SCORES_URL`), SORTIE keeps high scores in each player's
browser.

All commands below run from this folder, after `npm install` in the repo root.

## One-time setup

1. Create a free Cloudflare account at https://dash.cloudflare.com/sign-up.
   D1 is part of it, so there's nothing else to sign up for.
2. Log in, then create the database:

   ```bash
   npx wrangler login
   npm run db:create
   ```

   Copy the `database_id` it prints into `wrangler.toml`.
3. Create the tables and add SORTIE:

   ```bash
   npm run db:migrate
   npm run game:add -- games/sortie.sql
   ```

4. Deploy:

   ```bash
   npm run deploy
   ```

   This prints the Worker's URL, e.g. `https://arcade-scores.<you>.workers.dev`.
   SORTIE's endpoint is that URL plus `/scores/sortie`.
5. Set `VITE_SCORES_URL` to that endpoint in SORTIE's build step in
   `.github/workflows/deploy.yml`. The next push to `main` builds the game
   with it.

## Adding another game

Copy `games/sortie.sql` to `games/<game>.sql` and set that game's id and
rules. List every origin the game is served from, then run:

```bash
npm run game:add -- games/<game>.sql
```

The game then uses `https://arcade-scores.<you>.workers.dev/scores/<game>`.
The client is in `shared/src/scores.ts` (background sync, offline queue). See
`games/sortie/src/core/highscores.ts` for how a game uses it.

To change a game's rules, edit its file and run the same command again.

## The arcade's games

The arcade page (`site/`) shows the games in the `listings` table: title, one
line, address, colours, picture, clip and order. To change them, run:

```bash
npm run manage
```

and open http://localhost:8790. This page only runs on your own computer. It
changes the real database through your `wrangler login`, so there is no
password, and the public Worker can only read the list.

- A listing belongs to the game with the same id in the `games` table. Without
  one, the arcade says "No score yet".
- Removing a game takes it off the arcade page. Its scores are kept, and Undo
  puts it back. So does adding a game with the same id.
- `category` (one of the rows in `categories`), `favourite` and `active` are in
  the table, but the arcade and this page don't use them yet.
- A clip is one picture with equal frames in rows, played on the cabinet's
  screen. A picture or clip can be 1.9 MB at most.
- To try things without touching the real list, use `npm run manage:local`.
  It uses the same local database as `npm run dev`.

## Local development

You don't need an account for this:

```bash
npm run db:migrate:local
npm run game:add:local -- games/sortie.sql
npm run dev
```

`npm test` checks the Worker on an in-memory database and needs none of this.

The Worker runs at `http://localhost:8787`. To point the game at it, put
`VITE_SCORES_URL=http://localhost:8787/scores/sortie` in
`games/sortie/.env.local`, then run `npm run dev` there.

## Looking after the tables

Browse or edit the data in the Cloudflare dashboard (Storage & Databases →
D1 → arcade-scores → Console), or from here:

```bash
npx wrangler d1 execute arcade-scores --remote --command "SELECT * FROM scores WHERE game = 'sortie' ORDER BY score DESC LIMIT 20"
npx wrangler d1 execute arcade-scores --remote --command "DELETE FROM scores WHERE id = 123"
```

Schema changes go in a new file in `migrations/` (e.g. `0002_...sql`). Apply
it with `npm run db:migrate`, and do that before deploying a Worker that needs it.

## Limits

- **Free plan:** D1 allows 5 million rows read and 100,000 rows written per
  day. A table fetch reads about 11 rows and a new score writes 1, so
  that's far more than enough. If a limit is ever hit, queries fail until
  00:00 UTC. The game then keeps using its cached table and queues new
  scores.
- **Scores aren't proof of play.** The Worker only checks that an entry
  follows the game's rules. It also allows at most 5 submissions a minute
  per IP. Someone determined can still post a fake but plausible score;
  delete it as shown above.
