import { addDays, fromISO } from './dates';
import { muscleFor } from './feedback';
import { weightStep } from './calc';
import type { BodyEntry, CheckIn, DayInfo, ISODate, Meal, MuscleFeedback, Settings, StepEntry, WaterEntry, WorkoutSet, WorkoutTemplate } from './types';

/**
 * Fiktive 6-Monats-Daten zum Ausprobieren (Simulation).
 * Alles trägt demo: true und lässt sich gesammelt wieder entfernen.
 * Deterministisch über einen Startwert, damit Tests reproduzierbar sind.
 */
export interface DemoBundle {
  sets: Omit<WorkoutSet, 'id'>[];
  meals: Omit<Meal, 'id'>[];
  body: BodyEntry[];
  days: DayInfo[];
  feedback: MuscleFeedback[];
  checkins: CheckIn[];
  steps: StepEntry[];
  water: WaterEntry[];
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Realistische Startgewichte für einen Wiedereinsteiger (kg). */
const START: [RegExp, number][] = [
  [/^kreuzheben/i, 90],
  [/rumänisch/i, 60],
  [/kniebeuge$|^kniebeuge/i, 70],
  [/beinpresse/i, 120],
  [/^bankdrücken/i, 57.5],
  [/schulterdrücken kurzhantel/i, 16],
  [/schrägbank kurzhantel/i, 20],
  [/schrägbankdrücken maschine/i, 40],
  [/klimmzüge|latzug/i, 45],
  [/kabelrudern|brustgestütztes/i, 42.5],
  [/seitheben am kabel/i, 5],
  [/seitheben/i, 8],
  [/face pull/i, 15],
  [/hammer/i, 12],
  [/bizeps/i, 12],
  [/trizeps über kopf/i, 15],
  [/trizeps/i, 20],
  [/beinbeuger/i, 35],
  [/beinstrecker/i, 40],
  [/wadenheben sitzend/i, 40],
  [/wadenheben/i, 60],
  [/cable crunch/i, 30],
  [/bulgarische/i, 12],
];

const MEALS: { name: string; kcal: number; p: number; c: number; f: number; when: number }[] = [
  { name: 'Haferflocken mit Skyr und Banane', kcal: 620, p: 38, c: 88, f: 12, when: 7 },
  { name: 'Vollkornbrot mit Rührei', kcal: 540, p: 32, c: 48, f: 22, when: 7 },
  { name: 'Hähnchen-Reis-Bowl', kcal: 720, p: 55, c: 85, f: 14, when: 12 },
  { name: 'Putengeschnetzeltes mit Nudeln', kcal: 760, p: 52, c: 92, f: 16, when: 13 },
  { name: 'Lachs mit Kartoffeln und Brokkoli', kcal: 690, p: 42, c: 60, f: 28, when: 19 },
  { name: 'Rinderhack-Bolognese', kcal: 820, p: 48, c: 95, f: 24, when: 19 },
  { name: 'Proteinshake mit Milch', kcal: 310, p: 36, c: 22, f: 7, when: 16 },
  { name: 'Magerquark mit Beeren', kcal: 280, p: 32, c: 26, f: 3, when: 21 },
  { name: 'Banane und Nüsse', kcal: 330, p: 8, c: 34, f: 18, when: 10 },
];

/** Baut 6 Monate (182 Tage bis gestern) fiktiven Alltag. */
export function buildDemo({
  today,
  templates,
  settings,
  seed = 7,
  days = 182,
}: {
  today: ISODate;
  templates: WorkoutTemplate[];
  settings: Pick<Settings, 'schedule' | 'kcal' | 'protein' | 'checkinDay' | 'stepGoal'>;
  seed?: number;
  days?: number;
}): DemoBundle {
  const r = rng(seed);
  const out: DemoBundle = { sets: [], meals: [], body: [], days: [], feedback: [], checkins: [], steps: [], water: [] };
  const start = addDays(today, -days);
  const state = new Map<string, { w: number; reps: number }>();
  const vacation = [addDays(start, 84), addDays(start, 94)] as const; // 10 Tage Urlaub
  const sick = [addDays(start, 131), addDays(start, 134)] as const; // 3 Tage krank
  let tdee = 2950;

  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const d = fromISO(date);
    const dow = d.getDay();
    const week = Math.floor(i / 7);
    const away = (date >= vacation[0] && date <= vacation[1]) || (date >= sick[0] && date <= sick[1]);
    const base = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 17, 30).getTime();

    // Training laut Wochenplan, ~88 % Anwesenheit
    const tid = settings.schedule[String(dow)];
    const template = tid ? templates.find((t) => t.id === tid) : undefined;
    let trained = false;
    if (template && !away && r() > 0.12) {
      trained = true;
      let t = base + Math.round(r() * 40) * 60000;
      const startedAt = t - 5 * 60000;
      for (const ex of template.exercises) {
        const step = ex.bodyweight ? 0 : weightStep(ex.name);
        const s = state.get(ex.name) ?? { w: START.find(([re]) => re.test(ex.name))?.[1] ?? (ex.bodyweight ? 0 : 20), reps: ex.repMin };
        const bad = r() < 0.08;
        let allTop = true;
        for (let k = 0; k < ex.sets; k++) {
          const drop = (k > 0 && r() < 0.45 ? 1 : 0) + (k > 1 && r() < 0.3 ? 1 : 0) + (bad ? 1 : 0);
          const reps = Math.max(ex.repMin - 1, s.reps - drop);
          if (reps < ex.repMax) allTop = false;
          out.sets.push({ date, exercise: ex.name, weight: s.w, reps, rir: Math.max(0, Math.min(4, 2 - (reps - ex.repMin) + Math.round(r()))), done: true, createdAt: t, demo: true });
          t += (ex.restSec + 35 + Math.round(r() * 30)) * 1000;
        }
        // Doppelte Progression
        if (allTop && !bad) state.set(ex.name, { w: s.w + step, reps: ex.repMin });
        else if (!bad && r() < 0.7) state.set(ex.name, { w: s.w, reps: Math.min(ex.repMax, s.reps + 1) });
        else state.set(ex.name, s);
      }
      out.days.push({ date, templateId: template.id, startedAt, endedAt: t + 3 * 60000, demo: true });
      const muscles = new Set(template.exercises.map((e) => muscleFor(e)).filter((m): m is NonNullable<typeof m> => m !== null));
      for (const m of muscles) {
        const lv = () => (r() < 0.2 ? 0 : r() < 0.85 ? 1 : 2) as 0 | 1 | 2;
        out.feedback.push({ date, muscle: m, pump: lv(), soreness: lv(), workload: lv(), demo: true });
      }
    }

    // Gewicht: langsamer Aufbau (~0,12 kg/Woche), Wasserschwankungen, an ~75 % der Tage gewogen
    const trend = 87.6 + 0.017 * i;
    const water = Math.sin(i / 3.3) * 0.35 + (r() - 0.5) * 0.7;
    const measures: BodyEntry['measures'] = {};
    if (i % 21 === 3) {
      const f = i / days;
      Object.assign(measures, {
        waist: Math.round((84 + 1.5 * f + (r() - 0.5)) * 10) / 10,
        chest: Math.round((104 + 2.5 * f + (r() - 0.5)) * 10) / 10,
        shoulders: Math.round((122 + 2 * f + (r() - 0.5)) * 10) / 10,
        arm: Math.round((37 + 1.3 * f + (r() - 0.5) * 0.4) * 10) / 10,
        thigh: Math.round((59 + 1.5 * f + (r() - 0.5) * 0.6) * 10) / 10,
      });
    }
    if (!away && r() < 0.75) out.body.push({ date, weight: Math.round((trend + water) * 10) / 10, measures, demo: true });
    else if (Object.keys(measures).length) out.body.push({ date, measures, demo: true });

    // Schritte
    if (r() < 0.85) {
      const weekend = dow === 0 || dow === 6;
      let steps = weekend ? 3000 + r() * 11000 : 6000 + r() * 5000;
      if (trained) steps += 1500;
      if (date >= vacation[0] && date <= vacation[1]) steps = 12000 + r() * 8000;
      if (date >= sick[0] && date <= sick[1]) steps = 900 + r() * 1200;
      out.steps.push({ date, steps: Math.round(steps), source: r() < 0.8 ? 'health' : 'manual', updatedAt: base, demo: true });
    }

    // Essen an ~80 % der Tage (im Urlaub selten)
    const logs = date >= vacation[0] && date <= vacation[1] ? r() < 0.2 : r() < 0.8;
    if (logs) {
      const target = settings.kcal * (0.88 + r() * 0.2);
      let kcal = 0;
      const picks = [...MEALS].sort(() => r() - 0.5);
      for (const m of picks) {
        if (kcal > target - 150) break;
        const scale = Math.round((0.8 + r() * 0.5) * 10) / 10;
        out.meals.push({
          date,
          name: m.name,
          kcal: Math.round(m.kcal * scale),
          protein: Math.round(m.p * scale),
          carbs: Math.round(m.c * scale),
          fat: Math.round(m.f * scale),
          source: r() < 0.15 ? 'quick' : r() < 0.5 ? 'recipe' : 'manual',
          createdAt: new Date(d.getFullYear(), d.getMonth(), d.getDate(), m.when, Math.round(r() * 50)).getTime(),
          demo: true,
        });
        kcal += m.kcal * scale;
      }
    }

    // Wasser an ~80 % der Tage
    if (r() < 0.8) out.water.push({ date, ml: Math.round((1500 + r() * 1700 + (trained ? 400 : 0)) / 250) * 250, demo: true });

    // Wöchentlicher Check-in ab Woche 3
    if (dow === settings.checkinDay && week >= 3) {
      tdee = Math.round(tdee + (r() - 0.4) * 60);
      out.checkins.push({ date, tdee, kcal: Math.round((tdee + 275) / 50) * 50, trend: Math.round(trend * 10) / 10, demo: true });
    }
  }
  return out;
}
