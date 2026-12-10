import { expect, it } from 'vitest';
import { createAppStore } from './store';
import { login, sessionExpired } from './authSlice';
import { fetchTransactions } from './transactionsSlice';
import { transactions } from '../test/fixtures';
it('clears private data on account changes and ignores old fetch completion', () => {
  const store = createAppStore();
  store.dispatch(fetchTransactions.fulfilled(transactions, 'old'));
  store.dispatch(
    login.fulfilled({ id: 'new', email: 'new@example.test' }, 'login', {
      email: 'new@example.test',
      password: 'example-password',
    }),
  );
  expect(store.getState().transactions.items).toEqual([]);
  store.dispatch(fetchTransactions.pending('new-request'));
  store.dispatch(fetchTransactions.fulfilled([], 'new-request'));
  store.dispatch(fetchTransactions.fulfilled(transactions, 'old-request'));
  expect(store.getState().transactions.items).toEqual([]);
  store.dispatch(sessionExpired());
  expect(store.getState().auth.user).toBeNull();
  expect(store.getState().transactions.items).toEqual([]);
});
