import { addDays, isISODate } from './dates';
import type { ISODate, WorkoutSet } from './types';

/**
 * Brücke zu Apple Health über die Kurzbefehle-App.
 * Eine Web-App darf Health nicht direkt lesen oder schreiben; ein Kurzbefehl kopiert die Schritte
 * in die Zwischenablage (rein) bzw. wird mit der Trainingsdauer gestartet (raus).
 */

/** Zahl aus Text wie „8123“, „8.123“, „8,123“, „8 123“ oder „8123,4“. */
export function parseStepNumber(raw: string): number | null {
  const t = raw.replace(/[\s  ']/g, '');
  if (!t) return null;
  let n: number;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) n = Number(t.replace(/[.,]/g, ''));
  else if (/^\d+([.,]\d+)?$/.test(t)) n = Number(t.replace(',', '.'));
  else return null;
  if (!Number.isFinite(n) || n < 0 || n > 200000) return null;
  return Math.round(n);
}

/**
 * Text aus der Zwischenablage auswerten.
 * - nur eine Zahl → Schritte von heute
 * - Zeilen „JJJJ-MM-TT 8123“ oder „TT.MM.JJJJ: 8123“ → mehrere Tage
 */
export function parseStepsText(text: string, today: ISODate): { date: ISODate; steps: number }[] {
  const single = parseStepNumber(text.trim());
  if (single !== null) return [{ date: today, steps: single }];
  const out = new Map<ISODate, number>();
  for (const line of text.split(/[\n;]+/)) {
    const iso = line.match(/(\d{4})-(\d{2})-(\d{2})/);
    const de = line.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    let date: string | null = null;
    let rest = line;
    if (iso) {
      date = iso[0];
      rest = line.replace(iso[0], ' ');
    } else if (de) {
      date = `${de[3]}-${de[2]!.padStart(2, '0')}-${de[1]!.padStart(2, '0')}`;
      rest = line.replace(de[0], ' ');
    } else if (/heute/i.test(line)) {
      date = today;
      rest = line.replace(/heute/i, ' ');
    } else if (/gestern/i.test(line)) {
      date = addDays(today, -1);
      rest = line.replace(/gestern/i, ' ');
    }
    if (!date || !isISODate(date) || date > today) continue;
    const num = rest.match(/\d[\d.,\s  ']*/g)?.map((x) => parseStepNumber(x.trim())).find((x) => x !== null);
    if (num !== undefined && num !== null) out.set(date, num);
  }
  if (!out.size) {
    // z. B. „8.123 Schritte“: genau eine Zahl ohne Datum → heute
    const nums = (text.match(/\d[\d.,\u00a0\u202f ]*\d|\d/g) ?? []).map((x) => parseStepNumber(x.trim())).filter((x): x is number => x !== null);
    if (nums.length === 1) return [{ date: today, steps: nums[0]! }];
  }
  return [...out.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, steps]) => ({ date, steps }));
}

/** Trainingsdauer in Minuten: erster bis letzter Satz plus Puffer für Aufwärmen und letzte Pause. */
export function workoutMinutes(sets: WorkoutSet[], date: ISODate): number | null {
  const ts = sets.filter((s) => s.done && s.date === date).map((s) => s.createdAt);
  if (!ts.length) return null;
  const span = (Math.max(...ts) - Math.min(...ts)) / 60000;
  return Math.max(10, Math.min(240, Math.round(span + 10)));
}

/** Startet einen Kurzbefehl mit Text als Eingabe (iOS fragt beim ersten Mal nach). */
export const shortcutUrl = (name: string, input: string) =>
  `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(input)}`;

export const STEPS_SHORTCUT = 'Trainingslog Schritte';
export const WORKOUT_SHORTCUT = 'Trainingslog Workout';
