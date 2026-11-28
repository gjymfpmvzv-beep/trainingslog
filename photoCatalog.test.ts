import { describe, expect, it } from 'vitest';
import { EMPTY_FILTER, amountLabel, filterRecipes, isHighProtein, perServing, proteinShare, saltFromSodium, scaleAmount, shoppingFromPlan, type PhotoRecipe } from './photoCatalog';

const n = (kcal: number, protein: number) => ({ kcal, protein, carbs: 0, fat: 0, fiber: 0, sugar: 0, satFat: 0, sodium: 2000 });
const R = (id: string, t: string, kcal: number, protein: number, extra: Partial<PhotoRecipe> = {}): PhotoRecipe => ({
  id,
  t,
  en: t,
  c: 'Hähnchen',
  o: 'Spanien',
  img: '',
  s: 2,
  i: [
    { n: 'Hähnchenbrust', a: '500 g', g: 500, l: 'f' },
    { n: 'Salz', a: '1 TL (≈ 6 g)', g: 6, l: 'v' },
    { n: 'Petersilie', a: 'gehackt', l: 'o' },
  ],
  n: n(kcal, protein),
  ...extra,
});

describe('Fotokatalog', () => {
  it('rechnet pro Portion', () => {
    const p = perServing(R('1', 'a', 1300, 120));
    expect(p.kcal).toBe(650);
    expect(p.protein).toBe(60);
  });
  it('Eiweißanteil und eiweißreich', () => {
    expect(proteinShare({ kcal: 400, protein: 30 })).toBe(30);
    expect(isHighProtein(R('1', 'a', 1300, 120))).toBe(true);
    expect(isHighProtein(R('2', 'b', 1300, 40))).toBe(false);
    expect(isHighProtein(R('3', 'c', 1300, 120, { inc: 1 }))).toBe(false);
  });
  it('Salz aus Natrium', () => {
    expect(saltFromSodium(2000)).toBe(5);
  });
  it('skaliert Mengen', () => {
    expect(scaleAmount('2 EL (≈ 30 g)', 2)).toBe('4 EL (≈ 60 g)');
    expect(scaleAmount('1/2 TL', 2)).toBe('1 TL');
    expect(scaleAmount('gehackt', 3)).toBe('gehackt');
    expect(scaleAmount('500 g', 0.5)).toBe('250 g');
  });
  it('Mengenanzeige mit Gramm', () => {
    expect(amountLabel({ a: '2 Zehe(n)', g: 6 }, 1)).toBe('2 Zehe(n) · ≈ 6 g');
    expect(amountLabel({ a: '', g: 454 }, 2)).toBe('≈ 910 g');
    expect(amountLabel({ a: '', g: 800 }, 2)).toBe('≈ 1,6 kg');
    expect(amountLabel({ a: 'gehackt' }, 2)).toBe('gehackt');
  });
  it('filtert und sortiert', () => {
    const list = [R('1', 'Paella', 1300, 120), R('2', 'Salat', 600, 20, { veg: 1, c: 'Vegetarisch' }), R('3', 'Curry', 1600, 90)];
    expect(filterRecipes(list, { ...EMPTY_FILTER, veg: true }, new Set(), 'protein').map((r) => r.id)).toEqual(['2']);
    expect(filterRecipes(list, EMPTY_FILTER, new Set(), 'protein').map((r) => r.id)).toEqual(['1', '3', '2']);
    expect(filterRecipes(list, { ...EMPTY_FILTER, q: 'petersilie' }, new Set(), 'name').length).toBe(3);
    expect(filterRecipes(list, { ...EMPTY_FILTER, favs: true }, new Set(['3']), 'name').map((r) => r.id)).toEqual(['3']);
    expect(filterRecipes(list, { ...EMPTY_FILTER, maxKcal: 500 }, new Set(), 'name').map((r) => r.id)).toEqual(['2']);
  });
  it('Einkaufsliste aus dem Plan summiert und lässt Salz weg', () => {
    const r = R('1', 'Paella', 1300, 120);
    const list = shoppingFromPlan(
      [
        { date: '2026-11-30', recipeId: '1', servings: 2 },
        { date: '2026-12-01', recipeId: '1', servings: 4 },
      ],
      new Map([['1', r]]),
    );
    const chicken = list.find((x) => x.name === 'Hähnchenbrust');
    expect(chicken?.grams).toBe(1500);
    expect(chicken?.aisle).toBe('Fleisch & Fisch');
    expect(list.some((x) => x.name === 'Salz')).toBe(false);
    expect(list.find((x) => x.name === 'Petersilie')?.note).toBe('gehackt');
  });
});
