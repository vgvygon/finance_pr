import { once } from 'node:events';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Budget, Transaction } from '../src/types.js';
import { createServerApp } from './app.js';

const origin = 'http://127.0.0.1:5173';
const draft = {
  description: 'Продукты',
  amount: 12345,
  type: 'expense',
  categoryId: 'food',
  date: '2026-12-10',
  time: '12:34',
};
const budget = { categoryId: 'food', month: 12, year: 2026, limit: 100000 };

async function start(dbPath: string) {
  const { app, repository } = createServerApp({ dbPath, origins: [origin] });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api';
  return {
    base,
    async stop() {
      await new Promise<void>((done, reject) =>
        server.close((error) => (error ? reject(error) : done())),
      );
      repository.close();
    },
  };
}

let api: Awaited<ReturnType<typeof start>>;
let directory: string;
let path: string;

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'fintrack-test-'));
  path = join(directory, 'test.sqlite');
  api = await start(path);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await api.stop();
  unlinkSync(path);
  rmdirSync(directory);
});

function call(resource: string, method = 'GET', body?: unknown) {
  return fetch(api.base + resource, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

it('создаёт, читает, изменяет и удаляет операцию без входа', async () => {
  expect(await (await call('/transactions')).json()).toEqual([]);
  const created = await call('/transactions', 'POST', draft);
  expect(created.status).toBe(201);
  const item = (await created.json()) as Transaction;
  expect(item).toMatchObject({ ...draft, id: expect.any(String), createdAt: expect.any(Number) });
  const url = '/transactions/' + item.id;
  expect(created.headers.get('location')).toBe('/api' + url);
  expect(await (await call(url)).json()).toEqual(item);
  const changed = await call(url, 'PUT', { ...draft, amount: 20000, createdAt: 1 });
  expect(changed.status).toBe(200);
  expect(await changed.json()).toEqual({ ...item, amount: 20000 });
  expect((await call(url, 'DELETE')).status).toBe(204);
  expect((await call(url)).status).toBe(404);
  expect((await call(url, 'PUT', draft)).status).toBe(404);
  expect((await call(url, 'DELETE')).status).toBe(404);
});

it('упорядочивает записи за день по времени и моменту создания', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(1800000000000);
  for (const [description, time] of [
    ['А', '15:00'],
    ['Б', '10:00'],
    ['В', '15:00'],
  ]) {
    expect((await call('/transactions', 'POST', { ...draft, description, time })).status).toBe(201);
  }
  const items = (await (await call('/transactions')).json()) as Transaction[];
  expect(items.map((item) => item.description)).toEqual(['В', 'А', 'Б']);
  expect(items[0].createdAt).toBeGreaterThan(items[1].createdAt!);
});

it('сохраняет операции и лимиты после перезапуска, обновляет лимит без дублей', async () => {
  const transaction = await (await call('/transactions', 'POST', draft)).json();
  const response = await call('/budgets', 'POST', budget);
  expect(response.status).toBe(201);
  const item = (await response.json()) as Budget;
  const changed = await call('/budgets', 'POST', { ...budget, limit: 500 });
  expect(changed.status).toBe(200);
  await api.stop();
  api = await start(path);
  expect(await (await call('/transactions')).json()).toEqual([transaction]);
  expect(await (await call('/budgets')).json()).toEqual([{ ...item, limit: 500 }]);
  expect((await call('/budgets/' + item.id, 'DELETE')).status).toBe(204);
  expect((await call('/budgets/' + item.id, 'DELETE')).status).toBe(404);
});

it('проверяет суммы, категории, даты, время и лимиты на сервере', async () => {
  for (const fields of [
    { amount: 0 },
    { amount: 1.2 },
    { description: ' ' },
    { date: '2026-02-29' },
    { time: '24:00' },
    { time: null },
    { categoryId: 'salary' },
  ]) {
    const response = await call('/transactions', 'POST', { ...draft, ...fields });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION' } });
  }
  for (const fields of [{ categoryId: 'salary' }, { month: 13 }, { limit: 0 }]) {
    expect((await call('/budgets', 'POST', { ...budget, ...fields })).status).toBe(400);
  }
  expect(await (await call('/transactions')).json()).toEqual([]);
});

it('отвечает понятной ошибкой на некорректный JSON и неизвестный маршрут', async () => {
  const bad = await fetch(api.base + '/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  expect(bad.status).toBe(400);
  expect(await bad.json()).toMatchObject({ error: { code: 'INVALID_JSON' } });
  const missing = await call('/unknown');
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
});

it('разрешает CORS только для указанных адресов', async () => {
  const url = api.base + '/categories';
  const allowed = await fetch(url, { headers: { Origin: origin } });
  expect(allowed.headers.get('access-control-allow-origin')).toBe(origin);
  expect(await allowed.json()).toContainEqual({ id: 'food', name: 'Продукты', type: 'expense' });
  const blocked = await fetch(url, { headers: { Origin: 'https://example.test' } });
  expect(blocked.status).toBe(403);
  expect(blocked.headers.has('access-control-allow-origin')).toBe(false);
});

it('не открывает прежнюю базу с разделением данных по аккаунтам', () => {
  const oldPath = join(directory, 'previous.sqlite');
  const old = new DatabaseSync(oldPath);
  try {
    old.exec('PRAGMA user_version=1');
    expect(() => createServerApp({ dbPath: oldPath, origins: [] })).toThrow('Несовместимая база');
    expect(old.prepare('PRAGMA user_version').get()?.user_version).toBe(1);
  } finally {
    old.close();
    unlinkSync(oldPath);
  }
});
