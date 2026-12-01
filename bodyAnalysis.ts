/**
 * Körperanalyse: Defizite aus Trainingsdaten, Haltung aus einem Foto (auf dem Gerät)
 * und optional eine KI-Einschätzung der Fotos. Daraus ein Planvorschlag zum Bestätigen.
 */
import { addDays, daysBetween } from './dates';
import { MUSCLE_LABELS, muscleFor } from './feedback';
import { newExercise } from './plan';
import { muscleLookup, setsPerMuscle, trainingDates, WEEKLY_RANGE } from './stats';
import { MUSCLES, type ISODate, type Muscle, type WorkoutSet, type WorkoutTemplate } from './types';

export type DeficitSource = 'training' | 'ki' | 'haltung';

export interface Deficit {
  muscle: Muscle;
  sources: DeficitSource[];
  /** Kurze Begründung je Quelle, in Reihenfolge der Quellen. */
  reasons: string[];
}

/** Abstand zwischen zwei Körperchecks. */
export const CHECK_INTERVAL_DAYS = 28;

/** Muskeln, die in den letzten 4 Wochen unter dem Wochenrichtwert lagen. Braucht mindestens 4 Trainingstage. */
export function trainingDeficits(sets: WorkoutSet[], templates: WorkoutTemplate[], today: ISODate): Deficit[] {
  const from = addDays(today, -27);
  const recent = sets.filter((s) => s.done && s.date >= from && s.date <= today);
  if (trainingDates(recent).size < 4) return [];
  const counts = setsPerMuscle(recent, from, today, muscleLookup(templates));
  return MUSCLES.filter((m) => m !== 'abs' && counts[m] / 4 < WEEKLY_RANGE.low)
    .sort((a, b) => counts[a] - counts[b])
    .map((m) => ({
      muscle: m,
      sources: ['training'],
      reasons: [`Ø ${(counts[m] / 4).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Sätze pro Woche (Richtwert ab ${WEEKLY_RANGE.low})`],
    }));
}

/** Haltungshinweis aus Schulter- und Beckenschiefstand (Grad). Ab 3° als Hinweis, nicht als Diagnose. */
export function postureNote(shoulderTilt: number, hipTilt: number): string | null {
  if (shoulderTilt > 3 && hipTilt > 3) return 'Schultern und Becken stehen im Foto schief.';
  if (shoulderTilt > 3) return 'Eine Schulter steht im Foto tiefer.';
  if (hipTilt > 3) return 'Das Becken steht im Foto schief.';
  return null;
}

/** Defizite aus mehreren Quellen zusammenführen; Muskeln mit mehreren Quellen zuerst. */
export function mergeDeficits(...lists: Deficit[][]): Deficit[] {
  const by = new Map<Muscle, Deficit>();
  for (const list of lists)
    for (const d of list) {
      const cur = by.get(d.muscle);
      if (!cur) by.set(d.muscle, { muscle: d.muscle, sources: [...d.sources], reasons: [...d.reasons] });
      else
        d.sources.forEach((s, i) => {
          if (!cur.sources.includes(s)) {
            cur.sources.push(s);
            cur.reasons.push(d.reasons[i] ?? '');
          }
        });
    }
  return [...by.values()].sort((a, b) => b.sources.length - a.sources.length);
}

/** Übung, die eine Lücke gezielt schließt, wenn der Plan diesen Muskel noch gar nicht trainiert. */
export const FOCUS_EXERCISE: Record<Muscle, { name: string; search: string }> = {
  chest: { name: 'Schrägbankdrücken Kurzhantel', search: 'incline dumbbell press' },
  back: { name: 'Latzug breit', search: 'wide-grip lat pulldown' },
  shoulders: { name: 'Seitheben Kurzhantel', search: 'side lateral raise' },
  biceps: { name: 'Bizeps-Curls Kurzhantel', search: 'dumbbell bicep curl' },
  triceps: { name: 'Trizeps über Kopf', search: 'overhead triceps extension' },
  quads: { name: 'Kniebeuge', search: 'barbell squat' },
  hamstrings: { name: 'Rumänisches Kreuzheben', search: 'romanian deadlift' },
  glutes: { name: 'Hip Thrust', search: 'barbell hip thrust' },
  calves: { name: 'Wadenheben stehend', search: 'standing calf raises' },
  abs: { name: 'Cable Crunch', search: 'cable crunch' },
};

const UPPER: Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps'];

export interface PlanChange {
  templateId: string;
  templateName: string;
  muscle: Muscle;
  kind: 'satz' | 'neu';
  exercise: string;
  /** Bei 'satz': Sätze vorher und nachher. */
  from?: number;
  to?: number;
}

const MAX_SETS = 6;

/**
 * Vorschlag: pro Defizit-Muskel +1 Satz bei der ersten passenden Übung jeder Einheit (höchstens 6 Sätze).
 * Trainiert keine Einheit den Muskel, kommt die Fokus-Übung in die passendste Einheit (Ober- oder Unterkörper).
 */
export function planChanges(deficits: Deficit[], templates: WorkoutTemplate[]): PlanChange[] {
  const out: PlanChange[] = [];
  for (const d of deficits) {
    let hit = false;
    for (const t of templates) {
      const ex = t.exercises.find((e) => muscleFor(e) === d.muscle);
      if (!ex) continue;
      hit = true;
      if (ex.sets >= MAX_SETS) continue;
      out.push({ templateId: t.id, templateName: t.name, muscle: d.muscle, kind: 'satz', exercise: ex.name, from: ex.sets, to: ex.sets + 1 });
    }
    if (hit || !templates.length) continue;
    const upper = UPPER.includes(d.muscle);
    const score = (t: WorkoutTemplate) => t.exercises.filter((e) => { const m = muscleFor(e); return m !== null && UPPER.includes(m) === upper; }).length;
    const best = [...templates].sort((a, b) => score(b) - score(a) || a.exercises.length - b.exercises.length)[0]!;
    out.push({ templateId: best.id, templateName: best.name, muscle: d.muscle, kind: 'neu', exercise: FOCUS_EXERCISE[d.muscle].name });
  }
  return out;
}

/** Vorschlag auf die Einheiten anwenden (ohne Speichern). */
export function applyPlanChanges(templates: WorkoutTemplate[], changes: PlanChange[]): WorkoutTemplate[] {
  return templates.map((t) => {
    const mine = changes.filter((c) => c.templateId === t.id);
    if (!mine.length) return t;
    let exercises = t.exercises.map((e) => {
      const c = mine.find((x) => x.kind === 'satz' && x.exercise === e.name);
      return c ? { ...e, sets: Math.min(MAX_SETS, e.sets + 1) } : e;
    });
    for (const c of mine.filter((x) => x.kind === 'neu')) {
      const f = FOCUS_EXERCISE[c.muscle];
      exercises = [...exercises, { ...newExercise(f.name, f.search), muscle: c.muscle }];
    }
    return { ...t, exercises };
  });
}

/** Tage bis zum nächsten Vergleich (negativ = überfällig); null ohne bisherigen Check. */
export function daysToNextCheck(lastCheck: ISODate | undefined, today: ISODate): number | null {
  if (!lastCheck) return null;
  return CHECK_INTERVAL_DAYS - daysBetween(lastCheck, today);
}

/* ---------- KI-Antwort prüfen ---------- */

/** Antwort der KI lesen: nur bekannte Muskeln, kurze Begründungen, höchstens 5 Einträge. */
export function parseBodyAi(text: string): { deficits: Deficit[]; note?: string } {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    return { deficits: [] };
  }
  const obj = (o ?? {}) as { deficits?: unknown; note?: unknown };
  const list = Array.isArray(obj.deficits) ? obj.deficits : [];
  const seen = new Set<Muscle>();
  const deficits: Deficit[] = [];
  for (const raw of list) {
    const r = (raw ?? {}) as { muscle?: unknown; reason?: unknown };
    const m = typeof r.muscle === 'string' ? (r.muscle.trim().toLowerCase() as Muscle) : null;
    if (!m || !MUSCLES.includes(m) || seen.has(m)) continue;
    seen.add(m);
    const reason = typeof r.reason === 'string' && r.reason.trim() ? r.reason.trim().slice(0, 160) : `${MUSCLE_LABELS[m]} wirkt im Foto weniger ausgeprägt.`;
    deficits.push({ muscle: m, sources: ['ki'], reasons: [reason] });
    if (deficits.length >= 5) break;
  }
  return { deficits, ...(typeof obj.note === 'string' && obj.note.trim() ? { note: obj.note.trim().slice(0, 300) } : {}) };
}

export const BODY_PROMPT = `Du bist erfahrener Krafttrainer. Auf den Fotos ist eine erwachsene Person, die Muskeln aufbauen will.
Schätze nur anhand der Fotos, welche Muskelgruppen im Verhältnis zum restlichen Körper am wenigsten entwickelt wirken.
Erlaubte Muskelgruppen (genau diese Schlüssel): ${MUSCLES.join(', ')}.
Gib höchstens 4 Einträge, die deutlichsten zuerst, jeweils mit kurzer, sachlicher Begründung auf Deutsch (z. B. "Schultern seitlich schmal im Verhältnis zur Taille").
Keine Bewertung von Aussehen oder Gewicht, keine medizinischen Aussagen. Sind die Fotos ungeeignet (Körper nicht zu sehen, zu dunkel), gib eine leere Liste und sage es in "note".
In "note" ein Satz zur Unsicherheit (Licht, Winkel, Pose).`;

export const BODY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    deficits: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { muscle: { type: 'STRING' }, reason: { type: 'STRING' } }, required: ['muscle', 'reason'] },
    },
    note: { type: 'STRING' },
  },
  required: ['deficits'],
};
