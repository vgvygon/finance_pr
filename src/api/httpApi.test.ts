import { afterEach, expect, it, vi } from 'vitest';
import { httpApi } from './httpApi';
afterEach(() => vi.unstubAllGlobals());
it('sends an HTTP request and preserves exact monetary/time values', async () => {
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
      headers: { 'Content-Type': 'application/json' },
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
it('handles an empty DELETE response', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetcher);
  expect(await httpApi.deleteTransaction('id')).toBe('id');
  expect(fetcher).toHaveBeenCalledWith(
    '/api/transactions/id',
    expect.objectContaining({ method: 'DELETE' }),
  );
});
