import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, patchDay, saveSettings } from './db';
import { Modal } from './Modal';
import { Card } from './components';
import { Icon } from './icons';
import { toast } from './toast';
import { todayISO } from './dates';
import { DEFAULT_DAYS, nextMonday, scheduleFor } from './setup';
import { FREE_ID } from './workout';
import {
  EQUIPMENT_ICONS,
  EQUIPMENT_LABELS,
  GOAL_LABELS,
  LEVEL_LABELS,
  ROUTINES,
  filterPrograms,
  programTemplates,
  routineTemplate,
  rowsToExercises,
  type Equipment,
  type Program,
  type ProgramFilter,
  type Routine,
} from './programs';
import type { Settings, WorkoutTemplate } from './types';

const DAY_NAMES: [number, string][] = [
  [1, 'Mo'],
  [2, 'Di'],
  [3, 'Mi'],
  [4, 'Do'],
  [5, 'Fr'],
  [6, 'Sa'],
  [0, 'So'],
];

/** Entdecken: Programme mit Filter, Routinen nach Ausstattung, freies Training. */
export function DiscoverScreen({ onBack }: { settings: Settings; onBack: () => void }) {
  const [filter, setFilter] = useState<ProgramFilter>({});
  const [program, setProgram] = useState<Program | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [routine, setRoutine] = useState<Routine | null>(null);
  const programs = filterPrograms(filter);
  const today = todayISO();

  const startFree = async () => {
    // Nur Tagesübungen ohne eingetragene Sätze entfernen, Erledigtes bleibt sichtbar.
    const day = await db.days.get(today);
    const logged = new Set((await db.sets.where('date').equals(today).toArray()).map((s) => s.exercise));
    const extra = (day?.extra ?? []).filter((e) => logged.has(e.name));
    await patchDay(today, { templateId: FREE_ID, extra }, FREE_ID);
    onBack();
  };

  return (
    <>
      <header className="page-head">
        <button className="pill back" onClick={onBack}>
          ‹ Training
        </button>
        <h1 className="page-title">Entdecken</h1>
      </header>

      <button className="primary block" onClick={startFree}>
        Leeres Training starten
      </button>

      <h2 className="section-title">Programme</h2>
      <FilterRow label="Level" value={filter.level} options={LEVEL_LABELS} onChange={(level) => setFilter({ ...filter, level })} />
      <FilterRow label="Ziel" value={filter.goal} options={GOAL_LABELS} onChange={(goal) => setFilter({ ...filter, goal })} />
      <FilterRow label="Ausstattung" value={filter.equipment} options={EQUIPMENT_LABELS} onChange={(eq) => setFilter({ ...filter, equipment: eq })} />

      {programs.length === 0 && <p className="muted">Kein Programm passt zu diesen Filtern.</p>}
      <ul className="program-list">
        {programs.map((p) => (
          <li key={p.id}>
            <button className={`program-card eq-${p.equipment}`} onClick={() => setProgram(p)}>
              <span className="program-tile" aria-hidden="true">
                <Icon name={EQUIPMENT_ICONS[p.equipment]} size={30} />
                <small>{p.perWeek}×</small>
              </span>
              <span className="program-text">
                <strong>{p.name}</strong>
                <span className="muted small">{p.subtitle}</span>
                <span className="program-meta">
                  {LEVEL_LABELS[p.level]} · {GOAL_LABELS[p.goal]} · {p.perWeek}×/Woche · ~{p.minutes} Min.
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <h2 className="section-title">Routinen</h2>
      <p className="muted small">Einzelne Einheiten zum spontanen Trainieren oder Ergänzen deines Plans.</p>
      <div className="equip-grid">
        {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((e) => (
          <button key={e} className={`equip-tile eq-${e}`} onClick={() => setEquipment(e)}>
            <strong>{EQUIPMENT_LABELS[e]}</strong>
            <span aria-hidden="true"><Icon name={EQUIPMENT_ICONS[e]} size={30} /></span>
            <small className="muted">{ROUTINES.filter((r) => r.equipment === e).length} Routinen</small>
          </button>
        ))}
      </div>

      {program && <ProgramSheet program={program} onClose={() => setProgram(null)} onDone={onBack} />}
      {equipment && !routine && (
        <Modal title={`${EQUIPMENT_LABELS[equipment]}-Routinen`} onClose={() => setEquipment(null)}>
          <ul className="pick-list">
            {ROUTINES.filter((r) => r.equipment === equipment).map((r) => (
              <li key={r.id}>
                <button onClick={() => setRoutine(r)}>
                  <span>{r.name}</span>
                  <span className="muted small">
                    {r.rows.length} Übungen · ~{r.minutes} Min.{r.from ? ` · aus „${r.from}“` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {routine && <RoutineSheet routine={routine} onClose={() => setRoutine(null)} onDone={onBack} />}
    </>
  );
}

function FilterRow<K extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: K | undefined;
  options: Record<K, string>;
  onChange: (v: K | undefined) => void;
}) {
  return (
    <div className="filter-row" role="group" aria-label={label}>
      <span className="muted small">{label}</span>
      <div className="chips">
        <button className="chip" aria-pressed={!value} onClick={() => onChange(undefined)}>
          Alle
        </button>
        {(Object.keys(options) as K[]).map((k) => (
          <button key={k} className="chip" aria-pressed={value === k} onClick={() => onChange(value === k ? undefined : k)}>
            {options[k]}
          </button>
        ))}
      </div>
    </div>
  );
}

function ExerciseList({ rows }: { rows: Routine['rows'] }) {
  return (
    <ol className="ex-list">
      {rows.map(([name, sets, a, b, , , , note], i) => (
        <li key={i}>
          <span>{name}</span>
          <span className="muted small">
            {sets} × {a === b ? a : `${a}–${b}`}
            {note ? ' Sek.' : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ProgramSheet({ program, onClose, onDone }: { program: Program; onClose: () => void; onDone: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [days, setDays] = useState<number[]>(DEFAULT_DAYS[Math.min(6, Math.max(2, program.perWeek))] ?? [1, 3, 5]);
  const [startNow, setStartNow] = useState(true);
  const current = useLiveQuery(() => db.templates.count(), [], 0);
  const today = todayISO();

  const adopt = async () => {
    const templates: WorkoutTemplate[] = programTemplates(program);
    await db.transaction('rw', [db.templates], async () => {
      await db.templates.clear();
      await db.templates.bulkPut(templates);
    });
    await saveSettings({
      schedule: scheduleFor(
        days,
        templates.map((t) => t.id),
      ),
      ...(startNow ? {} : { blockStart: nextMonday(today) }),
    });
    // Heute nicht an eine gelöschte Einheit binden.
    const day = await db.days.get(today);
    if (day && day.templateId && day.templateId !== FREE_ID && !templates.some((t) => t.id === day.templateId)) {
      const hasSets = (await db.sets.where('date').equals(today).count()) > 0;
      if (!hasSets) await db.days.delete(today);
    }
    toast(`„${program.name}“ ist jetzt dein Plan`);
    onDone();
  };

  const toggle = (d: number) => setDays((xs) => (xs.includes(d) ? xs.filter((x) => x !== d) : [...xs, d]));

  return (
    <Modal title={program.name} onClose={onClose}>
      <div className={`program-hero eq-${program.equipment}`}>
        <span aria-hidden="true"><Icon name={EQUIPMENT_ICONS[program.equipment]} size={34} /></span>
        <div>
          <strong>{program.subtitle}</strong>
          <p className="small">
            {LEVEL_LABELS[program.level]} · {GOAL_LABELS[program.goal]} · {EQUIPMENT_LABELS[program.equipment]}
          </p>
        </div>
      </div>
      <div className="stats">
        <div className="stat">
          <span className="muted">pro Woche</span>
          <strong>{program.perWeek}×</strong>
        </div>
        <div className="stat">
          <span className="muted">Dauer</span>
          <strong>~{program.minutes} Min.</strong>
        </div>
        <div className="stat">
          <span className="muted">Einheiten</span>
          <strong>{program.days.length}</strong>
        </div>
      </div>
      <p>{program.description}</p>
      {program.days.map((d) => (
        <Card key={d.name} title={d.name}>
          <ExerciseList rows={d.rows} />
        </Card>
      ))}
      {!confirm ? (
        <button className="primary block" onClick={() => setConfirm(true)}>
          Programm übernehmen
        </button>
      ) : (
        <Card title="Trainingstage" icon="calendar">
          <div className="chips wrap" role="group" aria-label="Trainingstage">
            {DAY_NAMES.map(([d, n]) => (
              <button key={d} className="chip" aria-pressed={days.includes(d)} onClick={() => toggle(d)}>
                {n}
              </button>
            ))}
          </div>
          <p className="muted small">
            Empfohlen: {program.perWeek} Tage, gewählt: {days.length}. Die Einheiten werden der Reihe nach verteilt.
          </p>
          <label className="check-line">
            <input type="checkbox" checked={startNow} onChange={(e) => setStartNow(e.target.checked)} /> Laufenden 12-Wochen-Block beibehalten
          </label>
          {current > 0 && <p className="hint">Dein aktueller Plan ({current} Einheiten) wird ersetzt. Dein Verlauf, deine Rekorde und Notizen bleiben erhalten.</p>}
          <button className="primary block" disabled={!days.length} onClick={adopt}>
            Jetzt übernehmen
          </button>
          <button className="block" onClick={() => setConfirm(false)}>
            Abbrechen
          </button>
        </Card>
      )}
      <p className="muted small">Bestehende Rekorde zählen weiter, wenn eine Übung gleich heißt. Nichts wird an andere gesendet.</p>
    </Modal>
  );
}

function RoutineSheet({ routine, onClose, onDone }: { routine: Routine; onClose: () => void; onDone: () => void }) {
  const today = todayISO();
  const count = useLiveQuery(() => db.templates.count(), [], 0);

  const doToday = async () => {
    await patchDay(today, { templateId: FREE_ID, extra: rowsToExercises(routine.rows, 'heute') }, FREE_ID);
    toast(`${routine.name} für heute gestartet`);
    onDone();
  };
  const addToPlan = async () => {
    await db.templates.put(routineTemplate(routine, count));
    toast(`${routine.name} zu deinen Einheiten hinzugefügt`);
    onClose();
  };

  return (
    <Modal title={routine.name} onClose={onClose}>
      <p className="muted">
        {EQUIPMENT_LABELS[routine.equipment]} · {routine.rows.length} Übungen · ~{routine.minutes} Min.
      </p>
      <ExerciseList rows={routine.rows} />
      <div className="button-col">
        <button className="primary" onClick={doToday}>
          Heute machen
        </button>
        <button onClick={addToPlan}>Als Einheit in meinen Plan</button>
      </div>
      <p className="muted small">„Heute machen“ ändert deinen Plan nicht. Als Einheit kannst du sie im Wochenplan einem Tag zuordnen.</p>
    </Modal>
  );
}
