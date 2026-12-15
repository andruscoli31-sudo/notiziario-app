import { expect, test } from '@playwright/test';
import { openApp, watchErrors } from './helpers';

test.describe('flussi principali (dati di esempio)', () => {
  test('feed: scorrimento, apertura e chiusura della lettura, font regolabile', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page);
    const cards = page.getByRole('article');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(10);

    // scorre alla seconda card
    await page.getByRole('feed').evaluate((el) => el.scrollTo({ top: el.clientHeight }));
    await expect(cards.nth(1).getByRole('heading')).toBeInViewport();

    await cards.nth(1).getByRole('link', { name: 'Leggi' }).click();
    const reader = page.getByRole('dialog');
    await expect(reader).toBeVisible();
    await expect(reader.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(reader.getByText('Immagine:')).toBeVisible();
    await expect(reader.getByRole('link', { name: /Apri l’originale/ })).toHaveAttribute('href', /example\.org/);

    const fs = () => reader.locator('article p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const before = await fs();
    await reader.getByRole('button', { name: 'Aumenta il carattere' }).click();
    await expect.poll(fs).toBeGreaterThan(before);

    await reader.getByRole('button', { name: 'Indietro' }).click();
    await expect(page.getByRole('feed')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('salvataggio: la notizia resta dopo il riavvio e compare nella raccolta con ricerca', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page);
    const first = page.getByRole('article').first();
    const title = (await first.getByRole('heading').innerText()).trim();
    await first.getByTestId('save').click();
    await expect(first.getByTestId('save')).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(page.getByRole('article').first().getByTestId('save')).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('link', { name: 'Raccolta' }).click();
    await expect(page.getByRole('link', { name: new RegExp(title.slice(0, 20)) })).toBeVisible();
    await page.getByRole('searchbox').fill('zzz-nessun-risultato');
    await expect(page.getByText('Nessun risultato.')).toBeVisible();
    await page.getByRole('searchbox').fill(title.slice(0, 12));
    await expect(page.getByRole('list').getByRole('listitem')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('impostazioni: tema, lingua, animazioni, orari bollettini', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, '#/settings');
    await page.getByRole('button', { name: 'Scuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Vivaci' }).click();
    await expect(page.getByRole('button', { name: 'Vivaci' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // dopo il riavvio le preferenze restano
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();

    // default 07:00 e 20:00; si può arrivare a tre orari, non oltre
    await expect(page.getByRole('button', { name: 'Remove time 20:00' })).toBeVisible();
    await page.getByRole('button', { name: 'Add time' }).click();
    await expect(page.getByRole('button', { name: 'Add time' })).toHaveCount(0);
    await page.getByRole('button', { name: /Remove time 13:00|Remove time 19:00|Remove time 09:00/ }).click();
    await expect(page.getByRole('button', { name: 'Add time' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('fonti: attivare una fonte esclusa cambia il feed; fonte personale validata', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page);
    await expect(page.getByRole('article').first()).toBeVisible();
    const total = await page.getByRole('article').count();

    await page.getByRole('link', { name: 'Impostazioni' }).click();
    await expect(page.getByText('Esclusa di default (fonte israeliana)')).toBeVisible();
    await page.getByRole('checkbox', { name: /Fonte esclusa A/ }).check();
    await page.getByRole('link', { name: 'Notizie' }).click();
    await expect(page.getByRole('article')).toHaveCount(total + 1);

    await page.getByRole('link', { name: 'Impostazioni' }).click();
    await page.getByRole('checkbox', { name: /Mondo Esempio/ }).uncheck();
    await page.getByRole('link', { name: 'Notizie' }).click();
    await expect.poll(() => page.getByRole('article').count()).toBeLessThan(total);

    await page.getByRole('link', { name: 'Impostazioni' }).click();
    const url = page.getByLabel('Fonte personale (URL RSS)');
    await url.fill('ftp://esempio.it/feed');
    await page.getByRole('button', { name: 'Aggiungi', exact: true }).first().click();
    await expect(page.getByRole('alert').filter({ hasText: 'http' })).toBeVisible();
    await url.fill('https://esempio.it/feed.xml');
    await page.getByRole('button', { name: 'Aggiungi', exact: true }).first().click();
    await expect(page.getByText('https://esempio.it/feed.xml')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('mappa: tap su un pin apre le notizie; area per continente filtra il feed', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, '#/map');
    await expect(page.getByTestId('map')).toBeVisible();
    const pin = page.locator('.leaflet-marker-icon[title^="Roma"]');
    await expect(pin).toBeVisible();
    await pin.click();
    const sheet = page.getByRole('region', { name: 'Notizie a Roma' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('link').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Indietro' }).click();

    await page.getByRole('button', { name: 'Oceania' }).click();
    await page.getByRole('button', { name: 'Mostra nel feed' }).click();
    await expect(page.getByRole('button', { name: /Rimuovi filtro area: Oceania/ })).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
    const n = await page.getByRole('article').count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(5);
    await expect(page.getByRole('article').first().getByText(/Canberra|Wellington/)).toBeVisible();
    await page.getByRole('button', { name: /Rimuovi filtro area/ }).click();
    await expect.poll(() => page.getByRole('article').count()).toBeGreaterThan(10);
    expect(errors).toEqual([]);
  });

  test('mappa: rettangolo disegnato con due tocchi', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, '#/map');
    const map = page.getByTestId('map');
    await expect(map).toBeVisible();
    await page.getByRole('button', { name: 'Disegna rettangolo' }).click();
    await expect(page.getByText('Tocca il primo angolo del rettangolo')).toBeVisible();
    const box = (await map.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.15);
    await expect(page.getByText('Tocca l’angolo opposto')).toBeVisible();
    await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.5);
    await expect(page.getByRole('button', { name: 'Mostra nel feed' })).toBeVisible();
    await page.getByRole('button', { name: 'Mostra nel feed' }).click();
    await expect(page.getByRole('button', { name: /Rimuovi filtro area: Area personalizzata/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('sezioni e argomenti personali', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, '#/sections');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await page.getByRole('tab', { name: 'Economia' }).click();
    await expect(page.getByRole('tab', { name: 'Economia' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('list').getByRole('listitem').first()).toBeVisible();

    await page.getByRole('link', { name: 'Impostazioni' }).click();
    await page.getByLabel('Nuovo argomento').fill('Sport');
    await page.getByRole('button', { name: 'Aggiungi', exact: true }).last().click();
    await page.getByRole('link', { name: 'Sezioni' }).click();
    await page.getByRole('tab', { name: 'Sport' }).click();
    await expect(page.getByText('Nessuna notizia in questa sezione.')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('bollettini: ultimo e archivio generati localmente', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page, '#/bulletins');
    const latest = page.getByTestId('latest-bulletin');
    await expect(latest).toBeVisible();
    expect(await latest.getByRole('listitem').count()).toBeGreaterThanOrEqual(3);
    await expect(page.getByRole('heading', { name: 'Archivio' })).toBeVisible();
    await page.locator('details.bulletin summary').first().click();
    await expect(page.locator('details.bulletin[open] a').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('soglia di pulizia a 1 giorno: elimina le vecchie, conserva le salvate', async ({ page }) => {
    const errors = watchErrors(page);
    await openApp(page);
    await expect(page.getByRole('article').first()).toBeVisible();
    const total = await page.getByRole('article').count();
    // salva l'ultima notizia (la più vecchia) del feed
    await page.getByRole('feed').evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    const last = page.getByRole('article').last();
    const title = (await last.getByRole('heading').innerText()).trim();
    await last.getByTestId('save').click();

    await page.getByRole('link', { name: 'Impostazioni' }).click();
    const days = page.getByLabel('Giorni di conservazione');
    await days.fill('1');
    await page.getByRole('button', { name: 'Esegui la pulizia ora' }).click();
    await expect(page.getByRole('status').getByText(/Eliminati \d+ articoli/)).toBeVisible();

    await page.reload();
    await page.getByRole('link', { name: 'Notizie' }).click();
    await expect(page.getByRole('article').first()).toBeVisible();
    const left = await page.getByRole('article').count();
    expect(left).toBeLessThan(total);
    expect(left).toBeGreaterThanOrEqual(2);
    await page.getByRole('link', { name: 'Raccolta' }).click();
    await expect(page.getByRole('link', { name: new RegExp(title.slice(0, 20)) })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
