/** Conversione degli orari con fusi e ora legale: mai orari UTC fissi. */

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return /^[A-Za-z_]+(\/[A-Za-z_+\-0-9]+)*$/.test(tz) && tz.length <= 64;
  } catch {
    return false;
  }
}

export function isValidSlot(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Data e ora locali di un istante nel fuso indicato. */
export function zonedParts(ts: number, tz: string): { date: string; minutes: number; hhmm: string } {
  const p: Record<string, string> = {};
  for (const part of fmt(tz).formatToParts(ts)) p[part.type] = part.value;
  const hour = p.hour === '24' ? '00' : p.hour;
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(hour) * 60 + Number(p.minute), hhmm: `${hour}:${p.minute}` };
}

export interface DueSlot {
  slot: string;
  /** Data locale in cui lo slot è iniziato. */
  date: string;
}

/**
 * Gli slot (orari locali "HH:MM") iniziati negli ultimi `windowMin` minuti.
 * Con il cron ogni 5 minuti e una finestra di 10 si tollera un ritardo di un giro;
 * i duplicati sono evitati dai marcatori di invio. Gli orari inesistenti per il salto
 * dell'ora legale (es. 02:30 l'ultima domenica di marzo a Roma) non scattano mai.
 */
export function dueSlots(now: number, tz: string, times: string[], windowMin = 10): DueSlot[] {
  const cur = zonedParts(now, tz);
  const out: DueSlot[] = [];
  for (const slot of new Set(times)) {
    if (!isValidSlot(slot)) continue;
    const [h, m] = slot.split(':').map(Number);
    let delta = cur.minutes - (h * 60 + m);
    if (delta < 0) delta += 1440; // slot di fine giornata precedente, visto dopo la mezzanotte
    if (delta < 0 || delta >= windowMin) continue;
    const startedAt = now - delta * 60_000;
    const slotLocal = zonedParts(startedAt, tz);
    if (slotLocal.hhmm !== slot) continue; // l'istante non corrisponde allo slot (salto d'ora legale)
    out.push({ slot, date: slotLocal.date });
  }
  return out.sort((a, b) => a.slot.localeCompare(b.slot));
}
