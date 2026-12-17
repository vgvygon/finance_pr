import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { authApi, type Credentials, type User } from '../api/httpApi';
import type { RequestStatus } from '../types';
export const restoreSession = createAsyncThunk('auth/restore', () => authApi.restore());
export const login = createAsyncThunk('auth/login', (credentials: Credentials) =>
  authApi.login(credentials),
);
export const register = createAsyncThunk('auth/register', (credentials: Credentials) =>
  authApi.register(credentials),
);
export const signOut = createAsyncThunk('auth/signOut', async () => {
  try {
    await authApi.logout();
  } catch {
    /* Local sign out must also work while offline. */
  }
});
const initialState: {
  user: User | null;
  status: RequestStatus;
  busy: boolean;
  error: string | null;
} = { user: null, status: 'idle', busy: false, error: null };
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionExpired(state) {
      state.user = null;
      state.status = 'success';
      state.error = null;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(restoreSession.pending, (s) => {
        s.status = 'loading';
        s.error = null;
      })
      .addCase(restoreSession.fulfilled, (s, a) => {
        s.status = 'success';
        s.user = a.payload;
      })
      .addCase(restoreSession.rejected, (s, a) => {
        s.status = 'error';
        s.error = a.error.message ?? 'Не удалось восстановить сессию.';
      })
      .addCase(signOut.fulfilled, () => ({ ...initialState, status: 'success' }))
      .addMatcher(isAnyOf(login.pending, register.pending), (s) => {
        s.busy = true;
        s.error = null;
      })
      .addMatcher(isAnyOf(login.fulfilled, register.fulfilled), (s, a) => {
        s.busy = false;
        s.user = a.payload;
        s.status = 'success';
      })
      .addMatcher(isAnyOf(login.rejected, register.rejected), (s, a) => {
        s.busy = false;
        s.error = a.error.message ?? 'Не удалось войти.';
      });
  },
});
export const { sessionExpired } = authSlice.actions;
export default authSlice.reducer;
