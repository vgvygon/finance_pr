// Version 1 is installed once. Future migrations must increment user_version.
export const schema = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('income','expense'))
);
CREATE TABLE IF NOT EXISTS transactions (
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL, description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 200),
  amount INTEGER NOT NULL CHECK(amount > 0), type TEXT NOT NULL CHECK(type IN ('income','expense')),
  category_id TEXT NOT NULL REFERENCES categories(id), date TEXT NOT NULL,
  time TEXT, created_at INTEGER, PRIMARY KEY(owner_id,id)
);
CREATE TABLE IF NOT EXISTS budgets (
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL, category_id TEXT NOT NULL REFERENCES categories(id),
  month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK(year BETWEEN 1 AND 9999),
  limit_amount INTEGER NOT NULL CHECK(limit_amount > 0), PRIMARY KEY(owner_id,id),
  UNIQUE(owner_id,category_id,year,month)
);
CREATE INDEX IF NOT EXISTS transactions_owner_date ON transactions(owner_id,date,time,created_at);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
PRAGMA user_version=1;
`;
