import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState, type ReactNode } from 'react';
import { db } from './db';
import { addDays, todayISO } from './dates';
import { FoodApiError, lookupBarcode, rememberFood, searchOnline } from './foodApi';
import { OFF_ATTRIBUTION, SLOT_HOUR, SLOT_LABELS, frequentMeals, macrosFor, searchFoods } from './food';
import { FoodPicker, QuickAdd } from './FoodSheets';
import { FoodPhoto } from './FoodPhoto';
import { RecipeBrowser } from './RecipeBrowser';
import { Icon } from './icons';
import { fmt } from './components';
import { toast } from './toast';
import type { Food, Meal, MealSlot, MealSource, Per100, Settings } from './types';

/** Etwas, das man eintragen kann: Lebensmittel (pro 100 g) oder eine feste Portion (z. B. Schnelleintrag). */
interface Item {
  key: string;
  name: string;
  sub?: string;
  per100?: Per100;
  /** Vorschlag in Gramm (letzte Menge oder Portion). */
  grams?: number;
  serving?: number;
  /** Nährwerte einer Portion, wenn es keine Werte pro 100 g gibt. */
  portion?: Per100;
  source: MealSource;
  foodCode?: string;
  food?: Food;
}

type Unit = 'g' | 'portion';
interface Line {
  item: Item;
  amount: number;
  unit: Unit;
}

const lineMacros = (l: Line): Per100 => {
  if (l.item.per100) {
    const grams = l.unit === 'g' ? l.amount : l.amount * (l.item.serving ?? l.item.grams ?? 100);
    return macrosFor(l.item.per100, grams);
  }
  const p = l.item.portion!;
  const f = l.amount;
  return { kcal: Math.round(p.kcal * f), protein: Math.round(p.protein * f * 10) / 10, carbs: Math.round(p.carbs * f * 10) / 10, fat: Math.round(p.fat * f * 10) / 10 };
};
const lineGrams = (l: Line): number | undefined =>
  l.item.per100 ? Math.round(l.unit === 'g' ? l.amount : l.amount * (l.item.serving ?? l.item.grams ?? 100)) : undefined;

const fromFood = (f: Food): Item => ({
  key: `f:${f.code}`,
  name: f.name,
  ...(f.brand ? { sub: f.brand } : {}),
  per100: f.per100,
  ...(f.serving ? { serving: f.serving, grams: f.serving } : { grams: 100 }),
  source: 'food-db',
  foodCode: f.code,
  food: f,
});

const fromMeal = (m: Meal): Item =>
  m.per100 && m.grams
    ? { key: `m:${m.foodCode ?? m.name}`, name: m.name, per100: m.per100, grams: m.grams, source: m.source === 'import' ? 'manual' : m.source, ...(m.foodCode ? { foodCode: m.foodCode } : {}) }
    : {
        key: `m:${m.name.toLowerCase()}`,
        name: m.name,
        portion: { kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat },
        source: m.source === 'import' ? 'manual' : m.source,
      };

type Tab = 'frequent' | 'recent' | 'favorites';
type View = 'list' | 'scan' | 'own' | 'photo' | 'recipes' | 'quick' | { amount: Item; edit?: number };

/** Hinzufügen-Bildschirm: Suche, Häufig/Zuletzt/Favoriten, mehrere Einträge sammeln und einmal „Fertig“. */
export function AddFood({
  slot,
  date,
  settings,
  openKcal,
  openProtein,
  onDone,
}: {
  slot: MealSlot;
  date: string;
  settings: Settings;
  openKcal: number;
  openProtein: number;
  onDone: () => void;
}) {
  const today = todayISO();
  const [view, setView] = useState<View>('list');
  const [tab, setTab] = useState<Tab>('frequent');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState<Line[]>([]);
  const [online, setOnline] = useState<{ state: 'idle' | 'loading' | 'done' | 'error'; items: Food[]; msg?: string }>({ state: 'idle', items: [] });
  const recent = useLiveQuery(() => db.meals.where('date').between(addDays(today, -60), today, true, true).toArray(), [today], [] as Meal[]);
  const foods = useLiveQuery(() => db.foods.toArray(), [], [] as Food[]);

  const lists = useMemo(() => {
    const usable = recent.filter((m) => m.source !== 'import' || m.foodCode);
    const frequent = frequentMeals(usable.filter((m) => m.source !== 'quick'), 25).map((f) => fromMeal(f.meal));
    const seen = new Set<string>();
    const latest = [...usable]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(fromMeal)
      .filter((i) => (seen.has(i.key) ? false : (seen.add(i.key), true)))
      .slice(0, 25);
    const favorites = foods.filter((f) => f.favorite).map(fromFood);
    return { frequent, recent: latest, favorites };
  }, [recent, foods]);

  const query = q.trim();
  const local = query ? searchFoods(foods, query, 20).map(fromFood) : [];
  const fromHistory = query ? lists.recent.filter((i) => i.name.toLowerCase().includes(query.toLowerCase())).slice(0, 8) : [];
  const shown: Item[] = query ? [...fromHistory, ...local.filter((l) => !fromHistory.some((h) => h.key === l.key))] : lists[tab];

  const runOnline = async () => {
    if (query.length < 2) return;
    setOnline({ state: 'loading', items: [] });
    try {
      if (/^\d{8,14}$/.test(query)) {
        const f = await lookupBarcode(query);
        if (f) {
          setOnline({ state: 'idle', items: [] });
          setView({ amount: fromFood(f) });
        } else setOnline({ state: 'done', items: [], msg: 'Kein Produkt mit diesem Barcode gefunden.' });
        return;
      }
      setOnline({ state: 'done', items: await searchOnline(query) });
    } catch (e) {
      setOnline({ state: 'error', items: [], msg: e instanceof FoodApiError ? e.message : 'Suche fehlgeschlagen.' });
    }
  };

  const stamp = (i: number) => (date === today ? Date.now() + i : new Date(`${date}T${String(SLOT_HOUR[slot]).padStart(2, '0')}:00:00`).getTime() + i);

  const finish = async () => {
    if (!cart.length) return onDone();
    await db.meals.bulkAdd(
      cart.map((l, i) => {
        const m = lineMacros(l);
        const grams = lineGrams(l);
        return {
          date,
          name: l.item.name,
          ...m,
          ...(grams ? { grams } : {}),
          source: l.item.source,
          ...(l.item.foodCode ? { foodCode: l.item.foodCode } : {}),
          ...(l.item.per100 ? { per100: l.item.per100 } : {}),
          slot,
          createdAt: stamp(i),
        };
      }),
    );
    for (const l of cart) if (l.item.food) await rememberFood(l.item.food);
    const kcal = cart.reduce((t, l) => t + lineMacros(l).kcal, 0);
    toast(`${SLOT_LABELS[slot]}: ${cart.length} ${cart.length === 1 ? 'Eintrag' : 'Einträge'}, ${fmt(kcal)} kcal`);
    onDone();
  };

  const addDirect = async (items: Omit<Meal, 'id' | 'date' | 'createdAt'>[]) => {
    await db.meals.bulkAdd(items.map((m, i) => ({ ...m, date, slot, createdAt: stamp(i) })));
    toast(`${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'} bei ${SLOT_LABELS[slot]}`);
    onDone();
  };

  if (view === 'scan' || view === 'own')
    return (
      <SubView title={view === 'scan' ? 'Barcode scannen' : 'Eigenes Lebensmittel'} onBack={() => setView('list')}>
        <FoodPicker
          start={view}
          confirmLabel="Zur Auswahl hinzufügen"
          onPick={(food, grams) => {
            setCart((c) => [...c, { item: fromFood(food), amount: grams, unit: 'g' }]);
            setView('list');
          }}
        />
      </SubView>
    );
  if (view === 'photo')
    return (
      <SubView title="Foto (KI)" onBack={() => setView('list')}>
        <FoodPhoto settings={settings} onAdd={addDirect} />
      </SubView>
    );
  if (view === 'recipes')
    return (
      <SubView title="Rezepte" onBack={() => setView('list')}>
        <RecipeBrowser openKcal={openKcal} openProtein={openProtein} onLog={async (m) => addDirect([m])} />
      </SubView>
    );
  if (view === 'quick')
    return (
      <SubView title="Schnelleintrag" onBack={() => setView('list')}>
        <QuickAdd
          onAdd={(m) => {
            setCart((c) => [...c, { item: { key: `q:${Date.now()}`, name: m.name, portion: m, source: 'quick' }, amount: 1, unit: 'portion' }]);
            setView('list');
          }}
        />
      </SubView>
    );
  if (typeof view === 'object') {
    const editIdx = view.edit;
    return (
      <AmountPad
        item={view.amount}
        initial={editIdx !== undefined ? cart[editIdx] : undefined}
        onCancel={() => setView('list')}
        onConfirm={(line) => {
          setCart((c) => (editIdx !== undefined ? c.map((x, i) => (i === editIdx ? line : x)) : [...c, line]));
          setView('list');
        }}
        onRemove={
          editIdx !== undefined
            ? () => {
                setCart((c) => c.filter((_, i) => i !== editIdx));
                setView('list');
              }
            : undefined
        }
      />
    );
  }

  const total = cart.reduce((t, l) => t + lineMacros(l).kcal, 0);

  return (
    <div className="addfood">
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
          placeholder={`Was hattest du zum ${SLOT_LABELS[slot] === 'Snacks' ? 'Snack' : SLOT_LABELS[slot]}?`}
          aria-label="Lebensmittel suchen"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOnline({ state: 'idle', items: [] });
          }}
        />
        <button className="primary" type="submit" disabled={query.length < 2 || online.state === 'loading'}>
          Online
        </button>
      </form>

      <div className="add-tiles">
        <button onClick={() => setView('scan')}>
          <Icon name="barcode" size={22} />
          Barcode
        </button>
        <button onClick={() => setView('photo')}>
          <Icon name="camera" size={22} />
          Foto
        </button>
        <button onClick={() => setView('recipes')}>
          <Icon name="food" size={22} />
          Rezepte
        </button>
        <button onClick={() => setView('quick')}>
          <Icon name="edit" size={22} />
          Schnell
        </button>
      </div>

      {!query && (
        <div className="segmented" role="radiogroup" aria-label="Liste">
          {(
            [
              ['frequent', 'Häufig'],
              ['recent', 'Zuletzt'],
              ['favorites', 'Favoriten'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="radio" aria-checked={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      )}

      <ItemList items={shown} cart={cart} onPick={(i) => setView({ amount: i })} />
      {!shown.length && !query && (
        <p className="muted small">
          {tab === 'favorites' ? 'Noch keine Favoriten. Beim Lebensmittel auf ☆ tippen.' : 'Noch nichts eingetragen. Suche oben oder scanne einen Barcode.'}
        </p>
      )}
      {query && !shown.length && online.state === 'idle' && <p className="muted small">Nichts gespeichert. Tippe auf „Online“, um Open Food Facts zu durchsuchen.</p>}
      {online.state === 'loading' && <p className="muted">Suche in Open Food Facts …</p>}
      {(online.state === 'error' || (online.state === 'done' && online.msg)) && <p className="muted">{online.msg}</p>}
      {online.state === 'done' && online.items.length > 0 && (
        <>
          <h3>Open Food Facts</h3>
          <ItemList items={online.items.map(fromFood).filter((i) => !shown.some((s) => s.key === i.key))} cart={cart} onPick={(i) => setView({ amount: i })} />
          <p className="muted small">{OFF_ATTRIBUTION}. Werte stammen von Freiwilligen, im Zweifel mit der Packung vergleichen.</p>
        </>
      )}

      <button className="link" onClick={() => setView('own')}>
        + Eigenes Lebensmittel anlegen
      </button>

      {cart.length > 0 && (
        <div className="cart">
          <h3>Ausgewählt</h3>
          <ul className="cart-list">
            {cart.map((l, i) => (
              <li key={i}>
                <button onClick={() => setView({ amount: l.item, edit: i })}>
                  <span>{l.item.name}</span>
                  <span className="muted small">
                    {l.unit === 'g' ? `${fmt(l.amount)} g` : `${fmt(l.amount, l.amount % 1 ? 1 : 0)} × Portion`} · {fmt(lineMacros(l).kcal)} kcal
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="add-footer">
        <button className="primary block" onClick={finish}>
          {cart.length ? `Fertig · ${cart.length} ${cart.length === 1 ? 'Eintrag' : 'Einträge'} · ${fmt(total)} kcal` : 'Fertig'}
        </button>
      </div>
    </div>
  );
}

function SubView({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div>
      <button className="pill back" onClick={onBack}>
        ‹ Zurück zur Auswahl
      </button>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function ItemList({ items, cart, onPick }: { items: Item[]; cart: Line[]; onPick: (i: Item) => void }) {
  if (!items.length) return null;
  return (
    <ul className="item-list">
      {items.map((i) => {
        const n = cart.filter((l) => l.item.key === i.key).length;
        const kcal = i.per100 ? macrosFor(i.per100, i.grams ?? 100).kcal : i.portion!.kcal;
        return (
          <li key={i.key}>
            <button onClick={() => onPick(i)}>
              <span className="item-text">
                <span>{i.name}</span>
                <span className="muted small">
                  {i.sub ? `${i.sub} · ` : ''}
                  {i.per100 ? `${fmt(i.grams ?? 100)} g` : 'Portion'} · {fmt(kcal)} kcal
                </span>
              </span>
              <span className={n ? 'item-add on' : 'item-add'} aria-label={n ? `${n} ausgewählt` : 'Hinzufügen'}>
                {n ? <Icon name="check" size={18} /> : <Icon name="plus" size={18} />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];

/** Menge mit großem Zahlenblock: Gramm oder Portionen. */
function AmountPad({
  item,
  initial,
  onConfirm,
  onCancel,
  onRemove,
}: {
  item: Item;
  initial?: Line | undefined;
  onConfirm: (l: Line) => void;
  onCancel: () => void;
  onRemove?: (() => void) | undefined;
}) {
  const canGrams = Boolean(item.per100);
  const portionG = item.serving ?? (canGrams ? undefined : undefined);
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? (canGrams ? 'g' : 'portion'));
  const [text, setText] = useState(initial ? String(initial.amount).replace('.', ',') : canGrams ? String(item.grams ?? 100) : '1');
  const amount = Number.parseFloat(text.replace(',', '.'));
  const valid = Number.isFinite(amount) && amount > 0 && amount <= (unit === 'g' ? 5000 : 20);
  const line: Line = { item, amount: valid ? amount : 0, unit };
  const m = lineMacros(line);
  const press = (k: string) =>
    setText((t) => {
      if (k === '⌫') return t.slice(0, -1);
      if (k === ',' && t.includes(',')) return t;
      const next = t === '0' && k !== ',' ? k : t + k;
      return next.length > 6 ? t : next;
    });
  const presets = unit === 'g' ? [...new Set([50, 100, 150, 200, ...(item.grams ? [item.grams] : []), ...(portionG ? [portionG] : [])])].sort((a, b) => a - b) : [0.5, 1, 1.5, 2];

  return (
    <div className="amount">
      <button className="pill back" onClick={onCancel}>
        ‹ Zurück
      </button>
      <h3>{item.name}</h3>
      {item.sub && <p className="muted">{item.sub}</p>}
      <div className="amount-display" aria-live="polite">
        <strong>{text || '0'}</strong>
        <span>{unit === 'g' ? 'g' : text === '1' ? 'Portion' : 'Portionen'}</span>
      </div>
      <p className="amount-macros">
        <strong>{fmt(m.kcal)} kcal</strong> · {fmt(m.protein, 1)} g P · {fmt(m.carbs, 1)} g K · {fmt(m.fat, 1)} g F
      </p>
      {canGrams && (
        <div className="segmented two" role="radiogroup" aria-label="Einheit">
          <button
            role="radio"
            aria-checked={unit === 'g'}
            onClick={() => {
              setUnit('g');
              setText(String(item.grams ?? 100));
            }}
          >
            Gramm
          </button>
          <button
            role="radio"
            aria-checked={unit === 'portion'}
            onClick={() => {
              setUnit('portion');
              setText('1');
            }}
          >
            Portion ({fmt(item.serving ?? item.grams ?? 100)} g)
          </button>
        </div>
      )}
      <div className="chips wrap">
        {presets.map((p) => (
          <button key={p} className="chip" aria-pressed={amount === p} onClick={() => setText(String(p).replace('.', ','))}>
            {unit === 'g' ? `${p} g` : `${String(p).replace('.', ',')} ×`}
          </button>
        ))}
      </div>
      <div className="keypad">
        {KEYS.map((k) => (
          <button key={k} onClick={() => press(k)} aria-label={k === '⌫' ? 'Löschen' : k}>
            {k}
          </button>
        ))}
      </div>
      <button className="primary block" disabled={!valid} onClick={() => onConfirm(line)}>
        {onRemove ? 'Übernehmen' : 'Hinzufügen'}
      </button>
      {onRemove && (
        <button className="danger-outline block" onClick={onRemove}>
          Aus der Auswahl entfernen
        </button>
      )}
    </div>
  );
}
