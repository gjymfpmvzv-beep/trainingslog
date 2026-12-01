import { describe, expect, it } from 'vitest';
import { applyPlanChanges, daysToNextCheck, mergeDeficits, parseBodyAi, planChanges, postureNote, trainingDeficits, type Deficit } from './bodyAnalysis';
import { muscleFor } from './feedback';
import type { WorkoutSet, WorkoutTemplate } from './types';

const ex = (name: string, sets = 3) => ({ id: name, name, sets, repMin: 8, repMax: 12, restSec: 90 });
const upper: WorkoutTemplate = { id: 'u', name: 'Oberkörper', order: 0, exercises: [ex('Bankdrücken'), ex('Rudern Kabel'), ex('Schulterdrücken', 6)] };
const lower: WorkoutTemplate = { id: 'l', name: 'Unterkörper', order: 1, exercises: [ex('Kniebeuge'), ex('Beinbeuger liegend')] };

const set = (date: string, exercise: string): WorkoutSet => ({ date, exercise, weight: 50, reps: 10, done: true, createdAt: 0 });

describe('trainingDeficits', () => {
  it('braucht mindestens 4 Trainingstage', () => {
    expect(trainingDeficits([set('2026-11-28', 'Bankdrücken')], [upper], '2026-11-29')).toEqual([]);
  });
  it('findet Muskeln unter dem Richtwert', () => {
    const sets: WorkoutSet[] = [];
    for (const d of ['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'])
      for (let i = 0; i < 10; i++) sets.push(set(d, 'Bankdrücken'));
    const out = trainingDeficits(sets, [upper, lower], '2026-11-29');
    expect(out.some((d) => d.muscle === 'chest')).toBe(false);
    expect(out.some((d) => d.muscle === 'back')).toBe(true);
    expect(out.some((d) => d.muscle === 'abs')).toBe(false);
  });
});

describe('mergeDeficits', () => {
  it('führt Quellen zusammen und sortiert nach Anzahl', () => {
    const a: Deficit[] = [{ muscle: 'back', sources: ['training'], reasons: ['wenig Sätze'] }, { muscle: 'calves', sources: ['training'], reasons: ['x'] }];
    const b: Deficit[] = [{ muscle: 'calves', sources: ['ki'], reasons: ['schmal'] }];
    const m = mergeDeficits(a, b);
    expect(m[0]!.muscle).toBe('calves');
    expect(m[0]!.sources).toEqual(['training', 'ki']);
    expect(m[0]!.reasons).toEqual(['x', 'schmal']);
  });
});

describe('planChanges', () => {
  it('erhöht vorhandene Übungen um einen Satz, höchstens bis 6', () => {
    const c = planChanges([{ muscle: 'shoulders', sources: ['ki'], reasons: [''] }, { muscle: 'quads', sources: ['ki'], reasons: [''] }], [upper, lower]);
    expect(c.some((x) => x.muscle === 'shoulders')).toBe(false);
    expect(c.find((x) => x.muscle === 'quads')).toEqual({ templateId: 'l', templateName: 'Unterkörper', muscle: 'quads', kind: 'satz', exercise: 'Kniebeuge', from: 3, to: 4 });
  });
  it('fügt Fokus-Übung in die passende Einheit ein', () => {
    const c = planChanges([{ muscle: 'calves', sources: ['ki'], reasons: [''] }, { muscle: 'biceps', sources: ['ki'], reasons: [''] }], [upper, lower]);
    expect(c.find((x) => x.muscle === 'calves')).toMatchObject({ kind: 'neu', templateId: 'l' });
    expect(c.find((x) => x.muscle === 'biceps')).toMatchObject({ kind: 'neu', templateId: 'u' });
    const next = applyPlanChanges([upper, lower], c);
    const added = next[1]!.exercises[next[1]!.exercises.length - 1]!;
    expect(added.name).toBe('Wadenheben stehend');
    expect(muscleFor(added)).toBe('calves');
  });
  it('Fokus-Übungen werden richtig zugeordnet', () => {
    for (const m of ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'calves'] as const) {
      const c = planChanges([{ muscle: m, sources: ['ki'], reasons: [''] }], [{ id: 'e', name: 'Leer', order: 0, exercises: [] }]);
      const t = applyPlanChanges([{ id: 'e', name: 'Leer', order: 0, exercises: [] }], c)[0]!;
      expect(muscleFor(t.exercises[0]!)).toBe(m);
    }
  });
});

describe('Hilfen', () => {
  it('Haltung erst ab 3 Grad', () => {
    expect(postureNote(2, 2)).toBeNull();
    expect(postureNote(4, 1)).toMatch(/Schulter/);
  });
  it('nächster Vergleich nach 28 Tagen', () => {
    expect(daysToNextCheck(undefined, '2026-12-01')).toBeNull();
    expect(daysToNextCheck('2026-11-03', '2026-12-01')).toBe(0);
    expect(daysToNextCheck('2026-11-20', '2026-12-01')).toBe(17);
  });
  it('KI-Antwort: nur bekannte Muskeln, keine Doppelten', () => {
    const r = parseBodyAi(JSON.stringify({ deficits: [{ muscle: 'Shoulders', reason: 'schmal' }, { muscle: 'neck', reason: 'x' }, { muscle: 'shoulders', reason: 'y' }], note: 'Licht' }));
    expect(r.deficits).toHaveLength(1);
    expect(r.deficits[0]!.muscle).toBe('shoulders');
    expect(r.note).toBe('Licht');
    expect(parseBodyAi('kein json').deficits).toHaveLength(0);
  });
});
