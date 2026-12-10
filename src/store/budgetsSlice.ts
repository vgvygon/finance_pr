import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { api } from '../api/api';
import type { Budget, BudgetDraft, ResourceState } from '../types';
export const fetchBudgets = createAsyncThunk('budgets/fetch', () => api.getBudgets());
export const saveBudget = createAsyncThunk('budgets/save', (draft: BudgetDraft) =>
  api.saveBudget(draft),
);
export const deleteBudget = createAsyncThunk('budgets/delete', (id: string) =>
  api.deleteBudget(id),
);
const initialState: ResourceState<Budget> = {
  items: [],
  status: 'idle',
  error: null,
  saving: false,
};
const budgetsSlice = createSlice({
  name: 'budgets',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBudgets.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchBudgets.fulfilled, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.items = action.payload;
        state.status = 'success';
      })
      .addCase(fetchBudgets.rejected, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.status = 'error';
        state.error = action.error.message ?? 'Не удалось загрузить бюджеты.';
      })
      .addCase(saveBudget.fulfilled, (state, action) => {
        state.items = state.items.filter((b) => b.id !== action.payload.id);
        state.items.push(action.payload);
      })
      .addCase(deleteBudget.fulfilled, (state, action) => {
        state.items = state.items.filter((b) => b.id !== action.payload);
      })
      .addMatcher(isAnyOf(saveBudget.pending, deleteBudget.pending), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isAnyOf(saveBudget.fulfilled, deleteBudget.fulfilled), (state) => {
        state.saving = false;
      })
      .addMatcher(isAnyOf(saveBudget.rejected, deleteBudget.rejected), (state, action) => {
        state.saving = false;
        state.error = action.error.message ?? 'Не удалось сохранить лимит.';
      });
  },
});
export default budgetsSlice.reducer;
