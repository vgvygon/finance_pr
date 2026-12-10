import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Budget, Transaction } from '../src/types.js';
import { Repository, type User } from './database.js';
import {
  budgetDraft,
  credentials,
  HttpError,
  identifier,
  object,
  transactionDraft,
  transactionQuery,
} from './validation.js';

const deriveKey = promisify(scrypt);
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export class FinanceService {
  constructor(readonly repo: Repository) {}
  private createSession(user: User) {
    const token = randomBytes(32).toString('hex');
    this.repo.addSession(tokenHash(token), user.id, Date.now() + 7 * 24 * 60 * 60 * 1000);
    return { user, token };
  }
  async register(body: unknown) {
    const { email, password } = credentials(body);
    if (this.repo.userByEmail(email))
      throw new HttpError(409, 'EMAIL_EXISTS', 'Эта почта уже зарегистрирована.');
    const salt = randomBytes(16).toString('hex');
    const key = (await deriveKey(password, salt, 64)) as Buffer;
    // Recheck after the asynchronous password derivation, before inserting.
    if (this.repo.userByEmail(email))
      throw new HttpError(409, 'EMAIL_EXISTS', 'Эта почта уже зарегистрирована.');
    const user = { id: randomUUID(), email };
    return this.repo.atomic(() => {
      this.repo.addUser(user.id, email, salt + ':' + key.toString('hex'));
      return this.createSession(user);
    });
  }
  async login(body: unknown) {
    const { email, password } = credentials(body);
    const stored = this.repo.userByEmail(email);
    const [salt, expected] = stored?.passwordHash.split(':') ?? [
      'nonexistent-user-salt',
      '0'.repeat(128),
    ];
    const key = (await deriveKey(password, salt, 64)) as Buffer;
    if (!stored || !timingSafeEqual(key, Buffer.from(expected, 'hex')))
      throw new HttpError(401, 'UNAUTHORIZED', 'Неверная почта или пароль.');
    return this.createSession({ id: stored.id, email: stored.email });
  }
  authorize(authorization?: string) {
    const match = /^Bearer ([a-f0-9]{64})$/.exec(authorization ?? '');
    const user = match ? this.repo.session(tokenHash(match[1]), Date.now()) : undefined;
    if (!user) throw new HttpError(401, 'UNAUTHORIZED', 'Войдите в аккаунт. Сессия могла истечь.');
    return user;
  }
  list(owner: string, query: Record<string, unknown>) {
    const filters = transactionQuery(query);
    return this.repo.transactions(owner, filters.where, filters.params, filters.order);
  }
  get(owner: string, id: string) {
    const item = this.repo.transaction(owner, id);
    if (!item) throw new HttpError(404, 'NOT_FOUND', 'Операция не найдена.');
    return item;
  }
  create(owner: string, body: unknown) {
    const draft = transactionDraft(body, this.repo.categories());
    return this.repo.atomic(() => {
      const item: Transaction = {
        ...draft,
        id: randomUUID(),
        createdAt: this.repo.nextCreatedAt(owner),
      };
      this.repo.insertTransaction(owner, item);
      return item;
    });
  }
  update(owner: string, id: string, body: unknown) {
    const original = this.get(owner, id);
    const draft = transactionDraft(body, this.repo.categories(), original.time === null);
    const item: Transaction = { ...draft, id: original.id, createdAt: original.createdAt };
    this.repo.updateTransaction(owner, item);
    return item;
  }
  remove(owner: string, id: string) {
    if (!this.repo.deleteTransaction(owner, id))
      throw new HttpError(404, 'NOT_FOUND', 'Операция не найдена.');
  }
  saveBudget(owner: string, body: unknown, id?: string) {
    const draft = budgetDraft(body, this.repo.categories());
    const existing = id
      ? this.repo.budget(owner, id)
      : this.repo
          .budgets(owner)
          .find(
            (b) =>
              b.categoryId === draft.categoryId && b.month === draft.month && b.year === draft.year,
          );
    if (id && !existing) throw new HttpError(404, 'NOT_FOUND', 'Лимит не найден.');
    if (
      id &&
      existing &&
      (existing.categoryId !== draft.categoryId ||
        existing.month !== draft.month ||
        existing.year !== draft.year)
    )
      throw new HttpError(
        400,
        'VALIDATION',
        'Категорию и месяц существующего лимита менять нельзя.',
      );
    const item: Budget = { ...draft, id: existing?.id ?? randomUUID() };
    if (existing) this.repo.updateBudget(owner, item);
    else this.repo.insertBudget(owner, item);
    return { item, created: !existing };
  }
  removeBudget(owner: string, id: string) {
    if (!this.repo.deleteBudget(owner, id))
      throw new HttpError(404, 'NOT_FOUND', 'Лимит не найден.');
  }
  importLegacy(owner: string, body: unknown) {
    const b = object(body);
    if (
      b.version !== 1 ||
      !Array.isArray(b.transactions) ||
      b.transactions.length > 5000 ||
      !Array.isArray(b.budgets) ||
      b.budgets.length > 300 ||
      !Array.isArray(b.categories)
    )
      throw new HttpError(
        400,
        'VALIDATION',
        'Ожидается база версии 1: не более 5000 операций и 300 лимитов.',
      );
    const categories = this.repo.categories();
    for (const raw of b.categories) {
      const c = object(raw);
      if (!categories.some((known) => known.id === c.id && known.type === c.type))
        throw new HttpError(400, 'VALIDATION', 'В файле есть неизвестная категория.');
    }
    const transactions = b.transactions.map((raw: unknown): Transaction => {
      const t = object(raw);
      if (
        t.createdAt !== undefined &&
        t.createdAt !== null &&
        (typeof t.createdAt !== 'number' || !Number.isSafeInteger(t.createdAt) || t.createdAt < 0)
      )
        throw new HttpError(400, 'VALIDATION', 'Неверный момент создания записи.');
      return {
        ...transactionDraft({ ...t, time: t.time ?? null }, categories, true),
        id: identifier(t.id),
        createdAt: typeof t.createdAt === 'number' ? t.createdAt : null,
      };
    });
    const budgets = b.budgets.map((raw: unknown): Budget => {
      const item = object(raw);
      return { ...budgetDraft(item, categories), id: identifier(item.id) };
    });
    if (
      new Set(transactions.map((t) => t.id)).size !== transactions.length ||
      new Set(budgets.map((b) => b.id)).size !== budgets.length ||
      new Set(budgets.map((b) => [b.categoryId, b.year, b.month].join('/'))).size !== budgets.length
    )
      throw new HttpError(400, 'VALIDATION', 'В файле есть повторяющиеся записи или лимиты.');
    return this.repo.atomic(() => {
      let addedTransactions = 0;
      let addedBudgets = 0;
      for (const t of transactions)
        addedTransactions += Number(this.repo.insertTransaction(owner, t, true));
      for (const b of budgets) addedBudgets += Number(this.repo.insertBudget(owner, b, true));
      return {
        addedTransactions,
        addedBudgets,
        skipped: transactions.length + budgets.length - addedTransactions - addedBudgets,
      };
    });
  }
}
