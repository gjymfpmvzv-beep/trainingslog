import { describe, expect, it } from 'vitest';
import { importWorkoutCsv, mapExerciseName, parseCsv, parseWhen, withoutDuplicates, WorkoutImportError } from './workoutImport';

const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Push","24 Nov 2026, 18:05","24 Nov 2026, 19:10","","Bench Press (Barbell)","","Griff eng\\nlangsam",0,"warmup",40,10,,,
"Push","24 Nov 2026, 18:05","24 Nov 2026, 19:10","","Bench Press (Barbell)","","",1,"normal",62.5,8,,,8
"Push","24 Nov 2026, 18:05","24 Nov 2026, 19:10","","Bench Press (Barbell)","","",2,"normal",62.5,7,,,
"Push","24 Nov 2026, 18:05","24 Nov 2026, 19:10","","Cable Fly Crossovers","","",0,"normal",15,12,,,
"Run","25 Nov 2026, 07:00","25 Nov 2026, 07:30","","Running","","",0,"normal",,,5,1800,
`;

const STRONG = `Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes;RPE
2026-11-20 17:30:00;Legs;3600;Squat (Barbell);W;60;5;0;0;;;
2026-11-20 17:30:00;Legs;3600;Squat (Barbell);1;100;5;0;0;;;
2026-11-20 17:30:00;Legs;3600;Squat (Barbell);2;102,5;5;0;0;;;
2026-11-20 17:30:00;Legs;3600;Squat (Barbell);Rest Timer;0;0;0;90;;;
`;

describe('CSV', () => {
  it('liest Anführungszeichen und Semikolon', () => {
    expect(parseCsv('a,"b,c",d\n1,"x ""y""",3')).toEqual([['a', 'b,c', 'd'], ['1', 'x "y"', '3']]);
    expect(parseCsv('a;b\n1;2,5')).toEqual([['a', 'b'], ['1', '2,5']]);
  });
  it('liest Datumsformate', () => {
    expect(parseWhen('24 Nov 2026, 18:05')?.date).toBe('2026-11-24');
    expect(parseWhen('24. Dez. 2026, 08:00')?.date).toBe('2026-12-24');
    expect(parseWhen('2026-11-20 17:30:00')?.date).toBe('2026-11-20');
    expect(parseWhen('31 Feb 2026')).toBeNull();
  });
});

describe('Hevy', () => {
  const r = importWorkoutCsv(HEVY);
  it('erkennt Hevy, überspringt Aufwärmen, übernimmt Cardio', () => {
    expect(r.source).toBe('hevy');
    expect(r.sets).toHaveLength(4);
    expect(r.skipped).toBe(1);
    expect(r.sets[3]).toMatchObject({ exercise: 'Running', seconds: 1800, km: 5, weight: 0, reps: 0 });
  });
  it('übersetzt bekannte Namen und behält unbekannte', () => {
    expect(r.sets[0]!.exercise).toBe('Bankdrücken');
    expect(r.sets[2]!.exercise).toBe('Cable Fly Crossovers');
    expect(r.renamed['Bench Press (Barbell)']).toBe('Bankdrücken');
  });
  it('RPE wird zu RIR, Reihenfolge bleibt', () => {
    expect(r.sets[0]!.rir).toBe(2);
    expect(r.sets[1]!.createdAt).toBeGreaterThan(r.sets[0]!.createdAt);
  });
});

describe('Strong', () => {
  it('Dezimalkomma, Aufwärmen und Pausenzeilen', () => {
    const r = importWorkoutCsv(STRONG);
    expect(r.source).toBe('strong');
    expect(r.sets.map((s) => s.weight)).toEqual([100, 102.5]);
    expect(r.sets[0]!.exercise).toBe('Kniebeuge');
  });
  it('rechnet Pfund um', () => {
    expect(importWorkoutCsv(STRONG, 'lb').sets[0]!.weight).toBe(45.36);
  });
  it('lehnt fremde Dateien ab', () => {
    expect(() => importWorkoutCsv('a,b\n1,2')).toThrow(WorkoutImportError);
  });
});

describe('Doppelte', () => {
  it('importiert dieselbe Datei nicht zweimal', () => {
    const r = importWorkoutCsv(HEVY);
    expect(withoutDuplicates(r.sets, r.sets)).toHaveLength(0);
    expect(withoutDuplicates(r.sets, r.sets.slice(0, 1))).toHaveLength(3);
  });
  it('Namen', () => {
    expect(mapExerciseName('Incline Bench Press (Dumbbell)')).toBe('Schrägbank Kurzhantel');
    expect(mapExerciseName('Lateral Raise (Dumbbell)')).toBe('Seitheben Kurzhantel');
  });
});
