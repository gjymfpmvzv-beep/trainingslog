import { describe, expect, it } from 'vitest';
import { parseStepNumber, parseStepsText, shortcutUrl, workoutMinutes } from './health';

describe('Schritte aus der Zwischenablage', () => {
  it('liest Zahlen mit Tausenderpunkt, Komma oder Leerzeichen', () => {
    expect(parseStepNumber('8.123')).toBe(8123);
    expect(parseStepNumber('8,123')).toBe(8123);
    expect(parseStepNumber('8 123')).toBe(8123);
    expect(parseStepNumber('8123,6')).toBe(8124);
    expect(parseStepNumber('abc')).toBeNull();
  });
  it('eine Zahl gilt für heute, auch mit Einheit', () => {
    expect(parseStepsText('8123', '2026-11-28')).toEqual([{ date: '2026-11-28', steps: 8123 }]);
    expect(parseStepsText('8.123 Schritte', '2026-11-28')).toEqual([{ date: '2026-11-28', steps: 8123 }]);
  });
  it('mehrere Tage, keine Zukunft', () => {
    const r = parseStepsText('2026-11-27 9.500\n28.11.2026: 1836\n2026-11-29 5000', '2026-11-28');
    expect(r).toEqual([
      { date: '2026-11-27', steps: 9500 },
      { date: '2026-11-28', steps: 1836 },
    ]);
  });
  it('leer oder Unsinn ergibt nichts', () => {
    expect(parseStepsText('', '2026-11-28')).toEqual([]);
    expect(parseStepsText('hallo', '2026-11-28')).toEqual([]);
  });
});

describe('Workout für Health', () => {
  it('Dauer aus erstem und letztem Satz plus Puffer', () => {
    const t = 1_700_000_000_000;
    const s = (m: number) => ({ date: '2026-11-28', exercise: 'A', weight: 1, reps: 1, done: true, createdAt: t + m * 60000 });
    expect(workoutMinutes([s(0), s(42)], '2026-11-28')).toBe(52);
    expect(workoutMinutes([s(0)], '2026-11-28')).toBe(10);
    expect(workoutMinutes([], '2026-11-28')).toBeNull();
  });
  it('Kurzbefehl-Link', () => {
    expect(shortcutUrl('Trainingslog Workout', '52')).toBe('shortcuts://run-shortcut?name=Trainingslog%20Workout&input=text&text=52');
  });
});
