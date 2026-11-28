import { estimate1RM } from './calc';
import { fromISO } from './dates';
import type { DayInfo, ISODate, Settings, TemplateExercise, WorkoutSet, WorkoutTemplate } from './types';

export interface PlateResult {
  /** Scheiben pro Seite, größte zuerst. */
  perSide: number[];
  /** Tatsächlich erreichbares Gesamtgewicht. */
  achieved: number;
  /** Rest, der mit den Scheiben nicht darstellbar ist. */
  remainder: number;
}

/** Plate-Rechner: welche Scheiben pro Seite für ein Zielgewicht. */
export function platesPerSide(target: number, bar: number, plates: number[]): PlateResult {
  if (!Number.isFinite(target) || target <= bar) return { perSide: [], achieved: bar, remainder: Math.max(0, target - bar) };
  let side = (target - bar) / 2;
  const perSide: number[] = [];
  for (const p of [...plates].filter((p) => p > 0).sort((a, b) => b - a)) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side -= p;
    }
  }
  const achieved = bar + 2 * perSide.reduce((s, p) => s + p, 0);
  return { perSide, achieved: round2(achieved), remainder: round2(target - achieved) };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Trainingsvolumen in kg (Gewicht × Wiederholungen, nur erledigte Sätze). */
export const volume = (sets: WorkoutSet[]): number =>
  sets.filter((s) => s.done).reduce((t, s) => t + s.weight * s.reps, 0);

/** Ist dieser Satz besser (nach geschätztem 1RM) als alle früheren Sätze der Übung? */
export function isNewRecord(candidate: Pick<WorkoutSet, 'exercise' | 'weight' | 'reps'>, earlier: WorkoutSet[]): boolean {
  const prev = earlier.filter((s) => s.exercise === candidate.exercise && s.done);
  if (!prev.length) return false;
  const best = Math.max(...prev.map((s) => estimate1RM(s.weight, s.reps)));
  return estimate1RM(candidate.weight, candidate.reps) > best + 1e-9;
}

/** Welche Einheit gilt an einem Tag: ausdrücklich gewählt, sonst laut Wochenplan. */
export function templateForDay(
  date: ISODate,
  day: DayInfo | undefined,
  schedule: Settings['schedule'],
  templates: WorkoutTemplate[],
): WorkoutTemplate | null {
  const id = day ? day.templateId : (schedule[String(fromISO(date).getDay())] ?? null);
  if (!id) return null;
  if (id === FREE_ID) return FREE_TEMPLATE;
  return templates.find((t) => t.id === id) ?? null;
}

/** Freies Training: leere Einheit, Übungen kommen nur für den Tag dazu. */
export const FREE_ID = 'free';
export const FREE_TEMPLATE: WorkoutTemplate = { id: FREE_ID, name: 'Freies Training', order: 999, exercises: [] };

/** Übungen des Tages, mit heutigen Tauschen angewendet, plus nur heute hinzugefügte Übungen. */
export function exercisesForDay(template: WorkoutTemplate, day: DayInfo | undefined): TemplateExercise[] {
  return [...template.exercises, ...(day?.extra ?? [])].map((ex) => {
    const swapped = day?.swaps?.[ex.id];
    return swapped ? { ...ex, name: swapped, search: undefined } : ex;
  });
}

/** Sekunden als m:ss. */
export const formatSeconds = (s: number): string => {
  const sec = Math.max(0, Math.round(s));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

/** Neue Einheit aus einer bestehenden kopieren (für eigene Varianten). */
export function copyTemplate(t: WorkoutTemplate, order: number): WorkoutTemplate {
  const stamp = Date.now().toString(36);
  return {
    id: `t-${stamp}`,
    name: `${t.name} (Kopie)`,
    order,
    exercises: t.exercises.map((e, i) => ({ ...e, id: `x-${stamp}-${i}` })),
  };
}

/** Element in einer Liste um eine Position verschieben. */
export function move<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(to, 0, item as T);
  return copy;
}
