import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
const password = 'FinTrack-test-1234';
async function createAccount(page: Page) {
  const email = 'user-' + randomUUID() + '@example.test';
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click();
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Зарегистрироваться', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Обзор финансов' })).toBeVisible();
  return email;
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-10T09:00:00Z'));
});
test('Регистрация, операции, лимит и повторный вход через реальный API', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Открыть FinTrack', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Вход в FinTrack' })).toBeVisible();
  const email = await createAccount(page);
  await expect(page.getByText('Начните с первой операции')).toBeVisible();
  await page.getByRole('link', { name: 'Добавить операцию', exact: true }).first().click();
  await page.getByLabel('Описание', { exact: true }).fill('Покупка через сервер');
  await page.getByLabel('Сумма, ₽', { exact: true }).fill('123,45');
  await page.getByLabel('Дата', { exact: true }).fill('2026-12-10');
  await page.getByLabel('Время', { exact: true }).fill('12:34');
  await page.getByLabel('Категория', { exact: true }).selectOption('food');
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/transactions') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Добавить операцию', exact: true }).click();
  expect((await saved).status()).toBe(201);
  await expect(page.getByText('Покупка через сервер', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Покупка через сервер', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  await page.getByRole('link', { name: 'Изменить: Покупка через сервер' }).click();
  await expect(page.getByLabel('Время', { exact: true })).toHaveValue('12:34');
  await page.getByLabel('Сумма, ₽', { exact: true }).fill('200');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(page.getByText('Изменения сохранены. Показатели пересчитаны.')).toBeVisible();
  await page.getByRole('link', { name: 'Аналитика', exact: true }).click();
  const food = page.getByRole('region', { name: 'Продукты', exact: true });
  await food.getByLabel('Лимит: Продукты, ₽').fill('1000');
  await food.getByRole('button', { name: 'Установить лимит' }).click();
  await expect(food.getByRole('progressbar')).toHaveAttribute('value', '20000');
  await expect(food.getByText(/Осталось:/)).toContainText('800,00');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: test.info().outputPath('analytics-server.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.reload();
  await expect(food.getByText(/Осталось:/)).toContainText('800,00');
  await page.getByRole('button', { name: 'Редактировать месячные лимиты' }).click();
  page.once('dialog', (dialog) => {
    void dialog.accept();
  });
  await food.getByRole('button', { name: 'Убрать лимит' }).click();
  await expect(food.getByRole('button', { name: 'Установить лимит' })).toBeVisible();
  await page.getByRole('link', { name: 'Обзор', exact: true }).click();
  await expect(page.locator('.balance-card')).toContainText('-200,00');
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Вход в FinTrack' })).toBeVisible();
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Покупка через сервер', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Операции', exact: true }).click();
  await page.getByRole('button', { name: 'Редактировать операции' }).click();
  page.once('dialog', (dialog) => {
    void dialog.accept();
  });
  await page.getByRole('button', { name: 'Удалить: Покупка через сервер' }).click();
  await expect(page.getByRole('heading', { name: 'Операций пока нет' })).toBeVisible();
});
