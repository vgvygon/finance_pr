import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { mockApi } from '../api/mockApi';
import type { Category, ResourceState } from '../types';
export const fetchCategories = createAsyncThunk('categories/fetch', () => mockApi.getCategories());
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
      .addCase(fetchCategories.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = 'success';
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.error.message ?? 'Не удалось загрузить категории.';
      });
  },
});
export default categoriesSlice.reducer;
