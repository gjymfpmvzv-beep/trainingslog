import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { applyImport, db, deleteAllData, demoCount, exportAll, loadDemo, removeDemo, saveSettings } from './db';
import { buildDemo } from './demo';
import { toast } from './toast';
import { carbsForTarget, kcalFromMacros } from './calc';
import { formatDay, todayISO } from './dates';
import { APP_VERSION, mealsCsv, saveFile, setsCsv } from './setup';
import { ImportError, parseImport } from './importParser';
import type { ProgressionMode, Settings, Theme } from './types';
import { HealthGuide } from './Steps';
import { restTimer } from './restTimer';
import { Card, fmt } from './components';
import { ProfileCard, ReminderCard } from './ProfileCards';
import { AiSetup } from './FoodPhoto';
import { ImportOtherApps } from './ImportOtherApps';

type Status = { kind: 'ok' | 'error'; text: string } | null;

export function SettingsScreen({
  settings,
  onEditPlan,
  onRestartSetup,
}: {
  settings: Settings;
  onEditPlan: () => void;
  onRestartSetup: () => void;
}) {
  const [form, setForm] = useState(settings);
  const [status, setStatus] = useState<Status>(null);
  const [paste, setPaste] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const counts = useLiveQuery(
    async () => ({ sets: await db.sets.count(), meals: await db.meals.count(), body: await db.body.count() }),
    [],
  );

  useEffect(() => setForm(settings), [settings]);

  const num = (v: string) => Number.parseFloat(v.replace(',', '.'));
  const field = (key: 'kcal' | 'protein' | 'carbs' | 'fat') => ({
    value: Number.isFinite(form[key]) ? String(form[key]) : '',
    inputMode: 'numeric' as const,
    onChange: (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: num(e.target.value) }),
  });

  const saveGoals = async (e: FormEvent) => {
    e.preventDefault();
    const values = [form.kcal, form.protein, form.carbs, form.fat];
    if (values.some((v) => !Number.isFinite(v) || v <= 0)) {
      setStatus({ kind: 'error', text: 'Bitte alle Ziele als positive Zahlen eintragen.' });
      return;
    }
    await saveSettings({ kcal: form.kcal, protein: form.protein, carbs: form.carbs, fat: form.fat, blockStart: form.blockStart });
    setStatus({ kind: 'ok', text: 'Ziele gespeichert.' });
  };

  const runImport = async (text: string) => {
    try {
      const bundle = parseImport(text);
      const r = await applyImport(bundle);
      const skipped = bundle.warnings.length ? ` ${bundle.warnings.length} ungültige Einträge übersprungen.` : '';
      setStatus({ kind: 'ok', text: `Import fertig: ${r.days} Tage, ${r.sets} Sätze, ${r.meals} Mahlzeiten.${skipped}` });
      setPaste('');
    } catch (err) {
      setStatus({ kind: 'error', text: err instanceof ImportError ? err.message : 'Import fehlgeschlagen.' });
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await runImport(await file.text());
  };

  const download = async () => {
    const result = await saveFile(`trainingslog-${todayISO()}.json`, await exportAll(), 'application/json');
    if (result === 'cancelled') return;
    await saveSettings({ lastExport: todayISO() });
    setStatus({ kind: 'ok', text: 'Export erstellt. Leg die Datei an einem sicheren Ort ab, z. B. in iCloud Drive.' });
  };

  const downloadCsv = async (kind: 'sets' | 'meals') => {
    const csv = kind === 'sets' ? setsCsv(await db.sets.toArray()) : mealsCsv(await db.meals.toArray());
    await saveFile(`trainingslog-${kind === 'sets' ? 'training' : 'ernaehrung'}-${todayISO()}.csv`, csv, 'text/csv');
  };

  const sumKcal = kcalFromMacros(form.protein || 0, form.carbs || 0, form.fat || 0);

  return (
    <div className="settings">
      <header className="page-head">
        <h1 className="page-title">Profil</h1>
      </header>
      {status && (
        <p className={`status ${status.kind}`} role="status">
          {status.text}
        </p>
      )}

      <Card title="Ziele" icon="flag">
        <form onSubmit={saveGoals} className="form-grid">
          <label>
            Kalorien
            <input {...field('kcal')} />
          </label>
          <label>
            Protein (g)
            <input {...field('protein')} />
          </label>
          <label>
            Kohlenhydrate (g)
            <input {...field('carbs')} />
          </label>
          <label>
            Fett (g)
            <input {...field('fat')} />
          </label>
          <label>
            Blockstart
            <input type="date" value={form.blockStart} onChange={(e) => setForm({ ...form, blockStart: e.target.value })} />
          </label>
          <p className="muted full">
            Makros ergeben {fmt(sumKcal)} kcal.{' '}
            {Math.abs(sumKcal - form.kcal) > 50 && (
              <button
                type="button"
                className="link"
                onClick={() => setForm({ ...form, carbs: carbsForTarget(form.kcal, form.protein, form.fat) })}
              >
                Kohlenhydrate anpassen
              </button>
            )}
          </p>
          <button className="primary full" type="submit">
            Speichern
          </button>
        </form>
      </Card>

      <ProfileCard settings={settings} />
      <ReminderCard settings={settings} />

      <TrainingOptions settings={settings} />
      <HealthCard />
      <Card title="KI-Foto (Essen)" icon="food">
        <AiSetup settings={settings} compact />
      </Card>

      <Card title="Trainingsplan" icon="dumbbell">
        <p className="muted">Einheiten, Übungen, Sätze, Wiederholungen, Pausen und Wochenplan anpassen.</p>
        <button className="primary" onClick={onEditPlan}>
          Trainingsplan bearbeiten
        </button>
      </Card>

      <Card title="Progression" icon="chart">
        <p className="muted">Wie die App dir sagt, wann du steigern sollst.</p>
        <div className="segmented two" role="radiogroup" aria-label="Progression">
          {(['reps', 'weight'] as ProgressionMode[]).map((m) => (
            <button key={m} role="radio" aria-checked={settings.progression === m} onClick={() => saveSettings({ progression: m })}>
              {{ reps: 'Wiederholungen zuerst', weight: 'Gewicht zuerst' }[m]}
            </button>
          ))}
        </div>
        <p className="muted">
          {settings.progression === 'reps'
            ? 'Erst bis zum oberen Ende des Wiederholungsbereichs, dann Gewicht erhöhen.'
            : 'Gewicht erhöhen, sobald alle Sätze das untere Ende schaffen.'}
        </p>
      </Card>

      <Card title="Darstellung" icon="gear">
        <div className="segmented" role="radiogroup" aria-label="Farbschema">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} role="radio" aria-checked={settings.theme === t} onClick={() => saveSettings({ theme: t })}>
              {{ system: 'System', light: 'Hell', dark: 'Dunkel' }[t]}
            </button>
          ))}
        </div>
        <p className="field-label">Bereiche</p>
        <div className="segmented" role="radiogroup" aria-label="Bereiche">
          {(['beides', 'training', 'ernaehrung'] as const).map((f) => (
            <button key={f} role="radio" aria-checked={(settings.focus ?? 'beides') === f} onClick={() => saveSettings({ focus: f })}>
              {{ beides: 'Beides', training: 'Nur Training', ernaehrung: 'Nur Essen' }[f]}
            </button>
          ))}
        </div>
        <p className="field-label">Ernährungsform</p>
        <div className="segmented two" role="radiogroup" aria-label="Ernährungsform">
          {(['alles', 'vegetarisch'] as const).map((d) => (
            <button key={d} role="radio" aria-checked={(settings.diet ?? 'alles') === d} onClick={() => saveSettings({ diet: d })}>
              {{ alles: 'Alles', vegetarisch: 'Vegetarisch' }[d]}
            </button>
          ))}
        </div>
        <p className="muted small">Vegetarisch setzt den Rezeptfilter automatisch. Ausgeblendete Bereiche behalten alle Daten.</p>
        <label>
          Neuer Tag beginnt um
          <select value={settings.dayStart ?? 0} onChange={(e) => saveSettings({ dayStart: Number(e.target.value) })}>
            {[0, 1, 2, 3, 4, 5].map((h) => (
              <option key={h} value={h}>
                {h === 0 ? '0 Uhr (Mitternacht)' : `${h} Uhr (für Nacht- und Schichtarbeit)`}
              </option>
            ))}
          </select>
        </label>
        <p className="field-label">Textgröße</p>
        <div className="segmented" role="radiogroup" aria-label="Textgröße">
          {([1, 1.12, 1.25] as const).map((z) => (
            <button key={z} role="radio" aria-checked={(settings.textScale ?? 1) === z} onClick={() => saveSettings({ textScale: z })}>
              {{ 1: 'Normal', 1.12: 'Groß', 1.25: 'Sehr groß' }[z]}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Daten" icon="shield">
        <p className="muted">
          Gespeichert auf diesem Gerät: {counts?.sets ?? 0} Sätze, {counts?.meals ?? 0} Mahlzeiten, {counts?.body ?? 0}{' '}
          Messungen. Exportiere regelmäßig als Sicherung.
        </p>
        <p className="muted small">
          {settings.lastExport ? `Letzte Sicherung: ${formatDay(settings.lastExport)}.` : 'Noch keine Sicherung gemacht.'} Safari kann Daten von Web-Apps löschen,
          wenn das iPhone wenig Speicher hat – eine Sicherung alle zwei Wochen schützt davor.
        </p>
        <div className="button-row">
          <button className="primary" onClick={download}>
            Sicherung exportieren
          </button>
          <label className="button">
            Datei importieren
            <input type="file" accept="application/json,.json,.txt" onChange={onFile} hidden />
          </label>
        </div>
        <div className="button-row">
          <button onClick={() => downloadCsv('sets')}>Training als CSV</button>
          <button onClick={() => downloadCsv('meals')}>Ernährung als CSV</button>
        </div>
        <label>
          Oder Export-Text einfügen (auch aus der alten Version)
          <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} />
        </label>
        <button disabled={!paste.trim()} onClick={() => runImport(paste)}>
          Text importieren
        </button>
        <ImportOtherApps />
      </Card>

      <DemoCard settings={settings} />
      <Card title="Einrichtung" icon="list">
        <p className="muted">Ziel, Startwerte und Trainingstage neu festlegen. Deine Daten bleiben erhalten.</p>
        <button onClick={onRestartSetup}>Einrichtung erneut starten</button>
      </Card>

      <Card title="Über die App" icon="user">
        <p className="muted small">
          Trainingslog · Version {APP_VERSION} · Daten nur auf diesem Gerät, keine Tracker, keine Werbung. Übungen: free-exercise-db (Public Domain).
          Lebensmittel: Open Food Facts (ODbL). Keine medizinische Beratung – bei Schmerzen oder Beschwerden bitte ärztlich abklären.
        </p>
      </Card>

      <Card title="Alle Daten löschen">
        {confirmDelete ? (
          <div className="button-row">
            <button
              className="danger"
              onClick={async () => {
                await deleteAllData();
                setConfirmDelete(false);
                setStatus({ kind: 'ok', text: 'Alle Daten gelöscht.' });
              }}
            >
              Ja, endgültig löschen
            </button>
            <button onClick={() => setConfirmDelete(false)}>Abbrechen</button>
          </div>
        ) : (
          <button className="danger-outline" onClick={() => setConfirmDelete(true)}>
            Alle Daten löschen …
          </button>
        )}
      </Card>
    </div>
  );
}

function HealthCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Apple Health" icon="heart">
      <p className="muted">Schritte holen und Trainings eintragen über die App „Kurzbefehle“.</p>
      <button className="secondary block" onClick={() => setOpen(true)}>
        Anleitung öffnen
      </button>
      {open && <HealthGuide onClose={() => setOpen(false)} />}
    </Card>
  );
}

function TrainingOptions({ settings }: { settings: Settings }) {
  const toggle = (key: 'warmup' | 'timerSound' | 'keepAwake' | 'showRir') => saveSettings({ [key]: !settings[key] });
  return (
    <Card title="Training" icon="dumbbell">
      <label className="switch-row">
        <span>
          <strong>Aufwärmsätze vorschlagen</strong>
          <span className="muted small">50 / 70 / 85 % vom Arbeitsgewicht, nur bei schwereren Übungen</span>
        </span>
        <input type="checkbox" role="switch" checked={settings.warmup} onChange={() => toggle('warmup')} />
      </label>
      <label className="switch-row">
        <span>
          <strong>Ton am Ende der Pause</strong>
          <span className="muted small">Nur wenn die App offen ist und der Lautlos-Schalter aus ist</span>
        </span>
        <input type="checkbox" role="switch" checked={settings.timerSound} onChange={() => toggle('timerSound')} />
      </label>
      <label className="switch-row">
        <span>
          <strong>Bildschirm anlassen</strong>
          <span className="muted small">Während ein Training läuft</span>
        </span>
        <input type="checkbox" role="switch" checked={settings.keepAwake} onChange={() => toggle('keepAwake')} />
      </label>
      <label className="switch-row">
        <span>
          <strong>RIR-Spalte zeigen</strong>
          <span className="muted small">Wiederholungen im Tank pro Satz eintragen (für Fortgeschrittene)</span>
        </span>
        <input type="checkbox" role="switch" checked={settings.showRir} onChange={() => toggle('showRir')} />
      </label>
      <button className="secondary block" onClick={() => restTimer.test()}>
        Ton testen
      </button>
      <p className="muted small">
        Vibration und Mitteilungen bei gesperrtem Bildschirm erlaubt Apple für Web-Apps nicht. Ton und „Bildschirm anlassen“ funktionieren, solange die App
        im Vordergrund ist.
      </p>
    </Card>
  );
}

function DemoCard({ settings }: { settings: Settings }) {
  const count = useLiveQuery(demoCount, [], 0);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      const templates = await db.templates.orderBy('order').toArray();
      await loadDemo(buildDemo({ today: todayISO(), templates, settings }));
      toast('6 Monate Demodaten geladen');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      const n = await removeDemo();
      toast(`${n} Demo-Einträge entfernt`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Demodaten (Simulation)" icon="play">
      <p className="muted">
        Füllt die App mit 6 Monaten fiktivem Alltag: Training nach deinem Plan, Gewicht, Maße, Essen, Schritte und Check-ins – inklusive Urlaub und
        Krankheitstagen. Deine echten Einträge bleiben unverändert und werden nie überschrieben.
      </p>
      {count > 0 ? (
        <div className="button-col">
          <button className="secondary" disabled={busy} onClick={load}>
            Neu erzeugen
          </button>
          <button className="danger-outline" disabled={busy} onClick={remove}>
            Demodaten entfernen
          </button>
        </div>
      ) : (
        <button className="primary block" disabled={busy} onClick={load}>
          {busy ? 'Wird erzeugt …' : '6 Monate Demodaten laden'}
        </button>
      )}
      <p className="muted small">Demodaten sind nicht in der Sicherung enthalten.</p>
    </Card>
  );
}
