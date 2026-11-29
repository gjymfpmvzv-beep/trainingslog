import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from './db';
import { MOTION, MOTION_LABELS, MOTION_STYLES, loadMotionStyle, motionSrc, saveMotionStyle, type MotionStyle } from './exerciseMotion';
import { imageUrl, loadLibrary, muscleDe, searchLibrary, type LibraryExercise } from './exerciseLibrary';
import { REGION_LABELS, targetsFor } from './anatomy';
import { TargetFigure } from './BodyMap';
import { exerciseRecords, exerciseSeries, type SeriesMetric } from './stats';
import { fromISO } from './dates';
import { Modal } from './Modal';
import { guideFor, videoSearchUrl } from './exerciseGuide';
import { Stat, fmt } from './components';
import type { Gear, Settings, WorkoutSet } from './types';
import { resizeImage } from './RecipeSheets';
import { platesPerSide } from './workout';

/** Kleines Übungsbild wie in Trainings-Apps: erstes Foto aus free-exercise-db, sonst Anfangsbuchstabe. */
export function ExerciseThumb({ query, name }: { query: string; name: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadLibrary()
      .then((all) => {
        const hit = searchLibrary(all, query, 1)[0];
        if (alive && hit?.images[0]) setSrc(imageUrl(hit.images[0]));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [query]);
  return (
    <span className="ex-thumb" aria-hidden="true">
      {src && !failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <b>{name.charAt(0)}</b>}
    </span>
  );
}

type LoadState = { status: 'loading' } | { status: 'ok'; items: LibraryExercise[] } | { status: 'error' };

function useLibrary(): LoadState {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    loadLibrary()
      .then((items) => alive && setState({ status: 'ok', items }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/**
 * Start- und Endposition ruhig im Wechsel (je 2,5 s, sanft überblendet).
 * Pause, Start und Ende einzeln antippbar; bei „Bewegung reduzieren“ kein automatischer Wechsel.
 */
function Flipbook({ images, alt }: { images: string[]; alt: string }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const two = images.slice(0, 2);
  useEffect(() => {
    if (two.length < 2 || !playing) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % two.length), 2500);
    return () => window.clearInterval(t);
  }, [two.length, playing]);
  if (!two.length) return null;
  return (
    <div className="flip">
      <div className="flip-stage">
        {two.map((src, k) => (
          <img key={src} className={k === i ? 'on' : ''} src={imageUrl(src)} alt={k === 0 ? `${alt}: Startposition` : `${alt}: Endposition`} loading="lazy" />
        ))}
        <span className="flip-label">{i === 0 ? 'Start' : 'Ende'}</span>
      </div>
      {two.length > 1 && (
        <div className="flip-controls">
          <button aria-label={playing ? 'Pause' : 'Abspielen'} onClick={() => setPlaying((p) => !p)}>
            {playing ? '❚❚' : '▶'}
          </button>
          <button aria-pressed={!playing && i === 0} onClick={() => { setPlaying(false); setI(0); }}>
            Start
          </button>
          <button aria-pressed={!playing && i === 1} onClick={() => { setPlaying(false); setI(1); }}>
            Ende
          </button>
        </div>
      )}
    </div>
  );
}

/** Bewegungsschleife (falls vorhanden) mit Stilwahl, sonst Start-/End-Foto. */
function ExerciseVisual({ ex, alt }: { ex: LibraryExercise; alt: string }) {
  const m = MOTION[ex.id];
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [style, setStyle] = useState<MotionStyle>(loadMotionStyle);
  const [paused, setPaused] = useState(Boolean(reduced));
  if (!m) return <Flipbook key={ex.id} images={ex.images} alt={alt} />;
  const pick = (s: MotionStyle) => {
    setStyle(s);
    saveMotionStyle(s);
  };
  return (
    <div className="motion">
      <div className="segmented" role="radiogroup" aria-label="Darstellung">
        {MOTION_STYLES.map((s) => (
          <button key={s} role="radio" aria-checked={style === s} onClick={() => pick(s)}>
            {MOTION_LABELS[s]}
          </button>
        ))}
      </div>
      {style === 'foto' ? (
        <Flipbook key={ex.id} images={ex.images} alt={alt} />
      ) : (
        <div className="flip">
          <div className="flip-stage motion-stage">
            <img src={motionSrc(import.meta.env.BASE_URL, m, style, paused)} alt={`${alt}: Bewegungsablauf`} />
            <span className="flip-label">Neu</span>
          </div>
          <div className="flip-controls one">
            <button aria-label={paused ? 'Abspielen' : 'Pause'} onClick={() => setPaused((p) => !p)}>
              {paused ? '▶ Abspielen' : '❚❚ Standbild'}
            </button>
          </div>
          <p className="muted small">
            Video: {m.author} (Pexels-Lizenz), freigestellt. Welcher Stil gefällt dir? Deine Wahl gilt für alle Übungen.
          </p>
        </div>
      )}
    </div>
  );
}

type Tab = 'overview' | 'history' | 'howto';

/**
 * Übungsseite wie in großen Trainings-Apps: Übersicht (Bewegung + Zielmuskeln), Verlauf (Rekorde + Diagramm), So geht's.
 * Bilder: free-exercise-db (Public Domain), Figur: eigene Zeichnung, Texte: eigene deutsche Anleitungen.
 */
export function TechniqueSheet({ name, search, libId, onClose }: { name: string; search?: string; libId?: string; onClose: () => void }) {
  const lib = useLibrary();
  const guide = guideFor(name);
  const fixedId = libId ?? guide?.libId;
  const [tab, setTab] = useState<Tab>('overview');
  const [query, setQuery] = useState(search ?? '');
  const results = useMemo(() => (lib.status === 'ok' ? searchLibrary(lib.items, query, 8) : []), [lib, query]);
  const [picked, setPicked] = useState<string | null>(null);
  const fixed = lib.status === 'ok' && fixedId ? lib.items.find((e) => e.id === fixedId) : undefined;
  const ex = (picked ? results.find((r) => r.id === picked) : undefined) ?? fixed ?? (guide ? undefined : results[0]);
  const targets = targetsFor(name, ex);
  const sets = useLiveQuery(() => db.sets.where('exercise').equals(name).toArray(), [name], [] as WorkoutSet[]);
  const videoQuery = guide?.video ?? `${name} richtige Ausführung`;

  return (
    <Modal title={name} onClose={onClose}>
      <div className="segmented" role="radiogroup" aria-label="Bereich">
        {(
          [
            ['overview', 'Übersicht'],
            ['history', 'Verlauf'],
            ['howto', 'So geht’s'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {lib.status === 'loading' && <p className="muted">Bilder werden geladen …</p>}
          {lib.status === 'error' && <p className="muted">Bilder nicht erreichbar. Beim ersten Mal braucht die App Internet, danach geht es offline.</p>}
          {ex && <ExerciseVisual key={ex.id} ex={ex} alt={name} />}
          {guide?.imageNote && !picked && <p className="muted small">{guide.imageNote}</p>}
          <TargetFigure targets={targets} />
          <div className="target-list">
            {targets.primary.length > 0 && (
              <p>
                <span className="dot strong" aria-hidden="true" />
                <strong>Hauptmuskeln:</strong> {targets.primary.map((r) => REGION_LABELS[r]).join(', ')}
              </p>
            )}
            {targets.secondary.length > 0 && (
              <p>
                <span className="dot light" aria-hidden="true" />
                <strong>Hilfsmuskeln:</strong> {targets.secondary.map((r) => REGION_LABELS[r]).join(', ')}
              </p>
            )}
          </div>
          <QuickRecords sets={sets} name={name} />
          <GearCard exercise={name} />
        </>
      )}

      {tab === 'history' && <ExerciseHistory sets={sets} name={name} />}

      {tab === 'howto' && (
        <>
          {ex && <ExerciseVisual key={ex.id} ex={ex} alt={name} />}
          {guide ? (
            <div className="guide">
              <ol className="howto">
                <li>{guide.setup}</li>
                {guide.steps.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
              <div className="top-mistake">
                <strong>Häufigster Fehler</strong>
                <p>{guide.mistakes[0]}</p>
              </div>
              <details>
                <summary>Weitere Fehler und Atmung</summary>
                <ul className="mistakes">
                  {guide.mistakes.slice(1).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <p>
                  <strong>Atmung:</strong> {guide.breathing}
                </p>
              </details>
            </div>
          ) : (
            ex && (
              <>
                <p className="muted small">Für diese Übung gibt es noch keine deutsche Anleitung. Englische Schritte aus der Bibliothek:</p>
                <ol className="instructions">
                  {ex.instructions.slice(0, 5).map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ol>
              </>
            )
          )}
          <a className="button block video-link" href={videoSearchUrl(videoQuery)} target="_blank" rel="noreferrer">
            ▶ Erklärvideos auf YouTube ansehen
          </a>
          {lib.status === 'ok' && (
            <details>
              <summary>Andere Variante in der Bibliothek suchen (englisch)</summary>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="z. B. bench press" aria-label="Bibliothek durchsuchen" />
              {results.length > 0 && (
                <div className="chips wrap">
                  {results.map((r) => (
                    <button key={r.id} className="chip" aria-pressed={r.id === ex?.id} onClick={() => setPicked(r.id)}>
                      {r.name}
                    </button>
                  ))}
                </div>
              )}
              {guide && ex && picked && (
                <ol className="instructions">
                  {ex.instructions.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ol>
              )}
            </details>
          )}
          <p className="muted small">Bei Schmerzen abbrechen und ärztlich oder physiotherapeutisch abklären lassen.</p>
        </>
      )}
      <p className="muted small">Bilder: free-exercise-db (Public Domain). Muskelfigur: eigene Zeichnung.</p>
    </Modal>
  );
}

/** Mein Studio: Gerätenummer und Foto, bleibt auf dem Gerät. */
function GearCard({ exercise }: { exercise: string }) {
  const gear = useLiveQuery(() => db.gear.get(exercise), [exercise]);
  const [busy, setBusy] = useState(false);
  const save = async (patch: Partial<Gear>) => {
    const next: Gear = { exercise, ...gear, ...patch, updatedAt: Date.now() };
    if (!next.number && !next.photo) await db.gear.delete(exercise);
    else await db.gear.put(next);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      await save({ photo: await resizeImage(f, 700) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="gear-card" open={Boolean(gear)}>
      <summary>Mein Studio: Gerät {gear?.number ? `· Nr. ${gear.number}` : ''}</summary>
      <label>
        Gerätenummer (optional)
        <input
          key={gear?.number ?? ''}
          defaultValue={gear?.number ?? ''}
          placeholder="z. B. 07"
          onBlur={(e) => e.target.value.trim() !== (gear?.number ?? '') && save({ number: e.target.value.trim() || undefined })}
        />
      </label>
      {gear?.photo && <img className="gear-photo" src={gear.photo} alt={`Gerät für ${exercise}`} />}
      <div className="button-row">
        <label className="button file-button">
          {busy ? 'Wird gespeichert …' : gear?.photo ? 'Foto ersetzen' : 'Foto vom Gerät'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {gear?.photo && <button onClick={() => save({ photo: undefined })}>Foto entfernen</button>}
      </div>
      <p className="muted small">Hilft dir, das richtige Gerät schnell wiederzufinden. Das Foto bleibt nur auf deinem iPhone.</p>
    </details>
  );
}

const shortDate = (d: string) => fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const kg = (n: number) => `${fmt(n, n % 1 ? 1 : 0)} kg`;

function QuickRecords({ sets, name }: { sets: WorkoutSet[]; name: string }) {
  const r = exerciseRecords(sets, name);
  if (!r.sets) return <p className="muted small">Noch keine Sätze. Rekorde erscheinen nach dem ersten Training.</p>;
  return (
    <div className="stats">
      {r.heaviest && r.heaviest.weight > 0 ? (
        <>
          <Stat label="Schwerstes Gewicht" value={kg(r.heaviest.weight)} />
          <Stat label="ca. 1RM" value={r.bestE1rm ? kg(r.bestE1rm.value) : '–'} />
        </>
      ) : (
        <Stat label="Meiste Wdh." value={String(r.mostReps?.reps ?? 0)} />
      )}
      <Stat label="Trainings" value={String(r.sessions)} />
    </div>
  );
}

const METRICS: [SeriesMetric, string, string][] = [
  ['e1rm', 'ca. 1RM', 'kg'],
  ['weight', 'Gewicht', 'kg'],
  ['reps', 'Wdh.', ''],
  ['volume', 'Volumen', 'kg'],
];

function ExerciseHistory({ sets, name }: { sets: WorkoutSet[]; name: string }) {
  const [metric, setMetric] = useState<SeriesMetric>('e1rm');
  const r = exerciseRecords(sets, name);
  if (!r.sets) return <p className="muted">Noch keine Sätze für diese Übung. Nach dem ersten Training siehst du hier Rekorde und den Verlauf.</p>;
  const series = exerciseSeries(sets, name, metric);
  const unit = METRICS.find((m) => m[0] === metric)![2];
  const recent = [...new Set(sets.filter((s) => s.done).map((s) => s.date))].sort().reverse().slice(0, 5);
  return (
    <>
      <div className="chips wrap" role="group" aria-label="Kennzahl">
        {METRICS.map(([id, label]) => (
          <button key={id} className="chip" aria-pressed={metric === id} onClick={() => setMetric(id)}>
            {label}
          </button>
        ))}
      </div>
      <LineChart points={series} unit={unit} />
      <h3>Persönliche Rekorde</h3>
      <ul className="records">
        {r.heaviest && (
          <li>
            <span>Schwerstes Gewicht</span>
            <strong>
              {kg(r.heaviest.weight)} × {r.heaviest.reps}
            </strong>
            <span className="muted small">{shortDate(r.heaviest.date)}</span>
          </li>
        )}
        {r.mostReps && (
          <li>
            <span>Meiste Wiederholungen</span>
            <strong>
              {r.mostReps.reps} × {kg(r.mostReps.weight)}
            </strong>
            <span className="muted small">{shortDate(r.mostReps.date)}</span>
          </li>
        )}
        {r.bestE1rm && (
          <li>
            <span>Geschätztes 1RM</span>
            <strong>{kg(r.bestE1rm.value)}</strong>
            <span className="muted small">{shortDate(r.bestE1rm.date)}</span>
          </li>
        )}
        {r.bestSetVolume && (
          <li>
            <span>Bester Satz (kg × Wdh.)</span>
            <strong>{kg(r.bestSetVolume.value)}</strong>
            <span className="muted small">{shortDate(r.bestSetVolume.date)}</span>
          </li>
        )}
        {r.bestSessionVolume && (
          <li>
            <span>Bestes Trainingsvolumen</span>
            <strong>{kg(r.bestSessionVolume.value)}</strong>
            <span className="muted small">{shortDate(r.bestSessionVolume.date)}</span>
          </li>
        )}
      </ul>
      <h3>Letzte Trainings</h3>
      <ul className="sessions">
        {recent.map((d) => (
          <li key={d}>
            <span className="muted small">{fromISO(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            <span>
              {sets
                .filter((s) => s.done && s.date === d)
                .sort((a, b) => a.createdAt - b.createdAt)
                .map((s) => `${fmt(s.weight, s.weight % 1 ? 1 : 0)}×${s.reps}`)
                .join(' · ')}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">1RM nach Epley geschätzt, nur als Orientierung.</p>
    </>
  );
}

function LineChart({ points, unit }: { points: { date: string; v: number }[]; unit: string }) {
  if (!points.length) return null;
  const W = 320;
  const H = 150;
  const pad = { l: 38, r: 10, t: 12, b: 22 };
  const vals = points.map((p) => p.v);
  const lo = Math.min(...vals) * 0.95;
  const hi = Math.max(...vals) * 1.05 || 1;
  const X = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const Y = (v: number) => pad.t + ((hi - v) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return (
    <svg className="mini-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Von ${fmt(first.v, 1)} auf ${fmt(last.v, 1)} ${unit}`}>
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} className="grid" />
          <text x={pad.l - 4} y={Y(v) + 4} textAnchor="end" className="axis">
            {fmt(v)}
          </text>
        </g>
      ))}
      <polyline className="line" points={points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')} />
      {points.map((p, i) => (
        <circle key={p.date} className="pt" cx={X(i)} cy={Y(p.v)} r={3.5} />
      ))}
      <text x={pad.l} y={H - 4} className="axis">
        {shortDate(first.date)}
      </text>
      <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">
        {shortDate(last.date)}
      </text>
    </svg>
  );
}

/** Übung auswählen: eigene/bisherige Übungen zuerst, dann Bibliothek, oder frei eintippen. */
export function ExercisePicker({
  title,
  onPick,
  onClose,
}: {
  title: string;
  onPick: (name: string, search?: string) => void;
  onClose: () => void;
}) {
  const lib = useLibrary();
  const [query, setQuery] = useState('');
  const known = useLiveQuery(async () => {
    const names = new Set<string>();
    (await db.templates.toArray()).forEach((t) => t.exercises.forEach((e) => names.add(e.name)));
    (await db.sets.orderBy('exercise').uniqueKeys()).forEach((k) => names.add(String(k)));
    return [...names].sort((a, b) => a.localeCompare(b, 'de'));
  }, []);
  const q = query.trim().toLowerCase();
  const mine = (known ?? []).filter((n) => !q || n.toLowerCase().includes(q)).slice(0, 12);
  const library = lib.status === 'ok' && q ? searchLibrary(lib.items, query, 15) : [];

  return (
    <Modal title={title} onClose={onClose}>
      <label>
        Übung suchen oder neu eingeben
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="z. B. Dips oder dips" />
      </label>
      {query.trim() && (
        <button className="primary block" onClick={() => onPick(query.trim(), query.trim())}>
          „{query.trim()}“ als eigene Übung
        </button>
      )}
      {mine.length > 0 && (
        <>
          <h3>Deine Übungen</h3>
          <ul className="pick-list">
            {mine.map((n) => (
              <li key={n}>
                <button onClick={() => onPick(n)}>{n}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {library.length > 0 && (
        <>
          <h3>Bibliothek</h3>
          <ul className="pick-list">
            {library.map((e) => (
              <li key={e.id}>
                <button onClick={() => onPick(e.name, e.name)}>
                  <span>{e.name}</span>
                  <span className="muted small">{e.primaryMuscles.map(muscleDe).join(', ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {lib.status === 'error' && q && <p className="muted">Bibliothek gerade nicht erreichbar. Eigene Übung geht trotzdem.</p>}
    </Modal>
  );
}

/** Plate-Rechner: welche Scheiben pro Seite. */
export function PlateSheet({ initial, settings, onClose }: { initial: number; settings: Settings; onClose: () => void }) {
  const [target, setTarget] = useState(initial > 0 ? String(initial) : '');
  const t = Number.parseFloat(target.replace(',', '.'));
  const r = Number.isFinite(t) ? platesPerSide(t, settings.barWeight, settings.plates) : null;
  return (
    <Modal title="Scheiben-Rechner" onClose={onClose}>
      <label>
        Zielgewicht gesamt (kg)
        <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
      </label>
      <p className="muted">
        Stange {fmt(settings.barWeight, 1)} kg · änderbar unter Mehr → Trainingsplan
      </p>
      {r && (
        <div className="plates">
          <p className="big-number">
            {r.perSide.length ? r.perSide.map((p) => fmt(p, p % 1 ? 2 : 0)).join(' + ') : 'nur Stange'}
          </p>
          <p className="muted">pro Seite</p>
          <div className="plate-row" aria-hidden="true">
            {r.perSide.map((p, i) => (
              <span key={i} className="plate" style={{ height: `${28 + p * 2.4}px` }} />
            ))}
          </div>
          {r.remainder > 0 && <p className="hint">Nicht exakt möglich: {fmt(r.achieved, 2)} kg erreichbar.</p>}
        </div>
      )}
    </Modal>
  );
}
