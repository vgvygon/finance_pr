export type TransactionType = 'income' | 'expense';
export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  date: string;
  time: string | null;
  createdAt: number | null;
}
export type TransactionDraft = Omit<Transaction, 'id' | 'createdAt'>;
export type TransactionUpdate = TransactionDraft & { id: string };
export interface Category {
  id: string;
  name: string;
  type: TransactionType;
}
export interface Budget {
  id: string;
  categoryId: string;
  month: number;
  year: number;
  limit: number;
}
export type BudgetDraft = Omit<Budget, 'id'>;
export interface Database {
  version: 1;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
}
export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';
export interface ResourceState<T> {
  requestId?: string;
  items: T[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}
export interface TransactionFilters {
  search: string;
  type: TransactionType | '';
  categoryId: string;
  dateFrom: string;
  dateTo: string;
  minAmount: string;
  maxAmount: string;
  sort: 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';
}
