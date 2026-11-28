import { describe, expect, it } from 'vitest';
import { regionSets, targetsFor } from './anatomy';
import { exerciseRecords, exerciseSeries } from './stats';
import type { WorkoutSet } from './types';

describe('targetsFor', () => {
  it('nutzt die feste Tabelle', () => {
    expect(targetsFor('Face Pulls').primary).toContain('rearDelt');
    expect(targetsFor('Seitheben Kurzhantel').primary).toEqual(['sideDelt']);
  });
  it('erkennt Stichworte', () => {
    expect(targetsFor('Hip Thrust Langhantel').primary).toContain('glutes');
    expect(targetsFor('Reverse Fly Maschine').primary).toContain('rearDelt');
    expect(targetsFor('Adduktorenmaschine').primary).toEqual(['adductors']);
  });
  it('fällt auf die Bibliothek zurück', () => {
    const t = targetsFor('Foo', { primaryMuscles: ['middle back'], secondaryMuscles: ['biceps'] });
    expect(t.primary).toEqual(['upperBack']);
    expect(t.secondary).toEqual(['biceps']);
  });
});

const S = (date: string, exercise: string, weight: number, reps: number, createdAt = 0): WorkoutSet => ({ date, exercise, weight, reps, done: true, createdAt });

describe('Rekorde und Verlauf', () => {
  const sets = [S('2026-11-01', 'Bankdrücken', 60, 8, 1), S('2026-11-01', 'Bankdrücken', 60, 6, 2), S('2026-11-08', 'Bankdrücken', 62.5, 5, 3), S('2026-11-08', 'Kniebeuge', 80, 8, 4)];
  it('findet Rekorde', () => {
    const r = exerciseRecords(sets, 'Bankdrücken');
    expect(r.heaviest?.weight).toBe(62.5);
    expect(r.mostReps?.reps).toBe(8);
    expect(r.sessions).toBe(2);
    expect(r.bestSessionVolume?.value).toBe(840);
  });
  it('baut den Verlauf je Tag', () => {
    expect(exerciseSeries(sets, 'Bankdrücken', 'volume')).toEqual([
      { date: '2026-11-01', v: 840 },
      { date: '2026-11-08', v: 312.5 },
    ]);
  });
  it('zählt Haupt- und Hilfsmuskeln', () => {
    const c = regionSets(sets, '2026-11-01', '2026-11-08', (e) => targetsFor(e));
    expect(c.chest).toBe(3);
    expect(c.triceps).toBe(1.5);
    expect(c.quads).toBe(1);
  });
});
