import type {
  Budget,
  BudgetDraft,
  Category,
  Transaction,
  TransactionDraft,
  TransactionUpdate,
} from '../types';
class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      (import.meta.env.VITE_API_URL?.trim() || '/api').replace(/\/$/, '') + path,
      {
        method,
        signal: controller.signal,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      },
    );
    if (!response.ok) {
      let message = 'Сервер вернул ошибку ' + response.status + '. Повторите запрос.';
      try {
        const json: unknown = await response.json();
        if (
          typeof json === 'object' &&
          json !== null &&
          'error' in json &&
          typeof json.error === 'object' &&
          json.error !== null &&
          'message' in json.error &&
          typeof json.error.message === 'string'
        )
          message = json.error.message;
      } catch {
        /* An upstream proxy may return HTML. */
      }
      throw new ApiError(response.status, message);
    }
    const data: unknown = response.status === 204 ? undefined : await response.json();
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error(
      controller.signal.aborted
        ? 'Сервер не ответил вовремя. Повторите запрос.'
        : 'Нет связи с сервером. Проверьте подключение и адрес API, затем повторите.',
    );
  } finally {
    clearTimeout(timer);
  }
}
export const httpApi = {
  getTransactions: () => request<Transaction[]>('/transactions'),
  getCategories: () => request<Category[]>('/categories'),
  getBudgets: () => request<Budget[]>('/budgets'),
  addTransaction: (draft: TransactionDraft) => request<Transaction>('/transactions', 'POST', draft),
  updateTransaction: (item: TransactionUpdate) =>
    request<Transaction>('/transactions/' + encodeURIComponent(item.id), 'PUT', item),
  async deleteTransaction(id: string) {
    await request<void>('/transactions/' + encodeURIComponent(id), 'DELETE');
    return id;
  },
  saveBudget: (draft: BudgetDraft) => request<Budget>('/budgets', 'POST', draft),
  async deleteBudget(id: string) {
    await request<void>('/budgets/' + encodeURIComponent(id), 'DELETE');
    return id;
  },
};
