import type { TemplateId } from './types';

export interface PlannedExercise {
  name: string;
  sets: number;
  /** Wiederholungsbereich, z. B. [6, 8]. */
  reps: [number, number];
}

export interface WorkoutTemplate {
  id: TemplateId;
  name: string;
  exercises: PlannedExercise[];
}

/** Upper/Lower-Split, 4 Tage. In Phase 2 werden die Vorlagen editierbar. */
export const TEMPLATES: Record<TemplateId, WorkoutTemplate> = {
  'upper-a': {
    id: 'upper-a',
    name: 'Oberkörper A',
    exercises: [
      { name: 'Bankdrücken', sets: 3, reps: [6, 8] },
      { name: 'Klimmzüge oder Latzug', sets: 3, reps: [8, 10] },
      { name: 'Schrägbank Kurzhantel', sets: 3, reps: [8, 12] },
      { name: 'Kabelrudern sitzend', sets: 3, reps: [10, 12] },
      { name: 'Seitheben Kurzhantel', sets: 3, reps: [12, 15] },
      { name: 'Bizeps-Curls', sets: 2, reps: [10, 12] },
      { name: 'Trizeps am Kabel', sets: 2, reps: [10, 12] },
    ],
  },
  'lower-a': {
    id: 'lower-a',
    name: 'Unterkörper A',
    exercises: [
      { name: 'Kniebeuge', sets: 3, reps: [6, 8] },
      { name: 'Rumänisches Kreuzheben', sets: 3, reps: [8, 10] },
      { name: 'Beinpresse', sets: 2, reps: [10, 12] },
      { name: 'Beinbeuger liegend', sets: 3, reps: [10, 12] },
      { name: 'Wadenheben stehend', sets: 3, reps: [12, 15] },
      { name: 'Cable Crunch', sets: 2, reps: [12, 15] },
    ],
  },
  'upper-b': {
    id: 'upper-b',
    name: 'Oberkörper B',
    exercises: [
      { name: 'Schulterdrücken Kurzhantel', sets: 3, reps: [8, 10] },
      { name: 'Brustgestütztes Rudern', sets: 3, reps: [8, 10] },
      { name: 'Schrägbankdrücken Maschine', sets: 3, reps: [8, 10] },
      { name: 'Latzug eng', sets: 3, reps: [10, 12] },
      { name: 'Seitheben am Kabel', sets: 3, reps: [15, 20] },
      { name: 'Face Pulls', sets: 2, reps: [15, 20] },
      { name: 'Hammer-Curls', sets: 2, reps: [10, 12] },
      { name: 'Trizeps über Kopf', sets: 2, reps: [10, 12] },
    ],
  },
  'lower-b': {
    id: 'lower-b',
    name: 'Unterkörper B',
    exercises: [
      { name: 'Kreuzheben', sets: 3, reps: [5, 5] },
      { name: 'Bulgarische Split-Kniebeuge', sets: 3, reps: [8, 10] },
      { name: 'Beinstrecker', sets: 3, reps: [12, 15] },
      { name: 'Beinbeuger sitzend', sets: 2, reps: [10, 12] },
      { name: 'Wadenheben sitzend', sets: 3, reps: [12, 15] },
      { name: 'Beinheben hängend', sets: 2, reps: [10, 15] },
    ],
  },
};

/** Wochentag (0 = Sonntag) → Einheit. */
export const WEEK_SCHEDULE: Partial<Record<number, TemplateId>> = {
  1: 'upper-a',
  2: 'lower-a',
  4: 'upper-b',
  5: 'lower-b',
};

export interface MealPreset {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const MEAL_PRESETS: MealPreset[] = [
  { name: 'Haferflocken mit Milch und Banane', kcal: 610, protein: 24, carbs: 98, fat: 12 },
  { name: 'Whey-Shake (30 g)', kcal: 120, protein: 24, carbs: 3, fat: 2 },
  { name: 'Hähnchen, Reis, Gemüse', kcal: 810, protein: 57, carbs: 108, fat: 13 },
  { name: 'Skyr mit Beeren und Nüssen', kcal: 565, protein: 61, carbs: 36, fat: 18 },
  { name: 'Rinderhack-Pasta', kcal: 800, protein: 48, carbs: 100, fat: 20 },
  { name: '2 Brote mit Erdnussbutter', kcal: 340, protein: 13, carbs: 43, fat: 13 },
];
