import type {
  Budget,
  BudgetDraft,
  Category,
  Transaction,
  TransactionDraft,
  TransactionUpdate,
} from '../types';
export interface User {
  id: string;
  email: string;
}
export interface Credentials {
  email: string;
  password: string;
}
export interface ImportResult {
  addedTransactions: number;
  addedBudgets: number;
  skipped: number;
}
export const TOKEN_KEY = 'fintrack.session.v1';
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    throw new Error('Браузер запрещает сохранение сессии. Разрешите localStorage и повторите.');
  }
}
function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    throw new Error('Не удалось сохранить сессию в браузере. Проверьте localStorage.');
  }
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      (import.meta.env.VITE_API_URL?.trim() || '/api').replace(/\/$/, '') + path,
      {
        method,
        signal: controller.signal,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
        },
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
      if (response.status === 401 && token && getToken() === token) {
        saveToken(null);
        window.dispatchEvent(new Event('fintrack:unauthorized'));
      }
      throw new ApiError(response.status, message);
    }
    const data: unknown = response.status === 204 ? undefined : await response.json();
    if (getToken() !== token) throw new ApiError(409, 'Сессия изменилась. Повторите запрос.');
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
  importLegacy: (database: unknown) => request<ImportResult>('/import', 'POST', database),
};
async function authenticate(path: string, credentials: Credentials) {
  const result = await request<{ user: User; token: string }>(path, 'POST', credentials);
  saveToken(result.token);
  return result.user;
}
export const authApi = {
  register: (credentials: Credentials) => authenticate('/auth/register', credentials),
  login: (credentials: Credentials) => authenticate('/auth/login', credentials),
  async restore() {
    if (!getToken()) return null;
    try {
      return await request<User>('/auth/me');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  async logout() {
    try {
      if (getToken()) await request<void>('/auth/session', 'DELETE');
    } finally {
      saveToken(null);
    }
  },
};
