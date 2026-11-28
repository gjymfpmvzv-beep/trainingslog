import { describe, expect, it } from 'vitest';
import { PROGRAMS, ROUTINES, filterPrograms, programTemplates, rowsToExercises } from './programs';
import { targetsFor } from './anatomy';
import { exercisesForDay, templateForDay, FREE_ID } from './workout';
import { scheduleFor, DEFAULT_DAYS } from './setup';

describe('Programme', () => {
  it('jede Übung hat Zielmuskeln', () => {
    for (const p of PROGRAMS) for (const d of p.days) for (const [name] of d.rows) expect(targetsFor(name).primary.length).toBeGreaterThan(0);
    for (const r of ROUTINES) for (const [name] of r.rows) expect(targetsFor(name).primary.length).toBeGreaterThan(0);
  });
  it('filtert nach Level, Ziel und Ausstattung', () => {
    expect(filterPrograms({ equipment: 'dumbbells' }).every((p) => p.equipment === 'dumbbells')).toBe(true);
    expect(filterPrograms({ level: 'beginner', goal: 'strength' })).toHaveLength(0);
    expect(filterPrograms({}).length).toBe(PROGRAMS.length);
  });
  it('baut Vorlagen und verteilt sie auf die Tage', () => {
    const p = PROGRAMS.find((x) => x.id === 'ppl-6')!;
    const ts = programTemplates(p);
    expect(ts.map((t) => t.name)).toEqual(['Push', 'Pull', 'Beine']);
    const s = scheduleFor(DEFAULT_DAYS[6]!, ts.map((t) => t.id));
    expect([s['1'], s['4']]).toEqual(['ppl-6-1', 'ppl-6-1']);
    expect(s['0']).toBeNull();
    const ids = new Set(ts.flatMap((t) => t.exercises.map((e) => e.id)));
    expect(ids.size).toBe(ts.reduce((n, t) => n + t.exercises.length, 0));
  });
  it('Körpergewicht-Übungen sind markiert', () => {
    const ex = rowsToExercises([['Liegestütze', 3, 8, 15, 60, 'Pushups', true]], 't');
    expect(ex[0]!.bodyweight).toBe(true);
  });
  it('freies Training mit Tagesübungen', () => {
    const extra = rowsToExercises([['Plank', 2, 30, 45, 45]], 'x');
    const day = { date: '2026-11-28', templateId: FREE_ID, extra };
    const t = templateForDay('2026-11-28', day, {}, []);
    expect(t?.id).toBe(FREE_ID);
    expect(exercisesForDay(t!, day).map((e) => e.name)).toEqual(['Plank']);
  });
});
