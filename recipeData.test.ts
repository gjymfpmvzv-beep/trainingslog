import { describe, expect, it } from 'vitest';
import { CATALOG, alternatives, catsOf, fitScore, ingredient, perPortion, swapGrams, totals } from './recipeData';
import { guideFor, GUIDED_EXERCISES } from './exerciseGuide';
import { DEFAULT_TEMPLATES } from './plan';

describe('Rezeptsammlung', () => {
  it('30 Rezepte mit gültigen Zutaten und plausiblen Makros', () => {
    expect(CATALOG).toHaveLength(30);
    expect(new Set(CATALOG.map((r) => r.id)).size).toBe(30);
    for (const r of CATALOG) {
      for (const [ing, g] of r.items) {
        expect(ingredient(ing), `${r.id}: ${ing}`).not.toBeNull();
        expect(g > 0).toBe(true);
      }
      const p = perPortion(r.items.map(([ing, grams]) => ({ ing, grams })), r.servings);
      // Atwater-Kontrolle: kcal ≈ 4·P + 4·K + 9·F (±15 %)
      const atwater = p.protein * 4 + p.carbs * 4 + p.fat * 9;
      expect(Math.abs(p.kcal - atwater) / p.kcal < 0.15).toBe(true);
      expect(p.kcal > 100 && p.kcal < 1300).toBe(true);
      expect(r.steps.length > 0).toBe(true);
    }
  });
  it('berechnet Makros aus den Zutaten', () => {
    const t = totals([{ ing: 'haehnchen', grams: 200 }, { ing: 'reis', grams: 100 }]);
    expect(Math.round(t.kcal)).toBe(605);
    expect(t.protein).toBeCloseTo(52.1, 1);
  });
  it('berechnete Kategorien', () => {
    const shake = CATALOG.find((r) => r.id === 'shake-banane-erdnuss')!;
    expect(catsOf(shake)).toContain('bulk');
    expect(catsOf(shake)).toContain('quick');
    expect(catsOf(shake)).toContain('veggie');
    const chicken = CATALOG.find((r) => r.id === 'haehnchen-reis-brokkoli')!;
    expect(catsOf(chicken)).toContain('protein');
    expect(catsOf(chicken)).not.toContain('veggie');
  });
});

describe('Anpassen', () => {
  it('Tausch hält den Hauptnährstoff gleich: Reis → Kartoffeln', () => {
    const g = swapGrams('reis', 'kartoffel', 80);
    expect(g).toBe(365); // 80 g Reis ≈ 64 g KH ≈ 366 g Kartoffeln, auf 5 g gerundet
    expect(swapGrams('haehnchen', 'tofu', 200)).toBe(260);
    expect(swapGrams('brokkoli', 'zucchini', 150)).toBe(150);
  });
  it('Alternativen aus derselben Gruppe', () => {
    expect(alternatives('reis')).toContain('kartoffel');
    expect(alternatives('reis')).not.toContain('haehnchen');
  });
  it('Passt heute: nur was in die offenen Kalorien passt', () => {
    expect(fitScore({ kcal: 600, protein: 40, carbs: 0, fat: 0, grams: 0 }, 500, 60)).toBeNull();
    const a = fitScore({ kcal: 400, protein: 40, carbs: 0, fat: 0, grams: 0 }, 500, 60)!;
    const b = fitScore({ kcal: 400, protein: 10, carbs: 0, fat: 0, grams: 0 }, 500, 60)!;
    expect(a > b).toBe(true);
  });
});

describe('Übungsanleitungen', () => {
  it('jede Übung im Standardplan hat eine deutsche Anleitung', () => {
    for (const t of DEFAULT_TEMPLATES) for (const e of t.exercises) expect(guideFor(e.name), e.name).not.toBeNull();
    expect(GUIDED_EXERCISES.length).toBe(27);
  });
});
