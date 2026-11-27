import type { ISODate } from './types';

export const toISO = (d: Date): ISODate =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = (): ISODate => toISO(new Date());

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
