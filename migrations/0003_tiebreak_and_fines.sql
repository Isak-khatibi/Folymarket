-- Folymarket: tiebreak votes and fines.
-- Bettors have 24 hours after the deadline to agree on the outcome. If they
-- don't, the tiebreaker decides: for a market the person it's about, for a 1v1
-- challenge a judge picked by the challenger. Everyone who voted differently
-- from the tiebreaker pays a fine (about 50 kr) to those who voted right.

-- The judge of a 1v1 challenge.
ALTER TABLE bets ADD COLUMN judge_id TEXT REFERENCES users (id) ON DELETE SET NULL;
-- Who gave the deciding vote, if the bet was settled by a tiebreak.
ALTER TABLE bets ADD COLUMN decided_by TEXT REFERENCES users (id) ON DELETE SET NULL;

-- Debts now come in two kinds: 'bet' (winnings) and 'fine' (for voting
-- differently from the tiebreaker). The same two people can owe each other
-- both, so the kind is part of the key. SQLite can't change a primary key, so
-- the table is rebuilt.
CREATE TABLE debts_new (
  bet_id TEXT NOT NULL REFERENCES bets (id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'bet' CHECK (kind IN ('bet', 'fine')),
  from_user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  to_user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_at INTEGER,
  PRIMARY KEY (bet_id, kind, from_user, to_user)
);
INSERT INTO debts_new (bet_id, kind, from_user, to_user, amount, paid_at)
  SELECT bet_id, 'bet', from_user, to_user, amount, paid_at FROM debts;
DROP TABLE debts;
ALTER TABLE debts_new RENAME TO debts;
CREATE INDEX debts_from_user_idx ON debts (from_user);
CREATE INDEX debts_to_user_idx ON debts (to_user);
