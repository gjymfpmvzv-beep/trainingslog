import type { ISODate } from './types';

export const toISO = (d: Date): ISODate =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Stunde, ab der ein neuer Tag zählt (0 = Mitternacht; für Schicht- und Nachtarbeit bis 5 Uhr). */
let dayStartHour = 0;
export const setDayStartHour = (h: number) => {
  dayStartHour = Number.isFinite(h) ? Math.min(5, Math.max(0, Math.round(h))) : 0;
};
/** Heutiges Datum; vor der Tagesgrenze zählt noch der Vortag. */
export const todayISO = (now: Date = new Date()): ISODate => toISO(new Date(now.getTime() - dayStartHour * 3600 * 1000));

/** Mittags anlegen, damit Zeitumstellungen das Datum nicht verschieben. */
export const fromISO = (iso: ISODate): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
};

export const addDays = (iso: ISODate, n: number): ISODate => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const daysBetween = (a: ISODate, b: ISODate): number =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);

export const isISODate = (v: unknown): v is ISODate =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(fromISO(v).getTime());

export const formatDay = (iso: ISODate): string =>
  fromISO(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
