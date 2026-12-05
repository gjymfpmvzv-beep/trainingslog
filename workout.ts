import { estimate1RM } from './calc';
import { fromISO } from './dates';
import type { DayInfo, ISODate, Settings, TemplateExercise, WorkoutSet, WorkoutTemplate } from './types';
import { isCardioSet } from './exerciseKind';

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
  const prev = earlier.filter((s) => s.exercise === candidate.exercise && s.done && !isCardioSet(s));
  if (!prev.length || candidate.reps <= 0) return false;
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

export interface SupersetInfo {
  label: string;
  next?: string;
}

/** Supersätze: aufeinanderfolgende Übungen mit gleicher Kennung, beschriftet A1/A2, B1/B2 … */
export function supersetLabels(exercises: Pick<TemplateExercise, 'name' | 'superset'>[]): (SupersetInfo | undefined)[] {
  const out: (SupersetInfo | undefined)[] = exercises.map(() => undefined);
  let letter = 0;
  let i = 0;
  while (i < exercises.length) {
    const g = exercises[i]!.superset;
    let j = i;
    while (g && j + 1 < exercises.length && exercises[j + 1]!.superset === g) j++;
    if (g && j > i) {
      letter++;
      for (let k = i; k <= j; k++) {
        out[k] = { label: `${String.fromCharCode(64 + letter)}${k - i + 1}`, ...(k < j ? { next: exercises[k + 1]!.name } : {}) };
      }
    }
    i = j + 1;
  }
  return out;
}

/** Übung i mit der nächsten zum Supersatz verbinden bzw. die Verbindung lösen. */
export function toggleSuperset<T extends { superset?: string }>(list: T[], i: number, newId: () => string): T[] {
  const a = list[i];
  const b = list[i + 1];
  if (!a || !b) return list;
  const out = list.map((e) => ({ ...e }));
  if (a.superset && a.superset === b.superset) {
    // Lösen: alles ab i+1 bekommt eine neue Gruppe (bzw. keine, wenn allein)
    const g = a.superset;
    const nid = newId();
    for (let k = i + 1; k < out.length && list[k]!.superset === g; k++) out[k]!.superset = nid;
  } else {
    const g = a.superset ?? b.superset ?? newId();
    out[i]!.superset = g;
    for (let k = i + 1; k < out.length && (k === i + 1 || list[k]!.superset === b.superset) && (k === i + 1 || b.superset); k++) out[k]!.superset = g;
  }
  // Gruppen mit nur einer Übung auflösen
  for (let k = 0; k < out.length; k++) {
    const g = out[k]!.superset;
    if (!g) continue;
    const prev = out[k - 1]?.superset === g;
    const next = out[k + 1]?.superset === g;
    if (!prev && !next) delete out[k]!.superset;
  }
  return out;
}
