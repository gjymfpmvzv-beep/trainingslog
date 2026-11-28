import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { bestSets, weightTrend } from './calc';
import { formatDay, todayISO } from './dates';
import { BodyView } from './BodyView';
import { CalendarView } from './CalendarView';
import { LibraryView } from './LibraryView';
import { BodyCheck, Deficits, FormCheck } from './CameraTools';
import { StatsView, StrengthHistory } from './StatsView';
import { Modal } from './Modal';
import { MEASURE_KEYS, MEASURE_LABELS, type BodyEntry, type DayInfo, type Settings, type WorkoutSet, type WorkoutTemplate } from './types';
import { Card, Empty, Stat, fmt } from './components';
import { WeightChart } from './WeightChart';
import { StepsCard } from './Steps';

const VIEWS = [
  { id: 'overview', label: 'Übersicht' },
  { id: 'stats', label: 'Statistik' },
  { id: 'calendar', label: 'Kalender' },
  { id: 'body', label: 'Körper' },
  { id: 'library', label: 'Übungen' },
  { id: 'camera', label: 'KI-Kamera' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

export function ProgressScreen({ settings }: { settings: Settings }) {
  const [view, setView] = useState<ViewId>('overview');
  const today = todayISO();
  const sets = useLiveQuery(() => db.sets.toArray(), [], [] as WorkoutSet[]);
  const templates = useLiveQuery(() => db.templates.toArray(), [], [] as WorkoutTemplate[]);
  const days = useLiveQuery(() => db.days.toArray(), [], [] as DayInfo[]);

  return (
    <>
      <nav className="subnav" aria-label="Fortschritt">
        {VIEWS.map((v) => (
          <button key={v.id} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </nav>
      {view === 'overview' && (
        <>
          <StepsCard settings={settings} />
          <Overview sets={sets} onMeasure={() => setView('body')} />
        </>
      )}
      {view === 'stats' && <StatsView sets={sets} templates={templates} today={today} settings={settings} />}
      {view === 'calendar' && <CalendarView sets={sets} days={days} templates={templates} settings={settings} today={today} />}
      {view === 'body' && <BodyView />}
      {view === 'library' && <LibraryView />}
      {view === 'camera' && (
        <>
          <BodyCheck />
          <Deficits sets={sets} templates={templates} />
          <FormCheck />
        </>
      )}
    </>
  );
}

function Overview({ sets, onMeasure }: { sets: WorkoutSet[]; onMeasure: () => void }) {
  const body = useLiveQuery(() => db.body.orderBy('date').toArray(), [], [] as BodyEntry[]);
  const [exercise, setExercise] = useState<string | null>(null);

  const weights = body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const trend = weightTrend(weights);
  const latest = trend[trend.length - 1];
  const latestMeasures = [...body].reverse().find((b) => Object.keys(b.measures).length);
  const prs = bestSets(sets);

  return (
    <>
      <Card tone="hero">
        <p className="eyebrow">Gewichtstrend</p>
        <h1>{latest ? `${fmt(latest.trend, 1)} kg` : '–'}</h1>
        <p className="hero-sub">
          {latest ? `Letzte Messung ${fmt(latest.weight, 1)} kg am ${formatDay(latest.date)}` : 'Noch keine Messung'}
        </p>
      </Card>
      <Card title="Verlauf">
        <WeightChart points={trend} />
        <button className="block" onClick={onMeasure}>
          Gewicht, Maße oder Foto eintragen
        </button>
      </Card>
      <Card title="Körpermaße">
        {latestMeasures ? (
          <div className="stats">
            {MEASURE_KEYS.map((k) => (
              <Stat key={k} label={MEASURE_LABELS[k]} value={latestMeasures.measures[k] ? `${fmt(latestMeasures.measures[k], 1)} cm` : '–'} />
            ))}
          </div>
        ) : (
          <Empty>Noch keine Maße eingetragen.</Empty>
        )}
      </Card>
      <Card title="Bestleistungen">
        {prs.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Übung</th>
                  <th className="num">Bester Satz</th>
                  <th className="num">ca. 1RM</th>
                </tr>
              </thead>
              <tbody>
                {prs.map((p) => (
                  <tr key={p.exercise}>
                    <td>
                      <button className="link" onClick={() => setExercise(p.exercise)}>
                        {p.exercise}
                      </button>
                    </td>
                    <td className="num">
                      {fmt(p.set.weight, 1)}×{p.set.reps}
                    </td>
                    <td className="num">{fmt(p.e1rm, 1)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Erscheint nach dem ersten Training.</Empty>
        )}
      </Card>
      {prs.length > 0 && <p className="muted small">Tippe eine Übung an, um den Kraftverlauf zu sehen.</p>}
      {exercise && (
        <Modal title={exercise} onClose={() => setExercise(null)}>
          <StrengthHistory sets={sets} exercise={exercise} />
        </Modal>
      )}
    </>
  );
}
