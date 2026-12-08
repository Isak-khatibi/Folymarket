-- Folymarket: markets about several people, a shared tiebreak, and notifications.

-- A market can be about more than one person. None of them can see it or bet
-- on it until it's settled. If the bettors don't agree within 24 hours, they
-- break the tie together: the bet is only decided when they all vote the same.
-- (bets.subject_user_id is kept for old data but no longer used.)
CREATE TABLE bet_subjects (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (bet_id, user_id)
);
CREATE INDEX bet_subjects_user_id_idx ON bet_subjects (user_id);

INSERT INTO bet_subjects (bet_id, user_id)
  SELECT id, subject_user_id FROM bets WHERE subject_user_id IS NOT NULL;

-- The tiebreakers' votes: everyone a market is about, or a 1v1's judge. They
-- can change their vote until they all agree; then the bet is decided.
CREATE TABLE tiebreak_votes (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('yes', 'no')),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (bet_id, user_id)
);

-- "Anna made a bet" / "Anna bet 50 kr on YES", for everyone else in the group
-- (except the people a market is about, so it stays secret).
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,  -- who gets it
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- who did it
  kind TEXT NOT NULL CHECK (kind IN ('new_bet', 'stake')),
  side TEXT CHECK (side IN ('yes', 'no')),                          -- stakes only
  amount INTEGER,                                                   -- stakes only
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  read_at INTEGER
);
CREATE INDEX notifications_user_id_idx ON notifications (user_id, created_at);

-- Whether someone also wants these notifications by email. On by default.
ALTER TABLE users ADD COLUMN email_notifications INTEGER NOT NULL DEFAULT 1;
