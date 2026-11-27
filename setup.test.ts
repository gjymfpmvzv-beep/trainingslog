import { describe, expect, it } from 'vitest';
import { backupDue, mealsCsv, nextMonday, scheduleFor, setsCsv, suggestTargets } from './setup';

describe('Einrichtung', () => {
  it('Startziele für 88 kg, 190 cm, 32 Jahre, Aufbau', () => {
    const t = suggestTargets({ goal: 'gain', rate: 0.25, sex: 'm', birthYear: 1994, heightCm: 190, weight: 88, activity: 1.55 }, '2026-11-28');
    expect(t).toEqual({ kcal: 3240, protein: 160, fat: 80, carbs: 470 });
  });
  it('mehr Protein in der Definition', () => {
    const t = suggestTargets({ goal: 'cut', rate: 0.5, sex: 'm', birthYear: 1994, heightCm: 190, weight: 88, activity: 1.55 }, '2026-11-28');
    expect(t.protein).toBe(195);
    expect(t.kcal).toBe(2410);
  });
  it('verteilt Einheiten auf Wochentage ab Montag', () => {
    expect(scheduleFor([5, 1, 2, 4], ['a', 'b', 'c', 'd'])).toEqual({ '0': null, '1': 'a', '2': 'b', '3': null, '4': 'c', '5': 'd', '6': null });
    expect(scheduleFor([1, 3, 5], ['a', 'b'])).toMatchObject({ '1': 'a', '3': 'b', '5': 'a' });
  });
  it('nächster Montag', () => {
    expect(nextMonday('2026-11-28')).toBe('2026-11-30');
    expect(nextMonday('2026-11-30')).toBe('2026-11-30');
    expect(nextMonday('2026-11-29')).toBe('2026-11-30');
  });
});

describe('CSV und Sicherung', () => {
  it('CSV mit Semikolon, Dezimalkomma und Anführungszeichen', () => {
    const csv = setsCsv([{ date: '2026-12-01', exercise: 'Bankdrücken; eng', weight: 82.5, reps: 8, rir: 2, done: true, createdAt: 1 }]);
    expect(csv.startsWith('﻿Datum;Übung')).toBe(true);
    expect(csv).toContain('2026-12-01;"Bankdrücken; eng";82,5;8;2;');
    expect(mealsCsv([]).split('\r\n')).toHaveLength(2);
  });
  it('Sicherung alle 14 Tage, nur mit Daten', () => {
    expect(backupDue('', '2026-12-01', false)).toBe(false);
    expect(backupDue('', '2026-12-01', true)).toBe(true);
    expect(backupDue('2026-11-20', '2026-12-01', true)).toBe(false);
    expect(backupDue('2026-11-17', '2026-12-01', true)).toBe(true);
  });
});
