import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, resetTemplates, saveSettings } from './db';
import { ExercisePicker } from './ExerciseSheets';
import { newExercise } from './plan';
import { toast } from './toast';
import { Card } from './components';
import { MUSCLE_LABELS, muscleFor } from './feedback';
import { MUSCLES, type Muscle, type Settings, type TemplateExercise, type WorkoutTemplate } from './types';
import { copyTemplate, formatSeconds, move, toggleSuperset } from './workout';

const WEEKDAYS: [string, string][] = [
  ['1', 'Montag'],
  ['2', 'Dienstag'],
  ['3', 'Mittwoch'],
  ['4', 'Donnerstag'],
  ['5', 'Freitag'],
  ['6', 'Samstag'],
  ['0', 'Sonntag'],
];

/** Plan-Editor: Wochenplan, Einheiten, Übungen, Hantel-Einstellungen. Alles wird sofort gespeichert. */
export function PlanEditor({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray(), [], [] as WorkoutTemplate[]);
  const [open, setOpen] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const addTemplate = async () => {
    const t: WorkoutTemplate = {
      id: `t-${Date.now().toString(36)}`,
      name: 'Neue Einheit',
      order: templates.length,
      exercises: [],
    };
    await db.templates.put(t);
    setOpen(t.id);
  };

  const removeTemplate = async (t: WorkoutTemplate) => {
    await db.templates.delete(t.id);
    const schedule = { ...settings.schedule };
    for (const k of Object.keys(schedule)) if (schedule[k] === t.id) schedule[k] = null;
    await saveSettings({ schedule });
    toast(`${t.name} gelöscht`);
  };

  const reorder = async (index: number, delta: -1 | 1) => {
    const list = move(templates, index, delta);
    await db.templates.bulkPut(list.map((t, i) => ({ ...t, order: i })));
  };

  return (
    <>
      <header className="page-head">
        <button className="pill back" onClick={onBack}>
          ‹ Training
        </button>
        <h1 className="page-title">Trainingsplan</h1>
      </header>

      <Card title="Wochenplan" icon="calendar">
        <div className="form-grid">
          {WEEKDAYS.map(([key, label]) => (
            <label key={key}>
              {label}
              <select
                value={settings.schedule[key] ?? ''}
                onChange={(e) => saveSettings({ schedule: { ...settings.schedule, [key]: e.target.value || null } })}
              >
                <option value="">Ruhetag</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </Card>

      <Card title="Einheiten" icon="list">
        <ul className="template-list">
          {templates.map((t, i) => (
            <li key={t.id}>
              <div className="row-between">
                <button className="link strong" onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id}>
                  {t.name} <span className="muted">· {t.exercises.length} Übungen</span>
                </button>
                <span className="mini-tools">
                  <button className="icon" aria-label={`${t.name} nach oben`} onClick={() => reorder(i, -1)}>
                    ↑
                  </button>
                  <button className="icon" aria-label={`${t.name} nach unten`} onClick={() => reorder(i, 1)}>
                    ↓
                  </button>
                </span>
              </div>
              {open === t.id && (
                <TemplateEditor
                  template={t}
                  onCopy={async () => {
                    const c = copyTemplate(t, templates.length);
                    await db.templates.put(c);
                    setOpen(c.id);
                  }}
                  onDelete={() => removeTemplate(t)}
                />
              )}
            </li>
          ))}
        </ul>
        <button className="primary" onClick={addTemplate}>
          + Neue Einheit
        </button>
      </Card>

      <Card title="Langhantel" icon="dumbbell">
        <div className="form-grid">
          <NumField label="Stange (kg)" value={settings.barWeight} min={0} max={50} step={0.5} onCommit={(v) => saveSettings({ barWeight: v })} />
          <label className="full">
            Scheiben (kg, mit Komma getrennt)
            <input
              defaultValue={settings.plates.join('; ').replace(/\./g, ',')}
              onBlur={(e) => {
                const plates = e.target.value
                  .split(/[;\s]+/)
                  .map((p) => Number.parseFloat(p.replace(',', '.')))
                  .filter((p) => Number.isFinite(p) && p > 0 && p <= 50);
                if (plates.length) void saveSettings({ plates });
              }}
            />
          </label>
        </div>
        <p className="muted small">Trenne die Werte mit Semikolon oder Leerzeichen, z. B. 25; 20; 10; 5; 2,5; 1,25.</p>
      </Card>

      <Card title="Standardplan" icon="flag">
        <p className="muted">Setzt alle Einheiten auf den Upper/Lower-Plan zurück. Deine geloggten Sätze bleiben erhalten.</p>
        {confirmReset ? (
          <div className="button-row">
            <button
              className="danger"
              onClick={async () => {
                await resetTemplates();
                setConfirmReset(false);
                toast('Standardplan wiederhergestellt');
              }}
            >
              Ja, zurücksetzen
            </button>
            <button onClick={() => setConfirmReset(false)}>Abbrechen</button>
          </div>
        ) : (
          <button className="danger-outline" onClick={() => setConfirmReset(true)}>
            Standardplan wiederherstellen …
          </button>
        )}
      </Card>
    </>
  );
}

/** Einheit bearbeiten. Arbeitet auf einer lokalen Kopie und speichert jede Änderung sofort. */
function TemplateEditor({ template, onCopy, onDelete }: { template: WorkoutTemplate; onCopy: () => void; onDelete: () => void }) {
  const [draft, setDraft] = useState(template);
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'rename'; id: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => setDraft(template), [template.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (next: WorkoutTemplate) => {
    setDraft(next);
    void db.templates.put(next);
  };
  const linked = (i: number) => {
    const a = draft.exercises[i]?.superset;
    return Boolean(a && a === draft.exercises[i + 1]?.superset);
  };
  const patchEx = (id: string, patch: Partial<TemplateExercise>) =>
    save({ ...draft, exercises: draft.exercises.map((e) => (e.id === id ? { ...e, ...patch } : e)) });

  return (
    <div className="template-editor">
      <label>
        Name der Einheit
        <input
          value={draft.name}
          onChange={(e) => save({ ...draft, name: e.target.value })}
          onBlur={() => !draft.name.trim() && save({ ...draft, name: 'Einheit' })}
        />
      </label>

      <ol className="exercise-edit-list">
        {draft.exercises.map((ex, i) => (
          <li key={ex.id}>
            <div className="row-between">
              <button className="link strong" onClick={() => setPicker({ mode: 'rename', id: ex.id })}>
                {ex.name}
              </button>
              <span className="mini-tools">
                <button className="icon" aria-label="Nach oben" onClick={() => save({ ...draft, exercises: move(draft.exercises, i, -1) })}>
                  ↑
                </button>
                <button className="icon" aria-label="Nach unten" onClick={() => save({ ...draft, exercises: move(draft.exercises, i, 1) })}>
                  ↓
                </button>
                <button
                  className="icon"
                  aria-label={`${ex.name} entfernen`}
                  onClick={() => save({ ...draft, exercises: draft.exercises.filter((e) => e.id !== ex.id) })}
                >
                  ✕
                </button>
              </span>
            </div>
            <div className="ex-fields">
              <NumField label="Sätze" value={ex.sets} min={1} max={20} onCommit={(v) => patchEx(ex.id, { sets: v })} />
              <NumField
                label="Wdh. von"
                value={ex.repMin}
                min={1}
                max={100}
                onCommit={(v) => patchEx(ex.id, { repMin: v, repMax: Math.max(v, ex.repMax) })}
              />
              <NumField
                label="bis"
                value={ex.repMax}
                min={1}
                max={100}
                onCommit={(v) => patchEx(ex.id, { repMax: v, repMin: Math.min(v, ex.repMin) })}
              />
              <NumField
                label={`Pause (s) · ${formatSeconds(ex.restSec)}`}
                value={ex.restSec}
                min={0}
                max={900}
                step={15}
                onCommit={(v) => patchEx(ex.id, { restSec: v })}
              />
            </div>
            <label>
              Muskelgruppe (für Feedback)
              <select
                value={ex.muscle ?? ''}
                onChange={(e) => patchEx(ex.id, { muscle: (e.target.value || undefined) as Muscle | undefined })}
              >
                <option value="">
                  Automatisch{(() => {
                    const m = muscleFor({ name: ex.name, search: ex.search });
                    return m ? ` (${MUSCLE_LABELS[m]})` : ' (keine)';
                  })()}
                </option>
                {MUSCLES.map((m) => (
                  <option key={m} value={m}>
                    {MUSCLE_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Hinweis (optional)
              <input
                defaultValue={ex.note ?? ''}
                placeholder="z. B. Griff schulterbreit"
                onBlur={(e) => e.target.value !== (ex.note ?? '') && patchEx(ex.id, { note: e.target.value || undefined })}
              />
            </label>
            {i < draft.exercises.length - 1 && (
              <button
                className={linked(i) ? 'secondary ss-toggle on' : 'secondary ss-toggle'}
                aria-pressed={linked(i)}
                onClick={() => save({ ...draft, exercises: toggleSuperset(draft.exercises, i, () => `ss-${Date.now().toString(36)}-${i}`) })}
              >
                {linked(i) ? '⛓ Supersatz mit nächster Übung · lösen' : '⛓ Mit nächster Übung als Supersatz'}
              </button>
            )}
          </li>
        ))}
      </ol>

      <div className="button-row">
        <button className="primary" onClick={() => setPicker({ mode: 'add' })}>
          + Übung
        </button>
        <button onClick={onCopy}>Kopieren</button>
        {confirmDelete ? (
          <>
            <button className="danger" onClick={onDelete}>
              Wirklich löschen
            </button>
            <button onClick={() => setConfirmDelete(false)}>Abbrechen</button>
          </>
        ) : (
          <button className="danger-outline" onClick={() => setConfirmDelete(true)}>
            Einheit löschen
          </button>
        )}
      </div>

      {picker && (
        <ExercisePicker
          title={picker.mode === 'add' ? 'Übung hinzufügen' : 'Übung ändern'}
          onClose={() => setPicker(null)}
          onPick={(name, search) => {
            if (picker.mode === 'add') save({ ...draft, exercises: [...draft.exercises, newExercise(name, search)] });
            else patchEx(picker.id, { name, search });
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}

/** Zahlenfeld, das erst beim Verlassen speichert (kein Springen beim Tippen). */
function NumField({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  const [text, setText] = useState(String(value).replace('.', ','));
  useEffect(() => setText(String(value).replace('.', ',')), [value]);
  const commit = () => {
    const n = Number.parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(n)) return setText(String(value).replace('.', ','));
    const v = Math.min(max, Math.max(min, Math.round(n / step) * step));
    setText(String(v).replace('.', ','));
    if (v !== value) onCommit(v);
  };
  return (
    <label>
      {label}
      <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} />
    </label>
  );
}
