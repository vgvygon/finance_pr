import type {
  Budget,
  Category,
  Transaction,
  TransactionDraft,
  TransactionFilters,
} from '../types.js';

export function localDateTime(date = new Date()) {
  const localDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  const time = [date.getHours(), date.getMinutes()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  return { date: localDate, time };
}
export function today() {
  return localDateTime().date;
}
export function currentMonth() {
  return today().slice(0, 7);
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(
    new Date(month + '-01T12:00:00'),
  );
}
export function money(kopecks: number) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kopecks / 100);
}
// Decimal string parsing avoids multiplying a floating-point ruble value.
export function toKopecks(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [rubles, fraction = ''] = normalized.split('.');
  const amount = Number(rubles) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}
export function rubleInput(kopecks: number) {
  return (kopecks / 100).toFixed(2);
}
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
export function transactionDateTime(transaction: Transaction) {
  const date = transaction.date.split('-').reverse().join('.');
  return date + ', ' + (transaction.time ?? 'время не указано');
}
// Equal legacy timestamps retain their saved array order via stable Array.sort.
export function compareTransactionDates(a: Transaction, b: Transaction) {
  return (
    a.date.localeCompare(b.date) ||
    (a.time ?? '').localeCompare(b.time ?? '') ||
    (a.createdAt ?? -1) - (b.createdAt ?? -1)
  );
}
export function totals(transactions: Transaction[]) {
  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  return { income, expense, balance: income - expense };
}
export function inMonth(transaction: Transaction, month: string) {
  return transaction.date.slice(0, 7) === month;
}
export const emptyFilters: TransactionFilters = {
  search: '',
  type: '',
  categoryId: '',
  dateFrom: '',
  dateTo: '',
  minAmount: '',
  maxAmount: '',
  sort: 'date-desc',
};
export function filterTransactions(transactions: Transaction[], filters: TransactionFilters) {
  const minimum = toKopecks(filters.minAmount);
  const maximum = toKopecks(filters.maxAmount);
  return transactions
    .filter(
      (t) =>
        t.description
          .toLocaleLowerCase('ru')
          .includes(filters.search.trim().toLocaleLowerCase('ru')) &&
        (!filters.type || t.type === filters.type) &&
        (!filters.categoryId || t.categoryId === filters.categoryId) &&
        (!filters.dateFrom || t.date >= filters.dateFrom) &&
        (!filters.dateTo || t.date <= filters.dateTo) &&
        (minimum === null || t.amount >= minimum) &&
        (maximum === null || t.amount <= maximum),
    )
    .sort((a, b) => {
      if (filters.sort === 'amount-asc')
        return a.amount - b.amount || compareTransactionDates(b, a);
      if (filters.sort === 'amount-desc')
        return b.amount - a.amount || compareTransactionDates(b, a);
      if (filters.sort === 'date-asc') return compareTransactionDates(a, b);
      return compareTransactionDates(b, a);
    });
}
export function budgetUsage(budget: Budget, transactions: Transaction[]) {
  const month = String(budget.year) + '-' + String(budget.month).padStart(2, '0');
  const spent = transactions
    .filter((t) => t.type === 'expense' && t.categoryId === budget.categoryId && inMonth(t, month))
    .reduce((sum, t) => sum + t.amount, 0);
  return {
    spent,
    remaining: budget.limit - spent,
    percent: budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0,
  };
}
export function validateTransaction(
  draft: TransactionDraft,
  categories: Category[],
  allowUnknownTime = false,
) {
  const errors: Partial<Record<keyof TransactionDraft, string>> = {};
  if (!draft.description.trim()) errors.description = 'Введите описание операции.';
  else if (draft.description.trim().length > 200) errors.description = 'Не больше 200 символов.';
  if (!Number.isSafeInteger(draft.amount) || draft.amount <= 0)
    errors.amount = 'Введите положительную сумму с точностью до копеек.';
  if (!validDate(draft.date)) errors.date = 'Укажите корректную дату.';
  if (!(allowUnknownTime && draft.time === null) && !validTime(draft.time))
    errors.time = 'Укажите время в формате ЧЧ:ММ.';
  if (!categories.some((c) => c.id === draft.categoryId && c.type === draft.type))
    errors.categoryId = 'Выберите категорию для этого типа операции.';
  return errors;
}
