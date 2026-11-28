import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { weeklyTrend, weightTrend } from './calc';
import { formatDay, todayISO } from './dates';
import { BodyView } from './BodyView';
import { CalendarView } from './CalendarView';
import { LibraryView } from './LibraryView';
import { BodyCheck, Deficits } from './CameraTools';
import { RecordsList, StatsView } from './StatsView';
import { TechniqueSheet } from './ExerciseSheets';
import { MEASURE_KEYS, MEASURE_LABELS, type BodyEntry, type DayInfo, type Settings, type WorkoutSet, type WorkoutTemplate } from './types';
import { Card, EmptyState, Stat, fmt } from './components';
import { WeightChart } from './WeightChart';

const VIEWS = [
  { id: 'overview', label: 'Übersicht' },
  { id: 'stats', label: 'Statistik' },
  { id: 'exercises', label: 'Übungen' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

export function ProgressScreen({ settings }: { settings: Settings }) {
  const [view, setView] = useState<ViewId>('overview');
  const today = todayISO();
  const sets = useLiveQuery(() => db.sets.toArray(), [], [] as WorkoutSet[]);
  const templates = useLiveQuery(() => db.templates.toArray(), [], [] as WorkoutTemplate[]);
  const days = useLiveQuery(() => db.days.toArray(), [], [] as DayInfo[]);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Fortschritt</h1>
      </header>
      <nav className="segmented seg-nav" aria-label="Fortschritt">
        {VIEWS.map((v) => (
          <button key={v.id} role="radio" aria-checked={view === v.id} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </nav>
      {view === 'overview' && (
        <>
          <Overview onMeasure={() => document.getElementById('koerper')?.scrollIntoView({ behavior: 'smooth' })} />
          <div id="koerper">
            <BodyView />
          </div>
          <details className="lab">
            <summary>KI-Kamera (experimentell)</summary>
            <p className="muted small">Grobe Schätzungen aus Fotos. Ersetzt keine Messung mit Maßband und Waage.</p>
            <BodyCheck />
            <Deficits sets={sets} templates={templates} />
          </details>
        </>
      )}
      {view === 'stats' && (
        <>
          <StatsView sets={sets} templates={templates} today={today} settings={settings} />
          <CalendarView sets={sets} days={days} templates={templates} settings={settings} today={today} />
        </>
      )}
      {view === 'exercises' && (
        <>
          <Card title="Deine Rekorde" icon="trophy">
            <RecordsList sets={sets} onOpen={setOpen} />
          </Card>
          <LibraryView />
        </>
      )}
      {open && <TechniqueSheet name={open} search={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Overview({ onMeasure }: { onMeasure: () => void }) {
  const body = useLiveQuery(() => db.body.orderBy('date').toArray(), [], [] as BodyEntry[]);

  const weights = body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const trend = weightTrend(weights);
  const latest = trend[trend.length - 1];
  const weekly = weeklyTrend(weights, todayISO());
  const latestMeasures = [...body].reverse().find((b) => Object.keys(b.measures).length);

  return (
    <>
      {latest ? (
        <Card tone="hero">
          <p className="eyebrow">Gewichtstrend</p>
          <h2 className="hero-title">{fmt(latest.trend, 1)} kg</h2>
          <p className="hero-sub">
            Letzte Messung {fmt(latest.weight, 1)} kg am {formatDay(latest.date)}
            {weekly !== null && ` · Trend ${weekly >= 0 ? '+' : ''}${fmt(weekly, 2)} kg/Woche`}
          </p>
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon="scale"
            title="Noch kein Gewicht"
            text="Wiege dich morgens nach der Toilette. Ab zwei Messungen siehst du deinen Trend."
            action={
              <button className="primary" onClick={onMeasure}>
                Gewicht eintragen
              </button>
            }
          />
        </Card>
      )}
      {latest && (
        <Card title="Gewichtsverlauf" icon="scale">
          <WeightChart points={trend} />
          <button className="secondary block" onClick={onMeasure}>
            Gewicht, Maße oder Foto eintragen
          </button>
        </Card>
      )}
      <Card title="Körpermaße" icon="user">
        {latestMeasures ? (
          <div className="stats">
            {MEASURE_KEYS.map((k) => (
              <Stat key={k} label={MEASURE_LABELS[k]} value={latestMeasures.measures[k] ? `${fmt(latestMeasures.measures[k], 1)} cm` : '–'} />
            ))}
          </div>
        ) : (
          <p className="muted">Noch keine Maße. Taille und Oberarm alle 2–4 Wochen messen reicht.</p>
        )}
      </Card>
    </>
  );
}
