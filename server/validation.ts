import type { BudgetDraft, Category, TransactionDraft } from '../src/types.js';
import { validateTransaction, validDate } from '../src/utils/finance.js';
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
export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new HttpError(400, 'VALIDATION', 'Ожидается JSON-объект.');
  return value as Record<string, unknown>;
}
export function credentials(value: unknown) {
  const b = object(value);
  const fields: Record<string, string> = {};
  if (
    typeof b.email !== 'string' ||
    b.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())
  )
    fields.email = 'Укажите электронную почту.';
  if (typeof b.password !== 'string' || b.password.length < 10 || b.password.length > 128)
    fields.password = 'Пароль должен содержать от 10 до 128 символов.';
  if (Object.keys(fields).length)
    throw new HttpError(400, 'VALIDATION', 'Проверьте почту и пароль.', fields);
  return { email: String(b.email).trim().toLowerCase(), password: String(b.password) };
}
export function transactionDraft(
  value: unknown,
  categories: Category[],
  allowUnknownTime = false,
): TransactionDraft {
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
  const fields = validateTransaction(draft, categories, allowUnknownTime);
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
export function identifier(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.length > 128)
    throw new HttpError(400, 'VALIDATION', 'Некорректный идентификатор.');
  return value;
}
export function transactionQuery(query: Record<string, unknown>) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const add = (sql: string, value: string | number) => {
    where.push(sql);
    params.push(value);
  };
  for (const key of Object.keys(query))
    if (
      !['q', 'type', 'categoryId', 'dateFrom', 'dateTo', 'minAmount', 'maxAmount', 'sort'].includes(
        key,
      ) ||
      typeof query[key] !== 'string'
    )
      throw new HttpError(400, 'VALIDATION', 'Неизвестный или повторяющийся параметр фильтра.');
  if (query.q) {
    if (String(query.q).length > 200)
      throw new HttpError(400, 'VALIDATION', 'Слишком длинный запрос.');
    add('instr(casefold(description),?)>0', String(query.q).toLocaleLowerCase('ru'));
  }
  if (query.type) {
    if (query.type !== 'income' && query.type !== 'expense')
      throw new HttpError(400, 'VALIDATION', 'Некорректный тип.');
    add('type=?', query.type);
  }
  if (query.categoryId) add('category_id=?', String(query.categoryId));
  for (const key of ['dateFrom', 'dateTo'] as const)
    if (query[key]) {
      if (!validDate(String(query[key])))
        throw new HttpError(400, 'VALIDATION', 'Некорректная дата фильтра.');
      add(key === 'dateFrom' ? 'date>=?' : 'date<=?', String(query[key]));
    }
  for (const key of ['minAmount', 'maxAmount'] as const)
    if (query[key]) {
      const amount = Number(query[key]);
      if (!/^\d+$/.test(String(query[key])) || !Number.isSafeInteger(amount))
        throw new HttpError(400, 'VALIDATION', 'Сумма фильтра должна быть целым числом копеек.');
      add(key === 'minAmount' ? 'amount>=?' : 'amount<=?', amount);
    }
  if (
    (query.dateFrom && query.dateTo && String(query.dateFrom) > String(query.dateTo)) ||
    (query.minAmount && query.maxAmount && Number(query.minAmount) > Number(query.maxAmount))
  )
    throw new HttpError(400, 'VALIDATION', 'Неверные границы фильтра.');
  const orders: Record<string, string> = {
    'date-desc': 'date DESC,time DESC,created_at DESC,rowid ASC',
    'date-asc': 'date ASC,time ASC,created_at ASC,rowid ASC',
    'amount-asc': 'amount ASC,date DESC,time DESC,created_at DESC,rowid ASC',
    'amount-desc': 'amount DESC,date DESC,time DESC,created_at DESC,rowid ASC',
  };
  const sort = String(query.sort ?? 'date-desc');
  if (!Object.hasOwn(orders, sort))
    throw new HttpError(400, 'VALIDATION', 'Неизвестная сортировка.');
  return { where: where.length ? ' AND ' + where.join(' AND ') : '', params, order: orders[sort] };
}
