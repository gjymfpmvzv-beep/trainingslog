import { weightTrend } from './calc';
import { addDays, daysBetween, fromISO } from './dates';
import type { CheckIn, Goal, ISODate, Meal, Settings } from './types';

/** Energie in 1 kg Körpermasse (Mischung aus Fett und Magermasse), gängige Näherung. */
export const KCAL_PER_KG = 7700;

/** Grundumsatz nach Mifflin-St Jeor. */
export function bmr(s: Pick<Settings, 'sex' | 'birthYear' | 'heightCm'>, weightKg: number, today: ISODate): number {
  const age = fromISO(today).getFullYear() - s.birthYear;
  return 10 * weightKg + 6.25 * s.heightCm - 5 * age + (s.sex === 'm' ? 5 : -161);
}

/** Startschätzung des Verbrauchs aus Profil und Aktivität. */
export const formulaTdee = (s: Pick<Settings, 'sex' | 'birthYear' | 'heightCm' | 'activity'>, weightKg: number, today: ISODate) =>
  Math.round((bmr(s, weightKg, today) * s.activity) / 10) * 10;

/** Tagesänderung des Kalorienziels für Ziel und Tempo (kg/Woche). */
export function goalOffset(goal: Goal, rate: number): number {
  const perDay = (Math.max(0, rate) * KCAL_PER_KG) / 7;
  return goal === 'gain' ? Math.round(perDay) : goal === 'cut' ? -Math.round(perDay) : 0;
}

/** Tage mit weniger als dieser Kalorienzahl gelten als unvollständig eingetragen. */
export const MIN_LOGGED_KCAL = 800;

export interface TdeeEstimate {
  tdee: number;
  /** Schätzung nur aus deinen Daten (ohne Mischung), falls genug Daten. */
  fromData: number | null;
  prior: number;
  intakeAvg: number | null;
  /** Änderung des Gewichtstrends im Zeitraum (kg). */
  trendChange: number | null;
  loggedDays: number;
  weighIns: number;
  /** 0–1: wie stark die eigenen Daten zählen. */
  confidence: number;
  windowDays: number;
}

/**
 * Verbrauch schätzen wie ein adaptiver Coach:
 * Verbrauch ≈ Ø gegessene kcal − (Trendänderung × 7700 / Tage).
 * Mit wenig Daten wird stärker die vorherige Schätzung (oder die Formel) genutzt.
 * Unvollständige Tage (< 800 kcal) zählen nicht, eine lückenhafte Woche wird also nicht bestraft.
 */
export function estimateTdee(input: {
  today: ISODate;
  meals: Pick<Meal, 'date' | 'kcal'>[];
  weights: { date: ISODate; weight: number }[];
  prior: number;
  windowDays?: number;
}): TdeeEstimate {
  const windowDays = input.windowDays ?? 21;
  const end = addDays(input.today, -1); // heute ist meist noch nicht fertig
  const start = addDays(end, -(windowDays - 1));
  const inWin = (d: ISODate) => d >= start && d <= end;

  const perDay = new Map<ISODate, number>();
  for (const m of input.meals) if (inWin(m.date)) perDay.set(m.date, (perDay.get(m.date) ?? 0) + m.kcal);
  const logged = [...perDay.values()].filter((k) => k >= MIN_LOGGED_KCAL);
  const intakeAvg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;

  const trend = weightTrend(input.weights.filter((w) => w.date <= end));
  const weighIns = input.weights.filter((w) => inWin(w.date)).length;
  const at = (d: ISODate) => [...trend].reverse().find((p) => p.date <= d) ?? null;
  const first = trend.find((p) => p.date >= start) ?? null;
  const tStart = at(start) ?? first;
  const tEnd = at(end);
  const span = tStart && tEnd ? daysBetween(tStart.date, tEnd.date) : 0;
  const trendChange = tStart && tEnd && span >= 7 ? tEnd.trend - tStart.trend : null;

  let fromData: number | null = null;
  if (intakeAvg !== null && trendChange !== null && logged.length >= 7 && weighIns >= 4) {
    fromData = intakeAvg - (trendChange * KCAL_PER_KG) / span;
  }
  const confidence = fromData === null ? 0 : Math.min(1, logged.length / 14) * Math.min(1, weighIns / 8);
  // Sprünge begrenzen: pro Check-in höchstens ±350 kcal von der vorherigen Schätzung.
  const blended = fromData === null ? input.prior : confidence * fromData + (1 - confidence) * input.prior;
  const tdee = Math.round(Math.max(input.prior - 350, Math.min(input.prior + 350, blended)) / 10) * 10;

  return {
    tdee,
    fromData: fromData === null ? null : Math.round(fromData),
    prior: input.prior,
    intakeAvg,
    trendChange,
    loggedDays: logged.length,
    weighIns,
    confidence,
    windowDays,
  };
}

/** Kalorienziel aus Verbrauch und Ziel, auf 10 gerundet, nie unter 1500 kcal. */
export const targetKcal = (tdee: number, goal: Goal, rate: number) => Math.max(1500, Math.round((tdee + goalOffset(goal, rate)) / 10) * 10);

/** Ist ein Check-in fällig? Am Check-in-Tag oder wenn der letzte länger als 7 Tage her ist. */
export function checkinDue(last: CheckIn | undefined, today: ISODate, checkinDay: number): boolean {
  if (last && last.date === today) return false;
  if (!last) return true;
  if (daysBetween(last.date, today) >= 7) return true;
  return fromISO(today).getDay() === checkinDay && daysBetween(last.date, today) >= 4;
}

export const confidenceLabel = (c: number) => (c >= 0.75 ? 'sicher' : c >= 0.35 ? 'mittel' : c > 0 ? 'vorsichtig' : 'nur Formel');
