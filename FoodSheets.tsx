import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from './db';
import { OFF_ATTRIBUTION, SLOT_LABELS, isValidBarcode, macrosFor, newId, searchFoods, slotOf } from './food';
import { FoodApiError, lookupBarcode, rememberFood, searchOnline } from './foodApi';
import { ScanError, startScanner } from './scanner';
import { toast } from './toast';
import { fmt } from './components';
import { MEAL_SLOTS, type Food, type Meal, type Per100 } from './types';

const parse = (v: string): number => Number.parseFloat(v.replace(',', '.'));

export function MacroLine({ m, grams }: { m: Per100; grams?: number }) {
  return (
    <span className="macro-line">
      {grams !== undefined && <>{fmt(grams)} g · </>}
      <strong>{fmt(m.kcal)} kcal</strong> · {fmt(m.protein)} P · {fmt(m.carbs)} K · {fmt(m.fat)} F
    </span>
  );
}

function FoodRow({ food, onClick }: { food: Food; onClick: () => void }) {
  return (
    <li>
      <button className="food-row" onClick={onClick}>
        {food.image ? <img src={food.image} alt="" loading="lazy" /> : <span className="food-thumb" aria-hidden="true" />}
        <span className="food-text">
          <span>
            {food.favorite && <span aria-label="Favorit">★ </span>}
            {food.name}
          </span>
          <span className="muted small">
            {food.brand ? `${food.brand} · ` : ''}
            {fmt(food.per100.kcal)} kcal · {fmt(food.per100.protein, 1)} g P pro 100 g
            {food.source === 'own' ? ' · eigenes' : ''}
          </span>
        </span>
      </button>
    </li>
  );
}

type View = { kind: 'search' } | { kind: 'scan' } | { kind: 'detail'; food: Food } | { kind: 'own'; code?: string };

/**
 * Lebensmittel finden (lokal, online, Scan oder selbst anlegen) und Menge wählen.
 * Wird für das Tagesprotokoll und für Rezept-Zutaten genutzt.
 */
export function FoodPicker({
  start = 'search',
  confirmLabel,
  onPick,
}: {
  start?: 'search' | 'scan' | 'own';
  confirmLabel: string;
  onPick: (food: Food, grams: number) => void | Promise<void>;
}) {
  const [view, setView] = useState<View>(start === 'own' ? { kind: 'own' } : { kind: start });
  if (view.kind === 'scan')
    return (
      <ScanView
        onFound={(food) => setView({ kind: 'detail', food })}
        onMissing={(code) => setView({ kind: 'own', code })}
        onBack={() => setView({ kind: 'search' })}
      />
    );
  if (view.kind === 'detail')
    return <FoodDetail food={view.food} confirmLabel={confirmLabel} onBack={() => setView({ kind: 'search' })} onPick={onPick} />;
  if (view.kind === 'own')
    return (
      <OwnFoodForm
        code={view.code}
        onSaved={(food) => setView({ kind: 'detail', food })}
        onBack={() => setView({ kind: 'search' })}
      />
    );
  return (
    <SearchView
      onSelect={(food) => setView({ kind: 'detail', food })}
      onScan={() => setView({ kind: 'scan' })}
      onOwn={() => setView({ kind: 'own' })}
    />
  );
}

function SearchView({ onSelect, onScan, onOwn }: { onSelect: (f: Food) => void; onScan: () => void; onOwn: () => void }) {
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<{ state: 'idle' | 'loading' | 'done' | 'error'; items: Food[]; error?: string; for?: string }>({
    state: 'idle',
    items: [],
  });
  const foods = useLiveQuery(() => db.foods.toArray(), [], [] as Food[]);
  const local = q.trim() ? searchFoods(foods, q) : foods.filter((f) => f.favorite).slice(0, 20);
  const localCodes = new Set(local.map((f) => f.code));

  const runOnline = async () => {
    const query = q.trim();
    if (query.length < 2) return;
    if (/^\d{8,14}$/.test(query)) {
      setOnline({ state: 'loading', items: [], for: query });
      try {
        const food = await lookupBarcode(query);
        if (food) onSelect(food);
        else setOnline({ state: 'done', items: [], for: query });
      } catch (e) {
        setOnline({ state: 'error', items: [], error: e instanceof FoodApiError ? e.message : 'Fehler bei der Suche.' });
      }
      return;
    }
    setOnline({ state: 'loading', items: [], for: query });
    try {
      setOnline({ state: 'done', items: await searchOnline(query), for: query });
    } catch (e) {
      setOnline({ state: 'error', items: [], error: e instanceof FoodApiError ? e.message : 'Fehler bei der Suche.' });
    }
  };

  return (
    <>
      <form
        className="search-row"
        onSubmit={(e) => {
          e.preventDefault();
          void runOnline();
        }}
      >
        <input
          type="search"
          enterKeyHint="search"
          placeholder="z. B. Skyr, Haferflocken, Barcode"
          aria-label="Lebensmittel suchen"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
        <button className="primary" type="submit" disabled={q.trim().length < 2 || online.state === 'loading'}>
          Online
        </button>
      </form>
      <div className="button-row">
        <button onClick={onScan}>Barcode scannen</button>
        <button onClick={onOwn}>Eigenes anlegen</button>
      </div>

      {local.length > 0 && (
        <>
          <h3>{q.trim() ? 'Gespeichert' : 'Favoriten'}</h3>
          <ul className="pick-list">
            {local.map((f) => (
              <FoodRow key={f.code} food={f} onClick={() => onSelect(f)} />
            ))}
          </ul>
        </>
      )}
      {!q.trim() && !local.length && <p className="muted">Tippe einen Namen und dann „Online“, oder scanne einen Barcode. Mit ★ markierte Lebensmittel erscheinen hier.</p>}

      {online.state === 'loading' && <p className="muted">Suche in Open Food Facts …</p>}
      {online.state === 'error' && <p className="muted">{online.error}</p>}
      {online.state === 'done' && (
        <>
          <h3>Open Food Facts</h3>
          {online.items.filter((f) => !localCodes.has(f.code)).length ? (
            <ul className="pick-list">
              {online.items
                .filter((f) => !localCodes.has(f.code))
                .map((f) => (
                  <FoodRow key={f.code} food={f} onClick={() => onSelect(f)} />
                ))}
            </ul>
          ) : (
            <p className="muted">Nichts mit Nährwerten gefunden für „{online.for}“. Anders formulieren oder selbst anlegen.</p>
          )}
          <p className="muted small">Werte stammen von Freiwilligen und können fehlerhaft sein. Im Zweifel mit der Packung vergleichen.</p>
        </>
      )}
      <p className="muted small attribution">{OFF_ATTRIBUTION}</p>
    </>
  );
}

function FoodDetail({
  food,
  confirmLabel,
  onBack,
  onPick,
}: {
  food: Food;
  confirmLabel: string;
  onBack: () => void;
  onPick: (food: Food, grams: number) => void | Promise<void>;
}) {
  const stored = useLiveQuery(() => db.foods.get(food.code), [food.code]);
  const current = stored ?? food;
  const [grams, setGrams] = useState(String(food.serving ?? 100));
  const g = parse(grams);
  const valid = Number.isFinite(g) && g > 0 && g <= 5000;
  const options = [...new Set([50, 100, 150, 200, ...(food.serving ? [food.serving] : [])])].sort((a, b) => a - b);

  const toggleFavorite = async () => {
    await db.foods.put({ ...current, favorite: !current.favorite, updatedAt: Date.now() });
    toast(current.favorite ? 'Aus Favoriten entfernt' : 'Als Favorit gemerkt');
  };

  return (
    <div className="food-detail">
      <button className="link" onClick={onBack}>
        ← Zurück
      </button>
      <div className="row-between">
        <div>
          <h3>{current.name}</h3>
          {current.brand && <p className="muted">{current.brand}</p>}
        </div>
        <button className="icon star" aria-pressed={Boolean(current.favorite)} aria-label="Favorit" onClick={toggleFavorite}>
          {current.favorite ? '★' : '☆'}
        </button>
      </div>
      <p className="muted small">
        Pro 100 g: <MacroLine m={current.per100} />
      </p>
      <label>
        Menge in Gramm
        <input inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
      </label>
      <div className="chips">
        {options.map((o) => (
          <button key={o} className="chip" aria-pressed={g === o} onClick={() => setGrams(String(o))}>
            {o === food.serving ? `Portion ${o} g` : `${o} g`}
          </button>
        ))}
      </div>
      {valid && (
        <p className="macro-preview">
          <MacroLine m={macrosFor(current.per100, g)} />
        </p>
      )}
      <button
        className="primary block"
        disabled={!valid}
        onClick={async () => {
          await rememberFood(current);
          await onPick(current, Math.round(g));
        }}
      >
        {confirmLabel}
      </button>
      {current.source === 'off' && (
        <p className="muted small">
          Barcode {current.code} · {OFF_ATTRIBUTION}
        </p>
      )}
    </div>
  );
}

function ScanView({ onFound, onMissing, onBack }: { onFound: (f: Food) => void; onMissing: (code: string) => void; onBack: () => void }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<string>('Kamera wird gestartet …');
  const [manual, setManual] = useState('');

  const handle = async (code: string) => {
    setStatus(`Gefunden: ${code}. Suche Produkt …`);
    try {
      const food = await lookupBarcode(code);
      if (food) onFound(food);
      else {
        toast('Produkt nicht in Open Food Facts');
        onMissing(code);
      }
    } catch (e) {
      setStatus(e instanceof FoodApiError ? e.message : 'Fehler beim Nachschlagen.');
    }
  };

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    if (video.current) {
      startScanner(video.current, (code) => void handle(code))
        .then((s) => {
          if (cancelled) s();
          else {
            stop = s;
            setStatus('Barcode in den Rahmen halten.');
          }
        })
        .catch((e) => setStatus(e instanceof ScanError ? e.message : 'Kamera nicht verfügbar. Barcode bitte eintippen.'));
    }
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const manualValid = isValidBarcode(manual.trim());

  return (
    <div>
      <button className="link" onClick={onBack}>
        ← Zur Suche
      </button>
      <div className="scanner">
        <video ref={video} playsInline muted />
        <span className="scan-frame" aria-hidden="true" />
      </div>
      <p className="muted" role="status">
        {status}
      </p>
      <form
        className="search-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (manualValid) void handle(manual.trim());
        }}
      >
        <input inputMode="numeric" placeholder="Barcode eintippen" aria-label="Barcode eintippen" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button type="submit" disabled={!manualValid}>
          Suchen
        </button>
      </form>
      {manual.length >= 8 && !manualValid && <p className="muted small">Die Prüfziffer passt nicht. Bitte Zahl prüfen.</p>}
    </div>
  );
}

function OwnFoodForm({ code, onSaved, onBack }: { code?: string; onSaved: (f: Food) => void; onBack: () => void }) {
  const [f, setF] = useState({ name: '', brand: '', kcal: '', protein: '', carbs: '', fat: '', serving: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const kcal = parse(f.kcal);
  const valid = f.name.trim().length > 0 && Number.isFinite(kcal) && kcal >= 0 && kcal <= 950;

  const save = async () => {
    if (!valid) return;
    const n = (v: string) => (Number.isFinite(parse(v)) ? Math.max(0, parse(v)) : 0);
    const serving = parse(f.serving);
    const food: Food = {
      code: code ?? newId('own'),
      name: f.name.trim(),
      ...(f.brand.trim() ? { brand: f.brand.trim() } : {}),
      per100: { kcal: Math.round(kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat) },
      ...(Number.isFinite(serving) && serving > 0 ? { serving: Math.round(serving) } : {}),
      source: 'own',
      favorite: true,
      updatedAt: Date.now(),
    };
    await db.foods.put(food);
    toast('Lebensmittel gespeichert');
    onSaved(food);
  };

  return (
    <div>
      <button className="link" onClick={onBack}>
        ← Zurück
      </button>
      <h3>Eigenes Lebensmittel</h3>
      {code && <p className="muted small">Barcode {code} – wird beim nächsten Scan direkt erkannt.</p>}
      <label>
        Name
        <input value={f.name} onChange={set('name')} placeholder="z. B. Mamas Linseneintopf" />
      </label>
      <label>
        Marke (optional)
        <input value={f.brand} onChange={set('brand')} />
      </label>
      <p className="muted small">Nährwerte pro 100 g (steht auf der Packung)</p>
      <div className="macro-grid">
        <label>
          kcal
          <input inputMode="decimal" value={f.kcal} onChange={set('kcal')} />
        </label>
        <label>
          Protein g
          <input inputMode="decimal" value={f.protein} onChange={set('protein')} />
        </label>
        <label>
          Kohlenh. g
          <input inputMode="decimal" value={f.carbs} onChange={set('carbs')} />
        </label>
        <label>
          Fett g
          <input inputMode="decimal" value={f.fat} onChange={set('fat')} />
        </label>
      </div>
      <label>
        Portion in g (optional)
        <input inputMode="decimal" value={f.serving} onChange={set('serving')} />
      </label>
      <button className="primary block" disabled={!valid} onClick={save}>
        Speichern
      </button>
    </div>
  );
}

/** Schnelleintrag: nur Kalorien und Makros, ohne Lebensmittel. */
export function QuickAdd({ onAdd }: { onAdd: (meal: Pick<Meal, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat'>) => void | Promise<void> }) {
  const [f, setF] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const kcal = parse(f.kcal);
  const valid = Number.isFinite(kcal) && kcal > 0 && kcal < 10000;
  const n = (v: string) => (Number.isFinite(parse(v)) ? Math.max(0, parse(v)) : 0);
  return (
    <div>
      <label>
        Bezeichnung (optional)
        <input value={f.name} onChange={set('name')} placeholder="z. B. Restaurant, Mensa" />
      </label>
      <div className="macro-grid">
        <label>
          kcal
          <input inputMode="decimal" value={f.kcal} onChange={set('kcal')} autoFocus />
        </label>
        <label>
          Protein g
          <input inputMode="decimal" value={f.protein} onChange={set('protein')} />
        </label>
        <label>
          Kohlenh. g
          <input inputMode="decimal" value={f.carbs} onChange={set('carbs')} />
        </label>
        <label>
          Fett g
          <input inputMode="decimal" value={f.fat} onChange={set('fat')} />
        </label>
      </div>
      <button
        className="primary block"
        disabled={!valid}
        onClick={() => onAdd({ name: f.name.trim() || 'Schnelleintrag', kcal: Math.round(kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat) })}
      >
        Eintragen
      </button>
      <p className="muted small">Gut, wenn du unterwegs schätzt. Protein lohnt sich trotzdem einzutragen.</p>
    </div>
  );
}

/** Eintrag bearbeiten: Menge ändern (wenn Nährwerte pro 100 g bekannt) oder löschen. */
export function EditMeal({ meal, onDone }: { meal: Meal; onDone: () => void }) {
  const [grams, setGrams] = useState(String(meal.grams ?? ''));
  const g = parse(grams);
  const canScale = Boolean(meal.per100);
  const valid = canScale && Number.isFinite(g) && g > 0 && g <= 5000;

  const save = async () => {
    if (!valid || !meal.per100 || meal.id === undefined) return;
    await db.meals.update(meal.id, { ...macrosFor(meal.per100, g), grams: Math.round(g) });
    toast('Geändert');
    onDone();
  };
  const remove = async () => {
    if (meal.id !== undefined) await db.meals.delete(meal.id);
    toast('Eintrag gelöscht');
    onDone();
  };

  return (
    <div>
      <p>
        <MacroLine m={meal} grams={meal.grams} />
      </p>
      <div className="move-slot">
        <span className="muted small">Verschieben nach</span>
        <div className="chips wrap" role="radiogroup" aria-label="Mahlzeit">
          {MEAL_SLOTS.map((s) => (
            <button
              key={s}
              className="chip"
              role="radio"
              aria-checked={slotOf(meal) === s}
              onClick={async () => {
                if (meal.id === undefined || slotOf(meal) === s) return;
                await db.meals.update(meal.id, { slot: s });
                toast(`Verschoben: ${SLOT_LABELS[s]}`);
                onDone();
              }}
            >
              {SLOT_LABELS[s]}
            </button>
          ))}
        </div>
      </div>
      {canScale ? (
        <>
          <label>
            Menge in Gramm
            <input inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
          </label>
          {valid && (
            <p className="macro-preview">
              <MacroLine m={macrosFor(meal.per100!, g)} />
            </p>
          )}
          <button className="primary block" disabled={!valid} onClick={save}>
            Speichern
          </button>
        </>
      ) : (
        <p className="muted">Dieser Eintrag hat keine Nährwerte pro 100 g. Löschen und neu eintragen, um ihn zu ändern.</p>
      )}
      <button className="danger-outline block" onClick={remove}>
        Löschen
      </button>
    </div>
  );
}
