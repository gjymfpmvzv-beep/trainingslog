import { muscleFor } from './feedback';
import type { Muscle } from './types';

/** Feine Muskelregionen für Figur, Übungsseite und Statistik. */
export const REGIONS = [
  'chest',
  'frontDelt',
  'sideDelt',
  'rearDelt',
  'lats',
  'upperBack',
  'lowerBack',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_LABELS: Record<Region, string> = {
  chest: 'Brust',
  frontDelt: 'Schulter vorne',
  sideDelt: 'Schulter seitlich',
  rearDelt: 'Schulter hinten',
  lats: 'Latissimus',
  upperBack: 'Oberer Rücken',
  lowerBack: 'Unterer Rücken',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  forearms: 'Unterarme',
  abs: 'Bauch',
  glutes: 'Po',
  quads: 'Oberschenkel vorne',
  hamstrings: 'Beinbeuger',
  adductors: 'Adduktoren',
  calves: 'Waden',
};

/** Grobe Gruppe (für das Muskel-Feedback), falls es eine gibt. */
export const COARSE: Record<Region, Muscle | null> = {
  chest: 'chest',
  frontDelt: 'shoulders',
  sideDelt: 'shoulders',
  rearDelt: 'shoulders',
  lats: 'back',
  upperBack: 'back',
  lowerBack: 'back',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: null,
  abs: 'abs',
  glutes: 'glutes',
  quads: 'quads',
  hamstrings: 'hamstrings',
  adductors: null,
  calves: 'calves',
};

export interface Targets {
  primary: Region[];
  secondary: Region[];
}

const T = (primary: Region[], secondary: Region[] = []): Targets => ({ primary, secondary });

/** Fest gepflegte Zuordnung für die Übungen des Standardplans. */
const KNOWN: Record<string, Targets> = {
  Bankdrücken: T(['chest'], ['frontDelt', 'triceps']),
  'Klimmzüge oder Latzug': T(['lats'], ['biceps', 'upperBack', 'rearDelt', 'forearms']),
  'Schrägbank Kurzhantel': T(['chest', 'frontDelt'], ['triceps']),
  'Kabelrudern sitzend': T(['upperBack', 'lats'], ['biceps', 'rearDelt']),
  'Seitheben Kurzhantel': T(['sideDelt'], ['upperBack']),
  'Bizeps-Curls': T(['biceps'], ['forearms']),
  'Trizeps am Kabel': T(['triceps']),
  Kniebeuge: T(['quads', 'glutes'], ['adductors', 'lowerBack']),
  'Rumänisches Kreuzheben': T(['hamstrings', 'glutes'], ['lowerBack', 'forearms']),
  Beinpresse: T(['quads', 'glutes'], ['adductors']),
  'Beinbeuger liegend': T(['hamstrings'], ['calves']),
  'Wadenheben stehend': T(['calves']),
  'Cable Crunch': T(['abs']),
  'Schulterdrücken Kurzhantel': T(['frontDelt'], ['sideDelt', 'triceps']),
  'Brustgestütztes Rudern': T(['upperBack', 'lats'], ['rearDelt', 'biceps']),
  'Schrägbankdrücken Maschine': T(['chest', 'frontDelt'], ['triceps']),
  'Latzug eng': T(['lats'], ['biceps', 'upperBack']),
  'Seitheben am Kabel': T(['sideDelt']),
  'Face Pulls': T(['rearDelt', 'upperBack'], ['sideDelt']),
  'Hammer-Curls': T(['biceps', 'forearms']),
  'Trizeps über Kopf': T(['triceps']),
  Kreuzheben: T(['glutes', 'hamstrings', 'lowerBack'], ['quads', 'upperBack', 'forearms']),
  'Bulgarische Split-Kniebeuge': T(['quads', 'glutes'], ['adductors', 'hamstrings']),
  Beinstrecker: T(['quads']),
  'Beinbeuger sitzend': T(['hamstrings']),
  'Wadenheben sitzend': T(['calves']),
  'Beinheben hängend': T(['abs'], ['forearms']),
};

/** Stichwort-Regeln (deutsch + englisch). Reihenfolge zählt: Spezielles zuerst. */
const RULES: [RegExp, Targets][] = [
  [/pull ?apart/, T(['rearDelt', 'upperBack'])],
  [/superman|rückenstrecker/, T(['lowerBack'], ['glutes'])],
  [/mountain ?climber/, T(['abs'], ['quads', 'frontDelt'])],
  [/face ?pull|reverse fly|rear delt|reverse.*butterfly|hintere schulter/, T(['rearDelt', 'upperBack'])],
  [/seitheben|lateral raise|side raise/, T(['sideDelt'])],
  [/frontheben|front raise/, T(['frontDelt'])],
  [/shrug|nackenheben/, T(['upperBack'])],
  [/wade|calf/, T(['calves'])],
  [/adduktor|adductor|adduction/, T(['adductors'])],
  [/hip thrust|glute|po-|gesäß|beckenheben|hüftheben|bridge|kickback.*(po|glute)|abduktor|abductor/, T(['glutes'], ['hamstrings'])],
  [/beinbeuger|leg curl|hamstring|nordic/, T(['hamstrings'])],
  [/beinstrecker|leg extension/, T(['quads'])],
  [/rumän|romanian|stiff.?leg/, T(['hamstrings', 'glutes'], ['lowerBack'])],
  [/kreuzheben|deadlift/, T(['glutes', 'hamstrings', 'lowerBack'], ['quads', 'upperBack'])],
  [/hyperextension|rückenstrecker|back extension|good morning/, T(['lowerBack'], ['glutes', 'hamstrings'])],
  [/kniebeuge|squat|beinpresse|leg press|ausfallschritt|lunge|split|step.?up|hackenschmidt|hack/, T(['quads', 'glutes'], ['adductors'])],
  [/crunch|bauch|beinheben|leg raise|plank|ab wheel|sit-?up|russian twist|dead bug|jack ?knife/, T(['abs'])],
  [/unterarm|wrist|forearm|farmer/, T(['forearms'])],
  [/hammer/, T(['biceps', 'forearms'])],
  [/trizeps|triceps|dips|pushdown|french|skull|kickback/, T(['triceps'])],
  [/bizeps|biceps|curl/, T(['biceps'], ['forearms'])],
  [/klimmzug|pull-?up|chin-?up|latzug|pulldown|pullover/, T(['lats'], ['biceps', 'upperBack'])],
  [/rudern|row/, T(['upperBack', 'lats'], ['biceps', 'rearDelt'])],
  [/schulterdrücken|overhead press|shoulder press|military|arnold|schulter/, T(['frontDelt'], ['sideDelt', 'triceps'])],
  [/schräg|incline/, T(['chest', 'frontDelt'], ['triceps'])],
  [/bank|bench|brust|chest|liegestütz|push-?up|fly|butterfly|flys|cable cross/, T(['chest'], ['frontDelt', 'triceps'])],
];

/** Muskelnamen aus free-exercise-db → Regionen. */
const LIB: Record<string, Region[]> = {
  abdominals: ['abs'],
  abductors: ['glutes'],
  adductors: ['adductors'],
  biceps: ['biceps'],
  calves: ['calves'],
  chest: ['chest'],
  forearms: ['forearms'],
  glutes: ['glutes'],
  hamstrings: ['hamstrings'],
  lats: ['lats'],
  'lower back': ['lowerBack'],
  'middle back': ['upperBack'],
  traps: ['upperBack'],
  neck: ['upperBack'],
  quadriceps: ['quads'],
  shoulders: ['frontDelt'],
  triceps: ['triceps'],
};

const FROM_COARSE: Record<Muscle, Region[]> = {
  chest: ['chest'],
  back: ['lats', 'upperBack'],
  shoulders: ['frontDelt', 'sideDelt'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  calves: ['calves'],
  abs: ['abs'],
};

const uniq = (xs: Region[]) => [...new Set(xs)];

/**
 * Zielmuskeln einer Übung: feste Tabelle → Stichworte im Namen → Angaben der Bibliothek → grobe Gruppe.
 * Bei der Bibliothek werden „Schultern“ nach dem Namen auf vorne/seitlich/hinten verteilt.
 */
export function targetsFor(name: string, lib?: { name?: string; primaryMuscles: string[]; secondaryMuscles: string[] }, coarse?: Muscle): Targets {
  const known = KNOWN[name];
  if (known) return known;
  const n = `${name} ${lib?.name ?? ''}`.toLowerCase();
  for (const [re, t] of RULES) if (re.test(n)) return t;
  if (lib && lib.primaryMuscles.length) {
    const map = (m: string) => LIB[m] ?? [];
    const primary = uniq(lib.primaryMuscles.flatMap(map));
    return { primary, secondary: uniq(lib.secondaryMuscles.flatMap(map)).filter((r) => !primary.includes(r)) };
  }
  const m = coarse ?? muscleFor({ name });
  return m ? T(FROM_COARSE[m]) : T([]);
}

export type RegionCounts = Record<Region, number>;
export const emptyRegions = (): RegionCounts => Object.fromEntries(REGIONS.map((r) => [r, 0])) as RegionCounts;

/** Sätze pro Region: Hauptmuskel zählt 1, Hilfsmuskel 0,5. */
export function regionSets(
  sets: { exercise: string; date: string; done: boolean }[],
  from: string,
  to: string,
  targetsOf: (exercise: string) => Targets,
): RegionCounts {
  const out = emptyRegions();
  for (const s of sets) {
    if (!s.done || s.date < from || s.date > to) continue;
    const t = targetsOf(s.exercise);
    for (const r of t.primary) out[r] += 1;
    for (const r of t.secondary) out[r] += 0.5;
  }
  return out;
}

/** Sechs Achsen für das Netzdiagramm. */
export const RADAR_GROUPS: [string, Region[]][] = [
  ['Brust', ['chest']],
  ['Rücken', ['lats', 'upperBack', 'lowerBack']],
  ['Schultern', ['frontDelt', 'sideDelt', 'rearDelt']],
  ['Arme', ['biceps', 'triceps', 'forearms']],
  ['Bauch', ['abs']],
  ['Beine', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']],
];

export const radarValues = (c: RegionCounts): number[] => RADAR_GROUPS.map(([, rs]) => rs.reduce((t, r) => t + c[r], 0));
