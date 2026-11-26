import { describe, expect, it } from 'vitest';
import transactionsReducer, {
  addTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from './transactionsSlice';
import budgetsReducer, { fetchBudgets, saveBudget } from './budgetsSlice';
import categoriesReducer, { fetchCategories } from './categoriesSlice';
import { createAppStore } from './store';
import {
  selectCategoryStats,
  selectMonthlyBudgets,
  selectMonthlyTotals,
  selectRecentTransactions,
  selectTotals,
} from './selectors';
import { transactions } from '../test/fixtures';
import { createDemoDatabase } from '../api/seed';
import { mockApi } from '../api/mockApi';

describe('Redux reducers', () => {
  it('обрабатывает pending, fulfilled и rejected загрузки операций', () => {
    const pending = transactionsReducer(undefined, fetchTransactions.pending('request'));
    expect(pending.status).toBe('loading');
    const success = transactionsReducer(
      pending,
      fetchTransactions.fulfilled(transactions, 'request'),
    );
    expect(success.status).toBe('success');
    expect(success.items).toEqual(transactions);
    const failed = transactionsReducer(
      success,
      fetchTransactions.rejected(new Error('Ошибка чтения'), 'request'),
    );
    expect(failed.status).toBe('error');
    expect(failed.error).toBe('Ошибка чтения');
    expect(failed.items).toHaveLength(5);
  });
  it('добавляет, редактирует и удаляет операцию', () => {
    const draft = transactions[0];
    let state = transactionsReducer(undefined, addTransaction.pending('add', draft));
    expect(state.saving).toBe(true);
    state = transactionsReducer(state, addTransaction.fulfilled(transactions[0], 'add', draft));
    expect(state.saving).toBe(false);
    const changed = { ...transactions[0], amount: 999 };
    state = transactionsReducer(state, updateTransaction.fulfilled(changed, 'edit', changed));
    expect(state.items[0].amount).toBe(999);
    state = transactionsReducer(state, deleteTransaction.fulfilled('1', 'delete', '1'));
    expect(state.items).toEqual([]);
  });
  it('сохраняет данные при rejected записи и снимает saving', () => {
    let state = transactionsReducer(undefined, fetchTransactions.fulfilled(transactions, 'r'));
    state = transactionsReducer(state, deleteTransaction.pending('d', '2'));
    state = transactionsReducer(
      state,
      deleteTransaction.rejected(new Error('Нет места'), 'd', '2'),
    );
    expect(state.saving).toBe(false);
    expect(state.items).toHaveLength(5);
    expect(state.error).toBe('Нет места');
  });
  it('обновляет бюджет без дубликата и обрабатывает ошибку', () => {
    const budget = { id: 'b', categoryId: 'food', month: 11, year: 2026, limit: 100 };
    let state = budgetsReducer(undefined, fetchBudgets.pending('r'));
    expect(state.status).toBe('loading');
    state = budgetsReducer(state, fetchBudgets.fulfilled([budget], 'r'));
    expect(state.status).toBe('success');
    state = budgetsReducer(state, saveBudget.fulfilled({ ...budget, limit: 200 }, 's', budget));
    expect(state.items).toEqual([{ ...budget, limit: 200 }]);
    state = budgetsReducer(state, saveBudget.pending('s', budget));
    state = budgetsReducer(state, saveBudget.rejected(new Error('Ошибка записи'), 's', budget));
    expect(state.saving).toBe(false);
    expect(state.error).toBe('Ошибка записи');
    state = budgetsReducer(state, fetchBudgets.rejected(new Error('Ошибка чтения'), 'r'));
    expect(state.status).toBe('error');
  });
  it('загружает категории и обрабатывает ошибку чтения', () => {
    let state = categoriesReducer(undefined, fetchCategories.pending('r'));
    expect(state.status).toBe('loading');
    state = categoriesReducer(
      state,
      fetchCategories.fulfilled(createDemoDatabase().categories, 'r'),
    );
    expect(state.status).toBe('success');
    state = categoriesReducer(state, fetchCategories.rejected(new Error('Ошибка'), 'r'));
    expect(state.status).toBe('error');
  });
});
describe('Селекторы и реальные async thunks с mock API', () => {
  it('пересчитывает показатели после изменения состояния', () => {
    const store = createAppStore();
    store.dispatch(fetchTransactions.fulfilled(transactions, 'r'));
    store.dispatch(fetchCategories.fulfilled(createDemoDatabase().categories, 'r'));
    store.dispatch(
      fetchBudgets.fulfilled(
        [{ id: 'b', categoryId: 'food', month: 11, year: 2026, limit: 50000 }],
        'r',
      ),
    );
    expect(selectTotals(store.getState()).balance).toBe(9817655);
    expect(selectMonthlyTotals(store.getState(), '2026-11').expense).toBe(82345);
    expect(selectMonthlyBudgets(store.getState(), '2026-11')[0].spent).toBe(62345);
    expect(
      selectCategoryStats(store.getState(), '2026-11').find((c) => c.id === 'food')?.amount,
    ).toBe(62345);
    store.dispatch(deleteTransaction.fulfilled('2', 'd', '2'));
    expect(selectMonthlyBudgets(store.getState(), '2026-11')[0].spent).toBe(50000);
    expect(selectMonthlyTotals(store.getState(), '2026-11').expense).toBe(70000);
  });
  it('проходит pending → rejected → success при повторном запросе', async () => {
    const store = createAppStore();
    mockApi.failNextRequest();
    const request = store.dispatch(fetchTransactions());
    expect(store.getState().transactions.status).toBe('loading');
    await request;
    expect(store.getState().transactions.status).toBe('error');
    await store.dispatch(fetchTransactions()).unwrap();
    expect(store.getState().transactions.status).toBe('success');
  });
  it('выбирает пять последних операций месяца с тем же порядком, что история', () => {
    const store = createAppStore();
    const base = { ...transactions[1], date: '2026-11-26' };
    const items = [
      { ...base, id: 'morning', time: '08:00', createdAt: 3000 },
      { ...base, id: 'noon-first', time: '12:30', createdAt: 1000 },
      { ...base, id: 'noon-second', time: '12:30', createdAt: 1001 },
      { ...base, id: 'evening', time: '19:00', createdAt: 500 },
      { ...base, id: 'previous-day', date: '2026-11-25' },
      { ...base, id: 'legacy', time: null, createdAt: null },
      { ...base, id: 'other-month', date: '2026-12-01', createdAt: 10000 },
    ];
    store.dispatch(fetchTransactions.fulfilled(items, 'r'));
    expect(selectRecentTransactions(store.getState(), '2026-11').map((t) => t.id)).toEqual([
      'evening',
      'noon-second',
      'noon-first',
      'morning',
      'legacy',
    ]);
    expect(store.getState().transactions.items).toEqual(items);
  });
});
