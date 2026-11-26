import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../store/store';
import { BudgetEditor } from './BudgetEditor';
describe('Лимит категории', () => {
  it('проверяет положительную сумму и сохраняет лимит через thunk', async () => {
    const store = createAppStore();
    render(
      <Provider store={store}>
        <BudgetEditor
          category={{ id: 'food', name: 'Продукты', type: 'expense' }}
          month="2027-02"
        />
      </Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Установить лимит' }));
    expect(screen.getByText('Введите положительный лимит с точностью до копеек.')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Лимит: Продукты, ₽'), '5000,50');
    await userEvent.click(screen.getByRole('button', { name: 'Установить лимит' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Лимит сохранён');
    expect(store.getState().budgets.items[0]).toMatchObject({
      categoryId: 'food',
      year: 2027,
      month: 2,
      limit: 500050,
    });
  });
});
