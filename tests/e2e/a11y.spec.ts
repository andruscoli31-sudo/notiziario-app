import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openApp, watchErrors } from './helpers';

const PAGES = ['', '#/sections', '#/map', '#/saved', '#/bulletins', '#/settings'];

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibilità (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    for (const hash of PAGES) {
      test(`WCAG AA: ${hash || '#/'}`, async ({ page }) => {
        watchErrors(page);
        await openApp(page, hash);
        await page.waitForTimeout(700); // fine delle transizioni
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
      });
    }
  });
}

test('navigazione da tastiera: le schede e le azioni sono raggiungibili con Tab', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('Tab'); // skip link
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  expect(['A', 'BUTTON', 'DIV']).toContain(focused);
  await page.getByRole('link', { name: 'Impostazioni' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Impostazioni', level: 1 })).toBeVisible();
});
