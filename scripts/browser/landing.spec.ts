import { expect, test } from '@playwright/test';

for (const landing of ['./', 'index.html', './#features']) {
  test(`переход с лендинга ${landing} загружает приложение и production-ресурсы`, async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = [];
    const apiRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.includes('/api/')) apiRequests.push(request.url());
    });
    const resources: { url: string; status: number; type: string; contentType: string }[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) => {
      if (['document', 'script', 'stylesheet'].includes(request.resourceType()))
        errors.push(request.url() + ': ' + request.failure()?.errorText);
    });
    page.on('response', (response) => {
      const type = response.request().resourceType();
      if (type === 'script' || type === 'stylesheet')
        resources.push({
          url: response.url(),
          status: response.status(),
          type,
          contentType: response.headers()['content-type'] ?? '',
        });
    });

    await page.goto(landing);
    const links = page.getByRole('link', { name: 'Открыть FinTrack', exact: true });
    await expect(links).toHaveCount(1);
    await expect(links).toHaveAttribute('href', './app/');
    const appURL = new URL('./app/', baseURL).href;
    expect(await links.evaluate((link: HTMLAnchorElement) => link.href)).toBe(appURL);
    await links.click();
    await expect(page).toHaveURL(appURL);
    await expect(page.getByRole('heading', { level: 1, name: 'Обзор финансов' })).toBeVisible();

    expect(resources.length).toBeGreaterThanOrEqual(3);
    for (const resource of resources) {
      expect(resource.status, resource.url).toBe(200);
      expect(new URL(resource.url).pathname).toMatch(/^\/finance_pr\/assets\//);
      expect(resource.contentType).toMatch(
        resource.type === 'script' ? /^(application|text)\/javascript/ : /^text\/css/,
      );
    }
    expect(errors).toEqual([]);

    await page.getByRole('link', { name: 'Операции', exact: true }).click();
    await expect(page).toHaveURL(appURL + '#/transactions');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Операции' })).toBeVisible();
    expect(errors).toEqual([]);
    expect(apiRequests).toEqual([]);
  });
}
