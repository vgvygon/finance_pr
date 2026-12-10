import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './scripts/browser',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173/finance_pr/',
    trace: 'retain-on-failure',
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
    {
      name: 'mobile',
      use: {
        browserName: 'chromium',
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command:
      'npm run build:demo && npm run preview -- --port 4173 --strictPort --base /finance_pr/',
    url: 'http://127.0.0.1:4173/finance_pr/',
    reuseExistingServer: !process.env.CI,
  },
});
