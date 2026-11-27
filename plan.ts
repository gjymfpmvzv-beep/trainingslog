import type { TemplateExercise, WorkoutTemplate } from './types';

type Row = [name: string, sets: number, repMin: number, repMax: number, restSec: number, search: string];

const make = (prefix: string, rows: Row[]): TemplateExercise[] =>
  rows.map(([name, sets, repMin, repMax, restSec, search], i) => ({
    id: `${prefix}-${i + 1}`,
    name,
    sets,
    repMin,
    repMax,
    restSec,
    search,
  }));

/** Standardplan: Upper/Lower, 4 Tage. Wird beim ersten Start in die Datenbank kopiert und ist dann frei änderbar. */
export const DEFAULT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'upper-a',
    name: 'Oberkörper A',
    order: 0,
    exercises: make('ua', [
      ['Bankdrücken', 3, 6, 8, 150, 'barbell bench press'],
      ['Klimmzüge oder Latzug', 3, 8, 10, 120, 'pullup'],
      ['Schrägbank Kurzhantel', 3, 8, 12, 120, 'incline dumbbell press'],
      ['Kabelrudern sitzend', 3, 10, 12, 90, 'seated cable rows'],
      ['Seitheben Kurzhantel', 3, 12, 15, 60, 'side lateral raise'],
      ['Bizeps-Curls', 2, 10, 12, 60, 'dumbbell bicep curl'],
      ['Trizeps am Kabel', 2, 10, 12, 60, 'triceps pushdown'],
    ]),
  },
  {
    id: 'lower-a',
    name: 'Unterkörper A',
    order: 1,
    exercises: make('la', [
      ['Kniebeuge', 3, 6, 8, 180, 'barbell squat'],
      ['Rumänisches Kreuzheben', 3, 8, 10, 150, 'romanian deadlift'],
      ['Beinpresse', 2, 10, 12, 120, 'leg press'],
      ['Beinbeuger liegend', 3, 10, 12, 90, 'lying leg curls'],
      ['Wadenheben stehend', 3, 12, 15, 60, 'standing calf raises'],
      ['Cable Crunch', 2, 12, 15, 60, 'cable crunch'],
    ]),
  },
  {
    id: 'upper-b',
    name: 'Oberkörper B',
    order: 2,
    exercises: make('ub', [
      ['Schulterdrücken Kurzhantel', 3, 8, 10, 120, 'dumbbell shoulder press'],
      ['Brustgestütztes Rudern', 3, 8, 10, 120, 'incline row'],
      ['Schrägbankdrücken Maschine', 3, 8, 10, 120, 'incline press'],
      ['Latzug eng', 3, 10, 12, 90, 'close-grip pulldown'],
      ['Seitheben am Kabel', 3, 15, 20, 60, 'cable lateral raise'],
      ['Face Pulls', 2, 15, 20, 60, 'face pull'],
      ['Hammer-Curls', 2, 10, 12, 60, 'hammer curls'],
      ['Trizeps über Kopf', 2, 10, 12, 60, 'triceps extension'],
    ]),
  },
  {
    id: 'lower-b',
    name: 'Unterkörper B',
    order: 3,
    exercises: make('lb', [
      ['Kreuzheben', 3, 5, 5, 180, 'barbell deadlift'],
      ['Bulgarische Split-Kniebeuge', 3, 8, 10, 120, 'split squat'],
      ['Beinstrecker', 3, 12, 15, 60, 'leg extensions'],
      ['Beinbeuger sitzend', 2, 10, 12, 60, 'seated leg curl'],
      ['Wadenheben sitzend', 3, 12, 15, 60, 'seated calf raise'],
      ['Beinheben hängend', 2, 10, 15, 60, 'hanging leg raise'],
    ]),
  },
];

/** Neue, leere Übung mit vernünftigen Standardwerten. */
export function newExercise(name: string, search?: string): TemplateExercise {
  return {
    id: `x-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    sets: 3,
    repMin: 8,
    repMax: 12,
    restSec: 90,
    ...(search ? { search } : {}),
  };
}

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
