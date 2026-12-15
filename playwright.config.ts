import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// Su alcune macchine il Chromium preinstallato non coincide con la versione di Playwright.
const pre = '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_CHROMIUM ?? (existsSync(pre) ? pre : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    ...devices['Pixel 7'],
    locale: 'it-IT',
    // Il service worker aggirerebbe i mock di rete: lo si attiva solo nei test PWA/offline.
    serviceWorkers: 'block',
    launchOptions: { executablePath, args: ['--no-sandbox'] },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
