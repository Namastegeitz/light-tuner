// Makes the store screenshots and banner: npx playwright test -c playwright.store.config.ts
import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

export default defineConfig({ ...base, testMatch: 'store.images.ts', fullyParallel: false });
