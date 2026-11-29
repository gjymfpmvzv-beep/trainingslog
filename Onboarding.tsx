import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, saveSettings } from './db';
import { formatDay, todayISO } from './dates';
import { goalOffset } from './energy';
import { WEEKDAY_NAMES } from './reminders';
import { DEFAULT_DAYS, nextMonday, scheduleFor, suggestTargets, type SetupInput } from './setup';
import type { Goal, Settings, WorkoutTemplate } from './types';
import { Card, Stat, fmt } from './components';
import { INTRO_VERSION } from './Intro';

const GOALS: [Goal, string, string][] = [
  ['gain', 'Muskeln aufbauen', 'Leichter Überschuss, 0,1–0,3 kg pro Woche'],
  ['maintain', 'Gewicht halten', 'Kraft und Form verbessern'],
  ['cut', 'Fett verlieren', 'Defizit, Muskeln möglichst halten'],
];
const RATE: Record<Goal, number> = { gain: 0.25, maintain: 0, cut: 0.5 };
const ACTIVITY: [number, string][] = [
  [1.2, 'Kaum aktiv – Büro, wenig Schritte'],
  [1.375, 'Leicht aktiv – etwas Bewegung im Alltag'],
  [1.55, 'Mittel – Training plus normaler Alltag'],
  [1.725, 'Sehr aktiv – körperliche Arbeit'],
];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Ersteinrichtung in vier kurzen Schritten. Alles lässt sich später unter „Mehr“ ändern. */
export function Onboarding({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const today = todayISO();
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray(), [], [] as WorkoutTemplate[]);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<SetupInput & { weightText: string }>({
    goal: settings.goal,
    rate: settings.rate,
    sex: settings.sex,
    birthYear: settings.birthYear,
    heightCm: settings.heightCm,
    weight: 0,
    weightText: '',
    activity: settings.activity,
  });
  const [days, setDays] = useState<number[]>(DEFAULT_DAYS[4] ?? [1, 2, 4, 5]);
  const [blockStart, setBlockStart] = useState(nextMonday(today));

  const weight = Number.parseFloat(input.weightText.replace(',', '.'));
  const weightOk = Number.isFinite(weight) && weight >= 35 && weight <= 300;
  const profileOk = weightOk && input.birthYear >= 1930 && input.birthYear <= 2012 && input.heightCm >= 130 && input.heightCm <= 230;
  const targets = weightOk ? suggestTargets({ ...input, weight }, today) : null;

  const skip = async () => {
    await saveSettings({ onboarded: true, introSeen: INTRO_VERSION });
    onDone();
  };

  const finish = async () => {
    if (!targets) return;
    await saveSettings({
      ...targets,
      goal: input.goal,
      rate: input.rate,
      sex: input.sex,
      birthYear: input.birthYear,
      heightCm: input.heightCm,
      activity: input.activity,
      schedule: scheduleFor(days, templates.map((t) => t.id)),
      blockStart,
      onboarded: true,
      introSeen: INTRO_VERSION,
    });
    const cur = await db.body.get(today);
    await db.body.put({ date: today, weight, measures: cur?.measures ?? {} });
    onDone();
  };

  const toggleDay = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const numInput = (key: 'birthYear' | 'heightCm') => ({
    inputMode: 'numeric' as const,
    defaultValue: String(input[key]),
    onChange: (e: { target: { value: string } }) => {
      const v = Number.parseInt(e.target.value, 10);
      if (Number.isFinite(v)) setInput((x) => ({ ...x, [key]: v }));
    },
  });

  const steps = ['Willkommen', 'Ziel', 'Über dich', 'Training', 'Deine Startwerte'];

  return (
    <div className="onboarding">
      <p className="eyebrow">
        Schritt {step + 1} von {steps.length}
      </p>
      <h1>{steps[step]}</h1>
      <div className="ob-progress" aria-hidden="true">
        <i style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>

      {step === 0 && (
        <Card>
          <p>In einer Minute eingerichtet: Ziel, ein paar Angaben zu dir, deine Trainingstage.</p>
          <p className="muted">Alles bleibt auf deinem Gerät. Kein Konto, keine Werbung, keine Tracker.</p>
          <button className="primary block" onClick={() => setStep(1)}>
            Los geht’s
          </button>
          <button className="block" onClick={skip}>
            Überspringen
          </button>
        </Card>
      )}

      {step === 1 && (
        <Card>
          <div className="button-col" role="radiogroup" aria-label="Ziel">
            {GOALS.map(([g, title, sub]) => (
              <button key={g} role="radio" aria-checked={input.goal === g} className="choice" onClick={() => setInput((x) => ({ ...x, goal: g, rate: RATE[g] }))}>
                <strong>{title}</strong>
                <span className="muted small">{sub}</span>
              </button>
            ))}
          </div>
          {input.goal !== 'maintain' && (
            <p className="muted small">
              Tempo: {fmt(input.rate, 2)} kg pro Woche ({goalOffset(input.goal, input.rate) > 0 ? '+' : ''}
              {fmt(goalOffset(input.goal, input.rate))} kcal am Tag). Änderbar unter Mehr → Profil.
            </p>
          )}
          <Nav back={() => setStep(0)} next={() => setStep(2)} />
        </Card>
      )}

      {step === 2 && (
        <Card>
          <div className="segmented two" role="radiogroup" aria-label="Geschlecht">
            {(['m', 'f'] as const).map((s) => (
              <button key={s} role="radio" aria-checked={input.sex === s} onClick={() => setInput((x) => ({ ...x, sex: s }))}>
                {s === 'm' ? 'Männlich' : 'Weiblich'}
              </button>
            ))}
          </div>
          <div className="macro-grid">
            <label>
              Gewicht heute (kg)
              <input inputMode="decimal" value={input.weightText} placeholder="z. B. 88" onChange={(e) => setInput((x) => ({ ...x, weightText: e.target.value }))} autoFocus />
            </label>
            <label>
              Größe (cm)
              <input {...numInput('heightCm')} />
            </label>
            <label>
              Geburtsjahr
              <input {...numInput('birthYear')} />
            </label>
          </div>
          <label>
            Alltag außerhalb des Trainings
            <select value={input.activity} onChange={(e) => setInput((x) => ({ ...x, activity: Number(e.target.value) }))}>
              {ACTIVITY.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <Nav back={() => setStep(1)} next={() => setStep(3)} disabled={!profileOk} />
        </Card>
      )}

      {step === 3 && (
        <Card>
          <p className="muted small">Wie oft trainierst du pro Woche?</p>
          <div className="chips" role="group" aria-label="Trainings pro Woche">
            {[2, 3, 4, 5, 6].map((n) => (
              <button key={n} className="chip" aria-pressed={days.length === n} onClick={() => setDays(DEFAULT_DAYS[n] ?? [])}>
                {n}×
              </button>
            ))}
          </div>
          <p className="muted small">An welchen Tagen?</p>
          <div className="day-strip" role="group" aria-label="Trainingstage">
            {WEEK_ORDER.map((d) => (
              <button key={d} aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>
                {WEEKDAY_NAMES[d]!.slice(0, 2)}
              </button>
            ))}
          </div>
          <p className="muted small">
            Die Einheiten {templates.map((t) => t.name).join(', ')} werden der Reihe nach verteilt. Im Plan-Editor kannst du alles ändern.
          </p>
          <label>
            Start deines 12-Wochen-Blocks
            <input type="date" value={blockStart} onChange={(e) => e.target.value && setBlockStart(e.target.value)} />
          </label>
          <p className="muted small">Die ersten zwei Wochen sind bewusst leichter: Wiedereinstieg nach Pausen, Technik vor Gewicht.</p>
          <Nav back={() => setStep(2)} next={() => setStep(4)} disabled={!days.length} />
        </Card>
      )}

      {step === 4 && targets && (
        <Card>
          <div className="stats">
            <Stat label="Kalorien" value={`${fmt(targets.kcal)} kcal`} />
            <Stat label="Protein" value={`${fmt(targets.protein)} g`} />
            <Stat label="Kohlenhydrate" value={`${fmt(targets.carbs)} g`} />
            <Stat label="Fett" value={`${fmt(targets.fat)} g`} />
          </div>
          <p className="muted small">
            Das ist eine Startschätzung aus einer Formel. Der Wochen-Check-in passt sie mit deinem echten Gewichtsverlauf an – meist sind nach 2–3 Wochen
            die Zahlen genau.
          </p>
          <p className="muted small">
            Training an: {WEEK_ORDER.filter((d) => days.includes(d)).map((d) => WEEKDAY_NAMES[d]).join(', ')} · Block ab {formatDay(blockStart)}
          </p>
          <button className="primary block" onClick={finish}>
            Fertig – los geht’s
          </button>
          <button className="block" onClick={() => setStep(3)}>
            Zurück
          </button>
        </Card>
      )}
    </div>
  );
}

function Nav({ back, next, disabled }: { back: () => void; next: () => void; disabled?: boolean }) {
  return (
    <div className="ob-nav">
      <button onClick={back}>Zurück</button>
      <button className="primary" disabled={disabled} onClick={next}>
        Weiter
      </button>
    </div>
  );
}
