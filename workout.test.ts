import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from './plan';
import { DEFAULT_SCHEDULE, type WorkoutSet } from './types';
import { exercisesForDay, formatSeconds, isNewRecord, move, platesPerSide, templateForDay, volume } from './workout';

const s = (exercise: string, weight: number, reps: number, done = true): WorkoutSet => ({
  date: '2026-12-01',
  exercise,
  weight,
  reps,
  done,
  createdAt: 0,
});

describe('platesPerSide', () => {
  const plates = [25, 20, 15, 10, 5, 2.5, 1.25];
  it('rechnet 100 kg mit 20-kg-Stange', () => {
    expect(platesPerSide(100, 20, plates)).toEqual({ perSide: [25, 15], achieved: 100, remainder: 0 });
  });
  it('meldet Rest, wenn das Gewicht nicht exakt geht', () => {
    const r = platesPerSide(101, 20, plates);
    expect(r.achieved).toBe(100);
    expect(r.remainder).toBe(1);
  });
  it('braucht keine Scheiben bei leerer Stange', () => {
    expect(platesPerSide(20, 20, plates).perSide).toEqual([]);
  });
});

describe('volume und Rekorde', () => {
  it('summiert nur erledigte Sätze', () => expect(volume([s('a', 100, 5), s('a', 100, 5, false)])).toBe(500));
  it('erkennt neue Bestleistung', () => {
    expect(isNewRecord({ exercise: 'a', weight: 105, reps: 5 }, [s('a', 100, 5)])).toBe(true);
    expect(isNewRecord({ exercise: 'a', weight: 95, reps: 5 }, [s('a', 100, 5)])).toBe(false);
  });
  it('meldet beim allerersten Satz keinen Rekord', () =>
    expect(isNewRecord({ exercise: 'neu', weight: 50, reps: 5 }, [])).toBe(false));
});

describe('Tagesplan', () => {
  it('nimmt den Wochenplan, wenn nichts gewählt ist', () => {
    // 2026-11-30 ist ein Montag.
    expect(templateForDay('2026-11-30', undefined, DEFAULT_SCHEDULE, DEFAULT_TEMPLATES)?.id).toBe('upper-a');
    expect(templateForDay('2026-12-02', undefined, DEFAULT_SCHEDULE, DEFAULT_TEMPLATES)).toBeNull();
  });
  it('bevorzugt die ausdrückliche Wahl, auch Ruhetag', () => {
    expect(
      templateForDay('2026-12-02', { date: '2026-12-02', templateId: 'lower-b' }, DEFAULT_SCHEDULE, DEFAULT_TEMPLATES)?.id,
    ).toBe('lower-b');
    expect(templateForDay('2026-11-30', { date: '2026-11-30', templateId: null }, DEFAULT_SCHEDULE, DEFAULT_TEMPLATES)).toBeNull();
  });
  it('wendet Tausche nur für den Tag an', () => {
    const t = DEFAULT_TEMPLATES[0]!;
    const ex = exercisesForDay(t, { date: 'd', templateId: t.id, swaps: { 'ua-1': 'Kurzhantel-Bankdrücken' } });
    expect(ex[0]!.name).toBe('Kurzhantel-Bankdrücken');
    expect(t.exercises[0]!.name).toBe('Bankdrücken');
  });
});

describe('Hilfen', () => {
  it('formatiert Sekunden', () => {
    expect(formatSeconds(90)).toBe('1:30');
    expect(formatSeconds(5)).toBe('0:05');
  });
  it('verschiebt Einträge', () => {
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});

import { supersetLabels, toggleSuperset } from './workout';

describe('Supersätze', () => {
  const ex = (name: string, superset?: string) => ({ name, ...(superset ? { superset } : {}) });
  it('beschriftet Gruppen A1/A2', () => {
    const l = supersetLabels([ex('A'), ex('B', 'x'), ex('C', 'x'), ex('D'), ex('E', 'y'), ex('F', 'y')]);
    expect(l[0] === undefined).toBe(true);
    expect(l[1]).toEqual({ label: 'A1', next: 'C' });
    expect(l[2]).toEqual({ label: 'A2' });
    expect(l[4]?.label).toBe('B1');
  });
  it('einzelne Kennung zählt nicht', () => {
    expect(supersetLabels([ex('A', 'x'), ex('B')]).every((x) => x === undefined)).toBe(true);
  });
  it('verbinden und lösen', () => {
    let n = 0;
    const id = () => `g${++n}`;
    const a = toggleSuperset([ex('A'), ex('B'), ex('C')], 0, id);
    expect(a.map((e) => e.superset ?? null)).toEqual(['g1', 'g1', null]);
    const b = toggleSuperset(a, 1, id);
    expect(b.map((e) => e.superset)).toEqual(['g1', 'g1', 'g1']);
    const c = toggleSuperset(b, 0, id);
    expect(c[0]!.superset === undefined).toBe(true);
    expect(c[1]!.superset).toBe(c[2]!.superset);
  });
});
