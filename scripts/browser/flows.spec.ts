import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-26T09:00:00Z'));
});
test('лендинг и все маршруты production-сборки доступны под /finance_pr/', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Управляй');
  await page.getByRole('link', { name: 'Открыть FinTrack' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Обзор финансов' })).toBeVisible();
  await page.getByRole('link', { name: 'Перейти к содержимому' }).focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('main-content');
  await expect(page.getByRole('heading', { level: 1, name: 'Обзор финансов' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page).toHaveScreenshot('overview.png', { fullPage: true });
  await page.getByRole('link', { name: 'Операции', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Операции' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page).toHaveScreenshot('transactions.png', { fullPage: true });
  await page.reload();
  await expect(page.getByText('Продукты на неделю', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Добавить операцию' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Новая операция' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page).toHaveScreenshot('form.png', { fullPage: true });
  await page.getByRole('link', { name: 'Аналитика', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Аналитика' })).toBeVisible();
  await expect(page).toHaveScreenshot('analytics.png', { fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});

test('добавление → фильтры → редактирование → удаление → перезагрузка', async ({ page }) => {
  await page.goto('app/#/transactions/new');
  await expect(page.getByRole('heading', { name: 'Новая операция', exact: true })).toBeVisible();
  await page.getByLabel('Описание', { exact: true }).fill('Покупка для теста');
  await page.getByLabel('Сумма, ₽', { exact: true }).fill('123,45');
  await page.getByLabel('Категория', { exact: true }).selectOption('food');
  await page.getByLabel('Дата', { exact: true }).fill('2026-11-26');
  await page.getByRole('button', { name: 'Добавить операцию', exact: true }).click();
  await expect(page.getByText('Операция добавлена. Показатели пересчитаны.')).toBeVisible();
  await page.getByLabel('Поиск по описанию').fill('Покупка для теста');
  await page.getByLabel('Тип', { exact: true }).selectOption('expense');
  await page.getByRole('button', { name: 'Расширенные фильтры' }).click();
  await page.getByLabel('Категория', { exact: true }).selectOption('food');
  await page.getByLabel('Дата от').fill('2026-11-26');
  await page.getByLabel('Дата до').fill('2026-11-26');
  await page.getByLabel('Сумма от, ₽').fill('123');
  await page.getByLabel('Сумма до, ₽').fill('124');
  await expect(page.getByText('Найдено: 1 из 9')).toBeVisible();
  await page.getByRole('button', { name: 'Расширенные фильтры' }).click();
  await expect(page.getByText('Найдено: 1 из 9')).toBeVisible();
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  await page.getByRole('link', { name: 'Изменить: Покупка для теста' }).click();
  await page.getByLabel('Сумма, ₽', { exact: true }).fill('200,29');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  const row = page.getByRole('listitem').filter({ hasText: 'Покупка для теста' });
  await expect(row).toContainText('200,29');
  await page.getByRole('link', { name: 'Обзор', exact: true }).click();
  await expect(page.locator('.metric-card').filter({ hasText: 'Общий баланс' })).toContainText(
    '70 219,21',
  );
  await page.getByRole('link', { name: 'Аналитика', exact: true }).click();
  await expect(page.getByRole('img', { name: /Расходы за/ })).toHaveAttribute(
    'aria-label',
    /26.780,79/,
  );
  await page.getByRole('link', { name: 'Операции', exact: true }).click();
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  page.once('dialog', (dialog) => {
    void dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Удалить: Покупка для теста' }).click();
  await expect(page.getByText('Покупка для теста', { exact: true })).toBeVisible();
  page.once('dialog', (dialog) => {
    void dialog.accept();
  });
  await page.getByRole('button', { name: 'Удалить: Покупка для теста' }).click();
  await expect(page.getByText('Операция удалена. Показатели пересчитаны.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Операции' })).toBeVisible();
  await expect(page.getByText('Покупка для теста', { exact: true })).toHaveCount(0);
});

test('лимит месяца, превышение бюджета, сохранение и ошибка API с повтором', async ({ page }) => {
  await page.goto('app/#/analytics');
  await expect(page.getByRole('heading', { level: 1, name: 'Аналитика' })).toBeVisible();
  const category = page
    .locator('.category-card')
    .filter({ has: page.getByRole('heading', { name: 'Продукты', exact: true }) });
  await expect(category.getByRole('button', { name: 'Изменить лимит' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Редактировать месячные лимиты' }).click();
  await category.getByLabel('Лимит: Продукты, ₽').fill('1000');
  await category.getByRole('button', { name: 'Изменить лимит' }).click();
  await expect(category.getByText('Превышение на', { exact: false })).toBeVisible();
  await expect(category.getByRole('status')).toContainText('Лимит сохранён');
  await page.getByRole('button', { name: 'Готово', exact: true }).click();
  await expect(category.getByRole('button', { name: 'Изменить лимит' })).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Редактировать месячные лимиты' }).click();
  await expect(page.getByLabel('Лимит: Продукты, ₽')).toHaveValue('1000.00');
  await page.getByLabel('Месяц', { exact: true }).fill('2027-02');
  await expect(page.getByRole('heading', { name: 'Нет расходов за этот месяц' })).toBeVisible();
  await expect(page.getByLabel('Лимит: Продукты, ₽')).toHaveValue('');
  await page.getByLabel('Лимит: Продукты, ₽').fill('5000');
  await category.getByRole('button', { name: 'Установить лимит' }).click();
  await expect(category.getByRole('status')).toContainText('Лимит сохранён');
  await page.getByLabel('Месяц', { exact: true }).fill('2026-11');
  await expect(page.getByLabel('Лимит: Продукты, ₽')).toHaveValue('1000.00');
  await page.getByText('Демонстрация mock API', { exact: true }).click();
  await page.getByRole('button', { name: 'Показать ошибку API' }).click();
  await expect(page.getByRole('alert')).toContainText('Демонстрационная ошибка mock API');
  await page.getByRole('button', { name: 'Повторить запрос' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Аналитика' })).toBeVisible();
});

test('режимы редактирования, панель фильтров и сохранение скрытых условий', async ({ page }) => {
  await page.goto('app/#/transactions');
  const history = page.getByRole('region', { name: 'История операций', exact: true });
  await expect(history).toBeVisible();
  await expect(history.getByRole('link', { name: /^Изменить:/ })).toHaveCount(0);
  await expect(history.getByRole('button', { name: /^Удалить:/ })).toHaveCount(0);
  await history.getByRole('button', { name: 'Редактировать операции' }).focus();
  await page.keyboard.press('Enter');
  await expect(history.getByRole('link', { name: /^Изменить:/ })).toHaveCount(8);
  await expect(history.getByRole('button', { name: /^Удалить:/ })).toHaveCount(8);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page).toHaveScreenshot('transactions-editing.png', { fullPage: true });
  await history.getByRole('button', { name: 'Готово' }).click();
  await expect(history.getByRole('button', { name: /^Удалить:/ })).toHaveCount(0);

  const settings = page.getByRole('button', { name: 'Расширенные фильтры' });
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByLabel('Категория', { exact: true })).toBeHidden();
  await settings.focus();
  await page.keyboard.press('Enter');
  await expect(settings).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page).toHaveScreenshot('transactions-filters.png', { fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByLabel('Поиск по описанию').fill('Продукты');
  await page.getByLabel('Тип', { exact: true }).selectOption('expense');
  await page.getByLabel('Категория', { exact: true }).selectOption('food');
  await page.getByLabel('Дата от').fill('2026-11-01');
  await page.getByLabel('Дата до').fill('2026-11-30');
  await page.getByLabel('Сумма от, ₽').fill('100');
  await page.getByLabel('Сумма до, ₽').fill('3000');
  await page.getByLabel('Сортировка').selectOption('amount-asc');
  await expect(page.getByText('Найдено: 1 из 8')).toBeVisible();
  await settings.click();
  await expect(settings).toHaveAccessibleDescription('Применены расширенные фильтры');
  await expect(settings.locator('.filter-indicator')).toBeVisible();
  await expect(page.getByText('Найдено: 1 из 8')).toBeVisible();
  await expect(page.getByLabel('Категория', { exact: true })).toBeHidden();
  await settings.click();
  await expect(page.getByLabel('Категория', { exact: true })).toHaveValue('food');
  await expect(page.getByLabel('Дата от')).toHaveValue('2026-11-01');
  await expect(page.getByLabel('Дата до')).toHaveValue('2026-11-30');
  await expect(page.getByLabel('Сумма от, ₽')).toHaveValue('100');
  await expect(page.getByLabel('Сумма до, ₽')).toHaveValue('3000');
  await expect(page.getByLabel('Сортировка')).toHaveValue('amount-asc');
  if (test.info().project.name === 'mobile') {
    await page.setViewportSize({ width: 320, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.setViewportSize({ width: 375, height: 812 });
  }
  await settings.click();
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(page.getByText('Найдено: 8 из 8')).toBeVisible();
  await expect(settings.locator('.filter-indicator')).toHaveCount(0);
  await expect(settings).toHaveAttribute('aria-expanded', 'false');

  await page.getByRole('link', { name: 'Аналитика', exact: true }).click();
  const budgets = page.getByRole('region', { name: 'Категории и месячные лимиты' });
  await expect(budgets.getByRole('button', { name: 'Изменить лимит' })).toHaveCount(0);
  await expect(budgets.getByRole('button', { name: 'Убрать лимит' })).toHaveCount(0);
  await expect(budgets.getByRole('button', { name: 'Установить лимит' })).toBeVisible();
  await budgets.getByRole('button', { name: 'Редактировать месячные лимиты' }).click();
  await expect(budgets.getByRole('button', { name: 'Изменить лимит' })).toHaveCount(4);
  await expect(budgets.getByRole('button', { name: 'Убрать лимит' })).toHaveCount(4);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page).toHaveScreenshot('analytics-editing.png', { fullPage: true });
  await budgets.getByRole('button', { name: 'Готово' }).click();
  await expect(budgets.getByRole('button', { name: 'Изменить лимит' })).toHaveCount(0);
  await expect(budgets.getByRole('button', { name: 'Убрать лимит' })).toHaveCount(0);
  await expect(page.getByText('FinTrack 2026', { exact: true })).toBeVisible();
  await expect(page.getByText('Учебный проект · этап 03', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Frontend MVP/)).toHaveCount(0);
});
