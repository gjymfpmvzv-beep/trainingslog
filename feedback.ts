import { weekNumber } from './calc';
import type { ISODate, Muscle, MuscleFeedback, TemplateExercise } from './types';

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Brust',
  back: 'Rücken',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  quads: 'Beinstrecker (Quads)',
  hamstrings: 'Beinbeuger',
  glutes: 'Gesäß',
  calves: 'Waden',
  abs: 'Bauch',
};

/** Reihenfolge zählt: spezifische Muster zuerst (z. B. „Beinbeuger“ vor „Curl“, „Rudern“ vor „Brust“). */
const RULES: [Muscle, RegExp][] = [
  ['calves', /wade|calf|calves/],
  ['abs', /crunch|bauch|beinheben|leg raise|plank|ab wheel|sit-?up/],
  ['hamstrings', /beinbeuger|leg curl|rumän|romanian|stiff|nordic/],
  ['glutes', /kreuzheben|deadlift|hip thrust|glute|gesäß|hüftstoß/],
  ['triceps', /trizeps|tricep|dips|pushdown|french|skull/],
  ['biceps', /bizeps|bicep|curl|hammer/],
  ['quads', /kniebeuge|squat|beinpresse|leg press|beinstrecker|leg extension|ausfall|lunge|hack|step-?up/],
  ['shoulders', /schulter|shoulder|seitheben|lateral|face ?pull|military|overhead press|reverse fly|arnold/],
  ['back', /rudern|row|klimmz|pull-?up|chin|latzug|pulldown|pullover|shrug/],
  ['chest', /bank|bench|brust|chest|fly|butterfly|liegestütz|push-?up|press/],
];

/** Muskelgruppe einer Übung: ausdrücklich gesetzt, sonst aus Name und Suchbegriff erraten. */
export function muscleFor(ex: Pick<TemplateExercise, 'name' | 'search' | 'muscle'>): Muscle | null {
  if (ex.muscle) return ex.muscle;
  const text = `${ex.name} ${ex.search ?? ''}`.toLowerCase();
  for (const [muscle, re] of RULES) if (re.test(text)) return muscle;
  return null;
}

/**
 * Satz-Änderung für die nächste Einheit dieser Muskelgruppe, nach RP-Logik:
 * nicht erholt oder zu hart → weniger; erholt und leicht (oder kaum Pump) → mehr.
 */
export function setDelta(f: Pick<MuscleFeedback, 'pump' | 'soreness' | 'workload'>): -1 | 0 | 1 {
  if (f.soreness === 2 || f.workload === 2) return -1;
  if (f.soreness === 0 && f.workload === 0) return 1;
  if (f.soreness === 0 && f.pump === 0 && f.workload <= 1) return 1;
  return 0;
}

export const MAX_EXTRA = 3;
export const MAX_FEWER = -2;

/** Aufbauphasen, in denen Feedback die Sätze verändert: Woche 3–5 und 7–11. */
export function mesoOf(week: number): 1 | 2 | null {
  if (week >= 3 && week <= 5) return 1;
  if (week >= 7 && week <= 11) return 2;
  return null;
}

/**
 * Zusätzliche (oder weniger) Sätze pro Muskelgruppe an einem Tag.
 * Zählt nur Feedback aus derselben Aufbauphase vor diesem Tag; nach dem Deload startet es neu.
 */
export function setAdjustments(
  feedback: MuscleFeedback[],
  date: ISODate,
  blockStart: ISODate,
): Partial<Record<Muscle, number>> {
  const meso = mesoOf(weekNumber(date, blockStart));
  if (!meso) return {};
  const out: Partial<Record<Muscle, number>> = {};
  for (const f of feedback) {
    if (f.date >= date || mesoOf(weekNumber(f.date, blockStart)) !== meso) continue;
    out[f.muscle] = (out[f.muscle] ?? 0) + setDelta(f);
  }
  for (const k of Object.keys(out) as Muscle[]) out[k] = Math.max(MAX_FEWER, Math.min(MAX_EXTRA, out[k] ?? 0));
  return out;
}

export const MAX_SETS_PER_EXERCISE = 6;

/**
 * Verteilt die Änderung einer Muskelgruppe auf ihre Übungen des Tages:
 * mehr Sätze ab der ersten Übung, weniger ab der letzten. Mindestens 1 Satz pro Übung.
 * Ergebnis: Übungs-Id → Sätze für heute.
 */
export function distributeSets(
  exercises: Pick<TemplateExercise, 'id' | 'name' | 'search' | 'muscle'>[],
  baseSets: (id: string) => number,
  adjust: Partial<Record<Muscle, number>>,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const ex of exercises) result[ex.id] = baseSets(ex.id);
  const groups = new Map<Muscle, string[]>();
  for (const ex of exercises) {
    const m = muscleFor(ex);
    if (m) groups.set(m, [...(groups.get(m) ?? []), ex.id]);
  }
  for (const [muscle, ids] of groups) {
    let d = adjust[muscle] ?? 0;
    const order = d > 0 ? ids : [...ids].reverse();
    let guard = 0;
    while (d !== 0 && guard++ < 50) {
      let changed = false;
      for (const id of order) {
        if (d === 0) break;
        const cur = result[id] ?? 0;
        if (d > 0 && cur < MAX_SETS_PER_EXERCISE) {
          result[id] = cur + 1;
          d--;
          changed = true;
        } else if (d < 0 && cur > 1) {
          result[id] = cur - 1;
          d++;
          changed = true;
        }
      }
      if (!changed) break;
    }
  }
  return result;
}

/** Ist das die letzte Übung dieser Muskelgruppe in der Liste? Dort erscheint die Feedback-Abfrage. */
export function isLastOfMuscle(
  exercises: Pick<TemplateExercise, 'id' | 'name' | 'search' | 'muscle'>[],
  index: number,
): boolean {
  const ex = exercises[index];
  if (!ex) return false;
  const m = muscleFor(ex);
  if (!m) return false;
  return !exercises.slice(index + 1).some((o) => muscleFor(o) === m);
}

export const FEEDBACK_QUESTIONS = [
  { key: 'pump', label: 'Pump', options: ['Wenig', 'Mittel', 'Stark'] },
  { key: 'soreness', label: 'Muskelkater seit letztem Mal', options: ['Keiner', 'Rechtzeitig weg', 'Noch da'] },
  { key: 'workload', label: 'Belastung', options: ['Leicht', 'Passend', 'Zu viel'] },
] as const;
