import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { bmr, checkinDue, estimateTdee, formulaTdee, goalOffset, targetKcal } from './energy';
import { buildIcs, nextWeekday } from './reminders';
import { DEFAULT_SETTINGS } from './types';

const today = '2026-12-29';

/** Synthetische Daten: jeden Tag `kcal` gegessen, Gewicht steigt um `perWeek` kg pro Woche. */
function data(days: number, kcal: number, start: number, perWeek: number) {
  const meals: { date: string; kcal: number }[] = [];
  const weights: { date: string; weight: number }[] = [];
  for (let i = days; i >= 1; i--) {
    const d = addDays(today, -i);
    meals.push({ date: d, kcal });
    weights.push({ date: d, weight: start + ((days - i) * perWeek) / 7 });
  }
  return { meals, weights };
}

describe('Formel', () => {
  it('Mifflin-St Jeor für 32 Jahre, 190 cm, 88 kg, Mann', () => {
    expect(Math.round(bmr(DEFAULT_SETTINGS, 88, '2026-06-01'))).toBe(1913);
    expect(formulaTdee(DEFAULT_SETTINGS, 88, '2026-06-01')).toBe(2960);
  });
  it('Ziel-Abstand aus Tempo', () => {
    expect(goalOffset('gain', 0.25)).toBe(275);
    expect(goalOffset('cut', 0.5)).toBe(-550);
    expect(goalOffset('maintain', 0.5)).toBe(0);
    expect(targetKcal(3000, 'gain', 0.25)).toBe(3280);
  });
});

describe('estimateTdee', () => {
  it('findet den Verbrauch aus Essen und Gewichtstrend', () => {
    // 3200 kcal, +0,3 kg/Woche → Speicher ≈ 330 kcal/Tag → Verbrauch ≈ 2870
    const { meals, weights } = data(28, 3200, 88, 0.3);
    const e = estimateTdee({ today, meals, weights, prior: 2900 });
    expect(e.confidence).toBe(1);
    expect(Math.abs((e.fromData ?? 0) - 2870)).toBeLessThan(80);
    expect(Math.abs(e.tdee - 2870)).toBeLessThan(80);
  });
  it('nutzt die vorherige Schätzung bei zu wenig Daten', () => {
    const { meals, weights } = data(3, 3200, 88, 0.3);
    const e = estimateTdee({ today, meals, weights, prior: 3000 });
    expect(e.fromData).toBeNull();
    expect(e.tdee).toBe(3000);
  });
  it('ignoriert unvollständige Tage unter 800 kcal', () => {
    const { meals, weights } = data(21, 3000, 88, 0);
    meals.push({ date: addDays(today, -2), kcal: -2500 }); // macht den Tag zu 500 kcal
    const e = estimateTdee({ today, meals, weights, prior: 3000 });
    expect(e.loggedDays).toBe(20);
    expect(e.intakeAvg).toBe(3000);
  });
  it('begrenzt Sprünge auf ±350 kcal', () => {
    const { meals, weights } = data(28, 4000, 88, 0);
    expect(estimateTdee({ today, meals, weights, prior: 3000 }).tdee).toBe(3350);
  });
});

describe('checkinDue', () => {
  it('fällig ohne Check-in, nach 7 Tagen oder am Check-in-Tag', () => {
    expect(checkinDue(undefined, today, 0)).toBe(true);
    expect(checkinDue({ date: today, tdee: 1, kcal: 1 }, today, 0)).toBe(false);
    expect(checkinDue({ date: addDays(today, -7), tdee: 1, kcal: 1 }, today, 0)).toBe(true);
    // 2026-12-27 ist Sonntag; letzter Check-in 5 Tage vorher
    expect(checkinDue({ date: '2026-12-22', tdee: 1, kcal: 1 }, '2026-12-27', 0)).toBe(true);
    expect(checkinDue({ date: '2026-12-25', tdee: 1, kcal: 1 }, '2026-12-27', 0)).toBe(false);
  });
});

describe('Kalender-Erinnerungen', () => {
  it('nextWeekday', () => {
    expect(nextWeekday('2026-11-28', 1)).toBe('2026-11-30');
    expect(nextWeekday('2026-11-30', 1)).toBe('2026-11-30');
  });
  it('erzeugt gültige wiederkehrende Termine', () => {
    const ics = buildIcs(DEFAULT_SETTINGS, [{ id: 'upper-a', name: 'Oberkörper A', order: 0, exercises: [] }], '2026-11-28', { weigh: true, training: true, checkin: true }, new Date(0));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.split('BEGIN:VEVENT').length - 1).toBe(6);
    expect(ics).toContain('DTSTART:20261130T173000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO');
    expect(ics).toContain('SUMMARY:Training: Oberkörper A');
    expect(ics).toContain('DTSTART:20261128T070000');
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });
});
