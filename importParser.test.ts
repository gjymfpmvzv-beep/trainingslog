import { describe, expect, it } from 'vitest';
import { ImportError, parseImport } from './importParser';

const v1 = JSON.stringify({
  app: 'trainingslog',
  v: 1,
  cfg: { kcal: 3350, p: 160, c: 480, f: 85, start: '2026-11-30' },
  days: {
    '2026-11-30': {
      wk: 'UA',
      sets: [
        { ex: 'Bankdrücken', w: 80, r: 8 },
        { ex: 'Bankdrücken', w: '80', r: 0 },
      ],
      meals: [{ n: 'Hähnchen, Reis, Gemüse', kcal: 810, p: 57, c: 108, f: 13 }],
      weight: 88.2,
      m: { taille: 82, unbekannt: 5 },
    },
    kaputt: {},
  },
});

describe('parseImport – alte Web-Version', () => {
  const b = parseImport(v1, 1000);

  it('übernimmt Ziele', () =>
    expect(b.settings).toEqual({ kcal: 3350, protein: 160, carbs: 480, fat: 85, blockStart: '2026-11-30' }));
  it('übernimmt gültige Sätze und überspringt ungültige', () => {
    expect(b.sets).toHaveLength(1);
    expect(b.sets[0]).toMatchObject({ date: '2026-11-30', exercise: 'Bankdrücken', weight: 80, reps: 8 });
  });
  it('übernimmt Mahlzeiten, Gewicht, Maße und Einheit', () => {
    expect(b.meals[0]).toMatchObject({ kcal: 810, protein: 57, source: 'import' });
    expect(b.body).toEqual([{ date: '2026-11-30', weight: 88.2, measures: { waist: 82 } }]);
    expect(b.days).toEqual([{ date: '2026-11-30', templateId: 'upper-a' }]);
  });
  it('meldet übersprungene Einträge', () => expect(b.warnings.length).toBe(2));
  it('listet die betroffenen Tage', () => expect(b.dates).toEqual(['2026-11-30']));
});

describe('parseImport – eigener Export', () => {
  it('liest format 2', () => {
    const b = parseImport(
      JSON.stringify({
        format: 2,
        settings: { kcal: 3100, theme: 'dark' },
        sets: [{ date: '2026-12-01', exercise: 'Kniebeuge', weight: 100, reps: 6, rir: 2, createdAt: 5 }],
        meals: [{ date: '2026-12-02', name: 'Skyr', kcal: 565, protein: 61 }],
        body: [{ date: '2026-12-01', weight: 88.4, measures: { arm: 37 } }],
        days: [{ date: '2026-12-01', templateId: 'lower-a' }],
      }),
    );
    expect(b.settings).toEqual({ kcal: 3100, theme: 'dark' });
    expect(b.sets[0]).toMatchObject({ rir: 2, createdAt: 5 });
    expect(b.dates).toEqual(['2026-12-01', '2026-12-02']);
    expect(b.body[0]!.measures).toEqual({ arm: 37 });
  });
});

describe('parseImport – Plan und Wochenplan', () => {
  it('übernimmt eigene Einheiten, Wochenplan und Tausche', () => {
    const b = parseImport(
      JSON.stringify({
        format: 2,
        settings: { schedule: { '1': 't-1', '2': '' }, barWeight: 15, plates: [20, 'x', 10] },
        days: [{ date: '2026-12-01', templateId: 't-1', swaps: { 'e-1': 'Dips' } }],
        templates: [
          { id: 't-1', name: 'Push', order: 0, exercises: [{ id: 'e-1', name: 'Bankdrücken', sets: 99, repMin: 10, repMax: 6 }] },
          { id: '', name: 'kaputt' },
        ],
      }),
    );
    expect(b.settings?.schedule?.['1']).toBe('t-1');
    expect(b.settings?.schedule?.['2']).toBeNull();
    expect(b.settings?.barWeight).toBe(15);
    expect(b.settings?.plates).toEqual([20, 10]);
    expect(b.days[0]).toMatchObject({ templateId: 't-1', swaps: { 'e-1': 'Dips' } });
    expect(b.templates).toHaveLength(1);
    expect(b.templates?.[0]?.exercises[0]).toMatchObject({ sets: 20, repMin: 10, repMax: 10, restSec: 90 });
  });
});

describe('parseImport – Feedback und Progression', () => {
  it('liest Feedback und verwirft ungültige Einträge', () => {
    const b = parseImport(
      JSON.stringify({
        format: 2,
        settings: { progression: 'weight' },
        feedback: [
          { date: '2026-12-14', muscle: 'chest', pump: 0, soreness: 0, workload: 1 },
          { date: '2026-12-14', muscle: 'nase', pump: 0, soreness: 0, workload: 1 },
          { date: '2026-12-14', muscle: 'back', pump: 5, soreness: 0, workload: 1 },
        ],
      }),
    );
    expect(b.feedback).toHaveLength(1);
    expect(b.settings?.progression).toBe('weight');
  });
});

describe('parseImport – Fehler', () => {
  it('lehnt kaputtes JSON ab', () => expect(() => parseImport('{')).toThrow(ImportError));
  it('lehnt fremde Formate ab', () => expect(() => parseImport('{"foo":1}')).toThrow(ImportError));
  it('lehnt leere Exporte ab', () => expect(() => parseImport('{"days":{}}')).toThrow(ImportError));
});
