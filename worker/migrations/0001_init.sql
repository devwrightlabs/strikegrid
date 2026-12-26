-- StrikeGrid D1 Schema (v1)
-- HELD: Do NOT apply to production D1 without explicit owner approval.

CREATE TABLE IF NOT EXISTS players (
  uid TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  selected_weapon TEXT NOT NULL DEFAULT 'vx47',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leaderboard_stats (
  uid TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  kills INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  rank_points INTEGER NOT NULL DEFAULT 100,
  season TEXT NOT NULL DEFAULT 'S1',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (uid) REFERENCES players(uid)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_rank_points
  ON leaderboard_stats (season, rank_points DESC, kills DESC);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'standard',
  uid TEXT NOT NULL,
  username TEXT NOT NULL,
  team TEXT NOT NULL,
  won INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0,
  shots_fired INTEGER NOT NULL DEFAULT 0,
  shots_hit INTEGER NOT NULL DEFAULT 0,
  top_streak INTEGER NOT NULL DEFAULT 0,
  points_delta INTEGER NOT NULL DEFAULT 0,
  played_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_matches_uid_played
  ON matches (uid, played_at DESC);

CREATE TABLE IF NOT EXISTS daily_blitz (
  uid TEXT NOT NULL,
  blitz_date TEXT NOT NULL,
  best_score INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (uid, blitz_date)
);

CREATE TABLE IF NOT EXISTS shop_orders (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  item_id TEXT NOT NULL,
  pi_amount REAL NOT NULL,
  quote_id TEXT,
  rate_source TEXT NOT NULL,
  pi_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_shop_orders_uid
  ON shop_orders (uid, created_at DESC);
