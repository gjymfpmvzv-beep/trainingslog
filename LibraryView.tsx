import { useEffect, useMemo, useState } from 'react';
import { TechniqueSheet } from './ExerciseSheets';
import { imageUrl, loadLibrary, muscleDe, type LibraryExercise } from './exerciseLibrary';
import { Card, Empty } from './components';

const EQUIPMENT_DE: Record<string, string> = {
  barbell: 'Langhantel',
  dumbbell: 'Kurzhantel',
  cable: 'Kabelzug',
  machine: 'Maschine',
  'body only': 'Körpergewicht',
  kettlebells: 'Kugelhantel',
  bands: 'Band',
  'e-z curl bar': 'SZ-Stange',
  'exercise ball': 'Gymnastikball',
  'medicine ball': 'Medizinball',
  'foam roll': 'Faszienrolle',
  other: 'Andere',
};
const equipDe = (e?: string | null) => (e ? (EQUIPMENT_DE[e] ?? e) : 'Ohne Angabe');

const MUSCLE_FILTER = [
  'chest',
  'lats',
  'middle back',
  'lower back',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abdominals',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'adductors',
  'abductors',
  'neck',
];

const PAGE = 40;

/** Alle Übungen der Bibliothek, filterbar nach Muskel und Ausrüstung. */
export function LibraryView() {
  const [state, setState] = useState<{ status: 'loading' | 'ok' | 'error'; items: LibraryExercise[] }>({ status: 'loading', items: [] });
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equip, setEquip] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<LibraryExercise | null>(null);

  useEffect(() => {
    let alive = true;
    loadLibrary()
      .then((items) => alive && setState({ status: 'ok', items }))
      .catch(() => alive && setState({ status: 'error', items: [] }));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => setLimit(PAGE), [q, muscle, equip]);

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return state.items
      .filter((e) => e.category !== 'stretching' || muscle !== null || words.length > 0)
      .filter((e) => !muscle || e.primaryMuscles.includes(muscle))
      .filter((e) => !equip || e.equipment === equip)
      .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.items, q, muscle, equip]);

  if (state.status === 'loading') return <p className="muted">Übungsbibliothek wird geladen …</p>;
  if (state.status === 'error')
    return <Empty>Bibliothek nicht erreichbar. Beim ersten Mal braucht die App Internet, danach geht es offline.</Empty>;

  return (
    <>
      <Card>
        <input type="search" placeholder="Übung suchen (englisch, z. B. press)" aria-label="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} />
        <p className="muted small">Muskel</p>
        <div className="chips">
          <button className="chip" aria-pressed={muscle === null} onClick={() => setMuscle(null)}>
            Alle
          </button>
          {MUSCLE_FILTER.map((m) => (
            <button key={m} className="chip" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
              {muscleDe(m)}
            </button>
          ))}
        </div>
        <p className="muted small">Ausrüstung</p>
        <div className="chips">
          <button className="chip" aria-pressed={equip === null} onClick={() => setEquip(null)}>
            Alle
          </button>
          {Object.keys(EQUIPMENT_DE).map((e) => (
            <button key={e} className="chip" aria-pressed={equip === e} onClick={() => setEquip(equip === e ? null : e)}>
              {EQUIPMENT_DE[e]}
            </button>
          ))}
        </div>
      </Card>
      <Card title={`${filtered.length} Übungen`} icon="dumbbell">
        {filtered.length ? (
          <ul className="lib-list">
            {filtered.slice(0, limit).map((e) => (
              <li key={e.id}>
                <button onClick={() => setOpen(e)}>
                  {e.images[0] ? <img src={imageUrl(e.images[0])} alt="" loading="lazy" /> : <span className="lib-thumb" aria-hidden="true" />}
                  <span className="food-text">
                    <span>{e.name}</span>
                    <span className="muted small">
                      {e.primaryMuscles.map(muscleDe).join(', ')} · {equipDe(e.equipment)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Keine Übung passt zu den Filtern.</Empty>
        )}
        {filtered.length > limit && (
          <button className="block" onClick={() => setLimit((l) => l + PAGE)}>
            Mehr anzeigen
          </button>
        )}
        <p className="muted small">Übungen und Bilder: free-exercise-db (Public Domain).</p>
      </Card>
      {open && <TechniqueSheet name={open.name} search={open.name} libId={open.id} onClose={() => setOpen(null)} />}
    </>
  );
}
