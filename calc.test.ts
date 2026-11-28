import { describe, expect, it } from 'vitest';
import {
  bestSets,
  carbsForTarget,
  estimate1RM,
  lastSession,
  phaseFor,
  progressionHint,
  sumMacros,
  weekNumber,
  weekReview,
  weightTrend,
} from './calc';
import { addDays } from './dates';
import type { Meal, WorkoutSet } from './types';

const set = (date: string, exercise: string, weight: number, reps: number, createdAt = 0): WorkoutSet => ({
  date,
  exercise,
  weight,
  reps,
  done: true,
  createdAt,
});

const meal = (date: string, kcal: number, protein: number): Meal => ({
  date,
  name: 'x',
  kcal,
  protein,
  carbs: 0,
  fat: 0,
  source: 'manual',
  createdAt: 0,
});

describe('estimate1RM', () => {
  it('nutzt Epley', () => expect(estimate1RM(100, 5)).toBeCloseTo(116.67, 2));
  it('gibt bei 1 Wdh. das Gewicht zurück', () => expect(estimate1RM(120, 1)).toBe(120));
  it('ist 0 bei ungültigen Werten', () => expect(estimate1RM(100, 0)).toBe(0));
});

describe('Makros', () => {
  it('summiert', () =>
    expect(sumMacros([meal('2026-12-01', 500, 30), meal('2026-12-01', 300, 20)])).toEqual({
      kcal: 800,
      protein: 50,
      carbs: 0,
      fat: 0,
    }));
  it('berechnet Kohlenhydrate passend zum Ziel', () => expect(carbsForTarget(3200, 160, 85)).toBe(449));
});

describe('weightTrend', () => {
  it('startet beim ersten Wert und glättet', () => {
    const t = weightTrend([
      { date: '2026-12-02', weight: 89 },
      { date: '2026-12-01', weight: 88 },
    ]);
    expect(t[0]!.trend).toBe(88);
    expect(t[1]!.trend).toBeCloseTo(88.1, 5);
  });
  it('gewichtet Lücken stärker', () => {
    const t = weightTrend([
      { date: '2026-12-01', weight: 88 },
      { date: '2026-12-11', weight: 90 },
    ]);
    expect(t[1]!.trend).toBeGreaterThan(89);
  });
});

describe('Block und Phasen', () => {
  it('zählt Wochen ab Blockstart', () => {
    expect(weekNumber('2026-11-30', '2026-11-30')).toBe(1);
    expect(weekNumber('2026-12-06', '2026-11-30')).toBe(1);
    expect(weekNumber('2026-12-07', '2026-11-30')).toBe(2);
    expect(weekNumber('2026-11-29', '2026-11-30')).toBe(0);
  });
  it('reduziert Sätze im Wiedereinstieg und Deload', () => {
    expect(phaseFor(1, '2026-11-30').targetSets(3)).toBe(2);
    expect(phaseFor(6, '2026-11-30').targetSets(3)).toBe(2);
    expect(phaseFor(4, '2026-11-30').targetSets(3)).toBe(3);
    expect(phaseFor(12, '2026-11-30').title).toContain('Deload');
  });
});

describe('Übungen', () => {
  const sets = [
    set('2026-12-01', 'Bankdrücken', 80, 8, 1),
    set('2026-12-01', 'Bankdrücken', 80, 7, 2),
    set('2026-12-04', 'Bankdrücken', 82.5, 8, 3),
    set('2026-12-01', 'Kniebeuge', 100, 6, 4),
  ];
  it('findet die Bestleistung je Übung', () => {
    const b = bestSets(sets);
    expect(b.map((x) => x.exercise)).toEqual(['Bankdrücken', 'Kniebeuge']);
    expect(b[0]!.set.weight).toBe(82.5);
  });
  it('findet die letzte Einheit vor einem Datum', () => {
    const l = lastSession(sets, 'Bankdrücken', '2026-12-04');
    expect(l?.date).toBe('2026-12-01');
    expect(l?.sets.map((s) => s.reps)).toEqual([8, 7]);
    expect(lastSession(sets, 'Bankdrücken', '2026-12-01')).toBeNull();
  });
  it('gibt Progressionshinweise', () => {
    expect(progressionHint([set('d', 'x', 80, 8), set('d', 'x', 80, 8)], [6, 8], 2)).toContain('erhöhen');
    expect(progressionHint([set('d', 'x', 80, 8), set('d', 'x', 80, 6)], [6, 8], 2)).toContain('mehr');
    expect(progressionHint([], [6, 8], 2)).toContain('Erstes Mal');
  });
});

describe('weekReview', () => {
  const today = '2026-12-20';
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const fullMeals = days.map((d) => meal(d, 3200, 170));

  it('empfiehlt +150 kcal bei Stagnation trotz erreichtem Ziel', () => {
    const weights = Array.from({ length: 14 }, (_, i) => ({ date: addDays(today, -i), weight: 88 }));
    const r = weekReview({ today, sets: [], meals: fullMeals, weights, settings: { kcal: 3200, protein: 160 } });
    expect(r.kcalAdjustment).toBe(150);
    expect(r.trainings).toBe(0);
  });

  it('erhöht nicht, wenn zu wenig gegessen wurde', () => {
    const weights = Array.from({ length: 14 }, (_, i) => ({ date: addDays(today, -i), weight: 88 }));
    const meals = days.map((d) => meal(d, 2500, 170));
    const r = weekReview({ today, sets: [], meals, weights, settings: { kcal: 3200, protein: 160 } });
    expect(r.kcalAdjustment).toBe(0);
    expect(r.recommendations.join(' ')).toContain('unter dem Ziel');
  });

  it('senkt bei zu schneller Zunahme', () => {
    const weights = Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, -i), weight: 92 - i * 0.15 }));
    const r = weekReview({ today, sets: [], meals: fullMeals, weights, settings: { kcal: 3200, protein: 160 } });
    expect(r.kcalAdjustment).toBe(-150);
  });

  it('zählt Trainingstage, nicht Sätze', () => {
    const sets = [set(today, 'a', 1, 1), set(today, 'b', 1, 1), set(addDays(today, -2), 'a', 1, 1)];
    const r = weekReview({ today, sets, meals: [], weights: [], settings: { kcal: 3200, protein: 160 } });
    expect(r.trainings).toBe(2);
    expect(r.trendChange).toBeNull();
  });
});

describe('progressionHint Modus', () => {
  const s = (reps: number) => ({ date: '2026-12-01', exercise: 'X', weight: 50, reps, done: true, createdAt: 0 });
  it('Gewicht zuerst: steigern, sobald alle Sätze das untere Ende schaffen', () => {
    expect(progressionHint([s(8), s(8), s(8)], [8, 12], 3, 'weight')).toMatch(/Gewicht leicht erhöhen/);
    expect(progressionHint([s(8), s(7), s(6)], [8, 12], 3, 'weight')).toMatch(/Gleiches Gewicht/);
  });
  it('Wiederholungen zuerst bleibt Standard', () => {
    expect(progressionHint([s(8), s(8), s(8)], [8, 12], 3)).toMatch(/Wiederholung mehr/);
  });
});

import { todayTarget, weightStep } from './calc';

describe('Heute versuchen', () => {
  const S = (weight: number, reps: number) => ({ date: '2026-11-21', exercise: 'Bankdrücken', weight, reps, done: true, createdAt: 0 });
  it('eine Wiederholung mehr, bis das obere Ende erreicht ist', () => {
    expect(todayTarget([S(60, 8), S(60, 7), S(60, 6)], [6, 8], 3, 'reps', 2.5)).toEqual({ weight: 60, reps: 7, up: false });
  });
  it('dann mehr Gewicht und unteres Ende', () => {
    expect(todayTarget([S(60, 8), S(60, 8), S(60, 8)], [6, 8], 3, 'reps', 2.5)).toEqual({ weight: 62.5, reps: 6, up: true });
  });
  it('Modus Gewicht', () => {
    expect(todayTarget([S(60, 6), S(60, 6), S(60, 6)], [6, 8], 3, 'weight', 2.5)?.weight).toBe(62.5);
  });
  it('Körpergewicht: nur Wiederholungen', () => {
    expect(todayTarget([S(0, 10), S(0, 9)], [8, 15], 2, 'reps', 2.5)).toEqual({ weight: 0, reps: 10, up: false });
  });
  it('Schritt je Übung', () => {
    expect(weightStep('Seitheben Kurzhantel')).toBe(1);
    expect(weightStep('Kniebeuge')).toBe(2.5);
  });
});

import { warmupSets, isBarbell } from './calc';

describe('Aufwärmsätze', () => {
  it('50/70/85 % auf 2,5 kg gerundet', () => {
    expect(warmupSets(100, 2.5, 20)).toEqual([
      { weight: 50, reps: 8 },
      { weight: 70, reps: 5 },
      { weight: 85, reps: 3 },
    ]);
  });
  it('nie unter der Stange, keine Doppelten', () => {
    expect(warmupSets(40, 2.5, 20)).toEqual([
      { weight: 20, reps: 8 },
      { weight: 27.5, reps: 5 },
      { weight: 35, reps: 3 },
    ]);
  });
  it('leichte Gewichte ohne Aufwärmen', () => {
    expect(warmupSets(12, 1, 0)).toEqual([]);
  });
  it('erkennt Langhantel-Übungen', () => {
    expect(isBarbell('Bankdrücken')).toBe(true);
    expect(isBarbell('Kurzhantel-Bankdrücken')).toBe(false);
    expect(isBarbell('Schrägbankdrücken Maschine')).toBe(false);
  });
});

import { weeklyTrend } from './calc';

describe('Einheitlicher Gewichtstrend', () => {
  it('kg pro Woche über 21 Tage', () => {
    const w = Array.from({ length: 30 }, (_, i) => ({ date: addDays('2026-11-28', -i), weight: 90 - i * 0.02 }));
    const t = weeklyTrend(w, '2026-11-28')!;
    expect(t).toBeGreaterThan(0.05);
    expect(t).toBeLessThan(0.15);
  });
  it('zu wenig Messungen → null', () => {
    expect(weeklyTrend([{ date: '2026-11-27', weight: 90 }], '2026-11-28')).toBeNull();
  });
});
