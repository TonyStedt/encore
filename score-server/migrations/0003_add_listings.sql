-- The arcade page's list of games. Kept apart from `games`, whose rows are
-- replaced whole each time a game's rules are run again. Edited with
-- `npm run manage`, never by the public Worker.
CREATE TABLE listings (
  id       TEXT PRIMARY KEY,           -- the game's id in `games`, if it has scores
  position INTEGER NOT NULL,           -- order on the page, lowest first
  title    TEXT NOT NULL,
  line     TEXT NOT NULL,              -- one line about the game
  play     TEXT NOT NULL,              -- address of the game
  colour1  TEXT NOT NULL,              -- #rrggbb: the cabinet
  colour2  TEXT NOT NULL,              -- #rrggbb: its stripes
  removed  INTEGER NOT NULL DEFAULT 0  -- 1: off the page, but can still be put back
);

-- One picture for each listing, and perhaps a clip: a sheet of frames.
CREATE TABLE listing_images (
  listing TEXT NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  kind    TEXT NOT NULL CHECK (kind IN ('picture', 'clip')),
  type    TEXT NOT NULL,               -- media type
  version INTEGER NOT NULL,            -- part of the URL, so browsers can keep the image for good
  across  INTEGER,                     -- clips only: frames in a full row
  frames  INTEGER,
  fps     INTEGER,
  data    BLOB NOT NULL,
  PRIMARY KEY (listing, kind)
);
