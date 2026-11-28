import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { BodyMap } from './BodyMap';
import { Stat, fmt } from './components';
import { regionSets, targetsFor } from './anatomy';
import { muscleLookup, recordEvents } from './stats';
import { estimate1RM } from './calc';
import { HealthWorkoutButton } from './Steps';
import type { WorkoutSet, WorkoutTemplate } from './types';

/** Aktuelle Zeit, jede Sekunde neu (nur wenn aktiv). */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

/** Bildschirm während des Trainings anlassen (Screen Wake Lock, iOS ab 16.4; still ignoriert, wenn nicht unterstützt). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } };
    if (!nav.wakeLock) return;
    let lock: Sentinel | null = null;
    let alive = true;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock!
        .request('screen')
        .then((l) => {
          if (alive) lock = l;
          else void l.release();
        })
        .catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

/** 1:05:09 bzw. 23:14 */
export function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

const kg = (n: number) => `${fmt(n, n % 1 ? 1 : 0)} kg`;

/** Zusammenfassung nach dem Training. */
export function SessionSummary({
  date,
  start,
  end,
  sets,
  templates,
  onClose,
}: {
  date: string;
  start: number;
  end: number;
  sets: WorkoutSet[];
  templates: WorkoutTemplate[];
  onClose: () => void;
}) {
  const today = sets.filter((s) => s.done && s.date === date);
  const volume = today.reduce((t, s) => t + s.weight * s.reps, 0);
  const prs = recordEvents(sets).filter((e) => e.date === date);
  const muscleOf = muscleLookup(templates);
  const counts = regionSets(sets, date, date, (e) => targetsFor(e, undefined, muscleOf(e) ?? undefined));
  const byExercise = new Map<string, WorkoutSet[]>();
  for (const s of today) byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]);
  const minutes = Math.round((end - start) / 60000);

  return (
    <Modal title="Training abgeschlossen" onClose={onClose}>
      <div className="summary-hero">
        <span aria-hidden="true">🏁</span>
        <p>
          {prs.length ? `Stark – ${prs.length} ${prs.length === 1 ? 'neue Bestleistung' : 'neue Bestleistungen'}!` : 'Gut gemacht. Jedes Training zählt.'}
        </p>
      </div>
      <div className="stats">
        <Stat label="Dauer" value={formatDuration(end - start)} />
        <Stat label="Sätze" value={String(today.length)} />
        <Stat label="Volumen" value={volume >= 1000 ? `${fmt(volume / 1000, 1)} t` : kg(volume)} />
        <Stat label="Bestleistungen" value={String(prs.length)} />
      </div>
      {prs.length > 0 && (
        <>
          <h3>🏆 Bestleistungen</h3>
          <ul className="pick-list stacked">
            {prs.map((p, i) => (
              <li key={i}>
                <button disabled>
                  <span>{p.exercise}</span>
                  <span className="muted small">
                    {kg(p.weight)} × {p.reps} · ca. 1RM {kg(p.e1rm)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Trainierte Muskeln</h3>
      <BodyMap counts={counts} max={6} />
      <h3>Übungen</h3>
      <ul className="records summary-list">
        {[...byExercise.entries()].map(([name, xs]) => {
          const best = xs.reduce((a, b) => (estimate1RM(b.weight, b.reps) > estimate1RM(a.weight, a.reps) ? b : a));
          return (
            <li key={name}>
              <span>{name}</span>
              <strong>{xs.length} Sätze</strong>
              <span className="muted small">bester Satz {best.weight > 0 ? `${kg(best.weight)} × ${best.reps}` : `${best.reps} Wdh.`}</span>
            </li>
          );
        })}
      </ul>
      <HealthWorkoutButton sets={sets} date={date} minutes={minutes} />
      <button className="primary block" onClick={onClose}>
        Fertig
      </button>
    </Modal>
  );
}
