import type { Repository } from './database.js';
import { budgetDraft, HttpError, transactionDraft } from './validation.js';

export class FinanceService {
  constructor(private readonly repo: Repository) {}

  categories() {
    return this.repo.categories();
  }

  list() {
    return this.repo.transactions();
  }

  get(id: string) {
    const item = this.repo.transaction(id);
    if (!item) throw new HttpError(404, 'NOT_FOUND', 'Операция не найдена.');
    return item;
  }

  create(body: unknown) {
    return this.repo.createTransaction(transactionDraft(body, this.categories()));
  }

  update(id: string, body: unknown) {
    const item = this.repo.updateTransaction(id, transactionDraft(body, this.categories()));
    if (!item) throw new HttpError(404, 'NOT_FOUND', 'Операция не найдена.');
    return item;
  }

  remove(id: string) {
    if (!this.repo.deleteTransaction(id))
      throw new HttpError(404, 'NOT_FOUND', 'Операция не найдена.');
  }

  budgets() {
    return this.repo.budgets();
  }

  saveBudget(body: unknown) {
    return this.repo.saveBudget(budgetDraft(body, this.categories()));
  }

  removeBudget(id: string) {
    if (!this.repo.deleteBudget(id)) throw new HttpError(404, 'NOT_FOUND', 'Лимит не найден.');
  }
}
