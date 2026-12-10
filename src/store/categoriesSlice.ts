import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../api/api';
import type { Category, ResourceState } from '../types';
export const fetchCategories = createAsyncThunk('categories/fetch', () => api.getCategories());
const initialState: ResourceState<Category> = {
  items: [],
  status: 'idle',
  error: null,
  saving: false,
};
const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.items = action.payload;
        state.status = 'success';
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        if (state.requestId && state.requestId !== action.meta.requestId) return;
        state.status = 'error';
        state.error = action.error.message ?? 'Не удалось загрузить категории.';
      });
  },
});
export default categoriesSlice.reducer;
