import { describe, expect, it } from 'vitest';
import { e1rmHistory, monthGrid, monthReport, muscleLookup, setsPerMuscle, shiftMonth, topExercises, weekStart, weekStreak } from './stats';
import type { WorkoutSet, WorkoutTemplate } from './types';

const set = (date: string, exercise: string, weight = 50, reps = 8, createdAt = 0): WorkoutSet => ({ date, exercise, weight, reps, done: true, createdAt });

describe('Muskeln', () => {
  const tpl: WorkoutTemplate[] = [{ id: 't', name: 'T', order: 0, exercises: [{ id: 'a', name: 'Dips', sets: 3, repMin: 8, repMax: 12, restSec: 90, muscle: 'chest' }] }];
  it('nimmt die Gruppe aus dem Plan, sonst aus dem Namen', () => {
    const m = muscleLookup(tpl);
    expect(m('Dips')).toBe('chest');
    expect(m('Bizeps-Curls')).toBe('biceps');
  });
  it('zählt Sätze pro Muskelgruppe im Zeitraum', () => {
    const c = setsPerMuscle([set('2026-12-01', 'Bankdrücken'), set('2026-12-02', 'Bankdrücken'), set('2026-12-09', 'Bankdrücken'), set('2026-12-02', 'Kniebeuge')], '2026-12-01', '2026-12-07', muscleLookup([]));
    expect(c.chest).toBe(2);
    expect(c.quads).toBe(1);
  });
});

describe('Kalender', () => {
  it('weekStart ist Montag', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-23');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
  });
  it('Wochen-Serie zählt volle Wochen; laufende Woche bricht nicht', () => {
    const d = new Set(['2026-11-02', '2026-11-09', '2026-11-11', '2026-11-16', '2026-11-18', '2026-11-23', '2026-11-25', '2026-11-30']);
    expect(weekStreak(d, '2026-12-01', 2)).toBe(3); // laufende Woche erst 1 Training
    expect(weekStreak(new Set([...d, '2026-12-01']), '2026-12-01', 2)).toBe(4);
    expect(weekStreak(d, '2026-11-25', 2)).toBe(3);
  });
  it('Monatsraster beginnt montags', () => {
    const g = monthGrid('2026-12');
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
  });
  it('shiftMonth über Jahresgrenzen', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('Auswertungen', () => {
  const sets = [
    set('2026-10-20', 'Bankdrücken', 80, 8, 1),
    set('2026-11-03', 'Bankdrücken', 82.5, 8, 2),
    set('2026-11-03', 'Bankdrücken', 80, 6, 3),
    set('2026-11-10', 'Kniebeuge', 100, 5, 4),
  ];
  it('Monatsbericht mit Bestleistungen', () => {
    const r = monthReport(sets, '2026-11', muscleLookup([]));
    expect(r).toMatchObject({ trainings: 2, sets: 3, records: 1, topMuscle: 'chest' });
  });
  it('Hauptübungen nach Satzanzahl', () => {
    expect(topExercises(sets)[0]).toMatchObject({ exercise: 'Bankdrücken', sets: 3, lastDate: '2026-11-03' });
  });
  it('Kraftverlauf: bestes 1RM pro Tag', () => {
    const h = e1rmHistory(sets, 'Bankdrücken');
    expect(h).toHaveLength(2);
    expect(h[1]?.date).toBe('2026-11-03');
    expect(h[1]?.e1rm).toBeCloseTo(104.5, 1);
  });
});

import { recordEvents, recordsTable } from './stats';

describe('Rekord-Ereignisse', () => {
  const W = (date: string, exercise: string, weight: number, reps: number, createdAt: number) => ({ date, exercise, weight, reps, done: true, createdAt });
  const xs = [W('2026-10-01', 'A', 50, 8, 1), W('2026-10-08', 'A', 50, 8, 2), W('2026-10-15', 'A', 55, 8, 3), W('2026-11-01', 'B', 20, 10, 4)];
  it('zählt nur echte Verbesserungen', () => {
    expect(recordEvents(xs).map((e) => e.date)).toEqual(['2026-10-15']);
  });
  it('Tabelle: zuletzt trainierte zuerst', () => {
    const t = recordsTable(xs);
    expect(t.map((r) => r.exercise)).toEqual(['B', 'A']);
    expect(t[1]!.heaviest?.weight).toBe(55);
  });
});

import { findImbalances, findStalls } from './stats';

describe('Hinweise', () => {
  const S = (date: string, exercise: string, weight: number, reps: number) => ({ date, exercise, weight, reps, done: true, createdAt: 0 });
  it('erkennt Stillstand', () => {
    const xs = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-11-12', '2026-11-19', '2026-11-26'].map((d) => S(d, 'Kniebeuge', 80, 8));
    expect(findStalls(xs, '2026-11-28')[0]?.exercise).toBe('Kniebeuge');
  });
  it('kein Stillstand bei Fortschritt', () => {
    const xs = ['2026-10-01', '2026-10-08', '2026-11-12', '2026-11-19', '2026-11-26'].map((d, i) => S(d, 'Kniebeuge', 80 + i * 2.5, 8));
    expect(findStalls(xs, '2026-11-28')).toHaveLength(0);
  });
  it('Ungleichgewicht ab 40 Sätzen', () => {
    expect(findImbalances([['Brust', 3], ['Rücken', 20], ['Schultern', 10], ['Arme', 10], ['Bauch', 4], ['Beine', 20]]).map((x) => x.group)).toEqual(['Brust']);
    expect(findImbalances([['Brust', 1], ['Rücken', 5]])).toHaveLength(0);
  });
});
