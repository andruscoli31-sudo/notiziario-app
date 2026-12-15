import { expect, test } from '@playwright/test';
import { openApp, watchErrors } from './helpers';

const API = 'http://localhost:8787';
const TOKEN = 'e2e-only-token-0123456789abcdef';

test.describe('app collegata al Worker (feed di prova, workerd locale)', () => {
  test.use({ serviceWorkers: 'allow' });
  test.describe.configure({ mode: 'serial' });

  test('il feed mostra articoli reali del server (non quelli di esempio)', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page);
    await expect(page.getByRole('article').first()).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => page.getByRole('article').count(), { timeout: 15_000 }).toBeGreaterThan(20);
    await expect(page.getByText('Dati di esempio')).toHaveCount(0);
    await expect(page.getByRole('article').first().locator('.meta')).toContainText(/ANSA|BBC News|Le Monde|Il Post|Nature|Science/);
    expect(errors).toEqual([]);
  });

  test('bollettino caricato con token → l’app lo scarica; il link della notifica lo mette in evidenza; resta offline', async ({ page, context, request }) => {
    const errors = watchErrors(page);
    const feed = await (await request.get(`${API}/api/feed`)).json();
    expect(feed.articles.length).toBeGreaterThan(20);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
    const body = { slot: '07:00', date: today, articles: feed.articles.slice(0, 12) };
    expect((await request.post(`${API}/api/bulletins`, { data: body })).status()).toBe(401);
    const up = await request.post(`${API}/api/bulletins`, { data: body, headers: { authorization: `Bearer ${TOKEN}` } });
    expect(up.status()).toBe(201);

    await openApp(page, `#/bulletins?open=${today}-07%3A00&slot=07%3A00`);
    await expect(page.getByRole('heading', { name: 'Dalla notifica' })).toBeVisible({ timeout: 15_000 });
    const card = page.getByTestId('latest-bulletin');
    await expect(card.getByRole('listitem')).toHaveCount(12);

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('latest-bulletin').getByRole('listitem')).toHaveCount(12);
    await page.getByRole('link', { name: 'Notizie' }).click();
    await expect(page.getByRole('article').first()).toBeVisible();
    await context.setOffline(false);
    expect(errors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
  });

  test('impostazioni: notifiche solo dopo un’azione dell’utente; fonti escluse rifiutate', async ({ page, context }) => {
    await context.grantPermissions(['notifications']);
    const errors = watchErrors(page);
    await openApp(page, '#/settings');
    await expect(page.getByRole('heading', { name: 'Notifiche' })).toBeVisible();
    await expect(page.getByText(/Il permesso viene chiesto solo quando premi il pulsante/)).toBeVisible();
    // nessuna richiesta di permesso all'apertura
    expect(await page.evaluate(() => (window as unknown as { __asked?: boolean }).__asked ?? false)).toBe(false);
    const btn = page.getByRole('button', { name: 'Attiva le notifiche' });
    await expect(btn).toBeVisible();
    await btn.click();
    // Senza accesso al servizio push di Google in ambiente di test l'attivazione fallisce: l'app deve restare utilizzabile.
    await expect(page.getByRole('alert').filter({ hasText: /Non è stato possibile|Permesso negato/ }).or(page.getByRole('button', { name: 'Disattiva le notifiche' }))).toBeVisible({ timeout: 15_000 });

    const url = page.getByLabel('Fonte personale (URL RSS)');
    await url.fill('https://news.example.co.il/rss');
    await page.getByRole('button', { name: 'Aggiungi', exact: true }).first().click();
    await expect(page.getByRole('alert').filter({ hasText: 'escluse' })).toBeVisible();
    await url.fill('http://example.com/rss');
    await page.getByRole('button', { name: 'Aggiungi', exact: true }).first().click();
    await expect(page.getByRole('alert').filter({ hasText: 'https' })).toBeVisible();
    expect(errors.filter((e) => !/push|Registration failed|subscribe/i.test(e))).toEqual([]);
  });
});
