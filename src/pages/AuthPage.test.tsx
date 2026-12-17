import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, expect, it, vi } from 'vitest';
import { createAppStore } from '../store/store';
import { AuthPage } from './AuthPage';
import { TOKEN_KEY } from '../api/httpApi';
afterEach(() => vi.unstubAllGlobals());
it('validates credentials next to the fields', async () => {
  render(
    <Provider store={createAppStore()}>
      <AuthPage />
    </Provider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(screen.getByLabelText('Электронная почта')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText('Пароль должен содержать от 10 до 128 символов.')).toBeVisible();
});
it('registers via HTTP and stores only the session token', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ user: { id: 'u', email: 'test@example.test' }, token: 'secret-token' }),
          { status: 201 },
        ),
      ),
  );
  const store = createAppStore();
  render(
    <Provider store={store}>
      <AuthPage />
    </Provider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
  await userEvent.type(screen.getByLabelText('Электронная почта'), 'test@example.test');
  await userEvent.type(screen.getByLabelText('Пароль'), 'test-password-123');
  await userEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
  expect(store.getState().auth.user?.id).toBe('u');
  expect(localStorage.getItem(TOKEN_KEY)).toBe('secret-token');
  expect(JSON.stringify(localStorage)).not.toContain('test-password-123');
});
it('retains form input after an invalid login', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Неверная почта или пароль.' } }), {
        status: 401,
      }),
    ),
  );
  render(
    <Provider store={createAppStore()}>
      <AuthPage />
    </Provider>,
  );
  await userEvent.type(screen.getByLabelText('Электронная почта'), 'test@example.test');
  await userEvent.type(screen.getByLabelText('Пароль'), 'test-password-123');
  await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Неверная почта или пароль.');
  expect(screen.getByLabelText('Электронная почта')).toHaveValue('test@example.test');
});
