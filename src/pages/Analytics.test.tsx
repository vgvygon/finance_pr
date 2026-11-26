import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { createDemoDatabase } from '../api/seed';
import { createAppStore } from '../store/store';
import { fetchTransactions } from '../store/transactionsSlice';
import { fetchCategories } from '../store/categoriesSlice';
import { fetchBudgets } from '../store/budgetsSlice';
import { currentMonth } from '../utils/finance';
import { Analytics } from './Analytics';

function renderPage() {
  const store = createAppStore();
  const database = createDemoDatabase();
  store.dispatch(fetchTransactions.fulfilled(database.transactions, 'r'));
  store.dispatch(fetchCategories.fulfilled(database.categories, 'r'));
  store.dispatch(fetchBudgets.fulfilled(database.budgets, 'r'));
  render(
    <Provider store={store}>
      <Analytics />
    </Provider>,
  );
  return store;
}

describe('Просмотр и редактирование месячных лимитов', () => {
  it('по умолчанию показывает прогресс и остаток без действий изменения и удаления', () => {
    renderPage();
    expect(screen.queryByRole('button', { name: 'Изменить лимит' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Убрать лимит' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Лимит: Продукты, ₽')).not.toBeInTheDocument();
    const food = within(screen.getByRole('region', { name: 'Продукты' }));
    expect(food.getByRole('progressbar')).toHaveAttribute('value', '748050');
    expect(food.getByText(/Осталось:/)).toHaveTextContent('10 519,50');
    expect(screen.getByRole('button', { name: 'Установить лимит' })).toBeVisible();
  });
  it('включает редактирование и выключает его кнопкой «Готово»', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Редактировать месячные лимиты' }));
    expect(screen.getAllByRole('button', { name: 'Изменить лимит' })).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Убрать лимит' })).toHaveLength(4);
    expect(screen.getByLabelText('Лимит: Продукты, ₽')).toHaveValue('18000.00');
    await userEvent.click(screen.getByRole('button', { name: 'Готово' }));
    expect(screen.queryByRole('button', { name: 'Изменить лимит' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Убрать лимит' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Установить лимит' })).toBeVisible();
  });
  it('сохраняет новый лимит в обычном режиме и продолжает показывать его без редактора', async () => {
    const store = renderPage();
    const other = within(screen.getByRole('region', { name: 'Другое' }));
    await userEvent.type(other.getByLabelText('Лимит: Другое, ₽'), '1000');
    await userEvent.click(other.getByRole('button', { name: 'Установить лимит' }));
    expect(await other.findByRole('progressbar')).toHaveAttribute('max', '100000');
    expect(other.getByText(/Осталось:/)).toHaveTextContent('750,00');
    expect(other.queryByRole('button', { name: 'Изменить лимит' })).not.toBeInTheDocument();
    expect(store.getState().budgets.items.find((b) => b.categoryId === 'other')?.limit).toBe(
      100000,
    );
  });
  it('сохраняет изменение лимита и подставляет актуальное значение при повторном входе', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Редактировать месячные лимиты' }));
    const food = within(screen.getByRole('region', { name: 'Продукты' }));
    await userEvent.clear(food.getByLabelText('Лимит: Продукты, ₽'));
    await userEvent.type(food.getByLabelText('Лимит: Продукты, ₽'), '1000');
    await userEvent.click(food.getByRole('button', { name: 'Изменить лимит' }));
    expect(await food.findByRole('status')).toHaveTextContent('Лимит сохранён');
    await userEvent.click(screen.getByRole('button', { name: 'Готово' }));
    expect(food.getByText(/Превышение на/)).toHaveTextContent('6 480,50');
    await userEvent.click(screen.getByRole('button', { name: 'Редактировать месячные лимиты' }));
    expect(food.getByLabelText('Лимит: Продукты, ₽')).toHaveValue('1000.00');
    expect(screen.getByLabelText('Месяц')).toHaveValue(currentMonth());
  });
});
