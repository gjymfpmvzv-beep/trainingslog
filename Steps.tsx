import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, saveSettings } from './db';
import { addDays, fromISO, todayISO } from './dates';
import { Card, fmt } from './components';
import { Modal } from './Modal';
import { toast } from './toast';
import { STEPS_SHORTCUT, WORKOUT_SHORTCUT, parseStepsText, shortcutUrl, workoutMinutes } from './health';
import type { Settings, StepEntry, WorkoutSet } from './types';
import { Icon } from './icons';

async function saveSteps(entries: { date: string; steps: number }[], source: StepEntry['source']) {
  await db.steps.bulkPut(entries.map((e) => ({ ...e, source, updatedAt: Date.now() })));
}

/** Schritte-Karte: heute, Tagesziel, 7-Tage-Verlauf, Übernehmen aus Health (Kurzbefehl) oder von Hand. */
export function StepsCard({ settings }: { settings: Settings }) {
  const today = todayISO();
  const from = addDays(today, -6);
  const rows = useLiveQuery(() => db.steps.where('date').between(from, today, true, true).toArray(), [from, today], [] as StepEntry[]);
  const [manual, setManual] = useState(false);
  const [guide, setGuide] = useState(false);
  const [value, setValue] = useState('');
  const goal = settings.stepGoal || 8000;
  const byDate = new Map<string, number>(rows.map((r): [string, number] => [r.date, r.steps]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const todaySteps = byDate.get(today);
  const known = days.filter((d) => byDate.has(d));
  const avg = known.length ? Math.round(known.reduce((t, d) => t + byDate.get(d)!, 0) / known.length) : null;
  const max = Math.max(goal * 1.2, ...days.map((d) => byDate.get(d) ?? 0));

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = parseStepsText(text, today);
      if (!parsed.length) {
        toast('In der Zwischenablage stehen keine Schritte. Erst den Kurzbefehl ausführen.');
        return;
      }
      await saveSteps(parsed, 'health');
      toast(parsed.length === 1 ? `${fmt(parsed[0]!.steps)} Schritte übernommen` : `Schritte für ${parsed.length} Tage übernommen`);
    } catch {
      toast('Zwischenablage nicht lesbar. Bitte „Einfügen“ erlauben oder von Hand eintragen.');
    }
  };

  const saveManual = async () => {
    const parsed = parseStepsText(value, today);
    if (!parsed.length) {
      toast('Bitte eine Zahl eingeben');
      return;
    }
    await saveSteps(parsed, 'manual');
    setManual(false);
    setValue('');
    toast('Schritte gespeichert');
  };

  return (
    <Card title="Schritte" icon="steps">
      <div className="steps-head">
        <div>
          <strong className="big-number">{todaySteps !== undefined ? fmt(todaySteps) : '–'}</strong>
          <span className="muted"> / {fmt(goal)} heute</span>
        </div>
        {avg !== null && <span className="muted small">Ø {fmt(avg)} (7 Tage)</span>}
      </div>
      <div className="meter-track" aria-hidden="true">
        <i className={(todaySteps ?? 0) >= goal ? 'done' : ''} style={{ width: `${Math.min(100, ((todaySteps ?? 0) / goal) * 100)}%` }} />
      </div>
      {known.length === 0 && <p className="muted small">Noch keine Schritte. Hol sie aus Health oder trag sie von Hand ein.</p>}
      <svg className="steps-chart" viewBox="0 0 320 120" role="img" aria-label={`Schritte der letzten 7 Tage, Ziel ${fmt(goal)}`}>
        <line className="goal" x1={0} x2={320} y1={100 - (goal / max) * 90} y2={100 - (goal / max) * 90} />
        {days.map((d, i) => {
          const v = byDate.get(d);
          const h = v ? (v / max) * 90 : 0;
          return (
            <g key={d}>
              {v !== undefined && <rect className={v >= goal ? 'bar ok' : 'bar'} x={i * 46 + 8} y={100 - h} width={30} height={Math.max(2, h)} rx={5} />}
              <text x={i * 46 + 23} y={116} textAnchor="middle" className="axis">
                {fromISO(d).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="button-col">
        <a className="button" href={shortcutUrl(STEPS_SHORTCUT, today)}>
          1. Schritte aus Health holen
        </a>
        <button className="secondary" onClick={paste}>
          2. Hier einfügen
        </button>
      </div>
      <div className="button-row">
        <button className="link" onClick={() => setManual((v) => !v)}>
          Von Hand eintragen
        </button>
        <button className="link" onClick={() => setGuide(true)}>
          Einrichten (einmalig)
        </button>
      </div>
      {manual && (
        <div className="inline-form">
          <label>
            Schritte heute
            <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="z. B. 8500" />
          </label>
          <button className="primary" onClick={saveManual}>
            Speichern
          </button>
        </div>
      )}
      <label className="inline-label">
        Tagesziel
        <select value={goal} onChange={(e) => saveSettings({ stepGoal: Number(e.target.value) })}>
          {[5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000].map((g) => (
            <option key={g} value={g}>
              {fmt(g)}
            </option>
          ))}
        </select>
      </label>
      <p className="muted small">7.000–10.000 Schritte am Tag sind ein guter Richtwert für die Gesundheit; mehr Bewegung im Alltag erhöht auch deinen Verbrauch.</p>
      {guide && <HealthGuide onClose={() => setGuide(false)} />}
    </Card>
  );
}

/** Knopf nach dem Training: Workout über Kurzbefehl in Health eintragen. */
export function HealthWorkoutButton({ sets, date, minutes: fixed }: { sets: WorkoutSet[]; date: string; minutes?: number }) {
  const minutes = fixed && fixed > 0 ? Math.min(240, fixed) : workoutMinutes(sets, date);
  const [guide, setGuide] = useState(false);
  if (!minutes) return null;
  return (
    <div className="health-workout">
      <a className="button block" href={shortcutUrl(WORKOUT_SHORTCUT, String(minutes))}>
        <Icon name="heart" size={18} /> Als Workout in Health eintragen (~{minutes} Min.)
      </a>
      <button className="link" onClick={() => setGuide(true)}>
        Wie richte ich das ein?
      </button>
      {guide && <HealthGuide onClose={() => setGuide(false)} start="workout" />}
    </div>
  );
}

/** Schritt-für-Schritt-Anleitung für beide Kurzbefehle. */
export function HealthGuide({ onClose, start = 'steps' }: { onClose: () => void; start?: 'steps' | 'workout' }) {
  const [tab, setTab] = useState<'steps' | 'workout' | 'auto'>(start);
  return (
    <Modal title="Mit Apple Health verbinden" onClose={onClose}>
      <p className="muted small">
        Apple erlaubt Web-Apps keinen direkten Zugriff auf Health. Die App „Kurzbefehle“ (vorinstalliert) übernimmt die Verbindung. Du richtest das einmal ein. Die
        Namen der Aktionen können je nach iOS-Version leicht abweichen; nutze die Suche im Kurzbefehl-Editor.
      </p>
      <div className="segmented" role="radiogroup" aria-label="Anleitung">
        <button role="radio" aria-checked={tab === 'steps'} onClick={() => setTab('steps')}>
          Schritte
        </button>
        <button role="radio" aria-checked={tab === 'workout'} onClick={() => setTab('workout')}>
          Workout
        </button>
        <button role="radio" aria-checked={tab === 'auto'} onClick={() => setTab('auto')}>
          Automatisch
        </button>
      </div>
      {tab === 'steps' && (
        <ol className="howto">
          <li>App „Kurzbefehle“ öffnen → unten „Kurzbefehle“ → oben rechts „+“.</li>
          <li>
            Oben auf den Namen tippen und <strong>{STEPS_SHORTCUT}</strong> eingeben (genau so, mit Leerzeichen).
          </li>
          <li>
            Aktion suchen: <strong>„Health-Beispiele suchen“</strong> (engl. „Find Health Samples“). Typ: <strong>Schritte</strong>. Filter: „Startdatum“ → „ist heute“.
          </li>
          <li>
            Aktion <strong>„Statistiken berechnen“</strong> (engl. „Calculate Statistics“) → <strong>Summe</strong>.
          </li>
          <li>
            Aktion <strong>„In Zwischenablage kopieren“</strong> (engl. „Copy to Clipboard“).
          </li>
          <li>„Fertig“. Beim ersten Start fragt iOS, ob der Kurzbefehl Health lesen darf → „Erlauben“.</li>
          <li>Zurück in Trainingslog: „1. Schritte aus Health holen“ startet den Kurzbefehl, danach zurückwechseln und „2. Hier einfügen“ tippen.</li>
        </ol>
      )}
      {tab === 'workout' && (
        <ol className="howto">
          <li>
            In „Kurzbefehle“ einen neuen Kurzbefehl <strong>{WORKOUT_SHORTCUT}</strong> anlegen.
          </li>
          <li>
            Oben in den Einstellungen des Kurzbefehls (ⓘ) prüfen, dass er <strong>Eingaben</strong> annimmt (Text). Sonst die Aktion „Kurzbefehleingabe
            empfangen“ hinzufügen.
          </li>
          <li>
            Aktion <strong>„Zahlen aus Eingabe abrufen“</strong> (engl. „Get Numbers from Input“) mit der Kurzbefehleingabe.
          </li>
          <li>
            Aktion <strong>„Training protokollieren“</strong> (engl. „Log Workout“): Typ <strong>Traditionelles Krafttraining</strong>, Dauer = die Zahl aus Schritt 3, Einheit <strong>Minuten</strong>.
          </li>
          <li>„Fertig“, beim ersten Start Health-Zugriff erlauben.</li>
          <li>Nach dem Training in Trainingslog unten auf „Als Workout in Health eintragen“ tippen.</li>
        </ol>
      )}
      {tab === 'auto' && (
        <>
          <ol className="howto">
            <li>In „Kurzbefehle“ unten auf „Automation“ → „+“ → „Tageszeit“, z. B. 21:00, täglich.</li>
            <li>„Sofort ausführen“ wählen (sonst fragt iOS jedes Mal).</li>
            <li>
              Als Aktion „Kurzbefehl ausführen“ → <strong>{STEPS_SHORTCUT}</strong>.
            </li>
            <li>Ab dann liegen deine Schritte jeden Abend in der Zwischenablage. In Trainingslog reicht ein Tipp auf „2. Hier einfügen“.</li>
          </ol>
          <p className="hint">
            Ganz ohne Tippen geht es nur mit einer echten App aus dem App Store. Web-Apps dürfen die Zwischenablage nur nach einem Tipp lesen, und ein Link aus
            Kurzbefehle öffnet Safari, nicht die Home-Bildschirm-App.
          </p>
        </>
      )}
      <p className="muted small">Es werden nur Zahlen übertragen. Nichts verlässt dein iPhone.</p>
    </Modal>
  );
}
