import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { EmptyState, ErrorState, LoadingState } from './StatePanel';
it('отображает состояния loading, empty и error с повтором запроса', async () => {
  const retry = vi.fn();
  const { rerender } = render(<LoadingState />);
  expect(screen.getByRole('status')).toHaveTextContent('Загружаем финансы');
  rerender(<EmptyState description="Операций пока нет" />);
  expect(screen.getByText('Операций пока нет')).toBeVisible();
  rerender(<ErrorState message="Ошибка mock API" onRetry={retry} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Ошибка mock API');
  await userEvent.click(screen.getByRole('button', { name: 'Повторить запрос' }));
  expect(retry).toHaveBeenCalledOnce();
});
