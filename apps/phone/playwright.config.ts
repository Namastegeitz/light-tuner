import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test',
  fullyParallel: true,
  reporter: [['list', { printSteps: false }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: 'msedge',
    viewport: { width: 390, height: 760 },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: 'en-US',
    timezoneId: 'America/New_York',
  },
  webServer: { command: 'npx vite preview', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
});
