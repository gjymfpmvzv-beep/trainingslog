import { RADAR_GROUPS, radarValues, regionSets, targetsFor } from './anatomy';
import { addDays, fromISO } from './dates';
import { findImbalances, findStalls, muscleLookup, recordEvents, weekStart, type Imbalance, type Stall } from './stats';
import { weeklyTrend } from './calc';
import type { ISODate, StepEntry, WorkoutSet, WorkoutTemplate } from './types';

/** Hinweise für den Alltag: Ungleichgewicht (4 Wochen) und Stillstand (3 Wochen). */
export function insights(sets: WorkoutSet[], templates: WorkoutTemplate[], today: ISODate): { imbalances: Imbalance[]; stalls: Stall[] } {
  const muscleOf = muscleLookup(templates);
  const counts = regionSets(sets, addDays(today, -27), today, (e) => targetsFor(e, undefined, muscleOf(e) ?? undefined));
  const values = radarValues(counts);
  const groups = RADAR_GROUPS.map(([label], i) => [label, values[i]!] as [string, number]);
  return { imbalances: findImbalances(groups), stalls: findStalls(sets, today) };
}

export interface WeekRecapData {
  from: ISODate;
  to: ISODate;
  trainings: number;
  sets: number;
  volume: number;
  volumePrev: number;
  prs: number;
  trend: number | null;
  avgSteps: number | null;
}

/** Rückblick auf die letzte volle Woche (Mo–So) vor `today`. */
export function weekRecap(
  sets: WorkoutSet[],
  weights: { date: ISODate; weight: number }[],
  steps: StepEntry[],
  today: ISODate,
): WeekRecapData {
  const from = addDays(weekStart(today), -7);
  const to = addDays(from, 6);
  const inR = (d: ISODate, a: ISODate, b: ISODate) => d >= a && d <= b;
  const week = sets.filter((s) => s.done && inR(s.date, from, to));
  const prev = sets.filter((s) => s.done && inR(s.date, addDays(from, -7), addDays(from, -1)));
  const vol = (xs: WorkoutSet[]) => xs.reduce((t, s) => t + s.weight * s.reps, 0);
  const st = steps.filter((x) => inR(x.date, from, to));
  return {
    from,
    to,
    trainings: new Set(week.map((s) => s.date)).size,
    sets: week.length,
    volume: vol(week),
    volumePrev: vol(prev),
    prs: recordEvents(sets).filter((e) => inR(e.date, from, to)).length,
    trend: weeklyTrend(weights, to),
    avgSteps: st.length ? Math.round(st.reduce((t, x) => t + x.steps, 0) / st.length) : null,
  };
}

export const isMonday = (d: ISODate) => fromISO(d).getDay() === 1;
