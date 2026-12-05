import { useState, type ChangeEvent } from 'react';
import { db } from './db';
import { formatDay } from './dates';
import { toast } from './toast';
import { importWorkoutCsv, withoutDuplicates, WorkoutImportError, type WorkoutImport } from './workoutImport';

/** Trainingsverlauf aus Hevy oder Strong übernehmen: Datei wählen, Vorschau prüfen, importieren. */
export function ImportOtherApps() {
  const [text, setText] = useState<string | null>(null);
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [preview, setPreview] = useState<(WorkoutImport & { fresh: number }) | null>(null);
  const [error, setError] = useState('');

  const analyse = async (csv: string, u: 'kg' | 'lb') => {
    setError('');
    try {
      const r = importWorkoutCsv(csv, u);
      const fresh = withoutDuplicates(r.sets, await db.sets.toArray()).length;
      setPreview({ ...r, fresh });
    } catch (e) {
      setPreview(null);
      setError(e instanceof WorkoutImportError ? e.message : 'Die Datei konnte nicht gelesen werden.');
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const csv = await file.text();
    setText(csv);
    await analyse(csv, unit);
  };

  const run = async () => {
    if (!text) return;
    const r = importWorkoutCsv(text, unit);
    const add = withoutDuplicates(r.sets, await db.sets.toArray());
    await db.sets.bulkAdd(add);
    toast(`${add.length} Sätze aus ${r.source === 'hevy' ? 'Hevy' : 'Strong'} übernommen`);
    setPreview(null);
    setText(null);
  };

  const days = preview ? [...new Set(preview.sets.map((s) => s.date))].sort() : [];
  const renamed = preview ? Object.entries(preview.renamed) : [];

  return (
    <div className="import-other">
      <p className="field-label">Von Hevy oder Strong wechseln</p>
      <p className="muted small">In Hevy: Profil → Einstellungen → Daten exportieren. In Strong: Einstellungen → Daten exportieren. Die CSV-Datei hier wählen.</p>
      <label className="button">
        Hevy- oder Strong-Datei wählen
        <input type="file" accept=".csv,text/csv,text/plain" onChange={onFile} hidden />
      </label>
      {error && <p className="status error">{error}</p>}
      {preview && (
        <div className="import-preview" role="status">
          <p>
            <strong>{preview.source === 'hevy' ? 'Hevy' : 'Strong'}:</strong> {preview.sets.length} Sätze an {days.length} Tagen
            {days.length ? ` (${formatDay(days[0]!)} bis ${formatDay(days[days.length - 1]!)})` : ''}.
          </p>
          <p className="muted small">
            {preview.fresh} davon sind neu{preview.sets.length - preview.fresh ? `, ${preview.sets.length - preview.fresh} schon vorhanden` : ''}.
            {preview.skipped ? ` ${preview.skipped} Zeilen übersprungen (Aufwärmen, Pausen).` : ''}
          </p>
          {preview.source === 'strong' && (
            <label>
              Gewichte in der Strong-Datei
              <select
                value={unit}
                onChange={(e) => {
                  const u = e.target.value as 'kg' | 'lb';
                  setUnit(u);
                  if (text) void analyse(text, u);
                }}
              >
                <option value="kg">Kilogramm</option>
                <option value="lb">Pfund (wird umgerechnet)</option>
              </select>
            </label>
          )}
          {renamed.length > 0 && (
            <p className="muted small">
              Auf deine Übungen umbenannt: {renamed.slice(0, 6).map(([a, b]) => `${a} → ${b}`).join(', ')}
              {renamed.length > 6 ? ` und ${renamed.length - 6} weitere` : ''}.
            </p>
          )}
          <button className="primary block" disabled={!preview.fresh} onClick={run}>
            {preview.fresh} Sätze importieren
          </button>
        </div>
      )}
    </div>
  );
}
