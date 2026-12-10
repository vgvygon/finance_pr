import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createServerApp } from './app.js';
import type { Budget, Transaction } from '../src/types.js';

let instance: ReturnType<typeof createServerApp>;
let server: ReturnType<typeof instance.app.listen>;
let base: string;
async function start(path = ':memory:') {
  instance = createServerApp({
    dbPath: path,
    origins: ['https://frontend.test'],
    limitAuth: false,
  });
  server = instance.app.listen(0, '127.0.0.1');
  await new Promise<void>((done) => server.once('listening', done));
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api';
}
async function stop() {
  await new Promise<void>((done, reject) =>
    server.close((error) => (error ? reject(error) : done())),
  );
  instance.repository.close();
}
beforeEach(() => start());
afterEach(() => stop());
async function call(path: string, method = 'GET', body?: unknown, token?: string, origin?: string) {
  return fetch(base + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(origin ? { Origin: origin } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
const credentials = { email: 'owner@example.test', password: 'FinTrack-test-1234' };
async function register(email = credentials.email) {
  const response = await call('/auth/register', 'POST', { ...credentials, email });
  expect(response.status).toBe(201);
  return (await response.json()) as { token: string; user: { id: string; email: string } };
}
const draft = {
  description: 'Продукты',
  amount: 12345,
  type: 'expense',
  categoryId: 'food',
  date: '2026-12-10',
  time: '12:34',
};
describe('Real HTTP API with isolated SQLite', () => {
  it('passes a complete CRUD scenario with immutable creation time', async () => {
    const { token } = await register();
    const created = await call('/transactions', 'POST', draft, token);
    expect(created.status).toBe(201);
    const item = (await created.json()) as Transaction;
    expect(item).toMatchObject(draft);
    expect(item.createdAt).toBeTypeOf('number');
    expect((await call('/transactions/' + item.id, 'GET', undefined, token)).status).toBe(200);
    const response = await call(
      '/transactions/' + item.id,
      'PUT',
      { ...draft, amount: 20000, createdAt: 0, owner_id: 'someone' },
      token,
    );
    expect(await response.json()).toMatchObject({
      amount: 20000,
      createdAt: item.createdAt,
      time: '12:34',
    });
    expect((await call('/transactions', 'GET', undefined, token)).status).toBe(200);
    expect((await call('/transactions/' + item.id, 'DELETE', undefined, token)).status).toBe(204);
    expect((await call('/transactions/' + item.id, 'GET', undefined, token)).status).toBe(404);
    expect(await (await call('/transactions', 'GET', undefined, token)).json()).toEqual([]);
  });
  it('validates amount, category/type, time, JSON and missing resources', async () => {
    const { token } = await register();
    for (const invalid of [
      { amount: -1 },
      { amount: 1.5 },
      { type: 'income' },
      { time: '25:00' },
      { date: '2026-02-30' },
    ]) {
      const response = await call('/transactions', 'POST', { ...draft, ...invalid }, token);
      expect(response.status).toBe(400);
      expect(await response.json()).toHaveProperty('error.message');
    }
    expect((await call('/transactions/missing', 'PUT', draft, token)).status).toBe(404);
    expect((await call('/transactions/missing', 'DELETE', undefined, token)).status).toBe(404);
    expect((await call('/missing', 'GET', undefined, token)).status).toBe(404);
    const badJson = await fetch(base + '/transactions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: '{broken',
    });
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toHaveProperty('error.code', 'INVALID_JSON');
  });
  it('isolates every user resource and keeps password/session secrets out of responses and database tokens', async () => {
    const first = await register();
    const second = await register('second@example.test');
    const item = (await (
      await call('/transactions', 'POST', draft, first.token)
    ).json()) as Transaction;
    expect(await (await call('/transactions', 'GET', undefined, second.token)).json()).toEqual([]);
    for (const method of ['GET', 'PUT', 'DELETE'])
      expect(
        (
          await call(
            '/transactions/' + item.id,
            method,
            method === 'PUT' ? draft : undefined,
            second.token,
          )
        ).status,
      ).toBe(404);
    const budget = (await (
      await call(
        '/budgets',
        'POST',
        { categoryId: 'food', month: 12, year: 2026, limit: 50000 },
        first.token,
      )
    ).json()) as Budget;
    expect((await call('/budgets/' + budget.id, 'DELETE', undefined, second.token)).status).toBe(
      404,
    );
    expect(await (await call('/budgets', 'GET', undefined, second.token)).json()).toEqual([]);
    expect((await call('/transactions')).status).toBe(401);
    expect((await call('/auth/me', 'GET', undefined, first.token)).status).toBe(200);
    expect(first).not.toHaveProperty('passwordHash');
    const user = instance.repository.userByEmail(credentials.email)!;
    expect(user.passwordHash).not.toContain(credentials.password);
    expect(
      instance.repository.db
        .prepare('SELECT token_hash FROM sessions')
        .all()
        .some((row) => row.token_hash === first.token),
    ).toBe(false);
  });
  it('supports registration conflicts, login, revocation and expiry', async () => {
    const first = await register();
    expect((await call('/auth/register', 'POST', credentials)).status).toBe(409);
    expect(
      (await call('/auth/login', 'POST', { ...credentials, password: 'wrong-password' })).status,
    ).toBe(401);
    expect(
      (await call('/auth/register', 'POST', { email: 'invalid', password: 'short' })).status,
    ).toBe(400);
    const login = await call('/auth/login', 'POST', credentials);
    expect(login.status).toBe(200);
    expect((await call('/auth/session', 'DELETE', undefined, first.token)).status).toBe(204);
    expect((await call('/transactions', 'GET', undefined, first.token)).status).toBe(401);
    const session = (await login.json()) as { token: string };
    instance.repository.db.exec('UPDATE sessions SET expires_at=0');
    expect((await call('/transactions', 'GET', undefined, session.token)).status).toBe(401);
  });
  it('persists users, operations and budgets after restarting the server with the same database', async () => {
    mkdirSync('test-results', { recursive: true });
    const path = resolve(mkdtempSync(resolve('test-results/api-persistence-')), 'db.sqlite');
    await stop();
    await start(path);
    const { token } = await register();
    const item = (await (await call('/transactions', 'POST', draft, token)).json()) as Transaction;
    await call(
      '/budgets',
      'POST',
      { categoryId: 'food', month: 12, year: 2026, limit: 50000 },
      token,
    );
    await stop();
    await start(path);
    const login = (await (await call('/auth/login', 'POST', credentials)).json()) as {
      token: string;
    };
    expect(
      await (await call('/transactions/' + item.id, 'GET', undefined, login.token)).json(),
    ).toEqual(item);
    expect(await (await call('/budgets', 'GET', undefined, login.token)).json()).toHaveLength(1);
  });
  it('upserts monthly budgets without duplicates and deletes them without deleting operations', async () => {
    const { token } = await register();
    const draftBudget = { categoryId: 'food', month: 12, year: 2026, limit: 50000 };
    const response = await call('/budgets', 'POST', draftBudget, token);
    expect(response.status).toBe(201);
    const item = (await response.json()) as Budget;
    const saved = await call('/budgets', 'POST', { ...draftBudget, limit: 60000 }, token);
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ id: item.id, limit: 60000 });
    expect(
      (await call('/budgets/' + item.id, 'PUT', { ...draftBudget, limit: 70000 }, token)).status,
    ).toBe(200);
    expect((await call('/budgets', 'POST', { ...draftBudget, limit: 0 }, token)).status).toBe(400);
    await call('/transactions', 'POST', draft, token);
    expect((await call('/budgets/' + item.id, 'DELETE', undefined, token)).status).toBe(204);
    expect(await (await call('/transactions', 'GET', undefined, token)).json()).toHaveLength(1);
  });
  it('applies combined Unicode search/date/amount/type filters and stable time sorting', async () => {
    const { token } = await register();
    const first = (await (await call('/transactions', 'POST', draft, token)).json()) as Transaction;
    const second = (await (
      await call('/transactions', 'POST', draft, token)
    ).json()) as Transaction;
    await call('/transactions', 'POST', { ...draft, time: '08:00' }, token);
    const response = await call(
      '/transactions?q=' +
        encodeURIComponent('ПРОДУКТЫ') +
        '&type=expense&categoryId=food&dateFrom=2026-12-10&dateTo=2026-12-10&minAmount=12345&maxAmount=12345',
      'GET',
      undefined,
      token,
    );
    const rows = (await response.json()) as Transaction[];
    expect(rows.map((t) => t.id).slice(0, 2)).toEqual([second.id, first.id]);
    expect((await call('/transactions?sort=bad', 'GET', undefined, token)).status).toBe(400);
    expect(
      (await call('/transactions?minAmount=2&maxAmount=1', 'GET', undefined, token)).status,
    ).toBe(400);
  });
  it('imports legacy data atomically, preserves unknown time and is safe to retry', async () => {
    const { token } = await register();
    const { time: _time, ...old } = draft;
    void _time;
    const data = {
      version: 1,
      categories: [{ id: 'food', name: 'Продукты', type: 'expense' }],
      transactions: [{ ...old, id: 'old' }],
      budgets: [{ id: 'old-budget', categoryId: 'food', month: 12, year: 2026, limit: 100000 }],
    };
    expect(await (await call('/import', 'POST', data, token)).json()).toEqual({
      addedTransactions: 1,
      addedBudgets: 1,
      skipped: 0,
    });
    expect(await (await call('/import', 'POST', data, token)).json()).toEqual({
      addedTransactions: 0,
      addedBudgets: 0,
      skipped: 2,
    });
    const saved = (await (
      await call('/transactions/old', 'GET', undefined, token)
    ).json()) as Transaction;
    expect(saved.time).toBeNull();
    expect(saved.createdAt).toBeNull();
    expect(
      (await call('/transactions/old', 'PUT', { ...saved, amount: 20000 }, token)).status,
    ).toBe(200);
    expect(
      (
        await call(
          '/import',
          'POST',
          {
            ...data,
            transactions: [
              { ...old, id: 'new' },
              { ...old, id: 'invalid', amount: -1 },
            ],
          },
          token,
        )
      ).status,
    ).toBe(400);
    expect((await call('/transactions/new', 'GET', undefined, token)).status).toBe(404);
  });
  it('handles CORS preflight and refuses an unapproved origin', async () => {
    const { token } = await register();
    const allowed = await call('/categories', 'GET', undefined, token, 'https://frontend.test');
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://frontend.test');
    expect((await call('/categories', 'GET', undefined, token, 'https://evil.test')).status).toBe(
      403,
    );
    const preflight = await fetch(base + '/transactions', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://frontend.test',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('Authorization');
  });
});
