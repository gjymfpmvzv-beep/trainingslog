import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { lastSession, phaseFor, progressionHint, weekNumber } from '../domain/calc';
import { formatDay, fromISO, todayISO } from '../domain/dates';
import { TEMPLATES, WEEK_SCHEDULE } from '../domain/plan';
import type { Settings } from '../domain/types';
import { Card, Upcoming, fmt } from '../ui/components';

export function TrainingScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const sets = useLiveQuery(() => db.sets.toArray(), [], []);
  const dayInfo = useLiveQuery(() => db.days.get(today), [today]);

  const templateId = dayInfo ? dayInfo.templateId : (WEEK_SCHEDULE[fromISO(today).getDay()] ?? null);
  const template = templateId ? TEMPLATES[templateId] : null;
  const phase = phaseFor(weekNumber(today, settings.blockStart), settings.blockStart);

  return (
    <>
      <header className="screen-head">
        <span className="muted">{formatDay(today)}</span>
      </header>
      <Card tone="hero">
        <p className="eyebrow">{phase.title}</p>
        <h1>{template ? template.name : 'Ruhetag'}</h1>
        <p className="hero-sub">{phase.description}</p>
      </Card>

      <Upcoming>Sätze abhaken, Pausen-Timer und Übungstausch kommen in Phase 2. Bis dahin weiter in der alten Version loggen.</Upcoming>

      {template ? (
        <Card title="Heute geplant">
          <ul className="exercise-list">
            {template.exercises.map((ex) => {
              const target = phase.targetSets(ex.sets);
              const last = lastSession(sets, ex.name, today);
              return (
                <li key={ex.name}>
                  <div className="row-between">
                    <strong>{ex.name}</strong>
                    <span className="tag">
                      {target} × {ex.reps[0] === ex.reps[1] ? ex.reps[0] : `${ex.reps[0]}–${ex.reps[1]}`}
                    </span>
                  </div>
                  {last && (
                    <p className="muted">
                      Letztes Mal: {last.sets.map((s) => `${fmt(s.weight, 1)}×${s.reps}`).join(', ')}
                    </p>
                  )}
                  <p className="hint">{progressionHint(last?.sets ?? [], ex.reps, target)}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <Card title="Heute erholen">
          <p>Plan: Mo Oberkörper A · Di Unterkörper A · Do Oberkörper B · Fr Unterkörper B.</p>
          <p className="muted">Ein Spaziergang von 30–45 Minuten hilft der Regeneration.</p>
        </Card>
      )}
    </>
  );
}
