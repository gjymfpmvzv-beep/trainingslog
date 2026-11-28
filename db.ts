import type { PlanEntry } from './photoCatalog';
import Dexie, { type EntityTable, type Table } from 'dexie';
import {
  DEFAULT_SETTINGS,
  type BodyCheckEntry,
  type BodyEntry,
  type CheckIn,
  type DayInfo,
  type ImportBundle,
  type Food,
  type Meal,
  type MuscleFeedback,
  type ProgressPhoto,
  type Recipe,
  type RecipePhoto,
  type Gear,
  type StepEntry,
  type WaterEntry,
  type Fast,
  type ShoppingItem,
  type Settings,
  type WorkoutSet,
  type WorkoutTemplate,
} from './types';
import { DEFAULT_TEMPLATES } from './plan';

/** Lokale Datenbank im Browser (IndexedDB). Nichts verlässt das Gerät. */
class AppDB extends Dexie {
  sets!: EntityTable<WorkoutSet, 'id'>;
  meals!: EntityTable<Meal, 'id'>;
  body!: EntityTable<BodyEntry, 'date'>;
  days!: EntityTable<DayInfo, 'date'>;
  settings!: EntityTable<Settings, 'id'>;
  templates!: EntityTable<WorkoutTemplate, 'id'>;
  feedback!: Table<MuscleFeedback, [string, string]>;
  foods!: EntityTable<Food, 'code'>;
  recipes!: EntityTable<Recipe, 'id'>;
  photos!: EntityTable<ProgressPhoto, 'id'>;
  checkins!: EntityTable<CheckIn, 'date'>;
  bodychecks!: EntityTable<BodyCheckEntry, 'id'>;
  shopping!: EntityTable<ShoppingItem, 'id'>;
  recipePhotos!: EntityTable<RecipePhoto, 'id'>;
  gear!: EntityTable<Gear, 'exercise'>;
  steps!: EntityTable<StepEntry, 'date'>;
  water!: EntityTable<WaterEntry, 'date'>;
  fasts!: EntityTable<Fast, 'id'>;
  recipeFavs!: EntityTable<{ id: string }, 'id'>;
  mealPlan!: EntityTable<PlanEntry, 'id'>;

  constructor() {
    super('trainingslog');
    this.version(1).stores({
      sets: '++id, date, exercise, [exercise+date]',
      meals: '++id, date',
      body: 'date',
      days: 'date',
      settings: 'id',
    });
    // Version 2: editierbare Trainingseinheiten.
    this.version(2).stores({ templates: 'id, order' });
    // Version 3: Feedback pro Muskelgruppe und Tag.
    this.version(3).stores({ feedback: '[date+muscle], date, muscle' });
    // Version 4: gespeicherte Lebensmittel und eigene Rezepte.
    this.version(4).stores({ foods: 'code, name, updatedAt', recipes: 'id, name, updatedAt' });
    // Version 5: Fortschrittsfotos (nur lokal).
    this.version(5).stores({ photos: '++id, date, pose' });
    // Version 6: Wochen-Check-ins (Verbrauchsschätzung).
    this.version(6).stores({ checkins: 'date' });
    // Version 7: Körper-Check (nur Messwerte).
    this.version(7).stores({ bodychecks: '++id, date' });
    // Version 8: Einkaufsliste.
    this.version(8).stores({ shopping: '++id, name' });
    // Version 9: eigene Fotos zu Rezepten der Sammlung.
    this.version(9).stores({ recipePhotos: 'id' });
    this.version(10).stores({ gear: 'exercise' });
    this.version(11).stores({ steps: 'date' });
    this.version(12).stores({ water: 'date', fasts: '++id, start' });
    this.version(13).stores({ recipeFavs: 'id', mealPlan: '++id, date' });
    this.on('populate', (tx) => {
      return tx.table('templates').bulkAdd(DEFAULT_TEMPLATES);
    });
  }
}

export const db = new AppDB();

export async function getSettings(): Promise<Settings> {
  const stored = await db.settings.get('main');
  return { ...DEFAULT_SETTINGS, ...stored, schedule: { ...DEFAULT_SETTINGS.schedule, ...stored?.schedule } };
}

/** Legt den Standardplan an, falls noch keine Einheiten existieren (z. B. nach Update von Version 1). */
export async function ensureTemplates(): Promise<void> {
  if ((await db.templates.count()) === 0) await db.templates.bulkPut(DEFAULT_TEMPLATES);
}

/** Setzt alle Einheiten auf den Standardplan zurück. Geloggte Sätze bleiben erhalten. */
export async function resetTemplates(): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    await db.templates.clear();
    await db.templates.bulkPut(DEFAULT_TEMPLATES);
  });
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const cur = await getSettings();
  await db.settings.put({ ...cur, ...patch, id: 'main' });
}

/** Schreibt einen Import. Sätze und Mahlzeiten der importierten Tage werden ersetzt, nicht verdoppelt. */
export async function applyImport(b: ImportBundle) {
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.settings, db.templates, db.feedback, db.foods, db.recipes, db.checkins, db.gear, db.steps, db.water], async () => {
    if (b.checkins?.length) await db.checkins.bulkPut(b.checkins);
    if (b.water?.length) await db.water.bulkPut(b.water);
    if (b.steps?.length) await db.steps.bulkPut(b.steps);
    if (b.gear?.length) await db.gear.bulkPut(b.gear);
    if (b.templates?.length) await db.templates.bulkPut(b.templates);
    if (b.feedback?.length) await db.feedback.bulkPut(b.feedback);
    if (b.foods?.length) await db.foods.bulkPut(b.foods);
    if (b.recipes?.length) await db.recipes.bulkPut(b.recipes);
    if (b.dates.length) {
      await db.sets.where('date').anyOf(b.dates).delete();
      await db.meals.where('date').anyOf(b.dates).delete();
    }
    await db.sets.bulkAdd(b.sets);
    await db.meals.bulkAdd(b.meals);
    await db.body.bulkPut(b.body);
    await db.days.bulkPut(b.days);
    if (b.settings && Object.keys(b.settings).length) await saveSettings(b.settings);
  });
  return { days: b.dates.length, sets: b.sets.length, meals: b.meals.length, body: b.body.length };
}

/** Vollständiger Export (format 2), wieder importierbar. */
export async function exportAll(): Promise<string> {
  const [sets, meals, body, days, settings, templates, feedback, foods, recipes, checkins, gear, steps, water] = await Promise.all([
    db.sets.toArray(),
    db.meals.toArray(),
    db.body.toArray(),
    db.days.toArray(),
    getSettings(),
    db.templates.orderBy('order').toArray(),
    db.feedback.toArray(),
    db.foods.toArray(),
    db.recipes.toArray(),
    db.checkins.toArray(),
    db.gear.toArray(),
    db.steps.toArray(),
    db.water.toArray(),
  ]);
  const strip = <T extends { id?: number }>(rows: T[]) => rows.map(({ id: _id, ...rest }) => rest);
  const real = <T,>(rows: T[]): T[] => rows.filter((x) => !(x as { demo?: boolean }).demo);
  return JSON.stringify(
    {
      app: 'trainingslog',
      format: 2,
      exportedAt: new Date().toISOString(),
      // Der KI-Schlüssel bleibt auf dem Gerät.
      settings: { ...settings, aiKey: '' },
      sets: strip(real(sets as WorkoutSet[])),
      meals: strip(real(meals as Meal[])),
      body: real(body),
      days: real(days),
      templates,
      feedback: real(feedback),
      // Aus Open Food Facts nur Favoriten exportieren, eigene Lebensmittel immer.
      foods: foods.filter((f) => f.source === 'own' || f.favorite),
      recipes,
      checkins: real(checkins),
      gear,
      steps: real(steps),
      water: real(water),
    },
    null,
    2,
  );
}

export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.settings, db.templates, db.feedback, db.foods, db.recipes, db.photos, db.checkins, db.bodychecks, db.shopping, db.recipePhotos, db.gear, db.steps, db.water, db.fasts, db.recipeFavs, db.mealPlan], async () => {
    await Promise.all([
      db.recipePhotos.clear(),
      db.gear.clear(),
      db.steps.clear(),
      db.water.clear(),
      db.fasts.clear(),
      db.recipeFavs.clear(),
      db.mealPlan.clear(),
      db.shopping.clear(),
      db.bodychecks.clear(),
      db.photos.clear(),
      db.checkins.clear(),
      db.sets.clear(),
      db.meals.clear(),
      db.body.clear(),
      db.days.clear(),
      db.settings.clear(),
      db.feedback.clear(),
      db.foods.clear(),
      db.recipes.clear(),
    ]);
    await db.templates.clear();
    await db.templates.bulkPut(DEFAULT_TEMPLATES);
  });
}

/** Tagesinfo ändern (Einheit wählen, tauschen, Notiz). */
export async function patchDay(date: string, patch: Partial<DayInfo>, fallbackTemplateId: string | null): Promise<void> {
  const cur = (await db.days.get(date)) ?? { date, templateId: fallbackTemplateId };
  await db.days.put({ ...cur, ...patch, date });
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen (wichtig auf iOS). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** Demodaten laden. Tage mit echten Einträgen (Gewicht, Tag, Schritte, Check-in) werden nicht überschrieben. */
export async function loadDemo(bundle: import('./demo').DemoBundle): Promise<void> {
  await removeDemo();
  const [body, days, steps, checkins, realSetDates, waterRows] = await Promise.all([
    db.body.toArray(),
    db.days.toArray(),
    db.steps.toArray(),
    db.checkins.toArray(),
    db.sets.filter((s) => !s.demo).toArray(),
    db.water.toArray(),
  ]);
  const has = (rows: { date: string }[]) => new Set(rows.map((x) => x.date));
  const bodyD = has(body), daysD = has(days), stepsD = has(steps), ciD = has(checkins), setD = has(realSetDates), waterD = has(waterRows);
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.feedback, db.checkins, db.steps, db.water], async () => {
    await db.water.bulkPut((bundle.water ?? []).filter((x) => !waterD.has(x.date)));
    await db.sets.bulkAdd(bundle.sets.filter((s) => !setD.has(s.date)));
    await db.meals.bulkAdd(bundle.meals);
    await db.body.bulkPut(bundle.body.filter((b) => !bodyD.has(b.date)));
    await db.days.bulkPut(bundle.days.filter((d) => !daysD.has(d.date) && !setD.has(d.date)));
    await db.feedback.bulkPut(bundle.feedback.filter((f) => !setD.has(f.date)));
    await db.checkins.bulkPut(bundle.checkins.filter((c) => !ciD.has(c.date)));
    await db.steps.bulkPut(bundle.steps.filter((x) => !stepsD.has(x.date)));
  });
}

/** Alle Demodaten entfernen; echte Einträge bleiben. */
export async function removeDemo(): Promise<number> {
  let n = 0;
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.feedback, db.checkins, db.steps, db.water], async () => {
    n += await db.water.filter((x) => x.demo === true).delete();
    n += await db.sets.filter((x) => x.demo === true).delete();
    n += await db.meals.filter((x) => x.demo === true).delete();
    n += await db.body.filter((x) => x.demo === true).delete();
    n += await db.days.filter((x) => x.demo === true).delete();
    n += await db.feedback.filter((x) => x.demo === true).delete();
    n += await db.checkins.filter((x) => x.demo === true).delete();
    n += await db.steps.filter((x) => x.demo === true).delete();
  });
  return n;
}

export const demoCount = async () => (await db.sets.filter((x) => x.demo === true).count()) + (await db.meals.filter((x) => x.demo === true).count());
