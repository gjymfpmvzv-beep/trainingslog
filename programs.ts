import { DEFAULT_TEMPLATES } from './plan';
import type { TemplateExercise, WorkoutTemplate } from './types';

/**
 * Programme und Routinen (eigene Zusammenstellung nach gängigen Trainingsprinzipien).
 * Suchbegriffe entsprechen exakten Namen in free-exercise-db, damit die richtigen Bilder erscheinen.
 */
export type Equipment = 'gym' | 'dumbbells' | 'band' | 'bodyweight' | 'travel';
export type ProgramLevel = 'beginner' | 'intermediate' | 'advanced';
export type ProgramGoal = 'muscle' | 'strength' | 'fitness';

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  gym: 'Gym',
  dumbbells: 'Nur Kurzhanteln',
  band: 'Band',
  bodyweight: 'Körpergewicht',
  travel: 'Reisen',
};
export const EQUIPMENT_ICONS = { gym: 'dumbbell', dumbbells: 'dumbbell', band: 'steps', bodyweight: 'user', travel: 'compass' } as const satisfies Record<Equipment, string>;
export const LEVEL_LABELS: Record<ProgramLevel, string> = { beginner: 'Einsteiger', intermediate: 'Mittel', advanced: 'Fortgeschritten' };
export const GOAL_LABELS: Record<ProgramGoal, string> = { muscle: 'Muskelaufbau', strength: 'Kraft', fitness: 'Fitness' };

/** [Name, Sätze, Wdh. von, Wdh. bis, Pause s, Suchbegriff, Körpergewicht?, Hinweis] */
type Row = [string, number, number, number, number, string?, boolean?, string?];

export interface ProgramDay {
  name: string;
  rows: Row[];
}

export interface Program {
  id: string;
  name: string;
  subtitle: string;
  level: ProgramLevel;
  goal: ProgramGoal;
  equipment: Equipment;
  perWeek: number;
  minutes: number;
  description: string;
  days: ProgramDay[];
}

const HOLD = 'Wdh. = Sekunden halten';

const fromTemplates = (ts: WorkoutTemplate[]): ProgramDay[] =>
  ts.map((t) => ({ name: t.name, rows: t.exercises.map((e) => [e.name, e.sets, e.repMin, e.repMax, e.restSec, e.search] as Row) }));

const PUSH: ProgramDay = {
  name: 'Push',
  rows: [
    ['Bankdrücken', 3, 6, 8, 150, 'barbell bench press'],
    ['Schulterdrücken Kurzhantel', 3, 8, 10, 120, 'dumbbell shoulder press'],
    ['Schrägbank Kurzhantel', 3, 8, 12, 120, 'incline dumbbell press'],
    ['Seitheben am Kabel', 3, 12, 15, 60, 'cable lateral raise'],
    ['Trizeps am Kabel', 3, 10, 12, 60, 'triceps pushdown'],
    ['Trizeps über Kopf', 2, 10, 12, 60, 'triceps extension'],
  ],
};
const PULL: ProgramDay = {
  name: 'Pull',
  rows: [
    ['Klimmzüge oder Latzug', 3, 6, 10, 120, 'pullup'],
    ['Kabelrudern sitzend', 3, 8, 12, 90, 'seated cable rows'],
    ['Brustgestütztes Rudern', 3, 8, 10, 90, 'incline row'],
    ['Face Pulls', 3, 15, 20, 60, 'face pull'],
    ['Bizeps-Curls', 3, 10, 12, 60, 'dumbbell bicep curl'],
    ['Hammer-Curls', 2, 10, 12, 60, 'hammer curls'],
  ],
};
const LEGS: ProgramDay = {
  name: 'Beine',
  rows: [
    ['Kniebeuge', 3, 6, 8, 180, 'barbell squat'],
    ['Rumänisches Kreuzheben', 3, 8, 10, 150, 'romanian deadlift'],
    ['Beinpresse', 3, 10, 12, 120, 'leg press'],
    ['Beinbeuger liegend', 3, 10, 12, 90, 'lying leg curls'],
    ['Wadenheben stehend', 3, 12, 15, 60, 'standing calf raises'],
    ['Cable Crunch', 2, 12, 15, 60, 'cable crunch'],
  ],
};

export const PROGRAMS: Program[] = [
  {
    id: 'gk-einsteiger',
    name: 'Ganzkörper Einsteiger',
    subtitle: '2 Einheiten im Wechsel, viel Maschine',
    level: 'beginner',
    goal: 'muscle',
    equipment: 'gym',
    perWeek: 3,
    minutes: 50,
    description: 'Ideal für den Wiedereinstieg: jede Muskelgruppe 3× pro Woche, sichere Geräte, moderate Sätze. Steigere erst die Wiederholungen, dann das Gewicht.',
    days: [
      {
        name: 'Ganzkörper A',
        rows: [
          ['Beinpresse', 3, 10, 12, 120, 'leg press'],
          ['Brustpresse Maschine', 3, 10, 12, 90, 'Machine Bench Press'],
          ['Latzug breit', 3, 10, 12, 90, 'Wide-Grip Lat Pulldown'],
          ['Schulterdrücken Maschine', 2, 10, 12, 90, 'Machine Shoulder (Military) Press'],
          ['Beinbeuger sitzend', 2, 10, 12, 60, 'seated leg curl'],
          ['Plank', 2, 30, 45, 45, 'Plank', true, HOLD],
        ],
      },
      {
        name: 'Ganzkörper B',
        rows: [
          ['Rumänisches Kreuzheben', 3, 8, 10, 120, 'romanian deadlift'],
          ['Schrägbank Kurzhantel', 3, 8, 12, 90, 'incline dumbbell press'],
          ['Kabelrudern sitzend', 3, 10, 12, 90, 'seated cable rows'],
          ['Ausfallschritte Kurzhantel', 2, 10, 12, 90, 'Dumbbell Lunges'],
          ['Seitheben Kurzhantel', 2, 12, 15, 60, 'side lateral raise'],
          ['Bizeps-Curls', 2, 10, 12, 60, 'dumbbell bicep curl'],
          ['Trizeps am Kabel', 2, 10, 12, 60, 'triceps pushdown'],
        ],
      },
    ],
  },
  {
    id: 'ok-uk',
    name: 'Oberkörper / Unterkörper',
    subtitle: 'Dein Standardplan, 4 Einheiten',
    level: 'intermediate',
    goal: 'muscle',
    equipment: 'gym',
    perWeek: 4,
    minutes: 60,
    description: 'Jede Muskelgruppe 2× pro Woche mit genug Volumen für Muskelaufbau. Der bewährte Plan, mit dem die App startet.',
    days: fromTemplates(DEFAULT_TEMPLATES),
  },
  {
    id: 'luecken',
    name: 'Lücken schließen',
    subtitle: 'Schultern, obere Brust, Rückenbreite, Beine',
    level: 'intermediate',
    goal: 'muscle',
    equipment: 'gym',
    perWeek: 4,
    minutes: 60,
    description:
      'Ober- und Unterkörper im Wechsel, mit Schwerpunkt auf seitlichen Schultern, oberer Brust, Latissimus, Beinen und Waden – den Muskeln, die bei schlanken Trainierenden oft zurückbleiben.',
    days: [
      {
        name: 'Oberkörper Breite',
        rows: [
          ['Klimmzüge oder Latzug', 4, 6, 10, 150, 'Pullups'],
          ['Schrägbank Kurzhantel', 4, 8, 10, 120, 'Incline Dumbbell Press'],
          ['Seitheben Kurzhantel', 4, 12, 20, 60, 'Side Lateral Raise'],
          ['Kabelrudern sitzend', 3, 10, 12, 90, 'Seated Cable Rows'],
          ['Face Pulls', 3, 15, 20, 60, 'Face Pull'],
          ['Bizeps-Curls', 2, 10, 12, 60, 'dumbbell bicep curl'],
        ],
      },
      {
        name: 'Beine A',
        rows: [
          ['Kniebeuge', 4, 6, 8, 180, 'Barbell Squat'],
          ['Rumänisches Kreuzheben', 3, 8, 10, 150, 'Romanian Deadlift'],
          ['Beinpresse', 3, 10, 12, 120, 'Leg Press'],
          ['Beinbeuger liegend', 3, 10, 15, 90, 'Lying Leg Curls'],
          ['Wadenheben stehend', 4, 10, 15, 60, 'Standing Calf Raises'],
        ],
      },
      {
        name: 'Obere Brust & Schultern',
        rows: [
          ['Schrägbankdrücken Langhantel', 4, 6, 8, 150, 'Barbell Incline Bench Press - Medium Grip'],
          ['Schrägbank Kurzhantel', 3, 8, 10, 120, 'Incline Dumbbell Press'],
          ['Seitheben Kurzhantel', 4, 12, 20, 60, 'Side Lateral Raise'],
          ['Kabel-Fly von unten', 3, 12, 15, 60, 'Low Cable Crossover'],
          ['Latzug breit', 3, 10, 12, 90, 'Wide-Grip Lat Pulldown'],
          ['Face Pulls', 2, 15, 20, 60, 'Face Pull'],
        ],
      },
      {
        name: 'Beine B & Bauch',
        rows: [
          ['Bulgarische Split-Kniebeuge', 3, 8, 10, 120, 'Split Squat with Dumbbells', false, 'Wdh. pro Bein'],
          ['Beinstrecker', 3, 12, 15, 60, 'Leg Extensions'],
          ['Beinbeuger sitzend', 3, 10, 12, 60, 'Seated Leg Curl'],
          ['Wadenheben sitzend', 4, 12, 15, 60, 'Seated Calf Raise'],
          ['Cable Crunch', 3, 12, 15, 60, 'Cable Crunch'],
        ],
      },
    ],
  },
  {
    id: 'ppl-3',
    name: 'Push / Pull / Beine',
    subtitle: 'Drücken, Ziehen, Beine – 3× pro Woche',
    level: 'intermediate',
    goal: 'muscle',
    equipment: 'gym',
    perWeek: 3,
    minutes: 60,
    description: 'Klare Aufteilung nach Bewegungen. Mit 3 Einheiten trainierst du jeden Muskel 1× pro Woche – gut, wenn du wenig Zeit hast.',
    days: [PUSH, PULL, LEGS],
  },
  {
    id: 'ppl-6',
    name: 'Push / Pull / Beine ×2',
    subtitle: '6 Einheiten, jeder Muskel 2× pro Woche',
    level: 'advanced',
    goal: 'muscle',
    equipment: 'gym',
    perWeek: 6,
    minutes: 60,
    description: 'Für Erfahrene mit Zeit: hohe Frequenz und viel Volumen. Achte auf Schlaf und Erholung, sonst lieber 4 Tage.',
    days: [PUSH, PULL, LEGS],
  },
  {
    id: 'kraft',
    name: 'Kraft-Grundlagen',
    subtitle: 'Große Grundübungen, wenige Wiederholungen',
    level: 'intermediate',
    goal: 'strength',
    equipment: 'gym',
    perWeek: 3,
    minutes: 60,
    description: 'Kniebeuge, Bankdrücken, Kreuzheben und Schulterdrücken mit 5 Wiederholungen. Lange Pausen, sauberes Aufwärmen, Gewicht in kleinen Schritten steigern.',
    days: [
      {
        name: 'Kraft A',
        rows: [
          ['Kniebeuge', 5, 5, 5, 180, 'barbell squat'],
          ['Bankdrücken', 5, 5, 5, 180, 'barbell bench press'],
          ['Langhantelrudern', 3, 6, 8, 120, 'Bent Over Barbell Row'],
          ['Face Pulls', 2, 15, 20, 60, 'face pull'],
        ],
      },
      {
        name: 'Kraft B',
        rows: [
          ['Kniebeuge', 3, 5, 5, 180, 'barbell squat'],
          ['Schulterdrücken Langhantel', 5, 5, 5, 180, 'Standing Military Press'],
          ['Kreuzheben', 2, 5, 5, 180, 'barbell deadlift'],
          ['Klimmzüge oder Latzug', 3, 5, 8, 120, 'pullup'],
        ],
      },
    ],
  },
  {
    id: 'kh-gk',
    name: 'Kurzhantel Ganzkörper',
    subtitle: 'Für zu Hause mit 2 Kurzhanteln und Bank',
    level: 'beginner',
    goal: 'muscle',
    equipment: 'dumbbells',
    perWeek: 3,
    minutes: 45,
    description: 'Alles, was du brauchst: verstellbare Kurzhanteln und eine Bank (oder der Boden). Wenn alle Wiederholungen leicht gehen, Gewicht erhöhen oder langsamer absenken.',
    days: [
      {
        name: 'KH Ganzkörper A',
        rows: [
          ['Goblet Squat', 3, 10, 15, 90, 'Goblet Squat'],
          ['Kurzhantel-Bankdrücken', 3, 8, 12, 90, 'Dumbbell Bench Press'],
          ['Einarmiges Kurzhantel-Rudern', 3, 10, 12, 60, 'One-Arm Dumbbell Row'],
          ['Schulterdrücken Kurzhantel', 3, 8, 12, 90, 'dumbbell shoulder press'],
          ['Bizeps-Curls', 2, 10, 12, 60, 'dumbbell bicep curl'],
          ['Plank', 2, 30, 45, 45, 'Plank', true, HOLD],
        ],
      },
      {
        name: 'KH Ganzkörper B',
        rows: [
          ['Rumänisches Kreuzheben Kurzhantel', 3, 10, 12, 90, 'Stiff-Legged Dumbbell Deadlift'],
          ['Ausfallschritte Kurzhantel', 3, 10, 12, 90, 'Dumbbell Lunges'],
          ['Liegestütze', 3, 8, 15, 60, 'Pushups', true],
          ['Rudern vorgebeugt Kurzhantel', 3, 10, 12, 60, 'Bent Over Two-Dumbbell Row'],
          ['Seitheben Kurzhantel', 3, 12, 15, 60, 'side lateral raise'],
          ['Hammer-Curls', 2, 10, 12, 60, 'hammer curls'],
        ],
      },
    ],
  },
  {
    id: 'kh-okuk',
    name: 'Kurzhantel Oberkörper / Unterkörper',
    subtitle: '4 Einheiten nur mit Kurzhanteln',
    level: 'intermediate',
    goal: 'muscle',
    equipment: 'dumbbells',
    perWeek: 4,
    minutes: 50,
    description: 'Mehr Volumen für zu Hause. Unterkörper mit einbeinigen Übungen, damit auch leichte Hanteln fordern.',
    days: [
      {
        name: 'KH Oberkörper',
        rows: [
          ['Kurzhantel-Bankdrücken', 3, 8, 12, 90, 'Dumbbell Bench Press'],
          ['Einarmiges Kurzhantel-Rudern', 3, 10, 12, 60, 'One-Arm Dumbbell Row'],
          ['Arnold Press', 3, 8, 12, 90, 'Arnold Dumbbell Press'],
          ['Kurzhantel-Pullover', 2, 10, 12, 60, 'Straight-Arm Dumbbell Pullover'],
          ['Seitheben Kurzhantel', 3, 12, 15, 60, 'side lateral raise'],
          ['Bizeps-Curls', 2, 10, 12, 60, 'dumbbell bicep curl'],
          ['Trizeps über Kopf Kurzhantel', 2, 10, 12, 60, 'Standing Dumbbell Triceps Extension'],
        ],
      },
      {
        name: 'KH Unterkörper',
        rows: [
          ['Goblet Squat', 3, 10, 15, 90, 'Goblet Squat'],
          ['Bulgarische Split-Kniebeuge', 3, 8, 12, 90, 'split squat'],
          ['Rumänisches Kreuzheben Kurzhantel', 3, 10, 12, 90, 'Stiff-Legged Dumbbell Deadlift'],
          ['Hüftheben einbeinig', 3, 10, 15, 60, 'Single Leg Glute Bridge', true],
          ['Wadenheben stehend', 3, 12, 20, 45, 'standing calf raises'],
          ['Dead Bug', 2, 8, 12, 45, 'Dead Bug', true],
        ],
      },
    ],
  },
  {
    id: 'kg',
    name: 'Körpergewicht Ganzkörper',
    subtitle: 'Ohne Geräte, überall machbar',
    level: 'beginner',
    goal: 'fitness',
    equipment: 'bodyweight',
    perWeek: 3,
    minutes: 35,
    description: 'Trainiert den ganzen Körper ohne Geräte. Für Rudern reicht ein stabiler Tisch. Wird es zu leicht: langsamer, mehr Wiederholungen oder schwerere Varianten.',
    days: [
      {
        name: 'Körpergewicht A',
        rows: [
          ['Kniebeuge ohne Gewicht', 3, 15, 20, 60, 'Bodyweight Squat', true],
          ['Liegestütze', 3, 8, 15, 60, 'Pushups', true],
          ['Tischrudern', 3, 8, 12, 60, 'Inverted Row', true],
          ['Hüftheben', 3, 12, 20, 45, 'Butt Lift (Bridge)', true],
          ['Plank', 3, 30, 45, 45, 'Plank', true, HOLD],
        ],
      },
      {
        name: 'Körpergewicht B',
        rows: [
          ['Ausfallschritte', 3, 10, 12, 60, 'Bodyweight Walking Lunge', true],
          ['Dips an der Bank', 3, 8, 12, 60, 'Bench Dips', true],
          ['Superman', 3, 10, 15, 45, 'Superman', true],
          ['Hüftheben einbeinig', 3, 10, 12, 45, 'Single Leg Glute Bridge', true],
          ['Mountain Climbers', 3, 20, 30, 45, 'Mountain Climbers', true],
        ],
      },
    ],
  },
  {
    id: 'band',
    name: 'Widerstandsband Ganzkörper',
    subtitle: 'Mit einem Set Bänder',
    level: 'beginner',
    goal: 'fitness',
    equipment: 'band',
    perWeek: 3,
    minutes: 35,
    description: 'Gut für zu Hause und unterwegs. Band an einer Tür oder einem Pfosten befestigen. Härteres Band wählen, wenn die obere Wiederholungszahl leicht geht.',
    days: [
      {
        name: 'Band Ganzkörper',
        rows: [
          ['Kniebeuge mit Band', 3, 12, 15, 60, 'Squat with Bands', true],
          ['Brustdrücken mit Band', 3, 10, 15, 60, undefined, true],
          ['Rudern mit Band', 3, 12, 15, 60, undefined, true],
          ['Band Pull Apart', 3, 15, 20, 45, 'Band Pull Apart', true],
          ['Schulterdrücken mit Band', 2, 10, 15, 60, undefined, true],
          ['Good Morning mit Band', 3, 12, 15, 60, 'Band Good Morning', true],
          ['Bizeps-Curls mit Band', 2, 12, 15, 45, undefined, true],
        ],
      },
    ],
  },
  {
    id: 'reise',
    name: 'Hotelzimmer-Zirkel',
    subtitle: '25 Minuten, kein Equipment',
    level: 'beginner',
    goal: 'fitness',
    equipment: 'travel',
    perWeek: 2,
    minutes: 25,
    description: 'Für Reisetage: Übungen nacheinander mit kurzer Pause, 3 Runden. Hält Kraft und Kondition, bis du wieder im Gym bist.',
    days: [
      {
        name: 'Reise-Zirkel',
        rows: [
          ['Kniebeuge ohne Gewicht', 3, 15, 20, 30, 'Bodyweight Squat', true],
          ['Liegestütze', 3, 10, 15, 30, 'Pushups', true],
          ['Ausfallschritte', 3, 10, 12, 30, 'Bodyweight Walking Lunge', true],
          ['Dips an der Bank', 3, 8, 12, 30, 'Bench Dips', true],
          ['Hüftheben', 3, 15, 20, 30, 'Butt Lift (Bridge)', true],
          ['Mountain Climbers', 3, 20, 30, 30, 'Mountain Climbers', true],
          ['Plank', 3, 30, 45, 30, 'Plank', true, HOLD],
        ],
      },
    ],
  },
];

/** Einzelne Routinen (zum Ergänzen oder spontan machen). */
export interface Routine {
  id: string;
  name: string;
  equipment: Equipment;
  minutes: number;
  rows: Row[];
  from?: string;
}

const EXTRA: Routine[] = [
  {
    id: 'core',
    name: 'Core 15',
    equipment: 'bodyweight',
    minutes: 15,
    rows: [
      ['Dead Bug', 3, 8, 12, 30, 'Dead Bug', true],
      ['Plank', 3, 30, 45, 30, 'Plank', true, HOLD],
      ['Russian Twist', 3, 16, 20, 30, 'Russian Twist', true],
      ['Superman', 2, 12, 15, 30, 'Superman', true],
    ],
  },
  {
    id: 'arme-kh',
    name: 'Arme kompakt',
    equipment: 'dumbbells',
    minutes: 20,
    rows: [
      ['Bizeps-Curls', 3, 10, 12, 45, 'dumbbell bicep curl'],
      ['Trizeps über Kopf Kurzhantel', 3, 10, 12, 45, 'Standing Dumbbell Triceps Extension'],
      ['Hammer-Curls', 2, 10, 12, 45, 'hammer curls'],
      ['Dips an der Bank', 2, 8, 12, 45, 'Bench Dips', true],
    ],
  },
  {
    id: 'schulter-band',
    name: 'Schulter & Haltung',
    equipment: 'band',
    minutes: 15,
    rows: [
      ['Band Pull Apart', 3, 15, 20, 30, 'Band Pull Apart', true],
      ['Face Pulls mit Band', 3, 15, 20, 30, undefined, true],
      ['Seitheben mit Band', 3, 15, 20, 30, undefined, true],
    ],
  },
];

export const ROUTINES: Routine[] = [
  ...PROGRAMS.flatMap((p) =>
    p.days
      .filter((d, i, all) => all.findIndex((x) => x.name === d.name) === i)
      .map((d) => ({
        id: `${p.id}:${d.name}`,
        name: d.name,
        equipment: p.equipment,
        minutes: p.minutes,
        rows: d.rows,
        from: p.name,
      })),
  ).filter((r, i, all) => all.findIndex((x) => x.name === r.name) === i),
  ...EXTRA,
];

let seq = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function rowsToExercises(rows: Row[], prefix: string): TemplateExercise[] {
  return rows.map(([name, sets, repMin, repMax, restSec, search, bodyweight, note]) => ({
    id: uid(prefix),
    name,
    sets,
    repMin,
    repMax,
    restSec,
    ...(search ? { search } : {}),
    ...(bodyweight ? { bodyweight: true } : {}),
    ...(note ? { note } : {}),
  }));
}

/** Einheiten eines Programms als neue Vorlagen. */
export function programTemplates(p: Program): WorkoutTemplate[] {
  return p.days.map((d, i) => ({ id: `${p.id}-${i + 1}`, name: d.name, order: i, exercises: rowsToExercises(d.rows, `${p.id}${i}`) }));
}

export function routineTemplate(r: Routine, order: number): WorkoutTemplate {
  return { id: uid('r'), name: r.name, order, exercises: rowsToExercises(r.rows, 'r') };
}

export interface ProgramFilter {
  level?: ProgramLevel;
  goal?: ProgramGoal;
  equipment?: Equipment;
}

export const filterPrograms = (f: ProgramFilter) =>
  PROGRAMS.filter((p) => (!f.level || p.level === f.level) && (!f.goal || p.goal === f.goal) && (!f.equipment || p.equipment === f.equipment));
