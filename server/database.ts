import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Budget, Category, Transaction } from '../src/types.js';
import { schema } from './schema.js';

export interface User {
  id: string;
  email: string;
}
export interface StoredUser extends User {
  passwordHash: string;
}
const transactionColumns =
  'id,description,amount,type,category_id AS categoryId,date,time,created_at AS createdAt';
const budgetColumns = 'id,category_id AS categoryId,month,year,limit_amount AS "limit"';
export class Repository {
  readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    const version = this.db.prepare('PRAGMA user_version').get()?.user_version;
    if (version !== 0 && version !== 1) {
      this.db.close();
      throw new Error('Unsupported database version');
    }
    this.db.exec(schema);
    this.db.function('casefold', { deterministic: true }, (value) =>
      String(value ?? '').toLocaleLowerCase('ru'),
    );
    const insert = this.db.prepare('INSERT OR IGNORE INTO categories(id,name,type) VALUES(?,?,?)');
    const categories: Category[] = [
      { id: 'food', name: 'Продукты', type: 'expense' },
      { id: 'home', name: 'Дом', type: 'expense' },
      { id: 'transport', name: 'Транспорт', type: 'expense' },
      { id: 'leisure', name: 'Досуг', type: 'expense' },
      { id: 'other', name: 'Другое', type: 'expense' },
      { id: 'salary', name: 'Зарплата', type: 'income' },
      { id: 'freelance', name: 'Подработка', type: 'income' },
    ];
    for (const c of categories) insert.run(c.id, c.name, c.type);
  }
  // SQL columns and constraints define these row types; assertions stay at this boundary.
  all<T>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...params) as unknown as T[];
  }
  one<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
    return this.all<T>(sql, ...params)[0];
  }
  atomic<T>(action: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  categories() {
    return this.all<Category>('SELECT id,name,type FROM categories ORDER BY rowid');
  }
  userByEmail(email: string) {
    return this.one<StoredUser>(
      'SELECT id,email,password_hash AS passwordHash FROM users WHERE email=?',
      email,
    );
  }
  addUser(id: string, email: string, passwordHash: string) {
    this.db.prepare('INSERT INTO users VALUES(?,?,?)').run(id, email, passwordHash);
  }
  session(hash: string, now: number) {
    return this.one<User>(
      'SELECT users.id,users.email FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?',
      hash,
      now,
    );
  }
  addSession(hash: string, user: string, expires: number) {
    this.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash, user, expires);
  }
  deleteSession(hash: string) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash);
  }
  transactions(
    owner: string,
    where = '',
    params: SQLInputValue[] = [],
    order = 'date DESC,time DESC,created_at DESC,rowid ASC',
  ) {
    return this.all<Transaction>(
      'SELECT ' +
        transactionColumns +
        ' FROM transactions WHERE owner_id=?' +
        where +
        ' ORDER BY ' +
        order,
      owner,
      ...params,
    );
  }
  transaction(owner: string, id: string) {
    return this.one<Transaction>(
      'SELECT ' + transactionColumns + ' FROM transactions WHERE owner_id=? AND id=?',
      owner,
      id,
    );
  }
  insertTransaction(owner: string, t: Transaction, ignore = false) {
    return this.db
      .prepare(
        'INSERT ' + (ignore ? 'OR IGNORE ' : '') + 'INTO transactions VALUES(?,?,?,?,?,?,?,?,?)',
      )
      .run(owner, t.id, t.description, t.amount, t.type, t.categoryId, t.date, t.time, t.createdAt)
      .changes;
  }
  updateTransaction(owner: string, t: Transaction) {
    this.db
      .prepare(
        'UPDATE transactions SET description=?,amount=?,type=?,category_id=?,date=?,time=? WHERE owner_id=? AND id=?',
      )
      .run(t.description, t.amount, t.type, t.categoryId, t.date, t.time, owner, t.id);
  }
  deleteTransaction(owner: string, id: string) {
    return this.db.prepare('DELETE FROM transactions WHERE owner_id=? AND id=?').run(owner, id)
      .changes;
  }
  nextCreatedAt(owner: string) {
    const row = this.one<{ latest: number | null }>(
      'SELECT MAX(created_at) AS latest FROM transactions WHERE owner_id=?',
      owner,
    );
    return Math.max(Date.now(), (row?.latest ?? -1) + 1);
  }
  budgets(owner: string) {
    return this.all<Budget>(
      'SELECT ' + budgetColumns + ' FROM budgets WHERE owner_id=? ORDER BY rowid',
      owner,
    );
  }
  budget(owner: string, id: string) {
    return this.one<Budget>(
      'SELECT ' + budgetColumns + ' FROM budgets WHERE owner_id=? AND id=?',
      owner,
      id,
    );
  }
  insertBudget(owner: string, b: Budget, ignore = false) {
    return this.db
      .prepare('INSERT ' + (ignore ? 'OR IGNORE ' : '') + 'INTO budgets VALUES(?,?,?,?,?,?)')
      .run(owner, b.id, b.categoryId, b.month, b.year, b.limit).changes;
  }
  updateBudget(owner: string, b: Budget) {
    this.db
      .prepare('UPDATE budgets SET limit_amount=? WHERE owner_id=? AND id=?')
      .run(b.limit, owner, b.id);
  }
  deleteBudget(owner: string, id: string) {
    return this.db.prepare('DELETE FROM budgets WHERE owner_id=? AND id=?').run(owner, id).changes;
  }
  close() {
    this.db.close();
  }
}
