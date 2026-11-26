import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TransactionEditor } from './TransactionEditor';
import { createDemoDatabase } from '../api/seed';
const categories = createDemoDatabase().categories;
describe('Форма операции', () => {
  it('показывает ошибки рядом с незаполненными полями', async () => {
    const submit = vi.fn();
    render(<TransactionEditor categories={categories} onSubmit={submit} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Добавить операцию' }));
    expect(screen.getByLabelText('Описание')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Введите описание операции.')).toBeVisible();
    expect(screen.getByText('Введите положительную сумму с точностью до копеек.')).toBeVisible();
    expect(screen.getByText('Выберите категорию для этого типа операции.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
  });
  it('отправляет корректные значения в копейках и блокирует повторную отправку', async () => {
    let resolveRequest: (() => void) | undefined;
    const submit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    render(<TransactionEditor categories={categories} onSubmit={submit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText('Описание'), 'Продукты');
    await userEvent.type(screen.getByLabelText('Сумма, ₽'), '123,45');
    await userEvent.selectOptions(screen.getByLabelText('Категория'), 'food');
    await userEvent.click(screen.getByRole('button', { name: 'Добавить операцию' }));
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Продукты',
        amount: 12345,
        categoryId: 'food',
        type: 'expense',
      }),
    );
    expect(screen.getByRole('button', { name: 'Сохраняем…' })).toBeDisabled();
    resolveRequest?.();
    expect(await screen.findByRole('button', { name: 'Добавить операцию' })).toBeEnabled();
  });
  it('сбрасывает категорию при смене типа и не допускает неправильную пару', async () => {
    render(<TransactionEditor categories={categories} onSubmit={vi.fn()} onCancel={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText('Категория'), 'food');
    await userEvent.selectOptions(screen.getByLabelText('Тип операции'), 'income');
    expect(screen.getByLabelText('Категория')).toHaveValue('');
    expect(screen.queryByRole('option', { name: 'Продукты' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Зарплата' })).toBeInTheDocument();
  });
  it('подставляет данные редактируемой операции и повторяет неудачную запись', async () => {
    const submit = vi
      .fn()
      .mockRejectedValueOnce(new Error('Нет места'))
      .mockResolvedValue(undefined);
    render(
      <TransactionEditor
        transaction={createDemoDatabase().transactions[1]}
        categories={categories}
        onSubmit={submit}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByLabelText('Описание')).toHaveValue('Продукты на неделю');
    expect(screen.getByLabelText('Сумма, ₽')).toHaveValue('2850.00');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Нет места');
    await userEvent.click(screen.getByRole('button', { name: 'Повторить запрос' }));
    expect(submit).toHaveBeenCalledTimes(2);
  });
  it('автоматически подставляет локальные дату и время при создании', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 0, 5));
      render(<TransactionEditor categories={categories} onSubmit={vi.fn()} onCancel={() => {}} />);
      expect(screen.getByLabelText('Дата')).toHaveValue('2026-01-01');
      expect(screen.getByLabelText('Время')).toHaveValue('00:05');
    } finally {
      vi.useRealTimers();
    }
  });
  it('разрешает вручную указать время новой операции', async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    render(<TransactionEditor categories={categories} onSubmit={submit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText('Описание'), 'Утренняя покупка');
    await userEvent.type(screen.getByLabelText('Сумма, ₽'), '100');
    await userEvent.selectOptions(screen.getByLabelText('Категория'), 'food');
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2026-11-26' } });
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '08:35' } });
    await userEvent.click(screen.getByRole('button', { name: 'Добавить операцию' }));
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-11-26', time: '08:35' }),
    );
  });
  it('сохраняет исходное время при изменении других полей и принимает ручную правку времени', async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    const transaction = {
      ...createDemoDatabase().transactions[1],
      time: '07:25',
      createdAt: 123456,
    };
    render(
      <TransactionEditor
        transaction={transaction}
        categories={categories}
        onSubmit={submit}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByLabelText('Время')).toHaveValue('07:25');
    await userEvent.clear(screen.getByLabelText('Сумма, ₽'));
    await userEvent.type(screen.getByLabelText('Сумма, ₽'), '3000');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(submit).toHaveBeenLastCalledWith(
      expect.objectContaining({ time: '07:25', amount: 300000 }),
    );
    expect(submit.mock.lastCall?.[0]).not.toHaveProperty('createdAt');
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '21:10' } });
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ time: '21:10' }));
  });
  it('не отправляет новую операцию с пустым временем и связывает ошибку с полем', async () => {
    const submit = vi.fn();
    render(<TransactionEditor categories={categories} onSubmit={submit} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '' } });
    await userEvent.click(screen.getByRole('button', { name: 'Добавить операцию' }));
    expect(screen.getByLabelText('Время')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Укажите время в формате ЧЧ:ММ.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
  });
  it('оставляет неизвестное время старой операции пустым без автоматической подстановки', async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    const transaction = { ...createDemoDatabase().transactions[1], time: null, createdAt: null };
    render(
      <TransactionEditor
        transaction={transaction}
        categories={categories}
        onSubmit={submit}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByLabelText('Время')).toHaveValue('');
    expect(screen.getByText(/Время этой операции неизвестно/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ time: null }));
  });
  it('проверяет вручную введённое время в 24-часовом формате', async () => {
    const submit = vi.fn();
    render(
      <TransactionEditor
        transaction={createDemoDatabase().transactions[1]}
        categories={categories}
        onSubmit={submit}
        onCancel={() => {}}
      />,
    );
    await userEvent.clear(screen.getByLabelText('Время'));
    await userEvent.type(screen.getByLabelText('Время'), '25:10');
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(screen.getByLabelText('Время')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Укажите время в формате ЧЧ:ММ.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
  });
});
