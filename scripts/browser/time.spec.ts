import { expect, test } from '@playwright/test';
import type { Database } from '../../src/types';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-26T09:00:00Z'));
});

test('время и порядок создания совпадают в истории и обзоре, сохраняются после редактирования и перезагрузки', async ({
  page,
}) => {
  await page.goto('app/#/transactions');
  const history = page.getByRole('region', { name: 'История операций' });
  await expect(history).toBeVisible();
  for (const [description, time] of [
    ['Первая в одну минуту', '12:34'],
    ['Вторая в одну минуту', '12:34'],
    ['Утренняя операция', '08:00'],
  ]) {
    await page.getByRole('link', { name: 'Добавить операцию' }).click();
    await expect(page.getByLabel('Дата', { exact: true })).toHaveValue('2026-11-26');
    // 09:00 UTC is 12:00 in the configured user timezone, Europe/Moscow.
    await expect(page.getByLabel('Время', { exact: true })).toHaveValue('12:00');
    await page.getByLabel('Описание', { exact: true }).fill(description);
    await page.getByLabel('Сумма, ₽', { exact: true }).fill('100');
    await page.getByLabel('Категория', { exact: true }).selectOption('food');
    await page.getByLabel('Время', { exact: true }).fill(time);
    await page.getByRole('button', { name: 'Добавить операцию', exact: true }).click();
    await expect(page.getByText('Операция добавлена. Показатели пересчитаны.')).toBeVisible();
  }
  const expectedOrder = ['Вторая в одну минуту', 'Первая в одну минуту', 'Утренняя операция'];
  expect((await history.locator('.operation-info strong').allTextContents()).slice(0, 3)).toEqual(
    expectedOrder,
  );
  await expect(history.getByRole('listitem').filter({ hasText: expectedOrder[0] })).toContainText(
    '26.11.2026, 12:34',
  );
  const before = await page.evaluate(() => {
    const database = JSON.parse(localStorage.getItem('fintrack.database.v1')!) as Database;
    return database.transactions.find((t) => t.description === 'Первая в одну минуту')?.createdAt;
  });
  expect(typeof before).toBe('number');
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  await page.getByRole('link', { name: 'Изменить: Первая в одну минуту' }).click();
  await expect(page.getByLabel('Время', { exact: true })).toHaveValue('12:34');
  await page.getByLabel('Сумма, ₽', { exact: true }).fill('200');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(page.getByText('Изменения сохранены. Показатели пересчитаны.')).toBeVisible();
  expect((await history.locator('.operation-info strong').allTextContents()).slice(0, 3)).toEqual(
    expectedOrder,
  );
  expect(
    await page.evaluate(() => {
      const database = JSON.parse(localStorage.getItem('fintrack.database.v1')!) as Database;
      return database.transactions.find((t) => t.description === 'Первая в одну минуту')?.createdAt;
    }),
  ).toBe(before);
  await page.reload();
  await expect(history).toBeVisible();
  expect((await history.locator('.operation-info strong').allTextContents()).slice(0, 3)).toEqual(
    expectedOrder,
  );
  await page.getByRole('link', { name: 'Обзор', exact: true }).click();
  const recent = page.locator('.overview-grid .operation-info strong');
  await expect(recent).toHaveCount(5);
  expect((await recent.allTextContents()).slice(0, 3)).toEqual(expectedOrder);
  await page.reload();
  await expect(recent).toHaveCount(5);
  expect((await recent.allTextContents()).slice(0, 3)).toEqual(expectedOrder);
});

test('старая база без времени открывается без перезаписи и сохраняется при редактировании', async ({
  page,
}) => {
  const old = {
    id: 'z-legacy',
    description: 'Старая первая',
    amount: 10000,
    type: 'expense',
    categoryId: 'food',
    date: '2026-11-26',
  };
  const raw = JSON.stringify({
    version: 1,
    categories: [{ id: 'food', name: 'Продукты', type: 'expense' }],
    budgets: [{ id: 'legacy-budget', categoryId: 'food', month: 11, year: 2026, limit: 100000 }],
    transactions: [old, { ...old, id: 'a-legacy', description: 'Старая вторая', amount: 20000 }],
  });
  await page.addInitScript((database) => {
    if (localStorage.getItem('fintrack.database.v1') === null)
      localStorage.setItem('fintrack.database.v1', database);
  }, raw);
  await page.goto('app/#/transactions');
  const history = page.getByRole('region', { name: 'История операций' });
  await expect(history.getByRole('listitem')).toHaveCount(2);
  expect(await history.locator('.operation-info strong').allTextContents()).toEqual([
    'Старая первая',
    'Старая вторая',
  ]);
  await expect(history.getByText('26.11.2026, время не указано', { exact: true })).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('fintrack.database.v1'))).toBe(raw);
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  await page.getByRole('link', { name: 'Изменить: Старая первая' }).click();
  await expect(page.getByLabel('Время', { exact: true })).toHaveValue('');
  await expect(page.getByText(/Время этой операции неизвестно/)).toBeVisible();
  await expect(page).toHaveScreenshot('form-legacy-time.png', { fullPage: true });
  if (test.info().project.name === 'mobile') {
    await page.setViewportSize({ width: 320, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.setViewportSize({ width: 375, height: 812 });
  }
  await page.getByLabel('Описание', { exact: true }).fill('Старая первая уточнена');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(page.getByText('Изменения сохранены. Показатели пересчитаны.')).toBeVisible();
  await page.reload();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  expect(await history.locator('.operation-info strong').allTextContents()).toEqual([
    'Старая первая уточнена',
    'Старая вторая',
  ]);
  await expect(history.getByText('26.11.2026, время не указано', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  await page.getByRole('link', { name: 'Изменить: Старая первая уточнена' }).click();
  await page.getByLabel('Время', { exact: true }).fill('18:45');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(history.getByText('26.11.2026, 18:45', { exact: true })).toBeVisible();
  await expect(history.getByText('26.11.2026, время не указано', { exact: true })).toHaveCount(1);
  await page.getByRole('link', { name: 'Аналитика', exact: true }).click();
  await expect(
    page.getByRole('progressbar', { name: 'Использование бюджета: Продукты' }),
  ).toHaveAttribute('value', '30000');
});
