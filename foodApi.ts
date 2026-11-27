import { db } from './db';
import { offProductUrl, offSearchUrl, parseOffProduct } from './food';
import type { Food } from './types';

export class FoodApiError extends Error {}

async function getJson(url: string, timeoutMs = 10000): Promise<unknown> {
  if (!navigator.onLine) throw new FoodApiError('Keine Internetverbindung. Eigene und gespeicherte Lebensmittel gehen trotzdem.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 429) throw new FoodApiError('Zu viele Suchen in kurzer Zeit. Bitte eine Minute warten.');
    if (!res.ok) throw new FoodApiError(`Open Food Facts antwortet nicht (Fehler ${res.status}).`);
    return await res.json();
  } catch (e) {
    if (e instanceof FoodApiError) throw e;
    throw new FoodApiError('Open Food Facts ist gerade nicht erreichbar. Später noch mal versuchen.');
  } finally {
    clearTimeout(timer);
  }
}

/** Online-Suche in Open Food Facts. Nur auf Knopfdruck aufrufen (Rate-Limit). */
export async function searchOnline(query: string): Promise<Food[]> {
  const data = (await getJson(offSearchUrl(query))) as { products?: unknown[] };
  const seen = new Set<string>();
  return (data.products ?? [])
    .map((p) => parseOffProduct(p))
    .filter((f): f is Food => f !== null && !seen.has(f.code) && Boolean(seen.add(f.code)));
}

/** Produkt per Barcode: erst lokal, dann online. Gefundenes wird lokal gespeichert. */
export async function lookupBarcode(code: string): Promise<Food | null> {
  const local = await db.foods.get(code);
  if (local) return local;
  const data = (await getJson(offProductUrl(code))) as { status?: number; product?: unknown };
  if (data.status !== 1 || !data.product) return null;
  const food = parseOffProduct({ code, ...(data.product as object) });
  if (food) await db.foods.put(food);
  return food;
}

/** Lebensmittel lokal merken (bei Nutzung), Favorit bleibt erhalten. */
export async function rememberFood(food: Food): Promise<void> {
  const cur = await db.foods.get(food.code);
  await db.foods.put({ ...food, ...(cur?.favorite ? { favorite: true } : {}), updatedAt: Date.now() });
}
