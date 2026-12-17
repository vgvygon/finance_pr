import { configureStore } from '@reduxjs/toolkit';
import transactions from './transactionsSlice';
import categories from './categoriesSlice';
import budgets from './budgetsSlice';
export const createAppStore = () =>
  configureStore({ reducer: { transactions, categories, budgets } });
export const store = createAppStore();
export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
