import { describe, expect, it } from 'vitest';
import { distributeSets, isLastOfMuscle, muscleFor, setAdjustments, setDelta } from './feedback';
import { DEFAULT_TEMPLATES } from './plan';
import type { MuscleFeedback } from './types';

const fb = (date: string, muscle: MuscleFeedback['muscle'], pump: 0 | 1 | 2, soreness: 0 | 1 | 2, workload: 0 | 1 | 2): MuscleFeedback => ({
  date,
  muscle,
  pump,
  soreness,
  workload,
});

describe('muscleFor', () => {
  it('erkennt alle Übungen des Standardplans', () => {
    for (const t of DEFAULT_TEMPLATES) for (const ex of t.exercises) expect(muscleFor(ex), ex.name).not.toBeNull();
  });
  it('ordnet typische Übungen richtig zu', () => {
    expect(muscleFor({ name: 'Bankdrücken' })).toBe('chest');
    expect(muscleFor({ name: 'Brustgestütztes Rudern' })).toBe('back');
    expect(muscleFor({ name: 'Beinbeuger liegend', search: 'lying leg curls' })).toBe('hamstrings');
    expect(muscleFor({ name: 'Bizeps-Curls' })).toBe('biceps');
    expect(muscleFor({ name: 'Trizeps über Kopf', search: 'triceps extension' })).toBe('triceps');
    expect(muscleFor({ name: 'Rumänisches Kreuzheben' })).toBe('hamstrings');
    expect(muscleFor({ name: 'Face Pulls' })).toBe('shoulders');
    expect(muscleFor({ name: 'Beinpresse', search: 'leg press' })).toBe('quads');
  });
  it('nimmt die ausdrücklich gesetzte Gruppe', () => {
    expect(muscleFor({ name: 'Bankdrücken', muscle: 'triceps' })).toBe('triceps');
  });
});

describe('setDelta', () => {
  it('weniger bei Muskelkater oder zu viel Belastung', () => {
    expect(setDelta({ pump: 2, soreness: 2, workload: 0 })).toBe(-1);
    expect(setDelta({ pump: 1, soreness: 0, workload: 2 })).toBe(-1);
  });
  it('mehr wenn erholt und leicht', () => {
    expect(setDelta({ pump: 2, soreness: 0, workload: 0 })).toBe(1);
    expect(setDelta({ pump: 0, soreness: 0, workload: 1 })).toBe(1);
  });
  it('gleich wenn passend', () => {
    expect(setDelta({ pump: 1, soreness: 1, workload: 1 })).toBe(0);
    expect(setDelta({ pump: 2, soreness: 0, workload: 1 })).toBe(0);
  });
});

describe('setAdjustments', () => {
  const start = '2026-11-30'; // Woche 3 beginnt am 14.12.
  it('wirkt nicht im Wiedereinstieg und im Deload', () => {
    const f = [fb('2026-12-01', 'chest', 0, 0, 0)];
    expect(setAdjustments(f, '2026-12-03', start)).toEqual({});
    expect(setAdjustments(f, '2027-01-05', start)).toEqual({}); // Woche 6
  });
  it('summiert Feedback der laufenden Aufbauphase vor heute', () => {
    const f = [
      fb('2026-12-14', 'chest', 0, 0, 0),
      fb('2026-12-17', 'chest', 0, 0, 0),
      fb('2026-12-17', 'back', 1, 2, 1),
      fb('2026-12-21', 'chest', 0, 0, 0), // heute: zählt noch nicht
      fb('2026-12-01', 'chest', 0, 0, 0), // Wiedereinstieg: zählt nicht
    ];
    expect(setAdjustments(f, '2026-12-21', start)).toEqual({ chest: 2, back: -1 });
  });
  it('begrenzt auf +3 / −2', () => {
    const plus = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map((d) => fb(d, 'quads', 0, 0, 0));
    expect(setAdjustments(plus, '2026-12-28', start).quads).toBe(3);
    const minus = ['2026-12-14', '2026-12-15', '2026-12-16'].map((d) => fb(d, 'quads', 2, 2, 2));
    expect(setAdjustments(minus, '2026-12-28', start).quads).toBe(-2);
  });
  it('startet nach dem Deload neu', () => {
    const f = [fb('2026-12-14', 'chest', 0, 0, 0)];
    expect(setAdjustments(f, '2027-01-12', start)).toEqual({}); // Woche 7
  });
});

describe('distributeSets', () => {
  const exs = [
    { id: 'a', name: 'Bankdrücken' },
    { id: 'b', name: 'Schrägbank Kurzhantel' },
    { id: 'c', name: 'Bizeps-Curls' },
  ];
  it('mehr Sätze ab der ersten Übung, weniger ab der letzten', () => {
    expect(distributeSets(exs, () => 3, { chest: 1 })).toEqual({ a: 4, b: 3, c: 3 });
    expect(distributeSets(exs, () => 3, { chest: 3 })).toEqual({ a: 5, b: 4, c: 3 });
    expect(distributeSets(exs, () => 3, { chest: -1 })).toEqual({ a: 3, b: 2, c: 3 });
  });
  it('nie unter 1 und nie über 6 Sätze', () => {
    expect(distributeSets([{ id: 'c', name: 'Bizeps-Curls' }], () => 2, { biceps: -2 })).toEqual({ c: 1 });
    expect(distributeSets([{ id: 'c', name: 'Bizeps-Curls' }], () => 5, { biceps: 3 })).toEqual({ c: 6 });
  });
});

describe('isLastOfMuscle', () => {
  it('nur bei der letzten Übung einer Gruppe', () => {
    const exs = [{ id: 'a', name: 'Bankdrücken' }, { id: 'c', name: 'Bizeps-Curls' }, { id: 'b', name: 'Schrägbank Kurzhantel' }];
    expect(isLastOfMuscle(exs, 0)).toBe(false);
    expect(isLastOfMuscle(exs, 1)).toBe(true);
    expect(isLastOfMuscle(exs, 2)).toBe(true);
  });
});
