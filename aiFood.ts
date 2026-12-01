/**
 * Essensfoto schätzen mit der Gemini-API (eigener Schlüssel, freiwillig).
 * Das Foto geht dabei an Google. Im kostenlosen Tarif darf Google die Daten zur Produktverbesserung nutzen.
 */
import type { Food, Per100 } from './types';

export const AI_KEY_URL = 'https://aistudio.google.com/apikey';
/** Erst das Alias für das aktuelle Flash-Modell, dann bekannte Namen als Rückfall. */
export const AI_MODELS = ['gemini-flash-latest', 'gemini-3.6-flash', 'gemini-2.5-flash'];

export interface AiItem {
  name: string;
  grams: number;
  per100: Per100;
}

export interface AiResult {
  items: AiItem[];
  /** Rohsumme kcal der KI (vor persönlicher Korrektur). */
  rawKcal: number;
  note?: string;
  model: string;
}

export class AiError extends Error {}

const PROMPT = `Du bist Ernährungsberater. Schätze die Lebensmittel auf dem Foto.
Gib für jede Komponente einen deutschen Namen, die geschätzte Menge in Gramm (essbarer Anteil, gekocht wie abgebildet)
und Nährwerte pro 100 g (kcal, Protein, Kohlenhydrate, Fett) an. Denk an versteckte Fette (Öl, Butter, Soßen).
Ist eine Nährwerttabelle oder Verpackung zu sehen, übernimm die Werte pro 100 g von dort und schätze die Menge als eine Packung bzw. Portion laut Aufdruck.
Ist kein Essen zu sehen, gib eine leere Liste zurück. Kurzer Hinweis in "note" zur Unsicherheit.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          grams: { type: 'NUMBER' },
          kcal_100g: { type: 'NUMBER' },
          protein_100g: { type: 'NUMBER' },
          carbs_100g: { type: 'NUMBER' },
          fat_100g: { type: 'NUMBER' },
        },
        required: ['name', 'grams', 'kcal_100g', 'protein_100g', 'carbs_100g', 'fat_100g'],
      },
    },
    note: { type: 'STRING' },
  },
  required: ['items'],
};

const clampNum = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'number' ? v : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** Antwort der KI prüfen und in Einträge umwandeln. Unplausibles fliegt raus. */
export function parseAiJson(text: string): { items: AiItem[]; note?: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AiError('Die KI-Antwort war unlesbar. Bitte noch einmal versuchen.');
  }
  const o = (data ?? {}) as { items?: unknown[]; note?: unknown };
  const items: AiItem[] = [];
  for (const raw of o.items ?? []) {
    const it = raw as Record<string, unknown>;
    const name = typeof it.name === 'string' ? it.name.trim().slice(0, 80) : '';
    const grams = clampNum(it.grams, 1, 2000);
    const kcal = clampNum(it.kcal_100g, 0, 900);
    if (!name || grams === null || kcal === null) continue;
    items.push({
      name,
      grams: Math.round(grams),
      per100: {
        kcal: Math.round(kcal),
        protein: Math.round((clampNum(it.protein_100g, 0, 100) ?? 0) * 10) / 10,
        carbs: Math.round((clampNum(it.carbs_100g, 0, 100) ?? 0) * 10) / 10,
        fat: Math.round((clampNum(it.fat_100g, 0, 100) ?? 0) * 10) / 10,
      },
    });
  }
  return { items, ...(typeof o.note === 'string' && o.note.trim() ? { note: o.note.trim().slice(0, 300) } : {}) };
}

/** Anfrage an Gemini mit JSON-Antwort; probiert bei Überlast oder Limit das nächste Modell. */
async function geminiJson(parts: unknown[], schema: unknown, key: string, preferredModel: string, keyHint: string): Promise<{ text: string; model: string }> {
  if (!navigator.onLine) throw new AiError('Keine Internetverbindung.');
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
  });
  const models = preferredModel ? [preferredModel, ...AI_MODELS.filter((m) => m !== preferredModel)] : AI_MODELS;
  let busy = 0;
  let limited = 0;
  for (const model of models) {
    // Überlastung (500/503) ist meist nach wenigen Sekunden vorbei: einmal kurz warten, dann nächstes Modell.
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim() },
          body,
        });
      } catch {
        throw new AiError('Gemini ist nicht erreichbar. Internetverbindung prüfen.');
      }
      if (res.status === 404) break; // Modell gibt es nicht (mehr) → nächstes
      if (res.status === 400 || res.status === 401 || res.status === 403) throw new AiError(keyHint);
      if (res.status === 429) {
        limited++;
        break; // Limit gilt pro Modell → nächstes probieren
      }
      if (res.status >= 500) {
        busy++;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      if (!res.ok) throw new AiError(`Gemini meldet Fehler ${res.status}.`);
      const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      return { text: json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '', model };
    }
  }
  if (busy) throw new AiError('Gemini ist gerade überlastet. In ein paar Minuten noch mal versuchen.');
  if (limited) throw new AiError('Tageslimit des kostenlosen Schlüssels erreicht. Morgen geht es wieder.');
  throw new AiError('Kein passendes Gemini-Modell gefunden. Bitte später erneut versuchen.');
}

const image = (jpegDataUrl: string) => ({ inline_data: { mime_type: 'image/jpeg', data: jpegDataUrl.split(',')[1] ?? '' } });

/** Foto an Gemini senden. `jpegDataUrl` = verkleinertes JPEG als Data-URL. */
export async function analyzeFoodPhoto(jpegDataUrl: string, key: string, preferredModel = ''): Promise<AiResult> {
  const { text, model } = await geminiJson([{ text: PROMPT }, image(jpegDataUrl)], SCHEMA, key, preferredModel, 'Der Schlüssel wird nicht akzeptiert. Bitte unter Mehr → KI-Foto prüfen.');
  const parsed = parseAiJson(text);
  const rawKcal = parsed.items.reduce((s, i) => s + (i.per100.kcal * i.grams) / 100, 0);
  return { ...parsed, rawKcal, model };
}

/** Körperfotos (vorne, seitlich, hinten) an Gemini senden; Antwort ist JSON-Text für parseBodyAi. */
export async function analyzeBodyPhotos(photos: { label: string; dataUrl: string }[], prompt: string, schema: unknown, key: string, preferredModel = ''): Promise<string> {
  const parts: unknown[] = [{ text: prompt }];
  for (const p of photos) parts.push({ text: `Foto: ${p.label}` }, image(p.dataUrl));
  const { text } = await geminiJson(parts, schema, key, preferredModel, 'Der Schlüssel wird nicht akzeptiert. Bitte unter Profil → KI-Foto prüfen.');
  return text;
}

/* ---------- Lernen aus deinen Korrekturen ---------- */

export interface AiLearning {
  /** Persönlicher Faktor: so viel liegt die KI bei dir im Mittel daneben (1 = passt). */
  factor: number;
  samples: number;
}

/**
 * Nach dem Eintragen: Verhältnis „was du bestätigt hast“ zu „was die KI roh geschätzt hat“.
 * Gleitender Mittelwert, damit einzelne Ausreißer wenig zählen. Grenzen 0,6–1,8.
 */
export function learn(prev: AiLearning, rawKcal: number, confirmedKcal: number): AiLearning {
  if (rawKcal < 50 || confirmedKcal < 50) return prev;
  const ratio = Math.min(2.5, Math.max(0.4, confirmedKcal / rawKcal));
  const alpha = prev.samples < 5 ? 0.5 : 0.25;
  const factor = Math.min(1.8, Math.max(0.6, prev.factor + alpha * (ratio - prev.factor)));
  return { factor: Math.round(factor * 1000) / 1000, samples: prev.samples + 1 };
}

/** Faktor auf die Mengen anwenden (die KI schätzt Portionen meist zu klein). */
export const applyFactor = (items: AiItem[], factor: number): AiItem[] =>
  items.map((i) => ({ ...i, grams: Math.max(1, Math.round(i.grams * factor)) }));

/** Eigene oder gemerkte Lebensmittel mit passendem Namen bevorzugen (genauere Nährwerte). */
export function matchKnown(items: AiItem[], foods: Food[]): (AiItem & { known?: Food })[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9 ]/g, '').trim();
  return items.map((i) => {
    const n = norm(i.name);
    const known = foods.find((f) => f.source === 'own' && (norm(f.name) === n || (n.length > 3 && norm(f.name).includes(n))));
    return known ? { ...i, per100: known.per100, known } : i;
  });
}
