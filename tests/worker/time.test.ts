// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dueSlots, isValidTimeZone, zonedParts } from '../../worker/src/time';

const ROME = 'Europe/Rome';
const z = (iso: string) => Date.parse(iso);
const times = (iso: string, slots: string[], tz = ROME) => dueSlots(z(iso), tz, slots).map((d) => `${d.date} ${d.slot}`);

describe('orari locali e ora legale', () => {
  it('07:00 a Roma = 05:00 UTC in estate, 06:00 UTC in inverno', () => {
    expect(times('2026-06-15T05:00:00Z', ['07:00'])).toEqual(['2026-06-15 07:00']);
    expect(times('2026-06-15T06:00:00Z', ['07:00'])).toEqual([]);
    expect(times('2026-01-15T06:00:00Z', ['07:00'])).toEqual(['2026-01-15 07:00']);
    expect(times('2026-01-15T05:00:00Z', ['07:00'])).toEqual([]);
  });
  it('finestra di 10 minuti: scatta nei primi due giri del cron, non oltre', () => {
    expect(times('2026-06-15T05:00:00Z', ['07:00'])).toHaveLength(1);
    expect(times('2026-06-15T05:05:00Z', ['07:00'])).toHaveLength(1);
    expect(times('2026-06-15T05:10:00Z', ['07:00'])).toHaveLength(0);
    expect(times('2026-06-15T04:55:00Z', ['07:00'])).toHaveLength(0);
  });
  it('salto in avanti (29 marzo 2026, 02:00→03:00): 02:30 non esiste e non scatta mai; 03:00 e 01:30 sì', () => {
    const fired: string[] = [];
    for (let t = z('2026-03-28T23:00:00Z'); t < z('2026-03-29T04:00:00Z'); t += 5 * 60_000) {
      for (const d of dueSlots(t, ROME, ['02:30', '03:00', '01:30'])) fired.push(`${new Date(t).toISOString().slice(11, 16)}Z ${d.slot}`);
    }
    expect(fired.filter((f) => f.endsWith('02:30'))).toEqual([]);
    expect(fired.filter((f) => f.endsWith('03:00')).length).toBeGreaterThan(0);
    expect(fired[0]).toMatch(/^00:30Z 01:30/);
    expect(fired.some((f) => f.startsWith('01:00Z 03:00'))).toBe(true);
  });
  it('salto indietro (25 ottobre 2026, 03:00→02:00): 02:30 capita due volte, stessa data e slot (il marcatore evita il doppio invio)', () => {
    expect(times('2026-10-25T00:30:00Z', ['02:30'])).toEqual(['2026-10-25 02:30']); // ora legale
    expect(times('2026-10-25T01:30:00Z', ['02:30'])).toEqual(['2026-10-25 02:30']); // ora solare
  });
  it('slot a cavallo della mezzanotte appartiene al giorno precedente', () => {
    expect(times('2026-06-14T22:03:00Z', ['23:58'])).toEqual(['2026-06-14 23:58']);
  });
  it('altri fusi: stessa ora locale, istanti UTC diversi', () => {
    expect(times('2026-06-15T11:00:00Z', ['07:00'], 'America/New_York')).toEqual(['2026-06-15 07:00']); // EDT = UTC-4
    expect(times('2026-12-15T12:00:00Z', ['07:00'], 'America/New_York')).toEqual(['2026-12-15 07:00']); // EST = UTC-5
    expect(times('2026-06-14T21:00:00Z', ['07:00'], 'Australia/Sydney')).toEqual(['2026-06-15 07:00']);
  });
  it('slot non validi ignorati; fusi non validi rifiutati', () => {
    expect(times('2026-06-15T05:00:00Z', ['7:00', '25:00', '07:60'])).toEqual([]);
    expect(isValidTimeZone('Europe/Rome')).toBe(true);
    for (const bad of ['', 'Mars/Base', 'Europe/../etc', 'x'.repeat(80), 'rome']) expect(isValidTimeZone(bad), bad).toBe(false);
  });
  it('zonedParts: mezzanotte è 00:00, non 24:00', () => {
    expect(zonedParts(z('2026-06-14T22:00:00Z'), ROME)).toMatchObject({ date: '2026-06-15', hhmm: '00:00' });
  });
});
