import { carbsForTarget } from './calc';
import { addDays, fromISO } from './dates';
import { formulaTdee, targetKcal } from './energy';
import type { Goal, ISODate, Meal, Settings, TemplateId, WeekSchedule, WorkoutSet } from './types';

/** App-Version (bei jeder Phase erhöhen). */
export const APP_VERSION = '0.33.0';

export interface SetupInput {
  goal: Goal;
  rate: number;
  sex: 'm' | 'f';
  birthYear: number;
  heightCm: number;
  weight: number;
  activity: number;
}

/**
 * Startziele: Kalorien aus Formel + Ziel, Protein 1,8 g/kg (Aufbau/Halten) bzw. 2,2 g/kg (Definition),
 * Fett 0,9 g/kg, Rest Kohlenhydrate. Auf 5 g bzw. 10 kcal gerundet.
 */
export function suggestTargets(i: SetupInput, today: ISODate): Pick<Settings, 'kcal' | 'protein' | 'fat' | 'carbs'> {
  const tdee = formulaTdee(i, i.weight, today);
  const kcal = targetKcal(tdee, i.goal, i.rate);
  const r5 = (n: number) => Math.round(n / 5) * 5;
  const protein = r5(i.weight * (i.goal === 'cut' ? 2.2 : 1.8));
  const fat = r5(i.weight * 0.9);
  return { kcal, protein, fat, carbs: carbsForTarget(kcal, protein, fat) };
}

/** Einheiten der Reihe nach auf die gewählten Wochentage verteilen (Mo zuerst). */
export function scheduleFor(weekdays: number[], templates: TemplateId[]): WeekSchedule {
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => weekdays.includes(d));
  const out: WeekSchedule = { '0': null, '1': null, '2': null, '3': null, '4': null, '5': null, '6': null };
  order.forEach((d, i) => {
    out[String(d)] = templates.length ? (templates[i % templates.length] ?? null) : null;
  });
  return out;
}

/** Nächster Montag ab morgen (oder heute, wenn heute Montag ist). */
export function nextMonday(today: ISODate): ISODate {
  const dow = fromISO(today).getDay();
  return addDays(today, dow === 1 ? 0 : (8 - dow) % 7);
}

/** Wochentage mit wenig Abstand-Problemen für 2–6 Trainings (Mo = 1 … So = 0). */
export const DEFAULT_DAYS: Record<number, number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};

const csvCell = (v: string | number | undefined) => {
  if (v === undefined) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV für Excel/Numbers (Semikolon, Dezimalkomma, BOM für Umlaute). */
export function toCsv(header: string[], rows: (string | number | undefined)[][]): string {
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

export const setsCsv = (sets: WorkoutSet[]) =>
  toCsv(
    ['Datum', 'Übung', 'Gewicht kg', 'Wiederholungen', 'RIR', 'Notiz'],
    [...sets].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt).map((s) => [s.date, s.exercise, s.weight, s.reps, s.rir, s.note]),
  );

export const mealsCsv = (meals: Meal[]) =>
  toCsv(
    ['Datum', 'Name', 'Gramm', 'kcal', 'Protein g', 'Kohlenhydrate g', 'Fett g'],
    [...meals].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt).map((m) => [m.date, m.name, m.grams, m.kcal, m.protein, m.carbs, m.fat]),
  );

/** Sicherung fällig? Wenn Daten da sind und der letzte Export ≥ 14 Tage her ist (oder nie). */
export function backupDue(lastExport: ISODate | '', today: ISODate, hasData: boolean): boolean {
  if (!hasData) return false;
  if (!lastExport) return true;
  return fromISO(today).getTime() - fromISO(lastExport).getTime() >= 14 * 86_400_000;
}

/**
 * Datei speichern. Auf dem iPhone (Home-Bildschirm-App) zuverlässiger über das Teilen-Menü
 * („In Dateien sichern“), sonst klassischer Download.
 */
export async function saveFile(name: string, content: string, type: string, preferShare = true): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([content], { type });
  try {
    const file = new File([blob], name, { type });
    if (preferShare && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    // sonst: auf Download ausweichen
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name, rel: 'noopener' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
