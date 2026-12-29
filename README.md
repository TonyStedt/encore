# Encore

Browser tributes to 1980s arcade games, written in TypeScript with no game framework. All art, music
and sound are original and made in code.

| Folder | What it is |
| --- | --- |
| [site](site) | The arcade page, where you choose a game: https://tonystedt.github.io/encore/ |
| [games/sortie](games/sortie) | SORTIE, a horizontal-scrolling shooter |
| [games/escapade](games/escapade) | ESCAPADE, a sprite-scaling driving game |
| [games/bricole](games/bricole) | BRICOLE, a ball-and-brick game |
| [shared](shared) | Code the games share: game loop, exit button, fullscreen switch, seeded random numbers, high-score sync, the list of games |
| [score-server](score-server) | Shared high-score tables and the arcade's list of games: a Cloudflare Worker with a D1 database, and the page to manage the list |

## Development

Run `npm install` once in this folder; it covers the arcade page, every game and the score server.

| Command | What it does |
| --- | --- |
| `npm run dev:site` | The arcade page on http://localhost:5175 |
| `npm run dev:sortie` | SORTIE on http://localhost:5173 |
| `npm run dev:escapade` | ESCAPADE on http://localhost:5174 |
| `npm run dev:bricole` | BRICOLE on http://localhost:5176 |
| `npm run manage` | The page to manage the arcade's games on http://localhost:8790. It changes the real list |
| `npm run typecheck` | Checks the types everywhere |
| `npm test` | Runs all the tests |
| `npm run build` | Builds the arcade page and each game into their own `dist/` |

High scores stay in your browser unless a game's `.env.local` sets `VITE_SCORES_URL` (see its
`.env.example`). The arcade page has `VITE_GAMES_URL` in the same way; without it, it shows the
starter games without scores.

## Adding a game

1. Put the game in `games/<game>`, and add its build and copy steps to
   `.github/workflows/deploy.yml`. Show the `ExitButton` (`shared/src/exit.ts`) and the
   `FullscreenSwitch` (`shared/src/fullscreen.ts`) when nobody is playing. Push it to `main`.
2. Give it a high-score table, see [the score server's README](score-server/README.md#adding-another-game).
3. Run `npm run manage`, press "+ Add a game" and use the same id as in step 2.
4. Add it to the starter games too (`site/starter/`, `site/src/starter.ts` and
   `score-server/manage/index.ts`). They are shown when the score server can't be reached.

Changing a title, text, picture, colours or the order, or taking a game off the page, only needs
step 3. The arcade shows the change the next time it is opened.

## Deployment

Every push to `main` builds the arcade page and the games and publishes them to GitHub Pages, each
game in its own folder
(`.github/workflows/deploy.yml`). The repo's Pages source must be "GitHub Actions".

The score server is deployed by hand, see [its README](score-server/README.md).

## License

[MIT](LICENSE)
