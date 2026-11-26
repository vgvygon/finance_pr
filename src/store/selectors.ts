import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from './store';
import { budgetUsage, compareTransactionDates, inMonth, totals } from '../utils/finance';
export const selectTransactions = (state: RootState) => state.transactions.items;
export const selectCategories = (state: RootState) => state.categories.items;
export const selectBudgets = (state: RootState) => state.budgets.items;
const selectMonth = (_state: RootState, month: string) => month;
export const selectTotals = createSelector([selectTransactions], totals);
export const selectMonthlyTransactions = createSelector(
  [selectTransactions, selectMonth],
  (transactions, month) => transactions.filter((t) => inMonth(t, month)),
);
export const selectMonthlyTotals = createSelector([selectMonthlyTransactions], totals);
export const selectRecentTransactions = createSelector(
  [selectMonthlyTransactions],
  (transactions) => [...transactions].sort((a, b) => compareTransactionDates(b, a)).slice(0, 5),
);
export const selectMonthlyBudgets = createSelector(
  [selectBudgets, selectTransactions, selectMonth],
  (budgets, transactions, month) => {
    const [year, number] = month.split('-').map(Number);
    return budgets
      .filter((b) => b.year === year && b.month === number)
      .map((b) => ({ ...b, ...budgetUsage(b, transactions) }));
  },
);
export const selectCategoryStats = createSelector(
  [selectMonthlyTransactions, selectCategories],
  (transactions, categories) => {
    const expense = totals(transactions).expense;
    return categories
      .filter((c) => c.type === 'expense')
      .map((c) => {
        const amount = transactions
          .filter((t) => t.categoryId === c.id && t.type === 'expense')
          .reduce((sum, t) => sum + t.amount, 0);
        return { ...c, amount, percent: expense > 0 ? (amount / expense) * 100 : 0 };
      })
      .sort((a, b) => b.amount - a.amount);
  },
);
