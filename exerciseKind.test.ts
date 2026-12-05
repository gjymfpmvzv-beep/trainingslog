import { describe, expect, it } from 'vitest';
import { exerciseKind, isCardioSet, setText } from './exerciseKind';

describe('Übungsart', () => {
  it('erkennt Cardio und Zeitübungen am Namen', () => {
    expect(exerciseKind({ name: 'Laufband' })).toBe('cardio');
    expect(exerciseKind({ name: 'Running' })).toBe('cardio');
    expect(exerciseKind({ name: 'Plank' })).toBe('zeit');
    expect(exerciseKind({ name: 'Bankdrücken' })).toBe('kraft');
    expect(exerciseKind({ name: 'Rudern Langhantel' })).toBe('kraft');
    expect(exerciseKind({ name: 'Rudergerät' })).toBe('cardio');
    expect(exerciseKind({ name: 'Beinpresse', kind: 'zeit' })).toBe('zeit');
  });
  it('beschreibt Sätze', () => {
    expect(setText({ weight: 62.5, reps: 8 })).toBe('62,5 × 8');
    expect(setText({ weight: 0, reps: 45 }, 'zeit')).toBe('45 s');
    expect(setText({ weight: 0, reps: 0, seconds: 1800, km: 5.2 })).toBe('30 Min · 5,2 km');
    expect(isCardioSet({ seconds: 60 })).toBe(true);
    expect(isCardioSet({})).toBe(false);
  });
});
