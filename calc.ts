import { addDays, daysBetween } from './dates';
import type { ISODate, Meal, ProgressionMode, Settings, WorkoutSet } from './types';

/** Geschätztes 1RM nach Epley. Bei 1 Wiederholung ist es das Gewicht selbst. */
export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function sumMacros(meals: Pick<Meal, 'kcal' | 'protein' | 'carbs' | 'fat'>[]): MacroTotals {
  return meals.reduce<MacroTotals>(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      protein: t.protein + m.protein,
      carbs: t.carbs + m.carbs,
      fat: t.fat + m.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Kalorien aus Makros (4/4/9). */
export const kcalFromMacros = (protein: number, carbs: number, fat: number): number =>
  protein * 4 + carbs * 4 + fat * 9;

/** Kohlenhydrate so setzen, dass Kalorien und Makros zusammenpassen. */
export function carbsForTarget(kcal: number, protein: number, fat: number): number {
  return Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
}

export interface TrendPoint {
  date: ISODate;
  weight: number;
  trend: number;
}

/**
 * Gewichtstrend als exponentiell geglätteter Durchschnitt.
 * Lücken zwischen Messungen zählen mit: nach mehreren Tagen ohne Messung
 * zieht ein neuer Wert stärker, weil der alte Trend weniger aussagt.
 */
export function weightTrend(
  entries: { date: ISODate; weight: number }[],
  dailyAlpha = 0.1,
): TrendPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const out: TrendPoint[] = [];
  for (const e of sorted) {
    const prev = out[out.length - 1];
    if (!prev) {
      out.push({ ...e, trend: e.weight });
      continue;
    }
    const gap = Math.max(1, daysBetween(prev.date, e.date));
    const alpha = 1 - (1 - dailyAlpha) ** gap;
    out.push({ ...e, trend: prev.trend + alpha * (e.weight - prev.trend) });
  }
  return out;
}

/**
 * Einheitlicher Gewichtstrend in kg pro Woche: Steigung des geglätteten Trends über die letzten 21 Tage.
 * null, wenn es zu wenige Messungen gibt (mind. 4 im Zeitraum und 7 Tage Abstand).
 */
export function weeklyTrend(weights: { date: ISODate; weight: number }[], today: ISODate, windowDays = 21): number | null {
  const start = addDays(today, -(windowDays - 1));
  const inWin = weights.filter((w) => w.date >= start && w.date <= today);
  if (inWin.length < 4) return null;
  const trend = weightTrend(weights.filter((w) => w.date <= today));
  const at = (d: ISODate) => [...trend].reverse().find((p) => p.date <= d) ?? null;
  const tStart = at(start) ?? trend.find((p) => p.date >= start) ?? null;
  const tEnd = at(today);
  if (!tStart || !tEnd) return null;
  const span = daysBetween(tStart.date, tEnd.date);
  if (span < 7) return null;
  return ((tEnd.trend - tStart.trend) / span) * 7;
}

export const weekNumber = (date: ISODate, blockStart: ISODate): number =>
  Math.floor(daysBetween(blockStart, date) / 7) + 1;

export interface Phase {
  title: string;
  description: string;
  /** Wie viele der geplanten Sätze in dieser Woche gelten. */
  targetSets: (planned: number) => number;
}

/** 12-Wochen-Block: Wiedereinstieg, zwei Aufbauphasen, zwei Deloads. */
export function phaseFor(week: number, blockStart: ISODate): Phase {
  if (week < 1)
    return {
      title: 'Vor dem Block',
      description: `Dein 12-Wochen-Block beginnt am ${blockStart.split('-').reverse().join('.')}. Bis dahin normal trainieren.`,
      targetSets: (n) => n,
    };
  if (week <= 2)
    return {
      title: `Woche ${week} · Wiedereinstieg`,
      description: '2 Sätze pro Übung, 3 Wiederholungen im Tank. Technik vor Gewicht.',
      targetSets: (n) => Math.min(2, n),
    };
  if (week === 6 || week === 12)
    return {
      title: `Woche ${week} · Deload`,
      description: 'Halbe Sätze, Gewicht etwa 10 % runter. Erholen, nicht testen.',
      targetSets: (n) => Math.ceil(n / 2),
    };
  if (week <= 5)
    return {
      title: `Woche ${week} · Aufbau 1`,
      description: 'Alle Sätze, 1–2 Wiederholungen im Tank.',
      targetSets: (n) => n,
    };
  if (week <= 11)
    return {
      title: `Woche ${week} · Aufbau 2`,
      description: 'Letzter Satz bis 1 Wiederholung vor dem Versagen.',
      targetSets: (n) => n,
    };
  return {
    title: `Woche ${week} · Neuer Block`,
    description: 'Block abgeschlossen. Zeit für einen neuen Plan.',
    targetSets: (n) => n,
  };
}

export interface BestSet {
  exercise: string;
  set: WorkoutSet;
  e1rm: number;
}

/** Bester Satz je Übung nach geschätztem 1RM. */
export function bestSets(sets: WorkoutSet[]): BestSet[] {
  const best = new Map<string, BestSet>();
  for (const s of sets) {
    const e1rm = estimate1RM(s.weight, s.reps);
    const cur = best.get(s.exercise);
    if (!cur || e1rm > cur.e1rm) best.set(s.exercise, { exercise: s.exercise, set: s, e1rm });
  }
  return [...best.values()].sort((a, b) => a.exercise.localeCompare(b.exercise, 'de'));
}

/** Letzte Einheit einer Übung vor einem Datum. */
export function lastSession(
  sets: WorkoutSet[],
  exercise: string,
  before: ISODate,
): { date: ISODate; sets: WorkoutSet[] } | null {
  let date: ISODate | null = null;
  for (const s of sets) if (s.exercise === exercise && s.date < before && (!date || s.date > date)) date = s.date;
  if (!date) return null;
  return {
    date,
    sets: sets
      .filter((s) => s.exercise === exercise && s.date === date)
      .sort((a, b) => a.createdAt - b.createdAt),
  };
}

/**
 * Progressionshinweis.
 * 'reps' (doppelte Progression): erst Wiederholungen bis zum oberen Ende, dann Gewicht.
 * 'weight': Gewicht steigern, sobald alle Sätze das untere Ende schaffen.
 */
export function progressionHint(
  last: WorkoutSet[],
  repRange: [number, number],
  targetSets: number,
  mode: ProgressionMode = 'reps',
): string {
  if (!last.length) return 'Erstes Mal: ein Gewicht wählen, das sich sauber und kontrolliert anfühlt.';
  const [min, max] = repRange;
  const enough = last.length >= targetSets;
  if (mode === 'weight') {
    return enough && last.every((s) => s.reps >= min)
      ? `Gewicht leicht erhöhen, Ziel mindestens ${min} Wiederholungen pro Satz.`
      : `Gleiches Gewicht, bis alle Sätze ${min} Wiederholungen schaffen.`;
  }
  return enough && last.every((s) => s.reps >= max)
    ? 'Ziel erreicht: Gewicht leicht erhöhen (+2,5 kg Langhantel, +1–2 kg Kurzhantel).'
    : 'Gleiches Gewicht, eine Wiederholung mehr.';
}

export interface WeekReview {
  trainings: number;
  loggedFoodDays: number;
  avgKcal: number | null;
  avgProtein: number | null;
  trendChange: number | null;
  recommendations: string[];
  kcalAdjustment: number;
}

/**
 * Wochenrückblick über die letzten 7 Tage bis `today`.
 * Ziel bei Muskelaufbau: +0,1 bis +0,3 kg pro Woche im Trend.
 */
export function weekReview(input: {
  today: ISODate;
  sets: WorkoutSet[];
  meals: Meal[];
  weights: { date: ISODate; weight: number }[];
  settings: Pick<Settings, 'kcal' | 'protein'>;
  plannedTrainings?: number;
}): WeekReview {
  const { today, sets, meals, weights, settings } = input;
  const planned = input.plannedTrainings ?? 4;
  const from = addDays(today, -6);
  const inWeek = (d: ISODate) => d >= from && d <= today;

  const trainings = new Set(sets.filter((s) => inWeek(s.date)).map((s) => s.date)).size;

  const byDay = new Map<ISODate, MacroTotals>();
  for (const m of meals) {
    if (!inWeek(m.date)) continue;
    const day = byDay.get(m.date) ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    byDay.set(m.date, sumMacros([day, m]));
  }
  const loggedFoodDays = byDay.size;
  const totals = sumMacros([...byDay.values()]);
  const avgKcal = loggedFoodDays ? totals.kcal / loggedFoodDays : null;
  const avgProtein = loggedFoodDays ? totals.protein / loggedFoodDays : null;

  const recentCount = weights.filter((w) => inWeek(w.date)).length;
  const weekly = weeklyTrend(weights, today);
  const trendChange = recentCount >= 3 ? weekly : null;

  const rec: string[] = [];
  let adj = 0;
  const under = loggedFoodDays >= 4 && avgKcal !== null && avgKcal < settings.kcal * 0.9;

  if (loggedFoodDays < 4) rec.push('Trag an mindestens 4 Tagen dein Essen ein, sonst ist die Auswertung unsicher.');
  else if (under)
    rec.push(
      `Du liegst im Schnitt ${Math.round(settings.kcal - avgKcal!)} kcal unter dem Ziel. Erst das Ziel erreichen, dann erhöhen.`,
    );

  if (trendChange === null)
    rec.push('Wieg dich an mindestens 3 Tagen pro Woche morgens nüchtern, dann wird der Trend sichtbar.');
  else if (trendChange < 0.05 && !under && loggedFoodDays >= 4) {
    adj = 150;
    rec.push('Gewicht stagniert. Empfehlung: +150 kcal, vor allem über Kohlenhydrate.');
  } else if (trendChange > 0.35) {
    adj = -150;
    rec.push('Zunahme zu schnell. Empfehlung: −150 kcal.');
  } else if (trendChange >= 0.05)
    rec.push('Tempo passt (Ziel +0,1 bis +0,3 kg pro Woche). Kalorien halten.');

  if (trainings < planned) rec.push(`${trainings} von ${planned} Trainings. Feste Tage helfen.`);
  if (avgProtein !== null && avgProtein < settings.protein * 0.9)
    rec.push(`Protein im Schnitt ${Math.round(avgProtein)} g, Ziel ${settings.protein} g.`);

  return { trainings, loggedFoodDays, avgKcal, avgProtein, trendChange, recommendations: rec, kcalAdjustment: adj };
}

export interface Target {
  weight: number;
  reps: number;
  /** true = Gewicht wurde erhöht */
  up: boolean;
}

/** Steigerungsschritt: Kurzhanteln und kleine Übungen 1 kg, sonst 2,5 kg. */
export const weightStep = (exercise: string): number =>
  /kurzhantel|seitheben|curl|kh\b|face pull|fliegende|butterfly|trizeps|bizeps|wade/i.test(exercise) ? 1 : 2.5;

/**
 * Konkretes Ziel für heute aus der letzten Einheit (schwerstes Arbeitsgewicht).
 * 'reps': erst Wiederholungen bis zum oberen Ende, dann Gewicht + Schritt und unteres Ende.
 * 'weight': sobald alle Sätze das untere Ende schaffen, Gewicht + Schritt.
 * Körpergewicht (0 kg): nur Wiederholungen.
 */
export function todayTarget(
  last: WorkoutSet[],
  repRange: [number, number],
  targetSets: number,
  mode: ProgressionMode,
  step: number,
): Target | null {
  const done = last.filter((s) => s.done !== false);
  if (!done.length) return null;
  const [min, max] = repRange;
  const w = Math.max(...done.map((s) => s.weight));
  const atW = done.filter((s) => s.weight === w);
  const lowest = Math.min(...atW.map((s) => s.reps));
  const enough = done.length >= targetSets;
  if (w === 0) return { weight: 0, reps: Math.min(max, lowest + 1), up: false };
  if (mode === 'weight') {
    return enough && atW.every((s) => s.reps >= min) ? { weight: w + step, reps: min, up: true } : { weight: w, reps: min, up: false };
  }
  if (enough && atW.every((s) => s.reps >= max)) return { weight: w + step, reps: min, up: true };
  return { weight: w, reps: Math.min(max, Math.max(min, lowest + 1)), up: false };
}

/** Langhantel-Übungen (Stange zählt als Mindestgewicht beim Aufwärmen). */
export const isBarbell = (exercise: string): boolean =>
  /langhantel|bankdrücken$|^bankdrücken|kniebeuge$|^kniebeuge|^kreuzheben|rumänisches kreuzheben$|schulterdrücken langhantel|langhantelrudern/i.test(exercise) && !/kurzhantel|maschine/i.test(exercise);

/**
 * Aufwärmsätze vor dem Arbeitsgewicht: 50 % × 8, 70 % × 5, 85 % × 3, auf den Steigerungsschritt gerundet.
 * Bei Langhanteln nie unter der Stange; leichte Gewichte brauchen kein eigenes Aufwärmen.
 */
export function warmupSets(work: number, step: number, bar: number): { weight: number; reps: number }[] {
  if (work < Math.max(20, bar + 10)) return [];
  const round = (w: number) => Math.round(w / step) * step;
  const out: { weight: number; reps: number }[] = [];
  for (const [pct, reps] of [
    [0.5, 8],
    [0.7, 5],
    [0.85, 3],
  ] as const) {
    const w = Math.max(bar, round(work * pct));
    if (w >= work) continue;
    if (out.length && w <= out[out.length - 1]!.weight) continue;
    out.push({ weight: w, reps });
  }
  return out;
}
