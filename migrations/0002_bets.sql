-- Folymarket: real-money bets. The app only keeps track of who bet what and who
-- owes whom; friends pay each other outside the app (Swish, cash, ...).
-- All money amounts are whole minor units (öre / cents) so sums are exact.

-- Each group picks the currency its bets are in.
ALTER TABLE groups ADD COLUMN currency TEXT NOT NULL DEFAULT 'SEK'
  CHECK (currency IN ('SEK', 'EUR', 'USD', 'NOK', 'DKK', 'GBP'));

-- Play points are gone: bets are in real money now.
ALTER TABLE group_members DROP COLUMN points;

-- A bet in a group. Two kinds:
--   market:    anyone in the group can put money on YES or NO (a shared pot).
--   challenge: one person challenges one friend (opponent_id) for a fixed amount.
-- Life of a bet:
--   pending   a challenge waiting for the opponent to accept
--   open      taking bets until closes_at, then the bettors vote on the outcome
--   resolved  every bettor voted the same outcome; debts are written
--   cancelled the creator called it off; nobody owes anything
--   declined  the opponent said no to the challenge
CREATE TABLE bets (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('market', 'challenge')),
  question TEXT NOT NULL CHECK (length(question) BETWEEN 1 AND 140),
  created_by TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Who the bet is about (markets only). They can't see it until it's resolved.
  subject_user_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  -- Who was challenged (challenges only).
  opponent_id TEXT REFERENCES users (id) ON DELETE CASCADE,
  closes_at INTEGER NOT NULL,          -- unix seconds: betting stops, voting starts
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('pending', 'open', 'resolved', 'cancelled', 'declined')),
  outcome TEXT CHECK (outcome IN ('yes', 'no')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  resolved_at INTEGER
);
CREATE INDEX bets_group_id_idx ON bets (group_id);
CREATE INDEX bets_status_closes_at_idx ON bets (status, closes_at);

-- Money one person has on one side of a bet. One side per person per bet;
-- betting again on the same side adds to the amount.
CREATE TABLE stakes (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('yes', 'no')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (bet_id, user_id)
);
CREATE INDEX stakes_user_id_idx ON stakes (user_id);

-- After closes_at, every bettor votes on what happened. It resolves only when
-- all votes agree. Votes can be changed until then.
CREATE TABLE votes (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('yes', 'no')),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (bet_id, user_id)
);

-- Who owes whom after a bet resolves. Paid outside the app; either person can
-- tick it as paid.
CREATE TABLE debts (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  from_user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  to_user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_at INTEGER,
  PRIMARY KEY (bet_id, from_user, to_user)
);
CREATE INDEX debts_from_user_idx ON debts (from_user);
CREATE INDEX debts_to_user_idx ON debts (to_user);
