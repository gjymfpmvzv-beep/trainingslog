import { describe, expect, it } from 'vitest';
import { setDayStartHour, todayISO } from './dates';

describe('Tagesgrenze', () => {
  it('zählt vor der Grenze noch den Vortag', () => {
    setDayStartHour(4);
    expect(todayISO(new Date(2026, 10, 29, 2, 30))).toBe('2026-11-28');
    expect(todayISO(new Date(2026, 10, 29, 4, 0))).toBe('2026-11-29');
    setDayStartHour(0);
    expect(todayISO(new Date(2026, 10, 29, 0, 5))).toBe('2026-11-29');
  });
  it('begrenzt auf 0 bis 5 Uhr', () => {
    setDayStartHour(9);
    expect(todayISO(new Date(2026, 10, 29, 5, 30))).toBe('2026-11-29');
    setDayStartHour(0);
  });
});
