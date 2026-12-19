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
CREATE TABLE IF NOT EXISTS duels (
 id INTEGER PRIMARY KEY,
 host INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 guest INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 target TEXT NOT NULL REFERENCES challenges(code) ON DELETE CASCADE,
 reply TEXT NOT NULL REFERENCES challenges(code) ON DELETE CASCADE,
 attempt TEXT NOT NULL,
 finished INTEGER NOT NULL,
 UNIQUE(guest,attempt),
 CHECK(host<>guest)
);
CREATE INDEX IF NOT EXISTS duels_host ON duels(host,id DESC);
CREATE INDEX IF NOT EXISTS duels_guest ON duels(guest,id DESC);
