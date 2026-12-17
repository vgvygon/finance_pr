import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { categories } from '../src/api/categories.js';
import type { Budget, BudgetDraft, Category, Transaction, TransactionDraft } from '../src/types.js';
import { schema } from './schema.js';

const transactionColumns =
  'id,description,amount,type,category_id AS categoryId,date,time,created_at AS createdAt';
const budgetColumns = 'id,category_id AS categoryId,month,year,limit_amount AS "limit"';

export class Repository {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    try {
      const version = this.db.prepare('PRAGMA user_version').get()?.user_version;
      // Версия 1 содержала раздельные данные аккаунтов. Её нельзя открыть как общую базу.
      if (version !== 0 && version !== 2)
        throw new Error('Несовместимая база FinTrack. Укажите другой файл DATABASE_PATH.');
      this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
      this.db.exec(schema);
      const insert = this.db.prepare(
        'INSERT OR IGNORE INTO categories(id,name,type) VALUES(?,?,?)',
      );
      for (const category of categories) insert.run(category.id, category.name, category.type);
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  categories() {
    return this.db
      .prepare('SELECT id,name,type FROM categories ORDER BY rowid')
      .all() as unknown as Category[];
  }

  transactions() {
    return this.db
      .prepare(
        `SELECT ${transactionColumns} FROM transactions ORDER BY date DESC, time DESC, created_at DESC`,
      )
      .all() as unknown as Transaction[];
  }

  transaction(id: string) {
    return this.db
      .prepare(`SELECT ${transactionColumns} FROM transactions WHERE id=?`)
      .get(id) as unknown as Transaction | undefined;
  }

  createTransaction(draft: TransactionDraft) {
    // Даже при двух записях за миллисекунду следующая получает более позднюю метку.
    return this.db
      .prepare(
        `INSERT INTO transactions (id, description, amount, type, category_id, date, time, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, MAX(?, COALESCE((SELECT MAX(created_at) FROM transactions), 0) + 1))
       RETURNING ${transactionColumns}`,
      )
      .get(
        randomUUID(),
        draft.description,
        draft.amount,
        draft.type,
        draft.categoryId,
        draft.date,
        draft.time,
        Date.now(),
      ) as unknown as Transaction;
  }

  updateTransaction(id: string, draft: TransactionDraft) {
    return this.db
      .prepare(
        `UPDATE transactions SET description=?, amount=?, type=?, category_id=?, date=?, time=?
       WHERE id=? RETURNING ${transactionColumns}`,
      )
      .get(
        draft.description,
        draft.amount,
        draft.type,
        draft.categoryId,
        draft.date,
        draft.time,
        id,
      ) as unknown as Transaction | undefined;
  }

  deleteTransaction(id: string) {
    return this.db.prepare('DELETE FROM transactions WHERE id=?').run(id).changes;
  }

  budgets() {
    return this.db
      .prepare(`SELECT ${budgetColumns} FROM budgets ORDER BY rowid`)
      .all() as unknown as Budget[];
  }

  saveBudget(draft: BudgetDraft) {
    const id = randomUUID();
    const item = this.db
      .prepare(
        `INSERT INTO budgets (id, category_id, month, year, limit_amount) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(category_id,year,month) DO UPDATE SET limit_amount=excluded.limit_amount
       RETURNING ${budgetColumns}`,
      )
      .get(id, draft.categoryId, draft.month, draft.year, draft.limit) as unknown as Budget;
    return { item, created: item.id === id };
  }

  deleteBudget(id: string) {
    return this.db.prepare('DELETE FROM budgets WHERE id=?').run(id).changes;
  }

  close() {
    this.db.close();
  }
}
