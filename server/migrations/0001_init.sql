-- Jinglera API schema. Times are milliseconds since epoch. Nothing here holds an email, a token or a cookie in clear.

-- One row per Google account that signed in through the server.
CREATE TABLE users (
  sub         TEXT PRIMARY KEY,          -- Google account id
  email_hash  TEXT NOT NULL,             -- HMAC-SHA256(EMAIL_PEPPER, lowercased email)
  name        TEXT NOT NULL DEFAULT '',  -- display name shown to recipients
  refresh_enc TEXT,                      -- AES-GCM encrypted Google refresh token (NULL = must consent again)
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);
CREATE INDEX users_email ON users(email_hash);

-- Browser sessions: the cookie holds a random id; only its SHA-256 is stored.
CREATE TABLE sessions (
  id_hash    TEXT PRIMARY KEY,
  sub        TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_sub ON sessions(sub);
CREATE INDEX sessions_exp ON sessions(expires_at);

-- Shows sent to a person (by email hash). The file stays in the sender's Drive.
CREATE TABLE inbox (
  id         TEXT PRIMARY KEY,
  to_hash    TEXT NOT NULL,
  from_sub   TEXT NOT NULL,
  from_name  TEXT NOT NULL,
  file_id    TEXT NOT NULL,
  show_name  TEXT NOT NULL,
  message    TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX inbox_to ON inbox(to_hash, expires_at);
CREATE INDEX inbox_exp ON inbox(expires_at);

-- Download links for people without Google. Only the SHA-256 of the link token is stored.
CREATE TABLE links (
  token_hash TEXT PRIMARY KEY,
  from_sub   TEXT NOT NULL,
  file_id    TEXT NOT NULL,
  show_name  TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  downloads  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX links_exp ON links(expires_at);

-- Senders a person has blocked.
CREATE TABLE blocks (
  owner_sub   TEXT NOT NULL,
  blocked_sub TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (owner_sub, blocked_sub)
);

-- Per-user daily counters for limits. Day = UTC date (YYYY-MM-DD).
CREATE TABLE usage (
  sub   TEXT NOT NULL,
  day   TEXT NOT NULL,
  kind  TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (sub, day, kind)
);
