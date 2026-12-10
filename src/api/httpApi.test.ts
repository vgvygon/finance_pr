import { afterEach, expect, it, vi } from 'vitest';
import { authApi, httpApi, request, TOKEN_KEY } from './httpApi';
afterEach(() => vi.unstubAllGlobals());
it('sends an authenticated HTTP request and preserves exact monetary/time values', async () => {
  localStorage.setItem(TOKEN_KEY, 'token');
  const draft = {
    description: 'Test',
    amount: 29,
    type: 'expense' as const,
    categoryId: 'food',
    date: '2026-12-10',
    time: '12:34',
  };
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ ...draft, id: 'id', createdAt: 123 }), { status: 201 }),
    );
  vi.stubGlobal('fetch', fetcher);
  expect(await httpApi.addTransaction(draft)).toMatchObject({ amount: 29, time: '12:34' });
  expect(fetcher).toHaveBeenCalledWith(
    '/api/transactions',
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify(draft),
    }),
  );
});
it('explains connection failures and API errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
  await expect(httpApi.getTransactions()).rejects.toThrow('Нет связи');
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'Неверная категория' } }), { status: 400 }),
      ),
  );
  await expect(httpApi.getTransactions()).rejects.toThrow('Неверная категория');
});
it('clears an expired session and lets the user sign in again', async () => {
  localStorage.setItem(TOKEN_KEY, 'token');
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'Expired' } }), { status: 401 }),
      ),
  );
  expect(await authApi.restore()).toBeNull();
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});
it('does not return another account response after the active token changes', async () => {
  localStorage.setItem(TOKEN_KEY, 'first');
  let resolve: ((response: Response) => void) | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    ),
  );
  const pending = request('/transactions');
  localStorage.setItem(TOKEN_KEY, 'second');
  resolve?.(new Response('[]'));
  await expect(pending).rejects.toThrow('Сессия изменилась');
  expect(localStorage.getItem(TOKEN_KEY)).toBe('second');
});
