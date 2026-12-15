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
  projects: [
    { name: 'sample', testIgnore: /server\.spec/, use: { baseURL: 'http://localhost:4173/' } },
    { name: 'server', testMatch: /server\.spec/, use: { baseURL: 'http://localhost:4174/' } },
  ],
  use: {
    ...devices['Pixel 7'],
    locale: 'it-IT',
    // Il service worker aggirerebbe i mock di rete: lo si attiva solo nei test PWA/offline.
    serviceWorkers: 'block',
    launchOptions: { executablePath, args: ['--no-sandbox'] },
  },
  webServer: [
    {
      command: 'npm run build && npm run preview',
      url: 'http://localhost:4173/',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    // --- Integrazione app ↔ Worker (workerd locale) ↔ feed di prova ---
    { command: 'node tests/worker/fixture-server.mjs', url: 'http://localhost:8790/ansa', reuseExistingServer: true },
    {
      command:
        'rm -rf .wrangler-test && npx wrangler dev --config worker/wrangler.toml --local --port 8787 --persist-to .wrangler-test' +
        ` --var 'FEED_OVERRIDES:${JSON.stringify(Object.fromEntries(['ansa', 'bbc', 'lemonde', 'ilpost', 'nature', 'science'].map((id) => [id, `http://localhost:8790/${id}`])))}'` +
        ' --var ALLOWED_ORIGINS:http://localhost:4174 --var UPLOAD_TOKEN:e2e-only-token-0123456789abcdef' +
        ' --var VAPID_PUBLIC_KEY:BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
      url: 'http://localhost:8787/health',
      reuseExistingServer: false,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
    {
      command: 'VITE_API_URL=http://localhost:8787 npx vite build --outDir dist-server && node tests/serve-static.mjs dist-server 4174',
      url: 'http://localhost:4174/',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
