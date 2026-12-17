import type { BudgetDraft, Category, TransactionDraft } from '../src/types.js';
import { validateTransaction } from '../src/utils/finance.js';
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new HttpError(400, 'VALIDATION', 'Ожидается JSON-объект.');
  return value as Record<string, unknown>;
}
export function transactionDraft(value: unknown, categories: Category[]): TransactionDraft {
  const b = object(value);
  if (
    typeof b.description !== 'string' ||
    typeof b.amount !== 'number' ||
    (b.type !== 'income' && b.type !== 'expense') ||
    typeof b.categoryId !== 'string' ||
    typeof b.date !== 'string' ||
    (typeof b.time !== 'string' && b.time !== null)
  )
    throw new HttpError(400, 'VALIDATION', 'Неверные поля операции.');
  const draft: TransactionDraft = {
    description: b.description.trim(),
    amount: b.amount,
    type: b.type,
    categoryId: b.categoryId,
    date: b.date,
    time: b.time,
  };
  const fields = validateTransaction(draft, categories);
  if (Object.keys(fields).length)
    throw new HttpError(400, 'VALIDATION', 'Проверьте поля операции.', fields);
  return draft;
}
export function budgetDraft(value: unknown, categories: Category[]): BudgetDraft {
  const b = object(value);
  if (
    typeof b.categoryId !== 'string' ||
    !categories.some((c) => c.id === b.categoryId && c.type === 'expense') ||
    typeof b.limit !== 'number' ||
    !Number.isSafeInteger(b.limit) ||
    b.limit <= 0 ||
    typeof b.month !== 'number' ||
    !Number.isInteger(b.month) ||
    b.month < 1 ||
    b.month > 12 ||
    typeof b.year !== 'number' ||
    !Number.isInteger(b.year) ||
    b.year < 1 ||
    b.year > 9999
  )
    throw new HttpError(
      400,
      'VALIDATION',
      'Укажите категорию расходов, месяц, год и положительный лимит.',
    );
  return { categoryId: b.categoryId, month: b.month, year: b.year, limit: b.limit };
}
