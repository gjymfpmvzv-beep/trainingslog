import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, saveSettings } from './db';
import { todayISO } from './dates';
import { goalOffset } from './energy';
import { WEEKDAY_NAMES, buildIcs, type ReminderOptions } from './reminders';
import { toast } from './toast';
import type { Goal, Settings, WorkoutTemplate } from './types';
import { Card, fmt } from './components';

const ACTIVITY: [number, string][] = [
  [1.2, 'Kaum aktiv (Büro, kaum Schritte)'],
  [1.375, 'Leicht aktiv'],
  [1.55, 'Mittel (4× Training, Alltag normal)'],
  [1.725, 'Sehr aktiv (körperliche Arbeit)'],
  [1.9, 'Extrem aktiv'],
];
const RATES: Record<Goal, number[]> = { gain: [0.1, 0.2, 0.25, 0.3], maintain: [0], cut: [0.25, 0.5, 0.75] };
const GOALS: [Goal, string][] = [
  ['gain', 'Aufbau'],
  ['maintain', 'Halten'],
  ['cut', 'Definition'],
];

/** Profil und Ziel: Grundlage für Startschätzung und Check-in. */
export function ProfileCard({ settings }: { settings: Settings }) {
  const num = (v: string) => Number.parseFloat(v.replace(',', '.'));
  const commit = (key: 'birthYear' | 'heightCm', min: number, max: number) => (e: { target: { value: string } }) => {
    const v = Math.round(num(e.target.value));
    if (Number.isFinite(v) && v >= min && v <= max && v !== settings[key]) void saveSettings({ [key]: v });
  };
  return (
    <Card title="Profil und Ziel">
      <div className="segmented" role="radiogroup" aria-label="Ziel">
        {GOALS.map(([g, label]) => (
          <button
            key={g}
            role="radio"
            aria-checked={settings.goal === g}
            onClick={() => saveSettings({ goal: g, rate: RATES[g].includes(settings.rate) ? settings.rate : (RATES[g][g === 'gain' ? 2 : 0] ?? 0) })}
          >
            {label}
          </button>
        ))}
      </div>
      {settings.goal !== 'maintain' && (
        <label>
          Tempo
          <select value={settings.rate} onChange={(e) => saveSettings({ rate: Number(e.target.value) })}>
            {RATES[settings.goal].map((r) => (
              <option key={r} value={r}>
                {fmt(r, 2)} kg pro Woche ({goalOffset(settings.goal, r) > 0 ? '+' : ''}
                {fmt(goalOffset(settings.goal, r))} kcal/Tag)
              </option>
            ))}
          </select>
        </label>
      )}
      {settings.goal === 'gain' && <p className="muted small">Für Muskelaufbau gelten 0,1–0,3 kg pro Woche als sinnvoll; schneller heißt meist mehr Fett.</p>}
      <div className="macro-grid">
        <label>
          Geschlecht
          <select value={settings.sex} onChange={(e) => saveSettings({ sex: e.target.value === 'f' ? 'f' : 'm' })}>
            <option value="m">männlich</option>
            <option value="f">weiblich</option>
          </select>
        </label>
        <label>
          Geburtsjahr
          <input inputMode="numeric" defaultValue={settings.birthYear} onBlur={commit('birthYear', 1920, 2015)} />
        </label>
        <label>
          Größe (cm)
          <input inputMode="numeric" defaultValue={settings.heightCm} onBlur={commit('heightCm', 120, 230)} />
        </label>
        <label>
          Check-in-Tag
          <select value={settings.checkinDay} onChange={(e) => saveSettings({ checkinDay: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <option key={d} value={d}>
                {WEEKDAY_NAMES[d]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Aktivität außerhalb des Trainings
        <select value={settings.activity} onChange={(e) => saveSettings({ activity: Number(e.target.value) })}>
          {ACTIVITY.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="muted small">Das Profil liefert nur die Startschätzung. Danach lernt der Wochen-Check-in aus deinem Gewichtstrend und deinem Essen.</p>
    </Card>
  );
}

/** Erinnerungen über den iPhone-Kalender. */
export function ReminderCard({ settings }: { settings: Settings }) {
  const templates = useLiveQuery(() => db.templates.toArray(), [], [] as WorkoutTemplate[]);
  const [opts, setOpts] = useState<ReminderOptions>({ weigh: true, training: true, checkin: true });
  const any = opts.weigh || opts.training || opts.checkin;

  const download = () => {
    const ics = buildIcs(settings, templates, todayISO(), opts);
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'trainingslog-erinnerungen.ics' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Kalenderdatei erstellt');
  };

  const toggle = (k: keyof ReminderOptions) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  return (
    <Card title="Erinnerungen">
      <p className="muted small">
        Eine Web-App kann auf dem iPhone ohne Server keine verlässlichen Benachrichtigungen planen. Darum kommen die Erinnerungen in deinen Kalender – mit
        Hinweiston, ganz ohne Konto.
      </p>
      <label className="check-row">
        <input type="checkbox" checked={opts.weigh} onChange={() => toggle('weigh')} /> Täglich wiegen um
        <input type="time" value={settings.remindWeigh} onChange={(e) => e.target.value && saveSettings({ remindWeigh: e.target.value })} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={opts.training} onChange={() => toggle('training')} /> Trainingstage laut Wochenplan um
        <input type="time" value={settings.remindTraining} onChange={(e) => e.target.value && saveSettings({ remindTraining: e.target.value })} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={opts.checkin} onChange={() => toggle('checkin')} /> Wochen-Check-in ({WEEKDAY_NAMES[settings.checkinDay]}, 9:00)
      </label>
      <button className="primary block" disabled={!any} onClick={download}>
        Zum Kalender hinzufügen
      </button>
      <p className="muted small">
        Nach dem Tippen „Alle hinzufügen“ wählen. Änderst du später den Wochenplan, alte Termine im Kalender löschen und neu hinzufügen.
      </p>
    </Card>
  );
}
