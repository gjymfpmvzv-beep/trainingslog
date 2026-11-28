import { describe, expect, it } from 'vitest';
import { buildDemo } from './demo';
import { DEFAULT_TEMPLATES } from './plan';
import { DEFAULT_SETTINGS } from './types';

describe('Demodaten', () => {
  const b = buildDemo({ today: '2026-11-28', templates: DEFAULT_TEMPLATES, settings: DEFAULT_SETTINGS });
  it('deckt 6 Monate ab und ist markiert', () => {
    const dates = [...new Set(b.sets.map((s) => s.date))].sort();
    expect(dates[0]! >= '2026-05-30').toBe(true);
    expect(dates[dates.length - 1]! < '2026-11-28').toBe(true);
    expect(b.sets.every((s) => s.demo === true)).toBe(true);
    expect(b.meals.length).toBeGreaterThan(300);
  });
  it('rund 4 Trainings pro Woche mit Urlaub', () => {
    const n = new Set(b.sets.map((s) => s.date)).size;
    expect(n).toBeGreaterThan(70);
    expect(n).toBeLessThan(100);
  });
  it('Gewichte steigen über die Zeit', () => {
    const bench = b.sets.filter((s) => s.exercise === 'Bankdrücken');
    expect(bench[bench.length - 1]!.weight).toBeGreaterThan(bench[0]!.weight);
  });
  it('ist reproduzierbar', () => {
    const c = buildDemo({ today: '2026-11-28', templates: DEFAULT_TEMPLATES, settings: DEFAULT_SETTINGS });
    expect(c.sets.length).toBe(b.sets.length);
  });
});
