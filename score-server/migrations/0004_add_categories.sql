-- The kinds of game a listing can be. Add a kind with an INSERT in a new migration.
CREATE TABLE categories (
  id       TEXT PRIMARY KEY,           -- e.g. 'side-scroller'
  name     TEXT NOT NULL UNIQUE,       -- as shown to people
  position INTEGER NOT NULL            -- order in a menu, lowest first
);

INSERT INTO categories (id, name, position) VALUES
  ('racing',        'Racing',        1),
  ('shooter',       'Shooter',       2),
  ('side-scroller', 'Side scroller', 3),
  ('platformer',    'Platformer',    4),
  ('maze',          'Maze',          5),
  ('puzzle',        'Puzzle',        6),
  ('fighting',      'Fighting',      7),
  ('sports',        'Sports',        8),
  ('action',        'Action',        9);

-- Nothing reads or sets these three yet.
-- NULL: no category chosen.
ALTER TABLE listings ADD COLUMN category TEXT REFERENCES categories (id);
-- 1: marked as a favourite, for everyone who opens the arcade.
ALTER TABLE listings ADD COLUMN favourite INTEGER NOT NULL DEFAULT 0 CHECK (favourite IN (0, 1));
-- 0: hidden from the game selector. Unlike `removed`, a hidden game is never cleared away.
ALTER TABLE listings ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1));
