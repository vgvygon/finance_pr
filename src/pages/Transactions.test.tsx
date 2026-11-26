import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../store/store';
import { fetchTransactions } from '../store/transactionsSlice';
import { fetchCategories } from '../store/categoriesSlice';
import { createDemoDatabase } from '../api/seed';
import { Transactions } from './Transactions';
function renderPage(empty = false) {
  const store = createAppStore();
  store.dispatch(fetchTransactions.fulfilled(empty ? [] : createDemoDatabase().transactions, 'r'));
  store.dispatch(fetchCategories.fulfilled(createDemoDatabase().categories, 'r'));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Transactions />
      </MemoryRouter>
    </Provider>,
  );
}
describe('Список операций', () => {
  it('показывает пустое состояние без записей', () => {
    renderPage(true);
    expect(screen.getByRole('heading', { name: 'Операций пока нет' })).toBeVisible();
  });
  it('показывает пустой результат поиска и восстанавливает список после сброса', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('Поиск по описанию'), 'несуществующая операция');
    expect(screen.getByRole('heading', { name: 'Ничего не найдено' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(screen.getByText('Продукты на неделю')).toBeVisible();
  });
  it('объясняет неправильный диапазон сумм', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Расширенные фильтры' }));
    await userEvent.type(screen.getByLabelText('Сумма от, ₽'), '500');
    await userEvent.type(screen.getByLabelText('Сумма до, ₽'), '10');
    expect(screen.getByText('Максимум меньше минимума.')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Проверьте фильтры' })).toBeVisible();
  });
  it('показывает действия только в режиме редактирования и скрывает их по кнопке «Готово»', async () => {
    renderPage();
    expect(screen.queryByRole('link', { name: /^Изменить:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Удалить:/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Редактировать операции' }));
    expect(screen.getAllByRole('link', { name: /^Изменить:/ })).toHaveLength(8);
    expect(screen.getAllByRole('button', { name: /^Удалить:/ })).toHaveLength(8);
    await userEvent.click(screen.getByRole('button', { name: 'Готово' }));
    expect(screen.queryByRole('link', { name: /^Изменить:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Удалить:/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Редактировать операции' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
  it('сохраняет подтверждение удаления в режиме редактирования', async () => {
    renderPage();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await userEvent.click(screen.getByRole('button', { name: 'Редактировать операции' }));
    await userEvent.click(screen.getByRole('button', { name: 'Удалить: Продукты на неделю' }));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Продукты на неделю'));
    expect(screen.getByText('Продукты на неделю')).toBeVisible();
  });
  it('открывает фильтры, сохраняет все их значения после закрытия и сбрасывает по запросу', async () => {
    renderPage();
    const toggle = screen.getByRole('button', { name: 'Расширенные фильтры' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByLabelText('Категория')).not.toBeVisible();
    expect(toggle).toHaveAccessibleDescription('Расширенные фильтры');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.type(screen.getByLabelText('Поиск по описанию'), 'Продукты');
    await userEvent.selectOptions(screen.getByLabelText('Тип'), 'expense');
    await userEvent.selectOptions(screen.getByLabelText('Категория'), 'food');
    const month = createDemoDatabase().transactions[0].date.slice(0, 7);
    await userEvent.type(screen.getByLabelText('Дата от'), month + '-01');
    await userEvent.type(screen.getByLabelText('Дата до'), month + '-10');
    await userEvent.type(screen.getByLabelText('Сумма от, ₽'), '2000');
    await userEvent.type(screen.getByLabelText('Сумма до, ₽'), '3000');
    await userEvent.selectOptions(screen.getByLabelText('Сортировка'), 'amount-asc');
    expect(screen.getByText('Найдено: 1 из 8')).toBeVisible();
    await userEvent.click(toggle);
    expect(screen.getByLabelText('Категория')).not.toBeVisible();
    expect(toggle).toHaveAccessibleDescription('Применены расширенные фильтры');
    expect(toggle.querySelector('.filter-indicator')).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1 из 8')).toBeVisible();
    expect(screen.getByText('Продукты на неделю')).toBeVisible();
    await userEvent.click(toggle);
    expect(screen.getByLabelText('Категория')).toHaveValue('food');
    expect(screen.getByLabelText('Дата от')).toHaveValue(month + '-01');
    expect(screen.getByLabelText('Дата до')).toHaveValue(month + '-10');
    expect(screen.getByLabelText('Сумма от, ₽')).toHaveValue('2000');
    expect(screen.getByLabelText('Сумма до, ₽')).toHaveValue('3000');
    expect(screen.getByLabelText('Сортировка')).toHaveValue('amount-asc');
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAccessibleDescription('Расширенные фильтры');
    expect(toggle.querySelector('.filter-indicator')).not.toBeInTheDocument();
    expect(screen.getByText('Найдено: 8 из 8')).toBeVisible();
    expect(screen.getByLabelText('Поиск по описанию')).toHaveValue('');
    expect(screen.getByLabelText('Тип')).toHaveValue('');
    expect(screen.getByLabelText('Категория')).toHaveValue('');
    expect(screen.getByLabelText('Сортировка')).toHaveValue('date-desc');
  });
  it('отмечает нестандартную сортировку и объясняет ошибки скрытых фильтров', async () => {
    renderPage();
    const toggle = screen.getByRole('button', { name: 'Расширенные фильтры' });
    await userEvent.click(toggle);
    await userEvent.selectOptions(screen.getByLabelText('Сортировка'), 'amount-desc');
    expect(toggle).toHaveAccessibleDescription('Применены расширенные фильтры');
    await userEvent.type(screen.getByLabelText('Сумма от, ₽'), 'ошибка');
    await userEvent.click(toggle);
    expect(screen.getByText('Откройте расширенные фильтры и исправьте значения.')).toBeVisible();
  });
});
