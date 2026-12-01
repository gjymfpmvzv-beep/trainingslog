import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db, patchDay, saveSettings } from './db';
import { addDays, formatDay, fromISO, todayISO } from './dates';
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
import type { Settings, StepEntry, WorkoutSet, WorkoutTemplate } from './types';
import { insights, isMonday, weekRecap, type WeekRecapData } from './insights';
import type { Imbalance, Stall } from './stats';
import { weekStart } from './stats';
import { daysToNextCheck } from './bodyAnalysis';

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
  const week = weekNumber(today, settings.blockStart);
  const phase = phaseFor(week, settings.blockStart);
  const tomorrow = addDays(today, 1);
  const tomorrowDay = useLiveQuery(() => db.days.get(tomorrow), [tomorrow]);
  const tomorrowTpl = templateForDay(tomorrow, tomorrowDay, settings.schedule, templates);
  const allSets = useLiveQuery(() => db.sets.toArray(), [], [] as WorkoutSet[]);
  const weights = useLiveQuery(async () => (await db.body.toArray()).flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : [])), [], [] as { date: string; weight: number }[]);
  const steps = useLiveQuery(() => db.steps.toArray(), [], [] as StepEntry[]);
  const hasHistory = allSets.some((s) => s.done && s.date < today);
  const planned = Object.values(settings.schedule).filter(Boolean).length || 4;
  const monday = isMonday(today);
  const recap = useMemo(() => weekRecap(allSets, weights, steps, today), [allSets, weights, steps, today]);
  const hints = useMemo(() => (monday ? insights(allSets, templates, today) : { imbalances: [], stalls: [] }), [monday, allSets, templates, today]);
  const minutes = Math.round(exercises.reduce((t, e) => t + e.sets * (e.restSec + 45), 0) / 60 / 5) * 5;
  const started = day?.startedAt;
  const ended = day?.endedAt;
  const now = useNow(Boolean(started && !ended));

  const weighed = body?.weight !== undefined;
  const due = checkinsLoaded !== undefined && checkinDue(lastCheckin, today, settings.checkinDay);
  const backup = backupDue(settings.lastExport, today, Boolean(hasData));
  const lastBodyCheck = useLiveQuery(() => db.bodychecks.orderBy('date').last(), []);
  const toCheck = daysToNextCheck(lastBodyCheck?.date, today);
  const checkDue = toCheck !== null && toCheck <= 0;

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

      {settings.focus !== 'ernaehrung' && (
        <>
      <Card tone="hero">
        <p className="eyebrow">{template ? phase.title : 'Erholung'}</p>
        <h2 className="hero-title">{template ? template.name : 'Ruhetag'}</h2>
        <p className="hero-sub">
          {template && !started && week < 1 && hasHistory
            ? phase.description
            : template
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
        <BlockAction week={week} hasHistory={hasHistory} />
      </Card>

      <p className="tomorrow">
        <Icon name="calendar" size={16} /> Morgen: {tomorrowTpl ? `${tomorrowTpl.name} · ${tomorrowTpl.exercises.length} Übungen` : 'Ruhetag'}
      </p>

        </>
      )}

      {isMonday(today) && recap.trainings + recap.sets > 0 && <WeekRecapCard r={recap} hints={hints} planned={planned} />}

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
          {checkDue && (
            <li>
              <span className="task-icon">
                <Icon name="user" size={20} />
              </span>
              <button className="task-btn" onClick={() => (location.hash = '#fortschritt')}>
                Körpercheck fällig: Fotos und Analyse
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

      {settings.focus !== 'training' && (
        <div id="woche">
          <WeekScreen settings={settings} />
        </div>
      )}
    </>
  );
}

/** Block starten, wenn er noch nicht läuft (trotz Trainings) oder abgeschlossen ist. */
export function BlockAction({ week, hasHistory }: { week: number; hasHistory: boolean }) {
  const today = todayISO();
  if (!((week < 1 && hasHistory) || week > 12)) return null;
  const start = async () => {
    await saveSettings({ blockStart: weekStart(today) });
    toast('12-Wochen-Block gestartet: Woche 1');
  };
  return (
    <button className="hero-link" onClick={start}>
      {week > 12 ? 'Block abgeschlossen · neuen Block starten' : 'Block schon jetzt starten'}
    </button>
  );
}

const shortDate = (d: string) => fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });

/** Montags: Rückblick auf die letzte Woche mit den wichtigsten Hinweisen. */
function WeekRecapCard({ r, hints, planned }: { r: WeekRecapData; hints: { imbalances: Imbalance[]; stalls: Stall[] }; planned: number }) {
  const diff = r.volumePrev ? Math.round(((r.volume - r.volumePrev) / r.volumePrev) * 100) : null;
  return (
    <Card title="Deine Woche" icon="flag" action={<span className="muted small">{shortDate(r.from)} – {shortDate(r.to)}</span>}>
      <div className="stats">
        <div className="stat">
          <span className="muted">Trainings</span>
          <strong>
            {r.trainings} / {planned}
          </strong>
        </div>
        <div className="stat">
          <span className="muted">Volumen</span>
          <strong>{fmt(r.volume / 1000, 1)} t</strong>
          {diff !== null && <span className="muted small">{`${diff >= 0 ? '+' : '−'}${Math.abs(diff)} % zur Vorwoche`}</span>}
        </div>
        <div className="stat">
          <span className="muted">Bestleistungen</span>
          <strong>{r.prs}</strong>
        </div>
        <div className="stat">
          <span className="muted">Gewicht</span>
          <strong>{r.trend === null ? '–' : `${r.trend >= 0 ? '+' : '−'}${fmt(Math.abs(r.trend), 2)} kg`}</strong>
          {r.trend !== null && <span className="muted small">Trend pro Woche</span>}
        </div>
      </div>
      {r.avgSteps !== null && <p className="muted small">Ø {fmt(r.avgSteps)} Schritte pro Tag.</p>}
      {(hints.imbalances[0] || hints.stalls[0]) && (
        <ul className="hint-list">
          {hints.imbalances.slice(0, 1).map((h) => (
            <li key={h.group}>
              <strong>
                {h.group} kommt zu kurz ({fmt(h.share)} %)
              </strong>
              <span className="muted small">{h.suggestion}</span>
            </li>
          ))}
          {hints.stalls.slice(0, 1).map((h) => (
            <li key={h.exercise}>
              <strong>
                {h.exercise}: seit {h.weeks} Wochen kein neuer Bestwert
              </strong>
              <span className="muted small">Mehr dazu unter Fortschritt → Statistik → Hinweise.</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
