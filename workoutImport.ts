/**
 * Import von Trainingsverläufen aus Hevy und Strong (CSV-Export der Apps).
 * Eigene Umsetzung nach den Spaltenköpfen der Exportdateien:
 *   Hevy:   title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
 *   Strong: Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
 */
import { exerciseKind } from './exerciseKind';
import type { ISODate, WorkoutSet } from './types';

export type ImportSource = 'hevy' | 'strong';

export interface WorkoutImport {
  source: ImportSource;
  sets: WorkoutSet[];
  /** Aufwärmsätze, Pausenzeilen, kaputte Zeilen. */
  skipped: number;
  /** Übungsnamen, die auf unsere Namen umgestellt wurden: Original → unser Name. */
  renamed: Record<string, string>;
}

export class WorkoutImportError extends Error {}

/** CSV lesen (Anführungszeichen, Zeilenumbrüche in Feldern, Komma oder Semikolon). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

/** Monatsnamen, wie Hevy sie je nach App-Sprache schreibt (klein, ohne Akzente, gekürzt). */
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  jän: 1, mär: 3, mrz: 3, mai: 5, okt: 10, dez: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Datum lesen: "2026-11-24 18:05:00", "2026-11-24T18:05", "24 Nov 2026, 18:05", "24. Nov. 2026, 18:05". */
export function parseWhen(s: string): { date: ISODate; time: number } | null {
  const v = s.trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
  let y: number, mo: number, d: number, h = 0, mi = 0;
  if (m) {
    [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
    if (m[4]) [h, mi] = [+m[4], +m[5]!];
  } else {
    m = v.match(/^(\d{1,2})\.?\s+([A-Za-zÄÖÜäöü]{3,})\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/);
    if (!m) return null;
    const month = MONTHS[m[2]!.toLowerCase().slice(0, 3)];
    if (!month) return null;
    [y, mo, d] = [+m[3]!, month, +m[1]!];
    if (m[4]) [h, mi] = [+m[4], +m[5]!];
  }
  const at = new Date(y, mo - 1, d, h, mi);
  if (at.getFullYear() !== y || at.getMonth() !== mo - 1 || at.getDate() !== d) return null;
  return { date: `${y}-${pad(mo)}-${pad(d)}`, time: at.getTime() };
}

/** Zahl lesen, auch mit Dezimalkomma. */
const num = (s: string | undefined) => {
  const n = Number(String(s ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Englische Übungsnamen aus Hevy/Strong auf die Namen dieser App abbilden, damit Verlauf und
 * Rekorde mit deinen Übungen zusammenlaufen. Unbekannte Namen bleiben unverändert.
 */
const NAME_RULES: [RegExp, string][] = [
  [/^incline bench press \(dumbbell\)/i, 'Schrägbank Kurzhantel'],
  [/^incline bench press/i, 'Schrägbankdrücken Langhantel'],
  [/^bench press \(barbell\)/i, 'Bankdrücken'],
  [/^bench press \(dumbbell\)/i, 'Bankdrücken Kurzhantel'],
  [/^(lat pulldown|pulldown)/i, 'Latzug'],
  [/^(pull ?up|chin ?up)/i, 'Klimmzüge'],
  [/^seated (cable )?row/i, 'Kabelrudern sitzend'],
  [/^lateral raise \(cable\)/i, 'Seitheben am Kabel'],
  [/^lateral raise/i, 'Seitheben Kurzhantel'],
  [/^(overhead|shoulder) press \(dumbbell\)/i, 'Schulterdrücken Kurzhantel'],
  [/^(overhead|shoulder) press/i, 'Schulterdrücken Langhantel'],
  [/^(bicep|biceps) curl/i, 'Bizeps-Curls'],
  [/^hammer curl/i, 'Hammer-Curls'],
  [/^triceps? (pushdown|rope pushdown)/i, 'Trizeps am Kabel'],
  [/^(overhead )?triceps? extension/i, 'Trizeps über Kopf'],
  [/^squat \(barbell\)/i, 'Kniebeuge'],
  [/^romanian deadlift/i, 'Rumänisches Kreuzheben'],
  [/^deadlift/i, 'Kreuzheben'],
  [/^leg press/i, 'Beinpresse'],
  [/^lying leg curl/i, 'Beinbeuger liegend'],
  [/^seated leg curl/i, 'Beinbeuger sitzend'],
  [/^leg extension/i, 'Beinstrecker'],
  [/^standing calf raise/i, 'Wadenheben stehend'],
  [/^seated calf raise/i, 'Wadenheben sitzend'],
  [/^face pull/i, 'Face Pulls'],
  [/^hip thrust/i, 'Hip Thrust'],
  [/^bent over row \(barbell\)/i, 'Rudern Langhantel'],
  [/^(cable )?crunch \(cable\)|^cable crunch/i, 'Cable Crunch'],
];

export function mapExerciseName(name: string): string {
  const n = name.trim();
  for (const [re, ours] of NAME_RULES) if (re.test(n)) return ours;
  return n;
}

const header = (rows: string[][]) => (rows[0] ?? []).map((h) => h.trim().toLowerCase());

export function detectSource(rows: string[][]): ImportSource | null {
  const h = header(rows);
  if (h.includes('exercise_title') && h.includes('start_time')) return 'hevy';
  if (h.includes('exercise name') && h.includes('set order')) return 'strong';
  return null;
}

/**
 * CSV von Hevy oder Strong in Trainingssätze umwandeln.
 * `strongUnit`: Strong schreibt das Gewicht in der Einheit der App ohne Angabe; bei 'lb' wird umgerechnet.
 */
export function importWorkoutCsv(text: string, strongUnit: 'kg' | 'lb' = 'kg'): WorkoutImport {
  const rows = parseCsv(text);
  const source = detectSource(rows);
  if (!source) throw new WorkoutImportError('Das ist kein Hevy- oder Strong-Export. In Hevy: Profil → Einstellungen → Daten exportieren. In Strong: Einstellungen → Daten exportieren.');
  const h = header(rows);
  const col = (name: string) => h.indexOf(name);
  const c =
    source === 'hevy'
      ? { when: col('start_time'), ex: col('exercise_title'), type: col('set_type'), w: col('weight_kg'), reps: col('reps'), note: col('exercise_notes'), rpe: col('rpe'), sec: col('duration_seconds'), km: col('distance_km') }
      : { when: col('date'), ex: col('exercise name'), type: col('set order'), w: col('weight'), reps: col('reps'), note: col('notes'), rpe: col('rpe'), sec: col('seconds'), km: -1 };
  const factor = source === 'strong' && strongUnit === 'lb' ? 0.45359237 : 1;
  const sets: WorkoutSet[] = [];
  const renamed: Record<string, string> = {};
  let skipped = 0;
  const perDay = new Map<string, number>();
  for (const r of rows.slice(1)) {
    const when = parseWhen(r[c.when] ?? '');
    const rawName = (r[c.ex] ?? '').trim();
    const type = (r[c.type] ?? '').trim().toLowerCase();
    const reps = Math.round(num(r[c.reps]));
    const weight = Math.round(num(r[c.w]) * factor * 100) / 100;
    const warmup = source === 'hevy' ? type === 'warmup' : type === 'w';
    const notASet = source === 'strong' && /rest timer|note/i.test(r[c.type] ?? '');
    const seconds = Math.round(num(c.sec >= 0 ? r[c.sec] : ''));
    const km = c.km >= 0 ? Math.round(num(r[c.km]) * 100) / 100 : 0;
    const name = mapExerciseName(rawName);
    const kind = exerciseKind({ name });
    // Zeitübung (Plank): Sekunden ins Wdh.-Feld wie in der App; Cardio: Dauer und Strecke.
    const timed = reps <= 0 && kind === 'zeit' && seconds > 0 && seconds <= 3600;
    const cardioSet = reps <= 0 && !timed && (seconds > 0 || km > 0) && seconds <= 86400 && km <= 1000;
    if (!when || !rawName || warmup || notASet || (!timed && !cardioSet && (reps <= 0 || reps > 1000)) || weight < 0 || weight > 2000) {
      skipped++;
      continue;
    }
    if (name !== rawName) renamed[rawName] = name;
    const order = perDay.get(when.date) ?? 0;
    perDay.set(when.date, order + 1);
    const rpe = num(r[c.rpe]);
    const note = c.note >= 0 ? (r[c.note] ?? '').replace(/\\n/g, '\n').trim() : '';
    sets.push({
      date: when.date,
      exercise: name,
      weight: cardioSet ? 0 : weight,
      reps: timed ? seconds : cardioSet ? 0 : reps,
      ...(cardioSet && seconds > 0 ? { seconds } : {}),
      ...(cardioSet && km > 0 ? { km } : {}),
      done: true,
      createdAt: when.time + order * 1000,
      ...(rpe >= 5 && rpe <= 10 ? { rir: Math.max(0, Math.round(10 - rpe)) } : {}),
      ...(note ? { note: note.slice(0, 500) } : {}),
    });
  }
  return { source, sets, skipped, renamed };
}

/** Sätze, die schon da sind (gleicher Tag, Übung, Gewicht, Wdh.), nicht doppelt anlegen. */
export function withoutDuplicates(incoming: WorkoutSet[], existing: WorkoutSet[]): WorkoutSet[] {
  const key = (s: WorkoutSet) => `${s.date}|${s.exercise}|${s.weight}|${s.reps}`;
  const have = new Map<string, number>();
  for (const s of existing) have.set(key(s), (have.get(key(s)) ?? 0) + 1);
  return incoming.filter((s) => {
    const k = key(s);
    const n = have.get(k) ?? 0;
    if (n > 0) {
      have.set(k, n - 1);
      return false;
    }
    return true;
  });
}
