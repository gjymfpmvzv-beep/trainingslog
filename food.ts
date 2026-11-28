import type { Food, Meal, MealSlot, Per100, Recipe, RecipeItem } from './types';

/** Daten aus Open Food Facts stehen unter der Open Database License (ODbL). */
export const OFF_ATTRIBUTION = 'Lebensmitteldaten: Open Food Facts (ODbL)';
const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,product_name_de,generic_name,brands,nutriments,serving_quantity,image_front_small_url';

export const offSearchUrl = (query: string, pageSize = 24): string =>
  `${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(query.trim())}&search_simple=1&action=process&json=1&page_size=${pageSize}&fields=${FIELDS}`;

export const offProductUrl = (code: string): string => `${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`;

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number.parseFloat(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Ein Produkt aus der Open-Food-Facts-Antwort lesen. Ohne Kalorien oder Name → null. */
export function parseOffProduct(p: unknown, now = Date.now()): Food | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  const n = (o.nutriments ?? {}) as Record<string, unknown>;
  const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
  const kcal = num(n['energy-kcal_100g']) ?? (kj !== undefined ? kj / 4.184 : undefined);
  const name = [o.product_name_de, o.product_name, o.generic_name].find((x) => typeof x === 'string' && x.trim()) as string | undefined;
  const code = typeof o.code === 'string' ? o.code.trim() : undefined;
  if (kcal === undefined || !name || !code || kcal > 950) return null;
  const brand = typeof o.brands === 'string' ? o.brands.split(',')[0]?.trim() : undefined;
  const serving = num(o.serving_quantity);
  const image = typeof o.image_front_small_url === 'string' && o.image_front_small_url.startsWith('https://') ? o.image_front_small_url : undefined;
  return {
    code,
    name: name.trim().slice(0, 120),
    ...(brand ? { brand: brand.slice(0, 60) } : {}),
    per100: {
      kcal: Math.round(kcal),
      protein: round1(num(n.proteins_100g) ?? 0),
      carbs: round1(num(n.carbohydrates_100g) ?? 0),
      fat: round1(num(n.fat_100g) ?? 0),
      ...opt('fiber', num(n.fiber_100g)),
      ...opt('sugar', num(n.sugars_100g)),
      ...opt('satFat', num(n['saturated-fat_100g'])),
      ...opt('salt', num(n.salt_100g)),
    },
    ...(serving && serving > 0 && serving <= 2000 ? { serving: Math.round(serving) } : {}),
    ...(image ? { image } : {}),
    source: 'off',
    updatedAt: now,
  };
}

const opt = (k: 'fiber' | 'sugar' | 'satFat' | 'salt', v: number | undefined) => (v !== undefined && v >= 0 && v <= 100 ? { [k]: round1(v) } : {});

/** Nährwerte für eine Menge in Gramm (Details nur, wenn vorhanden). */
export function macrosFor(per100: Per100, grams: number): Per100 {
  const f = Math.max(0, grams) / 100;
  const d = (k: 'fiber' | 'sugar' | 'satFat' | 'salt') => (per100[k] !== undefined ? { [k]: Math.round(per100[k]! * f * 100) / 100 } : {});
  return {
    kcal: Math.round(per100.kcal * f),
    protein: round1(per100.protein * f),
    carbs: round1(per100.carbs * f),
    fat: round1(per100.fat * f),
    ...d('fiber'),
    ...d('sugar'),
    ...d('satFat'),
    ...d('salt'),
  };
}

/** Mahlzeit aus der Uhrzeit: bis 10:59 Frühstück, bis 14:59 Mittag, 17–21:59 Abend, sonst Snack. */
export function slotFromTime(createdAt: number): MealSlot {
  const h = new Date(createdAt).getHours();
  if (h >= 4 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

export const slotOf = (m: Pick<Meal, 'slot' | 'createdAt'>): MealSlot => m.slot ?? slotFromTime(m.createdAt);

export const SLOT_LABELS: Record<MealSlot, string> = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snacks' };
/** Anteil am Tagesziel je Mahlzeit (Richtwert wie in gängigen Apps). */
export const SLOT_SHARE: Record<MealSlot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };

/** Uhrzeit, mit der ein Eintrag in ein Fach gelegt wird (für andere Tage / Verschieben). */
export const SLOT_HOUR: Record<MealSlot, number> = { breakfast: 8, lunch: 12, dinner: 19, snack: 16 };

/** Detail-Nährwerte eines Tages: Summe und Anzahl Einträge, die den Wert liefern. */
export function dayDetails(meals: Meal[]): Record<'fiber' | 'sugar' | 'satFat' | 'salt', { sum: number; count: number }> {
  const out = { fiber: { sum: 0, count: 0 }, sugar: { sum: 0, count: 0 }, satFat: { sum: 0, count: 0 }, salt: { sum: 0, count: 0 } };
  for (const m of meals)
    for (const k of ['fiber', 'sugar', 'satFat', 'salt'] as const)
      if (m[k] !== undefined) {
        out[k].sum += m[k]!;
        out[k].count++;
      }
  return out;
}

/** Prüfziffer für EAN-8, EAN-13, UPC-A (12). */
export function isValidBarcode(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

export interface RecipeTotals extends Per100 {
  grams: number;
  /** Pro Portion. */
  perServing: Per100 & { grams: number };
  /** Pro 100 g fertiges Rezept (Rohgewicht der Zutaten). */
  per100: Per100;
}

export function recipeTotals(r: Pick<Recipe, 'items' | 'servings'>): RecipeTotals {
  const t = r.items.reduce(
    (a, it: RecipeItem) => {
      const m = macrosFor(it.per100, it.grams);
      return { kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat, grams: a.grams + it.grams };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 0 },
  );
  const s = Math.max(1, r.servings);
  const per100 = t.grams > 0 ? macrosFor(t, (100 * 100) / t.grams) : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  return {
    ...t,
    protein: round1(t.protein),
    carbs: round1(t.carbs),
    fat: round1(t.fat),
    perServing: {
      kcal: Math.round(t.kcal / s),
      protein: round1(t.protein / s),
      carbs: round1(t.carbs / s),
      fat: round1(t.fat / s),
      grams: Math.round(t.grams / s),
    },
    per100,
  };
}

export interface Frequent {
  key: string;
  name: string;
  count: number;
  lastGrams?: number;
  lastAt: number;
  meal: Meal;
}

/**
 * Häufig gegessen: zählt Einträge der letzten Tage je Lebensmittel/Rezept (sonst je Name),
 * sortiert nach Häufigkeit, dann nach Aktualität.
 */
export function frequentMeals(meals: Meal[], limit = 8): Frequent[] {
  const map = new Map<string, Frequent>();
  for (const m of meals) {
    const key = m.foodCode ?? `name:${m.name.toLowerCase()}`;
    const cur = map.get(key);
    if (!cur) map.set(key, { key, name: m.name, count: 1, ...(m.grams ? { lastGrams: m.grams } : {}), lastAt: m.createdAt, meal: m });
    else {
      cur.count++;
      if (m.createdAt > cur.lastAt) {
        cur.lastAt = m.createdAt;
        cur.meal = m;
        cur.name = m.name;
        if (m.grams) cur.lastGrams = m.grams;
      }
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, limit);
}

/** Einträge eines Tages auf einen anderen Tag kopieren (neue Zeitstempel, ohne Id). */
export function copyMeals(meals: Meal[], toDate: string, now = Date.now()): Omit<Meal, 'id'>[] {
  return [...meals]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(({ id: _id, ...m }, i) => ({ ...m, date: toDate, createdAt: now + i }));
}

/** Lokale Suche über eigene und gespeicherte Lebensmittel: alle Wörter müssen vorkommen. */
export function searchFoods(foods: Food[], query: string, limit = 30): Food[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return foods
    .filter((f) => {
      const hay = `${f.name} ${f.brand ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => Number(b.favorite ?? false) - Number(a.favorite ?? false) || Number(a.source === 'off') - Number(b.source === 'off') || b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

/** Uhrzeit eines Eintrags (HH:MM). */
export const timeOf = (createdAt: number): string =>
  new Date(createdAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export const newId = (prefix: string): string => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
