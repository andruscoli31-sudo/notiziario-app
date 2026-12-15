import { expect, test } from '@playwright/test';
import { openApp, watchErrors } from './helpers';

test('feed e lettura', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/feed.png' });
  await page.getByRole('link', { name: 'Leggi' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'test-results/reader.png' });
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page.getByRole('feed')).toBeVisible();
  expect(errors).toEqual([]);
});
