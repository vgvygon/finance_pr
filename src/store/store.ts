import { combineReducers, configureStore } from '@reduxjs/toolkit';
import transactions from './transactionsSlice';
import categories from './categoriesSlice';
import budgets from './budgetsSlice';
import auth, { login, register, signOut, sessionExpired } from './authSlice';
const reducer = combineReducers({ transactions, categories, budgets, auth });
export const createAppStore = () =>
  configureStore({
    reducer(state: ReturnType<typeof reducer> | undefined, action) {
      if (
        [
          login.fulfilled.type,
          register.fulfilled.type,
          signOut.fulfilled.type,
          sessionExpired.type,
        ].includes(action.type)
      )
        state = undefined;
      return reducer(state, action);
    },
  });
export const store = createAppStore();
export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
