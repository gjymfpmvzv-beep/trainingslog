import { describe, expect, it } from 'vitest';
import { copyMeals, frequentMeals, isValidBarcode, macrosFor, parseOffProduct, recipeTotals, searchFoods } from './food';
import type { Food, Meal } from './types';

describe('parseOffProduct', () => {
  it('liest Name, Marke und Nährwerte', () => {
    const f = parseOffProduct(
      {
        code: '4014500513010',
        product_name_de: 'Skyr Natur',
        brands: 'Arla, Foo',
        nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
        serving_quantity: '150',
      },
      1,
    );
    expect(f).toMatchObject({ code: '4014500513010', name: 'Skyr Natur', brand: 'Arla', serving: 150, source: 'off' });
    expect(f?.per100).toEqual({ kcal: 63, protein: 11, carbs: 4, fat: 0.2 });
  });
  it('rechnet kJ in kcal um', () => {
    const f = parseOffProduct({ code: '1', product_name: 'X', nutriments: { energy_100g: 418.4 } });
    expect(f?.per100.kcal).toBe(100);
  });
  it('verwirft Produkte ohne Kalorien oder Name', () => {
    expect(parseOffProduct({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
    expect(parseOffProduct({ code: '1', nutriments: { 'energy-kcal_100g': 50 } })).toBeNull();
  });
});

describe('Rechnen', () => {
  it('macrosFor skaliert und rundet', () => {
    expect(macrosFor({ kcal: 370, protein: 13.5, carbs: 58.7, fat: 7 }, 80)).toEqual({ kcal: 296, protein: 10.8, carbs: 47, fat: 5.6 });
  });
  it('recipeTotals: gesamt, pro Portion, pro 100 g', () => {
    const t = recipeTotals({
      servings: 2,
      items: [
        { code: 'a', name: 'Hafer', grams: 100, per100: { kcal: 370, protein: 13, carbs: 59, fat: 7 } },
        { code: 'b', name: 'Milch', grams: 300, per100: { kcal: 64, protein: 3.4, carbs: 4.8, fat: 3.5 } },
      ],
    });
    expect(t.kcal).toBe(562);
    expect(t.grams).toBe(400);
    expect(t.perServing).toMatchObject({ kcal: 281, grams: 200 });
    expect(t.per100.kcal).toBe(141);
  });
});

describe('isValidBarcode', () => {
  it('prüft die Prüfziffer', () => {
    expect(isValidBarcode('4006381333931')).toBe(true);
    expect(isValidBarcode('4006381333932')).toBe(false);
    expect(isValidBarcode('96385074')).toBe(true);
    expect(isValidBarcode('123')).toBe(false);
  });
});

const meal = (name: string, createdAt: number, extra: Partial<Meal> = {}): Meal => ({
  date: '2026-12-01',
  name,
  kcal: 100,
  protein: 10,
  carbs: 10,
  fat: 1,
  source: 'food-db',
  createdAt,
  ...extra,
});

describe('Listen', () => {
  it('frequentMeals sortiert nach Häufigkeit, merkt letzte Menge', () => {
    const f = frequentMeals([
      meal('Skyr', 1, { foodCode: 's', grams: 150 }),
      meal('Hafer', 2, { foodCode: 'h' }),
      meal('Skyr', 3, { foodCode: 's', grams: 200 }),
    ]);
    expect(f[0]).toMatchObject({ key: 's', count: 2, lastGrams: 200 });
    expect(f[1]?.key).toBe('h');
  });
  it('copyMeals setzt Datum und neue Zeitstempel', () => {
    const c = copyMeals([{ ...meal('B', 5), id: 9 }, { ...meal('A', 2), id: 8 }], '2026-12-02', 100);
    expect(c.map((m) => [m.name, m.date, m.createdAt])).toEqual([
      ['A', '2026-12-02', 100],
      ['B', '2026-12-02', 101],
    ]);
    expect('id' in (c[0] ?? {})).toBe(false);
  });
  it('searchFoods: alle Wörter, Favoriten zuerst', () => {
    const food = (code: string, name: string, favorite = false): Food => ({ code, name, per100: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, source: 'off', updatedAt: 0, favorite });
    const r = searchFoods([food('1', 'Skyr Natur'), food('2', 'Skyr Vanille', true), food('3', 'Quark')], 'skyr');
    expect(r.map((f) => f.code)).toEqual(['2', '1']);
  });
});
