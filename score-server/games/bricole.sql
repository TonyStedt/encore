-- BRICOLE's rules. Safe to re-run after editing (it replaces the row).
-- Initials use the entry screen's letters (src/ui/entry.ts in games/bricole); every score is a
-- multiple of 10 (src/core/scores.ts there). Details are the round reached, or ALL for a finished
-- game (src/core/highscores.ts there).
INSERT OR REPLACE INTO games (id, origins, table_size, max_score, score_step, initials, details)
VALUES (
  'bricole',
  'https://tonystedt.github.io,http://localhost:5176',
  10,
  9999990,
  10,
  '^[A-Z]{3}$',
  '^([1-9]|[12][0-9]|3[0-3]|ALL)$'
);
