import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { applyImport, db, deleteAllData, exportAll, saveSettings } from './db';
import { carbsForTarget, kcalFromMacros } from './calc';
import { todayISO } from './dates';
import { ImportError, parseImport } from './importParser';
import type { ProgressionMode, Settings, Theme } from './types';
import { Card, fmt } from './components';
import { ProfileCard, ReminderCard } from './ProfileCards';

type Status = { kind: 'ok' | 'error'; text: string } | null;

export function SettingsScreen({ settings, onEditPlan }: { settings: Settings; onEditPlan: () => void }) {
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
    const blob = new Blob([await exportAll()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `trainingslog-${todayISO()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus({ kind: 'ok', text: 'Export erstellt.' });
  };

  const sumKcal = kcalFromMacros(form.protein || 0, form.carbs || 0, form.fat || 0);

  return (
    <>
      {status && (
        <p className={`status ${status.kind}`} role="status">
          {status.text}
        </p>
      )}

      <Card title="Ziele">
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

      <Card title="Trainingsplan">
        <p className="muted">Einheiten, Übungen, Sätze, Wiederholungen, Pausen und Wochenplan anpassen.</p>
        <button className="primary" onClick={onEditPlan}>
          Trainingsplan bearbeiten
        </button>
      </Card>

      <Card title="Progression">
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

      <Card title="Darstellung">
        <div className="segmented" role="radiogroup" aria-label="Farbschema">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} role="radio" aria-checked={settings.theme === t} onClick={() => saveSettings({ theme: t })}>
              {{ system: 'System', light: 'Hell', dark: 'Dunkel' }[t]}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Daten">
        <p className="muted">
          Gespeichert auf diesem Gerät: {counts?.sets ?? 0} Sätze, {counts?.meals ?? 0} Mahlzeiten, {counts?.body ?? 0}{' '}
          Messungen. Exportiere regelmäßig als Sicherung.
        </p>
        <div className="button-row">
          <button onClick={download}>Exportieren</button>
          <label className="button">
            Datei importieren
            <input type="file" accept="application/json,.json,.txt" onChange={onFile} hidden />
          </label>
        </div>
        <label>
          Oder Export-Text einfügen (auch aus der alten Version)
          <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} />
        </label>
        <button disabled={!paste.trim()} onClick={() => runImport(paste)}>
          Text importieren
        </button>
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
    </>
  );
}
