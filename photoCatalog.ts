/**
 * Rezeptkatalog mit Fotos (TheMealDB), übersetzt und mit Nährwerten aus USDA FoodData Central.
 * Die Daten liegen als JSON neben der App und werden beim ersten Öffnen geladen.
 */

export interface PhotoIngredient {
  /** Name (deutsch). */
  n: string;
  /** Menge als Text (deutsch). */
  a: string;
  /** Gramm, wenn bestimmbar. */
  g?: number;
  /** Keine Nährwerte für diese Zutat. */
  x?: 1;
  /** Frittieröl: nur ca. 10 % gezählt. */
  fry?: 1;
  /** Regal: o = Obst & Gemüse, f = Fleisch & Fisch, k = Kühlregal, v = Vorrat. */
  l: 'o' | 'f' | 'k' | 'v';
}

export interface PhotoNutrition {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  satFat: number;
  sodium: number;
}

export interface PhotoRecipe {
  id: string;
  /** Titel deutsch. */
  t: string;
  /** Originaltitel. */
  en: string;
  /** Kategorie. */
  c: string;
  /** Herkunft. */
  o: string;
  img: string;
  /** Portionen (Vorschlag). */
  s: number;
  i: PhotoIngredient[];
  /** Nährwerte für das ganze Rezept. */
  n: PhotoNutrition;
  /** Schritte deutsch. */
  st?: string[];
  /** Zubereitung im Original (noch nicht übersetzt). */
  se?: string;
  yt?: string;
  veg?: 1;
  /** Nährwerte unvollständig (große Zutat ohne Daten). */
  inc?: 1;
}

export interface PhotoCatalog {
  v: number;
  source: string;
  nutrition: string;
  recipes: PhotoRecipe[];
}

export const AISLE_NAMES: Record<PhotoIngredient['l'], string> = { o: 'Obst & Gemüse', f: 'Fleisch & Fisch', k: 'Kühlregal', v: 'Vorrat' };

let cache: Promise<PhotoCatalog> | null = null;

/** Lädt den Katalog einmal pro Sitzung (danach aus dem Offline-Speicher der App). */
export function loadCatalog(base: string): Promise<PhotoCatalog> {
  if (!cache) {
    cache = fetch(`${base}rezepte-katalog.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<PhotoCatalog>;
    });
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

/** Nährwerte pro Portion. */
export function perServing(r: Pick<PhotoRecipe, 'n' | 's'>, servings = r.s): PhotoNutrition {
  const f = 1 / Math.max(1, servings);
  return {
    kcal: Math.round(r.n.kcal * f),
    protein: Math.round(r.n.protein * f),
    carbs: Math.round(r.n.carbs * f),
    fat: Math.round(r.n.fat * f),
    fiber: Math.round(r.n.fiber * f * 10) / 10,
    sugar: Math.round(r.n.sugar * f * 10) / 10,
    satFat: Math.round(r.n.satFat * f * 10) / 10,
    sodium: Math.round(r.n.sodium * f),
  };
}

/** Anteil der Kalorien aus Eiweiß in Prozent. */
export const proteinShare = (n: Pick<PhotoNutrition, 'kcal' | 'protein'>): number => (n.kcal > 0 ? Math.round(((n.protein * 4) / n.kcal) * 100) : 0);

/** Eiweißreich: mind. 25 % der Kalorien aus Eiweiß und mind. 30 g pro Portion. */
export const isHighProtein = (r: PhotoRecipe): boolean => !r.inc && proteinShare(r.n) >= 25 && perServing(r).protein >= 30;

/** Salz aus Natrium (mg → g). */
export const saltFromSodium = (mg: number): number => Math.round((mg * 2.5) / 100) / 10;

/** Menge für eine andere Portionenzahl: Zahlen am Anfang und „≈ … g“ werden umgerechnet. */
export function scaleAmount(a: string, factor: number): string {
  if (factor === 1 || !a) return a;
  const fmt = (n: number) => {
    const r = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
    return String(r).replace('.', ',');
  };
  const unitRe = /(\d+(?:[.,]\d+)?)\s*(g|ml|kg|l)\b/g;
  const lead = /^(\d+(?:[.,]\d+)?)(?![\d.,])(?:\s*\/\s*(\d+))?(?!\s*(?:g|ml|kg|l)\b)/;
  const scaledUnits = a.replace(unitRe, (_, x: string, u: string) => `${fmt(Number.parseFloat(x.replace(',', '.')) * factor)} ${u}`);
  return lead.test(a) ? scaledUnits.replace(lead, (_, x: string, d?: string) => fmt((Number.parseFloat(x.replace(',', '.')) / (d ? Number(d) : 1)) * factor)) : scaledUnits;
}

/** Mengenanzeige: Text (skaliert) und Gramm (skaliert). */
export function amountLabel(i: Pick<PhotoIngredient, 'a' | 'g'>, factor: number): string {
  const parts: string[] = [];
  if (i.a) parts.push(scaleAmount(i.a, factor));
  if (i.g !== undefined && i.g > 0) {
    const g = i.g * factor;
    parts.push(g >= 1000 ? `≈ ${String(Math.round(g / 100) / 10).replace('.', ',')} kg` : `≈ ${g >= 20 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g))} g`);
  }
  return parts.join(' · ');
}

export type SortKey = 'protein' | 'kcalLow' | 'name';
export interface PhotoFilter {
  q: string;
  cat: string | null;
  veg: boolean;
  protein: boolean;
  maxKcal: number | null;
  favs: boolean;
  german: boolean;
}
export const EMPTY_FILTER: PhotoFilter = { q: '', cat: null, veg: false, protein: false, maxKcal: null, favs: false, german: false };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function filterRecipes(list: PhotoRecipe[], f: PhotoFilter, favIds: Set<string>, sort: SortKey): PhotoRecipe[] {
  const q = norm(f.q.trim());
  const out = list.filter((r) => {
    if (f.cat && r.c !== f.cat) return false;
    if (f.veg && !r.veg) return false;
    if (f.protein && !isHighProtein(r)) return false;
    if (f.favs && !favIds.has(r.id)) return false;
    if (f.german && !r.st) return false;
    if (f.maxKcal !== null && perServing(r).kcal > f.maxKcal) return false;
    if (q && !norm(`${r.t} ${r.en} ${r.o} ${r.c} ${r.i.map((i) => i.n).join(' ')}`).includes(q)) return false;
    return true;
  });
  const by: Record<SortKey, (a: PhotoRecipe, b: PhotoRecipe) => number> = {
    protein: (a, b) => perServing(b).protein - perServing(a).protein,
    kcalLow: (a, b) => perServing(a).kcal - perServing(b).kcal,
    name: (a, b) => a.t.localeCompare(b.t, 'de'),
  };
  return out.sort((a, b) => (a.inc ?? 0) - (b.inc ?? 0) || by[sort](a, b));
}

export interface PlanEntry {
  id?: number;
  date: string;
  recipeId: string;
  servings: number;
}

/** Einkaufsliste aus dem Wochenplan: gleiche Zutaten (Name) addiert, Mengen ohne Gramm als Notiz. */
export function shoppingFromPlan(
  plan: PlanEntry[],
  byId: Map<string, PhotoRecipe>,
): { name: string; grams: number; aisle: string; note?: string }[] {
  const map = new Map<string, { name: string; grams: number; aisle: string; notes: string[] }>();
  for (const p of plan) {
    const r = byId.get(p.recipeId);
    if (!r) continue;
    const f = p.servings / r.s;
    for (const i of r.i) {
      if (/^(salz|wasser|kochendes wasser|kaltes wasser|warmes wasser|schwarzer pfeffer|pfeffer)$/i.test(i.n)) continue;
      const cur = map.get(i.n) ?? { name: i.n, grams: 0, aisle: AISLE_NAMES[i.l], notes: [] };
      if (i.g !== undefined) cur.grams += i.g * f;
      else if (i.a && !cur.notes.includes(i.a)) cur.notes.push(scaleAmount(i.a, f));
      map.set(i.n, cur);
    }
  }
  return [...map.values()].map((x) => ({
    name: x.name,
    grams: Math.round(x.grams),
    aisle: x.aisle,
    ...(x.notes.length ? { note: x.notes.join(', ') } : {}),
  }));
}
