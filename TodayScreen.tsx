import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, patchDay } from './db';
import { formatDay, todayISO } from './dates';
import { phaseFor, weekNumber } from './calc';
import { checkinDue } from './energy';
import { backupDue } from './setup';
import { Card, fmt } from './components';
import { Icon } from './icons';
import { toast } from './toast';
import { StepsCard } from './Steps';
import { WeekScreen } from './WeekScreen';
import { formatDuration, useNow } from './SessionSummary';
import { exercisesForDay, templateForDay } from './workout';
import type { Settings, WorkoutTemplate } from './types';

/** Startseite: Training des Tages, offene Aufgaben, Schritte und die Woche. */
export function TodayScreen({ settings, onTraining, onProfile }: { settings: Settings; onTraining: () => void; onProfile: () => void }) {
  const today = todayISO();
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray(), [], [] as WorkoutTemplate[]);
  const day = useLiveQuery(() => db.days.get(today), [today]);
  const body = useLiveQuery(() => db.body.get(today), [today]);
  const lastCheckin = useLiveQuery(() => db.checkins.orderBy('date').last(), []);
  const checkinsLoaded = useLiveQuery(() => db.checkins.count(), []);
  const hasData = useLiveQuery(async () => (await db.sets.count()) > 0, []);
  const [w, setW] = useState('');

  const template = templateForDay(today, day, settings.schedule, templates);
  const exercises = template ? exercisesForDay(template, day) : [];
  const phase = phaseFor(weekNumber(today, settings.blockStart), settings.blockStart);
  const minutes = Math.round(exercises.reduce((t, e) => t + e.sets * (e.restSec + 45), 0) / 60 / 5) * 5;
  const started = day?.startedAt;
  const ended = day?.endedAt;
  const now = useNow(Boolean(started && !ended));

  const weighed = body?.weight !== undefined;
  const due = checkinsLoaded !== undefined && checkinDue(lastCheckin, today, settings.checkinDay);
  const backup = backupDue(settings.lastExport, today, Boolean(hasData));

  const start = async () => {
    if (!started) await patchDay(today, { startedAt: Date.now(), endedAt: undefined }, template?.id ?? null);
    onTraining();
  };
  const saveWeight = async () => {
    const v = Number.parseFloat(w.replace(',', '.'));
    if (!Number.isFinite(v) || v < 20 || v > 400) return toast('Gewicht in kg eintragen');
    await db.body.put({ date: today, weight: v, measures: body?.measures ?? {} });
    setW('');
    toast(`${fmt(v, 1)} kg gespeichert`);
  };

  return (
    <>
      <header className="page-head">
        <p className="muted">{formatDay(today)}</p>
        <h1 className="page-title">Heute</h1>
      </header>

      <Card tone="hero">
        <p className="eyebrow">{template ? phase.title : 'Erholung'}</p>
        <h2 className="hero-title">{template ? template.name : 'Ruhetag'}</h2>
        <p className="hero-sub">
          {template
            ? started && ended
              ? `Erledigt in ${formatDuration(ended - started)}`
              : `${exercises.length} Übungen · ca. ${minutes} Min.`
            : 'Ein Spaziergang von 30–45 Minuten hilft der Regeneration.'}
        </p>
        <div className="session-bar">
          {template && !started && (
            <button className="hero-btn" onClick={start}>
              <Icon name="play" size={18} /> Training starten
            </button>
          )}
          {template && started && !ended && (
            <>
              <span className="session-time">
                <i className="dot-live" aria-hidden="true" /> {formatDuration(now - started)}
              </span>
              <button className="hero-btn" onClick={onTraining}>
                Weiter trainieren
              </button>
            </>
          )}
          {template && started && ended && (
            <button className="hero-btn ghost" onClick={onTraining}>
              Training ansehen
            </button>
          )}
          {!template && (
            <button className="hero-btn ghost" onClick={onTraining}>
              Trotzdem trainieren
            </button>
          )}
        </div>
      </Card>

      <Card title="Aufgaben" icon="list">
        <ul className="task-list">
          <li className={weighed ? 'done' : ''}>
            <span className="task-icon">
              <Icon name={weighed ? 'check' : 'scale'} size={20} />
            </span>
            {weighed ? (
              <span>Gewogen: {fmt(body?.weight, 1)} kg</span>
            ) : (
              <form
                className="task-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveWeight();
                }}
              >
                <input inputMode="decimal" placeholder="Gewicht heute (kg)" aria-label="Gewicht heute in kg" value={w} onChange={(e) => setW(e.target.value)} />
                <button type="submit" className="secondary" disabled={!w}>
                  Speichern
                </button>
              </form>
            )}
          </li>
          {due && (
            <li>
              <span className="task-icon">
                <Icon name="calendar" size={20} />
              </span>
              <button className="task-btn" onClick={() => document.getElementById('woche')?.scrollIntoView({ behavior: 'smooth' })}>
                Wochen-Check-in ist fällig
                <Icon name="chevron" size={18} />
              </button>
            </li>
          )}
          {backup && (
            <li>
              <span className="task-icon">
                <Icon name="shield" size={20} />
              </span>
              <button className="task-btn" onClick={onProfile}>
                Daten sichern (alle 14 Tage)
                <Icon name="chevron" size={18} />
              </button>
            </li>
          )}
        </ul>
        {weighed && !due && !backup && <p className="muted small">Alles erledigt für heute.</p>}
      </Card>

      <StepsCard settings={settings} />

      <div id="woche">
        <WeekScreen settings={settings} />
      </div>
    </>
  );
}
