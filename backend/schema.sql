CREATE TABLE IF NOT EXISTS players (
 id INTEGER PRIMARY KEY,
 credential TEXT UNIQUE NOT NULL,
 alias TEXT NOT NULL,
 created INTEGER NOT NULL,
 last_submit INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS results (
 game INTEGER NOT NULL,
 period TEXT NOT NULL,
 player INTEGER NOT NULL REFERENCES players(id),
 score INTEGER NOT NULL,
 achieved INTEGER NOT NULL,
 PRIMARY KEY(game,period,player)
);
CREATE INDEX IF NOT EXISTS board_order ON results(game,period,score DESC,achieved,player);
CREATE INDEX IF NOT EXISTS player_results ON results(player);
CREATE TABLE IF NOT EXISTS avatars (
 player INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
 image TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
 code TEXT PRIMARY KEY,
 player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 game INTEGER NOT NULL,
 score INTEGER NOT NULL,
 UNIQUE(player,game,score)
);
