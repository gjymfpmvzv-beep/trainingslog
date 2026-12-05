import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, patchDay } from './db';
import { estimate1RM, isBarbell, lastSession, phaseFor, progressionHint, todayTarget, warmupSets, weekNumber, weightStep } from './calc';
import { FEEDBACK_QUESTIONS, MUSCLE_LABELS, distributeSets, isLastOfMuscle, mesoOf, muscleFor, setAdjustments, setDelta } from './feedback';
import { formatDay, todayISO } from './dates';
import { ExercisePicker, ExerciseThumb, PlateSheet, TechniqueSheet } from './ExerciseSheets';
import { Modal } from './Modal';
import { FormCheck, movementFor } from './CameraTools';
import { restTimer } from './restTimer';
import { toast } from './toast';
import { Card, EmptyState, fmt } from './components';
import { Icon } from './icons';
import type { DayInfo, Gear, Level, Muscle, MuscleFeedback, Settings, TemplateExercise, WorkoutSet, WorkoutTemplate } from './types';
import { FREE_ID, exercisesForDay, formatSeconds, isNewRecord, supersetLabels, templateForDay, volume, type SupersetInfo } from './workout';
import { newExercise } from './plan';
import { HealthWorkoutButton } from './Steps';
import { BlockAction } from './TodayScreen';
import { SessionSummary, useNow, useWakeLock, formatDuration } from './SessionSummary';
import { exerciseKind, setText } from './exerciseKind';


/** Ab so langer Pause ohne Satz fragt die App, ob das Training vergessen wurde. */
const STALE_MS = 75 * 60 * 1000;

const RIR_OPTIONS = ['', '0', '1', '2', '3', '4'];

export function TrainingScreen({ settings, onEditPlan, onDiscover }: { settings: Settings; onEditPlan: () => void; onDiscover: () => void }) {
  const today = todayISO();
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray(), [], [] as WorkoutTemplate[]);
  const day = useLiveQuery(() => db.days.get(today), [today]);
  const sets = useLiveQuery(() => db.sets.toArray(), [], [] as WorkoutSet[]);
  const feedback = useLiveQuery(() => db.feedback.toArray(), [], [] as MuscleFeedback[]);

  const template = templateForDay(today, day, settings.schedule, templates);
  const week = weekNumber(today, settings.blockStart);
  const phase = phaseFor(week, settings.blockStart);
  const exercises = template ? exercisesForDay(template, day) : [];
  const supersets = supersetLabels(exercises);
  const baseSets = (ex: TemplateExercise) => phase.targetSets(ex.sets);
  const base: Record<string, number> = Object.fromEntries(exercises.map((e) => [e.id, baseSets(e)]));
  const setsToday = distributeSets(exercises, (id) => base[id] ?? 0, setAdjustments(feedback, today, settings.blockStart));
  const todaySets = sets.filter((s) => s.date === today);
  const prsToday = todaySets.filter((s) =>
    isNewRecord(
      s,
      sets.filter((o) => o.date < today || (o.date === today && o.createdAt < s.createdAt)),
    ),
  ).length;

  const choose = (id: string | null) => patchDay(today, { templateId: id }, template?.id ?? null);
  const [adding, setAdding] = useState(false);
  const [summary, setSummary] = useState(false);
  const started = day?.startedAt;
  const ended = day?.endedAt;
  const now = useNow(Boolean(started && !ended));
  useWakeLock(Boolean(started && !ended && settings.keepAwake));
  const startSession = () => patchDay(today, { startedAt: Date.now(), endedAt: undefined }, template?.id ?? null);
  const endSession = async () => {
    await patchDay(today, { endedAt: Date.now() }, template?.id ?? null);
    setSummary(true);
  };
  const lastActivity = Math.max(started ?? 0, ...todaySets.filter((x) => x.done).map((x) => x.createdAt));
  const endAtLast = async () => {
    await patchDay(today, { endedAt: lastActivity }, template?.id ?? null);
    setSummary(true);
  };
  const gear = useLiveQuery(() => db.gear.toArray(), [], [] as Gear[]);
  const addExercise = async (name: string, search?: string) => {
    const ex = newExercise(name, search);
    await patchDay(today, { extra: [...(day?.extra ?? []), ex] }, template?.id ?? FREE_ID);
    setAdding(false);
    toast(`${name} für heute hinzugefügt`);
  };

  return (
    <>
      <header className="page-head row-between">
        <div>
          <p className="muted">{formatDay(today)}</p>
          <h1 className="page-title">Training</h1>
        </div>
        <span className="head-actions">
          <button className="pill" onClick={onDiscover}>
            <Icon name="compass" size={18} /> Entdecken
          </button>
          <button className="pill" onClick={onEditPlan} aria-label="Plan bearbeiten">
            <Icon name="edit" size={18} /> Plan
          </button>
        </span>
      </header>
      {template && started && !ended && now - lastActivity > STALE_MS && (
        <div className="stale-hint" role="status">
          <p>
            <strong>Noch am Trainieren?</strong> Seit {Math.round((now - lastActivity) / 60000)} Min. kein Satz.
          </p>
          <button className="secondary" onClick={endAtLast}>
            Beim letzten Satz beenden
          </button>
        </div>
      )}
      {template && started && !ended && (
        <div className="live-bar" role="status" aria-label="Laufendes Training">
          <div className="live-stats">
            <span>
              <small>Dauer</small>
              <b>{formatDuration(now - started)}</b>
            </span>
            <span>
              <small>Volumen</small>
              <b>{fmt(volume(todaySets))} kg</b>
            </span>
            <span>
              <small>Sätze</small>
              <b>{todaySets.filter((s) => s.done).length}</b>
            </span>
          </div>
          <button className="live-end" onClick={endSession}>
            Beenden
          </button>
        </div>
      )}
      <Card tone="hero">
        <p className="eyebrow">{phase.title}</p>
        <h2 className="hero-title">{template ? template.name : 'Ruhetag'}</h2>
        <p className="hero-sub">{phase.description}</p>
        <BlockAction week={week} hasHistory={sets.some((s) => s.done && s.date < today)} />
        {template && (
          <div className="session-bar">
            {!started && (
              <button className="hero-btn go" onClick={startSession}>
                <Icon name="play" size={18} /> Training starten
              </button>
            )}
            {started && !ended && (
              <>
                <span className="session-time" aria-live="off">
                  <i className="dot-live" aria-hidden="true" /> Läuft · {formatDuration(now - started)}
                </span>
                <button className="hero-btn" onClick={endSession}>
                  Beenden
                </button>
              </>
            )}
            {started && ended && (
              <>
                <span className="session-time">✓ Erledigt · {formatDuration(ended - started)}</span>
                <button className="hero-btn" onClick={() => setSummary(true)}>
                  Zusammenfassung
                </button>
              </>
            )}
          </div>
        )}
      </Card>
      {summary && started && (
        <SessionSummary
          date={today}
          start={started}
          end={ended ?? Date.now()}
          sets={sets}
          templates={templates}
          onClose={() => setSummary(false)}
        />
      )}

      <div className="chips" role="group" aria-label="Einheit für heute">
        {templates.map((t) => (
          <button key={t.id} className="chip" aria-pressed={template?.id === t.id} onClick={() => choose(t.id)}>
            {t.name}
          </button>
        ))}
        <button className="chip" aria-pressed={template?.id === FREE_ID} onClick={() => choose(FREE_ID)}>
          + Freies Training
        </button>
        <button className="chip" aria-pressed={!template} onClick={() => choose(null)}>
          Ruhetag
        </button>
      </div>

      {template ? (
        <>
          {exercises.map((ex, i) => {
            const muscle = muscleFor(ex);
            const showFeedback =
              muscle !== null &&
              isLastOfMuscle(exercises, i) &&
              todaySets.some((s) => exercises.some((e) => e.name === s.exercise && muscleFor(e) === muscle));
            return (
              <div key={ex.id}>
                <ExerciseCard
                  ex={ex}
                  original={template.exercises.find((o) => o.id === ex.id) ?? ex}
                  template={template}
                  today={today}
                  day={day}
                  allSets={sets}
                  targetSets={setsToday[ex.id] ?? baseSets(ex)}
                  plannedSets={baseSets(ex)}
                  settings={settings}
                  gear={gear.find((g) => g.exercise === ex.name)}
                  superset={supersets[i]}
                  nextName={exercises[i + 1]?.name}
                />
                {showFeedback && muscle && (
                  <FeedbackCard
                    muscle={muscle}
                    today={today}
                    existing={feedback.find((f) => f.date === today && f.muscle === muscle)}
                    active={mesoOf(week) !== null}
                  />
                )}
              </div>
            );
          })}
          {exercises.length === 0 && (
            <Card>
              <EmptyState icon="plus" title="Freies Training" text="Füge Übungen hinzu, so wie du heute trainieren willst. Sie gelten nur für heute, dein Plan bleibt gleich." />
            </Card>
          )}
          <button className="block add-exercise" onClick={() => setAdding(true)}>
            + Übung hinzufügen
          </button>
          {started && !ended && (
            <button className="primary block" onClick={endSession}>
              Training beenden
            </button>
          )}
          {adding && <ExercisePicker title="Übung hinzufügen" onClose={() => setAdding(false)} onPick={addExercise} />}
          <Card title="Heute" icon="chart">
            <div className="stats">
              <div className="stat">
                <span className="muted">Sätze</span>
                <strong>{todaySets.filter((s) => s.done).length}</strong>
              </div>
              <div className="stat">
                <span className="muted">Volumen</span>
                <strong>{fmt(volume(todaySets))} kg</strong>
              </div>
              <div className="stat">
                <span className="muted">Bestleistungen</span>
                <strong>{prsToday}</strong>
              </div>
            </div>
            <HealthWorkoutButton sets={sets} date={today} {...(started && ended ? { minutes: Math.round((ended - started) / 60000) } : {})} />
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState
            icon="heart"
            title="Heute erholen"
            text="Ein Spaziergang von 30–45 Minuten hilft der Regeneration. Willst du doch trainieren, wähle oben eine Einheit."
            action={
              <button className="secondary" onClick={onDiscover}>
                <Icon name="compass" size={18} /> Routine für heute finden
              </button>
            }
          />
        </Card>
      )}
    </>
  );
}

type Draft = { w: string; r: string; rir: string };

function ExerciseCard({
  ex,
  original,
  template,
  today,
  day,
  allSets,
  targetSets,
  plannedSets,
  settings,
  gear,
  superset,
  nextName,
}: {
  ex: TemplateExercise;
  original: TemplateExercise;
  template: WorkoutTemplate;
  today: string;
  day: DayInfo | undefined;
  allSets: WorkoutSet[];
  targetSets: number;
  plannedSets: number;
  settings: Settings;
  gear?: Gear;
  superset?: SupersetInfo;
  /** Nächste Übung im Training, für die Pausen-Leiste. */
  nextName?: string;
}) {
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [extra, setExtra] = useState(0);
  const [sheet, setSheet] = useState<null | 'technique' | 'swap' | 'plates' | 'form'>(null);
  const [pendingSwap, setPendingSwap] = useState<{ name: string; search?: string } | null>(null);
  const [showNote, setShowNote] = useState(false);

  const logged = allSets.filter((s) => s.date === today && s.exercise === ex.name).sort((a, b) => a.createdAt - b.createdAt);
  const last = lastSession(allSets, ex.name, today);
  const rows = Math.max(targetSets + extra, logged.length);
  const swapped = Boolean(day?.swaps?.[ex.id]);
  const isExtra = !template.exercises.some((e) => e.id === ex.id);
  const note = day?.exerciseNotes?.[ex.name] ?? '';

  const kind = exerciseKind(ex);
  const cardio = kind === 'cardio';
  const showRir = settings.showRir && kind === 'kraft';
  const target = kind === 'kraft' ? todayTarget(last?.sets ?? [], [ex.repMin, ex.repMax], targetSets, settings.progression, ex.bodyweight ? 0 : weightStep(ex.name)) : null;
  /** Cardio: erstes Feld Minuten, zweites km. */
  const cardioPh = (x: WorkoutSet | undefined) => ({ w: x?.seconds ? String(Math.round((x.seconds / 60) * 10) / 10) : '', r: x?.km ? String(x.km) : '' });
  const placeholder = (i: number) => {
    const prev = logged[logged.length - 1];
    if (cardio) return cardioPh(prev ?? last?.sets[i] ?? last?.sets[last.sets.length - 1]);
    if (prev && i >= logged.length) return { w: String(prev.weight), r: String(prev.reps) };
    if (target) return { w: String(target.weight), r: String(target.reps) };
    const ref = last?.sets[i] ?? last?.sets[last.sets.length - 1];
    return { w: ref ? String(ref.weight) : '', r: ref ? String(ref.reps) : '' };
  };
  const prevLabel = (i: number) => {
    const p = last?.sets[i];
    return p ? setText(p, kind) : '–';
  };
  const [more, setMore] = useState(false);
  const [warmDone, setWarmDone] = useState<number[]>([]);
  const rirCls = (c: string) => (showRir ? c : `${c} no-rir`);
  const workWeight = target?.weight ?? Math.max(0, ...(last?.sets ?? []).map((x) => x.weight));
  const warm = kind === 'kraft' && settings.warmup && !ex.bodyweight && weightStep(ex.name) > 1 && workWeight >= 30 ? warmupSets(workWeight, weightStep(ex.name), isBarbell(ex.name) ? settings.barWeight : 0) : [];

  const setDraft = (i: number, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [i]: { w: '', r: '', rir: '', ...d[i], ...patch } }));

  const completeCardio = async (i: number) => {
    const d = drafts[i] ?? { w: '', r: '', rir: '' };
    const ph = placeholder(i);
    const minutes = Number.parseFloat((d.w || ph.w || '0').replace(',', '.'));
    const km = Number.parseFloat((d.r || ph.r || '0').replace(',', '.'));
    if (!(minutes > 0 || km > 0) || minutes < 0 || km < 0) {
      toast('Bitte Minuten oder km eintragen');
      return;
    }
    const set: WorkoutSet = {
      date: today,
      exercise: ex.name,
      weight: 0,
      reps: 0,
      ...(minutes > 0 ? { seconds: Math.round(minutes * 60) } : {}),
      ...(km > 0 ? { km: Math.round(km * 100) / 100 } : {}),
      done: true,
      createdAt: Date.now(),
    };
    await db.sets.add(set);
    if (!day?.startedAt || day.endedAt) await patchDay(today, { startedAt: day?.startedAt ?? set.createdAt, endedAt: undefined }, template.id);
    setDrafts((all) => {
      const next = { ...all };
      delete next[i];
      return next;
    });
    toast(`${ex.name}: ${setText(set)} gespeichert`);
  };

  const complete = async (i: number) => {
    if (cardio) return completeCardio(i);
    const d = drafts[i] ?? { w: '', r: '', rir: '' };
    const ph = placeholder(i);
    const weight = Number.parseFloat((d.w || ph.w || (ex.bodyweight || kind === 'zeit' ? '0' : '')).replace(',', '.'));
    const reps = Number.parseInt(d.r || ph.r, 10);
    if (!Number.isFinite(weight) || weight < 0 || !Number.isFinite(reps) || reps <= 0) {
      toast('Gewicht und Wiederholungen eintragen');
      return;
    }
    const set: WorkoutSet = {
      date: today,
      exercise: ex.name,
      weight,
      reps,
      ...(d.rir !== '' ? { rir: Number(d.rir) } : {}),
      done: true,
      createdAt: Date.now(),
    };
    const record = isNewRecord(set, allSets);
    await db.sets.add(set);
    // Einheit des Tages festhalten, damit der Verlauf weiß, was trainiert wurde.
    if (!day?.startedAt || day.endedAt) await patchDay(today, { startedAt: day?.startedAt ?? set.createdAt, endedAt: undefined }, template.id);
    setDrafts((all) => {
      const next = { ...all };
      delete next[i];
      return next;
    });
    if (superset?.next) {
      toast(record ? `Neue Bestleistung! Weiter mit ${superset.next}` : `Supersatz: weiter mit ${superset.next}`);
      return;
    }
    // Pausen-Leiste sagt, was fertig ist und was als Nächstes kommt.
    const doneNo = logged.length + 1;
    restTimer.start(
      ex.restSec,
      doneNo < targetSets
        ? `${ex.name}: Satz ${doneNo} fertig · weiter mit Satz ${doneNo + 1}`
        : `${ex.name} fertig · ${nextName ? `als Nächstes ${nextName}` : 'letzte Übung geschafft'}`,
    );
    toast(record ? `Neue Bestleistung: ${ex.name} (≈ ${fmt(estimate1RM(weight, reps), 1)} kg 1RM)` : 'Satz gespeichert');
  };

  const undo = async (s: WorkoutSet, i: number) => {
    if (s.id !== undefined) await db.sets.delete(s.id);
    setDraft(i, { w: String(s.weight), r: String(s.reps), rir: s.rir !== undefined ? String(s.rir) : '' });
  };

  const applySwap = async (permanent: boolean) => {
    if (!pendingSwap) return;
    if (permanent && isExtra) {
      const extra = (day?.extra ?? []).map((e) => (e.id === ex.id ? { ...e, name: pendingSwap.name, search: pendingSwap.search } : e));
      const swaps = { ...day?.swaps };
      delete swaps[ex.id];
      await patchDay(today, { extra, swaps }, template.id);
      toast('Getauscht');
    } else if (permanent) {
      const exercises = template.exercises.map((e) =>
        e.id === ex.id ? { ...e, name: pendingSwap.name, ...(pendingSwap.search ? { search: pendingSwap.search } : { search: undefined }) } : e,
      );
      await db.templates.put({ ...template, exercises });
      if (swapped) {
        const swaps = { ...day?.swaps };
        delete swaps[ex.id];
        await patchDay(today, { swaps }, template.id);
      }
      toast('Im Plan dauerhaft getauscht');
    } else {
      await patchDay(today, { swaps: { ...day?.swaps, [ex.id]: pendingSwap.name } }, template.id);
      toast('Nur für heute getauscht');
    }
    setPendingSwap(null);
    setSheet(null);
  };

  const undoSwap = async () => {
    const swaps = { ...day?.swaps };
    delete swaps[ex.id];
    await patchDay(today, { swaps }, template.id);
  };

  const removeExtra = () => patchDay(today, { extra: (day?.extra ?? []).filter((e) => e.id !== ex.id) }, template.id);

  const saveNote = (text: string) =>
    patchDay(today, { exerciseNotes: { ...day?.exerciseNotes, [ex.name]: text } }, template.id);

  return (
    <section className={superset ? 'card exercise superset' : 'card exercise'}>
      {superset && <p className="ss-label">Supersatz {superset.label}{superset.next ? ` · danach ${superset.next}` : ' · jetzt Pause'}</p>}
      <div className="ex-head">
        <span className="thumb-wrap">
          <ExerciseThumb query={ex.search ?? ex.name} name={ex.name} />
          {logged.length >= targetSets && targetSets > 0 && (
            <i className="thumb-done" aria-label="Alle Sätze erledigt">
              <Icon name="check" size={14} />
            </i>
          )}
        </span>
        <div className="ex-title">
          <h2 className="exercise-name">
            <button className="name-link" onClick={() => setSheet('technique')} aria-label={`${ex.name}: Übungsseite öffnen`}>
              {ex.name}
            </button>
          </h2>
          <p className="muted">
            {cardio
              ? `${targetSets === 1 ? 'Ausdauer' : `${targetSets} Abschnitte`}`
              : `${targetSets} × ${ex.repMin === ex.repMax ? ex.repMin : `${ex.repMin}–${ex.repMax}`}${kind === 'zeit' ? ' s' : ''} · Pause ${formatSeconds(ex.restSec)}`}
            {swapped && ` · statt ${original.name}`}
            {isExtra && ' · nur heute'}
          </p>
        </div>
        <button className="icon ex-menu" aria-expanded={more} aria-label="Weitere Aktionen" onClick={() => setMore((m) => !m)}>
          <Icon name="more" size={20} />
        </button>
      </div>
      {more && (
        <div className="tool-row more">
          <button onClick={() => setSheet('swap')}>Tauschen</button>
          {swapped && <button onClick={undoSwap}>Original</button>}
          <button onClick={() => setSheet('technique')}>Anleitung</button>
          <button onClick={() => setSheet('plates')}>Scheiben</button>
          <button onClick={() => setSheet('form')}>Form-Check</button>
          <button onClick={() => setShowNote((v) => !v)}>Notiz</button>
          {isExtra && logged.length === 0 && <button onClick={removeExtra}>Entfernen</button>}
        </div>
      )}
      {(gear || targetSets !== plannedSets) && (
        <div className="ex-badges">
          {gear && (
            <p className="gear-badge">
              {gear.photo && <img src={gear.photo} alt="" />}
              {gear.number ? `Gerät ${gear.number}` : 'Mein Gerät'}
            </p>
          )}
          {targetSets !== plannedSets && (
            <p className="badge">
              {targetSets > plannedSets ? `+${targetSets - plannedSets}` : `−${plannedSets - targetSets}`}{' '}
              {Math.abs(targetSets - plannedSets) === 1 ? 'Satz' : 'Sätze'} durch dein Feedback
            </p>
          )}
        </div>
      )}
      {ex.note && <p className="muted">{ex.note}</p>}
      {target && last ? (
        <p className={target.up ? 'ex-target up' : 'ex-target'}>
          <span className="target-label">Heute versuchen{target.up ? ' · Gewicht hoch ↑' : ''}</span>{' '}
          <strong className="target-value">
            {target.weight > 0 ? `${fmt(target.weight, target.weight % 1 ? 1 : 0)} kg × ${target.reps}` : `${target.reps} Wdh.`}
          </strong>
        </p>
      ) : (
        <p className="hint">
          {ex.bodyweight
            ? 'Eigenes Körpergewicht: kg leer lassen. Mit Zusatzgewicht (Weste, Hantel) trägst du nur das Zusatzgewicht ein.'
            : progressionHint([], [ex.repMin, ex.repMax], targetSets, settings.progression)}
        </p>
      )}

      {warm.length > 0 && logged.length === 0 && (
        <div className="warmup" role="group" aria-label="Aufwärmsätze">
          <span className="warmup-label">Aufwärmen</span>
          <div className="warmup-chips">
            {warm.map((w, i) => (
              <button key={i} className="chip" aria-pressed={warmDone.includes(i)} onClick={() => setWarmDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))}>
                {fmt(w.weight, w.weight % 1 ? 1 : 0)} × {w.reps}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="set-table" role="table" aria-label={`Sätze ${ex.name}`}>
        <div className={rirCls('set-row set-head')} role="row">
          <span>Satz</span>
          <span>Vorher</span>
          <span>{cardio ? 'Min.' : 'kg'}</span>
          <span>{cardio ? 'km' : kind === 'zeit' ? 'Sek.' : 'Wdh.'}</span>
          {showRir && <span>RIR</span>}
          <span aria-hidden="true" />
        </div>
        {Array.from({ length: rows }, (_, i) => {
          const s = logged[i];
          if (s) {
            return (
              <div className={rirCls('set-row done')} role="row" key={`l${s.id}`}>
                <span className="set-no">{i + 1}</span>
                <span className="prev">{prevLabel(i)}</span>
                {cardio ? (
                  <>
                    <span>{s.seconds ? fmt(Math.round((s.seconds / 60) * 10) / 10, s.seconds % 60 ? 1 : 0) : '–'}</span>
                    <span>{s.km ? fmt(s.km, Number.isInteger(s.km) ? 0 : 2) : '–'}</span>
                  </>
                ) : (
                  <>
                    <span>{fmt(s.weight, Number.isInteger(s.weight) ? 0 : Number.isInteger(s.weight * 10) ? 1 : 2)}</span>
                    <span>{s.reps}</span>
                  </>
                )}
                {showRir && <span>{s.rir ?? '–'}</span>}
                <button className="check on" aria-label={`Satz ${i + 1} rückgängig`} onClick={() => undo(s, i)}>
                  ✓
                </button>
              </div>
            );
          }
          const d = drafts[i] ?? { w: '', r: '', rir: '' };
          const ph = placeholder(i);
          return (
            <div className={rirCls('set-row')} role="row" key={`d${i}`}>
              <span className="set-no">{i + 1}</span>
              <span className="prev">{prevLabel(i)}</span>
              <input
                aria-label={cardio ? `Satz ${i + 1} Minuten` : `Satz ${i + 1} Gewicht`}
                inputMode="decimal"
                placeholder={ph.w.replace('.', ',')}
                value={d.w}
                onChange={(e) => setDraft(i, { w: e.target.value })}
              />
              <input
                aria-label={cardio ? `Satz ${i + 1} Kilometer` : kind === 'zeit' ? `Satz ${i + 1} Sekunden` : `Satz ${i + 1} Wiederholungen`}
                inputMode={cardio ? 'decimal' : 'numeric'}
                placeholder={ph.r.replace('.', ',')}
                value={d.r}
                onChange={(e) => setDraft(i, { r: e.target.value })}
              />
              {showRir && (
              <select aria-label={`Satz ${i + 1} RIR`} value={d.rir} onChange={(e) => setDraft(i, { rir: e.target.value })}>
                {RIR_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o === '' ? '–' : o}
                  </option>
                ))}
              </select>
              )}
              <button className="check" aria-label={`Satz ${i + 1} abhaken`} onClick={() => complete(i)}>
                ✓
              </button>
            </div>
          );
        })}
      </div>

      <button className="add-set" onClick={() => setExtra((x) => x + 1)}>
        + Satz
      </button>

      {(showNote || note) && (
        <label>
          Notiz für heute
          <textarea rows={2} defaultValue={note} onBlur={(e) => e.target.value !== note && saveNote(e.target.value)} />
        </label>
      )}

      {sheet === 'form' && (
        <Modal title={`Form: ${ex.name}`} onClose={() => setSheet(null)}>
          <FormCheck initial={movementFor(ex.name)} />
        </Modal>
      )}
      {sheet === 'technique' && <TechniqueSheet name={ex.name} search={ex.search ?? ex.name} onClose={() => setSheet(null)} />}
      {sheet === 'plates' && (
        <PlateSheet
          initial={Number.parseFloat(drafts[logged.length]?.w || placeholder(logged.length).w) || 0}
          settings={settings}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'swap' && !pendingSwap && (
        <ExercisePicker title={`${ex.name} tauschen`} onClose={() => setSheet(null)} onPick={(name, search) => setPendingSwap({ name, search })} />
      )}
      {pendingSwap && (
        <Modal title="Wie tauschen?" onClose={() => setPendingSwap(null)}>
          <p>
            {ex.name} → <strong>{pendingSwap.name}</strong>
          </p>
          <div className="button-col">
            <button className="primary" onClick={() => applySwap(false)}>
              Nur heute
            </button>
            <button onClick={() => applySwap(true)}>{isExtra ? 'Für heute ersetzen' : 'Dauerhaft im Plan'}</button>
          </div>
        </Modal>
      )}
    </section>
  );
}

const EFFECT: Record<-1 | 0 | 1, string> = {
  1: 'Nächstes Mal: 1 Satz mehr',
  0: 'Nächstes Mal: gleich viele Sätze',
  [-1]: 'Nächstes Mal: 1 Satz weniger',
};

function FeedbackCard({
  muscle,
  today,
  existing,
  active,
}: {
  muscle: Muscle;
  today: string;
  existing: MuscleFeedback | undefined;
  active: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState<Partial<Record<'pump' | 'soreness' | 'workload', Level>>>({});
  const complete = answers.pump !== undefined && answers.soreness !== undefined && answers.workload !== undefined;

  const save = async () => {
    if (!complete) return;
    const f: MuscleFeedback = { date: today, muscle, pump: answers.pump!, soreness: answers.soreness!, workload: answers.workload! };
    await db.feedback.put(f);
    setEditing(false);
    toast(active ? EFFECT[setDelta(f)] : 'Feedback gespeichert');
  };

  if (!editing && existing) {
    return (
      <section className="card feedback done">
        <div className="row-between">
          <span>
            <strong>{MUSCLE_LABELS[muscle]}</strong> · {active ? EFFECT[setDelta(existing)] : 'Feedback gespeichert'}
          </span>
          <button
            className="link"
            onClick={() => {
              setAnswers({ pump: existing.pump, soreness: existing.soreness, workload: existing.workload });
              setEditing(true);
            }}
          >
            Ändern
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card feedback" aria-label={`Feedback ${MUSCLE_LABELS[muscle]}`}>
      <h3>Wie war {MUSCLE_LABELS[muscle]}?</h3>
      {FEEDBACK_QUESTIONS.map((q) => (
        <div key={q.key} className="fb-row">
          <span className="muted">{q.label}</span>
          <div className="segmented" role="radiogroup" aria-label={q.label}>
            {q.options.map((label, level) => (
              <button
                key={label}
                role="radio"
                aria-checked={answers[q.key] === level}
                onClick={() => setAnswers((a) => ({ ...a, [q.key]: level as Level }))}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button className="primary" disabled={!complete} onClick={save}>
        Speichern
      </button>
      {!active && <p className="muted">Wirkt in den Aufbauwochen (3–5 und 7–11). Bis dahin wird es nur gesammelt.</p>}
    </section>
  );
}

