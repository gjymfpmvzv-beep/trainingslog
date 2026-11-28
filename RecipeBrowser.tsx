import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from './db';
import { MacroLine } from './FoodSheets';
import { Recipes } from './RecipeSheets';
import { toast } from './toast';
import { fmt } from './components';
import {
  CATALOG,
  CAT_LABELS,
  alternatives,
  catsOf,
  fitScore,
  ingredient,
  perPortion,
  swapGrams,
  totals,
  type CatalogRecipe,
  type Line,
  type RecipeCat,
} from './recipeData';
import { macrosFor, newId, recipeTotals } from './food';
import type { Meal, Per100, Recipe, ShoppingItem } from './types';

type LogMeal = Omit<Meal, 'id' | 'date' | 'createdAt'>;

const FILTERS: RecipeCat[] = ['protein', 'quick', 'mealprep', 'breakfast', 'main', 'snack', 'shake', 'bulk', 'cut', 'veggie', 'budget'];

const ICONS: Record<string, string> = {
  breakfast: 'M4 15a8 8 0 0 1 16 0M2 15h20M12 3v3M5 6l2 2M19 6l-2 2',
  shake: 'M7 4h10l-1.5 16h-7zM7 9h10M12 4l2-2',
  snack: 'M12 7c-3-3-8-1-7 5s5 9 7 7c2 2 6-1 7-7s-4-8-7-5zM12 7c0-2 1-3 3-4',
  main: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4',
};
const TONES: Record<string, string> = { breakfast: '#f5a524', shake: '#7c66dc', snack: '#30a46c', main: '#e5484d' };

function RecipeArt({ r }: { r: CatalogRecipe }) {
  const key = r.cats.includes('shake') ? 'shake' : r.cats.includes('breakfast') ? 'breakfast' : r.cats.includes('main') ? 'main' : 'snack';
  return (
    <div className="recipe-art" style={{ background: `linear-gradient(135deg, ${TONES[key]}, color-mix(in srgb, ${TONES[key]} 55%, #000))` }}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={ICONS[key]} />
      </svg>
    </div>
  );
}

const lineMacros = (l: Line): Per100 => {
  const t = totals([l]);
  return { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat };
};

export function RecipeBrowser({
  openKcal,
  openProtein,
  onLog,
}: {
  openKcal: number;
  openProtein: number;
  onLog: (meal: LogMeal) => Promise<void>;
}) {
  const [tab, setTab] = useState<'discover' | 'mine' | 'shopping'>('discover');
  const [filter, setFilter] = useState<RecipeCat | 'fit' | null>(null);
  const [open, setOpen] = useState<CatalogRecipe | null>(null);
  const shoppingCount = useLiveQuery(() => db.shopping.filter((s) => !s.done).count(), [], 0);

  const list = useMemo(() => {
    const withMacros = CATALOG.map((r) => ({ r, p: perPortion(r.items.map(([ing, grams]) => ({ ing, grams })), r.servings), cats: catsOf(r) }));
    if (filter === 'fit')
      return withMacros
        .map((x) => ({ ...x, score: fitScore(x.p, openKcal, openProtein) }))
        .filter((x): x is typeof x & { score: number } => x.score !== null)
        .sort((a, b) => b.score - a.score);
    return filter ? withMacros.filter((x) => x.cats.includes(filter)) : withMacros;
  }, [filter, openKcal, openProtein]);

  if (open) return <RecipeDetail recipe={open} onBack={() => setOpen(null)} onLog={onLog} />;

  return (
    <>
      <div className="segmented" role="radiogroup" aria-label="Rezepte">
        {(
          [
            ['discover', 'Entdecken'],
            ['mine', 'Meine'],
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

      {tab === 'discover' && (
        <>
          <div className="chips">
            <button className="chip" aria-pressed={filter === null} onClick={() => setFilter(null)}>
              Alle
            </button>
            <button className="chip" aria-pressed={filter === 'fit'} onClick={() => setFilter(filter === 'fit' ? null : 'fit')}>
              Passt heute ({fmt(openKcal)} kcal offen)
            </button>
            {FILTERS.map((c) => (
              <button key={c} className="chip" aria-pressed={filter === c} onClick={() => setFilter(filter === c ? null : c)}>
                {CAT_LABELS[c]}
              </button>
            ))}
          </div>
          {filter === 'fit' && (
            <p className="muted small">Rezepte, deren Portion noch in deine offenen Kalorien passt – sortiert danach, wie viel offenes Protein sie decken.</p>
          )}
          {list.length ? (
            <ul className="recipe-grid">
              {list.map(({ r, p }) => (
                <li key={r.id}>
                  <button onClick={() => setOpen(r)}>
                    <RecipeArt r={r} />
                    <strong>{r.name}</strong>
                    <span className="muted small">
                      {r.minutes} Min. · {fmt(p.kcal)} kcal · {fmt(p.protein)} g P
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{filter === 'fit' ? 'Heute passt kein ganzes Rezept mehr – vielleicht ein kleiner Snack oder eine halbe Portion.' : 'Keine Rezepte in dieser Kategorie.'}</p>
          )}
          <p className="muted small">Nährwerte aus Richtwerten der Zutaten (USDA FoodData Central) berechnet; Packungsangaben können abweichen.</p>
        </>
      )}
    </>
  );
}

function RecipeDetail({ recipe, onBack, onLog }: { recipe: CatalogRecipe; onBack: () => void; onLog: (meal: LogMeal) => Promise<void> }) {
  const base: Line[] = recipe.items.map(([ing, grams]) => ({ ing, grams }));
  const [cook, setCook] = useState(recipe.servings);
  const [lines, setLines] = useState<Line[]>(base);
  const [eat, setEat] = useState(1);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);

  const scaleTo = (n: number) => {
    const f = n / cook;
    setLines((ls) => ls.map((l) => ({ ...l, grams: Math.max(1, Math.round(l.grams * f)) })));
    setCook(n);
  };
  const reset = () => {
    setLines(base);
    setCook(recipe.servings);
  };
  const changed = cook !== recipe.servings || JSON.stringify(lines) !== JSON.stringify(base);

  const portion = perPortion(lines, cook);
  const eaten = { kcal: portion.kcal * eat, protein: portion.protein * eat, carbs: portion.carbs * eat, fat: portion.fat * eat };
  const all = totals(lines);
  const per100: Per100 =
    all.grams > 0
      ? { kcal: Math.round((all.kcal / all.grams) * 100), protein: (all.protein / all.grams) * 100, carbs: (all.carbs / all.grams) * 100, fat: (all.fat / all.grams) * 100 }
      : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const log = async () => {
    const grams = Math.round(portion.grams * eat);
    await onLog({
      name: `${recipe.name}${changed ? ' (angepasst)' : ''}${eat === 1 ? '' : ` · ${fmt(eat, eat % 1 ? 1 : 0)} Portionen`}`,
      kcal: Math.round(eaten.kcal),
      protein: round1(eaten.protein),
      carbs: round1(eaten.carbs),
      fat: round1(eaten.fat),
      grams,
      source: 'recipe',
      foodCode: `catalog:${recipe.id}`,
      per100: { kcal: per100.kcal, protein: round1(per100.protein), carbs: round1(per100.carbs), fat: round1(per100.fat) },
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
      note: recipe.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
      updatedAt: Date.now(),
    };
    await db.recipes.put(r);
    toast('Unter „Meine“ gespeichert');
  };

  const toShopping = async () => {
    const existing = await db.shopping.toArray();
    await db.transaction('rw', db.shopping, async () => {
      for (const l of lines) {
        const i = ingredient(l.ing);
        if (!i) continue;
        const hit = existing.find((e) => e.name === i.name && !e.done);
        if (hit?.id !== undefined) await db.shopping.update(hit.id, { grams: hit.grams + l.grams });
        else await db.shopping.add({ name: i.name, grams: l.grams, aisle: i.aisle, done: false });
      }
    });
    toast(`${lines.length} Zutaten auf der Einkaufsliste`);
  };

  return (
    <div className="recipe-detail">
      <button className="link" onClick={onBack}>
        ← Alle Rezepte
      </button>
      <RecipeArt r={recipe} />
      <h3>{recipe.name}</h3>
      <p className="muted small">
        {recipe.minutes} Min. · {catsOf(recipe)
          .map((c) => CAT_LABELS[c])
          .join(' · ')}
      </p>

      <div className="row-between stepper-row">
        <span>Kochen für</span>
        <span className="stepper">
          <button aria-label="Weniger Portionen" disabled={cook <= 1} onClick={() => scaleTo(cook - 1)}>
            −
          </button>
          <strong>
            {cook} {cook === 1 ? 'Portion' : 'Portionen'}
          </strong>
          <button aria-label="Mehr Portionen" disabled={cook >= 12} onClick={() => scaleTo(cook + 1)}>
            +
          </button>
        </span>
      </div>

      <h3>Zutaten</h3>
      <ul className="ingredient-edit">
        {lines.map((l, idx) => {
          const i = ingredient(l.ing);
          if (!i) return null;
          const alts = alternatives(l.ing);
          return (
            <li key={`${l.ing}-${idx}`}>
              <span className="food-text">
                <span>{i.name}</span>
                <span className="muted small">
                  {fmt(lineMacros(l).kcal)} kcal
                  {alts.length > 0 && (
                    <>
                      {' · '}
                      <button className="link" onClick={() => setSwapIdx(swapIdx === idx ? null : idx)}>
                        tauschen
                      </button>
                    </>
                  )}
                </span>
                {swapIdx === idx && (
                  <select
                    aria-label={`${i.name} tauschen gegen`}
                    value=""
                    onChange={(e) => {
                      const to = e.target.value;
                      if (!to) return;
                      setLines((ls) => ls.map((x, j) => (j === idx ? { ing: to, grams: swapGrams(x.ing, to, x.grams) } : x)));
                      setSwapIdx(null);
                    }}
                  >
                    <option value="">Tauschen gegen …</option>
                    {alts.map((a) => (
                      <option key={a} value={a}>
                        {ingredient(a)?.name}
                      </option>
                    ))}
                  </select>
                )}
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
              <button className="icon" aria-label={`${i.name} entfernen`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== idx))}>
                ✕
              </button>
            </li>
          );
        })}
      </ul>
      {changed && (
        <button className="link" onClick={reset}>
          Original wiederherstellen
        </button>
      )}
      <p className="macro-preview">
        Pro Portion: <MacroLine m={portion} grams={Math.round(portion.grams)} />
      </p>

      <h3>Zubereitung</h3>
      <ol className="steps">
        {recipe.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      <h3>Eintragen</h3>
      <div className="chips" role="group" aria-label="Gegessene Portionen">
        {[0.5, 1, 1.5, 2].map((p) => (
          <button key={p} className="chip" aria-pressed={eat === p} onClick={() => setEat(p)}>
            {fmt(p, p % 1 ? 1 : 0)} {p === 1 ? 'Portion' : 'Portionen'}
          </button>
        ))}
      </div>
      <p className="macro-preview">
        <MacroLine m={eaten} grams={Math.round(portion.grams * eat)} />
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
  );
}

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
                  <span className="muted num">{i.grams >= 1000 ? `${fmt(i.grams / 1000, 1)} kg` : `${fmt(i.grams)} g`}</span>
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
