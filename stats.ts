import { estimate1RM } from './calc';
import { addDays, fromISO, toISO } from './dates';
import { muscleFor } from './feedback';
import { MUSCLES, type ISODate, type Muscle, type WorkoutSet, type WorkoutTemplate } from './types';

export type MuscleCounts = Record<Muscle, number>;
export const emptyCounts = (): MuscleCounts => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as MuscleCounts;

/** Muskelgruppe eines geloggten Satzes: aus dem Plan (falls dort festgelegt), sonst aus dem Namen. */
export function muscleLookup(templates: WorkoutTemplate[]): (exercise: string) => Muscle | null {
  const fromPlan = new Map<string, Muscle>();
  for (const t of templates) for (const e of t.exercises) if (e.muscle) fromPlan.set(e.name, e.muscle);
  const cache = new Map<string, Muscle | null>();
  return (exercise) => {
    if (!cache.has(exercise)) cache.set(exercise, fromPlan.get(exercise) ?? muscleFor({ name: exercise }));
    return cache.get(exercise) ?? null;
  };
}

/** Erledigte Sätze pro Muskelgruppe im Zeitraum [from, to]. */
export function setsPerMuscle(sets: WorkoutSet[], from: ISODate, to: ISODate, muscleOf: (e: string) => Muscle | null): MuscleCounts {
  const out = emptyCounts();
  for (const s of sets) {
    if (!s.done || s.date < from || s.date > to) continue;
    const m = muscleOf(s.exercise);
    if (m) out[m]++;
  }
  return out;
}

/** Grobe Orientierung für Muskelaufbau: Sätze pro Muskelgruppe und Woche. */
export const WEEKLY_RANGE = { low: 8, high: 20 } as const;

export function rangeLabel(n: number): 'wenig' | 'Zielbereich' | 'viel' {
  if (n < WEEKLY_RANGE.low) return 'wenig';
  if (n > WEEKLY_RANGE.high) return 'viel';
  return 'Zielbereich';
}

/** Montag der Woche eines Datums. */
export function weekStart(date: ISODate): ISODate {
  const d = fromISO(date);
  return addDays(date, -((d.getDay() + 6) % 7));
}

export const trainingDates = (sets: WorkoutSet[]): Set<ISODate> => new Set(sets.filter((s) => s.done).map((s) => s.date));

/**
 * Wochen-Serie: wie viele Wochen hintereinander das Wochenziel erreicht wurde.
 * Die laufende Woche zählt nur, wenn das Ziel schon erreicht ist; sie bricht die Serie nie.
 */
export function weekStreak(dates: Set<ISODate>, today: ISODate, planned: number): number {
  const target = Math.max(1, planned);
  const countWeek = (start: ISODate) => {
    let n = 0;
    for (let i = 0; i < 7; i++) if (dates.has(addDays(start, i))) n++;
    return n;
  };
  let start = weekStart(today);
  let streak = countWeek(start) >= target ? 1 : 0;
  for (let i = 0; i < 520; i++) {
    start = addDays(start, -7);
    if (countWeek(start) >= target) streak++;
    else break;
  }
  return streak;
}

export interface TopExercise {
  exercise: string;
  sets: number;
  bestE1rm: number;
  lastDate: ISODate;
}

/** Am häufigsten trainierte Übungen (nach Anzahl Sätze). */
export function topExercises(sets: WorkoutSet[], limit = 8): TopExercise[] {
  const map = new Map<string, TopExercise>();
  for (const s of sets) {
    if (!s.done) continue;
    const cur = map.get(s.exercise) ?? { exercise: s.exercise, sets: 0, bestE1rm: 0, lastDate: s.date };
    cur.sets++;
    cur.bestE1rm = Math.max(cur.bestE1rm, estimate1RM(s.weight, s.reps));
    if (s.date > cur.lastDate) cur.lastDate = s.date;
    map.set(s.exercise, cur);
  }
  return [...map.values()].sort((a, b) => b.sets - a.sets || a.exercise.localeCompare(b.exercise, 'de')).slice(0, limit);
}

/** Bestes geschätztes 1RM pro Trainingstag einer Übung (für den Kraftverlauf). */
export function e1rmHistory(sets: WorkoutSet[], exercise: string): { date: ISODate; e1rm: number }[] {
  const best = new Map<ISODate, number>();
  for (const s of sets) {
    if (!s.done || s.exercise !== exercise) continue;
    best.set(s.date, Math.max(best.get(s.date) ?? 0, estimate1RM(s.weight, s.reps)));
  }
  return [...best.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, e1rm]) => ({ date, e1rm }));
}

export interface MonthReport {
  month: string;
  trainings: number;
  sets: number;
  volume: number;
  records: number;
  topMuscle: Muscle | null;
}

/** Monatsbericht für 'YYYY-MM'. Bestleistung = besser als alles davor. */
export function monthReport(sets: WorkoutSet[], month: string, muscleOf: (e: string) => Muscle | null): MonthReport {
  const done = sets.filter((s) => s.done).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const best = new Map<string, number>();
  let records = 0;
  const inMonth: WorkoutSet[] = [];
  for (const s of done) {
    const e = estimate1RM(s.weight, s.reps);
    const prev = best.get(s.exercise);
    if (s.date.startsWith(month)) {
      inMonth.push(s);
      if (prev !== undefined && e > prev + 1e-9) records++;
    }
    if (prev === undefined || e > prev) best.set(s.exercise, e);
  }
  const counts = emptyCounts();
  for (const s of inMonth) {
    const m = muscleOf(s.exercise);
    if (m) counts[m]++;
  }
  const top = MUSCLES.reduce<Muscle | null>((a, m) => (counts[m] > 0 && (!a || counts[m] > counts[a]) ? m : a), null);
  return {
    month,
    trainings: new Set(inMonth.map((s) => s.date)).size,
    sets: inMonth.length,
    volume: inMonth.reduce((t, s) => t + s.weight * s.reps, 0),
    records,
    topMuscle: top,
  };
}

export const monthOf = (date: ISODate): string => date.slice(0, 7);

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(y, m - 1 + delta, 1, 12);
  return toISO(d).slice(0, 7);
}

/** Kalenderraster eines Monats, Wochen ab Montag; null = Tag außerhalb des Monats. */
export function monthGrid(month: string): (ISODate | null)[][] {
  const first = `${month}-01`;
  const start = weekStart(first);
  const weeks: (ISODate | null)[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: (ISODate | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, w * 7 + i);
      row.push(d.startsWith(month) ? d : null);
    }
    if (row.some(Boolean)) weeks.push(row);
  }
  return weeks;
}

export type SeriesMetric = 'e1rm' | 'weight' | 'volume' | 'reps';

/** Verlauf einer Übung je Trainingstag: bestes 1RM, schwerstes Gewicht, Gesamtvolumen oder beste Wiederholungen. */
export function exerciseSeries(sets: WorkoutSet[], exercise: string, metric: SeriesMetric): { date: ISODate; v: number }[] {
  const by = new Map<ISODate, number>();
  for (const s of sets) {
    if (!s.done || s.exercise !== exercise) continue;
    const cur = by.get(s.date) ?? 0;
    const v =
      metric === 'e1rm' ? estimate1RM(s.weight, s.reps) : metric === 'weight' ? s.weight : metric === 'reps' ? s.reps : s.weight * s.reps;
    by.set(s.date, metric === 'volume' ? cur + v : Math.max(cur, v));
  }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, v }));
}

export interface ExerciseRecords {
  heaviest: { weight: number; reps: number; date: ISODate } | null;
  mostReps: { weight: number; reps: number; date: ISODate } | null;
  bestE1rm: { value: number; date: ISODate } | null;
  bestSetVolume: { value: number; date: ISODate } | null;
  bestSessionVolume: { value: number; date: ISODate } | null;
  sets: number;
  sessions: number;
}

/** Persönliche Rekorde einer Übung. Bei Gleichstand zählt der frühere Satz. */
export function exerciseRecords(sets: WorkoutSet[], exercise: string): ExerciseRecords {
  const done = sets.filter((s) => s.done && s.exercise === exercise).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const r: ExerciseRecords = { heaviest: null, mostReps: null, bestE1rm: null, bestSetVolume: null, bestSessionVolume: null, sets: done.length, sessions: 0 };
  const session = new Map<ISODate, number>();
  for (const s of done) {
    if (!r.heaviest || s.weight > r.heaviest.weight || (s.weight === r.heaviest.weight && s.reps > r.heaviest.reps))
      r.heaviest = { weight: s.weight, reps: s.reps, date: s.date };
    if (!r.mostReps || s.reps > r.mostReps.reps || (s.reps === r.mostReps.reps && s.weight > r.mostReps.weight))
      r.mostReps = { weight: s.weight, reps: s.reps, date: s.date };
    const e = estimate1RM(s.weight, s.reps);
    if (!r.bestE1rm || e > r.bestE1rm.value) r.bestE1rm = { value: e, date: s.date };
    const v = s.weight * s.reps;
    if (!r.bestSetVolume || v > r.bestSetVolume.value) r.bestSetVolume = { value: v, date: s.date };
    session.set(s.date, (session.get(s.date) ?? 0) + v);
  }
  r.sessions = session.size;
  for (const [date, value] of session) if (!r.bestSessionVolume || value > r.bestSessionVolume.value) r.bestSessionVolume = { value, date };
  return r;
}

export interface RecordEvent {
  date: ISODate;
  exercise: string;
  weight: number;
  reps: number;
  e1rm: number;
}

/** Alle Sätze, die das bisher beste geschätzte 1RM einer Übung übertroffen haben (erster Satz zählt nicht). */
export function recordEvents(sets: WorkoutSet[]): RecordEvent[] {
  const done = sets.filter((s) => s.done).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const best = new Map<string, number>();
  const out: RecordEvent[] = [];
  for (const s of done) {
    const e = estimate1RM(s.weight, s.reps);
    const prev = best.get(s.exercise);
    if (prev !== undefined && e > prev + 1e-9) out.push({ date: s.date, exercise: s.exercise, weight: s.weight, reps: s.reps, e1rm: e });
    if (prev === undefined || e > prev) best.set(s.exercise, e);
  }
  return out;
}

/** Trainierte Übungen mit Rekorden, zuletzt trainierte zuerst. */
export function recordsTable(sets: WorkoutSet[]): (ExerciseRecords & { exercise: string; lastDate: ISODate })[] {
  const last = new Map<string, ISODate>();
  for (const s of sets) if (s.done && (last.get(s.exercise) ?? '') < s.date) last.set(s.exercise, s.date);
  return [...last.entries()]
    .map(([exercise, lastDate]) => ({ exercise, lastDate, ...exerciseRecords(sets, exercise) }))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.exercise.localeCompare(b.exercise, 'de'));
}
