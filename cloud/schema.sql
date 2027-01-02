-- The tables of the hearts and notes Worker. Safe to run again: nothing is dropped.
-- One row per visitor and game: the count is a count of people. `visitor` is a random id a browser made up for itself.
CREATE TABLE IF NOT EXISTS likes (
  game TEXT NOT NULL, visitor TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (game, visitor)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL,
  text TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', game TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '', agent TEXT NOT NULL DEFAULT ''
);
-- The two switches (hearts, notes). No row means on.
CREATE TABLE IF NOT EXISTS switches (name TEXT PRIMARY KEY, value INTEGER NOT NULL) WITHOUT ROWID;
-- For the rate limit. `who` is a hash of an address with the day's salt; a new day throws both the salt and the hashes away.
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS taps (who TEXT NOT NULL, slot TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, slot)) WITHOUT ROWID;
