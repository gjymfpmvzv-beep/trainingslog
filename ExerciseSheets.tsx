import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from './db';
import { imageUrl, loadLibrary, muscleDe, searchLibrary, type LibraryExercise } from './exerciseLibrary';
import { Modal } from './Modal';
import { guideFor, videoSearchUrl } from './exerciseGuide';
import { fmt } from './components';
import type { Settings } from './types';
import { platesPerSide } from './workout';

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

/** Bilder der Übung im Wechsel, wie eine kleine Animation. */
function Flipbook({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % images.length), 1100);
    return () => window.clearInterval(t);
  }, [images.length]);
  const src = images[i];
  if (!src) return null;
  return <img className="exercise-img" src={imageUrl(src)} alt={alt} loading="lazy" />;
}

/** Technik ansehen: feste Bilder, deutsche Anleitung, Link zu Erklärvideos, englische Bibliothek als Zusatz. */
export function TechniqueSheet({ name, search, libId, onClose }: { name: string; search?: string; libId?: string; onClose: () => void }) {
  const lib = useLibrary();
  const guide = guideFor(name);
  const fixedId = libId ?? guide?.libId;
  const [query, setQuery] = useState(search ?? '');
  const results = useMemo(() => (lib.status === 'ok' ? searchLibrary(lib.items, query, 8) : []), [lib, query]);
  const [picked, setPicked] = useState<string | null>(null);
  const fixed = lib.status === 'ok' && fixedId ? lib.items.find((e) => e.id === fixedId) : undefined;
  const ex = (picked ? results.find((r) => r.id === picked) : undefined) ?? fixed ?? results[0];
  const videoQuery = guide?.video ?? `${name} richtige Ausführung`;

  return (
    <Modal title={name} onClose={onClose}>
      {lib.status === 'loading' && <p className="muted">Bilder werden geladen …</p>}
      {lib.status === 'error' && <p className="muted">Bilder nicht erreichbar. Beim ersten Mal braucht die App Internet, danach geht es offline.</p>}
      {ex && (
        <>
          <Flipbook images={ex.images} alt={ex.name} />
          <p className="muted small">
            {ex.primaryMuscles.map(muscleDe).join(', ')}
            {ex.secondaryMuscles.length ? ` · auch ${ex.secondaryMuscles.map(muscleDe).join(', ')}` : ''}
            {guide?.imageNote && !picked ? ` · ${guide.imageNote}` : ''}
          </p>
        </>
      )}
      <a className="button block video-link" href={videoSearchUrl(videoQuery)} target="_blank" rel="noreferrer">
        ▶ Erklärvideos auf YouTube ansehen
      </a>
      {guide ? (
        <div className="guide">
          <h3>Ausgangsposition</h3>
          <p>{guide.setup}</p>
          <h3>Ausführung</h3>
          <ol>
            {guide.steps.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <h3>Typische Fehler</h3>
          <ul className="mistakes">
            {guide.mistakes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <h3>Atmung</h3>
          <p>{guide.breathing}</p>
          <p className="muted small">Bei Schmerzen abbrechen und ärztlich oder physiotherapeutisch abklären lassen.</p>
        </div>
      ) : (
        ex && (
          <ol className="instructions">
            {ex.instructions.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        )
      )}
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
      <p className="muted small">Bilder: free-exercise-db (Public Domain). Videos: externe Suche auf YouTube.</p>
    </Modal>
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
