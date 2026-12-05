import type { ExerciseKind, WorkoutSet } from './types';

const CARDIO = /(lauf|jogg|rennen|running|run\b|treadmill|laufband|rad\b|radfahren|fahrrad|ergometer|cycling|bike|rudergerät|rowing machine|rower|crosstrainer|elliptical|stepper|treppen|stair|seilspring|jump rope|schwimm|swim|walking|gehen|wandern|spazier|hiit-cardio)/i;
const TIME = /(plank|unterarmstütz|seitstütz|side plank|wall sit|wandsitz|hollow hold|l-sit|dead hang|totes hängen|halten\b|hold\b)/i;

/** Art der Übung: gesetzt oder aus dem Namen erkannt. */
export function exerciseKind(ex: { name: string; kind?: ExerciseKind }): ExerciseKind {
  if (ex.kind) return ex.kind;
  if (TIME.test(ex.name)) return 'zeit';
  if (CARDIO.test(ex.name)) return 'cardio';
  return 'kraft';
}

/** Cardio-Satz (Dauer/Strecke statt Gewicht × Wdh.). */
export const isCardioSet = (s: Pick<WorkoutSet, 'seconds' | 'km'>) => Boolean(s.seconds || s.km);

/** Satz kurz beschreiben: „62,5 × 8“, „45 s“, „30 Min · 5,2 km“. */
export function setText(s: Pick<WorkoutSet, 'weight' | 'reps' | 'seconds' | 'km'>, kind: ExerciseKind = 'kraft'): string {
  const f = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  if (isCardioSet(s)) {
    const min = s.seconds ? `${f(Math.round((s.seconds / 60) * 10) / 10)} Min` : '';
    const km = s.km ? `${f(s.km)} km` : '';
    return [min, km].filter(Boolean).join(' · ');
  }
  if (kind === 'zeit') return s.weight > 0 ? `${f(s.weight)} kg · ${s.reps} s` : `${s.reps} s`;
  return s.weight > 0 ? `${f(s.weight)} × ${s.reps}` : `${s.reps}`;
}
