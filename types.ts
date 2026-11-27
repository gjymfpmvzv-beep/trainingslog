/** Datum im Format YYYY-MM-DD, immer in lokaler Zeit. */
export type ISODate = string;

export type TemplateId = 'upper-a' | 'lower-a' | 'upper-b' | 'lower-b';

export const MEASURE_KEYS = ['waist', 'chest', 'shoulders', 'arm', 'thigh'] as const;
export type MeasureKey = (typeof MEASURE_KEYS)[number];
export const MEASURE_LABELS: Record<MeasureKey, string> = {
  waist: 'Taille (Nabel)',
  chest: 'Brust',
  shoulders: 'Schultern',
  arm: 'Oberarm',
  thigh: 'Oberschenkel',
};

/** Ein geloggter Satz. */
export interface WorkoutSet {
  id?: number;
  date: ISODate;
  exercise: string;
  weight: number;
  reps: number;
  /** Wiederholungen im Tank (Reps in Reserve). */
  rir?: number;
  done: boolean;
  note?: string;
  /** Zeitstempel für die Reihenfolge innerhalb eines Tages. */
  createdAt: number;
}

export type MealSource = 'manual' | 'preset' | 'food-db' | 'import';

export interface Meal {
  id?: number;
  date: ISODate;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  grams?: number;
  source: MealSource;
  createdAt: number;
}

export interface BodyEntry {
  date: ISODate;
  weight?: number;
  measures: Partial<Record<MeasureKey, number>>;
}

/** Welche Einheit an einem Tag trainiert wurde (oder Ruhetag = null). */
export interface DayInfo {
  date: ISODate;
  templateId: TemplateId | null;
  note?: string;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  id: 'main';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  blockStart: ISODate;
  theme: Theme;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  kcal: 3200,
  protein: 160,
  carbs: 450,
  fat: 85,
  blockStart: '2026-11-30',
  theme: 'system',
};

/** Ergebnis eines Imports, bevor es in die Datenbank geschrieben wird. */
export interface ImportBundle {
  settings?: Partial<Omit<Settings, 'id'>>;
  /** Alle Tage im Import. Sätze und Mahlzeiten dieser Tage werden ersetzt. */
  dates: ISODate[];
  sets: Omit<WorkoutSet, 'id'>[];
  meals: Omit<Meal, 'id'>[];
  body: BodyEntry[];
  days: DayInfo[];
  warnings: string[];
}
