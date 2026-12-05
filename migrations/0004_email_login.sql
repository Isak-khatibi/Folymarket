-- Folymarket: sign up and log in with email + password.
--
-- users.google_id is NOT NULL, and SQLite can't relax that without rebuilding
-- the table (which would cascade-delete everyone's sessions, groups and bets).
-- So people who only use email get a placeholder google_id: 'email:<their id>'.
-- Real Google ids are numbers, so they never clash. If that person later uses
-- "Continue with Google" with the same email, the placeholder is swapped for
-- their real Google id and it's the same account.

-- A password for an account. Only a slow, salted hash is stored (PBKDF2).
CREATE TABLE password_logins (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- A sign-up waiting for its email to be confirmed. The account is only made
-- when the link in the email is used. Like sessions, only sha256(token) is kept.
CREATE TABLE email_signups (
  id TEXT PRIMARY KEY,                 -- sha256(token), hex
  email TEXT NOT NULL,                 -- lower-case
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,         -- unix seconds
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX email_signups_email_idx ON email_signups (email);

-- Looking people up by email when they log in.
CREATE INDEX users_email_idx ON users (lower(email));
