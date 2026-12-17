export const schema = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('income','expense'))
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY, description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 200),
  amount INTEGER NOT NULL CHECK(amount > 0), type TEXT NOT NULL CHECK(type IN ('income','expense')),
  category_id TEXT NOT NULL REFERENCES categories(id), date TEXT NOT NULL,
  time TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY, category_id TEXT NOT NULL REFERENCES categories(id),
  month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK(year BETWEEN 1 AND 9999),
  limit_amount INTEGER NOT NULL CHECK(limit_amount > 0),
  UNIQUE(category_id,year,month)
);
CREATE INDEX IF NOT EXISTS transactions_date ON transactions(date,time,created_at);
PRAGMA user_version=2;
`;
