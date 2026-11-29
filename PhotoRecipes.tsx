import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db, getSettings } from './db';
import { addDays, formatDay, todayISO } from './dates';
import { Icon } from './icons';
import { fmt } from './components';
import { toast } from './toast';
import {
  AISLE_NAMES,
  amountLabel,
  EMPTY_FILTER,
  filterRecipes,
  isHighProtein,
  loadCatalog,
  perServing,
  saltFromSodium,
  shoppingFromPlan,
  type PhotoCatalog,
  type PhotoFilter,
  type PhotoRecipe,
  type PlanEntry,
  type SortKey,
} from './photoCatalog';
import type { Meal } from './types';

type LogMeal = Omit<Meal, 'id' | 'date' | 'createdAt'>;

const CREDIT = 'Rezepte und Fotos: TheMealDB (themealdb.com), übersetzt. Nährwerte berechnet aus USDA FoodData Central.';

function useCatalog() {
  const [state, setState] = useState<{ data?: PhotoCatalog; error?: string }>({});
  useEffect(() => {
    let alive = true;
    loadCatalog(import.meta.env.BASE_URL)
      .then((data) => alive && setState({ data }))
      .catch(() => alive && setState({ error: 'Katalog konnte nicht geladen werden. Beim ersten Mal braucht es Internet.' }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

const thumb = (img: string) => `${img}/medium`;

/** Großer Katalog mit Fotos: Suche, Filter, Favoriten, Detail, Wochenplan. */
export function PhotoCatalogView({ onLog, plan }: { onLog: (m: LogMeal) => Promise<void>; plan?: boolean }) {
  const { data, error } = useCatalog();
  const [f, setF] = useState<PhotoFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<SortKey>('protein');
  const [open, setOpen] = useState<PhotoRecipe | null>(null);
  const [limit, setLimit] = useState(30);
  const favRows = useLiveQuery(() => db.recipeFavs.toArray(), [], [] as { id: string }[]);
  const favs = useMemo(() => new Set<string>(favRows.map((x) => x.id)), [favRows]);
  const list = useMemo(() => (data ? filterRecipes(data.recipes, f, favs, sort) : []), [data, f, favs, sort]);
  const cats = useMemo(() => (data ? [...new Set(data.recipes.map((r) => r.c))].sort((a, b) => a.localeCompare(b, 'de')) : []), [data]);

  useEffect(() => setLimit(30), [f, sort]);
  // Ernährungsform aus dem Profil: vegetarisch filtert von Anfang an.
  const diet = useLiveQuery(async () => (await getSettings()).diet, []);
  useEffect(() => {
    if (diet === 'vegetarisch') setF((x) => ({ ...x, veg: true }));
  }, [diet]);

  if (error) return <p className="muted">{error}</p>;
  if (!data) return <p className="muted">Rezepte werden geladen …</p>;
  if (open) return <PhotoDetail recipe={open} fav={favs.has(open.id)} onBack={() => setOpen(null)} onLog={onLog} />;
  if (plan) return <WeekPlan catalog={data} onOpen={setOpen} />;

  const set = (p: Partial<PhotoFilter>) => setF((x) => ({ ...x, ...p }));
  return (
    <div className="pcat">
      <input type="search" placeholder={`${data.recipes.length} Rezepte durchsuchen (Name, Zutat, Land)`} aria-label="Rezepte suchen" value={f.q} onChange={(e) => set({ q: e.target.value })} />
      <div className="chips scroll">
        <button className="chip" aria-pressed={f.protein} onClick={() => set({ protein: !f.protein })}>
          Eiweißreich
        </button>
        <button className="chip" aria-pressed={f.maxKcal === 600} onClick={() => set({ maxKcal: f.maxKcal === 600 ? null : 600 })}>
          ≤ 600 kcal
        </button>
        <button className="chip" aria-pressed={f.veg} onClick={() => set({ veg: !f.veg })}>
          Vegetarisch
        </button>
        <button className="chip" aria-pressed={f.favs} onClick={() => set({ favs: !f.favs })}>
          ♥ Favoriten{favs.size ? ` (${favs.size})` : ''}
        </button>
        <button className="chip" aria-pressed={f.german} onClick={() => set({ german: !f.german })}>
          Schritte auf Deutsch
        </button>
      </div>
      <div className="chips scroll">
        {cats.map((c) => (
          <button key={c} className="chip" aria-pressed={f.cat === c} onClick={() => set({ cat: f.cat === c ? null : c })}>
            {c}
          </button>
        ))}
      </div>
      <div className="row-between">
        <span className="muted small">
          {list.length} {list.length === 1 ? 'Rezept' : 'Rezepte'}
        </span>
        <label className="inline-label compact">
          <span className="muted small">Sortieren</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="protein">Meistes Eiweiß</option>
            <option value="kcalLow">Wenigste kcal</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
      </div>
      {list.length ? (
        <ul className="photo-grid">
          {list.slice(0, limit).map((r) => {
            const p = perServing(r);
            return (
              <li key={r.id}>
                <button onClick={() => setOpen(r)}>
                  <img src={thumb(r.img)} alt="" loading="lazy" decoding="async" />
                  {favs.has(r.id) && <span className="fav-dot">♥</span>}
                  {isHighProtein(r) && <span className="badge-diet">Eiweißreich</span>}
                  <strong>{r.t}</strong>
                  <span className="muted small">
                    {fmt(p.kcal)} kcal · {fmt(p.protein)} g P{r.inc ? ' · unvollst.' : ''}
                  </span>
                  <span className="muted small">{[r.o, r.c].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">Kein Rezept passt zu diesen Filtern.</p>
      )}
      {list.length > limit && (
        <button className="secondary block" onClick={() => setLimit((n) => n + 30)}>
          Mehr zeigen ({list.length - limit} weitere)
        </button>
      )}
      <p className="muted small">{CREDIT} Portionen sind ein Vorschlag (ca. 650 kcal), wenn das Rezept keine nennt.</p>
    </div>
  );
}

function PhotoDetail({ recipe: r, fav, onBack, onLog }: { recipe: PhotoRecipe; fav: boolean; onBack: () => void; onLog: (m: LogMeal) => Promise<void> }) {
  const [servings, setServings] = useState(r.s);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [planOpen, setPlanOpen] = useState(false);
  const p = perServing(r);
  const factor = servings / r.s;
  const today = todayISO();

  const toggleFav = async () => {
    if (fav) await db.recipeFavs.delete(r.id);
    else await db.recipeFavs.put({ id: r.id });
    toast(fav ? 'Aus Favoriten entfernt' : 'Zu Favoriten hinzugefügt');
  };
  const logOne = async () => {
    await onLog({
      name: r.t,
      kcal: p.kcal,
      protein: p.protein,
      carbs: p.carbs,
      fat: p.fat,
      fiber: p.fiber,
      sugar: p.sugar,
      satFat: p.satFat,
      salt: saltFromSodium(p.sodium),
      source: 'recipe',
      foodCode: `mealdb:${r.id}`,
    });
  };
  const toShopping = async () => {
    const items = shoppingFromPlan([{ date: today, recipeId: r.id, servings }], new Map([[r.id, r]]));
    await addShopping(items);
    toast(`${items.length} Zutaten auf der Einkaufsliste`);
  };
  const addPlan = async (date: string) => {
    await db.mealPlan.add({ date, recipeId: r.id, servings });
    setPlanOpen(false);
    toast(`Eingeplant: ${formatDay(date)}`);
  };

  return (
    <div className="pdetail">
      <button className="pill back" onClick={onBack}>
        ‹ Alle Rezepte
      </button>
      <img className="pdetail-img" src={`${r.img}/large`} alt={r.t} />
      <div className="row-between">
        <h3>{r.t}</h3>
        <button className="icon fav" aria-pressed={fav} aria-label={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} onClick={toggleFav}>
          {fav ? '♥' : '♡'}
        </button>
      </div>
      <p className="muted small">
        {[r.o, r.c].filter(Boolean).join(' · ')} · Original: {r.en}
      </p>

      <div className="stats">
        <div className="stat">
          <span>kcal</span>
          <strong>{fmt(p.kcal)}</strong>
        </div>
        <div className="stat">
          <span>Eiweiß</span>
          <strong>{fmt(p.protein)} g</strong>
        </div>
        <div className="stat">
          <span>Kohlenhydrate</span>
          <strong>{fmt(p.carbs)} g</strong>
        </div>
        <div className="stat">
          <span>Fett</span>
          <strong>{fmt(p.fat)} g</strong>
        </div>
      </div>
      <p className="muted small">
        Pro Portion ({r.s} {r.s === 1 ? 'Portion' : 'Portionen'} im Rezept) · Ballaststoffe {fmt(p.fiber, 1)} g · Zucker {fmt(p.sugar, 1)} g · Gesättigte Fette {fmt(p.satFat, 1)} g · Salz{' '}
        {fmt(saltFromSodium(p.sodium), 1)} g
      </p>
      {r.inc && <p className="warn small">Nährwerte unvollständig: Für mindestens eine größere Zutat gibt es keine Daten (unten mit * markiert).</p>}

      <div className="button-row">
        <button className="primary" onClick={logOne}>
          1 Portion eintragen
        </button>
        <button className="secondary" onClick={() => setPlanOpen((v) => !v)}>
          <Icon name="calendar" size={18} /> Planen
        </button>
      </div>
      {planOpen && (
        <div className="chips wrap" role="group" aria-label="Tag wählen">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => (
            <button key={d} className="chip" onClick={() => addPlan(d)}>
              {i === 0 ? 'Heute' : i === 1 ? 'Morgen' : formatDay(d)}
            </button>
          ))}
        </div>
      )}

      <div className="row-between">
        <h3>Zutaten</h3>
        <div className="stepper" aria-label="Portionen">
          <button aria-label="Weniger Portionen" disabled={servings <= 1} onClick={() => setServings((s) => s - 1)}>
            −
          </button>
          <span>
            {servings} {servings === 1 ? 'Portion' : 'Portionen'}
          </span>
          <button aria-label="Mehr Portionen" disabled={servings >= 12} onClick={() => setServings((s) => s + 1)}>
            +
          </button>
        </div>
      </div>
      <ul className="ing-list">
        {r.i.map((i, k) => (
          <li key={k}>
            <label className={checked.has(k) ? 'check-row done' : 'check-row'}>
              <input
                type="checkbox"
                checked={checked.has(k)}
                onChange={() =>
                  setChecked((c) => {
                    const n = new Set(c);
                    if (n.has(k)) n.delete(k);
                    else n.add(k);
                    return n;
                  })
                }
              />
              <span className="ing-text">
                <span>
                  {i.n}
                  {i.x ? '*' : ''}
                </span>
                <span className="muted small">{amountLabel(i, factor) || 'nach Bedarf'}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {r.i.some((i) => i.fry) && <p className="muted small">Frittieröl ist nur mit ca. 10 % gezählt (Richtwert für aufgenommenes Öl).</p>}
      <button className="secondary block" onClick={toShopping}>
        Zutaten auf die Einkaufsliste ({servings} {servings === 1 ? 'Portion' : 'Portionen'})
      </button>

      <h3>Zubereitung</h3>
      {r.st ? (
        <ol className="steps">
          {r.st.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ol>
      ) : (
        <>
          <p className="warn small">Diese Anleitung ist noch nicht übersetzt. Hier das englische Original:</p>
          <p className="original" lang="en">
            {r.se}
          </p>
        </>
      )}
      {r.yt && (
        <a className="link" href={r.yt} target="_blank" rel="noreferrer">
          Video auf YouTube ansehen ↗
        </a>
      )}
      <p className="muted small">{CREDIT} Mengen in Gramm sind umgerechnet und gerundet.</p>
    </div>
  );
}

async function addShopping(items: { name: string; grams: number; aisle: string; note?: string }[]) {
  const existing = await db.shopping.toArray();
  for (const i of items) {
    const hit = existing.find((e) => !e.done && e.name === i.name);
    if (hit?.id !== undefined) {
      const note = [hit.note, i.note].filter(Boolean).join(', ');
      await db.shopping.update(hit.id, { grams: hit.grams + i.grams, ...(note ? { note } : {}) });
    } else await db.shopping.add({ name: i.name, grams: i.grams, aisle: i.aisle, done: false, ...(i.note ? { note: i.note } : {}) });
  }
}

/** Wochenplan: Rezepte auf die nächsten 7 Tage, Einkaufsliste daraus. */
function WeekPlan({ catalog, onOpen }: { catalog: PhotoCatalog; onOpen: (r: PhotoRecipe) => void }) {
  const today = todayISO();
  const end = addDays(today, 6);
  const plan = useLiveQuery(() => db.mealPlan.where('date').between(today, end, true, true).toArray(), [today, end], [] as PlanEntry[]);
  const byId = useMemo(() => new Map(catalog.recipes.map((r) => [r.id, r])), [catalog]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const total = plan.reduce((t, e) => t + (byId.get(e.recipeId) ? perServing(byId.get(e.recipeId)!).kcal * e.servings : 0), 0);

  const shop = async () => {
    const items = shoppingFromPlan(plan, byId);
    await addShopping(items);
    toast(`${items.length} Zutaten aus dem Wochenplan auf der Einkaufsliste`);
  };

  if (!plan.length)
    return (
      <p className="muted">
        Noch nichts geplant. Öffne im Katalog ein Rezept und tippe auf <strong>Planen</strong>.
      </p>
    );

  return (
    <div className="weekplan">
      {days.map((d, i) => {
        const rows = plan.filter((e) => e.date === d);
        return (
          <section key={d}>
            <h3>{i === 0 ? `Heute · ${formatDay(d)}` : i === 1 ? `Morgen · ${formatDay(d)}` : formatDay(d)}</h3>
            {rows.length ? (
              <ul className="plan-list">
                {rows.map((e) => {
                  const r = byId.get(e.recipeId);
                  if (!r) return null;
                  return (
                    <li key={e.id}>
                      <button className="plan-item" onClick={() => onOpen(r)}>
                        <img src={`${r.img}/small`} alt="" loading="lazy" />
                        <span>
                          <strong>{r.t}</strong>
                          <span className="muted small">
                            {e.servings} {e.servings === 1 ? 'Portion' : 'Portionen'} · {fmt(perServing(r).kcal)} kcal je Portion
                          </span>
                        </span>
                      </button>
                      <button className="icon" aria-label={`${r.t} aus dem Plan entfernen`} onClick={() => e.id !== undefined && db.mealPlan.delete(e.id)}>
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted small">–</p>
            )}
          </section>
        );
      })}
      <p className="muted small">
        {plan.length} Gerichte geplant · zusammen ca. {fmt(total)} kcal
      </p>
      <button className="primary block" onClick={shop}>
        Alle Zutaten auf die Einkaufsliste
      </button>
      <p className="muted small">Regale: {Object.values(AISLE_NAMES).join(', ')}. Salz, Pfeffer und Wasser werden weggelassen.</p>
    </div>
  );
}
