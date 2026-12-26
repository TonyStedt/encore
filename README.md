# Encore

Browser tributes to 1980s arcade games, written in TypeScript with no game framework. All art, music
and sound are original and made in code.

| Folder | What it is |
| --- | --- |
| [games/sortie](games/sortie) | SORTIE, a horizontal-scrolling shooter |
| [games/escapade](games/escapade) | ESCAPADE, a sprite-scaling driving game |
| [shared](shared) | Code the games share: game loop, seeded random numbers, high-score sync |
| [score-server](score-server) | Shared high-score tables: a Cloudflare Worker with a D1 database |

## Development

Run `npm install` once in this folder; it covers every game and the score server.

| Command | What it does |
| --- | --- |
| `npm run dev:sortie` | SORTIE on http://localhost:5173 |
| `npm run dev:escapade` | ESCAPADE on http://localhost:5174 |
| `npm run typecheck` | Checks the types everywhere |
| `npm test` | Runs the tests of the shared code and the games |
| `npm run build` | Builds each game into its own `dist/` |

High scores stay in your browser unless a game's `.env.local` sets `VITE_SCORES_URL` (see its
`.env.example`).

## Deployment

Every push to `main` builds the games and publishes them to GitHub Pages, each in its own folder
(`.github/workflows/deploy.yml`). The repo's Pages source must be "GitHub Actions".

The score server is deployed by hand, see [its README](score-server/README.md).

## License

[MIT](LICENSE)
