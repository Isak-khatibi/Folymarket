-- Folymarket: accounts, login sessions and friend groups.
-- Cloudflare D1 is SQLite. Apply with: npm run db:migrate:local (or :remote)

-- One row per person. They log in with Google, so we store Google's id for them.
CREATE TABLE users (
  id TEXT PRIMARY KEY,                 -- our own random id
  google_id TEXT NOT NULL UNIQUE,      -- Google's "sub" for this account
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- A login. The browser cookie holds a secret token; we only store its SHA-256
-- hash, so a leaked database can't be used to log in as anyone.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,                 -- sha256(token), hex
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL          -- unix seconds
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- Friend groups. You join one with its 6-character invite code.
CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 50),
  invite_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Who is in which group. Each member has their own play points per group.
CREATE TABLE group_members (
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  points INTEGER NOT NULL DEFAULT 1000,
  joined_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user_id_idx ON group_members (user_id);
