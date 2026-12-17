import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './scripts/e2e',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3011/',
    trace: 'retain-on-failure',
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
  },
  projects: [
    { name: 'desktop-api', use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: 'mobile-api',
      use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm start',
    env: { PORT: '3011', DATABASE_PATH: ':memory:', VITE_API_URL: '/api' },
    url: 'http://127.0.0.1:3011/api/health',
    reuseExistingServer: false,
  },
});
