import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { api } from '../api/api';
import type { ResourceState, Transaction, TransactionDraft, TransactionUpdate } from '../types';

export const fetchTransactions = createAsyncThunk('transactions/fetch', () =>
  api.getTransactions(),
);
export const addTransaction = createAsyncThunk('transactions/add', (draft: TransactionDraft) =>
  api.addTransaction(draft),
);
export const updateTransaction = createAsyncThunk(
  'transactions/update',
  (item: TransactionUpdate) => api.updateTransaction(item),
);
export const deleteTransaction = createAsyncThunk('transactions/delete', (id: string) =>
  api.deleteTransaction(id),
);
const initialState: ResourceState<Transaction> = {
  items: [],
  status: 'idle',
  error: null,
  saving: false,
};
const transactionsSlice = createSlice({
  name: 'transactions',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTransactions.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchTransactions.fulfilled, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.items = action.payload;
        state.status = 'success';
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.status = 'error';
        state.error = action.error.message ?? 'Не удалось загрузить операции.';
      })
      .addCase(addTransaction.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(updateTransaction.fulfilled, (state, action) => {
        const index = state.items.findIndex((t) => t.id === action.payload.id);
        if (index >= 0) state.items[index] = action.payload;
      })
      .addCase(deleteTransaction.fulfilled, (state, action) => {
        state.items = state.items.filter((t) => t.id !== action.payload);
      })
      .addMatcher(
        isAnyOf(addTransaction.pending, updateTransaction.pending, deleteTransaction.pending),
        (state) => {
          state.saving = true;
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(addTransaction.fulfilled, updateTransaction.fulfilled, deleteTransaction.fulfilled),
        (state) => {
          state.saving = false;
        },
      )
      .addMatcher(
        isAnyOf(addTransaction.rejected, updateTransaction.rejected, deleteTransaction.rejected),
        (state, action) => {
          state.saving = false;
          state.error = action.error.message ?? 'Не удалось сохранить операцию.';
        },
      );
  },
});
export default transactionsSlice.reducer;
