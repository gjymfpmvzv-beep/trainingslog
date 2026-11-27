import Dexie, { type EntityTable } from 'dexie';
import {
  DEFAULT_SETTINGS,
  type BodyEntry,
  type DayInfo,
  type ImportBundle,
  type Meal,
  type Settings,
  type WorkoutSet,
} from '../domain/types';

/** Lokale Datenbank im Browser (IndexedDB). Nichts verlässt das Gerät. */
class AppDB extends Dexie {
  sets!: EntityTable<WorkoutSet, 'id'>;
  meals!: EntityTable<Meal, 'id'>;
  body!: EntityTable<BodyEntry, 'date'>;
  days!: EntityTable<DayInfo, 'date'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('trainingslog');
    this.version(1).stores({
      sets: '++id, date, exercise, [exercise+date]',
      meals: '++id, date',
      body: 'date',
      days: 'date',
      settings: 'id',
    });
  }
}

export const db = new AppDB();

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('main')) };
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const cur = await getSettings();
  await db.settings.put({ ...cur, ...patch, id: 'main' });
}

/** Schreibt einen Import. Sätze und Mahlzeiten der importierten Tage werden ersetzt, nicht verdoppelt. */
export async function applyImport(b: ImportBundle) {
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.settings], async () => {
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
  const [sets, meals, body, days, settings] = await Promise.all([
    db.sets.toArray(),
    db.meals.toArray(),
    db.body.toArray(),
    db.days.toArray(),
    getSettings(),
  ]);
  const strip = <T extends { id?: number }>(rows: T[]) => rows.map(({ id: _id, ...rest }) => rest);
  return JSON.stringify(
    {
      app: 'trainingslog',
      format: 2,
      exportedAt: new Date().toISOString(),
      settings,
      sets: strip(sets),
      meals: strip(meals),
      body,
      days,
    },
    null,
    2,
  );
}

export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', [db.sets, db.meals, db.body, db.days, db.settings], async () => {
    await Promise.all([db.sets.clear(), db.meals.clear(), db.body.clear(), db.days.clear(), db.settings.clear()]);
  });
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
