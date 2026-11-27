import { isISODate } from './dates';
import {
  MEASURE_KEYS,
  type BodyEntry,
  type ImportBundle,
  type MeasureKey,
  type Settings,
  type TemplateExercise,
  type TemplateId,
  type WeekSchedule,
  type WorkoutTemplate,
} from './types';

export class ImportError extends Error {}

const LEGACY_TEMPLATES: Record<string, TemplateId> = {
  UA: 'upper-a',
  LA: 'lower-a',
  UB: 'upper-b',
  LB: 'lower-b',
};

const LEGACY_MEASURES: Record<string, MeasureKey> = {
  taille: 'waist',
  brust: 'chest',
  schulter: 'shoulders',
  arm: 'arm',
  bein: 'thigh',
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Zahl aus Zahl oder Text ("82,5"). */
function toNum(v: unknown): number | undefined {
  const n =
    typeof v === 'number' ? v : typeof v === 'string' ? Number.parseFloat(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

const text = (v: unknown, max = 120): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;

function emptyBundle(): ImportBundle {
  return { dates: [], sets: [], meals: [], body: [], days: [], warnings: [] };
}

type SettingsKey = 'kcal' | 'protein' | 'carbs' | 'fat' | 'blockStart' | 'theme';

function parseSettings(raw: Obj, keys: Record<string, SettingsKey>) {
  const s: Partial<Omit<Settings, 'id'>> = {};
  for (const [from, to] of Object.entries(keys)) {
    const v = raw[from];
    if (to === 'blockStart') {
      if (isISODate(v)) s.blockStart = v;
    } else if (to === 'theme') {
      if (v === 'system' || v === 'light' || v === 'dark') s.theme = v;
    } else {
      const n = toNum(v);
      if (n !== undefined && n > 0) s[to] = Math.round(n);
    }
  }
  return s;
}

/** Export der ersten Version („Mein Trainingslog“, Web-Seite). */
function parseV1(raw: Obj, now: number): ImportBundle {
  const b = emptyBundle();
  if (isObj(raw.cfg)) {
    b.settings = parseSettings(raw.cfg, { kcal: 'kcal', p: 'protein', c: 'carbs', f: 'fat', start: 'blockStart' });
  }
  let order = 0;
  for (const [date, day] of Object.entries(raw.days as Obj)) {
    if (!isISODate(date) || !isObj(day)) {
      b.warnings.push(`Eintrag „${date}“ übersprungen.`);
      continue;
    }
    b.dates.push(date);

    if (Array.isArray(day.sets)) {
      for (const s of day.sets) {
        const w = isObj(s) ? toNum(s.w) : undefined;
        const r = isObj(s) ? toNum(s.r) : undefined;
        const ex = isObj(s) ? text(s.ex) : undefined;
        if (!ex || w === undefined || w < 0 || r === undefined || r <= 0) {
          b.warnings.push(`${date}: ungültigen Satz übersprungen.`);
          continue;
        }
        b.sets.push({ date, exercise: ex, weight: w, reps: Math.round(r), done: true, createdAt: now + order++ });
      }
    }

    if (Array.isArray(day.meals)) {
      for (const m of day.meals) {
        const kcal = isObj(m) ? toNum(m.kcal) : undefined;
        if (!isObj(m) || kcal === undefined || kcal < 0) {
          b.warnings.push(`${date}: ungültige Mahlzeit übersprungen.`);
          continue;
        }
        b.meals.push({
          date,
          name: text(m.n) ?? 'Mahlzeit',
          kcal,
          protein: toNum(m.p) ?? 0,
          carbs: toNum(m.c) ?? 0,
          fat: toNum(m.f) ?? 0,
          source: 'import',
          createdAt: now + order++,
        });
      }
    }

    const weight = toNum(day.weight);
    const measures: BodyEntry['measures'] = {};
    if (isObj(day.m)) {
      for (const [k, v] of Object.entries(day.m)) {
        const key = LEGACY_MEASURES[k];
        const n = toNum(v);
        if (key && n !== undefined && n > 0) measures[key] = n;
      }
    }
    if (weight !== undefined || Object.keys(measures).length) {
      b.body.push({ date, ...(weight !== undefined ? { weight } : {}), measures });
    }

    if (typeof day.wk === 'string' && LEGACY_TEMPLATES[day.wk]) {
      b.days.push({ date, templateId: LEGACY_TEMPLATES[day.wk] ?? null });
    }
  }
  return b;
}

/** Eigener Export dieser App (format 2). */
function parseV2(raw: Obj, now: number): ImportBundle {
  const b = emptyBundle();
  if (isObj(raw.settings)) {
    b.settings = parseSettings(raw.settings, {
      kcal: 'kcal',
      protein: 'protein',
      carbs: 'carbs',
      fat: 'fat',
      blockStart: 'blockStart',
      theme: 'theme',
    });
  }
  const dates = new Set<string>();
  let order = 0;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

  for (const s of list(raw.sets)) {
    if (!isObj(s)) continue;
    const w = toNum(s.weight), r = toNum(s.reps), ex = text(s.exercise);
    if (!isISODate(s.date) || !ex || w === undefined || r === undefined || r <= 0) {
      b.warnings.push('Ungültigen Satz übersprungen.');
      continue;
    }
    const rir = toNum(s.rir);
    dates.add(s.date);
    b.sets.push({
      date: s.date,
      exercise: ex,
      weight: w,
      reps: Math.round(r),
      ...(rir !== undefined ? { rir } : {}),
      done: s.done !== false,
      ...(text(s.note, 500) ? { note: text(s.note, 500) } : {}),
      createdAt: toNum(s.createdAt) ?? now + order++,
    });
  }

  for (const m of list(raw.meals)) {
    if (!isObj(m)) continue;
    const kcal = toNum(m.kcal);
    if (!isISODate(m.date) || kcal === undefined) {
      b.warnings.push('Ungültige Mahlzeit übersprungen.');
      continue;
    }
    dates.add(m.date);
    const grams = toNum(m.grams);
    b.meals.push({
      date: m.date,
      name: text(m.name) ?? 'Mahlzeit',
      kcal,
      protein: toNum(m.protein) ?? 0,
      carbs: toNum(m.carbs) ?? 0,
      fat: toNum(m.fat) ?? 0,
      ...(grams !== undefined ? { grams } : {}),
      source: 'import',
      createdAt: toNum(m.createdAt) ?? now + order++,
    });
  }

  for (const e of list(raw.body)) {
    if (!isObj(e) || !isISODate(e.date)) continue;
    const measures: BodyEntry['measures'] = {};
    if (isObj(e.measures)) {
      for (const k of MEASURE_KEYS) {
        const n = toNum(e.measures[k]);
        if (n !== undefined && n > 0) measures[k] = n;
      }
    }
    const weight = toNum(e.weight);
    b.body.push({ date: e.date, ...(weight !== undefined ? { weight } : {}), measures });
  }

  for (const d of list(raw.days)) {
    if (!isObj(d) || !isISODate(d.date)) continue;
    const swaps = stringMap(d.swaps);
    const exerciseNotes = stringMap(d.exerciseNotes, 500);
    b.days.push({
      date: d.date,
      templateId: text(d.templateId, 80) ?? null,
      ...(swaps ? { swaps } : {}),
      ...(exerciseNotes ? { exerciseNotes } : {}),
    });
  }

  if (isObj(raw.settings)) {
    const st = raw.settings;
    if (isObj(st.schedule)) {
      const schedule: WeekSchedule = {};
      for (const k of ['0', '1', '2', '3', '4', '5', '6']) schedule[k] = text(st.schedule[k], 80) ?? null;
      b.settings = { ...b.settings, schedule };
    }
    const bar = toNum(st.barWeight);
    if (bar !== undefined && bar >= 0 && bar <= 50) b.settings = { ...b.settings, barWeight: bar };
    const plates = list(st.plates).map(toNum).filter((p): p is number => p !== undefined && p > 0 && p <= 50);
    if (plates.length) b.settings = { ...b.settings, plates };
  }

  const templates = list(raw.templates).flatMap((t, ti): WorkoutTemplate[] => {
    if (!isObj(t)) return [];
    const id = text(t.id, 80);
    const name = text(t.name);
    if (!id || !name) return [];
    const exercises = list(t.exercises).flatMap((e, ei): TemplateExercise[] => {
      const exName = isObj(e) ? text(e.name) : undefined;
      if (!isObj(e) || !exName) return [];
      const repMin = clampInt(e.repMin, 1, 100, 8);
      const search = text(e.search);
      const note = text(e.note, 500);
      return [
        {
          id: text(e.id, 80) ?? `${id}-${ei + 1}`,
          name: exName,
          sets: clampInt(e.sets, 1, 20, 3),
          repMin,
          repMax: Math.max(repMin, clampInt(e.repMax, 1, 100, repMin)),
          restSec: clampInt(e.restSec, 0, 900, 90),
          ...(search ? { search } : {}),
          ...(note ? { note } : {}),
        },
      ];
    });
    return [{ id, name, order: clampInt(t.order, 0, 1000, ti), exercises }];
  });
  if (templates.length) b.templates = templates;

  b.dates = [...dates];
  return b;
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = toNum(v);
  return n === undefined ? fallback : Math.min(max, Math.max(min, Math.round(n)));
}

function stringMap(v: unknown, max = 120): Record<string, string> | undefined {
  if (!isObj(v)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v)) {
    const t = text(val, max);
    if (t) out[k.slice(0, 120)] = t;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Liest einen Export der alten Web-Version oder dieser App.
 * Wirft ImportError mit einer verständlichen Meldung.
 */
export function parseImport(input: string, now = Date.now()): ImportBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(input);
  } catch {
    throw new ImportError('Der Text ist kein gültiges JSON. Bitte den kompletten Export einfügen.');
  }
  if (!isObj(raw)) throw new ImportError('Unbekanntes Format.');

  let bundle: ImportBundle;
  if (raw.format === 2) bundle = parseV2(raw, now);
  else if (isObj(raw.days)) bundle = parseV1(raw, now);
  else throw new ImportError('Das ist kein Export aus „Mein Trainingslog“.');

  bundle.dates.sort();
  const empty = !bundle.sets.length && !bundle.meals.length && !bundle.body.length && !bundle.templates;
  if (empty && !bundle.settings) throw new ImportError('Der Export enthält keine Daten.');
  return bundle;
}
