import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test.describe('PWA e offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('PWA: manifest valido e service worker attivo', async ({ page }) => {
    await openApp(page);
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await page.request.get(new URL(href!, page.url()).toString())).json();
    expect(manifest).toMatchObject({ display: 'standalone', short_name: 'Notiziario' });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    const ready = await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
    expect(ready).toBe(true);
  });

  test('offline: gli articoli già caricati restano leggibili', async ({ page, context }) => {
    await openApp(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // il SW controlla la pagina
    await expect(page.getByRole('article').first()).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('article').first()).toBeVisible();
    await page.getByRole('link', { name: 'Leggi' }).first().click();
    await expect(page.getByRole('dialog').getByRole('heading', { level: 1 })).toBeVisible();
    await context.setOffline(false);
  });
});
