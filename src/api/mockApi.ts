import type {
  BudgetDraft,
  Category,
  Database,
  Transaction,
  TransactionDraft,
  TransactionUpdate,
} from '../types';
import { validDate, validTime, validateTransaction } from '../utils/finance';
import { createDemoDatabase } from './seed';

export const STORAGE_KEY = 'fintrack.database.v1';
type StoredTransaction = Omit<Transaction, 'time' | 'createdAt'> &
  Partial<Pick<Transaction, 'time' | 'createdAt'>>;
type StoredDatabase = Omit<Database, 'transactions'> & { transactions: StoredTransaction[] };
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
function category(value: unknown): value is Category {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    value.name.length > 0 &&
    (value.type === 'income' || value.type === 'expense')
  );
}
function transaction(value: unknown): value is StoredTransaction {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.description === 'string' &&
    value.description.trim().length > 0 &&
    value.description.length <= 200 &&
    positive(value.amount) &&
    (value.type === 'income' || value.type === 'expense') &&
    typeof value.categoryId === 'string' &&
    typeof value.date === 'string' &&
    validDate(value.date) &&
    (value.time === undefined || value.time === null || validTime(value.time)) &&
    (value.createdAt === undefined ||
      value.createdAt === null ||
      (typeof value.createdAt === 'number' &&
        Number.isSafeInteger(value.createdAt) &&
        value.createdAt >= 0))
  );
}
function validDatabase(value: unknown): value is StoredDatabase {
  if (
    !record(value) ||
    value.version !== 1 ||
    !Array.isArray(value.categories) ||
    !value.categories.every(category) ||
    !Array.isArray(value.transactions) ||
    !value.transactions.every(transaction) ||
    !Array.isArray(value.budgets)
  )
    return false;
  const categories = value.categories;
  if (
    new Set(categories.map((c) => c.id)).size !== categories.length ||
    new Set(value.transactions.map((t) => t.id)).size !== value.transactions.length
  )
    return false;
  if (
    !value.transactions.every((t) =>
      categories.some((c) => c.id === t.categoryId && c.type === t.type),
    )
  )
    return false;
  if (
    !value.budgets.every(
      (b: unknown) =>
        record(b) &&
        typeof b.id === 'string' &&
        b.id.length > 0 &&
        positive(b.limit) &&
        typeof b.year === 'number' &&
        Number.isInteger(b.year) &&
        b.year >= 1 &&
        b.year <= 9999 &&
        typeof b.month === 'number' &&
        Number.isInteger(b.month) &&
        b.month >= 1 &&
        b.month <= 12 &&
        categories.some((c) => c.id === b.categoryId && c.type === 'expense'),
    )
  )
    return false;
  return (
    new Set(value.budgets.map((b) => b.id)).size === value.budgets.length &&
    new Set(value.budgets.map((b) => [b.categoryId, b.year, b.month].join('/'))).size ===
      value.budgets.length
  );
}
// Storage is injected only for unit tests. All persistence belongs to this API layer.
export function createMockApi(getStorage: () => Storage = () => localStorage, delay = 250) {
  let failNext = false;
  async function wait() {
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (failNext) {
      failNext = false;
      throw new Error('Демонстрационная ошибка mock API. Повторите запрос.');
    }
  }
  function write(database: Database) {
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(database));
    } catch {
      throw new Error(
        'Не удалось сохранить данные. Проверьте доступ к localStorage и свободное место, затем повторите.',
      );
    }
  }
  function read(): Database {
    let raw: string | null;
    try {
      raw = getStorage().getItem(STORAGE_KEY);
    } catch {
      throw new Error(
        'Не удалось прочитать данные. Разрешите localStorage в настройках браузера и повторите.',
      );
    }
    if (raw === null) {
      const database = createDemoDatabase();
      write(database);
      return database;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(
        'Сохранённые данные повреждены. Сохраните резервную копию и исправьте запись fintrack.database.v1 в localStorage.',
      );
    }
    if (!validDatabase(parsed))
      throw new Error(
        'Сохранённые данные имеют неверный формат. Проверьте запись fintrack.database.v1 в localStorage.',
      );
    // Normalize old records in memory; reading never rewrites user storage.
    return {
      ...parsed,
      transactions: parsed.transactions.map((item) => ({
        ...item,
        time: item.time ?? null,
        createdAt: item.createdAt ?? null,
      })),
    };
  }
  function checkDraft(draft: TransactionDraft, database: Database, allowUnknownTime = false) {
    const errors = Object.values(validateTransaction(draft, database.categories, allowUnknownTime));
    if (errors.length) throw new Error(errors[0]);
  }
  return {
    failNextRequest() {
      failNext = true;
    },
    async getTransactions() {
      await wait();
      return read().transactions;
    },
    async getCategories() {
      await wait();
      return read().categories;
    },
    async getBudgets() {
      await wait();
      return read().budgets;
    },
    async addTransaction(draft: TransactionDraft) {
      await wait();
      const database = read();
      checkDraft(draft, database);
      // Keep creation order even when two saves share a millisecond or the clock moves back.
      const createdAt = database.transactions.reduce(
        (timestamp, item) => Math.max(timestamp, (item.createdAt ?? -1) + 1),
        Date.now(),
      );
      const item: Transaction = {
        ...draft,
        description: draft.description.trim(),
        id: crypto.randomUUID(),
        createdAt,
      };
      database.transactions.push(item);
      write(database);
      return item;
    },
    async updateTransaction(item: TransactionUpdate) {
      await wait();
      const database = read();
      const index = database.transactions.findIndex((t) => t.id === item.id);
      if (index < 0) throw new Error('Операция уже удалена. Обновите список.');
      const original = database.transactions[index];
      checkDraft(item, database, original.time === null);
      const updated: Transaction = {
        ...item,
        description: item.description.trim(),
        createdAt: original.createdAt,
      };
      database.transactions[index] = updated;
      write(database);
      return updated;
    },
    async deleteTransaction(id: string) {
      await wait();
      const database = read();
      if (!database.transactions.some((t) => t.id === id))
        throw new Error('Операция уже удалена. Обновите список.');
      database.transactions = database.transactions.filter((t) => t.id !== id);
      write(database);
      return id;
    },
    async saveBudget(draft: BudgetDraft) {
      await wait();
      const database = read();
      if (
        !positive(draft.limit) ||
        !Number.isInteger(draft.month) ||
        draft.month < 1 ||
        draft.month > 12 ||
        !Number.isInteger(draft.year) ||
        draft.year < 1 ||
        draft.year > 9999 ||
        !database.categories.some((c) => c.id === draft.categoryId && c.type === 'expense')
      )
        throw new Error('Укажите категорию расходов, месяц и положительный лимит.');
      const existing = database.budgets.find(
        (b) =>
          b.categoryId === draft.categoryId && b.month === draft.month && b.year === draft.year,
      );
      const item = { ...draft, id: existing?.id ?? crypto.randomUUID() };
      database.budgets = database.budgets.filter((b) => b.id !== item.id);
      database.budgets.push(item);
      write(database);
      return item;
    },
    async deleteBudget(id: string) {
      await wait();
      const database = read();
      database.budgets = database.budgets.filter((b) => b.id !== id);
      write(database);
      return id;
    },
  };
}
export const mockApi = createMockApi();
