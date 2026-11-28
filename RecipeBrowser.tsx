import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from './db';
import { macrosFor, newId, recipeTotals } from './food';
import { MacroLine } from './FoodSheets';
import { RecipeArt } from './RecipeArt';
import { CATALOG } from './recipeCatalog';
import {
  DIET_LABELS,
  EXTRA_LABELS,
  GOAL_LABELS,
  MEAL_LABELS,
  TIME_LABELS,
  alternatives,
  dietOf,
  fitScore,
  goalsOf,
  ingredient,
  matchesDiet,
  perPortion,
  swapGrams,
  timeOfRecipe,
  totals,
  type CatalogRecipe,
  type Diet,
  type Extra,
  type Goal,
  type Line,
  type MealType,
  type TimeBucket,
} from './recipeData';
import { Recipes, resizeImage } from './RecipeSheets';
import { PhotoCatalogView } from './PhotoRecipes';
import { toast } from './toast';
import { fmt } from './components';
import type { Meal, Per100, Recipe, RecipePhoto, ShoppingItem } from './types';

type LogMeal = Omit<Meal, 'id' | 'date' | 'createdAt'>;

interface Filters {
  diet: Diet | null;
  goal: Goal | null;
  meal: MealType | null;
  time: TimeBucket | null;
  extra: Extra | null;
  fit: boolean;
}
const NO_FILTER: Filters = { diet: null, goal: null, meal: null, time: null, extra: null, fit: false };

function Chips<K extends string>({ label, options, value, onChange }: { label: string; options: Record<K, string>; value: K | null; onChange: (v: K | null) => void }) {
  return (
    <div className="filter-row">
      <span className="muted small">{label}</span>
      <div className="chips">
        {(Object.keys(options) as K[]).map((k) => (
          <button key={k} className="chip" aria-pressed={value === k} onClick={() => onChange(value === k ? null : k)}>
            {options[k]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Bild eines Rezepts: eigenes Foto, sonst Illustration. */
function Cover({ recipe, photos, large = false }: { recipe: CatalogRecipe; photos: RecipePhoto[]; large?: boolean }) {
  const own = photos.find((p) => p.id === recipe.id);
  return own ? <img className={large ? 'recipe-art large' : 'recipe-art'} src={own.dataUrl} alt={recipe.name} /> : <RecipeArt recipe={recipe} large={large} />;
}

export function RecipeBrowser({ openKcal, openProtein, onLog }: { openKcal: number; openProtein: number; onLog: (meal: LogMeal) => Promise<void> }) {
  const [tab, setTab] = useState<'catalog' | 'discover' | 'mine' | 'plan' | 'shopping'>('catalog');
  const [f, setF] = useState<Filters>(NO_FILTER);
  const [showFilters, setShowFilters] = useState(false);
  const [open, setOpen] = useState<CatalogRecipe | null>(null);
  const shoppingCount = useLiveQuery(() => db.shopping.filter((s) => !s.done).count(), [], 0);
  const photos = useLiveQuery(() => db.recipePhotos.toArray(), [], [] as RecipePhoto[]);

  const list = useMemo(() => {
    const rows = CATALOG.map((r) => ({
      r,
      p: perPortion(r.items.map(([ing, grams]) => ({ ing, grams })), r.servings),
      diet: dietOf(r.items),
      goals: goalsOf(r),
      time: timeOfRecipe(r.minutes),
    })).filter(
      (x) =>
        (!f.diet || matchesDiet(x.diet, f.diet)) &&
        (!f.goal || x.goals.includes(f.goal)) &&
        (!f.meal || x.r.meal === f.meal) &&
        (!f.time || x.time === f.time || (f.time === 'q30' && x.time === 'q15')) &&
        (!f.extra || x.r.extras.includes(f.extra)),
    );
    if (!f.fit) return rows;
    return rows
      .map((x) => ({ ...x, score: fitScore(x.p, openKcal, openProtein) }))
      .filter((x) => x.score !== null)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }, [f, openKcal, openProtein]);

  const active = Object.entries(f).filter(([k, v]) => k !== 'fit' && v).length + (f.fit ? 1 : 0);

  if (open) return <RecipeDetail recipe={open} photos={photos} onBack={() => setOpen(null)} onLog={onLog} />;

  return (
    <>
      <div className="segmented nowrap five" role="radiogroup" aria-label="Rezepte">
        {(
          [
            ['catalog', 'Katalog'],
            ['discover', 'Klassiker'],
            ['mine', 'Meine'],
            ['plan', 'Woche'],
            ['shopping', shoppingCount ? `Einkauf (${shoppingCount})` : 'Einkauf'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'mine' && (
        <Recipes
          onLog={async (r, portions) => {
            const t = recipeTotals(r);
            const grams = Math.round(t.perServing.grams * portions);
            await onLog({
              name: portions === 1 ? r.name : `${r.name} (${fmt(portions, portions % 1 ? 1 : 0)} Portionen)`,
              ...macrosFor(t.per100, grams),
              grams,
              source: 'recipe',
              foodCode: `recipe:${r.id}`,
              per100: t.per100,
            });
          }}
        />
      )}

      {tab === 'shopping' && <ShoppingList />}
      {tab === 'catalog' && <PhotoCatalogView onLog={onLog} />}
      {tab === 'plan' && <PhotoCatalogView onLog={onLog} plan />}

      {tab === 'discover' && (
        <>
          <div className="chips">
            <button className="chip" aria-pressed={f.fit} onClick={() => setF((x) => ({ ...x, fit: !x.fit }))}>
              Passt heute ({fmt(openKcal)} kcal)
            </button>
            <button className="chip" aria-pressed={f.diet === 'vegan'} onClick={() => setF((x) => ({ ...x, diet: x.diet === 'vegan' ? null : 'vegan' }))}>
              Vegan
            </button>
            <button className="chip" aria-pressed={f.goal === 'protein'} onClick={() => setF((x) => ({ ...x, goal: x.goal === 'protein' ? null : 'protein' }))}>
              High Protein
            </button>
            <button className="chip" aria-pressed={showFilters} onClick={() => setShowFilters((v) => !v)}>
              Alle Filter{active ? ` (${active})` : ''}
            </button>
          </div>
          {showFilters && (
            <div className="filter-panel">
              <Chips label="Ernährung" options={DIET_LABELS} value={f.diet} onChange={(v) => setF((x) => ({ ...x, diet: v }))} />
              <Chips label="Ziel" options={GOAL_LABELS} value={f.goal} onChange={(v) => setF((x) => ({ ...x, goal: v }))} />
              <Chips label="Mahlzeit" options={MEAL_LABELS} value={f.meal} onChange={(v) => setF((x) => ({ ...x, meal: v }))} />
              <Chips label="Zeit" options={TIME_LABELS} value={f.time} onChange={(v) => setF((x) => ({ ...x, time: v }))} />
              <Chips label="Extras" options={EXTRA_LABELS} value={f.extra} onChange={(v) => setF((x) => ({ ...x, extra: v }))} />
              {active > 0 && (
                <button className="link" onClick={() => setF(NO_FILTER)}>
                  Filter zurücksetzen
                </button>
              )}
            </div>
          )}
          <p className="muted small">
            {list.length} {list.length === 1 ? 'Rezept' : 'Rezepte'}
            {f.fit && ' · passen in deine offenen Kalorien, sortiert nach Protein'}
          </p>
          {list.length ? (
            <ul className="recipe-grid">
              {list.map(({ r, p, diet }) => (
                <li key={r.id}>
                  <button onClick={() => setOpen(r)}>
                    <Cover recipe={r} photos={photos} />
                    <span className="badge-diet">{DIET_LABELS[diet]}</span>
                    <strong>{r.name}</strong>
                    <span className="muted small subtitle">{r.subtitle}</span>
                    <span className="muted small">
                      {r.minutes} Min. · {fmt(p.kcal)} kcal · {fmt(p.protein)} g P
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{f.fit ? 'Heute passt kein ganzes Rezept mehr – versuch einen Snack oder eine halbe Portion.' : 'Kein Rezept passt zu allen Filtern.'}</p>
          )}
          <p className="muted small">Nährwerte aus Richtwerten der Zutaten (USDA FoodData Central) berechnet. Bilder: eigene Illustrationen aus den Zutaten – eigenes Foto im Rezept möglich.</p>
        </>
      )}
    </>
  );
}

function RecipeDetail({
  recipe,
  photos,
  onBack,
  onLog,
}: {
  recipe: CatalogRecipe;
  photos: RecipePhoto[];
  onBack: () => void;
  onLog: (meal: LogMeal) => Promise<void>;
}) {
  const base: Line[] = recipe.items.map(([ing, grams]) => ({ ing, grams }));
  const [cook, setCook] = useState(recipe.servings);
  const [lines, setLines] = useState<Line[]>(base);
  const [eat, setEat] = useState(1);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  // Beim Öffnen nach oben scrollen (das Fenster behält sonst die Position der Liste).
  useEffect(() => {
    top.current?.closest('.sheet-body')?.scrollTo({ top: 0 });
  }, [recipe.id]);

  const scaleTo = (n: number) => {
    const factor = n / cook;
    setLines((ls) => ls.map((l) => ({ ...l, grams: Math.max(1, Math.round(l.grams * factor)) })));
    setCook(n);
  };
  const changed = cook !== recipe.servings || JSON.stringify(lines) !== JSON.stringify(base);
  const diet = dietOf(lines);
  const goals = goalsOf({ items: lines, servings: cook });
  const portion = perPortion(lines, cook);
  const all = totals(lines);
  const per100: Per100 =
    all.grams > 0 ? { kcal: (all.kcal / all.grams) * 100, protein: (all.protein / all.grams) * 100, carbs: (all.carbs / all.grams) * 100, fat: (all.fat / all.grams) * 100 } : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const main = lines.map((l, idx) => ({ l, idx })).filter(({ l }) => !ingredient(l.ing)?.pantry);
  const pantry = lines.map((l, idx) => ({ l, idx })).filter(({ l }) => ingredient(l.ing)?.pantry);
  const ownPhoto = photos.find((p) => p.id === recipe.id);

  const log = async () => {
    const grams = Math.round(portion.grams * eat);
    await onLog({
      name: `${recipe.name}${changed ? ' (angepasst)' : ''}${eat === 1 ? '' : ` · ${fmt(eat, eat % 1 ? 1 : 0)} Portionen`}`,
      kcal: Math.round(portion.kcal * eat),
      protein: r1(portion.protein * eat),
      carbs: r1(portion.carbs * eat),
      fat: r1(portion.fat * eat),
      grams,
      source: 'recipe',
      foodCode: `catalog:${recipe.id}`,
      per100: { kcal: Math.round(per100.kcal), protein: r1(per100.protein), carbs: r1(per100.carbs), fat: r1(per100.fat) },
    });
  };

  const saveAsMine = async () => {
    const r: Recipe = {
      id: newId('r'),
      name: changed ? `${recipe.name} (mein)` : recipe.name,
      servings: cook,
      items: lines.map((l) => {
        const i = ingredient(l.ing)!;
        return { code: `ing:${l.ing}`, name: i.name, grams: l.grams, per100: i.per100 };
      }),
      ...(ownPhoto ? { photo: ownPhoto.dataUrl } : {}),
      from: recipe.id,
      note: recipe.steps.map(([s], i) => `${i + 1}. ${s}`).join('\n'),
      updatedAt: Date.now(),
    };
    await db.recipes.put(r);
    toast('Unter „Meine“ gespeichert');
  };

  const toShopping = async () => {
    const existing = await db.shopping.toArray();
    for (const l of lines) {
      const i = ingredient(l.ing);
      if (!i || i.pantry) continue;
      const hit = existing.find((e) => e.name === i.name && !e.done);
      if (hit?.id !== undefined) {
        hit.grams += l.grams;
        await db.shopping.update(hit.id, { grams: hit.grams });
      } else await db.shopping.add({ name: i.name, grams: l.grams, aisle: i.aisle, done: false });
    }
    toast('Zutaten auf der Einkaufsliste');
  };

  const setPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      await db.recipePhotos.put({ id: recipe.id, dataUrl: await resizeImage(file, 1000) });
      toast('Eigenes Foto gespeichert');
    } catch {
      toast('Foto konnte nicht gelesen werden');
    }
  };

  const ingredientRow = ({ l, idx }: { l: Line; idx: number }) => {
    const i = ingredient(l.ing);
    if (!i) return null;
    const alts = alternatives(l.ing);
    return (
      <li key={`${l.ing}-${idx}`}>
        <div className="ing-row">
          <span className="food-text">
            <span>{i.name}</span>
            <span className="muted small">{fmt(totals([l]).kcal)} kcal</span>
          </span>
          <input
            key={`${l.ing}-${l.grams}`}
            aria-label={`${i.name} Gramm`}
            inputMode="decimal"
            defaultValue={String(l.grams)}
            onBlur={(e) => {
              const g = Number.parseFloat(e.target.value.replace(',', '.'));
              if (Number.isFinite(g) && g >= 0 && g <= 5000) setLines((ls) => ls.map((x, j) => (j === idx ? { ...x, grams: Math.round(g) } : x)));
              else e.target.value = String(l.grams);
            }}
          />
          <span className="muted">g</span>
          {alts.length > 0 ? (
            <button className="icon" aria-label={`${i.name} tauschen`} aria-expanded={swapIdx === idx} onClick={() => setSwapIdx(swapIdx === idx ? null : idx)}>
              ⇄
            </button>
          ) : (
            <span />
          )}
          <button className="icon" aria-label={`${i.name} entfernen`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== idx))}>
            ✕
          </button>
        </div>
        {swapIdx === idx && (
          <div className="swap-options">
            <span className="muted small">Tauschen gegen (Menge wird angepasst):</span>
            <div className="chips wrap">
              {alts.map((a) => (
                <button
                  key={a}
                  className="chip"
                  onClick={() => {
                    setLines((ls) => ls.map((x, j) => (j === idx ? { ing: a, grams: swapGrams(x.ing, a, x.grams) } : x)));
                    setSwapIdx(null);
                  }}
                >
                  {ingredient(a)?.name} · {fmt(swapGrams(l.ing, a, l.grams))} g
                </button>
              ))}
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="recipe-detail" ref={top}>
      <button className="link" onClick={onBack}>
        ← Alle Rezepte
      </button>
      <div className="cover-wrap">
        <Cover recipe={recipe} photos={photos} large />
        <label className="button photo-btn">
          {ownPhoto ? 'Foto ändern' : 'Eigenes Foto'}
          <input type="file" accept="image/*" hidden onChange={(e) => void setPhoto(e.target.files?.[0])} />
        </label>
      </div>
      {ownPhoto && (
        <button className="link" onClick={() => db.recipePhotos.delete(recipe.id)}>
          Wieder Illustration zeigen
        </button>
      )}
      <h2 className="recipe-title">{recipe.name}</h2>
      <p className="recipe-sub">{recipe.subtitle}</p>
      <div className="info-row">
        <span>⏱ {recipe.minutes} Min.</span>
        <span>{recipe.difficulty === 'leicht' ? 'Leicht' : 'Mittel'}</span>
        <span>{DIET_LABELS[diet]}</span>
        {goals.map((g) => (
          <span key={g}>{GOAL_LABELS[g]}</span>
        ))}
      </div>
      <div className="stats recipe-stats">
        <div className="stat">
          <span className="muted">kcal/Portion</span>
          <strong>{fmt(portion.kcal)}</strong>
        </div>
        <div className="stat">
          <span className="muted">Protein</span>
          <strong>{fmt(portion.protein)} g</strong>
        </div>
        <div className="stat">
          <span className="muted">Kohlenh.</span>
          <strong>{fmt(portion.carbs)} g</strong>
        </div>
        <div className="stat">
          <span className="muted">Fett</span>
          <strong>{fmt(portion.fat)} g</strong>
        </div>
      </div>

      <div className="row-between stepper-row">
        <strong>Portionen</strong>
        <span className="stepper">
          <button aria-label="Weniger Portionen" disabled={cook <= 1} onClick={() => scaleTo(cook - 1)}>
            −
          </button>
          <strong>{cook}</strong>
          <button aria-label="Mehr Portionen" disabled={cook >= 12} onClick={() => scaleTo(cook + 1)}>
            +
          </button>
        </span>
      </div>

      <h3>Zutaten</h3>
      <ul className="ingredient-list-edit">{main.map(ingredientRow)}</ul>
      <h3>Aus deinem Vorrat</h3>
      <ul className="ingredient-list-edit">{pantry.map(ingredientRow)}</ul>
      <p className="muted small">{recipe.spices}</p>
      {changed && (
        <button
          className="link"
          onClick={() => {
            setLines(base);
            setCook(recipe.servings);
          }}
        >
          Original wiederherstellen
        </button>
      )}

      {recipe.utensils.length > 0 && (
        <>
          <h3>Utensilien</h3>
          <p>{recipe.utensils.join(' · ')}</p>
        </>
      )}

      <h3>Zubereitung</h3>
      <ol className="cook-steps">
        {recipe.steps.map(([s, min], i) => (
          <li key={i}>
            <span className="step-no">{i + 1}</span>
            <span>
              {s}
              <span className="muted small"> · ca. {min} Min.</span>
            </span>
          </li>
        ))}
      </ol>

      <h3>Nährwerte</h3>
      <table className="nutri">
        <thead>
          <tr>
            <th />
            <th className="num">pro Portion</th>
            <th className="num">pro 100 g</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ['Energie', 'kcal', 'kcal', 0],
              ['Protein', 'protein', 'g', 1],
              ['Kohlenhydrate', 'carbs', 'g', 1],
              ['Fett', 'fat', 'g', 1],
            ] as const
          ).map(([label, k, unit, d]) => (
            <tr key={k}>
              <td>{label}</td>
              <td className="num">
                {fmt(portion[k], d)} {unit}
              </td>
              <td className="num">
                {fmt(per100[k], d)} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Portion ≈ {fmt(portion.grams)} g (Zutaten roh gewogen). Richtwerte nach USDA FoodData Central.</p>

      {recipe.tips.length > 0 && (
        <>
          <h3>Tipps</h3>
          <ul className="tips">
            {recipe.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}

      <div className="log-box">
        <h3>Eintragen</h3>
        <div className="chips" role="group" aria-label="Gegessene Portionen">
          {[0.5, 1, 1.5, 2].map((p) => (
            <button key={p} className="chip" aria-pressed={eat === p} onClick={() => setEat(p)}>
              {fmt(p, p % 1 ? 1 : 0)} {p === 1 ? 'Portion' : 'Portionen'}
            </button>
          ))}
        </div>
        <p className="macro-preview">
          <MacroLine m={{ kcal: portion.kcal * eat, protein: portion.protein * eat, carbs: portion.carbs * eat, fat: portion.fat * eat }} grams={Math.round(portion.grams * eat)} />
        </p>
        <button className="primary block" disabled={!lines.length} onClick={log}>
          In den Tageszähler eintragen
        </button>
        <div className="button-row">
          <button onClick={toShopping} disabled={!lines.length}>
            Auf die Einkaufsliste
          </button>
          <button onClick={saveAsMine} disabled={!lines.length}>
            Als mein Rezept speichern
          </button>
        </div>
      </div>
    </div>
  );
}

/** Eier als Stückzahl, sonst g/kg. */
const amount = (i: ShoppingItem) =>
  !i.grams && i.note ? i.note : i.grams && i.note ? `${i.grams >= 1000 ? `${fmt(i.grams / 1000, 1)} kg` : `${fmt(i.grams)} g`} + ${i.note}` : i.name === 'Eier' ? `${Math.max(1, Math.round(i.grams / 55))} Stück` : i.grams >= 1000 ? `${fmt(i.grams / 1000, 1)} kg` : `${fmt(i.grams)} g`;

function ShoppingList() {
  const items = useLiveQuery(() => db.shopping.toArray(), [], [] as ShoppingItem[]);
  const byAisle = new Map<string, ShoppingItem[]>();
  for (const i of [...items].sort((a, b) => a.name.localeCompare(b.name, 'de'))) byAisle.set(i.aisle, [...(byAisle.get(i.aisle) ?? []), i]);
  const done = items.filter((i) => i.done).length;

  if (!items.length) return <p className="muted">Die Einkaufsliste ist leer. Öffne ein Rezept und tippe „Auf die Einkaufsliste“.</p>;

  return (
    <div className="shopping">
      {[...byAisle.entries()].map(([aisle, list]) => (
        <section key={aisle}>
          <h3>{aisle}</h3>
          <ul>
            {list.map((i) => (
              <li key={i.id}>
                <label className={i.done ? 'check-row done' : 'check-row'}>
                  <input type="checkbox" checked={i.done} onChange={() => i.id !== undefined && db.shopping.update(i.id, { done: !i.done })} />
                  <span>{i.name}</span>
                  <span className="muted num">{amount(i)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="button-row">
        <button disabled={!done} onClick={() => db.shopping.filter((i) => i.done).delete()}>
          Erledigte entfernen ({done})
        </button>
        <button
          className="danger-outline"
          onClick={async () => {
            if (window.confirm('Ganze Einkaufsliste leeren?')) await db.shopping.clear();
          }}
        >
          Alles leeren
        </button>
      </div>
    </div>
  );
}
