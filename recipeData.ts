/**
 * Rezeptsammlung für Fitness: eigene, einfache Rezepte.
 * Nährwerte der Zutaten pro 100 g sind Richtwerte nach USDA FoodData Central (SR Legacy, roh, sofern nicht anders angegeben),
 * gerundet. Die Makros der Rezepte werden daraus berechnet, nicht geschätzt. Packungsangaben können abweichen.
 */
import type { Per100 } from './types';

export type IngGroup = 'carb' | 'protein' | 'fat' | 'veg' | 'fruit' | 'dairy' | 'other';
export type Aisle = 'Obst & Gemüse' | 'Fleisch & Fisch' | 'Kühlregal' | 'Vorrat' | 'Tiefkühl';

export type Animal = 'poultry' | 'beef' | 'fish' | 'dairy' | 'egg' | 'honey';

export interface Ingredient {
  name: string;
  per100: Per100;
  group: IngGroup;
  aisle: Aisle;
  /** Tierische Herkunft (für vegan/vegetarisch/Fisch/Fleisch). */
  animal?: Animal;
  /** Steht unter „Aus deinem Vorrat“. */
  pantry?: boolean;
  /** Enthält Fleisch oder Fisch. */
  meat?: boolean;
}

const I = (name: string, kcal: number, protein: number, carbs: number, fat: number, group: IngGroup, aisle: Aisle, extra: { animal?: Animal; pantry?: boolean } = {}): Ingredient => ({
  name,
  per100: { kcal, protein, carbs, fat },
  group,
  aisle,
  ...extra,
  ...(extra.animal === 'poultry' || extra.animal === 'beef' || extra.animal === 'fish' ? { meat: true } : {}),
});
const P = { animal: 'poultry' as const };
const B = { animal: 'beef' as const };
const F = { animal: 'fish' as const };
const D = { animal: 'dairy' as const };
const E = { animal: 'egg' as const };
const V = { pantry: true };

export const INGREDIENTS = {
  hafer: I('Haferflocken', 379, 13.2, 67.7, 6.5, 'carb', 'Vorrat'),
  reis: I('Reis (roh)', 365, 7.1, 80, 0.7, 'carb', 'Vorrat'),
  vkNudeln: I('Vollkornnudeln (roh)', 348, 14.6, 75, 1.4, 'carb', 'Vorrat'),
  nudeln: I('Nudeln (roh)', 371, 13, 74.7, 1.5, 'carb', 'Vorrat'),
  kartoffel: I('Kartoffeln (roh)', 77, 2.1, 17.5, 0.1, 'carb', 'Obst & Gemüse'),
  suesskartoffel: I('Süßkartoffel (roh)', 86, 1.6, 20.1, 0.1, 'carb', 'Obst & Gemüse'),
  quinoa: I('Quinoa (roh)', 368, 14.1, 64.2, 6.1, 'carb', 'Vorrat'),
  couscous: I('Couscous (roh)', 376, 12.8, 77.4, 0.6, 'carb', 'Vorrat'),
  bulgur: I('Bulgur (roh)', 342, 12.3, 75.9, 1.3, 'carb', 'Vorrat'),
  vkBrot: I('Vollkornbrot', 252, 12.5, 42.7, 3.5, 'carb', 'Vorrat'),
  tortilla: I('Weizen-Tortilla', 304, 8.2, 50, 7.9, 'carb', 'Vorrat'),
  reiswaffel: I('Reiswaffeln', 387, 8.2, 81.5, 2.8, 'carb', 'Vorrat'),
  linsen: I('Rote Linsen (roh)', 352, 24.6, 63.4, 1.1, 'protein', 'Vorrat'),
  kichererbsen: I('Kichererbsen (Dose, abgetropft)', 139, 7, 22.5, 2.8, 'carb', 'Vorrat'),

  haehnchen: I('Hähnchenbrust (roh)', 120, 22.5, 0, 2.6, 'protein', 'Fleisch & Fisch', P),
  pute: I('Putenbrust (roh)', 114, 23.7, 0.1, 1.5, 'protein', 'Fleisch & Fisch', P),
  rinderhack: I('Rinderhack 5 % Fett (roh)', 137, 21.4, 0, 5, 'protein', 'Fleisch & Fisch', B),
  lachs: I('Lachs (roh)', 208, 20.4, 0, 13.4, 'protein', 'Fleisch & Fisch', F),
  thunfisch: I('Thunfisch in Wasser (abgetropft)', 116, 25.5, 0, 0.8, 'protein', 'Vorrat', F),
  garnelen: I('Garnelen (roh)', 85, 20.1, 0, 0.5, 'protein', 'Tiefkühl', F),
  kabeljau: I('Kabeljau (roh)', 82, 17.8, 0, 0.7, 'protein', 'Fleisch & Fisch', F),
  tofu: I('Tofu natur (fest)', 144, 17.3, 2.8, 8.7, 'protein', 'Kühlregal'),
  tempeh: I('Tempeh', 192, 20.3, 7.6, 10.8, 'protein', 'Kühlregal'),
  edamame: I('Edamame (TK, gegart)', 121, 11.9, 8.9, 5.2, 'protein', 'Tiefkühl'),
  ei: I('Eier', 143, 12.6, 0.7, 9.5, 'protein', 'Kühlregal', E),
  eiklar: I('Eiklar', 52, 10.9, 0.7, 0.2, 'protein', 'Kühlregal', E),
  whey: I('Whey-Protein (Pulver)', 380, 78, 8, 5, 'protein', 'Vorrat', D),
  veganProtein: I('Veganes Proteinpulver (Erbse)', 380, 78, 4, 6, 'protein', 'Vorrat'),

  milch: I('Milch 1,5 %', 47, 3.4, 4.9, 1.5, 'dairy', 'Kühlregal', D),
  sojadrink: I('Sojadrink ungesüßt', 33, 2.9, 1.7, 1.6, 'dairy', 'Kühlregal'),
  skyr: I('Skyr natur', 63, 11, 4, 0.2, 'dairy', 'Kühlregal', D),
  quark: I('Magerquark', 67, 12, 4, 0.2, 'dairy', 'Kühlregal', D),
  joghurt: I('Griechischer Joghurt 2 %', 73, 10, 3.9, 2, 'dairy', 'Kühlregal', D),
  huettenkaese: I('Hüttenkäse', 84, 11, 4.3, 2.3, 'dairy', 'Kühlregal', D),
  feta: I('Feta', 264, 14.2, 4.1, 21.3, 'dairy', 'Kühlregal', D),
  gouda: I('Gouda (gerieben)', 356, 24.9, 2.2, 27.4, 'dairy', 'Kühlregal', D),

  oel: I('Olivenöl', 884, 0, 0, 100, 'fat', 'Vorrat', V),
  erdnussbutter: I('Erdnussbutter', 588, 25.1, 19.6, 50.4, 'fat', 'Vorrat'),
  mandeln: I('Mandeln', 579, 21.2, 21.6, 49.9, 'fat', 'Vorrat'),
  avocado: I('Avocado', 160, 2, 8.5, 14.7, 'fat', 'Obst & Gemüse'),

  banane: I('Banane', 89, 1.1, 22.8, 0.3, 'fruit', 'Obst & Gemüse'),
  beeren: I('Heidelbeeren (TK)', 57, 0.7, 14.5, 0.3, 'fruit', 'Tiefkühl'),
  apfel: I('Apfel', 52, 0.3, 13.8, 0.2, 'fruit', 'Obst & Gemüse'),
  datteln: I('Datteln', 282, 2.5, 75, 0.4, 'fruit', 'Vorrat'),
  honig: I('Honig', 304, 0.3, 82.4, 0, 'other', 'Vorrat', { animal: 'honey', pantry: true }),
  kakao: I('Backkakao', 228, 19.6, 57.9, 13.7, 'other', 'Vorrat'),
  sojasauce: I('Sojasauce', 53, 8.1, 4.9, 0.6, 'other', 'Vorrat', V),

  brokkoli: I('Brokkoli', 34, 2.8, 6.6, 0.4, 'veg', 'Obst & Gemüse'),
  paprika: I('Paprika rot', 31, 1, 6, 0.3, 'veg', 'Obst & Gemüse'),
  zucchini: I('Zucchini', 17, 1.2, 3.1, 0.3, 'veg', 'Obst & Gemüse'),
  spinat: I('Blattspinat', 23, 2.9, 3.6, 0.4, 'veg', 'Tiefkühl'),
  tomate: I('Tomaten', 18, 0.9, 3.9, 0.2, 'veg', 'Obst & Gemüse'),
  passata: I('Passierte Tomaten', 38, 1.7, 9, 0.2, 'veg', 'Vorrat'),
  zwiebel: I('Zwiebel', 40, 1.1, 9.3, 0.1, 'veg', 'Obst & Gemüse'),
  karotte: I('Karotte', 41, 0.9, 9.6, 0.2, 'veg', 'Obst & Gemüse'),
  gurke: I('Gurke', 15, 0.7, 3.6, 0.1, 'veg', 'Obst & Gemüse'),
  salat: I('Römersalat', 17, 1.2, 3.3, 0.3, 'veg', 'Obst & Gemüse'),
  erbsen: I('Erbsen (TK)', 77, 5.2, 13.6, 0.4, 'veg', 'Tiefkühl'),
  pilze: I('Champignons', 22, 3.1, 3.3, 0.3, 'veg', 'Obst & Gemüse'),
  blumenkohl: I('Blumenkohl', 25, 1.9, 5, 0.3, 'veg', 'Obst & Gemüse'),
  bohnen: I('Grüne Bohnen', 31, 1.8, 7, 0.2, 'veg', 'Obst & Gemüse'),
} satisfies Record<string, Ingredient>;

export type IngId = keyof typeof INGREDIENTS;
export const ingredient = (id: string): Ingredient | undefined => (INGREDIENTS as Record<string, Ingredient>)[id];

export type Diet = 'vegan' | 'vegetarian' | 'fish' | 'poultry' | 'beef';
export type MealType = 'breakfast' | 'main' | 'snack' | 'shake';
export type Goal = 'protein' | 'bulk' | 'cut';
export type TimeBucket = 'q15' | 'q30' | 'long';
export type Extra = 'mealprep' | 'budget';

export const DIET_LABELS: Record<Diet, string> = { vegan: 'Vegan', vegetarian: 'Vegetarisch', fish: 'Fisch', poultry: 'Geflügel', beef: 'Rind' };
export const MEAL_LABELS: Record<MealType, string> = { breakfast: 'Frühstück', main: 'Mittag & Abend', snack: 'Snack', shake: 'Shake' };
export const GOAL_LABELS: Record<Goal, string> = { protein: 'High Protein', bulk: 'Aufbau', cut: 'Definition' };
export const TIME_LABELS: Record<TimeBucket, string> = { q15: '≤ 15 Min.', q30: '≤ 30 Min.', long: '> 30 Min.' };
export const EXTRA_LABELS: Record<Extra, string> = { mealprep: 'Meal Prep', budget: 'Günstig' };

export interface CatalogRecipe {
  id: string;
  name: string;
  subtitle: string;
  minutes: number;
  servings: number;
  difficulty: 'leicht' | 'mittel';
  meal: MealType;
  extras: Extra[];
  utensils: string[];
  items: [IngId, number][];
  /** Gewürze aus dem Vorrat (ohne Nährwerte). */
  spices: string;
  /** Schritt und Minuten. */
  steps: [string, number][];
  tips: string[];
}

/* ---------- Rechnen ---------- */

export interface Line {
  ing: string;
  grams: number;
}

export interface Macros extends Per100 {
  grams: number;
}

export function totals(lines: Line[]): Macros {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 0 };
  for (const l of lines) {
    const i = ingredient(l.ing);
    if (!i) continue;
    const f = l.grams / 100;
    t.kcal += i.per100.kcal * f;
    t.protein += i.per100.protein * f;
    t.carbs += i.per100.carbs * f;
    t.fat += i.per100.fat * f;
    t.grams += l.grams;
  }
  return t;
}

export const perPortion = (lines: Line[], servings: number): Macros => {
  const t = totals(lines);
  const s = Math.max(0.5, servings);
  return { kcal: t.kcal / s, protein: t.protein / s, carbs: t.carbs / s, fat: t.fat / s, grams: t.grams / s };
};

const toLines = (items: [string, number][] | Line[]): Line[] => (items as (Line | [string, number])[]).map((x) => (Array.isArray(x) ? { ing: x[0], grams: x[1] } : x));

/** Ernährungsform aus den Zutaten: Fleisch > Fisch > vegetarisch > vegan. */
export function dietOf(items: [string, number][] | Line[]): Diet {
  const animals = new Set(toLines(items).map((l) => ingredient(l.ing)?.animal).filter(Boolean));
  if (animals.has('beef')) return 'beef';
  if (animals.has('poultry')) return 'poultry';
  if (animals.has('fish')) return 'fish';
  return animals.size ? 'vegetarian' : 'vegan';
}

/** Ziele aus den Nährwerten pro Portion. */
export function goalsOf(r: { items: [string, number][] | Line[]; servings: number }): Goal[] {
  const p = perPortion(toLines(r.items), r.servings);
  const out: Goal[] = [];
  if (p.protein >= 30 || (p.kcal > 0 && (p.protein * 4) / p.kcal >= 0.3)) out.push('protein');
  if (p.kcal >= 650) out.push('bulk');
  if (p.kcal <= 500 && p.protein >= 25) out.push('cut');
  return out;
}

export const timeOfRecipe = (minutes: number): TimeBucket => (minutes <= 15 ? 'q15' : minutes <= 30 ? 'q30' : 'long');

/** Vegan passt auch in „vegetarisch“. */
export const matchesDiet = (d: Diet, want: Diet) => d === want || (want === 'vegetarian' && d === 'vegan');

/**
 * Zutat tauschen und die Menge so anpassen, dass der Hauptnährstoff gleich bleibt:
 * Kohlenhydratquelle → gleiche Kohlenhydrate, Proteinquelle → gleiches Protein, Fett → gleiches Fett, sonst gleiche Grammzahl.
 */
export function swapGrams(fromId: string, toId: string, grams: number): number {
  const a = ingredient(fromId);
  const b = ingredient(toId);
  if (!a || !b) return grams;
  const key: keyof Per100 | null = a.group === 'carb' ? 'carbs' : a.group === 'protein' ? 'protein' : a.group === 'fat' ? 'fat' : null;
  if (!key || a.per100[key] <= 0 || b.per100[key] <= 0) return grams;
  return Math.max(5, Math.round(((grams * a.per100[key]) / b.per100[key]) / 5) * 5);
}

/** Sinnvolle Tauschgruppen (z. B. Beilagen untereinander, Proteinquellen untereinander). */
const SWAP: Partial<Record<IngId, string>> = {
  reis: 'side', vkNudeln: 'side', nudeln: 'side', kartoffel: 'side', suesskartoffel: 'side', quinoa: 'side', couscous: 'side', bulgur: 'side',
  vkBrot: 'bread', tortilla: 'bread', reiswaffel: 'bread',
  haehnchen: 'protein', pute: 'protein', rinderhack: 'protein', lachs: 'protein', kabeljau: 'protein', thunfisch: 'protein', garnelen: 'protein', tofu: 'protein', tempeh: 'protein',
  linsen: 'legume', kichererbsen: 'legume', edamame: 'legume',
  ei: 'egg', eiklar: 'egg',
  whey: 'powder', veganProtein: 'powder',
  milch: 'milk', sojadrink: 'milk',
  skyr: 'thick', quark: 'thick', joghurt: 'thick', huettenkaese: 'thick',
  feta: 'cheese', gouda: 'cheese',
  erdnussbutter: 'fat', mandeln: 'fat', avocado: 'fat',
  banane: 'fruit', beeren: 'fruit', apfel: 'fruit', datteln: 'fruit',
  brokkoli: 'veg', paprika: 'veg', zucchini: 'veg', spinat: 'veg', tomate: 'veg', karotte: 'veg', gurke: 'veg', salat: 'veg', erbsen: 'veg', pilze: 'veg', blumenkohl: 'veg', bohnen: 'veg',
};

/** Mögliche Tausch-Zutaten aus derselben Tauschgruppe. */
export const alternatives = (id: string): IngId[] => {
  const g = SWAP[id as IngId];
  if (!g) return [];
  return (Object.keys(SWAP) as IngId[]).filter((k) => k !== id && SWAP[k] === g);
};

/**
 * Passt das Rezept heute noch rein? Höherer Wert = besser.
 * Muss in die offenen Kalorien passen (+5 %); dann zählt, wie viel offenes Protein es deckt.
 */
export function fitScore(p: Macros, openKcal: number, openProtein: number): number | null {
  if (openKcal <= 50 || p.kcal > openKcal * 1.05) return null;
  const proteinShare = openProtein > 0 ? Math.min(1, p.protein / openProtein) : 0;
  const kcalUse = p.kcal / openKcal;
  return proteinShare * 2 + kcalUse;
}
