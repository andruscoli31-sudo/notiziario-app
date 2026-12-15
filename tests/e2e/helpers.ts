import { expect, type Page } from '@playwright/test';

/** Raccoglie errori in console/pagina; i tile di OpenStreetMap vengono simulati (nessuna rete). */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  void page.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: png }));
  return errors;
}

export async function openApp(page: Page, hash = '') {
  await page.goto('./' + hash);
  await expect(page.getByRole('navigation')).toBeVisible();
}
